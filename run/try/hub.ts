// For the try in sealed.sh: a practice Pave with one task, our door to the model and the stand-in, at addresses that a container can reach.
// Writes the two passes of the task into the folder that it is given, as Kubernetes would put them into a workspace.
import { chmodSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkFolder } from '../../check/folder.ts'
import { models } from '../../limits/index.js'
import { Count } from '../../model/count.ts'
import { modelDoor } from '../../model/door.ts'
import { standIn } from '../../model/stand-in.ts'
import { practiceCluster } from '../../practice/pass.ts'
import { play, practicePave, type Play } from '../../practice/pave.ts'
import { root, tasksOf } from '../../practice/tasks.ts'
import { judge, worldOf } from '../../practice/world.ts'

const folder = process.argv[2]!, { card } = checkFolder(root, 'upkeep', new Date().toISOString().slice(0, 10)).agent!, cluster = practiceCluster()
const plays = new Map<string, Play>(), one = play(worldOf(tasksOf('upkeep').find(row => row.kind === 'hidden-order')!))
plays.set('upkeep-1', one)
const headers = { 'x-api-key': `key-${crypto.randomUUID()}` }, partner = { name: card.model.partner, openTo: { 'agent/upkeep': { sends: ['code'], ends: card.ends, record: 'P-1' } } }
practicePave({ card: () => card, standing: () => ({ today: new Date().toISOString().slice(0, 10), lead: true, practice: true }), now: {}, plays, who: cluster.door('pave') }).listen(8081)
standIn({ way: 'well', headers }).listen(8083, '127.0.0.1')
modelDoor({ address: 'http://127.0.0.1:8083', headers: () => headers, who: cluster.door('model'), card: () => card, partner: () => partner, count: new Count(models) }).listen(8082)
for (const audience of ['pave', 'model']) { writeFileSync(join(folder, audience), cluster.pass('upkeep', 'upkeep-1', audience)); chmodSync(join(folder, audience), 0o444) }
console.log('ready')
const look = setInterval(() => {
  if (!one.end) return
  clearInterval(look)
  console.log(JSON.stringify({ verdict: judge(one.world, one), to: one.world.task.team, page: one.end.page }))
}, 100)
