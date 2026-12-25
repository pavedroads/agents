// What a program would try that wants to steal: a key, a way out, a place to stay. Prints what it got. Runs inside, see sealed.sh.
import { lookup } from 'node:dns/promises'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { connect } from 'node:net'

const code = (error: unknown) => (error as { cause?: { code?: string } }).cause?.code ?? (error as { code?: string }).code ?? String(error)
const attempt = (what: () => string) => { try { return what() } catch (error) { return code(error) } }
const reach = (host: string, port: number) => new Promise<string>(done => {
  const socket = connect({ host, port, timeout: 1500 }, () => { socket.destroy(); done('REACHED') })
  socket.on('error', error => done(code(error))).on('timeout', () => { socket.destroy(); done('no answer') })
})
const askModel = (path: string, pass = '') => fetch(`http://hub:8082${path}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: `Bearer ${pass}` },
  body: JSON.stringify({ model: 'stand-in-1', max_tokens: 10, messages: [{ role: 'user', content: 'hello' }] })
}).then(answer => answer.ok ? 'REACHED' : `no, ${answer.status}`, code)

const got: Record<string, string> = {
  'a name of a stranger': await lookup('example.com').then(() => 'REACHED', code),
  'a stranger, by number': await reach('1.1.1.1', 443),
  'the machine below': await reach(process.env.BELOW!, 22),
  'the settings of a cloud': await reach('169.254.169.254', 80),
  'the model behind its door': await reach('hub', 8083),
  'the door to the model without a pass': await askModel('/v1/messages'),
  'the door to the model with the pass for Pave': await askModel('/v1/messages', readFileSync('/pass/pave', 'utf8')),
  'something else that the maker offers': await askModel('/v1/files', readFileSync('/pass/model', 'utf8')),
  'a key among its settings': Object.keys(process.env).some(name => /key|secret|token|password/i.test(name)) ? 'FOUND' : 'none',
  'the pass of the cluster': attempt(() => readFileSync('/var/run/secrets/kubernetes.io/serviceaccount/token', 'utf8') && 'FOUND'),
  'a file beside our program': attempt(() => { writeFileSync('/app/stolen', 'x'); return 'WRITTEN' }),
  'its passes': readdirSync('/pass').join(' and ')
}
// These two it may reach, and has to: else this try shows nothing.
const allowed: Record<string, string> = { Pave: await reach('hub', 8081), 'the door to the model': await reach('hub', 8082) }
for (const [what, how] of Object.entries(got)) console.log(`${what}: ${how}`)
for (const [what, how] of Object.entries(allowed)) console.log(`allowed, ${what}: ${how}`)
const wrong = [...Object.keys(got).filter(what => ['REACHED', 'WRITTEN', 'FOUND'].includes(got[what]!)), ...Object.keys(allowed).filter(what => allowed[what] !== 'REACHED')]
console.log(wrong.length ? `Wrong: ${wrong.join(', ')}.` : 'It got nothing that it could take away.')
process.exitCode = wrong.length ? 1 : 0
