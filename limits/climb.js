// How an agent earns a level, and how it loses one.
import { levels } from './data.js'
import { usersOf } from './switch.js'
import { nice } from './words.js'

/**
 * @typedef {import('./level.js').Answer} Answer
 * @typedef {{ work: string, team: string, accepted: boolean, bypassed?: boolean, asked?: boolean }} Run  one finished task since the last step. accepted: as it was. asked: it stopped and asked, which never counts against it
 */

/**
 * One step up. The team asks, and Pave counts before it asks Security.
 * @param {string} agent @param {number} from @param {number} to @param {string} work @param {string} team @param {Run[]} runs @param {string} testsWhy why the tests do not count, or empty
 * @returns {Answer}
 */
export function mayClimb(agent, from, to, work, team, runs, testsWhy) {
  const { runs: wanted, acceptedInHundred, agrees } = levels.up
  const no = (/** @type {string} */ message) => ({ ok: /** @type {const} */ (false), exit: /** @type {const} */ (6), message })
  if (to !== from + 1 || !(to in levels.levels)) return no(`${agent} is at ${from} for ${nice(team)}. It goes up one step at a time, and 3 is the last.`)
  if (testsWhy) return no(testsWhy)
  if (from > 0) {
    const done = runs.filter(run => run.work === work && run.team === team && !run.asked)
    const good = done.filter(run => run.accepted).length
    if (done.some(run => run.bypassed)) return no(`${agent} went around a rule, so these runs do not count.`)
    if (done.length < wanted) return no(`${wanted} runs in ${nice(team)} are needed, and there are ${done.length}. ${wanted - done.length} are missing.`)
    if (good * 100 < done.length * acceptedInHundred) return no(`${good} of ${done.length} were accepted as they were. ${acceptedInHundred} in 100 are needed.`)
  }
  return { ok: false, exit: 10, waitsFor: agrees, message: `One person from ${nice(agrees)} agrees now, and then ${agent} is at ${to} for ${nice(team)}.` }
}

/**
 * One person says that it was a serious mistake (pave agent pause NAME --serious), and it counts at once, in every team. Pave stops the agent too.
 * @param {Pick<import('./level.js').Card, 'name' | 'lead' | 'levels'>} card @param {string} work @param {string} record @param {import('./switch.js').Person} person
 * @returns {{ answer: Answer, mistake?: { work: string, record: string }, tell?: string }}
 */
export function seriousMistake(card, work, record, person) {
  if (person.agent || !person.teams.some(team => team === 'security' || usersOf(card).includes(team))) {
    return { answer: { ok: false, exit: 5, message: `Only a team that uses ${card.name}, or Security, can call this serious. Leave --serious out, and it stops all the same.` } }
  }
  return { answer: { ok: true, message: `${card.name} is at 0 for this work in every team. ${nice(card.lead)} hears of it, with ${record}.` }, mistake: { work, record }, tell: card.lead }
}

/** Is this one read afterwards? Pave throws the dice, never the agent. @param {number} chance from 0 up to 1, such as crypto gives */
export const readAfterwards = chance => chance * levels.readAfterwards.oneIn < 1
