import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkCard } from '../folder.ts'

const good = readFileSync(join(import.meta.dirname, '../../upkeep/agent.yaml'), 'utf8')
const said = (text: string) => checkCard('upkeep/agent.yaml', text, '2026-12-25').remarks.map(remark => `${remark.line}: ${remark.message}`)
const lineOf = (text: string, part: string) => text.split('\n').findIndex(line => line.includes(part)) + 1

test('The card of upkeep is good', () => assert.deepEqual(said(good), []))

test('One agent for everything', () => {
  const text = good.replace('may: [', 'may: [read-logs, ')
  assert.deepEqual(said(text), [`${lineOf(text, 'may:')}: read-logs stands alone, or with answer. An agent that reads logs answers the person who asked, and does nothing else. So this has to be two agents.`])
  assert.deepEqual(said(good.replace(/may: .*/, 'may: [read-logs, answer]')), [])
})

test('Elin allowed it: the check refuses such a card', () => {
  assert.match(said(good.replace('merge]', 'approve]'))[0]!, /No\. An agent is never one of the two\./)
  for (const word of ['shell', 'set-secret', 'open-a-door']) assert.equal(said(good.replace('merge]', `${word}]`)).length, 1, word)
  assert.deepEqual(said(`${good}secrets: [bank]\n`), [`${good.split('\n').length}: secrets is not a key.`])
  assert.match(said(good.replace('update-dependencies:', 'approve-production:'))[0]!, /is no work for an agent/)
})

test('Each mistake is said with its line', () => {
  assert.deepEqual(said(good.replace(/lead: .*\n/, '')), ['1: lead is missing.'])
  assert.deepEqual(said(good.replace('checkout: 0', 'checkout: 4')), [`${lineOf(good, 'checkout:')}: levels: 4 does not exist. Use 0, 1, 2, 3.`])
  assert.deepEqual(said(good.replace(', budget: £2 a task', '')), [`${lineOf(good, 'limits:')}: limits: budget is missing.`])
  assert.deepEqual(said(good.replace('name: upkeep', 'name: keepup')), [`${lineOf(good, 'name: upkeep')}: name: this file belongs to upkeep. Write upkeep.`])
})
