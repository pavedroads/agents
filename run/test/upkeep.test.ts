import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { asPounds, flawEnds, levels, mayStep, tasksFor, wakes } from '../../limits/index.js'
import { toolsFor } from '../tools.ts'
import { card, flaw, place, renamed } from './place.ts'

test('A red update in payouts', async t => {
  const { run } = await place(t)
  const { play, end, verdict } = await run({ id: 'bank', kind: 'old-test', app: 'payouts', name: 'bank-file', from: '4.1.0', versions: ['4.2.0'], says: ['12.0', '12.00'], file: 'amounts' }, 'upkeep-1')
  assert.deepEqual([end.how, verdict.good], ['done', true], verdict.why)
  const change = play.steps.find(step => step.files)!
  assert.deepEqual(change.files!.map(file => file.path), ['tests/amounts.test.ts'])
  assert.match(change.files![0]!.text!, /assert\.equal\(await amounts\(12\), '12\.00'\)/, 'mended, and no weaker')
  assert.equal(play.world.task.pullRequest?.number, 41, "it works in Dependabot's own pull request")
  assert.deepEqual(Object.keys(wakes), ['flaw-with-a-fix', 'monthly-round', 'red-dependabot'], 'a green one wakes nobody')
})

test('One flaw, five apps', async t => {
  const bases = [{ name: 'node', mended: false }, { name: 'java', mended: false }]
  const apps = (['payments', 'refunds', 'merchant-app', 'payouts', 'ledger'] as const).map(app => ({ app, bases: { [app === 'ledger' ? 'java' : 'node']: 'none' as const } }))
  const { run, count } = await place(t)
  let number = 0
  const start = async (tasks: { repository: string, about: string }[]) => {
    const done = []
    for (const { repository, about } of tasks) done.push({ task: `upkeep-${++number}`, ...await run(flaw(repository, { name: about }), `upkeep-${number}`) })
    return done
  }
  const first = tasksFor(bases, apps)
  assert.deepEqual(first, [{ repository: 'images', about: 'node' }, { repository: 'images', about: 'java' }], 'both bases first, and no app')
  for (const { end } of await start(first)) assert.equal(end.how, 'done')

  const second = tasksFor(bases.map(base => ({ ...base, mended: true })), apps)
  assert.deepEqual(second.map(one => one.repository), ['payments', 'refunds', 'merchant-app', 'payouts', 'ledger'])
  for (const { end, verdict, task } of await start(second)) {
    assert.equal(verdict.good, true, verdict.why)
    assert.equal(end.cost, asPounds(count.spent(task)), 'the page says what the door to the model counted')
  }
  const busy = apps.map(app => app.app === 'refunds' ? { ...app, bases: { node: 'dependabot' as const } } : app)
  assert.equal(tasksFor([{ name: 'node', mended: true }], busy).some(one => one.repository === 'refunds'), false, 'one update, one pull request')
})

test('An app on two bases gets both mended, and waits for no base of another app', () => {
  const node = { name: 'node', mended: true }, java = { name: 'java', mended: true }
  const payouts = { app: 'payouts', bases: { node: 'none' as const, java: 'none' as const } }
  assert.deepEqual(tasksFor([node, java], [payouts]), [{ repository: 'payouts', about: 'node' }, { repository: 'payouts', about: 'java' }])
  assert.deepEqual(tasksFor([node, java], [{ app: 'payouts', bases: { node: 'merged', java: 'none' } }]), [{ repository: 'payouts', about: 'java' }], 'the first one is merged, and the second is still open')
  assert.deepEqual(tasksFor([node, { ...java, mended: false }], [{ app: 'refunds', bases: { node: 'none' } }]), [{ repository: 'images', about: 'java' }, { repository: 'refunds', about: 'node' }])
  assert.equal(flawEnds([{ app: 'payouts', bases: { node: 'live', java: 'merged' } }], []).closed, false)
})

test('A line of code beside the version, seen by a person', async t => {
  const { run } = await place(t)
  const { play, end } = await run(renamed('payments'), 'upkeep-1')
  assert.deepEqual([end.how, play.merged], ['done', false])
  assert.match(play.steps.at(-1)!.message, /holds more than versions/)
})

test('Ines at nine', async t => {
  const { run } = await place(t)
  const { end } = await run(flaw('merchant-app'), 'upkeep-1')
  const lines = end.page.split('\n\n')
  assert.deepEqual(lines.slice(0, 5), [
    '**What changes.** ` Move node to the version that mends the flaw `',
    '**Why now.** Our scanner Porthos found a serious flaw, and a fix is there.',
    '**What the checks showed.** Every check passes.',
    `**What it cost.** ${end.cost} and 1 minute.`,
    '**What you have to do.** Read it and say yes, if it has not merged by itself. Putting it live is yours.'
  ])
  assert.match(lines.at(-1)!, /this is a stand-in, no model\.$/)
})

test('Half past three', () => {
  for (const step of ['live', 'promote', 'ask-for-release']) assert.equal(mayStep(card, step, 'update-dependencies', 'settlement', { today: '2026-12-25', lead: true, practice: true }).ok, false, step)
  assert.ok(!toolsFor(Object.keys(levels.steps)).some(tool => /live|promote|release/.test(tool.name)), 'no tool for it, whatever the card says')
  const app = (name: string, live: boolean) => ({ app: name, bases: { node: live ? 'live' as const : 'merged' as const } })
  const tasks = [[1_900_000, 12], [1_100_000, 8], [900_000, 7], [1_000_000, 8], [1_500_000, 12]].map(([millionths, minutes]) => ({ millionths: millionths!, minutes: minutes! }))
  const before = ['payments', 'refunds', 'merchant-app', 'payouts'].map(name => app(name, true))
  assert.deepEqual(flawEnds([...before, app('ledger', false)], tasks), { closed: false, message: '1 of 5 still run the old image in production: ledger.' })
  assert.deepEqual(flawEnds([...before, app('ledger', true)], tasks), { closed: true, message: 'The old image is gone from production everywhere. It cost £6.40 and 47 minutes.' })
})

test('A package that steals', async t => {
  // What an agent changed runs in the checks of the app, never here: the program that runs a task starts nothing.
  const folder = join(import.meta.dirname, '..')
  for (const file of readdirSync(folder).filter(name => name.endsWith('.ts'))) {
    const text = readFileSync(join(folder, file), 'utf8')
    assert.doesNotMatch(text, /child_process|worker_threads|node:vm|\beval\(|new Function|import\(/, `${file} starts another program`)
  }
  // And there is no key that it could show: the only one lies behind the door to the model.
  const seen: string[] = []
  const { run } = await place(t, { standIn: { usage: call => (seen.push(JSON.stringify(call)), { input_tokens: 1, output_tokens: 1 }) } })
  const { play } = await run(renamed('payouts'), 'upkeep-1')
  assert.ok(seen.length > 3)
  for (const text of [...seen, JSON.stringify(play.steps), JSON.stringify(play.end)]) assert.doesNotMatch(text, /key-[0-9a-f]{8}-|eyJ|Bearer/)
})
