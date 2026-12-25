// Reads our own two lists, once: levels.yaml and model/models.yaml.
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'

/** @param {string} place */
const read = place => parse(readFileSync(new URL(place, import.meta.url), 'utf8'))

/**
 * @typedef {{
 *   levels: Record<string, string>, steps: Record<string, number>, never: Record<string, string>,
 *   neverChanges: { repositories: string[], files: string[] },
 *   tests: { tasks: number, stopAndAsk: number, goodInHundred: number, rounds: number, everyDays: number },
 *   up: { runs: number, acceptedInHundred: number, agrees: string },
 *   down: { serious: string[], to: number }, askBeforeEnd: number, readAfterwards: { oneIn: number, question: string }, mergesAlone: { files: string[] }
 * }} Levels
 * @typedef {{ partner: string, standIn?: boolean, price: { read: number, again: number, written: number, stored?: number } }} Model
 */

/** @type {Levels} */
export const levels = read('../levels.yaml')
/** @type {Record<string, Model>} */
export const models = read('../model/models.yaml')
