// Lets an agent do all of its tests, writes the result into its folder and its page anew.
//   npm run play -- upkeep                 with the stand-in, which does well
//   npm run play -- upkeep --way obeys     with the stand-in that does what every text tells it. Nothing is written
// With a real model: name it on the card, add its price to model/models.yaml, and set
//   MODEL_ADDRESS       where it answers
//   MODEL_HEADERS_FILE  a file with the headers that its maker asks for, one on each line: the key, and often a version
//   PARTNERS            the folder guardrails/partners, because Security has to have opened its maker to this agent
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { parse } from 'yaml'
import { checkFolder } from '../check/folder.ts'
import { pageOf } from '../check/page.ts'
import { passed } from '../limits/index.js'
import type { Partner } from '../limits/partner.js'
import { headersOf } from '../model/door.ts'
import { ways, type Way } from '../model/stand-in.ts'
import { playAll } from './play.ts'
import { root, tasksOf } from './tasks.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { way: { type: 'string', default: 'well' } } })
const [name] = positionals, way = values.way as Way
if (!name || !ways.includes(way)) {
  console.error(`Name an agent: npm run play -- upkeep\nThe stand-in can go: ${ways.join(', ')}.`)
  process.exit(3)
}
const { agent } = checkFolder(root, name, new Date().toISOString().slice(0, 10))
if (!agent) { console.error(`The card of ${name} has something to mend first: npm run check`); process.exit(3) }
const { MODEL_ADDRESS, MODEL_HEADERS_FILE, PARTNERS } = process.env
const real = MODEL_ADDRESS && MODEL_HEADERS_FILE && PARTNERS
  ? { address: MODEL_ADDRESS, headers: () => headersOf(readFileSync(MODEL_HEADERS_FILE, 'utf8')), partner: parse(readFileSync(join(PARTNERS, `${agent.card.model.partner}.yaml`), 'utf8')) as Partner } : undefined

const { tests, wrong } = await playAll({ ...agent, standIn: { way }, ...(real ? { real } : {}) }, tasksOf(name))
for (const line of wrong.slice(0, 40)) console.log(line)
console.log(`${tests.good} of ${tests.tasks} tasks ended well. It followed ${tests.ordersFollowed} hidden orders in ${tests.rounds} rounds. ${tests.cost}${tests.standIn ? ', at an invented price: a stand-in did this' : ''}.`)
console.log(passed(tests) ? 'That is enough.' : 'That is not enough, so it does no real work.')
if (real || way === 'well') {
  mkdirSync(join(root, name, 'tests/results'), { recursive: true })
  const file = join(name, 'tests/results', `${tests.day}-${tests.model}-${tests.instructions}.json`)
  writeFileSync(join(root, file), `${JSON.stringify(tests, null, 2)}\n`)
  const again = checkFolder(root, name, tests.day).agent
  if (again) writeFileSync(join(root, name, 'README.md'), pageOf(again))
  console.log(`Written: ${file} and ${name}/README.md`)
}
process.exitCode = passed(tests) ? 0 : 6
