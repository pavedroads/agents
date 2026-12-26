// One flaw, from the finding until it is gone from production. Pave asks this which tasks to start, and when the finding closes.
import { asPounds } from './words.js'

/**
 * @typedef {{ name: string, mended: boolean }} Base  mended: the new image is made, tested and signed
 * @typedef {'none' | 'dependabot' | 'agent' | 'merged' | 'live'} Update  who has opened a pull request, or how far it is. live: production runs the mended image
 * @typedef {{ app: string, repository: string, bases: Record<string, Update> }} App  repository: where its code lies, as company-org says it. bases: each one with the flaw that this app stands on
 * @typedef {{ repository: string, about: string }} Start
 */

/**
 * A flaw is mended once, at its root. As soon as a base is mended, each app that stands on it gets a task for it, and waits for no other base.
 * @param {Base[]} bases the bases that have the flaw @param {App[]} apps @returns {Start[]}
 */
export function tasksFor(bases, apps) {
  const first = bases.filter(base => !base.mended).map(base => ({ repository: 'platform-images', about: base.name }))
  const mended = bases.filter(base => base.mended).map(base => base.name)
  // Where Dependabot has opened a pull request for it there is no second one.
  return [...first, ...apps.flatMap(({ repository, bases: on }) => mended.filter(name => on[name] === 'none').map(about => ({ repository, about })))]
}

/**
 * Merged is not gone. A finding closes once no production runs the old image any more, and an approver put each one there.
 * @param {App[]} apps @param {{ millionths: number, minutes: number }[]} tasks what each one cost
 * @returns {{ closed: boolean, message: string }}
 */
export function flawEnds(apps, tasks) {
  const still = apps.filter(app => Object.values(app.bases).some(update => update !== 'live')).map(app => app.app)
  if (still.length) return { closed: false, message: `${still.length} of ${apps.length} still run the old image in production: ${still.join(', ')}.` }
  const cost = asPounds(tasks.reduce((sum, task) => sum + task.millionths, 0)), minutes = tasks.reduce((sum, task) => sum + task.minutes, 0)
  return { closed: true, message: `The old image is gone from production everywhere. It cost ${cost} and ${minutes} minutes.` }
}
