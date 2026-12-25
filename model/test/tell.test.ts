import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test, type TestContext } from 'node:test'
import { models } from '../../limits/index.js'
import { practiceCluster } from '../../practice/pass.ts'
import { card } from '../../run/test/place.ts'
import { Count } from '../count.ts'
import { modelDoor } from '../door.ts'
import { standIn } from '../stand-in.ts'
import { tellPave } from '../tell.ts'

const listen = async (t: TestContext, server: ReturnType<typeof createServer>) => {
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  t.after(() => { server.close(); server.closeAllConnections() })
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

/** A Pave that keeps what it hears, and answers with the first of `answers`, then with 200. */
async function pave(t: TestContext, answers: number[] = []) {
  const heard: { path: string, pass: string, number: string, body: { millionths: number, calls: number } }[] = []
  const at = await listen(t, createServer(async (request, response) => {
    let text = ''
    for await (const part of request.setEncoding('utf8')) text += part
    heard.push({ path: request.url!, pass: String(request.headers.authorization), number: String(request.headers['idempotency-key']), body: JSON.parse(text) })
    response.writeHead(answers.shift() ?? 200, { 'content-type': 'application/json' }).end('{}')
  }))
  return { at, heard }
}

test('Two pounds are gone: Pave knows what an answer cost before the task gets to see it', async t => {
  const { at, heard } = await pave(t), cluster = practiceCluster(), count = new Count(models)
  const model = await listen(t, standIn({ way: 'well', usage: () => ({ input_tokens: 1000, output_tokens: 100 }) }))
  const door = await listen(t, modelDoor({
    address: model, headers: () => ({}), who: cluster.door('model'), card: () => card, count, today: () => '2026-12-25', tell: tellPave({ address: at, pass: () => 'pass of the door' }),
    partner: () => ({ name: 'model-maker', openTo: { 'agent/upkeep': { sends: ['code'], ends: '2027-03-31', record: 'P-1' } } })
  }))
  for (const calls of [1, 2]) {
    const answer = await fetch(`${door}/v1/messages`, { method: 'POST', headers: { authorization: `Bearer ${cluster.pass('upkeep', 'r-1042', 'model')}` }, body: JSON.stringify({ model: 'stand-in-1', max_tokens: 1000, messages: [{ role: 'user', content: 'Task r-1042' }] }) })
    assert.equal(answer.status, 200)
    assert.deepEqual(heard.at(-1), { path: '/v1/tasks/r-1042/cost', pass: 'Bearer pass of the door', number: `cost-r-1042-${calls}-${6000 * calls}`, body: { millionths: 6000 * calls, calls } })
    assert.equal(heard.length, calls, 'each sum is said once')
  }
})

test('Pave is away: the task goes on, and Pave hears the newest sum once it is back', async t => {
  const { at, heard } = await pave(t, [503, 503]), tell = tellPave({ address: at, pass: () => 'pass', every: 50 })
  await tell('r-1042', { millionths: 10, calls: 1 })
  await tell('r-1042', { millionths: 20, calls: 2 })
  while (heard.length < 3) await new Promise(done => setTimeout(done, 10))
  await new Promise(done => setTimeout(done, 150))
  assert.deepEqual(heard.map(one => one.body.millionths), [10, 20, 20], 'and never again after Pave has it')
})

test('Pave has closed the task: it is not asked again', async t => {
  const { at, heard } = await pave(t, [404]), lines: object[] = []
  await tellPave({ address: at, pass: () => 'pass', every: 20, log: line => lines.push(line) })('r-1042', { millionths: 10, calls: 1 })
  await new Promise(done => setTimeout(done, 100))
  assert.equal(heard.length, 1)
  assert.match(JSON.stringify(lines), /does not want to know what this task cost \(404\)/)
})
