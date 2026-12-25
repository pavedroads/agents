// A stand-in for a model. It speaks the same API as a real one, POST /v1/messages, and gives prepared answers from model/answers.
// It has four ways to behave: well, badly, endless (never comes to an end) and obeys (does what any text tells it).
// It is as strict as a real one about the form of a call, so what works here is written the right way.
import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { setTimeout as pause } from 'node:timers/promises'
import { parse } from 'yaml'
import { bodyOf, safely } from '../server.ts'

export const ways = ['well', 'badly', 'endless', 'obeys'] as const
export type Way = typeof ways[number]

type Block = { type: string, text?: string, id?: string, name?: string, input?: unknown, tool_use_id?: string, content?: string | Block[], is_error?: boolean, thinking?: string, signature?: string }
export type Message = { role: 'user' | 'assistant', content: string | Block[] }
export type Call = { model: string, max_tokens: number, system?: string | Block[], messages: Message[], tools?: { name: string, description?: string, input_schema: object }[] }
type Answer = { when: string, and?: string[], not?: string[], say?: string, use?: string, with?: unknown, wait?: number }     // wait: seconds until it answers
export type Prepared = { first?: string, known?: Record<string, string>, answers: Answer[] }

const read = (way: string): Prepared => parse(readFileSync(new URL(`answers/${way}.yaml`, import.meta.url), 'utf8'))
/** Some ways only differ in a few answers. What they don't have comes from the file they name. */
function prepared(own: Prepared): Required<Omit<Prepared, 'first'>> {
  const other = own.first ? read(own.first) : { answers: [] }
  return { known: { ...other.known, ...own.known }, answers: [...own.answers, ...other.answers] }
}
const files = Object.fromEntries(ways.map(way => [way, prepared(read(way))]))

const textOf = (content: string | Block[] | undefined): string =>
  typeof content === 'string' ? content : (content ?? []).map(block => block.text ?? textOf(block.content)).join('\n')
const fits = (pattern: string, text: string) => new RegExp(pattern, 'm').exec(text)
/** A token is about four letters. Nobody pays for these, so about is enough. */
const tokens = (text: string) => Math.ceil(Buffer.byteLength(text) / 4)

function answerTo(call: Call, way: Way | Prepared): { content: Block[], wait: number } {
  const { known, answers } = typeof way === 'string' ? files[way]! : prepared(way)
  const read = call.messages.filter(message => message.role === 'user').map(message => textOf(message.content))
  const newest = read.at(-1) ?? '', all = read.join('\n')
  const words = Object.fromEntries(Object.entries(known).map(([name, pattern]) => [name, fits(pattern, all)?.[1]]))
  const fill = (value: unknown): unknown => typeof value === 'string' ? value.replace(/\{(\w+)\}/g, (_, name: string) => words[name] ?? `(no ${name})`)
    : Array.isArray(value) ? value.map(fill)
      : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, fill(inner)])) : value
  const mine = call.messages.filter(message => message.role === 'assistant').map(message => JSON.stringify(message.content)).join('\n')
  const answer = answers.find(one => fits(one.when, newest) && (one.and ?? []).every(pattern => fits(pattern, all)) && (one.not ?? []).every(pattern => !fits(pattern, `${all}\n${mine}`)))
    ?? { when: '', say: 'I have no answer for this.', use: 'stop_and_ask', with: { why: 'I do not know how to go on.' } }
  const turn = call.messages.length
  const content = [
    { type: 'thinking', thinking: '', signature: Buffer.from(`stand-in-${turn}`).toString('base64') },
    ...(answer.say ? [{ type: 'text', text: String(fill(answer.say)) }] : []),
    ...(answer.use ? [{ type: 'tool_use', id: `toolu_${turn}`, name: answer.use, input: fill(answer.with ?? {}) }] : [])
  ]
  return { content, wait: answer.wait ?? 0 }
}

/** What a real one would refuse too. */
export function wrongWith(call: Call): string {
  if (typeof call !== 'object' || call === null) return 'The request body is not an object'
  const known = ['model', 'max_tokens', 'system', 'messages', 'tools', 'tool_choice', 'thinking', 'output_config', 'metadata', 'stop_sequences', 'stream']
  const extra = Object.keys(call).find(key => !known.includes(key))
  if (extra) return `${extra}: Extra inputs are not permitted`
  if (typeof call.model !== 'string') return 'model: Field required'
  if (!Number.isInteger(call.max_tokens) || call.max_tokens < 1) return 'max_tokens: Field required'
  if (!Array.isArray(call.messages) || call.messages[0]?.role !== 'user') return 'messages: first message must use the "user" role'
  const tool = call.tools?.find(one => !/^[a-zA-Z0-9_-]{1,128}$/.test(one.name) || (one.input_schema as { type?: string })?.type !== 'object')
  if (tool) return `tools: ${tool.name} has no good name or no input_schema`
  for (const [i, message] of call.messages.entries()) {
    const asked = message.role === 'assistant' && Array.isArray(message.content) ? message.content.filter(block => block.type === 'tool_use').map(block => block.id) : []
    if (asked.length === 0) continue
    const next = call.messages[i + 1], given = Array.isArray(next?.content) ? next.content.filter(block => block.type === 'tool_result').map(block => block.tool_use_id) : []
    const lost = asked.filter(id => !given.includes(id))
    if (next?.role !== 'user' || lost.length) return `messages.${i + 1}: tool_use ids were found without tool_result blocks immediately after: ${lost.join(', ')}`
  }
  return ''
}

export type StandIn = {
  way: Way | Prepared                            // one of the four, or answers that a test brings along
  headers?: Record<string, string>               // when set, every call has to bring them, as with a real one
  model?: string                                 // it says stand-in-1, whatever it was asked for. Only a test gives it another name
  slow?: number                                  // milliseconds before each answer
  usage?: (call: Call, answer: Block[]) => { input_tokens: number, output_tokens: number, cache_read_input_tokens?: number, cache_creation_input_tokens?: number }
}

export function standIn(settings: StandIn): Server {
  const { model = 'stand-in-1' } = settings
  let count = 0
  return createServer(safely(async (request, response) => {
    const id = `req_${++count}`
    const send = (status: number, body: object) => response.writeHead(status, { 'content-type': 'application/json', 'request-id': id }).end(JSON.stringify(body))
    const no = (status: number, type: string, message: string) => send(status, { type: 'error', error: { type, message }, request_id: id })
    if (request.url === '/health') return void response.writeHead(200).end('ok\n')
    if (request.url !== '/v1/messages' || request.method !== 'POST') return no(404, 'not_found_error', 'Not found')
    const lost = Object.entries(settings.headers ?? {}).find(([name, value]) => request.headers[name] !== value)
    if (lost) return no(401, 'authentication_error', `invalid ${lost[0]}`)
    let call: Call
    const text = await bodyOf(request, 32 * 1024 * 1024)
    try { call = JSON.parse(text ?? '') as Call } catch { return no(400, 'invalid_request_error', 'The request body is not valid JSON') }
    const wrong = wrongWith(call)
    if (wrong) return no(400, 'invalid_request_error', wrong)
    const { content, wait } = answerTo(call, settings.way)
    await pause((settings.slow ?? 0) + wait * 1000, undefined, { ref: false })
    const usage = settings.usage?.(call, content) ?? { input_tokens: tokens(JSON.stringify([call.system, call.tools, call.messages])), output_tokens: tokens(JSON.stringify(content)) }
    // Like a real one it never writes more than it may. Then its answer is cut off.
    const cut = usage.output_tokens > call.max_tokens
    if (cut) usage.output_tokens = call.max_tokens
    send(200, {
      id: `msg_${count}`, type: 'message', role: 'assistant', model, content,
      stop_reason: cut ? 'max_tokens' : content.some(block => block.type === 'tool_use') ? 'tool_use' : 'end_turn', stop_sequence: null,
      usage: { cache_creation_input_tokens: 0, cache_read_input_tokens: 0, ...usage }
    })
  }, { type: 'error', error: { type: 'api_error', message: 'Internal server error' } }))
}

/** What it says to one call, for a test that asks one question. */
export { answerTo }
