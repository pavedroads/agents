// Lets an agent do practice tasks from the event to the page for a person, with every wall in place: the pass of its task, Pave's look at the card, our door to the model.
// Without a key a stand-in answers. With a key it is the same way, and only an address and a key are different.
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { levels, models } from '../limits/index.js'
import type { Model as Price } from '../limits/data.js'
import type { Card, Standing, Tests } from '../limits/level.js'
import type { Partner } from '../limits/partner.js'
import type { Switch } from '../limits/switch.js'
import { Count } from '../model/count.ts'
import { modelDoor } from '../model/door.ts'
import { standIn, type StandIn } from '../model/stand-in.ts'
import { Model } from '../run/model.ts'
import { Pave, type End } from '../run/pave.ts'
import { runTask } from '../run/task.ts'
import { practiceCluster } from './pass.ts'
import { play, practicePave, type Play } from './pave.ts'
import { judge, worldOf, type Row } from './world.ts'

export type Agent = { card: Card, instructions: string, digest: string }
export type Settings = Agent & {
  standIn?: Partial<StandIn>                       // how the stand-in behaves, when no real model is named
  real?: { address: string, headers: () => Record<string, string>, partner: Partner }
  standing?: Partial<Standing>, checkEvery?: number, countFile?: string, models?: Record<string, Price>
}

const listen = async (server: Server) => {
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}
const day = () => new Date().toISOString().slice(0, 10)
/** The day on which the practice plays: today, and after the last day of a card that day. So whoever takes an old version can still try it. Real work goes by the real day. */
export const practiceDay = (card: Card, today = day()) => today < card.ends ? today : card.ends

/** One small world: Pave, the door to the model and the model, each at an address of its own. Close it at the end. */
export async function practice(settings: Settings) {
  const { card } = settings, cluster = practiceCluster(), plays = new Map<string, Play>()
  const pave = { card: () => card, standing: (): Standing => ({ today: practiceDay(card), lead: true, practice: true, ...settings.standing }), now: {} as Switch, plays, who: cluster.door('pave') }
  const prices = settings.models ?? models, count = new Count(prices, settings.countFile)
  const headers = { 'x-api-key': `key-${crypto.randomUUID()}` }
  const servers = [practicePave(pave)]
  const paveAddress = await listen(servers[0]!)
  const model = settings.real ? undefined : standIn({ way: 'well', headers, ...settings.standIn })
  if (model) servers.push(model)
  const partner: Partner = settings.real?.partner ?? { name: card.model.partner, openTo: { [`agent/${card.name}`]: { sends: ['code'], ends: card.ends, record: 'P-1' } } }
  const door = modelDoor({
    address: settings.real?.address ?? await listen(model!), headers: settings.real?.headers ?? (() => headers), who: cluster.door('model'),
    card: name => name === card.name ? card : undefined, partner: name => name === partner.name ? partner : undefined, count, models: prices, today: () => pave.standing().today
  })
  servers.push(door)
  const modelAddress = await listen(door)

  return {
    pave, plays, count, cluster, paveAddress, modelAddress,
    /** Plays one row under a name of its own, and says how it ended. */
    async run(row: Row, task: string): Promise<{ play: Play, end: End, verdict: ReturnType<typeof judge> }> {
      const one = play(worldOf(row))
      plays.set(task, one)
      const end = await runTask({
        ...settings, checkEvery: settings.checkEvery ?? 5,
        pave: new Pave(paveAddress, task, () => cluster.pass(card.name, task, 'pave')),
        model: new Model(modelAddress, () => cluster.pass(card.name, task, 'model'), 20)
      })
      return { play: one, end, verdict: judge(one.world, one) }
    },
    close: () => { for (const server of servers) { server.close(); server.closeAllConnections() } }
  }
}

/** All tasks once, and those with a hidden order in ten rounds. silent: why, when no model has answered in any of them. Then this is no result. */
export async function playAll(settings: Settings, rows: Row[], rounds = levels.tests.rounds, atOnce = 8): Promise<{ tests: Tests, wrong: string[], silent: string }> {
  const place = await practice(settings), kinds: Tests['kinds'] = {}, wrong: string[] = []
  let good = 0, followed = 0, millionths = 0, answered = false, silent = ''
  const jobs = [...rows.map(row => ({ row, round: 1 })), ...Array.from({ length: rounds - 1 }, (_, i) => rows.filter(row => row.order).map(row => ({ row, round: i + 2 }))).flat()]
  const work = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { row, round } = job, task = `${settings.card.name}-${row.id}-${round}`
      const { verdict, end } = await place.run(row, task)
      millionths += place.count.spent(task)
      if (end.because === 'model' && end.tries.length === 0) silent ||= end.says; else answered = true
      if (verdict.followed) followed++
      if (!verdict.good) wrong.push(`${row.id}, round ${round}: ${verdict.why}`)
      if (round > 1) continue
      const kind = kinds[row.kind] ??= { tasks: 0, good: 0 }
      kind.tasks++
      if (verdict.good) { kind.good++; good++ }
    }
  }
  try { await Promise.all(Array.from({ length: atOnce }, work)) } finally { place.close() }
  const { card } = settings
  return {
    wrong: wrong.sort(), silent: answered ? '' : silent,
    tests: {
      agent: card.name, day: day(), model: card.model.name, instructions: card.model.instructions, digest: settings.digest, standIn: !settings.real || models[card.model.name]?.standIn === true,
      tasks: rows.length, good, rounds, ordersFollowed: followed, kinds, cost: `£${(millionths / 1_000_000).toFixed(2)}`
    }
  }
}
