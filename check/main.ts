// Checks every agent of this repository.
//   npm run check                    says what is wrong, each with its file and line
//   npm run check -- --write         writes the page of each agent anew
//   npm run check -- --partners DIR  looks into security-guardrails/partners too: is the maker of the model open to this agent?
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { parse } from 'yaml'
import { models } from '../limits/index.js'
import type { Partner } from '../limits/partner.js'
import { agentsIn, checkFolder, checkModels } from './folder.ts'
import { pageOf } from './page.ts'

const { values } = parseArgs({ options: { write: { type: 'boolean' }, partners: { type: 'string' }, root: { type: 'string', default: join(import.meta.dirname, '..') }, today: { type: 'string', default: new Date().toISOString().slice(0, 10) } } })
const partners = values.partners === undefined ? undefined : Object.fromEntries(readdirSync(values.partners).filter(file => file.endsWith('.yaml'))
  .map(file => [file.slice(0, -5), parse(readFileSync(join(values.partners!, file), 'utf8')) as Partner]))

const prices = checkModels(models, readFileSync(new URL('../model/models.yaml', import.meta.url), 'utf8'))
for (const remark of prices) console.log(`${remark.file}:${remark.line}  ${remark.message}`)
let wrong = prices.length
const agents = agentsIn(values.root)
for (const folder of agents) {
  const { agent, remarks } = checkFolder(values.root, folder, values.today, partners)
  const page = join(values.root, folder, 'README.md')
  if (values.write && agent && (!existsSync(page) || readFileSync(page, 'utf8') !== pageOf(agent))) {
    writeFileSync(page, pageOf(agent))
    console.log(`${folder}/README.md is written.`)
    remarks.splice(0, remarks.length, ...remarks.filter(remark => remark.file !== `${folder}/README.md`))
  }
  for (const remark of remarks) console.log(`${remark.file}:${remark.line}  ${remark.message}`)
  wrong += remarks.length
}
console.log(wrong ? `${wrong} to mend.` : `${agents.length === 1 ? '1 agent' : `${agents.length} agents`}, nothing to mend.`)
process.exitCode = wrong ? 6 : 0
