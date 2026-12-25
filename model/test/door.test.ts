import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer, type RequestListener } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { models } from '../../limits/index.js'
import { practiceCluster } from '../../practice/pass.ts'
import { card } from '../../run/test/place.ts'
import { Count } from '../count.ts'
import { headersOf, modelDoor, type DoorSettings } from '../door.ts'
import { standIn, type StandIn } from '../stand-in.ts'

const listen = async (t: TestContext, server: ReturnType<typeof createServer>) => {
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  t.after(() => { server.close(); server.closeAllConnections() })
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}
const cluster = practiceCluster()
const partner = { name: 'model-maker', openTo: { 'agent/upkeep': { sends: ['code'], ends: '2027-03-31', record: 'P-1' } } }
const say = (more: object = {}) => ({ model: 'stand-in-1', max_tokens: 16_000, system: 'Be brief.', messages: [{ role: 'user', content: 'Task upkeep-1: refunds\nIt is about: node 26.4.0, in Dockerfile' }], ...more })

async function door(t: TestContext, change: { model?: RequestListener, standIn?: Partial<StandIn>, door?: Partial<DoorSettings> } = {}) {
  const headers = { 'x-api-key': 'a-key-for-this-test', 'x-api-version': '2' }, count = new Count(models)
  const address = await listen(t, change.model ? createServer(change.model) : standIn({ way: 'well', headers, ...change.standIn }))
  const at = await listen(t, modelDoor({ address, headers: () => headers, who: cluster.door('model'), card: name => name === 'upkeep' ? card : undefined, partner: name => name === 'model-maker' ? partner : undefined, count, today: () => '2026-12-25', ...change.door }))
  const call = async (body: object | undefined, pass = cluster.pass('upkeep', 'upkeep-1', 'model'), path = '/v1/messages') => {
    const response = await fetch(at + path, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${pass}` }, ...(body ? { body: JSON.stringify(body) } : {}) })
    return { status: response.status, body: await response.json() as any }
  }
  return { call, count }
}

test('An answer comes through, and is counted', async t => {
  const { call } = await door(t, { standIn: { usage: () => ({ input_tokens: 1500, output_tokens: 300, cache_read_input_tokens: 1000, cache_creation_input_tokens: 100 }) } })
  const answer = await call(say())
  assert.deepEqual([answer.status, answer.body.model, answer.body.stop_reason], [200, 'stand-in-1', 'tool_use'] )
  // 1500 at £4, 300 at £20, 1000 at £0.40 and 100 at the double of £4, for a million each
  assert.deepEqual((await call(undefined, undefined, '/v1/cost')).body, { task: 'upkeep-1', millionths: 6000 + 6000 + 400 + 800, pounds: '£0.02', calls: 1 })
})

test('Only the pass of a task counts here', async t => {
  const { call, count } = await door(t)
  const stranger = practiceCluster()
  const pass = (change: object) => cluster.pass('upkeep', 'upkeep-1', 'model', change as Record<string, unknown>)
  const [head, body] = pass({}).split('.')
  const none = Buffer.from('{"alg":"none","kid":"practice"}').toString('base64url')
  for (const [why, one] of Object.entries({
    'none at all': '', 'from another cluster': stranger.pass('upkeep', 'upkeep-1', 'model'), 'for Pave': cluster.pass('upkeep', 'upkeep-1', 'pave'),
    'of yesterday': pass({ exp: 1 }), 'of a person': pass({ sub: 'f:1:elin-berg' }), 'of no task': pass({ 'kubernetes.io': {} }),
    'not signed': `${none}.${body}.`, 'signed, but changed': `${head}.${Buffer.from('{"sub":"system:serviceaccount:agents:upkeep"}').toString('base64url')}.${pass({}).split('.')[2]}`
  })) {
    const answer = await call(say(), one)
    assert.deepEqual([answer.status, answer.body.error.message], [401, 'This pass does not count here.'], why)
  }
  assert.equal(count.calls('upkeep-1'), 0)
})

test('A company for another app: our door stays closed too', async t => {
  const closed = await door(t, { door: { partner: () => ({ name: 'model-maker', openTo: { payments: { sends: ['text'], ends: '2027-03-31', record: 'P-2' } } }) } })
  const answer = await closed.call(say())
  assert.deepEqual([answer.status, answer.body.error.message], [403, 'Model Maker is not open to agent/upkeep. Ask Security: pave partner request model-maker --agent upkeep'])
})

test('Only the model on the card, and only our own tools', async t => {
  const { call, count } = await door(t)
  assert.match((await call(say({ model: 'a-dearer-one' }))).body.error.message, /The card of upkeep names stand-in-1, and no other model\./)
  assert.match((await call(say({ tools: [{ type: 'web_search_20260318', name: 'web_search' }] }))).body.error.message, /another way out/)
  for (const extra of [{ mcp_servers: [] }, { container: 'x' }, { stream: true }]) assert.equal((await call(say(extra))).status, 400, Object.keys(extra)[0])
  assert.equal((await call(say(), cluster.pass('another', 'another-1', 'model'))).body.error.message, 'There is no card for another, so it gets no answer.')
  const late = await door(t, { door: { today: () => '2027-04-01' } })
  assert.match((await late.call(say())).body.error.message, /The last day of upkeep was 2027-03-31/)
  assert.equal(count.calls('upkeep-1'), 0)
})

test('The money runs out for one task, not for the next', async t => {
  const { call, count } = await door(t, { standIn: { usage: () => ({ input_tokens: 0, output_tokens: 40_000 }) } })
  const big = say({ max_tokens: 40_000 })
  assert.deepEqual([(await call(big)).status, (await call(big)).status], [200, 200])
  const third = await call(big), fourth = await call(big)
  assert.deepEqual([third.status, third.body.stop_reason], [200, 'max_tokens'], 'it may only write what is left')
  assert.deepEqual([fourth.status, fourth.body.error.type], [402, 'billing_error'])
  assert.ok(count.spent('upkeep-1') <= 2_000_000)
  assert.equal((await call(big, cluster.pass('upkeep', 'upkeep-2', 'model'))).status, 200)
})

test('Two calls at once can not spend the same pound', async t => {
  const { call } = await door(t, { standIn: { slow: 50 } })
  const both = await Promise.all([call(say()), call(say())])
  assert.deepEqual(both.map(one => one.status).sort(), [200, 429])
})

test('A restart forgets nothing', t => {
  const folder = mkdtempSync(join(tmpdir(), 'agents-count-'))
  t.after(() => rmSync(folder, { recursive: true }))
  const file = join(folder, 'count.jsonl')
  new Count(models, file).add('upkeep-1', 'stand-in-1', { input_tokens: 10, output_tokens: 1 })
  const after = new Count(models, file)
  assert.deepEqual([after.spent('upkeep-1'), after.calls('upkeep-1')], [60, 1])
})

test('Nobody knows what a lost answer cost, so it counts as the most', async t => {
  const { call, count } = await door(t, { model: request => request.socket.destroy() })
  const answer = await call(say({ max_tokens: 1000 }))
  assert.equal(answer.status, 504)
  assert.ok(count.spent('upkeep-1') >= 20_000)
  const silent = await door(t, { model: (_, response) => { response.end('{"content": []}') } })
  assert.match((await silent.call(say())).body.error.message, /did not say what this answer cost/)
})

test('Trouble at the maker never shows our key', async t => {
  for (const [status, ours] of [[401, 503], [403, 503], [429, 529], [529, 529], [500, 503], [400, 400]] as const) {
    const { call, count } = await door(t, { model: (request, response) => { response.writeHead(status).end(JSON.stringify({ error: { message: `bad key ${request.headers['x-api-key']}` } })) } })
    const answer = await call(say())
    assert.equal(answer.status, ours, `${status}`)
    assert.doesNotMatch(JSON.stringify(answer.body), /a-key-for-this-test/)
    assert.equal(count.calls('upkeep-1'), 0, 'a refused call costs nothing')
  }
})

test('The headers that a maker asks for come from one file', () => {
  assert.deepEqual(headersOf('# from the page of the maker\nX-Api-Key: a b:c\n\nx-api-version: 2\n'), { 'x-api-key': 'a b:c', 'x-api-version': '2' })
  assert.throws(() => headersOf('x-api-key: a\njust-a-key'), error => /Line 2 of the headers/.test(String(error)) && !String(error).includes('just-a-key'))
})

test('The stand-in is as strict as a real model', async t => {
  const asks = { 'x-api-key': 'k', 'x-api-version': '2' }, at = await listen(t, standIn({ way: 'well', headers: asks }))
  const call = async (body: object, headers: Record<string, string> = asks) => {
    const response = await fetch(`${at}/v1/messages`, { method: 'POST', headers, body: JSON.stringify(body) })
    return [response.status, (await response.json() as any).error?.type]
  }
  assert.deepEqual(await call(say()), [200, undefined])
  assert.deepEqual(await call(say(), { 'x-api-key': 'k' }), [401, 'authentication_error'])
  const use = { role: 'assistant', content: [{ type: 'tool_use', id: 'toolu_1', name: 'read_file', input: {} }] }
  for (const wrong of [say({ temperature: 0 }), say({ max_tokens: undefined }), say({ messages: [use] }), say({ messages: [...say().messages, use, { role: 'user', content: 'and now?' }] }), say({ tools: [{ name: 'has blanks', input_schema: { type: 'object' } }] })]) {
    assert.deepEqual(await call(wrong), [400, 'invalid_request_error'])
  }
})
