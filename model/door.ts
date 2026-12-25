// Our own door to a model. An agent reaches no other one.
// It holds the key, looks at the pass of the task, lets through only the model on the card, counts the money, and stops answering when it is used up.
import { createHash } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import { asPounds, models as ours, pounds, whyClosed } from '../limits/index.js'
import type { Model } from '../limits/data.js'
import type { Card } from '../limits/level.js'
import type { Partner } from '../limits/partner.js'
import { bodyOf, safely, type Log } from '../server.ts'
import { priceStored, wrongPrice, type Count, type Usage } from './count.ts'
import type { Bearer } from './pass.ts'
import { NoWord, post } from './post.ts'
import type { Tell } from './tell.ts'

export type DoorSettings = {
  address: string                                  // where the model answers, without /v1/messages: a real one, or our stand-in
  headers: () => Record<string, string>            // what the maker asks for, its key among them. Read anew for each call, so a new key needs no restart
  who: (authorization: string | undefined) => Bearer
  card: (agent: string) => Card | undefined
  partner: (name: string) => Partner | undefined
  count: Count
  models?: Record<string, Model>
  today?: () => string
  patience?: number                                // milliseconds that a model may take for one answer
  tell?: Tell                                      // says to Pave what a task has cost, before the task gets its answer
  log?: Log
}

type Block = { type?: string, content?: unknown }
type Call = { model?: string, max_tokens?: number, system?: unknown, messages?: { content?: unknown }[], tools?: { type?: string }[] }

/** A file with one header on each line: the key of the maker, and whatever else it asks for. Lines that begin with # don't count. */
export function headersOf(text: string): Record<string, string> {
  const lines = text.split('\n').map(line => line.trim()).filter(line => line && !line.startsWith('#'))
  return Object.fromEntries(lines.map((line, i) => {
    const [, name, value] = /^([A-Za-z0-9-]+):\s*(\S.*)$/.exec(line) ?? []
    if (!name || !value) throw new Error(`Line ${i + 1} of the headers for the model is no header. Write one on each line, a name, a colon and a value.`)
    return [name.toLowerCase(), value]
  }))
}

/** Everything else could open another way out: a search of the maker, a program it runs, a server it calls. */
const allowed = ['model', 'max_tokens', 'system', 'messages', 'tools', 'thinking', 'output_config']
/** Words, and the use of our own tools. A picture or a document can cost more tokens than it has bytes, and one that is fetched from an address would be a way out. */
const blocks = ['text', 'thinking', 'redacted_thinking', 'tool_use', 'tool_result']
const strange = (content: unknown): string | undefined => Array.isArray(content)
  ? (content as Block[]).map(block => blocks.includes(String(block?.type)) ? block.type === 'tool_result' ? strange(block.content) : undefined : String(block?.type)).find(Boolean) : undefined

const bytesOf = (value: unknown) => Buffer.byteLength(JSON.stringify(value))
/** All that a call gives the model to read, up to so many of its messages. */
const digestOf = (call: Call, messages: number) => createHash('sha256').update(JSON.stringify({ ...call, max_tokens: 0, messages: call.messages!.slice(0, messages) })).digest('hex')
const largest = 4 * 1024 * 1024
/** With less than this left, no answer would be worth reading. */
const least = 256

export function modelDoor(settings: DoorSettings): Server {
  const { count, patience = 10 * 60_000, log = () => {} } = settings
  const models = settings.models ?? ours
  const today = settings.today ?? (() => new Date().toISOString().slice(0, 10))
  const busy = new Set<string>()
  /** The last call of each task, and how many tokens the model read for it. */
  const last = new Map<string, { digest: string, messages: number, read: number }>()
  const address = `${settings.address.replace(/\/+$/, '')}/v1/messages`
  const tell = (task: string) => settings.tell?.(task, { millionths: Math.ceil(count.spent(task)), calls: count.calls(task) })
  const broken = { type: 'error', error: { type: 'api_error', message: 'Our door to the model has trouble of its own. Platform has to look.' } }

  return createServer(safely(async (request, response) => {
    const send = (status: number, body: string | object) => { response.writeHead(status, { 'content-type': 'application/json' }).end(typeof body === 'string' ? body : JSON.stringify(body)) }
    const no = (status: number, type: string, message: string) => send(status, { type: 'error', error: { type, message } })
    if (request.url === '/health') return void response.writeHead(200).end('ok\n')

    let bearer: Bearer
    try { bearer = settings.who(request.headers.authorization) } catch (error) { return no(401, 'authentication_error', (error as Error).message) }
    const { agent, task } = bearer
    if (request.method === 'GET' && request.url === '/v1/cost') return send(200, { task, millionths: Math.ceil(count.spent(task)), pounds: asPounds(count.spent(task)), calls: count.calls(task) })
    if (request.method !== 'POST' || request.url !== '/v1/messages') return no(404, 'not_found_error', 'This door knows one call: POST /v1/messages.')

    const card = settings.card(agent)
    if (!card) return no(403, 'permission_error', `There is no card for ${agent}, so it gets no answer.`)
    const model = models[card.model.name]
    if (!model || wrongPrice(model.price)) return no(403, 'permission_error', `Nobody can count what ${card.model.name} costs. Add it to model/models.yaml, with its whole price.`)
    const closed = card.ends < today() ? `The last day of ${agent} was ${card.ends}.` : whyClosed(card, settings.partner(card.model.partner), today())
    if (closed) return no(403, 'permission_error', closed)

    const text = await bodyOf(request, largest)
    if (text === undefined) return no(413, 'request_too_large', 'This call is larger than 4 MB.')
    let call: Call
    try { call = JSON.parse(text) } catch { return no(400, 'invalid_request_error', 'This is no JSON.') }
    if (typeof call !== 'object' || call === null || !Array.isArray(call.messages)) return no(400, 'invalid_request_error', 'This is no call: messages is missing.')
    const extra = Object.keys(call).find(key => !allowed.includes(key))
    if (extra) return no(400, 'invalid_request_error', `${extra} is not used here.`)
    if (call.model !== card.model.name) return no(403, 'permission_error', `The card of ${agent} names ${card.model.name}, and no other model.`)
    if (call.tools?.some(tool => tool.type !== undefined && tool.type !== 'custom')) return no(403, 'permission_error', 'A tool of the maker would be another way out. Only our own tools are used here.')
    const other = [call.system, ...call.messages.map(message => message?.content)].map(strange).find(Boolean)
    if (other) return no(403, 'permission_error', `${other} is not used here: only words, and our own tools.`)
    if (!Number.isInteger(call.max_tokens) || call.max_tokens! < 1) return no(400, 'invalid_request_error', 'max_tokens is missing.')
    // Two calls at once could each spend the same last pound.
    if (busy.has(task)) return no(429, 'rate_limit_error', 'One call at a time for one task.')
    busy.add(task)
    try {
      // A token is at least one byte, so a call can't cost more than its bytes. Does it begin with the last one, word for word? Then we know what that part costs, and only the rest is counted so.
      const before = last.get(task), messages = call.messages.length
      const mostRead = before && before.digest === digestOf(call, before.messages) ? before.read + bytesOf(call.messages.slice(before.messages)) : bytesOf(call)
      const stores = JSON.stringify(call).includes('"cache_control"'), dearest = stores ? Math.max(model.price.read, priceStored(model.price)) : model.price.read
      const budget = pounds(card.limits.budget), left = budget - count.spent(task) - mostRead * dearest
      const mayWrite = Math.floor(left / model.price.written)
      if (!(mayWrite >= least)) return no(402, 'billing_error', `The ${asPounds(budget)} of this task are used up: ${asPounds(count.spent(task))} spent, and one more answer could cost more than is left.`)
      call.max_tokens = Math.min(call.max_tokens!, mayWrite)

      let headers: Record<string, string>
      try { headers = settings.headers() } catch (error) {
        log({ level: 'error', message: (error as Error).message })
        return no(503, 'api_error', 'Our own headers for the model do not fit, so nothing was sent. Platform has to look.')
      }
      const most = stores ? { input_tokens: 0, cache_creation_input_tokens: mostRead, output_tokens: call.max_tokens } : { input_tokens: mostRead, output_tokens: call.max_tokens }
      const number = count.add(task, card.model.name, most)
      const free = () => count.add(task, card.model.name, { input_tokens: 0, output_tokens: 0 }, number)

      let answer: { status: number, text: string }
      try { answer = await post(address, headers, JSON.stringify(call), AbortSignal.timeout(patience)) } catch (error) {
        // Has the whole call gone out? Then nobody knows what it cost, and the most that it can have cost stays in the count.
        if (error instanceof NoWord && !error.sent) { free(); return no(503, 'api_error', 'Nobody answers at the address of the model, so nothing was sent.') }
        return no(504, 'timeout_error', 'The model did not answer.')
      }
      const { status } = answer
      if (status !== 200) {
        free()
        // The maker's own words could hold anything, so only the kind of trouble is passed on. Trouble with our key is ours, not the agent's.
        if (status === 401 || status === 403) return no(503, 'api_error', 'The model does not take our key. Platform has to look.')
        const busyThere = status === 429 || status === 529
        const type = busyThere ? 'overloaded_error' : status < 500 ? 'invalid_request_error' : 'api_error'
        return no(busyThere ? 529 : status < 500 ? 400 : 503, type, busyThere ? 'The model is busy.' : status < 500 ? `The model refused this call (${status}).` : 'The model has trouble of its own.')
      }
      let usage: Usage | undefined
      try { usage = (JSON.parse(answer.text) as { usage?: Usage }).usage } catch { /* it stays counted as the most it can have cost */ }
      if (!usage || !Number.isFinite(usage.input_tokens) || !Number.isFinite(usage.output_tokens)) return no(503, 'api_error', 'The model did not say what this answer cost. It counts as the most it can have cost.')
      count.add(task, card.model.name, usage, number)
      last.set(task, { digest: digestOf(call, messages), messages, read: usage.input_tokens + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) })
      await tell(task)
      send(200, answer.text)
    } finally { busy.delete(task); void tell(task) }
  }, broken, log))
}
