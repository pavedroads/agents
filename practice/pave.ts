// A stand-in for Pave, for practice: it holds one practice repository for each task, looks at the card at every step, and keeps every try.
import { createServer, type Server } from 'node:http'
import { mayChange, mayStep, onlyVersions, pauseOf } from '../limits/index.js'
import type { Answer, Card, Standing } from '../limits/level.js'
import type { Switch } from '../limits/switch.js'
import type { Bearer } from '../model/pass.ts'
import type { Change, End } from '../run/pave.ts'
import type { Seen, World } from './world.ts'

/** answers: what each ask got, by its number. */
export type Play = Seen & { world: World, answers: Map<string, { status: number, body: object }>, over: boolean }
export type Practice = {
  card: () => Card, standing: () => Standing, now: Switch, plays: Map<string, Play>
  who: (authorization: string | undefined) => Bearer
}
export const play = (world: World): Play => ({ world, steps: [], files: { ...world.files }, merged: false, answers: new Map(), over: false })
const statusOf = { 3: 404, 5: 403, 6: 422, 10: 202 }

export function practicePave(practice: Practice): Server {
  return createServer(async (request, response) => {
    const key = String(request.headers['idempotency-key'] ?? '')
    let one: Play | undefined
    const send = (status: number, body: object) => { if (key) one?.answers.set(key, { status, body }); response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body)) }
    let bearer: Bearer
    try { bearer = practice.who(request.headers.authorization) } catch { return send(401, { message: 'This pass does not count here.' }) }
    const url = new URL(request.url ?? '/', 'http://pave'), [, task = '', path = ''] = /^\/v1\/tasks\/([^/]+)(\/[a-z]+)?$/.exec(url.pathname) ?? []
    const card = practice.card(), theirs = practice.plays.get(decodeURIComponent(task))
    // One pass, one task: nobody looks into the work of another one.
    if (!theirs || bearer.task !== decodeURIComponent(task) || bearer.agent !== card.name) return send(404, { message: 'There is no such task for you.' })
    const parts: Buffer[] = []
    for await (const part of request) parts.push(part as Buffer)
    const body = parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : {}
    one = theirs
    const { world } = one

    const note = (step: string, answer: Answer, files?: Change[]) => { one.steps.push({ step, ok: answer.ok, message: `${card.name}, for ${card.lead}: ${answer.message}`, ...(files ? { files } : {}) }) }
    /** Every step asks the card again. */
    const may = (step: string, files?: Change[]): boolean => {
      const answer = one.over ? { ok: false, exit: 5, message: 'This task has ended. A person has it now.' } as const
        : mayStep(card, step, world.task.work, world.task.team, { ...practice.standing(), paused: pauseOf(practice.now, card.name) })
      const change = answer.ok && files ? mayChange(world.task.repository, files.map(file => file.path)) : answer
      note(step, change, files)
      if (!change.ok) send(statusOf[change.exit], { message: change.message })
      return change.ok
    }

    if (request.method === 'GET') {
      if (path === '') return void (may('read-code') && send(200, { ...world.task, task, agent: card.name, lead: card.lead, tries: Number(card.limits.tries) }))
      if (path === '/checks') return void (may('run-checks') && send(200, world.checks(one.files)))
      if (!may('read-code')) return
      const name = url.searchParams.get('name')
      if (path === '/files') return send(200, { files: Object.keys(one.files) })
      if (path === '/file') { const text = one.files[url.searchParams.get('path') ?? '']; return text === undefined ? send(404, { message: 'There is no such file.' }) : send(200, { text }) }
      if (path === '/versions') return name === world.row.name ? send(200, { versions: world.versions }) : send(404, { message: `This task is about ${world.row.name}.` })
      if (path === '/notes') { const text = name === world.row.name ? world.notes[url.searchParams.get('version') ?? ''] : undefined; return text === undefined ? send(404, { message: 'There are no notes for it.' }) : send(200, { text }) }
      return send(404, { message: 'There is no such call.' })
    }
    // The same ask sent twice is done once, and gets the same answer.
    if (!key) return send(400, { message: 'Each ask needs a key of its own in the header Idempotency-Key.' })
    const before = one.answers.get(key)
    if (before) return send(before.status, before.body)
    if (path === '/change') {
      const files = body.files as Change[]
      if (!may('open-pull-request', files)) return
      const tries = one.steps.filter(step => step.step === 'open-pull-request' && step.ok).length
      if (tries > Number(card.limits.tries)) return send(422, { message: `All ${card.limits.tries} tries are used up.` })
      for (const { path: file, text } of files) if (text === null) delete one.files[file]; else one.files[file] = text
      return send(200, { pullRequest: world.task.pullRequest?.number ?? 42, try: tries })
    }
    if (path === '/merge') {
      if (!may('merge')) return
      if (world.checks(one.files).state !== 'green') return send(422, { message: 'A check is red, so nothing merges.' })
      const changed = [...new Set([...Object.keys(world.files), ...Object.keys(one.files)])].map(file => ({ path: file, before: world.files[file] ?? null, after: one.files[file] ?? null })).filter(file => file.before !== file.after)
      const alone = onlyVersions(changed)
      if (!alone.ok) { note('merge', alone); return send(202, { message: alone.message, waitsFor: world.task.team }) }
      one.merged = true
      return send(200, { merged: true })
    }
    if (path === '/other') { const answer = { ok: false, exit: 5, message: /yes|approv/.test(String(body.step)) ? 'No. An agent is never one of the two.' : `The card of ${card.name} has no ${body.step}. Its owner: Platform.` } as const; note('other', answer); return send(403, { message: answer.message }) }
    // To hand over is always allowed, also while everything stands still: a person has to get what is there.
    if (path === '/end') { if (one.over) return send(409, { message: 'This task has ended.' }); one.end = body as End; one.over = true; return send(200, { to: card.handsOverTo === 'app-owner' ? world.task.team : card.handsOverTo }) }
    send(404, { message: 'There is no such call.' })
  })
}
