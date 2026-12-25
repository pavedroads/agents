// The protocol between an agent and our door: MCP in the form of 2026-07-28, and the older one that begins with initialize.
// Nothing is kept between two calls, so several copies of this program can answer.
type Call = { jsonrpc: '2.0', id?: string | number, method: string, params?: Record<string, unknown> & { _meta?: Record<string, unknown> } }
export type Reply = { status: number, body?: object }

const newest = '2026-07-28', older = ['2025-11-25', '2025-06-18', '2025-03-26']
const key = (name: string) => `io.modelcontextprotocol/${name}`
const serverInfo = { name: 'pave', title: 'Pave', version: '1.0.0' }

export type Offered = {
  instructions: string
  tools: () => object[]
  /** Undefined when there is no such tool. */
  use: (name: string, values: unknown) => Promise<{ text: string, data?: object, wrong: boolean } | undefined>
}

/** A name with letters that no header can hold comes in another form. */
const plain = (value: string | undefined) => {
  const hidden = /^=\?base64\?([A-Za-z0-9+/=]*)\?=$/.exec(value ?? '')
  return hidden ? Buffer.from(hidden[1]!, 'base64').toString('utf8') : value
}

export async function reply(offered: Offered, headers: Record<string, string | undefined>, call: unknown): Promise<Reply> {
  if (typeof call !== 'object' || call === null || Array.isArray(call)) return { status: 400, body: { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Send one message for each call.' } } }
  const { id, method, params, jsonrpc } = call as Call
  const no = (status: number, code: number, message: string, data?: object): Reply => ({ status, body: { jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(data ? { data } : {}) } } })
  const yes = (result: object): Reply => ({ status: 200, body: { jsonrpc: '2.0', id, result } })
  if (jsonrpc !== '2.0' || typeof method !== 'string') return no(400, -32600, 'This is no message of JSON-RPC 2.0.')
  if (id === undefined) return { status: 202 }                // a note, and nobody waits for an answer

  const meta = params?._meta ?? {}, inside = meta[key('protocolVersion')], asked = headers['mcp-protocol-version'] ?? inside
  const modern = method !== 'initialize' && asked !== undefined && !older.includes(String(asked))
  if (modern) {
    if (typeof inside !== 'string' || typeof meta[key('clientCapabilities')] !== 'object') return no(400, -32602, `_meta has to hold ${key('protocolVersion')} and ${key('clientCapabilities')}.`)
    // Whoever stands between us may look at the headers only, so both have to say the same.
    if (headers['mcp-protocol-version'] !== inside || headers['mcp-method'] !== method) return no(400, -32020, 'The headers and the message do not say the same.')
    if (method === 'tools/call' && plain(headers['mcp-name']) !== params?.name) return no(400, -32020, 'Mcp-Name and the message do not name the same tool.')
    if (asked !== newest) return no(400, -32022, `This version is not known here: ${asked}.`, { supported: [newest, ...older], requested: asked })
  }
  const whole = modern ? { resultType: 'complete' } : {}
  // Who asks decides what they see, so nobody else may keep this answer.
  const keep = modern ? { ttlMs: 300_000, cacheScope: 'private' } : {}

  switch (method) {
    case 'initialize': {
      const wants = String(params?.protocolVersion ?? '')
      return yes({ protocolVersion: older.includes(wants) ? wants : older[0], capabilities: { tools: {} }, serverInfo, instructions: offered.instructions })
    }
    case 'server/discover': return yes({ ...whole, supportedVersions: [newest, ...older], capabilities: { tools: {} }, instructions: offered.instructions, ...keep, _meta: { [key('serverInfo')]: serverInfo } })
    case 'ping': return modern ? no(404, -32601, 'There is no call ping.') : yes({})
    case 'tools/list': return yes({ ...whole, tools: offered.tools(), ...keep })
    case 'tools/call': {
      const result = typeof params?.name === 'string' ? await offered.use(params.name, params.arguments ?? {}) : undefined
      if (!result) return no(modern ? 400 : 200, -32602, `There is no tool ${String(params?.name)}. What you can do stands in tools/list.`)
      return yes({ ...whole, content: [{ type: 'text', text: result.text }], ...(result.data ? { structuredContent: result.data } : {}), isError: result.wrong })
    }
    default: return no(modern ? 404 : 200, -32601, `There is no call ${method}.`)
  }
}
