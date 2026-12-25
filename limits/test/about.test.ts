import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calls, examplesOf, wrongWithAsk, type Call } from '@pavedroads/specs/api'
import { aboutAgent, type Answer, type Card, type Person, type Standing, type Switch, type Tests } from '../index.js'
import { card, standing, work } from './practice.ts'

/** What is wrong with an answer, by the form that the contract gives it. */
const wrongWith = (agents: object[]) => wrongWithAsk({ operation: { requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Agents' } } } } } } as unknown as Call, { agents })

test('What everybody can see about an agent is what the contract wants', () => {
  const about = aboutAgent(card, standing)
  const [example] = examplesOf(calls.find(call => call.operation.operationId === 'agents')!.operation)
  assert.deepEqual(Object.keys(about).sort(), Object.keys(example!.value.agents[0]).sort())
  assert.deepEqual([about.name, about.team, about.lead, about.level, about.counts], ['upkeep', 'platform', 'Elin Berg', 3, true])
  const stopped = aboutAgent(card, { ...standing, paused: { by: 'daniel-cho', reason: 'INC-231' } }, 'R-1120')
  assert.deepEqual([stopped.counts, stopped.paused], [true, 'R-1120'], 'paused is one thing, and what it has earned another')
  assert.deepEqual(wrongWith([about, stopped]), [])
  assert.notDeepEqual(wrongWith([{ ...about, level: 4 }]), [])
})

test('Levels that do not count say why', () => {
  const played = aboutAgent({ ...card, model: { ...card.model, name: 'stand-in-1' } }, standing)
  assert.deepEqual([played.counts, played.why], [false, 'Tried with a stand-in. No model has worked here yet.'])
  assert.deepEqual(wrongWith([played]), [])
  const after = aboutAgent(card, { ...standing, mistakes: [{ work, record: 'R-1101' }] })
  assert.deepEqual([after.level, ...Object.values(after.levels[work]!)], [0, 0, 0, 0, 0, 0], 'a serious mistake counts before the card says so')
  assert.deepEqual([after.counts, after.why], [false, 'upkeep made a serious mistake: R-1101. It is at 0 for this work in every team, until its card says so too.'])
  assert.deepEqual(wrongWith([after]), [])
})

test('Pave can write down the kinds of all that it hands in and gets back', () => {
  const today: Standing = standing, it: Card = card, tests: Tests[] = today.tests ?? [], who: Person = { name: 'leila-haddad', teams: ['checkout'] }, now: Switch = {}
  const answer: Answer = { ok: true, message: `${it.name} ${tests.length} ${who.name} ${Object.keys(now).length}` }
  assert.ok(answer.ok)
})
