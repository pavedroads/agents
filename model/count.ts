// Counts what each task has spent, in whole tokens, so that no sum is ever rounded. One line for each call, so a restart forgets nothing.
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import type { Model } from '../limits/data.js'

export type Usage = { input_tokens: number, output_tokens: number, cache_read_input_tokens?: number | null, cache_creation_input_tokens?: number | null }
type Line = { task: string, model: string, read: number, stored: number, again: number, written: number, at: string }

/** Millionths of a pound. Prices are pounds for a million tokens, so one token costs as many millionths as its price says. */
export function costOf(line: Pick<Line, 'read' | 'stored' | 'again' | 'written'>, price: Model['price'] & { stored?: number }): number {
  const pence = (pounds: number) => Math.round(pounds * 100)
  // Text that the maker stores for later may cost more than text it only reads. Without a price we take the double.
  return (line.read * pence(price.read) + line.stored * pence(price.stored ?? price.read * 2) + line.again * pence(price.again) + line.written * pence(price.written)) / 100
}

export class Count {
  #lines = new Map<string, Line[]>()
  #file: string | undefined
  #models: Record<string, Model>
  constructor(models: Record<string, Model>, file?: string) {
    this.#models = models
    this.#file = file
    if (file && existsSync(file)) for (const text of readFileSync(file, 'utf8').split('\n')) if (text) this.#keep(JSON.parse(text) as Line)
  }
  #keep(line: Line) { this.#lines.set(line.task, [...this.#lines.get(line.task) ?? [], line]) }
  add(task: string, model: string, usage: Usage) {
    const whole = (value: number | null | undefined) => Math.max(0, Math.ceil(Number(value ?? 0)))
    const line = { task, model, read: whole(usage.input_tokens), stored: whole(usage.cache_creation_input_tokens), again: whole(usage.cache_read_input_tokens), written: whole(usage.output_tokens), at: new Date().toISOString() }
    if (this.#file) appendFileSync(this.#file, `${JSON.stringify(line)}\n`)
    this.#keep(line)
  }
  /** Millionths of a pound. */
  spent(task: string): number { return (this.#lines.get(task) ?? []).reduce((sum, line) => sum + costOf(line, this.#models[line.model]!.price), 0) }
  calls(task: string): number { return this.#lines.get(task)?.length ?? 0 }
}
