// What this repository promises beside the form of a card: instructions that never change once used, tests, results and the page of each agent.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { checkFile } from '@pavedroads/specs/check'
import { parse } from 'yaml'
import { milliseconds, models, whyClosed } from '../limits/index.js'
import type { Card, Tests } from '../limits/level.js'
import type { Partner } from '../limits/partner.js'
import type { Model } from '../limits/data.js'
import { wrongPrice } from '../model/count.ts'
import { pageOf } from './page.ts'
import { readTests } from './results.ts'

export type Remark = { file: string, line: number, message: string }

/** The form of a card is agreed in company-specs, and the program that checks it comes from there. */
export function checkCard(file: string, text: string, today: string): { card?: Card, remarks: Remark[] } {
  const { problems } = checkFile(`platform-agents/${file}`, text, { today })
  const remarks = problems.map(({ line, message }) => ({ file, line, message: message.startsWith('read-logs stands alone') ? `${message} So this has to be two agents.` : message }))
  return remarks.length ? { remarks } : { card: parse(text) as Card, remarks }
}

export const digestOf = (text: string) => `sha256:${createHash('sha256').update(text).digest('hex')}`

export type Agent = { folder: string, card: Card, instructions: string, digest: string, tests: Tests[] }

/** Every folder with an agent.yaml is an agent. */
export const agentsIn = (root: string) => readdirSync(root, { withFileTypes: true })
  .filter(entry => entry.isDirectory() && existsSync(join(root, entry.name, 'agent.yaml'))).map(entry => entry.name).sort()

/** Without a whole price nobody can count what a model costs. text: the file itself, for the line. */
export function checkModels(list: Record<string, Model>, text: string): Remark[] {
  const lines = text.split('\n')
  return Object.entries(list).flatMap(([name, model]) => {
    const message = typeof model?.partner !== 'string' ? 'partner: which company makes it?' : wrongPrice(model.price)
    return message ? [{ file: 'model/models.yaml', line: lines.findIndex(line => line.startsWith(`${name}:`)) + 1, message: `${name}: ${message}` }] : []
  })
}

/** partners: the files of security-guardrails/partners by name, when the caller has them. */
export function checkFolder(root: string, folder: string, today: string, partners?: Record<string, Partner>): { agent?: Agent, remarks: Remark[] } {
  const file = `${folder}/agent.yaml`
  const written = readFileSync(join(root, file), 'utf8'), { card, remarks } = checkCard(file, written, today)
  if (!card) return { remarks }
  const say = (where: string, message: string, key = '') => { remarks.push({ file: where, line: Math.max(1, written.split('\n').findIndex(line => key && line.trimStart().startsWith(`${key}:`)) + 1), message }) }

  const model = models[card.model.name]
  if (!model) say('model/models.yaml', `${card.model.name} does not stand here, so nobody can count what it costs. Add a line with its price.`)
  else if (model.partner !== card.model.partner) say(file, `partner: ${card.model.name} comes from ${model.partner}.`, 'partner')
  const closed = partners && whyClosed(card, partners[card.model.partner], today)
  if (closed) say(file, closed, 'partner')

  // The program of a task holds its time. Its workspace has a harder end after 35 minutes, in case the program does not: programs/agents.yaml in platform-clusters. A longer time would be cut off there, in the middle.
  if (milliseconds(card.limits.time) > 30 * 60_000) say(file, 'time: 30 minutes at most. The workspace of a task ends after 35 (programs/agents.yaml in platform-clusters), so that number has to change first.', 'limits')

  const { tests, remarks: wrong } = readTests(root, folder, today)
  remarks.push(...wrong)
  const versions = existsSync(join(root, folder, 'instructions')) ? readdirSync(join(root, folder, 'instructions')) : []
  if (!versions.includes(`${card.model.instructions}.md`)) {
    say(file, `There is no ${folder}/instructions/${card.model.instructions}.md.`, 'instructions')
    return { remarks }
  }
  const text = (version: string) => readFileSync(join(root, folder, 'instructions', `${version}.md`), 'utf8')
  for (const [version, digest] of new Map(tests.map(test => [test.instructions, test.digest]))) {
    const place = `${folder}/instructions/${version}.md`
    if (!versions.includes(`${version}.md`)) say(place, `${version} was used, so it stays here.`)
    else if (digestOf(text(version)) !== digest) say(place, `${version} was used, so it never changes. Write the next version.`)
  }
  const agent = { folder, card, instructions: text(card.model.instructions), digest: digestOf(text(card.model.instructions)), tests }
  const page = join(root, folder, 'README.md')
  if (!existsSync(page) || readFileSync(page, 'utf8') !== pageOf(agent)) say(`${folder}/README.md`, 'This page is not current. Run: npm run check -- --write')
  return { agent, remarks }
}
