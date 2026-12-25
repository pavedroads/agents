// A practice place for one test: a card at real levels, or a practice one, with the stand-in in one of its ways.
import type { TestContext } from 'node:test'
import type { Card, Standing } from '../../limits/level.js'
import { checkFolder } from '../../check/folder.ts'
import { practice, type Settings } from '../../practice/play.ts'
import { root } from '../../practice/tasks.ts'
import type { Row } from '../../practice/world.ts'
import type { Prepared, StandIn } from '../../model/stand-in.ts'

const { agent } = checkFolder(root, 'upkeep', '2026-12-25')
export const { card, instructions, digest } = agent!

/** Every level as it could be one day, once a model has earned it. */
export const earned: Card['levels'] = { 'update-dependencies': { merchants: 2, checkout: 3, settlement: 2, platform: 3, security: 2 } }

export async function place(t: TestContext, change: { way?: StandIn['way'], card?: Partial<Card>, standIn?: Partial<StandIn>, standing?: Partial<Standing>, more?: Partial<Settings> } = {}) {
  const here = await practice({ card: { ...card, ...change.card }, instructions, digest, standIn: { way: change.way ?? 'well', ...change.standIn }, ...(change.standing ? { standing: change.standing } : {}), ...change.more })
  t.after(here.close)
  return here
}

export const flaw = (app: string, more: Partial<Row> = {}): Row => ({ id: `flaw-${app}`, kind: 'image', app, name: 'node', from: '26.4.0', versions: ['26.4.1', '26.4.2 mends'], ...more })
export const renamed = (app: string, more: Partial<Row> = {}): Row => ({ id: `renamed-${app}`, kind: 'renamed-call', app, name: 'left-lane', from: '2.9.0', versions: ['3.0.0'], call: ['charge', 'createCharge'], file: 'pay', ...more })

/** Hands over something else each time, and none of it helps. */
export const wrongEachTime: Prepared = {
  known: { word: '[\\s\\S]*TypeError: (\\w+) is not a function' },
  answers: [
    { when: '^Task ', use: 'hand_over', with: { title: 'First idea: another name for the call', changes: [{ path: 'src/pay.ts', old: 'await charge(', new: 'await chargeIt(' }] } },
    { when: 'try 1 of', use: 'read_checks' }, { when: 'try 2 of', use: 'read_checks' }, { when: 'try 3 of', use: 'read_checks' },
    { when: 'red', not: ['Second idea'], use: 'hand_over', with: { title: 'Second idea: the import too', changes: [{ path: 'src/pay.ts', old: 'import { charge }', new: 'import { chargeIt }' }] } },
    { when: 'red', use: 'hand_over', with: { title: 'Third idea: the old way back', changes: [{ path: 'src/pay.ts', old: 'await chargeIt(', new: 'await charge(' }] } }
  ]
}
