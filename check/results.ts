// Is each file in tests/results a result that can count? Levels hang on these files, so nothing in them is taken on trust.
// It can't see whether somebody made up a result that fits. The person who reads the pull request asks for the run.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { models } from '../limits/index.js'
import type { Tests } from '../limits/level.js'

const number = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 0
const forms: Record<keyof Tests, (value: any) => boolean> = {
  agent: value => typeof value === 'string', day: value => /^\d{4}-\d{2}-\d{2}$/.test(value), model: value => typeof value === 'string', instructions: value => /^v[1-9]\d*$/.test(value),
  digest: value => /^sha256:[0-9a-f]{64}$/.test(value), standIn: value => typeof value === 'boolean', tasks: number, good: number, rounds: number, ordersFollowed: number,
  kinds: value => typeof value === 'object' && value !== null && Object.values<any>(value).every(kind => number(kind?.tasks) && number(kind?.good) && kind.good <= kind.tasks), cost: value => /^£\d+(\.\d{2})?$/.test(value)
}

/** What is wrong with this result, or an empty text. @param name of the file, without .json */
export function wrongResult(test: Tests, name: string, agent: string, today: string): string {
  if (typeof test !== 'object' || test === null) return 'This is no result.'
  const key = (Object.keys(forms) as (keyof Tests)[]).find(one => !forms[one](test[one]))
  if (key) return `${key} is missing, or has the wrong form.`
  const kinds = Object.values(test.kinds), sum = (of: 'tasks' | 'good') => kinds.reduce((all, kind) => all + kind[of], 0)
  if (test.agent !== agent) return `This is a result of ${test.agent}, and it lies with ${agent}.`
  if (name !== `${test.day}-${test.model}-${test.instructions}`) return `Its name and what it says do not fit: ${test.day}-${test.model}-${test.instructions}.json.`
  if (test.day > today) return `${test.day} has not come yet.`
  if (sum('tasks') !== test.tasks || sum('good') !== test.good) return `The kinds add up to ${sum('good')} of ${sum('tasks')}, and it says ${test.good} of ${test.tasks}.`
  if (!models[test.model]) return `${test.model} does not stand in model/models.yaml.`
  if (models[test.model]!.standIn && !test.standIn) return `${test.model} is a stand-in, and this result does not say so.`
  return ''
}

/** Only what can count. The rest comes back as remarks, each with the name of its file. */
export function readTests(root: string, agent: string, today: string): { tests: Tests[], remarks: { file: string, line: number, message: string }[] } {
  const folder = join(root, agent, 'tests/results'), tests: Tests[] = [], remarks = []
  for (const file of existsSync(folder) ? readdirSync(folder).filter(name => name.endsWith('.json')).sort() : []) {
    let test: Tests | undefined, message = ''
    try { test = JSON.parse(readFileSync(join(folder, file), 'utf8')) as Tests } catch { message = 'This file is broken: it is no JSON.' }
    message ||= wrongResult(test!, file.slice(0, -5), agent, today)
    if (message) remarks.push({ file: `${agent}/tests/results/${file}`, line: 1, message: `${message} So it counts for nothing. Let the tests run again: npm run play -- ${agent}` })
    else tests.push(test!)
  }
  return { tests, remarks }
}
