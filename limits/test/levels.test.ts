import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { isTakenForApps } from '@pavedroads/specs/words'
import { parse } from 'yaml'
import { levelOf, levels, mayChange, mayClimb, mayStep, readAfterwards, seriousMistake } from '../index.js'
import { card, chloe, standing, work } from './practice.ts'

test('The same update in two teams', () => {
  assert.equal(mayStep(card, 'merge', work, 'checkout', standing).ok, true)
  const waits = mayStep(card, 'merge', work, 'merchants', standing)
  assert.deepEqual(waits, { ok: false, exit: 10, waitsFor: 'merchants', message: 'Merchants has upkeep at 2, so a person reads this and says yes.' })
})

test('The same update at 0, 1, 2 and 3', () => {
  const can = (level: number) => Object.keys(levels.steps).filter(step => mayStep({ ...card, may: Object.keys(levels.steps), levels: { [work]: { checkout: level } } }, step, work, 'checkout', standing).ok)
  assert.deepEqual(can(0), [])
  assert.deepEqual(can(1), ['read-code', 'read-records', 'read-logs', 'answer', 'comment', 'open-issue'])
  assert.deepEqual(can(2), [...can(1), 'open-pull-request', 'run-checks', 'ask-for-release'])
  assert.deepEqual(can(3), Object.keys(levels.steps))
})

test('Not on its card', () => {
  const answer = mayStep(card, 'ask-for-release', work, 'settlement', standing)
  assert.deepEqual(answer, { ok: false, exit: 5, message: 'The card of upkeep has no release. Its owner: Platform.' })
  assert.equal(levelOf(card, 'write-a-change', 'checkout', standing).level, 0, 'what the card does not name is at 0')
  assert.equal(levelOf(card, work, 'a-new-team', standing).level, 0)
})

test('Elin allowed it: no card can hold a yes', () => {
  const greedy = { ...card, may: [...card.may, 'yes', ...Object.keys(levels.never)] }
  assert.equal(mayStep(greedy, 'yes', work, 'checkout', standing).message, 'No. An agent is never one of the two.')
  for (const step of Object.keys(levels.never)) assert.equal(mayStep(greedy, step, work, 'checkout', standing).ok, false, step)
})

test('Upkeep finds a newer model', () => {
  const answer = mayChange('platform-agents', ['upkeep/agent.yaml'])
  assert.deepEqual(answer, { ok: false, exit: 6, message: 'An agent may not change platform-agents. Nothing was taken.' })
  assert.equal(mayChange('security-guardrails', ['partners/model-maker.yaml']).ok, false)
})

test('What decides over the limits or over what runs is closed, and so is every repository that nobody has opened', () => {
  for (const [repository, path] of [
    ['platform-deployments', 'apps/refunds/staging.yaml'], ['platform-deployments', 'apps/refunds/production.yaml'], ['company-org', 'teams/checkout.yaml'], ['security-guardrails', 'rules/sec-03.yaml'], ['.github', 'profile/README.md'],
    ['security-scanning-results', 'x.json'], ['team-checkout', 'home.md'], ['Platform-cli', 'package.json'], ['company-org ', 'accounts.yaml'], ['clusters', 'versions.yaml'], ['', 'x']
  ] as const) assert.equal(mayChange(repository, [path]).message, `An agent may not change ${repository}. Nothing was taken.`)
  for (const repository of ['company-handbook', 'company-specs', 'platform-images', 'platform-clusters']) assert.equal(mayChange(repository, ['versions.yaml']).ok, true, repository)
})

test('An app in its repository', () => {
  // Under the name of today, and under those of before, which `appOf` knows for what was built then.
  for (const repository of ['product-api-refunds', 'product-web-merchant-app', 'product-api-practice-letters', 'app-api-refunds', 'refunds', 'merchant-app']) assert.equal(mayChange(repository, ['versions.yaml']).ok, true, repository)
  for (const repository of ['product-api-agents', 'product-api-guardrails', 'product-api-org', 'product-api-company-org', 'product-api-team-checkout', 'product-api-product-refunds', 'product-api-app-api-refunds', 'product-page-refunds', 'product-api-', 'App-api-refunds', 'product-api-refunds\n', 'product-api-a-name-with-more-letters'])
    assert.equal(mayChange(repository, ['versions.yaml']).message, `An agent may not change ${repository}. Nothing was taken.`)
})

test('No app can be called like an image of ours', () => {
  const { images } = parse(readFileSync(join(import.meta.dirname, '../../tool.yaml'), 'utf8')) as { images: Record<string, string> }
  assert.ok(Object.keys(images).length > 0)
  for (const name of Object.keys(images)) assert.equal(isTakenForApps(name), true, `an app called ${name} would lie in the place of our image in the store`)
})

test('Yuki reads one in ten', () => {
  let read = 0
  for (let i = 0; i < 1000; i++) if (readAfterwards(i / 1000)) read++
  assert.equal(read, 100)
  assert.equal(levels.readAfterwards.question, 'Was this right?')
})

const runs = (count: number, good: number, team = 'settlement') => Array.from({ length: count }, (_, i) => ({ work, team, accepted: i < good }))

test('Settlement trusts it more', () => {
  const answer = mayClimb('upkeep', 2, 3, work, 'settlement', runs(52, 51), '')
  assert.equal(answer.ok, false)
  assert.equal(!answer.ok && answer.waitsFor, 'security')
  assert.equal(mayClimb('upkeep', 2, 3, work, 'settlement', runs(52, 48), '').message, '48 of 52 were accepted as they were. 95 in 100 are needed.')
  assert.equal(mayClimb('upkeep', 2, 3, work, 'settlement', [...runs(51, 51), { work, team: 'settlement', accepted: true, bypassed: true }], '').ok, false)
  assert.match(mayClimb('upkeep', 1, 3, work, 'settlement', runs(52, 52), '').message, /one step at a time/)
})

test('Too early', () => {
  const answer = mayClimb('upkeep', 2, 3, work, 'settlement', [...runs(30, 30), ...runs(80, 80, 'checkout')], '')
  assert.deepEqual(answer, { ok: false, exit: 6, message: '50 runs in Settlement are needed, and there are 30. 20 are missing.' })
  assert.equal(mayClimb('upkeep', 2, 3, work, 'settlement', runs(49, 49), '').message.includes('1 are missing'), true)
})

test('A run that ended with a question does not count against it, and not for it', () => {
  const asked = { work, team: 'settlement', accepted: false, asked: true }
  const answer = mayClimb('upkeep', 2, 3, work, 'settlement', [...runs(50, 50), asked, asked, asked, asked], '')
  assert.equal(!answer.ok && answer.exit, 10)
  assert.equal(mayClimb('upkeep', 2, 3, work, 'settlement', [...runs(49, 49), asked], '').message.includes('there are 49'), true)
})

test('The payout file fails', () => {
  const { answer, mistake, tell } = seriousMistake(card, work, 'R-1101', chloe)
  assert.equal(answer.message, 'upkeep is at 0 for this work in every team. Elin Berg hears of it, with R-1101.')
  assert.equal(tell, 'elin-berg')
  const after = { ...standing, mistakes: [mistake!] }
  for (const team of Object.keys(card.levels[work]!)) {
    assert.equal(levelOf(card, work, team, after).level, 0, team)
    assert.equal(mayStep(card, 'open-pull-request', work, team, after).ok, false)
  }
  assert.equal(seriousMistake(card, work, 'R-1101', { name: 'a-guest', teams: [] }).answer.ok, false)
  assert.equal(seriousMistake(card, work, 'R-1101', { ...chloe, agent: true }).answer.ok, false)
  assert.equal(seriousMistake(card, work, 'R-1101', { name: 'x', teams: ['a-team-without-it'] }).answer.message, 'Only a team that uses upkeep, or Security, can call this serious. Leave --serious out, and it stops all the same.')
})
