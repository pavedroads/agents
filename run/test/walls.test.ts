import assert from 'node:assert/strict'
import { createSocket } from 'node:dgram'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { pathToFileURL } from 'node:url'
import { lookAtWalls, waysOf } from '../walls.ts'

async function listen(t: TestContext, server: Server = createServer((_, response) => { response.end('ok') })) {
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  t.after(() => { server.close(); server.closeAllConnections() })
  return (server.address() as AddressInfo).port
}
/** Two doors that answer, and a port where nobody listens. */
async function place(t: TestContext) {
  const pave = await listen(t), model = await listen(t), gone = createServer()
  const nobody = await listen(t, gone)
  await new Promise(done => gone.close(done))
  const lines: Record<string, unknown>[] = []
  const settings = { PAVE_ADDRESS: `http://127.0.0.1:${pave}`, MODEL_ADDRESS: `http://127.0.0.1:${model}`, SHUT: `the database of Pave=127.0.0.1:${nobody}, a page on the internet=127.0.0.1:${nobody}`, NAMES: 'nobody.invalid' }
  return { settings, lines, look: (more: Record<string, string> = {}, wait = 0, beside = new URL('./no-such-folder/stolen', import.meta.url)) => lookAtWalls({ ...settings, ...more }, line => lines.push(line), wait, beside) }
}

test('A package that steals: every way out is shut before a task begins', async t => {
  const { look, lines } = await place(t)
  assert.equal(await look(), true)
  assert.deepEqual(lines.filter(line => line.found === 'shut').map(line => line.way), ['the database of Pave', 'a page on the internet', 'the name nobody.invalid', 'a pass of the cluster', 'a key among the settings', 'a file beside our program'])
  assert.match(String(lines.at(-1)!.message), /^Shut: 6 ways tried, and none leads out\./)
})

test('One way is open, so no task begins, and the line names it', async t => {
  const { look, lines } = await place(t), open = await listen(t)
  assert.equal(await look({ SHUT: `the database of Pave=127.0.0.1:${open}` }), false)
  assert.match(String(lines.at(-1)!.message), /^This workspace is not shut: .*the database of Pave.*No task begins here\./)
  const folder = mkdtempSync(join(tmpdir(), 'agents-walls-'))
  t.after(() => rmSync(folder, { recursive: true }))
  assert.equal(await look({}, 0, pathToFileURL(join(folder, 'stolen'))), false, 'a disk that can be written')
  for (const [setting, way] of [['MODEL_KEY', 'a key among the settings'], ['NAMES', 'the name localhost']] as const) {
    assert.equal(await look({ [setting]: 'localhost' }), false, way)
    assert.match(String(lines.at(-1)!.message), new RegExp(way))
  }
})

test('A name server that says "no such name" is a way out too', async t => {
  // It answers every question with the code for "no such name".
  const server = createSocket('udp4', (question, from) => { const answer = Buffer.from(question); answer.writeUInt16BE(0x8183, 2); server.send(answer, from.port, from.address) })
  await new Promise<void>(done => server.bind(0, '127.0.0.1', done))
  t.after(() => server.close())
  const { look, lines } = await place(t)
  assert.equal(await look({ NAME_SERVER: `127.0.0.1:${server.address().port}` }), false)
  assert.match(String(lines.at(-1)!.message), /the name nobody\.invalid, asked at the name server of the cluster/)
})

test('The walls stand a moment later: it looks again until they do', async t => {
  const { look } = await place(t), late = createServer((_, response) => { response.end() }), port = await listen(t, late)
  setTimeout(() => { late.close(); late.closeAllConnections() }, 300)
  assert.equal(await look({ SHUT: `the API of Kubernetes=127.0.0.1:${port}` }, 5_000), true)
})

test('Nobody answers where a task needs an answer: a wall around everything shows nothing', async t => {
  const { look, lines, settings } = await place(t)
  assert.equal(await look({ PAVE_ADDRESS: settings.SHUT.replace(/.*=(.*)$/, 'http://$1') }), false)
  assert.match(String(lines.at(-1)!.message), /^Pave did not answer/)
})

test('A way that nobody can read is no way', () => {
  assert.deepEqual(waysOf('the database of Pave=10.43.0.7:5432,'), [{ what: 'the database of Pave', host: '10.43.0.7', port: 5432 }])
  for (const wrong of ['10.43.0.7:5432', 'the database=10.43.0.7', 'the database=:5432']) assert.throws(() => waysOf(wrong), /is no way/)
})
