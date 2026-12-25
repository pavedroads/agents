// Reads one card and says what is wrong with it, each with its line. The form is agreed in specs/agent-card.
import { LineCounter, isMap, isScalar, isSeq, parseDocument } from 'yaml'
import { levels, milliseconds, pounds } from '../limits/index.js'
import type { Card } from '../limits/level.js'

export type Remark = { file: string, line: number, message: string }

const keys = ['apiVersion', 'kind', 'name', 'owner', 'purpose', 'lead', 'ends', 'model', 'may', 'levels', 'limits', 'handsOverTo']
/** Work that no agent ever does, by whatever name somebody gives it. */
const neverWork = /(^|-)(yes|approve|approval|approvals|rule|rules|access|right|rights|partner|partners|secret|secrets|exception|exceptions)(-|$)/
const name = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/

export function checkCard(file: string, text: string): { card?: Card, remarks: Remark[] } {
  const counter = new LineCounter()
  const doc = parseDocument(text, { lineCounter: counter })
  const remarks: Remark[] = []
  const lineOf = (path: (string | number)[]): number => {
    for (let length = path.length; length > 0; length--) {
      const parent = doc.getIn(path.slice(0, length - 1), true), last = path[length - 1]
      const node = isMap(parent) ? parent.items.find(pair => isScalar(pair.key) && String(pair.key.value) === String(last))?.key
        : isSeq(parent) ? parent.items[Number(last)] : undefined
      const range = (node as { range?: [number, number, number] } | undefined)?.range
      if (range) return counter.linePos(range[0]).line
    }
    return 1
  }
  const say = (path: (string | number)[], message: string) => { remarks.push({ file, line: lineOf(path), message }) }
  if (doc.errors.length || doc.warnings.length) {
    return { remarks: [{ file, line: (doc.errors[0] ?? doc.warnings[0])?.linePos?.[0].line ?? 1, message: "We can't read this line. A tab, a colon or an open bracket is the usual reason." }] }
  }
  const data = doc.toJS() as Card & { apiVersion: string, kind: string }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return { remarks: [{ file, line: 1, message: 'This is no card.' }] }

  for (const key of keys) if (data[key as keyof typeof data] === undefined || data[key as keyof typeof data] === null) say([], `${key} is missing.`)
  for (const key of Object.keys(data)) if (!keys.includes(key)) say([key], `${key} is not a key.`)
  if (remarks.length) return { remarks }

  if (data.apiVersion !== 'pavedroads.dev/v1') say(['apiVersion'], 'apiVersion is missing or unknown. Write pavedroads.dev/v1.')
  if (data.kind !== 'Agent') say(['kind'], `kind: ${data.kind} does not belong here. Write Agent.`)
  for (const key of ['name', 'owner'] as const) if (!name.test(String(data[key])) || String(data[key]).length > 20) say([key], `${data[key]}: use lower case, digits and hyphens, at most 20.`)
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(String(data.lead))) say(['lead'], `${data.lead}: write the name on GitHub, in lower case.`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data.ends)) || new Date(`${data.ends}T00:00:00Z`).toJSON()?.slice(0, 10) !== data.ends) say(['ends'], 'ends: write a day like this: 2027-03-31.')
  for (const key of ['name', 'partner', 'instructions'] as const) if (typeof data.model[key] !== 'string') say(['model'], `model: ${key} is missing.`)
  for (const key of Object.keys(data.model)) if (!['name', 'partner', 'instructions'].includes(key)) say(['model', key], `${key} is not a key.`)
  if (!/^v[1-9]\d*$/.test(String(data.model.instructions))) say(['model', 'instructions'], 'instructions: their version, such as v12.')

  if (!Array.isArray(data.may) || !data.may.length) say(['may'], 'may takes a list: [open-pull-request, run-checks].')
  else {
    data.may.forEach((step, i) => {
      if (/yes|approv/.test(String(step))) say(['may', i], 'No. An agent is never one of the two.')
      else if (!Object.hasOwn(levels.steps, step)) say(['may', i], `may: there is no ${step} for an agent. Use ${Object.keys(levels.steps).join(', ')}.`)
    })
    if (data.may.includes('read-logs') && data.may.some(step => !['read-logs', 'answer'].includes(step))) say(['may'], 'read-logs stands alone, or with answer. An agent that reads logs answers the person who asked, and does nothing else. This has to be two agents.')
  }
  for (const [work, teams] of Object.entries(data.levels)) {
    if (neverWork.test(work)) say(['levels', work], `levels: ${work} is no work for an agent. A person does it.`)
    if (typeof teams !== 'object' || teams === null) { say(['levels', work], `${work} takes a number for each team: {checkout: 3}.`); continue }
    for (const [team, level] of Object.entries(teams)) if (![0, 1, 2, 3].includes(level as number)) say(['levels', work, team], `levels: ${level} does not exist. Use 0, 1, 2, 3.`)
  }
  for (const key of ['tries', 'time', 'budget'] as const) if (data.limits[key] === undefined) say(['limits'], `limits: ${key} is missing.`)
  for (const key of Object.keys(data.limits)) if (!['tries', 'time', 'budget'].includes(key)) say(['limits', key], `${key} is not a key.`)
  if (data.limits.tries !== undefined && !(Number.isInteger(data.limits.tries) && Number(data.limits.tries) > 0)) say(['limits', 'tries'], 'tries takes a whole number, such as 3.')
  for (const [key, read] of [['time', milliseconds], ['budget', pounds]] as const) {
    try { if (data.limits[key] !== undefined) read(String(data.limits[key])) } catch (error) { say(['limits', key], (error as Error).message) }
  }
  return remarks.length ? { remarks } : { card: data, remarks }
}
