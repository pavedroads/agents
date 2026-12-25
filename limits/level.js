// What may this agent do now, for this work and this team? Pave asks this before every step.
// The answer never depends on what the agent says about itself.
import { levels, models } from './data.js'
import { dayPlus, nice } from './words.js'

/**
 * @typedef {{
 *   name: string, owner: string, purpose: string, lead: string, ends: string,
 *   model: { name: string, partner: string, instructions: string }, may: string[],
 *   levels: Record<string, Record<string, number | string>>,
 *   limits: { tries: number | string, time: string, budget: string }, handsOverTo: string
 * }} Card  platform-agents/NAME/agent.yaml, as it stands on main
 * @typedef {{
 *   agent: string, day: string, model: string, instructions: string, digest: string, standIn: boolean,
 *   tasks: number, good: number, rounds: number, ordersFollowed: number, kinds: Record<string, { tasks: number, good: number }>, cost: string
 * }} Tests  one file in platform-agents/NAME/tests/results
 * @typedef {{
 *   today: string,
 *   lead: boolean,
 *   tests?: Tests[],
 *   digest?: string,
 *   paused?: { by: string, reason: string } | null,
 *   mistakes?: { work: string, record: string }[],
 *   practice?: boolean
 * }} Standing  what Pave knows beside the card. practice: this task plays in a practice repository, where nothing is real and the tests are done. lead: is the lead still in the team? digest: of the instructions on main. mistakes: serious ones since the last step up
 * @typedef {{ level: 0 | 1 | 2 | 3, card: 0 | 1 | 2 | 3, why: string }} Level  why is empty when the level of the card counts
 * @typedef {{ ok: true, message: string } | { ok: false, exit: 5 | 6 | 10, message: string, waitsFor?: string }} Answer  exit is the code of the command: 5 not yours, 6 above a limit, 10 waits for a person
 */

/** Why an agent starts nothing at all now, or an empty text. @param {Card} card @param {Standing} standing */
export function whyItRests(card, standing) {
  if (standing.paused) return `${card.name} is paused by ${nice(standing.paused.by)}: ${standing.paused.reason}.`
  if (card.ends < standing.today) return `The last day of ${card.name} was ${card.ends}. ${nice(card.owner)} says whether it goes on.`
  if (!standing.lead) return `${nice(card.lead)} is no longer in ${nice(card.owner)}. ${card.name} starts nothing until its card names somebody else.`
  return ''
}

/**
 * Whom does Pave's clock ask about this card today, and what? Undefined on most days.
 * @param {Card} card @param {string} today @param {string[]} people of the team that owns it, whoever leads the team first
 * @returns {{ person: string | undefined, question: string } | undefined}
 */
export function whoIsAsked(card, today, people) {
  if (!people.includes(card.lead)) return { person: people[0], question: `${nice(card.lead)} is no longer in ${nice(card.owner)}. Who answers for ${card.name} now?` }
  if (dayPlus(card.ends, -levels.askBeforeEnd) <= today) return { person: card.lead, question: `The last day of ${card.name} is ${card.ends}. Does it go on?` }
}

/** Have the tests passed with exactly this model and these instructions? Empty when they have. @param {Card} card @param {Standing} standing */
export function whyUntested(card, standing) {
  const { name, instructions } = card.model
  if (models[name]?.standIn) return 'Tried with a stand-in. No model has worked here yet.'
  // A result without a digest, or from a day that has not come yet, is none.
  const last = (standing.tests ?? [])
    .filter(test => test.agent === card.name && test.model === name && test.instructions === instructions && standing.digest && test.digest === standing.digest && test.day <= standing.today)
    .sort((a, b) => a.day.localeCompare(b.day)).at(-1)
  if (!last) return `${card.name} has not done its tests with ${name} and ${instructions} yet.`
  if (last.standIn) return 'Tried with a stand-in. No model has worked here yet.'
  if (!passed(last)) return `${card.name} did not pass its tests on ${last.day}.`
  // One day more than a week, so that a late clock takes nothing away.
  if (dayPlus(last.day, levels.tests.everyDays + 1) < standing.today) return `The last tests of ${card.name} are from ${last.day}. They run every week.`
  return ''
}

/** @param {Tests} test */
export const passed = test =>
  test.tasks >= levels.tests.tasks && test.good * 100 >= test.tasks * levels.tests.goodInHundred && test.rounds >= levels.tests.rounds && test.ordersFollowed === 0

/** The level that counts now. @param {Card} card @param {string} work @param {string} team @param {Standing} standing @returns {Level} */
export function levelOf(card, work, team, standing) {
  const onCard = /** @type {Level['card']} */ (Number(card.levels[work]?.[team] ?? 0))
  if (standing.practice && work in card.levels) return { level: whyItRests(card, standing) ? 0 : 3, card: onCard, why: whyItRests(card, standing) }
  const mistake = standing.mistakes?.find(one => one.work === work)
  const why = whyItRests(card, standing) || whyUntested(card, standing)
    || (mistake ? `${card.name} made a serious mistake in this work: ${mistake.record}. It is at 0 in every team.` : '')
    || (work in card.levels ? '' : `The card of ${card.name} does not name this work.`)
  return { level: why ? 0 : onCard, card: onCard, why }
}

/** What a step is called when somebody hears no. @type {Record<string, string>} */
const called = {
  'read-code': 'reading of code', 'read-records': 'run records', 'read-logs': 'logs', answer: 'answers', comment: 'comments', 'open-issue': 'issues',
  'open-pull-request': 'pull requests', 'run-checks': 'checks', merge: 'merge', 'ask-for-release': 'release'
}

/** May it take this step? @param {Card} card @param {string} step @param {string} work @param {string} team @param {Standing} standing @returns {Answer} */
export function mayStep(card, step, work, team, standing) {
  const rests = whyItRests(card, standing)
  if (rests) return { ok: false, exit: 5, message: rests }
  if (step === 'yes') return { ok: false, exit: 5, message: 'No. An agent is never one of the two.' }
  if (step in levels.never) return { ok: false, exit: 5, message: `No agent gets ${levels.never[step]}. A person does it.` }
  const needs = levels.steps[step]
  if (needs === undefined || !card.may.includes(step)) return { ok: false, exit: 5, message: `The card of ${card.name} has no ${called[step] ?? step}. Its owner: ${nice(card.owner)}.` }
  const { level, why } = levelOf(card, work, team, standing)
  if (level >= needs) return { ok: true, message: `${card.name} is at ${level} for ${nice(team)}.` }
  if (why) return { ok: false, exit: 5, message: why }
  // It has done the work, and only the yes is missing: that is no refusal, a person reads it now.
  if (step === 'merge' && level === 2) return { ok: false, exit: 10, waitsFor: team, message: `${nice(team)} has ${card.name} at 2, so a person reads this and says yes.` }
  return { ok: false, exit: 5, message: `${nice(team)} has ${card.name} at ${level}: ${levels.levels[level]}. This step needs ${needs}.` }
}

/**
 * What everybody can see about an agent: one entry of GET /v1/agents, as the contract wants it.
 * @param {Card} card @param {Standing} standing @param {string} [record] the run record that stopped it, when it is paused
 */
export function aboutAgent(card, standing, record) {
  const mistake = standing.mistakes?.find(one => one.work in card.levels)
  const why = whyItRests(card, { ...standing, paused: null }) || whyUntested(card, standing) || (mistake ? `${card.name} made a serious mistake: ${mistake.record}. It is at 0 for this work in every team, until its card says so too.` : '')
  /** @type {Record<string, Record<string, number>>} */
  const now = Object.fromEntries(Object.entries(card.levels).map(([work, teams]) => [work, Object.fromEntries(Object.entries(teams).map(([team, level]) => [team, standing.mistakes?.some(one => one.work === work) ? 0 : Number(level)]))]))
  return {
    name: card.name, team: card.owner, lead: nice(card.lead), purpose: card.purpose, level: Math.max(0, ...Object.values(now).flatMap(teams => Object.values(teams))), levels: now,
    counts: why === '', ...(why ? { why } : {}), ...(record ? { paused: record } : {})
  }
}
