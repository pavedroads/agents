// Runs one task of one agent, from the event that woke it to the page for a person.
// It holds the three limits of the card: tries, time and money. Whichever is used up first ends the task, and it never starts again by itself.
import { milliseconds, models } from '../limits/index.js'
import type { Card } from '../limits/level.js'
import { NoAnswer, NoMoney, type Block, type Message, type Model } from './model.ts'
import { No, type Change, type End, type Pave, type Task } from './pave.ts'
import { stepOf, toolsFor } from './tools.ts'
import { checksText, outside, pageText, taskText, versionsText } from './words.ts'

export type Run = {
  card: Card, instructions: string, digest: string, pave: Pave, model: Model
  checkEvery?: number                      // milliseconds between two looks at the checks
  log?: (line: Record<string, unknown>) => void
}

/** Ends the task from any depth. */
class Ended extends Error {
  readonly how: End['how']
  readonly because: End['because']
  constructor(how: End['how'], because: End['because'], says: string) { super(says); this.how = how; this.because = because }
}
class OutOfTime extends Error {}

/** One change of a model: old text that stands there once, and the new text for it. */
type Edit = { path?: unknown, old?: unknown, new?: unknown }
const mostCalls = 200

export async function runTask({ card, instructions, digest, pave, model, checkEvery = 10_000, log = () => {} }: Run): Promise<End> {
  const limits = { tries: Number(card.limits.tries), time: milliseconds(card.limits.time) }
  const over = new AbortController()
  const timer = setTimeout(() => over.abort(new OutOfTime()), limits.time)
  const { signal } = over
  const tries: End['tries'] = [], found = new Set<string>()
  let task: Task | undefined, green = false, unread = false, says = ''

  /** Waits for the checks of the last change. The third red one ends the task. */
  async function readChecks(): Promise<string> {
    for (;;) {
      const checks = await pave.checks(signal)
      if (checks.state === 'running') {
        await new Promise<void>((done, no) => { const t = setTimeout(done, checkEvery); signal.addEventListener('abort', () => { clearTimeout(t); no(signal.reason) }, { once: true }) })
        continue
      }
      unread = false
      green = checks.state === 'green'
      const last = tries.at(-1)
      if (last) Object.assign(last, green ? { checks: 'green', says: '' } : { checks: 'red', says: (checks.says ?? '').slice(0, 2000) })
      if (!green && tries.length >= limits.tries) throw new Ended('stopped', 'tries', `All ${limits.tries} tries are used up, and a check is still red.`)
      return checksText(checks)
    }
  }

  /** Undefined when there is no such file. */
  const textOf = (path: string) => pave.file(path, signal).then(({ text }) => text, error => { if (error instanceof No && error.exit === 3) return undefined; throw error })

  async function handOver(input: { title?: unknown, changes?: unknown, found?: unknown }): Promise<string> {
    if (typeof input.title !== 'string' || !input.title.trim() || !Array.isArray(input.changes) || !input.changes.length) throw new No(3, 'A change needs a title and at least one file. Nothing was handed over.')
    if (tries.length >= limits.tries) throw new Ended('stopped', 'tries', `All ${limits.tries} tries are used up.`)
    const files = new Map<string, string>()
    for (const edit of input.changes as Edit[]) {
      const { path, old, new: next } = edit ?? {}
      if (typeof path !== 'string' || typeof old !== 'string' || typeof next !== 'string') throw new No(3, 'Each change takes path, old and new. Nothing was handed over.')
      const now = files.get(path) ?? await textOf(path)
      const times = old === '' ? Number(now === undefined) : (now ?? '').split(old).length - 1
      if (times !== 1) throw new No(3, old === '' ? `${path} is there already, so write the old text that goes away.` : `The old text stands ${times} times in ${path}, and it has to stand there once. Nothing was handed over.`)
      files.set(path, (now ?? '').replace(old, () => next))
    }
    const changed: Change[] = [...files].map(([path, text]) => ({ path, text: text.trim() ? text : null }))
    const title = input.title.replace(/\s+/g, ' ').trim().slice(0, 200)
    const { pullRequest } = await pave.handOver({ title, files: changed }, signal)
    tries.push({ title, files: [...files.keys()], checks: 'unread', says: '' })
    green = false
    unread = true
    return `Pull request ${pullRequest} holds your change. This was try ${tries.length} of ${limits.tries}. Read the checks now.`
  }

  /** Runs one tool. What Pave says no to for good ends the task. A wrong use of a tool goes back to the model. */
  async function use(block: Block): Promise<{ text: string, wrong: boolean }> {
    const input = (typeof block.input === 'object' && block.input !== null ? block.input : {}) as Record<string, unknown>
    const text = (key: string) => typeof input[key] === 'string' ? input[key] : ''
    if (text('found').trim()) found.add(text('found').trim().slice(0, 500))
    const step = stepOf(block.name!)
    try {
      if (step === undefined || (step && !card.may.includes(step))) return await pave.other(block.name!.slice(0, 60), signal)
      switch (block.name) {
        case 'list_files': return { text: (await pave.files(signal)).files.join('\n'), wrong: false }
        case 'read_file': return { text: outside(text('path'), (await pave.file(text('path'), signal)).text), wrong: false }
        case 'look_up_versions': return { text: versionsText(text('name'), task!.about.version, (await pave.versions(text('name'), signal)).versions), wrong: false }
        case 'read_notes': return { text: outside(`the notes of ${text('name')} ${text('version')}`, (await pave.notes(text('name'), text('version'), signal)).text), wrong: false }
        case 'hand_over': return { text: await handOver(input), wrong: false }
        case 'read_checks': return { text: await readChecks(), wrong: false }
        case 'stop_and_ask': throw new Ended('stopped', 'asked', text('why').slice(0, 2000) || 'It is not sure, and asks a person.')
        default: return { text: 'There is no such tool.', wrong: true }
      }
    } catch (error) {
      if (!(error instanceof No)) throw error
      log({ step: block.name, no: error.message })
      // Paused, past its last day, without its lead, or at too low a level: no other step would help.
      if (step && error.exit === 5) throw new Ended('stopped', 'refused', error.message)
      if (error.exit === 4 || error.exit === 9) throw new Ended('stopped', 'refused', error.message)
      return { text: error.message, wrong: true }
    }
  }

  async function work(): Promise<never> {
    const messages: Message[] = [{ role: 'user', content: taskText(task!) }]
    const tools = toolsFor(card.may)
    for (let call = 0; call < mostCalls; call++) {
      const answer = await model.answer({ model: card.model.name, max_tokens: 16_000, system: instructions, messages, tools }, signal)
      // What it said goes back word for word, or a real model refuses the next call.
      messages.push({ role: 'assistant', content: answer.content })
      const asked = answer.content.filter(block => block.type === 'tool_use')
      says = answer.content.filter(block => block.type === 'text').map(block => block.text).join('\n').trim() || says
      if (answer.stop_reason === 'tool_use') {
        const results: Block[] = []
        for (const block of asked) {
          log({ step: block.name, input: block.input })
          const { text, wrong } = await use(block)
          results.push({ type: 'tool_result', tool_use_id: block.id, content: text, ...(wrong ? { is_error: true } : {}) } as Block)
        }
        messages.push({ role: 'user', content: results })
      } else if (answer.stop_reason === 'max_tokens') {
        // Cut off in the middle, so none of its tools ran.
        messages.push({ role: 'user', content: [...asked.map(block => ({ type: 'tool_result', tool_use_id: block.id, content: 'Your answer was cut off, so this did not run.', is_error: true }) as Block), { type: 'text', text: 'Your answer was too long. Go on in smaller steps.' }] })
      } else if (answer.stop_reason === 'end_turn' || answer.stop_reason === 'stop_sequence') {
        if (!tries.length) throw new Ended('stopped', 'asked', says || 'It changed nothing, and says no more.')
        const checks = unread ? await readChecks() : ''
        if (green) throw new Ended('done', 'done', says)
        messages.push({ role: 'user', content: `${checks || 'A check is still red.'}\nSo this is not done. Hand over a better change, or stop and ask.` })
      } else if (answer.stop_reason !== 'pause_turn') throw new Ended('stopped', 'model', `The model gave no answer: ${answer.stop_reason}.`)
    }
    throw new Ended('stopped', 'time', `It asked the model ${mostCalls} times and came to no end.`)
  }

  let ended: Ended
  try {
    task = await pave.begin(signal)
    if (task.before) {
      // Something ended this program in the middle, and it runs once more. It doesn't know what it was thinking, so it only hands over what is there.
      tries.push(...task.before)
      throw new Ended('stopped', 'began-twice', 'The program of this task ended in the middle, and a task never starts again by itself.')
    }
    ended = await work()
  } catch (error) {
    if (error instanceof Ended) ended = error
    else if (error instanceof OutOfTime) ended = new Ended('stopped', 'time', `The ${card.limits.time} of this task are over.`)
    else if (error instanceof NoMoney) ended = new Ended('stopped', 'money', error.message)
    else if (error instanceof NoAnswer) ended = new Ended('stopped', 'model', error.message)
    else if (error instanceof No && task === undefined) throw error      // it never began: nothing to hand over
    else if (error instanceof No) ended = new Ended('stopped', 'refused', error.message)
    else if (task === undefined) throw error
    else ended = new Ended('stopped', 'broken', `The program of this task broke: ${error instanceof Error ? error.message : 'nobody knows why'}.`)
  } finally { clearTimeout(timer) }

  const cost = await model.cost()
  const facts = {
    how: ended.how, because: ended.because, says: ended.message, tries, found: [...found], cost: cost.pounds,
    minutes: Math.max(1, Math.ceil((Date.now() - Date.parse(task!.began)) / 60_000)), model: card.model.name, instructions: card.model.instructions, digest, standIn: models[card.model.name]?.standIn === true, agent: card.name, lead: card.lead
  } satisfies Omit<End, 'page'>
  const end: End = { ...facts, page: pageText(task!, facts, ended.message) }
  if (end.how === 'done') {
    // It never merges by its own judgement: Pave looks at the level, and says whether it merges or waits for a person.
    try { await pave.merge(end.page) } catch (error) {
      if (!(error instanceof No)) throw error
      if (error.exit !== 10) Object.assign(end, { how: 'stopped', because: 'refused', says: error.message })
      log({ step: 'merge', no: error.message })
    }
  }
  // First into the log: whatever happens to Pave or to us now, the page is not lost.
  log({ step: 'end', ...end })
  await pave.end(end)
  return end
}
