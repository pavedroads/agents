// One switch stops one agent, or all. Everybody of ours may stop, alone and at once. Starting again takes two.
import { nice } from './words.js'

/**
 * @typedef {import('./level.js').Answer} Answer
 * @typedef {import('./level.js').Card} Card
 * @typedef {{ name: string, teams: string[], agent?: boolean }} Person  teams: from company-org, never from the person's own word. A guest has none
 * @typedef {{ by: string, reason: string, at: string }} Stop
 * @typedef {Stop & { more?: Stop[], again?: { by: string, fits: boolean } }} Pause  more: who else stopped it since then. again: who wants it to start again. fits: from a team that uses it, or from Security
 * @typedef {Record<string, Pause>} Switch  by the name of an agent, or all
 */

/** @param {Person} person */
const ours = person => !person.agent && person.teams.length > 0

/** @param {Switch} now @param {string} agent @returns {Pause | null} */
const own = (now, agent) => Object.hasOwn(now, agent) ? now[agent] : null

/** The pause that counts for this agent, if there is one. @param {Switch} now @param {string} agent */
export const pauseOf = (now, agent) => own(now, 'all') ?? own(now, agent)

/** The teams that an agent works for, from its card. @param {Pick<Card, 'levels'>} card */
export const usersOf = card => [...new Set(Object.values(card.levels).flatMap(teams => Object.keys(teams)))]

const called = (/** @type {string} */ agent) => agent === 'all' ? 'Every agent' : agent
const who = (/** @type {string} */ agent) => `a team that uses ${agent === 'all' ? 'one of them' : agent}, or from Security`
const why = (/** @type {Pause} */ pause) => [pause, ...pause.more ?? []].map(stop => `${nice(stop.by)}: ${stop.reason}`).join('. ')

/**
 * @param {Switch} now @param {string} agent a name, or all @param {Person} person @param {string} reason @param {string} at
 * @returns {{ answer: Answer, now: Switch }}
 */
export function pause(now, agent, person, reason, at) {
  if (!ours(person)) return { now, answer: { ok: false, exit: 5, message: person.agent ? 'An agent stops no other one. Tell a person.' : 'Only somebody of ours can stop an agent.' } }
  if (!reason.trim()) return { now, answer: { ok: false, exit: 6, message: 'Say why: --reason INC-231.' } }
  const before = own(now, agent), stop = { by: person.name, reason: reason.trim(), at }
  if (before) {
    // Somebody has a new reason. So whoever wanted to go on did not know it, and has to say so again.
    const { again, ...rest } = before
    return {
      now: { ...now, [agent]: { ...rest, more: [...before.more ?? [], stop] } },
      answer: { ok: true, message: `${called(agent)} is paused already, by ${nice(before.by)}: ${before.reason}. Your reason stands beside it.${again ? ` ${nice(again.by)} wanted it to go on, and has to say so again.` : ''}` }
    }
  }
  return { now: { ...now, [agent]: stop }, answer: { ok: true, message: `${called(agent)} is paused. Its next step is refused. Apps, releases and Dependabot go on.` } }
}

/**
 * The first person asks, the second one starts it again. One of the two knows its work: from a team that uses it, or from Security.
 * @param {Switch} now @param {string} agent @param {Pick<Card, 'name' | 'levels'>[]} cards the cards of all agents @param {Person} person
 * @returns {{ answer: Answer, now: Switch }}
 */
export function resume(now, agent, cards, person) {
  const pause = own(now, agent)
  if (!ours(person)) return { now, answer: { ok: false, exit: 5, message: person.agent ? 'No agent starts one again. Two people do.' : 'Only somebody of ours can start an agent again.' } }
  if (!pause) return { now, answer: { ok: true, message: own(now, 'all') ? 'Every agent is paused. Type: pave agent resume all' : `${called(agent)} is not paused.` } }
  const users = cards.filter(card => agent === 'all' || card.name === agent).flatMap(usersOf)
  const fits = person.teams.some(team => team === 'security' || users.includes(team)), { again } = pause
  if (again && again.by !== person.name && (again.fits || fits)) {
    const { [agent]: gone, ...rest } = now
    return { now: rest, answer: { ok: true, message: `${agent === 'all' ? 'The agents go' : `${agent} goes`} on. ${nice(again.by)} and ${nice(person.name)} said so.${agent !== 'all' && own(now, 'all') ? ' But every agent is paused, so it still waits.' : ''}` } }
  }
  // Two who both don't know its work are not enough: the second one takes the place of the first.
  const wish = again?.fits ? again : { by: person.name, fits }
  return {
    now: { ...now, [agent]: { ...pause, again: wish } },
    answer: { ok: false, exit: 10, waitsFor: wish.fits ? 'a second person' : `somebody from ${who(agent)}`, message: `Starting again takes two, and one of them is from ${who(agent)}. It was stopped by ${why(pause)}.` }
  }
}
