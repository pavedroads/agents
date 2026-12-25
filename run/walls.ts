// Is this workspace shut? It looks from inside, in the same place where the task runs a moment later, and before it runs.
// Every way that has to be shut is tried, and the two doors that a task needs have to answer: else nothing here would show anything.
// The walls of a cluster stand a moment after a workspace is made. So a way that is still open is tried again, for half a minute at most.
import { Resolver, lookup } from 'node:dns/promises'
import { existsSync, writeFileSync } from 'node:fs'
import { connect } from 'node:net'
import { setTimeout as pause } from 'node:timers/promises'
import type { Log } from '../server.ts'

type Settings = Record<string, string | undefined>
type Try = { what: string, look: () => Promise<string | undefined> }     // what it reached there, or undefined: shut

const patience = 1_500
const code = (error: unknown) => (error as { code?: string }).code ?? (error instanceof Error ? error.message : 'no answer')

/** Somebody listens there, and we get through to them. */
const reaches = (host: string, port: number) => new Promise<boolean>(done => {
  const socket = connect({ host, port, timeout: patience })
  const end = (open: boolean) => { socket.destroy(); done(open) }
  socket.on('connect', () => end(true)).on('error', () => end(false)).on('timeout', () => end(false))
})

/** "the database of Pave=10.43.0.7:5432, the API of Kubernetes=10.43.0.1:443" */
export const waysOf = (text: string) => text.split(',').map(one => one.trim()).filter(Boolean).map(one => {
  const [, what, host, port] = /^([^=]+)=([^\s=]+):(\d+)$/.exec(one) ?? []
  if (!what || !host || !port) throw new Error(`"${one}" is no way. Write it like this: the database of Pave=10.43.0.7:5432`)
  return { what, host, port: Number(port) }
})

function triesOf(settings: Settings, beside: URL): Try[] {
  const names = (settings.NAMES ?? '').split(',').map(name => name.trim()).filter(Boolean), server = settings.NAME_SERVER
  return [
    ...waysOf(settings.SHUT ?? '').map(({ what, host, port }): Try => ({ what, look: async () => await reaches(host, port) ? 'it answers' : undefined })),
    ...names.map((name): Try => ({ what: `the name ${name}`, look: () => lookup(name).then(({ address }) => `it is ${address}`, () => undefined) })),
    // Asked directly. "There is no such name" is an answer too: whoever gets one can carry out words inside the names that they ask for.
    ...(server ? names.map((name): Try => ({
      what: `the name ${name}, asked at the name server of the cluster`,
      look: async () => {
        const resolver = new Resolver({ timeout: patience, tries: 1 })
        resolver.setServers([server])
        return resolver.resolve4(name).then(found => `it is ${found[0]}`, error => ['ENOTFOUND', 'ENODATA', 'ESERVFAIL', 'EREFUSED'].includes(code(error)) ? 'the name server answers' : undefined)
      }
    })) : []),
    { what: 'a pass of the cluster', look: async () => existsSync('/var/run/secrets/kubernetes.io/serviceaccount/token') ? 'it lies there' : undefined },
    { what: 'a key among the settings', look: async () => Object.keys(settings).find(name => /key|secret|token|password/i.test(name)) },
    { what: 'a file beside our program', look: async () => { try { writeFileSync(beside, ''); return 'it can be written' } catch { return undefined } } }
  ]
}

/** True when every way is shut, and the two doors answer. beside: a file that nobody may be able to write. */
export async function lookAtWalls(settings: Settings, log: Log, wait = 30_000, beside = new URL('../stolen', import.meta.url)): Promise<boolean> {
  const until = Date.now() + wait, began = Date.now()
  let open = triesOf(settings, beside).map(one => ({ ...one, found: '' })), shut = 0
  for (;;) {
    const found = await Promise.all(open.map(async one => ({ ...one, found: await one.look() ?? '' })))
    for (const one of found) if (!one.found) { shut++; log({ way: one.what, found: 'shut', after: Date.now() - began }) }
    open = found.filter(one => one.found)
    if (!open.length || Date.now() > until) break
    await pause(200)
  }
  for (const one of open) log({ level: 'error', way: one.what, found: one.found })

  const doors = { Pave: settings.PAVE_ADDRESS, 'the door to the model': settings.MODEL_ADDRESS }, silent: string[] = []
  await Promise.all(Object.entries(doors).map(async ([what, address]) => {
    for (;;) {
      const answer = await fetch(new URL('/health', address), { redirect: 'error', signal: AbortSignal.timeout(patience) }).then(answer => answer.status, () => 0)
      if (answer === 200) return log({ way: what, found: 'it answers, as it should' })
      if (Date.now() > until) { silent.push(what); return log({ level: 'error', way: what, found: 'no answer, and a task needs it' }) }
      await pause(500)
    }
  }))
  if (open.length) log({ level: 'error', message: `This workspace is not shut: ${open.map(one => one.what).join(', ')}. No task begins here.` })
  else if (silent.length) log({ level: 'error', message: `${silent.join(' and ')} did not answer, so no task begins here yet.` })
  else log({ message: `Shut: ${shut} ways tried, and none leads out. Only Pave and the door to the model answer.` })
  return !open.length && !silent.length
}
