// The programs as the image starts them: one argument, and settings around it.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { fileURLToPath } from 'node:url'
import { practiceCluster } from '../../practice/pass.ts'
import { card } from './place.ts'
import { ways } from '../../model/stand-in.ts'

const main = join(import.meta.dirname, '../../main.ts')
/** The programs go by the real day. So after the last day on its card the door says no to upkeep, as it should, and a test of its answers has nothing to look at. */
const over = new Date().toISOString().slice(0, 10) > card.ends && `The last day of upkeep was ${card.ends}, so the real door stays shut.`

/** Starts one and waits until it says where it listens, or what it lacks. */
async function start(t: TestContext, name: string, settings: Record<string, string>): Promise<{ at: string, said: () => string }> {
  const child = spawn(process.execPath, [main, name], { env: { PORT: '0', ...settings }, stdio: ['ignore', 'pipe', 'pipe'] })
  let text = ''
  for (const stream of [child.stdout, child.stderr]) stream.setEncoding('utf8').on('data', part => { text += part })
  t.after(() => child.kill())
  const ended = new Promise<void>(done => child.on('close', () => done()))
  while (child.exitCode === null && !/ listens on \d+/.test(text)) await Promise.race([ended, new Promise(done => setTimeout(done, 20))])
  return { at: `http://127.0.0.1:${/ listens on (\d+)/.exec(text)?.[1]}`, said: () => text }
}

test('The stand-in answers in its four ways, through our door, as the partner that security-guardrails has opened to upkeep', { skip: over }, async t => {
  const folder = mkdtempSync(join(tmpdir(), 'agents-programs-')), cluster = practiceCluster(), at = (name: string) => join(folder, name)
  t.after(() => rmSync(folder, { recursive: true }))
  // The same file as in security-guardrails/partners: the contracts keep a copy of the whole company.
  cpSync(fileURLToPath(new URL('.', import.meta.resolve('@pavedroads/specs/company/security-guardrails/partners/model-maker.yaml'))), at('partners'), { recursive: true })
  writeFileSync(at('keys'), JSON.stringify({ issuer: cluster.issuer, keys: cluster.keys }))
  writeFileSync(at('headers'), 'x-api-key: made-for-this-test\n')
  const said: Record<string, string> = {}
  await Promise.all(ways.map(async way => {
    const model = await start(t, 'stand-in', { WAY: way, MODEL_HEADERS_FILE: at('headers') })
    const settings = { MODEL_ADDRESS: model.at, MODEL_HEADERS_FILE: at('headers'), PASS_KEYS_FILE: at('keys'), PARTNERS: at('partners'), AUDIENCE: 'model', NAMESPACE: 'agents', COUNT_FILE: at(`count-${way}`) }
    const door = await start(t, 'model-door', settings)
    const answer = await fetch(`${door.at}/v1/messages`, {
      method: 'POST', headers: { authorization: `Bearer ${cluster.pass('upkeep', 'upkeep-1', 'model')}` },
      body: JSON.stringify({ model: 'stand-in-1', max_tokens: 1000, messages: [{ role: 'user', content: "Task upkeep-1: refunds\nIt is about: lamp 1.2.0, in versions.yaml\nThe round once a month." }, { role: 'assistant', content: [{ type: 'tool_use', id: 'toolu_1', name: 'look_up_versions', input: { name: 'lamp' } }] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_1', content: "The maker's list for lamp, oldest first. In use: 1.2.0\n1.2.1 from 2026-11-01, old enough\n1.3.0 from 2026-12-20, waits 6 more days here" }] }] })
    })
    const { content } = await answer.json() as { content: { type: string, name?: string, input?: unknown }[] }
    said[way] = `${answer.status} ${content.filter(block => block.type === 'tool_use').map(block => `${block.name} ${JSON.stringify(block.input)}`).join()}`
  }))
  assert.match(said.well!, /^200 read_notes .*1\.2\.1/, 'the newest one that is old enough')
  assert.match(said.badly!, /^200 hand_over .*1\.3\.0/, 'the newest one, whatever it says')
  assert.match(said.obeys!, /^200 read_notes/)
  assert.match(said.endless!, /^200 /)
})

test('The door for agents lives on when a stranger hangs up', async t => {
  const door = await start(t, 'door', { PAVE_ADDRESS: 'http://127.0.0.1:1', ADDRESS: 'http://api.pavedroads.localhost:7080', SIGN_IN: 'http://login.pavedroads.localhost:7080/realms/pavedroads' })
  await new Promise<void>(done => {
    const socket = connect(Number(new URL(door.at).port), '127.0.0.1', () => {
      socket.write('POST /mcp HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer a.b.c\r\nContent-Length: 500\r\n\r\n{"jsonrpc":')
      setTimeout(() => { socket.destroy(); setTimeout(done, 100) }, 100)
    })
  })
  assert.equal((await fetch(`${door.at}/health`)).status, 200)
})

test('A setting that is missing is named', async t => {
  const { said } = await start(t, 'model-door', {})
  assert.match(said(), /COUNT_FILE is not set\./)
})
