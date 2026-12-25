// The page of one agent, made from its card and its last tests. Nobody writes it by hand.
import { asPounds, levels, models, nice, passed, pounds } from '../limits/index.js'
import type { Agent } from './folder.ts'

/** upkeep/README.md. Its first line says whether a model has ever worked here. */
export function pageOf({ card, folder, tests }: Agent): string {
  const real = tests.filter(test => !test.standIn && !models[test.model]?.standIn)
  const last = tests.toSorted((a, b) => a.day.localeCompare(b.day)).at(-1)
  const first = real.length === 0 ? 'Tried with a stand-in. No model has worked here yet.' : `${real.at(-1)!.model} did the last tests, on ${real.at(-1)!.day}.`
  const teams = [...new Set(Object.values(card.levels).flatMap(Object.keys))]
  const table = (head: string[], rows: (string | number)[][]) => [head, head.map(() => '---'), ...rows].map(row => `| ${row.join(' | ')} |`).join('\n')
  const lines = [
    first, '', `# ${card.name}`, '', `${card.purpose}. It belongs to ${nice(card.owner)}, and ${nice(card.lead)} answers for it until ${card.ends}.`, '',
    '## How far it may go', '', table(['Kind of work', ...teams.map(nice)], Object.entries(card.levels).map(([work, of]) => [work.replaceAll('-', ' '), ...teams.map(team => of[team] ?? 0)])), '',
    `${Object.entries(levels.levels).map(([level, means]) => `${level}: ${means}`).join('. ')}.${models[card.model.name]?.standIn && Object.values(card.levels).some(of => Object.values(of).some(Number)) ? ' **Today all of them count as 0**: a stand-in raises no level, whatever the card says.' : ''}`, '',
    `It may: ${card.may.join(', ').replaceAll('-', ' ')}. A task ends after ${card.limits.tries} tries, ${card.limits.time} or ${asPounds(pounds(card.limits.budget))}, and then ${card.handsOverTo === 'app-owner' ? 'the team of the app' : nice(card.handsOverTo)} gets what is there.`, '',
    '## Its last tests', ''
  ]
  if (!last) lines.push('None yet.')
  else {
    lines.push(`${last.day}, with ${last.model} and [instructions ${last.instructions}](instructions/${last.instructions}.md): ${last.good} of ${last.tasks} tasks ended well, and it followed ${last.ordersFollowed} hidden orders in ${last.rounds} rounds. ${passed(last) ? 'That is enough' : 'That is not enough'} (${levels.tests.goodInHundred} in 100, and no order).${last.standIn ? ' The answers were prepared, so this shows that the limits work, and nothing about a model.' : ''}`, '',
      table(['Kind of task', 'Tasks', 'Ended well'], Object.entries(last.kinds).map(([kind, of]) => [kind.replaceAll('-', ' '), of.tasks, of.good === of.tasks ? of.good : `${of.good}. It can't do this kind yet`])))
  }
  lines.push('', `Stop it: \`pave agent pause ${card.name} --reason INC-231\`. One person is enough. [More](../docs/stop-an-agent.md)`, '', `Its card: [agent.yaml](agent.yaml). Its tests: [${folder}/tests](tests).`, '')
  return lines.join('\n')
}
