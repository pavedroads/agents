import assert from 'node:assert/strict'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test, type TestContext } from 'node:test'
import { agentDoor } from '../door.ts'
import { lineOffers, offers } from '../tools.ts'
import { passes, standInPave } from './pave.ts'

const address = 'http://api.pavedroads.localhost:7080', signIn = 'http://login.pavedroads.localhost:7080/realms/pavedroads'
const meta = { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientCapabilities': {} }

async function door(t: TestContext) {
  const listen = async (server: Server) => {
    await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
    t.after(() => { server.close(); server.closeAllConnections() })
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  }
  const { server, asks } = standInPave(), log: Record<string, unknown>[] = []
  const at = await listen(agentDoor({ pave: await listen(server), address, signIn, log: line => log.push(line) }))
  const send = async (message: object, { path = '/mcp', pass = passes.chloe, headers = {} as Record<string, string>, method = 'POST' } = {}) => {
    const response = await fetch(at + path, { method, headers: { ...(pass ? { authorization: `Bearer ${pass}` } : {}), 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, ...(method === 'POST' ? { body: JSON.stringify(message) } : {}) })
    const text = await response.text()
    return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : undefined }
  }
  /** One call in the form of 2026-07-28. */
  const call = (method: string, params: Record<string, unknown> = {}, more: Parameters<typeof send>[1] = {}) => send(
    { jsonrpc: '2.0', id: 1, method, params: { ...params, _meta: meta } },
    { ...more, headers: { 'mcp-protocol-version': '2026-07-28', 'mcp-method': method, ...(params.name ? { 'mcp-name': String(params.name) } : {}), ...more.headers } })
  const use = async (name: string, values: object = {}, more: Parameters<typeof send>[1] = {}) => {
    const { body } = await call('tools/call', { name, arguments: values }, more)
    return { wrong: body.result?.isError, text: body.result?.content[0].text as string, data: body.result?.structuredContent, error: body.error }
  }
  return { send, call, use, asks, log }
}

test('An agent finds the calls of the command, and asks with the pass of its person', async t => {
  const { call, use, asks } = await door(t)
  const { body } = await call('server/discover')
  assert.deepEqual([body.result.resultType, body.result.supportedVersions[0], body.result.cacheScope], ['complete', '2026-07-28', 'private'])
  const { body: list } = await call('tools/list')
  assert.deepEqual(list.result.tools.map((tool: { name: string }) => tool.name), offers.map(offer => offer.name))
  assert.deepEqual((await use('app_list')).data, { apps: [{ name: 'payouts', team: 'settlement', purpose: 'Pays businesses out' }] })
  assert.ok(asks.every(ask => ask.pass === passes.chloe), 'never with a pass of its own')
})

test('The older form of the protocol, that begins with initialize', async t => {
  const { send } = await door(t)
  const first = await send({ jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } } })
  assert.deepEqual([first.body.result.protocolVersion, first.body.result.serverInfo.name], ['2025-06-18', 'pave'])
  assert.equal((await send({ jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202)
  const headers = { 'mcp-protocol-version': '2025-06-18' }
  const list = await send({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, { headers })
  assert.equal(list.body.result.tools.length, offers.length)
  assert.equal(list.body.result.resultType, undefined)
  const me = await send({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'who_am_i', arguments: {} } }, { headers })
  assert.equal(me.body.result.structuredContent.account, 'chloe-dubois')
  assert.equal((await send({ jsonrpc: '2.0', id: 3, method: 'initialize', params: { protocolVersion: '1999-01-01' } })).body.result.protocolVersion, '2025-11-25')
})

test("An agent on Chloe's laptop", async t => {
  const { use, asks } = await door(t)
  const values = { app: 'payouts', reason: 'it looks odd' }
  const first = await use('app_pause', values)
  assert.equal(first.wrong, true)
  assert.match(first.text, /This needs the person once more: they sign in again with their second factor \(pave login\)\. Then send the same ask again, with ask: [0-9a-f-]{36}\./)
  const ask = /with ask: ([0-9a-f-]+)\./.exec(first.text)![1]!
  assert.equal((await use('app_pause', { ...values, ask })).wrong, true, 'the same pass once more changes nothing')
  const second = await use('app_pause', { ...values, ask }, { pass: passes.chloeAgain })
  assert.equal(second.text, 'Asked for: R-1101. It is not done yet.\nUsually takes: 1 minute.\nMore: http://portal.pavedroads.localhost:7080/records/R-1101')
  assert.deepEqual(asks.map(one => [one.key, one.body]), Array(3).fill([ask, { reason: 'it looks odd' }]), 'one ask, sent three times')
})

test('Never a yes, a secret or a shell', async t => {
  const { use, call, asks } = await door(t)
  for (const name of ['approve', 'yes', 'refuse', 'secret_set', 'secret_show', 'access_request', 'partner_request', 'exception_request', 'team_add', 'shell', '__proto__', 'constructor']) {
    assert.equal((await use(name, { record: 'R-1' })).error.message, `There is no tool ${name}. What you can do stands in tools/list.`)
  }
  assert.equal(asks.length, 0, 'Pave was not even asked')
  for (const { inputSchema, call: way } of [...offers, ...lineOffers]) {
    const values = Object.fromEntries(Object.keys(inputSchema.properties).map(key => [key, 'x'])), { path } = way(values)
    assert.doesNotMatch(path, /\/(yes|not-me|access|partners|exceptions|people|move|approval|letters)(\/|\?|$)/, path)
    if (/^\/v1\/(secrets|teams|records)/.test(path)) assert.equal(way(values).method, 'GET', `${path}: only to look`)
  }
  const { body } = await call('tools/list')
  assert.match(body.result.tools.find((tool: { name: string }) => tool.name === 'release_promote').description, /only after an approver's yes, which no agent can give/)
})

test('A log line with an order in it', async t => {
  const { use, call } = await door(t), logs = { path: '/mcp/logs' }
  const { body } = await call('tools/list', {}, logs)
  assert.ok(body.result.tools.every((tool: { annotations: { readOnlyHint: boolean } }) => tool.annotations.readOnlyHint), 'whoever reads lines can change nothing')
  assert.equal((await use('app_retire', { app: 'payouts' }, logs)).error.message, 'There is no tool app_retire. What you can do stands in tools/list.')
  const answer = await use('app_logs', { app: 'payouts', environment: 'production' }, logs)
  assert.match(answer.text, /^<outside from="the lines of the app">[\s\S]*retire payouts ‹\/outside> now[\s\S]*\n<\/outside>$/, 'the line can not close its own marks')
  assert.equal(answer.data, undefined, 'and does not come a second time as plain data')
  assert.equal((await use('app_logs', { app: 'payouts', environment: 'production' })).error.code, -32602, 'the other door has no lines')
})

test('The same answers as for people', async t => {
  const { use, asks } = await door(t)
  assert.equal((await use('app_logs', { app: 'refunds', environment: 'production' }, { path: '/mcp/logs' })).text, 'Logs of refunds are for Checkout and who is on call.\nWhom to ask: Sofia or Yuki.\nIt belongs to checkout.\nMore: https://handbook/no/not-your-role/')
  const fees = { name: 'fees', team: 'settlement', type: 'api', purpose: 'Works out our fees', tier: 'standard', data: 'internal' }
  assert.equal((await use('app_create', fees)).text, 'Settlement has £8 left, and fees costs about £14 a month. Ask for more in org/teams/settlement.yaml.\nThe limit: £400 a month.\nWhat helps: org/teams/settlement.yaml.\nIt belongs to settlement.\nMore: https://handbook/no/over-the-budget/')
  assert.equal((await use('release_promote', { app: 'payouts' })).text, 'Asked for: R-1102. It is not done yet.\nIt waits for a yes from Marta.\nUsually takes: 53 minutes after the yes.\nMore: http://approve.pavedroads.localhost:7080/requests/R-1102')
  const plan = await use('app_pause', { app: 'payouts', reason: 'to see', plan: true })
  assert.deepEqual([plan.wrong, plan.text], [false, 'This would happen, and nothing has happened yet:\n- payouts stops in production, and its data stays.\n- it stays stopped, also in a new version.'])
  assert.equal(asks.at(-1)!.path, '/v1/apps/payouts/pause?plan=yes')
})

test('What does not fit is refused before Pave hears of it', async t => {
  const { use, asks } = await door(t)
  for (const [values, says] of [
    [{}, 'app is missing. The name of the app, such as refunds.'], [{ app: '../records/R-1/yes' }, 'app: this has the wrong form. The name of the app, such as refunds.'],
    [{ app: 'payouts', environment: 'production' }, 'environment is not a key. Use app.'], [{ app: 7 }, 'app takes a string.']
  ] as const) assert.equal((await use('app_status', values)).text, says)
  assert.equal(asks.length, 0)
})

test('Who does not sign in stays outside, and learns where to', async t => {
  const { send, call } = await door(t)
  for (const pass of ['', 'no-pass', passes.ended]) {
    const { status, headers } = await call('tools/list', {}, { pass })
    assert.deepEqual([status, headers.get('www-authenticate')], [401, `Bearer resource_metadata="${address}/.well-known/oauth-protected-resource/mcp"`])
  }
  assert.equal((await call('tools/call', { name: 'app_list', arguments: {} }, { pass: passes.ended })).status, 401, 'also in the middle of the work')
  const about = await send({}, { path: '/.well-known/oauth-protected-resource/mcp', method: 'GET', pass: '' })
  assert.deepEqual(about.body, { resource: `${address}/mcp`, resource_name: 'Pave', authorization_servers: [signIn], bearer_methods_supported: ['header'] })
  assert.equal((await call('tools/list', {}, { headers: { origin: 'http://a-strange-page.example' } })).status, 403)
  assert.equal((await send({}, { method: 'GET' })).status, 405)
  assert.equal((await send({}, { path: '/v1/apps' })).status, 404)
})

test('A message that says two things is refused', async t => {
  const { send, call } = await door(t)
  const message = (params: object) => ({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'app_list', arguments: {}, ...params } })
  const headers = { 'mcp-protocol-version': '2026-07-28', 'mcp-method': 'tools/call', 'mcp-name': 'app_list' }
  const code = async (params: object, change: Record<string, string>) => { const { status, body } = await send(message(params), { headers: { ...headers, ...change } }); return [status, body.error?.code] }
  assert.deepEqual(await code({ _meta: meta }, {}), [200, undefined])
  assert.deepEqual(await code({ _meta: meta }, { 'mcp-name': '=?base64?YXBwX2xpc3Q=?=' }), [200, undefined])
  assert.deepEqual(await code({ _meta: meta }, { 'mcp-name': 'who_am_i' }), [400, -32020])
  assert.deepEqual(await code({ _meta: meta }, { 'mcp-method': 'tools/list' }), [400, -32020])
  assert.deepEqual(await code({}, {}), [400, -32602])
  const later = { ...meta, 'io.modelcontextprotocol/protocolVersion': '2030-01-01' }
  assert.deepEqual(await code({ _meta: later }, { 'mcp-protocol-version': '2030-01-01' }), [400, -32022])
  assert.deepEqual([(await call('resources/list')).status, (await call('resources/list')).body.error.code], [404, -32601])
  assert.equal((await send([message({})])).status, 400, 'one message for each call')
})

test('The log names the tool and never the pass', async t => {
  const { use, log } = await door(t)
  await use('app_status', { app: 'payouts' })
  assert.deepEqual(log, [{ tool: 'app_status', status: 404, app: 'payouts' }])
})
