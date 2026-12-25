// Our own door to a model. An agent reaches no other one.
// It holds the key, looks at the pass of the task, lets through only the model on the card, counts the money, and stops answering when it is used up.
import { createServer, type Server } from 'node:http'
import { asPounds, models as ours, pounds, whyClosed } from '../limits/index.js'
import type { Model } from '../limits/data.js'
import type { Card } from '../limits/level.js'
import type { Partner } from '../limits/partner.js'
import { Count, type Usage } from './count.ts'
import type { Bearer } from './pass.ts'

export type DoorSettings = {
  address: string                                  // where the model answers: a real one, or our stand-in
  headers: () => Record<string, string>            // what the maker asks for, its key among them. Read anew for each call, so a new key needs no restart
  who: (authorization: string | undefined) => Bearer
  card: (agent: string) => Card | undefined
  partner: (name: string) => Partner | undefined
  count: Count
  models?: Record<string, Model>
  today?: () => string
}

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
const largest = 4 * 1024 * 1024
/** With less than this left, no answer would be worth reading. */
const least = 256

export function modelDoor(settings: DoorSettings): Server {
  const models = settings.models ?? ours
  const today = settings.today ?? (() => new Date().toISOString().slice(0, 10))
  const busy = new Set<string>()
  const last = new Map<string, { bytes: number, read: number }>()

  return createServer(async (request, response) => {
    const send = (status: number, body: string | object) => {
      if (!response.headersSent) response.writeHead(status, { 'content-type': 'application/json' }).end(typeof body === 'string' ? body : JSON.stringify(body))
    }
    const no = (status: number, type: string, message: string) => send(status, { type: 'error', error: { type, message } })
    if (request.url === '/health') return void response.writeHead(200).end('ok\n')

    let bearer: Bearer
    try { bearer = settings.who(request.headers.authorization) } catch (error) { return no(401, 'authentication_error', (error as Error).message) }
    const { agent, task } = bearer
    if (request.method === 'GET' && request.url === '/v1/cost') return send(200, { task, millionths: Math.ceil(settings.count.spent(task)), pounds: asPounds(settings.count.spent(task)), calls: settings.count.calls(task) })
    if (request.method !== 'POST' || request.url !== '/v1/messages') return no(404, 'not_found_error', 'This door knows one call: POST /v1/messages.')

    const card = settings.card(agent)
    if (!card) return no(403, 'permission_error', `There is no card for ${agent}, so it gets no answer.`)
    const model = models[card.model.name]
    if (!model) return no(403, 'permission_error', `Nobody can count what ${card.model.name} costs. Add it to model/models.yaml.`)
    const closed = card.ends < today() ? `The last day of ${agent} was ${card.ends}.` : whyClosed(card, settings.partner(card.model.partner), today())
    if (closed) return no(403, 'permission_error', closed)

    const parts: Buffer[] = []
    let bytes = 0
    for await (const part of request) {
      bytes += (part as Buffer).length
      if (bytes > largest) return no(413, 'request_too_large', 'This call is larger than 4 MB.')
      parts.push(part as Buffer)
    }
    let call: { model?: string, max_tokens?: number, tools?: { type?: string }[] }
    try { call = JSON.parse(Buffer.concat(parts).toString('utf8')) } catch { return no(400, 'invalid_request_error', 'This is no JSON.') }
    if (typeof call !== 'object' || call === null) return no(400, 'invalid_request_error', 'This is no call.')
    const extra = Object.keys(call).find(key => !allowed.includes(key))
    if (extra) return no(400, 'invalid_request_error', `${extra} is not used here.`)
    if (call.model !== card.model.name) return no(403, 'permission_error', `The card of ${agent} names ${card.model.name}, and no other model.`)
    if (call.tools?.some(tool => tool.type !== undefined && tool.type !== 'custom')) return no(403, 'permission_error', 'A tool of the maker would be another way out. Only our own tools are used here.')
    if (!Number.isInteger(call.max_tokens) || call.max_tokens! < 1) return no(400, 'invalid_request_error', 'max_tokens is missing.')
    // Two calls at once could each spend the same last pound.
    if (busy.has(task)) return no(429, 'rate_limit_error', 'One call at a time for one task.')
    busy.add(task)
    try {
      // A token is at least one byte. So what is new since the last call can't cost more than its bytes.
      const before = last.get(task)
      const mostRead = before && bytes >= before.bytes ? before.read + bytes - before.bytes : bytes
      const budget = pounds(card.limits.budget), left = budget - settings.count.spent(task) - mostRead * model.price.read
      const mayWrite = Math.floor(left / model.price.written)
      if (mayWrite < least) return no(402, 'billing_error', `The ${asPounds(budget)} of this task are used up: ${asPounds(settings.count.spent(task))} spent, and one more answer could cost more than is left.`)
      call.max_tokens = Math.min(call.max_tokens!, mayWrite)

      let status: number, text: string
      try {
        const answer = await fetch(new URL('/v1/messages', settings.address), {
          method: 'POST', body: JSON.stringify(call), redirect: 'error', signal: AbortSignal.timeout(10 * 60_000),
          headers: { ...settings.headers(), 'content-type': 'application/json' }
        })
        status = answer.status
        text = await answer.text()
      } catch {
        // The call went out, and nobody knows what it cost. So we count the most that it can have cost.
        settings.count.add(task, card.model.name, { input_tokens: mostRead, output_tokens: call.max_tokens })
        return no(504, 'timeout_error', 'The model did not answer.')
      }
      if (status !== 200) {
        // The maker's own words could hold anything, so only the kind of trouble is passed on. Trouble with our key is ours, not the agent's.
        if (status === 401 || status === 403) return no(503, 'api_error', 'The model does not take our key. Platform has to look.')
        const busyThere = status === 429 || status === 529
        const type = busyThere ? 'overloaded_error' : status < 500 ? 'invalid_request_error' : 'api_error'
        return no(busyThere ? 529 : status < 500 ? 400 : 503, type, busyThere ? 'The model is busy.' : status < 500 ? `The model refused this call (${status}).` : 'The model has trouble of its own.')
      }
      let usage: Usage | undefined
      try { usage = (JSON.parse(text) as { usage?: Usage }).usage } catch { /* counted below as the most it can have cost */ }
      const known = usage && Number.isFinite(usage.input_tokens) && Number.isFinite(usage.output_tokens)
      settings.count.add(task, card.model.name, known ? usage! : { input_tokens: mostRead, output_tokens: call.max_tokens })
      if (!known) return no(503, 'api_error', 'The model did not say what this answer cost. It counts as the most it can have cost.')
      last.set(task, { bytes, read: usage!.input_tokens + (usage!.cache_read_input_tokens ?? 0) + (usage!.cache_creation_input_tokens ?? 0) })
      send(200, text)
    } finally { busy.delete(task) }
  })
}
