// Gives out passes for practice, as Kubernetes would: one task, one door, ten minutes. The key is made anew each time and kept nowhere.
import { generateKeyPairSync, sign } from 'node:crypto'
import { passes } from '../model/pass.ts'

export function practiceCluster(issuer = 'https://kubernetes.practice') {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const code = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url'), keys = [{ ...publicKey.export({ format: 'jwk' }), kid: 'practice' }]
  return {
    issuer, keys,
    pass(agent: string, task: string, audience: string, change: Record<string, unknown> = {}) {
      const now = Math.floor(Date.now() / 1000)
      const text = `${code({ alg: 'RS256', kid: 'practice' })}.${code({ iss: issuer, aud: [audience], sub: `system:serviceaccount:agents:${agent}`, iat: now, nbf: now, exp: now + 600, 'kubernetes.io': { namespace: 'agents', pod: { name: task } }, ...change })}`
      return `${text}.${sign('sha256', Buffer.from(text), privateKey).toString('base64url')}`
    },
    door: (audience: string) => passes({ keys, issuer, audience, namespace: 'agents' })
  }
}
