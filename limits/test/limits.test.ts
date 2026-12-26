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

const at = '2026-12-25T02:10:00Z'
/** One who works in a team that has no agent. */
const nadia = { name: 'nadia-rahman', teams: ['a-new-team'] }

test('Something looks wrong at night: one person stops all', () => {
  const night = pause({}, 'all', daniel, 'INC-231', at)
  assert.equal(night.answer.message, 'Every agent is paused. Its next step is refused. Apps, releases and Dependabot go on.')
  const paused = pauseOf(night.now, 'upkeep')
  const answer = mayStep(card, 'read-code', work, 'checkout', { ...standing, paused })
  assert.deepEqual(answer, { ok: false, exit: 5, message: 'upkeep is paused by Daniel Cho: INC-231.' })

  const alone = resume(night.now, 'all', [card], daniel)
  assert.deepEqual(alone.answer, { ok: false, exit: 10, waitsFor: 'a second person', message: 'Starting again takes two, and one of them is from a team that uses one of them, or from Security. It was stopped by Daniel Cho: INC-231.' })
  assert.equal(resume(alone.now, 'all', [card], daniel).answer.ok, false, 'the same person twice is still one person')
  const two = resume(alone.now, 'all', [card], elin)
  assert.equal(two.answer.message, 'The agents go on. Daniel Cho and Elin Berg said so.')
  assert.equal(pauseOf(two.now, 'upkeep'), null)
})

test('Everybody of ours may stop an agent, alone', () => {
  for (const person of [leila, chloe, nadia]) for (const agent of ['upkeep', 'all']) assert.equal(pause({}, agent, person, 'INC-240', at).answer.ok, true, person.name)
  assert.equal(pause({}, 'upkeep', { name: 'a-guest', teams: [] }, 'INC-240', at).answer.ok, false, 'a guest')
  assert.equal(pause({}, 'upkeep', { ...elin, agent: true }, 'INC-240', at).answer.ok, false, 'an agent')
  assert.equal(pause({}, 'upkeep', daniel, ' ', at).answer.message, 'Say why: --reason INC-231.')
  assert.equal(pauseOf(pause({}, 'upkeep', elin, 'it repeats itself', at).now, 'another'), null, 'the others go on')
  for (const name of ['constructor', '__proto__']) assert.deepEqual([pauseOf({}, name), pause({}, name, elin, 'x', at).answer.ok], [null, true], name)
})

test('Starting again takes two, and one of them knows its work', () => {
  const { now } = pause({}, 'upkeep', nadia, 'INC-240', at), other = { name: 'omar-aziz', teams: ['a-new-team'] }
  const first = resume(now, 'upkeep', [card], nadia)
  assert.equal(!first.answer.ok && first.answer.waitsFor, 'somebody from a team that uses upkeep, or from Security')
  assert.equal(resume(first.now, 'upkeep', [card], other).answer.ok, false, 'two from a team that does not use it')
  assert.equal(resume(first.now, 'upkeep', [card], leila).answer.message, 'upkeep goes on. Nadia Rahman and Leila Haddad said so.')
  assert.equal(resume(resume(now, 'upkeep', [card], daniel).now, 'upkeep', [card], nadia).answer.ok, true, 'in the other order too')
  for (const person of [{ name: 'a-guest', teams: [] }, { ...leila, agent: true }]) assert.equal(resume(first.now, 'upkeep', [card], person).answer.ok, false)
})

test('Somebody stops it once more, for something new: the old wish to go on counts no more', () => {
  const first = pause({}, 'upkeep', daniel, 'INC-231', at), wish = resume(first.now, 'upkeep', [card], elin)
  const again = pause(wish.now, 'upkeep', chloe, 'INC-240: it follows orders', at)
  assert.equal(again.answer.message, 'upkeep is paused already, by Daniel Cho: INC-231. Your reason stands beside it. Elin Berg wanted it to go on, and has to say so again.')
  const alone = resume(again.now, 'upkeep', [card], leila)
  assert.equal(alone.answer.ok, false, 'one person alone does not start it')
  assert.match(alone.answer.message, /It was stopped by Daniel Cho: INC-231\. Chloe Dubois: INC-240: it follows orders\.$/, 'and reads both reasons')
  assert.equal(resume(alone.now, 'upkeep', [card], elin).answer.ok, true)
})

test('A company for another app', () => {
  const partner = { name: 'model-maker', openTo: { payments: { sends: ['text'], ends: '2027-03-31', record: 'P-21' } } }
  assert.equal(whyClosed(card, partner, '2026-12-25'), 'Model Maker is not open to agent/upkeep. Ask Security with a pull request in security-guardrails: partners/model-maker.yaml needs a line agent/upkeep. For an app it is pave partner request.')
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
  const later = { ...passedTests, day: '2099-01-01' }
  assert.equal(levelOf(card, work, 'checkout', { ...standing, tests: [later] }).level, 0, 'a day that has not come yet')
  const { digest, ...unsaid } = standing
  assert.equal(levelOf(card, work, 'checkout', { ...unsaid, tests: [{ ...passedTests, digest: undefined as unknown as string }] }).level, 0, 'nobody knows which words it was tested with')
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
  for (const path of ['.GitHub/workflows/x.yml', 'a/.github/x', '../company-org/teams/checkout.yaml', '/etc/passwd', 'a//b', 'a\\..\\b', '.git/config', 'app.yaml', 'App.YAML', 'deep/app.yaml', 'app.yaml/x', 'LICENSE/x', 'AGENTS.md', '.npmrc', '.gitmodules', 'docs/CODEOWNERS', 'openspec/a.md', 'app.yaml ', 'app.yaml\u200b', 'src/a\u202eb.ts', '']) {
    assert.equal(mayChange('refunds', ['package.json', path]).ok, false, path)
  }
  assert.equal(mayChange('refunds', ['package.json', 'src/pay.ts', 'src/[id] page.ts', 'tests/pay.test.ts', 'Dockerfile']).ok, true)
  assert.equal(mayChange('refunds', []).ok, false)
})

test('Money is counted without rounding', () => {
  assert.equal(pounds('£2 a task'), 2_000_000)
  assert.equal(pounds('£0.31'), 310_000)
  assert.deepEqual([2_000_000, 310_000, 1, 6_400_000].map(asPounds), ['£2', '£0.31', '£0.01', '£6.40'])
  assert.throws(() => pounds('2 dollars'), /write pounds like this/)
})
