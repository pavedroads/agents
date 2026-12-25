// One image, several programs. The only argument names one:
//   task         runs one task of one agent, in a workspace of its own, and ends
//   model-door   our door to the model: holds the key and counts the money
//   stand-in     plays the model until there is a key
//   door         /mcp, for the agent of a person
//   walls        looks from inside a workspace whether it is shut, before a task begins there
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { parse } from 'yaml'
import { checkFolder } from './check/folder.ts'
import type { Partner } from './limits/partner.js'
import { Count } from './model/count.ts'

const root = import.meta.dirname, today = () => new Date().toISOString().slice(0, 10)
const say = (line: Record<string, unknown>) => console.log(JSON.stringify({ time: new Date().toISOString(), ...line }))
/** A setting has to be there. Its value is never printed. */
const need = (name: string) => process.env[name] || stop(`${name} is not set.`)
function stop(message: string): never { say({ level: 'error', message }); process.exit(3) }
const fileOf = (name: string) => { const file = need(name); return () => readFileSync(file, 'utf8').trim() }
const card = (name: string) => /^[a-z][a-z0-9-]*$/.test(name) && existsSync(join(root, name, 'agent.yaml')) ? checkFolder(root, name, today()).agent : undefined

function serve(server: Server, name: string) {
  const port = Number(process.env.PORT ?? 8080)
  server.listen(port, () => say({ message: `${name} listens on ${(server.address() as AddressInfo).port}.` }))
  // Finish what is on its way, then stop.
  for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => { server.close(() => process.exit(0)); server.closeIdleConnections() })
}

const programs: Record<string, () => Promise<void>> = {
  async task() {
    const { runTask } = await import('./run/task.ts'), { Pave } = await import('./run/pave.ts'), { Model } = await import('./run/model.ts'), { mustBeAgent } = await import('./model/pass.ts')
    const agent = card(need('AGENT')) ?? stop(`There is no agent ${process.env.AGENT}.`)
    const pave = fileOf('PAVE_PASS_FILE'), model = fileOf('MODEL_PASS_FILE'), task = need('TASK')
    try { for (const pass of [pave(), model()]) mustBeAgent(pass, agent.card.name) } catch (error) { stop((error as Error).message) }
    try {
      const end = await runTask({ ...agent, pave: new Pave(need('PAVE_ADDRESS'), task, pave), model: new Model(need('MODEL_ADDRESS'), model), log: line => say({ task, agent: agent.card.name, lead: agent.card.lead, ...line }) })
      process.exitCode = end.how === 'done' ? 0 : 10
    } catch (error) { stop(error instanceof Error ? error.message : 'This task did not begin.') }
  },
  async 'model-door'() {
    const { headersOf, modelDoor } = await import('./model/door.ts'), { passes } = await import('./model/pass.ts'), { models } = await import('./limits/index.js'), { tellPave } = await import('./model/tell.ts')
    let count: Count
    try { count = new Count(models, need('COUNT_FILE'), message => say({ message })) } catch (error) { stop((error as Error).message) }
    // The keys of the cluster where tasks run: {"issuer": "...", "keys": [...]}. NAMESPACE is the one place there from which a task may come.
    const { issuer, keys } = JSON.parse(readFileSync(need('PASS_KEYS_FILE'), 'utf8')), partners = need('PARTNERS'), headers = fileOf('MODEL_HEADERS_FILE')
    const partner = (name: string) => readdirSync(partners).includes(`${name}.yaml`) ? parse(readFileSync(join(partners, `${name}.yaml`), 'utf8')) as Partner : undefined
    serve(modelDoor({ address: need('MODEL_ADDRESS'), headers: () => headersOf(headers()), who: passes({ issuer, keys, audience: need('AUDIENCE'), namespace: need('NAMESPACE') }), card: name => card(name)?.card, partner, count, log: say, ...(process.env.PAVE_ADDRESS ? { tell: tellPave({ address: process.env.PAVE_ADDRESS, pass: fileOf('PAVE_PASS_FILE'), log: say }) } : {}) }), 'The door to the model')
  },
  async 'stand-in'() {
    const { standIn, ways } = await import('./model/stand-in.ts'), { headersOf } = await import('./model/door.ts')
    const way = ways.find(one => one === (process.env.WAY ?? 'well')) ?? stop(`WAY takes one of ${ways.join(', ')}.`)
    serve(standIn({ way, ...(process.env.MODEL_HEADERS_FILE ? { headers: headersOf(fileOf('MODEL_HEADERS_FILE')()) } : {}) }), `The stand-in for a model, with the answers of ${way}.yaml,`)
  },
  async door() {
    const { agentDoor } = await import('./door/door.ts')
    serve(agentDoor({ pave: need('PAVE_ADDRESS'), address: need('ADDRESS'), signIn: need('SIGN_IN'), log: say }), 'The door for agents')
  },
  async walls() {
    const { lookAtWalls } = await import('./run/walls.ts')
    if (!await lookAtWalls(process.env, say)) process.exitCode = 1
  }
}

const program = programs[process.argv[2] ?? '']
if (!program) stop(`Name a program: ${Object.keys(programs).join(', ')}.`)
await program()
