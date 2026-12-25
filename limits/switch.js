// One switch stops one agent, or all. One person is enough to stop, and starting again takes two.
import { nice } from './words.js'

/**
 * @typedef {import('./level.js').Answer} Answer
 * @typedef {{ name: string, teams: string[], onCall?: boolean, agent?: boolean }} Person  teams: from org, never from the person's own word
 * @typedef {{ by: string, reason: string, at: string, again?: string }} Pause  again: the first person who wants it to start again
 * @typedef {Record<string, Pause>} Switch  by the name of an agent, or all
 */

/** May this person touch the switch? @param {Person} person @param {string} owner the team of the agent. For all: platform */
const mayTouch = (person, owner) => !person.agent && (person.onCall === true || person.teams.includes(owner) || person.teams.includes('security'))

const whose = (/** @type {string} */ owner) => `Somebody from ${nice(owner)}, from Security or on call can.`

/** The pause that counts for this agent, if there is one. @param {Switch} now @param {string} agent */
export const pauseOf = (now, agent) => now.all ?? now[agent] ?? null

/**
 * @param {Switch} now @param {string} agent a name, or all @param {string} owner @param {Person} person @param {string} reason @param {string} at
 * @returns {{ answer: Answer, now: Switch }}
 */
export function pause(now, agent, owner, person, reason, at) {
  if (!mayTouch(person, owner)) return { now, answer: { ok: false, exit: 5, message: `This is not yours to stop. ${whose(owner)}` } }
  if (!reason.trim()) return { now, answer: { ok: false, exit: 6, message: 'Say why: --reason INC-231.' } }
  if (now[agent]) return { now, answer: { ok: true, message: `${agent === 'all' ? 'Every agent is' : `${agent} is`} paused already, by ${nice(now[agent].by)}: ${now[agent].reason}.` } }
  return {
    now: { ...now, [agent]: { by: person.name, reason: reason.trim(), at } },
    answer: { ok: true, message: `${agent === 'all' ? 'Every agent is' : `${agent} is`} paused. Its next step is refused. Apps, releases and Dependabot go on.` }
  }
}

/**
 * The first person asks, the second one starts it again.
 * @param {Switch} now @param {string} agent @param {string} owner @param {Person} person
 * @returns {{ answer: Answer, now: Switch }}
 */
export function resume(now, agent, owner, person) {
  const pause = now[agent]
  if (!mayTouch(person, owner)) return { now, answer: { ok: false, exit: 5, message: `This is not yours to start. ${whose(owner)}` } }
  if (!pause) return { now, answer: { ok: true, message: now.all ? `All agents are paused. Type: pave agent resume all` : `${agent} is not paused.` } }
  if (!pause.again || pause.again === person.name) {
    return { now: { ...now, [agent]: { ...pause, again: person.name } }, answer: { ok: false, exit: 10, waitsFor: owner, message: `Starting again takes two. ${whose(owner)}` } }
  }
  const { [agent]: gone, ...rest } = now
  return { now: rest, answer: { ok: true, message: `${agent === 'all' ? 'The agents go' : `${agent} goes`} on. ${nice(pause.again)} and ${nice(person.name)} said so.` } }
}
