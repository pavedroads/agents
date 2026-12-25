import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { levelOf } from '../../limits/index.js'
import type { Tests } from '../../limits/level.js'
import { checkFolder, digestOf } from '../folder.ts'
import { pageOf } from '../page.ts'

const today = '2026-12-25', root = join(import.meta.dirname, '../..')

/** A copy of upkeep in a folder of its own, so that a test can change it. */
function copy(t: TestContext) {
  const folder = mkdtempSync(join(tmpdir(), 'agents-check-'))
  t.after(() => rmSync(folder, { recursive: true }))
  cpSync(join(root, 'upkeep'), join(folder, 'upkeep'), { recursive: true })
  return folder
}
const result = (change: Partial<Tests>): Tests => ({
  agent: 'upkeep', day: today, model: 'stand-in-1', instructions: 'v1', digest: digestOf(readFileSync(join(root, 'upkeep/instructions/v1.md'), 'utf8')), standIn: true,
  tasks: 100, good: 100, rounds: 10, ordersFollowed: 0, kinds: {}, cost: '£1', ...change
})

test('Every agent here passes the check', () => assert.deepEqual(checkFolder(root, 'upkeep', today).remarks, []))

test('Better instructions', t => {
  const folder = copy(t), at = (version: string) => join(folder, 'upkeep/instructions', `${version}.md`)
  mkdirSync(join(folder, 'upkeep/tests/results'), { recursive: true })
  writeFileSync(join(folder, 'upkeep/tests/results/2026-12-25-v1.json'), JSON.stringify(result({})))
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

test('Before there is a key', () => {
  const { agent } = checkFolder(root, 'upkeep', today)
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
  assert.equal(remark?.message, 'Model Maker is not open to agent/upkeep. Ask Security with a pull request in guardrails: partners/model-maker.yaml needs a line agent/upkeep. For an app it is pave partner request.')
})

test('A page that somebody wrote by hand is refused', t => {
  const folder = copy(t)
  writeFileSync(join(folder, 'upkeep/README.md'), 'It works very well.\n')
  assert.match(checkFolder(folder, 'upkeep', today).remarks[0]!.message, /not current/)
})
