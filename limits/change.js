// What an agent may put into a change, and what may wake it.
import { levels } from './data.js'

/** @typedef {import('./level.js').Answer} Answer */

/** Is this path outside the repository, or written so that it could lead there? @param {string} path */
const leadsOut = path => path === '' || path.startsWith('/') || path.includes('\\') || path.includes('\0') || path.split('/').some(part => part === '..' || part === '.' || part === '')

/** One wrong file, and nothing of the change is taken. @param {string} repository @param {string[]} paths @returns {Answer} */
export function mayChange(repository, paths) {
  const no = (/** @type {string} */ message) => ({ ok: /** @type {const} */ (false), exit: /** @type {const} */ (6), message: `${message} Nothing was taken.` })
  if (levels.neverChanges.repositories.includes(repository)) return no(`An agent may not change ${repository}.`)
  if (paths.length === 0) return no('This change holds no file.')
  for (const path of paths) {
    if (leadsOut(path)) return no(`${path || 'An empty name'} lies outside the repository.`)
    const plain = path.normalize('NFKC').toLowerCase()
    if (/(^|\/)\.git(\/|$)/.test(plain)) return no('An agent may not change .git/.')
    // GitHub reads some of these in any folder and in any case, so we look at every part of the path.
    const closed = levels.neverChanges.files.find(file => file.endsWith('/') ? `/${plain}/`.includes(`/${file.toLowerCase()}`) : plain.split('/').at(-1) === file.toLowerCase())
    if (closed) return no(`An agent may not change ${closed}.`)
  }
  return { ok: true, message: 'Every file is one that an agent may change.' }
}

/** The three events that start upkeep. @type {Record<string, string>} */
export const wakes = {
  'flaw-with-a-fix': 'Our scanner Porthos found a serious flaw, and a fix is there.',
  'monthly-round': 'The round once a month.',
  'red-dependabot': 'The checks fail on a pull request of Dependabot.'
}

/** Only Pave wakes an agent. Who wrote the issue or the comment makes no difference. @param {{ kind: string, from: string }} event @returns {Answer} */
export function mayWake(event) {
  if (event.from === 'pave' && Object.hasOwn(wakes, event.kind)) return { ok: true, message: wakes[event.kind] }
  return { ok: false, exit: 5, message: 'This starts no agent. A person of the team reads it.' }
}
