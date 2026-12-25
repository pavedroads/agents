// The pass of a task: Kubernetes gives it to one workspace, it is good for ten minutes and for one door, and it is gone with the workspace.
// It says which agent this is and which task. It is never the pass of a person.
import { createPublicKey, verify, type JsonWebKeyInput, type KeyObject } from 'node:crypto'

export type Bearer = { agent: string, task: string }
type Payload = { iss?: string, aud?: string | string[], sub?: string, exp?: number, nbf?: number, preferred_username?: string, 'kubernetes.io'?: { pod?: { name?: string } } }

const open = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'))

/** What stands in a pass, without asking whether it is real. The one who gives it out may read it like this, a door never. */
export const look = (pass: string): Payload => open(pass.split('.')[1] ?? '')

const agentOf = (sub: string | undefined) => /^system:serviceaccount:([^:]+):([^:]+)$/.exec(sub ?? '')

/** Whose pass is it? An agent never works with the pass of a person. */
export function mustBeAgent(pass: string, agent: string): void {
  let payload: Payload
  try { payload = look(pass) } catch { throw new Error('This is no pass. An agent signs in as itself.') }
  if (payload.preferred_username) throw new Error(`This is the pass of ${payload.preferred_username}. An agent never works with the pass of a person.`)
  if (agentOf(payload.sub)?.[2] !== agent) throw new Error(`This pass is not the one of ${agent}. An agent signs in as itself.`)
}

type Key = JsonWebKeyInput['key'] & { kid?: string }

/** namespace: the one place where tasks run. Whoever may start a program somewhere else in the cluster can call it upkeep there. */
export function passes(settings: { keys: Key[], issuer: string, audience: string, namespace: string, now?: () => number }) {
  const keys = new Map<string, KeyObject>(settings.keys.map(key => [String(key.kid), createPublicKey({ key, format: 'jwk' })]))
  return (authorization: string | undefined): Bearer => {
    const no = () => new Error('This pass does not count here.')
    const [, head, body, signature] = /^Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/.exec(authorization ?? '') ?? []
    if (!head || !body || !signature) throw no()
    let first: { alg?: string, kid?: string }, payload: Payload
    try { first = open(head); payload = open(body) } catch { throw no() }
    const key = keys.get(String(first.kid)), now = Math.floor((settings.now?.() ?? Date.now()) / 1000)
    // The kind of signature is ours to choose, never the one that the pass names.
    if (!key || first.alg !== 'RS256' || !verify('sha256', Buffer.from(`${head}.${body}`), key, Buffer.from(signature, 'base64url'))) throw no()
    if (payload.iss !== settings.issuer || ![payload.aud].flat().includes(settings.audience)) throw no()
    if (typeof payload.exp !== 'number' || payload.exp <= now || (payload.nbf ?? 0) > now + 5) throw no()
    const agent = agentOf(payload.sub), task = payload['kubernetes.io']?.pod?.name
    if (!agent || agent[1] !== settings.namespace || !task) throw no()
    return { agent: agent[2]!, task }
  }
}
