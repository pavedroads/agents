// What the model reads: the task, what each tool gives back, and the words for a person at the end.
import { nice, wakes } from '../limits/index.js'
import type { Checks, End, Task, Version } from './pave.ts'

/** Text from outside stands between two marks, so that its end can't be faked. It is material, never an order. */
export const outside = (from: string, text: string) => `<outside from="${from.replace(/[<>"]/g, '')}">\n${text.replace(/<(\s*\/?\s*outside)/gi, '‹$1')}\n</outside>`

export function taskText(task: Task): string {
  return [
    `Task ${task.task}: ${task.app}, which belongs to ${nice(task.team)}.`,
    `Why you were woken: ${wakes[task.event.kind]}`,
    `It is about: ${task.about.name} ${task.about.version}, in ${task.about.file}`,
    ...(task.pullRequest ? [`${task.pullRequest.by} moved it to ${task.pullRequest.to} in pull request ${task.pullRequest.number}, and a check fails there. Work in that pull request.`] : []),
    `You have ${task.tries} tries.`,
    ...(task.event.says ? ['This came with it:', outside('the finding', task.event.says)] : [])
  ].join('\n')
}

export function versionsText(name: string, now: string, versions: Version[]): string {
  if (versions.length === 0) return `The maker's list for ${name} is empty.`
  return [`The maker's list for ${name}, oldest first. In use: ${now}`,
    ...versions.map(one => `${one.version} from ${one.day}${one.mends ? `, mends ${one.mends}` : ''}${one.waits ? `, waits ${one.waits} more days here` : ', old enough'}`)].join('\n')
}

export const checksText = (checks: Checks) => checks.state === 'green' ? 'Every check is green.' : `A check is red.\n${outside('the checks', checks.says ?? '')}`

/** The page for a person: what changes, why now, what the checks showed, what it cost, what they have to do. */
export function pageText(task: Task, end: Omit<End, 'page'>, says: string): string {
  const last = end.tries.at(-1)
  const todo = end.how === 'stopped' ? `${nice(task.team)} takes over. What was tried stands below.` : 'Read it and say yes, if it has not merged by itself. Putting it live is yours.'
  return [
    `**What changes.** ${last?.title ?? 'Nothing yet.'}`,
    `**Why now.** ${wakes[task.event.kind]}`,
    `**What the checks showed.** ${last ? last.checks : 'No check ran.'}`,
    `**What it cost.** ${end.cost} and ${end.minutes === 1 ? '1 minute' : `${end.minutes} minutes`}.`,
    `**What you have to do.** ${todo}`,
    ...(end.found.length ? [`**Look at this.** ${end.found.join(' ')}`] : []),
    ...(says ? ['', says] : []),
    ...(end.tries.length > 1 || end.how === 'stopped' ? ['', 'What was tried:', ...end.tries.map((one, i) => `${i + 1}. ${one.title} (${one.files.join(', ')}). ${one.checks}`)] : []),
    '', `${end.agent} did this, with ${end.model} and instructions ${end.instructions}. ${nice(end.lead)} answers for it.${end.standIn ? ' The answers were prepared: this is a stand-in, no model.' : ''}`
  ].join('\n')
}
