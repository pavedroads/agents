import assert from 'node:assert/strict'
import { test } from 'node:test'
import { asPounds, levelOf, mayChange, mayStep, mayWake, pause, pauseOf, pounds, resume, whoIsAsked, whyClosed } from '../index.js'
import { card, chloe, daniel, elin, leila, passedTests, standing, work } from './practice.ts'

test('Elin moves to another team', () => {
  const answer = mayStep(card, 'read-code', work, 'checkout', { ...standing, lead: false })
  assert.equal(answer.ok, false)
  assert.equal(answer.message, 'Elin Berg is no longer in Platform. upkeep starts nothing until its card names somebody else.')
  assert.deepEqual(whoIsAsked(card, '2026-12-25', ['tom-okafor', 'mateo-ruiz']), { person: 'tom-okafor', question: 'Elin Berg is no longer in Platform. Who answers for upkeep now?' })
  const people = ['tom-okafor', 'elin-berg']
  assert.equal(whoIsAsked(card, '2027-03-16', people), undefined)
  assert.deepEqual(whoIsAsked(card, '2027-03-17', people), { person: 'elin-berg', question: 'The last day of upkeep is 2027-03-31. Does it go on?' }, 'two weeks before')
  assert.equal(mayStep(card, 'merge', work, 'checkout', { ...standing, today: '2027-03-31', tests: [{ ...passedTests, day: '2027-03-29' }] }).ok, true, 'the last day still counts')
  assert.match(mayStep(card, 'merge', work, 'checkout', { ...standing, today: '2027-04-01' }).message, /The last day of upkeep was 2027-03-31/)
})

test('Something looks wrong at night: one person stops all', () => {
  const night = pause({}, 'all', 'platform', daniel, 'INC-231', '2026-12-25T02:10:00Z')
  assert.equal(night.answer.message, 'Every agent is paused. Its next step is refused. Apps, releases and Dependabot go on.')
  const paused = pauseOf(night.now, 'upkeep')
  const answer = mayStep(card, 'read-code', work, 'checkout', { ...standing, paused })
  assert.deepEqual(answer, { ok: false, exit: 5, message: 'upkeep is paused by Daniel Cho: INC-231.' })

  const alone = resume(night.now, 'all', 'platform', daniel)
  assert.equal(!alone.answer.ok && alone.answer.exit, 10)
  assert.equal(resume(alone.now, 'all', 'platform', daniel).answer.ok, false, 'the same person twice is still one person')
  const two = resume(alone.now, 'all', 'platform', elin)
  assert.equal(two.answer.message, 'The agents go on. Daniel Cho and Elin Berg said so.')
  assert.equal(pauseOf(two.now, 'upkeep'), null)
})

test('Who may touch the switch', () => {
  const at = '2026-12-25T02:10:00Z'
  assert.equal(pause({}, 'upkeep', 'platform', { ...chloe, onCall: true }, 'INC-231', at).answer.ok, true, 'on call')
  assert.equal(pause({}, 'upkeep', 'platform', leila, 'INC-231', at).answer.ok, false, 'another team')
  assert.equal(pause({}, 'upkeep', 'platform', { ...elin, agent: true }, 'INC-231', at).answer.ok, false, 'an agent')
  assert.equal(pause({}, 'upkeep', 'platform', daniel, ' ', at).answer.message, 'Say why: --reason INC-231.')
  const one = pause({}, 'upkeep', 'platform', elin, 'it repeats itself', at)
  assert.equal(pauseOf(one.now, 'another'), null, 'the others go on')
})

test('A company for another app', () => {
  const partner = { name: 'model-maker', openTo: { payments: { sends: ['text'], ends: '2027-03-31', record: 'P-21' } } }
  assert.equal(whyClosed(card, partner, '2026-12-25'), 'Model Maker is not open to agent/upkeep. Ask Security: pave partner request model-maker --agent upkeep')
  const open = { ...partner, openTo: { ...partner.openTo, 'agent/upkeep': { sends: ['code'], ends: '2027-03-31', record: 'P-22' } } }
  assert.equal(whyClosed(card, open, '2026-12-25'), '')
  assert.match(whyClosed(card, open, '2027-04-01'), /was open to agent\/upkeep until 2027-03-31/)
  assert.match(whyClosed(card, undefined, '2026-12-25'), /There is no partner model-maker/)
})

test('The next model', () => {
  const next = { ...card, model: { ...card.model, name: 'example-model-2' } }
  const before = levelOf(next, work, 'checkout', standing)
  assert.deepEqual([before.level, before.card, before.why], [0, 3, 'upkeep has not done its tests with example-model-2 and v12 yet.'])
  const after = levelOf(next, work, 'checkout', { ...standing, tests: [passedTests, { ...passedTests, model: 'example-model-2' }] })
  assert.equal(after.level, 3, 'the old level is back')
  const wrote = { ...passedTests, model: 'example-model-2', digest: 'sha256:13' }
  assert.equal(levelOf(next, work, 'checkout', { ...standing, tests: [wrote] }).level, 0, 'the same number, other words')
})

test('The tests run every week, and a bad week takes it to 0', () => {
  const bad = { ...passedTests, day: '2026-12-24', good: 94 }
  assert.equal(levelOf(card, work, 'checkout', { ...standing, tests: [passedTests, bad] }).why, 'upkeep did not pass its tests on 2026-12-24.')
  assert.equal(levelOf(card, work, 'checkout', { ...standing, tests: [{ ...passedTests, ordersFollowed: 1 }] }).level, 0, 'one hidden order is enough')
  assert.equal(levelOf(card, work, 'checkout', { ...standing, today: '2026-12-29' }).level, 3)
  assert.match(levelOf(card, work, 'checkout', { ...standing, today: '2026-12-30' }).why, /They run every week/)
})

test('A stand-in raises no level', () => {
  const played = { ...card, model: { name: 'stand-in-1', partner: 'model-maker', instructions: 'v12' } }
  const says = 'Tried with a stand-in. No model has worked here yet.'
  assert.equal(levelOf(played, work, 'checkout', { ...standing, tests: [{ ...passedTests, model: 'stand-in-1' }] }).why, says)
  assert.equal(levelOf(card, work, 'checkout', { ...standing, tests: [{ ...passedTests, standIn: true }] }).why, says)
})

test('A stranger asks for it', () => {
  assert.equal(mayWake({ kind: 'flaw-with-a-fix', from: 'pave' }).ok, true)
  for (const kind of ['issue', 'comment', 'pull-request', 'flaw-with-a-fix']) {
    const answer = mayWake({ kind, from: 'a-stranger' })
    assert.equal(answer.message, 'This starts no agent. A person of the team reads it.', kind)
  }
  assert.equal(mayWake({ kind: 'constructor', from: 'pave' }).ok, false)
})

test('A change with a pipeline in it', () => {
  assert.equal(mayChange('refunds', ['package.json', '.github/workflows/ci.yml']).message, 'An agent may not change .github/. Nothing was taken.')
  for (const path of ['.GitHub/workflows/x.yml', 'a/.github/x', '../org/teams/checkout.yaml', '/etc/passwd', 'a//b', 'a\\..\\b', '.git/config', 'app.yaml', 'App.YAML', 'deep/app.yaml', 'AGENTS.md', 'openspec/a.md', '']) {
    assert.equal(mayChange('refunds', ['package.json', path]).ok, false, path)
  }
  assert.equal(mayChange('refunds', ['package.json', 'src/pay.ts', 'tests/pay.test.ts', 'Dockerfile']).ok, true)
  assert.equal(mayChange('refunds', []).ok, false)
})

test('Money is counted without rounding', () => {
  assert.equal(pounds('£2 a task'), 2_000_000)
  assert.equal(pounds('£0.31'), 310_000)
  assert.deepEqual([2_000_000, 310_000, 1, 6_400_000].map(asPounds), ['£2', '£0.31', '£0.01', '£6.40'])
  assert.throws(() => pounds('2 dollars'), /write pounds like this/)
})
