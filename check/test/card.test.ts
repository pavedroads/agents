import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkCard } from '../card.ts'

const good = readFileSync(join(import.meta.dirname, '../../upkeep/agent.yaml'), 'utf8')
const said = (text: string) => checkCard('upkeep/agent.yaml', text).remarks.map(remark => `${remark.line}: ${remark.message}`)
const lineOf = (text: string, part: string) => text.split('\n').findIndex(line => line.includes(part)) + 1

test('The card of upkeep is good', () => assert.deepEqual(said(good), []))

test('One agent for everything', () => {
  const text = good.replace('may: [', 'may: [read-logs, ')
  assert.deepEqual(said(text), [`${lineOf(text, 'may:')}: read-logs stands alone, or with answer. An agent that reads logs answers the person who asked, and does nothing else. This has to be two agents.`])
  assert.deepEqual(said(good.replace(/may: .*/, 'may: [read-logs, answer]')), [])
})

test('Elin allowed it', () => {
  for (const word of ['approve', 'yes', 'say-yes']) assert.match(said(good.replace('merge]', `${word}]`))[0]!, /No\. An agent is never one of the two\./, word)
  for (const word of ['shell', 'set-secret', 'open-a-door']) assert.match(said(good.replace('merge]', `${word}]`))[0]!, new RegExp(`there is no ${word} for an agent`), word)
  assert.deepEqual(said(`${good}secrets: [bank]\n`), [`${good.split('\n').length}: secrets is not a key.`])
  assert.match(said(good.replace('update-dependencies:', 'approve-production:'))[0]!, /is no work for an agent/)
})

test('Each mistake is said with its line', () => {
  assert.deepEqual(said(good.replace(/lead: .*\n/, '')), ['1: lead is missing.'])
  assert.deepEqual(said(good.replace('checkout: 0', 'checkout: 4')), [`${lineOf(good, 'checkout:')}: levels: 4 does not exist. Use 0, 1, 2, 3.`])
  assert.deepEqual(said(good.replace(', budget: £2 a run', '')), [`${lineOf(good, 'limits:')}: limits: budget is missing.`])
  assert.match(said(good.replace('£2 a run', '2 dollars'))[0]!, /write pounds like this/)
  assert.match(said(good.replace('2027-03-31', '2027-02-31'))[0]!, /write a day like this/)
  assert.match(said(good.replace('v1 ', 'newest '))[0]!, /their version, such as v12/)
  assert.match(said('name: [')[0]!, /We can't read this line/)
})
