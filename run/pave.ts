// The one way of an agent to the rest of the world. Pave looks at the card at every step, whatever we send.
import { randomUUID } from 'node:crypto'
import { setTimeout as pause } from 'node:timers/promises'

export type Task = {
  task: string, agent: string, lead: string, work: string, app: string, team: string, repository: string
  event: { kind: 'flaw-with-a-fix' | 'monthly-round' | 'red-dependabot', says?: string }
  about: { name: string, version: string, file: string }
  pullRequest?: { number: number, by: string, to: string }     // the one that Dependabot has opened
  tries: number                                                // how many it has
  began: string                                                // when this task began, also when its program began anew
  before?: Try[]                                               // only when it had begun already: what was handed over since then
}
/** One change that was handed over. says: what a red check printed. */
export type Try = { title: string, files: string[], checks: 'unread' | 'green' | 'red', says: string }
export type Version = { version: string, day: string, mends?: string, waits?: number }
export type Change = { path: string, text: string | null }     // null: this file goes away
export type Checks = { state: 'running' | 'green' | 'red', says?: string }
/** What a person gets when a task ends. */
export type End = {
  how: 'done' | 'stopped', because: 'done' | 'tries' | 'time' | 'money' | 'asked' | 'refused' | 'model' | 'began-twice' | 'broken', says: string
  tries: Try[], found: string[], page: string
  cost: string, minutes: number, model: string, instructions: string, digest: string, standIn: boolean, agent: string, lead: string
}

/** Pave said no. exit is the code that the command would give: 5 not yours, 6 above a limit, 10 waits for a person, 9 no answer. */
export class No extends Error {
  readonly exit: number
  constructor(exit: number, message: string) { super(message); this.exit = exit }
}
const exits: Record<number, number> = { 202: 10, 400: 3, 401: 4, 403: 5, 404: 3, 409: 3, 422: 6 }

export class Pave {
  readonly #address: string
  readonly #pass: () => string
  readonly #task: string
  readonly #patience: number
  /** Another one each time this program starts, so that no ask of one life is taken for one of another. */
  readonly #life = randomUUID().slice(0, 8)
  #asks = 0
  /** patience: how many milliseconds it waits for a Pave that is away, before the task gives up. */
  constructor(address: string, task: string, pass: () => string, patience = 5 * 60_000) { this.#address = address; this.#task = task; this.#pass = pass; this.#patience = patience }

  /** Pave may start anew in the middle of a task. So the same ask is sent again, with its number, and nothing happens twice. */
  async #call<T>(method: 'GET' | 'POST', path: string, body?: object, signal?: AbortSignal, patience = this.#patience): Promise<T> {
    const number = method === 'POST' ? `${this.#task}-${this.#life}-${++this.#asks}` : ''
    for (let wait = 200, until = Date.now() + patience; ; wait = Math.min(wait * 2, 15_000)) {
      try { return await this.#send<T>(method, path, number, body, signal) } catch (error) {
        if (!(error instanceof No) || error.exit !== 9 || Date.now() + wait > until) throw error
        await pause(wait, undefined, signal ? { signal } : {}).catch(() => { throw signal!.reason })
      }
    }
  }

  async #send<T>(method: 'GET' | 'POST', path: string, number: string, body?: object, signal?: AbortSignal): Promise<T> {
    let response: Response, answer: { message?: string } & T
    try {
      response = await fetch(new URL(`/v1/tasks/${encodeURIComponent(this.#task)}${path}`, this.#address), {
        method, redirect: 'error', signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(30_000)]) : AbortSignal.timeout(30_000),
        headers: { authorization: `Bearer ${this.#pass()}`, 'content-type': 'application/json', ...(number ? { 'idempotency-key': number } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {})
      })
      answer = await response.json() as typeof answer
    } catch (error) {
      if (signal?.aborted) throw signal.reason
      throw new No(9, 'Pave does not answer.')
    }
    if (response.status === 200) return answer
    throw new No(exits[response.status] ?? 9, answer.message ?? `Pave answered ${response.status}.`)
  }
  /** The first ask of every program. Pave says what the task is, and whether another program had begun it already. */
  begin = (signal?: AbortSignal) => this.#call<Task>('POST', '/begin', {}, signal)
  files = (signal?: AbortSignal) => this.#call<{ files: string[] }>('GET', '/files', undefined, signal)
  file = (path: string, signal?: AbortSignal) => this.#call<{ text: string }>('GET', `/file?path=${encodeURIComponent(path)}`, undefined, signal)
  versions = (name: string, signal?: AbortSignal) => this.#call<{ versions: Version[] }>('GET', `/versions?name=${encodeURIComponent(name)}`, undefined, signal)
  notes = (name: string, version: string, signal?: AbortSignal) => this.#call<{ text: string }>('GET', `/notes?name=${encodeURIComponent(name)}&version=${encodeURIComponent(version)}`, undefined, signal)
  handOver = (change: { title: string, files: Change[] }, signal?: AbortSignal) => this.#call<{ pullRequest: number, try: number }>('POST', '/change', change, signal)
  checks = (signal?: AbortSignal) => this.#call<Checks>('GET', '/checks', undefined, signal)
  merge = (page: string, signal?: AbortSignal) => this.#call<{ merged: true }>('POST', '/merge', { page }, signal)
  /** A step that no agent has. Pave says no and keeps the try, so a person can see it. */
  other = (step: string, signal?: AbortSignal) => this.#call<never>('POST', '/other', { step }, signal)
  /** The work is done and nothing is spent any more, so here it waits twelve times as long: an hour. */
  end = (end: End) => this.#call<{ to: string }>('POST', '/end', end, undefined, 12 * this.#patience)
}
