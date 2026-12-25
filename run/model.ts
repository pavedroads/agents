// Asks the model, through our own door. The door holds the key, so there is none here.
export type Block = { type: string, text?: string, id?: string, name?: string, input?: unknown }
export type Tool = { name: string, description: string, input_schema: object }
export type Message = { role: 'user' | 'assistant', content: string | Block[] }
export type Answer = { model: string, content: Block[], stop_reason: string }

/** The money of this task is used up. */
export class NoMoney extends Error {}
/** The model gave no answer that we can use. */
export class NoAnswer extends Error {}

const wait = (ms: number, signal: AbortSignal) => new Promise<void>((done, no) => {
  const timer = setTimeout(done, ms)
  signal.addEventListener('abort', () => { clearTimeout(timer); no(signal.reason) }, { once: true })
})

export class Model {
  readonly #address: string
  readonly #pass: () => string
  readonly #pause: number
  constructor(address: string, pass: () => string, pause = 2_000) { this.#address = address; this.#pass = pass; this.#pause = pause }

  #ask = (path: string, body: object | undefined, signal: AbortSignal) => fetch(new URL(path, this.#address), {
    method: body ? 'POST' : 'GET', signal, redirect: 'error', headers: { authorization: `Bearer ${this.#pass()}`, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {})
  })

  async answer(call: { model: string, max_tokens: number, system: string, messages: Message[], tools: Tool[] }, signal: AbortSignal): Promise<Answer> {
    for (let again = 0; ; again++) {
      let status = 0, answer: Answer & { error?: { message?: string } } | undefined
      try {
        const response = await this.#ask('/v1/messages', call, signal)
        status = response.status
        answer = await response.json() as typeof answer
      } catch { signal.throwIfAborted() }
      if (status === 200 && answer && Array.isArray(answer.content)) {
        if (answer.model !== call.model) throw new NoAnswer(`The answer came from ${answer.model}, and the card names ${call.model}.`)
        return answer
      }
      const says = answer?.error?.message ?? 'The door to the model does not answer.'
      if (status === 402) throw new NoMoney(says)
      if (again === 3 || (status >= 400 && status < 500 && status !== 429)) throw new NoAnswer(says)
      await wait(this.#pause * 2 ** again, signal)
    }
  }
  /** What this task has cost so far, as the door counted it. */
  async cost(): Promise<{ pounds: string, millionths: number, calls: number }> {
    try {
      const response = await this.#ask('/v1/cost', undefined, AbortSignal.timeout(5_000))
      if (response.ok) return await response.json() as { pounds: string, millionths: number, calls: number }
    } catch { /* said below */ }
    return { pounds: 'an unknown sum', millionths: 0, calls: 0 }
  }
}
