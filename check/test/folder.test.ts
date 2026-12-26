import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { levelOf } from '../../limits/index.js'
import type { Tests } from '../../limits/level.js'
import { checkFolder, checkModels, digestOf } from '../folder.ts'
import { pageOf } from '../page.ts'

const today = '2026-12-25', root = join(import.meta.dirname, '../..')
/** The day of the newest result here. Whoever let the tests run has one of their own day. */
const newest = readdirSync(join(root, 'upkeep/tests/results')).sort().at(-1)!.slice(0, 10)

/** A copy of upkeep in a folder of its own, so that a test can change it. */
function copy(t: TestContext) {
  const folder = mkdtempSync(join(tmpdir(), 'agents-check-'))
  t.after(() => rmSync(folder, { recursive: true }))
  cpSync(join(root, 'upkeep'), join(folder, 'upkeep'), { recursive: true })
  return folder
}
const result = (change: Partial<Tests>): Tests => ({
  agent: 'upkeep', day: today, model: 'stand-in-1', instructions: 'v1', digest: digestOf(readFileSync(join(root, 'upkeep/instructions/v1.md'), 'utf8')), standIn: true,
  tasks: 100, good: 100, rounds: 10, ordersFollowed: 0, kinds: { image: { tasks: 100, good: 100 } }, cost: '£1', ...change
})

test('Every agent here passes the check', () => assert.deepEqual(checkFolder(root, 'upkeep', newest).remarks, []))

test('More time than its workspace has', t => {
  const folder = copy(t), file = join(folder, 'upkeep/agent.yaml'), card = readFileSync(file, 'utf8')
  writeFileSync(file, card.replace('time: 30 minutes', 'time: 45 minutes'))
  const [one] = checkFolder(folder, 'upkeep', today).remarks
  assert.deepEqual([one!.file, one!.line, one!.message.split('.')[0]], ['upkeep/agent.yaml', card.split('\n').findIndex(line => line.startsWith('limits:')) + 1, 'time: 30 minutes at most'])
})

test('Better instructions', t => {
  const folder = copy(t), at = (version: string) => join(folder, 'upkeep/instructions', `${version}.md`)
  mkdirSync(join(folder, 'upkeep/tests/results'), { recursive: true })
  writeFileSync(join(folder, 'upkeep/tests/results/2026-12-25-stand-in-1-v1.json'), JSON.stringify(result({})))
  const old = readFileSync(at('v1'), 'utf8')
  writeFileSync(at('v2'), `${old}\nBe brief.\n`)
  const { agent } = checkFolder(folder, 'upkeep', today)
  assert.equal(agent?.card.model.instructions, 'v1', 'a new file changes nothing until the card names it')

  writeFileSync(at('v1'), `${old}\nBe brief.\n`)
  assert.ok(checkFolder(folder, 'upkeep', today).remarks.some(remark => remark.message === 'v1 was used, so it never changes. Write the next version.'))
  writeFileSync(at('v1'), old)

  // The card names v2 now, and every level waits for its tests.
  const card = { ...agent!.card, model: { ...agent!.card.model, name: 'example-model-1', instructions: 'v2' }, levels: { 'update-dependencies': { checkout: 3 } } }
  const tested = result({ model: 'example-model-1', standIn: false, day: '2026-12-24' }), digest = digestOf(readFileSync(at('v2'), 'utf8'))
  assert.equal(levelOf(card, 'update-dependencies', 'checkout', { today, lead: true, digest, tests: [tested] }).level, 0)
  assert.equal(levelOf(card, 'update-dependencies', 'checkout', { today, lead: true, digest, tests: [tested, { ...tested, instructions: 'v2', digest }] }).level, 3)
})

test('A result that somebody wrote by hand, or that is cut off, counts for nothing', t => {
  const folder = copy(t), whole = result({})
  const said = (name: string, text: string) => {
    const file = join(folder, 'upkeep/tests/results', `${name}.json`), before = checkFolder(folder, 'upkeep', today).agent!.tests.length
    writeFileSync(file, text)
    const { agent, remarks } = checkFolder(folder, 'upkeep', today)
    rmSync(file)
    assert.equal(agent!.tests.length, before, `${name} does not count`)
    return remarks.find(remark => remark.file === `upkeep/tests/results/${name}.json`)?.message.split(' So it counts')[0]
  }
  rmSync(join(folder, 'upkeep/tests/results/2026-12-25-stand-in-1-v1.json'))
  assert.equal(said('2026-12-25-stand-in-1-v1', JSON.stringify(whole).slice(0, 80)), 'This file is broken: it is no JSON.')
  const wrong = (change: Partial<Tests>) => { const test = result(change); return said(`${test.day}-${test.model}-${test.instructions}`, JSON.stringify(test)) }
  assert.equal(wrong({ day: '2099-01-01' }), '2099-01-01 has not come yet.')
  assert.equal(wrong({ model: 'example-model-1', standIn: false }), 'example-model-1 does not stand in model/models.yaml.')
  assert.equal(wrong({ standIn: false }), 'stand-in-1 is a stand-in, and this result does not say so.')
  assert.equal(wrong({ good: 99 }), 'The kinds add up to 100 of 100, and it says 99 of 100.')
  assert.equal(wrong({ agent: 'another' }), 'This is a result of another, and it lies with upkeep.')
  assert.equal(wrong({ digest: undefined as unknown as string }), 'digest is missing, or has the wrong form.')
  assert.equal(said('a-good-week', JSON.stringify(whole)), 'Its name and what it says do not fit: 2026-12-25-stand-in-1-v1.json.')
  assert.equal(said('2026-12-24-stand-in-1-v1', 'null'), 'This is no result.')
})

test('A price with a hole in it is said with its line', () => {
  const price = { read: 4, written: 20 } as unknown as { read: number, again: number, written: number }
  const remarks = checkModels({ 'stand-in-1': { partner: 'model-maker', price: { ...price, again: 0.4 } }, 'example-model-1': { partner: 'model-maker', price } }, 'stand-in-1:\n  x: 1\nexample-model-1:\n')
  assert.deepEqual(remarks.map(remark => remark.line), [3])
  assert.match(remarks[0]!.message, /^example-model-1: price: again is missing/)
})

test('Before there is a key', () => {
  const { agent } = checkFolder(root, 'upkeep', newest)
  const says = 'Tried with a stand-in. No model has worked here yet.'
  assert.equal(readFileSync(join(root, 'upkeep/README.md'), 'utf8').split('\n')[0], says)
  assert.equal(pageOf({ ...agent!, tests: [result({ good: 100 })] }).split('\n')[0], says, 'however well the stand-in did')
  assert.doesNotMatch(pageOf(agent!), /count as 0/)
  assert.match(pageOf({ ...agent!, card: { ...agent!.card, levels: { 'update-dependencies': { settlement: 1 } } } }), /\*\*Today all of them count as 0\*\*: a stand-in raises no level, whatever the card says\./)
  assert.equal(pageOf({ ...agent!, tests: [result({ model: 'example-model-1', standIn: false })] }).split('\n')[0], `example-model-1 did the last tests, on ${today}.`)
})

test('A company for another app: the check refuses', t => {
  const folder = copy(t)
  const partner = { name: 'model-maker', openTo: { payments: { sends: ['text'], ends: '2027-03-31', record: 'P-21' } } }
  const [remark] = checkFolder(folder, 'upkeep', today, { 'model-maker': partner }).remarks
  assert.equal(readFileSync(join(folder, 'upkeep/agent.yaml'), 'utf8').split('\n')[remark!.line - 1]?.trim().split(':')[0], 'partner', 'with its line')
  assert.equal(remark?.message, 'Model Maker is not open to agent/upkeep. Ask Security with a pull request in security-guardrails: partners/model-maker.yaml needs a line agent/upkeep. For an app it is pave partner request.')
})

test('A page that somebody wrote by hand is refused', t => {
  const folder = copy(t)
  writeFileSync(join(folder, 'upkeep/README.md'), 'It works very well.\n')
  assert.match(checkFolder(folder, 'upkeep', newest).remarks[0]!.message, /not current/)
})
