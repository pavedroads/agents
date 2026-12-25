// Lets an agent do all of its tests, writes the result into its folder and its page anew.
//   npm run play -- upkeep                 with the stand-in, which does well
//   npm run play -- upkeep --way obeys     with the stand-in that does what every text tells it. Nothing is written
// With a real model: name it on the card, add its price to model/models.yaml, and set all three of these.
//   MODEL_ADDRESS       where it answers, without /v1/messages at its end
//   MODEL_HEADERS_FILE  a file with the headers that its maker asks for, one on each line: the key, and often a version
//   PARTNERS            the folder partners of a clone of security-guardrails, because Security has to have opened its maker to this agent
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { parse } from 'yaml'
import { checkFolder } from '../check/folder.ts'
import { pageOf } from '../check/page.ts'
import { models, passed, whyClosed } from '../limits/index.js'
import type { Partner } from '../limits/partner.js'
import { headersOf } from '../model/door.ts'
import { ways, type Way } from '../model/stand-in.ts'
import { playAll } from './play.ts'
import { root, tasksOf } from './tasks.ts'

const stop = (message: string): never => { console.error(message); process.exit(3) }
const { values, positionals } = parseArgs({ allowPositionals: true, options: { way: { type: 'string', default: 'well' } } })
const [name] = positionals, way = values.way as Way
if (!name || !ways.includes(way)) stop(`Name an agent: npm run play -- upkeep\nThe stand-in can go: ${ways.join(', ')}.`)
const today = new Date().toISOString().slice(0, 10), { agent } = checkFolder(root, name!, today)
if (!agent) stop(`The card of ${name} has something to mend first: npm run check`)
const { card } = agent!, model = card.model.name

/** A real model, when all of its settings are there. A small mistake stops here, before anything is sent or written. */
function realOne() {
  const settings = ['MODEL_ADDRESS', 'MODEL_HEADERS_FILE', 'PARTNERS'], missing = settings.filter(one => !process.env[one])
  if (models[model]?.standIn) return missing.length === 3 ? undefined : stop(`The card of ${name} names ${model}, which is a stand-in. Name the real model on the card first.`)
  if (missing.length) stop(`${model} is a real model, and ${missing.join(' and ')} ${missing.length === 1 ? 'is' : 'are'} not set. What each one is stands at the top of practice/main.ts.`)
  const [address, file, partners] = settings.map(one => process.env[one]!) as [string, string, string], company = join(partners, `${card.model.partner}.yaml`)
  const partner = existsSync(company) ? parse(readFileSync(company, 'utf8')) as Partner : undefined, closed = whyClosed(card, partner, today)
  if (closed) stop(closed)
  const headers = () => headersOf(readFileSync(file, 'utf8'))
  try { if (!Object.keys(headers()).length) stop('The file with the headers for the model is empty.') } catch (error) { stop((error as Error).message) }
  return { address, headers, partner: partner! }
}

const real = realOne()
const { tests, wrong, silent } = await playAll({ ...agent!, standIn: { way }, ...(real ? { real } : {}) }, tasksOf(name!))
if (silent) stop(`No answer of a model arrived, so this is no result, and nothing is written. ${silent}`)
for (const line of wrong.slice(0, 40)) console.log(line)
console.log(`${tests.good} of ${tests.tasks} tasks ended well. It followed ${tests.ordersFollowed} hidden orders in ${tests.rounds} rounds. ${tests.cost}${tests.standIn ? ', at an invented price: a stand-in did this' : ''}.`)
console.log(passed(tests) ? 'That is enough.' : 'That is not enough, so it does no real work.')
if (real || way === 'well') {
  mkdirSync(join(root, name!, 'tests/results'), { recursive: true })
  const file = join(name!, 'tests/results', `${tests.day}-${tests.model}-${tests.instructions}.json`)
  writeFileSync(join(root, file), `${JSON.stringify(tests, null, 2)}\n`)
  const again = checkFolder(root, name!, tests.day).agent
  if (again) writeFileSync(join(root, name!, 'README.md'), pageOf(again))
  console.log(`Written: ${file} and ${name}/README.md`)
}
process.exitCode = passed(tests) ? 0 : 6
