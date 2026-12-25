// Counts what each task has spent, in whole tokens, so that no sum is ever rounded.
// Each call is written down twice: before it goes out with the most that it can cost, and afterwards with what it did cost.
// So nothing is forgotten, also when this program or its machine ends in the middle of a call.
import { randomUUID } from 'node:crypto'
import { appendFileSync, existsSync, readFileSync, truncateSync } from 'node:fs'
import type { Model } from '../limits/data.js'

export type Usage = { input_tokens: number, output_tokens: number, cache_read_input_tokens?: number | null, cache_creation_input_tokens?: number | null }
type Line = { call: string, task: string, model: string, read: number, stored: number, again: number, written: number, at: string }

/** Text that the maker stores for later may cost more than text it only reads. Without a price we take the double. */
export const priceStored = (price: Model['price']) => price.stored ?? price.read * 2

/** Millionths of a pound. Prices are pounds for a million tokens, so one token costs as many millionths as its price says. */
export function costOf(line: Pick<Line, 'read' | 'stored' | 'again' | 'written'>, price: Model['price']): number {
  const pence = (pounds: number) => Math.round(pounds * 100)
  return (line.read * pence(price.read) + line.stored * pence(priceStored(price)) + line.again * pence(price.again) + line.written * pence(price.written)) / 100
}

/** Why nobody could count with this price, or an empty text. */
export function wrongPrice(price: Partial<Model['price']> | undefined): string {
  const good = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0
  const wrong = (['read', 'again', 'written'] as const).find(key => !good(price?.[key])) ?? (price?.stored !== undefined && !good(price.stored) ? 'stored' : undefined)
  return wrong ? `price: ${wrong} is missing, or is no number of pounds. Write read, again and written, such as {read: 4.00, again: 0.40, written: 20.00}.` : ''
}

export class Count {
  #tasks = new Map<string, Map<string, Line>>()
  #file: string | undefined
  #models: Record<string, Model>
  constructor(models: Record<string, Model>, file?: string, say: (message: string) => void = () => {}) {
    this.#models = models
    this.#file = file
    if (!file || !existsSync(file)) return
    const text = readFileSync(file, 'utf8'), whole = text.slice(0, text.lastIndexOf('\n') + 1)
    // The machine went off in the middle of the last line. Either its call never went out, or the line before says the most that it can have cost.
    if (whole !== text) { truncateSync(file, Buffer.byteLength(whole)); say('The last line of the count was cut off, so it is gone. Its call counts as the dearest one, if it went out.') }
    for (const [i, one] of whole.split('\n').entries()) {
      if (one) try { this.#keep(JSON.parse(one) as Line) } catch { throw new Error(`Line ${i + 1} of the count is broken. Somebody has to look: what it held would be forgotten.`) }
    }
  }
  #keep(line: Line) {
    if (!this.#models[line.model]) throw new Error(`Nobody knows the price of ${line.model}.`)
    const calls = this.#tasks.get(line.task) ?? new Map<string, Line>()
    this.#tasks.set(line.task, calls.set(line.call, line))
  }
  /** Gives back the number of the call. The same number a second time takes the place of the first. */
  add(task: string, model: string, usage: Usage, call: string = randomUUID()): string {
    const whole = (value: number | null | undefined) => Math.max(0, Math.ceil(Number(value ?? 0)))
    const line = { call, task, model, read: whole(usage.input_tokens), stored: whole(usage.cache_creation_input_tokens), again: whole(usage.cache_read_input_tokens), written: whole(usage.output_tokens), at: new Date().toISOString() }
    if (this.#file) appendFileSync(this.#file, `${JSON.stringify(line)}\n`, { flush: true })
    this.#keep(line)
    return call
  }
  #costs(task: string) { return [...this.#tasks.get(task)?.values() ?? []].map(line => costOf(line, this.#models[line.model]!.price)) }
  /** Millionths of a pound. */
  spent(task: string): number { return this.#costs(task).reduce((sum, cost) => sum + cost, 0) }
  /** How many calls have cost something. */
  calls(task: string): number { return this.#costs(task).filter(cost => cost > 0).length }
}
