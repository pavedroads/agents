// One flaw, from the finding until it is gone from production. Pave asks this which tasks to start, and when the finding closes.
import { asPounds } from './words.js'

/**
 * @typedef {{ name: string, mended: boolean }} Base  mended: the new image is made, tested and signed
 * @typedef {{ app: string, bases: string[], pullRequest: 'none' | 'dependabot' | 'agent' | 'merged', live: boolean }} App  live: production runs the mended image
 * @typedef {{ repository: string, about: string }} Start
 */

/**
 * A flaw is mended once, at its root. Only then does each app that stands on it get a task of its own.
 * @param {Base[]} bases the bases that have the flaw @param {App[]} apps @returns {Start[]}
 */
export function tasksFor(bases, apps) {
  const open = bases.filter(base => !base.mended)
  if (open.length) return open.map(base => ({ repository: 'images', about: base.name }))
  // Where Dependabot has opened a pull request there is no second one.
  return apps.flatMap(({ app, bases: on, pullRequest, live }) => {
    const base = bases.find(one => on.includes(one.name))
    return base && pullRequest === 'none' && !live ? [{ repository: app, about: base.name }] : []
  })
}

/**
 * Merged is not gone. A finding closes once no production runs the old image any more, and an approver put each one there.
 * @param {App[]} apps @param {{ millionths: number, minutes: number }[]} tasks what each one cost
 * @returns {{ closed: boolean, message: string }}
 */
export function flawEnds(apps, tasks) {
  const still = apps.filter(app => !app.live).map(app => app.app)
  if (still.length) return { closed: false, message: `${still.length} of ${apps.length} still run the old image in production: ${still.join(', ')}.` }
  const cost = asPounds(tasks.reduce((sum, task) => sum + task.millionths, 0)), minutes = tasks.reduce((sum, task) => sum + task.minutes, 0)
  return { closed: true, message: `The old image is gone from production everywhere. It cost ${cost} and ${minutes} minutes.` }
}
