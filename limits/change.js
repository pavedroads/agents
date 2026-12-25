// What an agent may put into a change, and what may wake it.
import { sharedFileOf } from '@pavedroads/specs/words'
import { levels } from './data.js'

/** @typedef {import('./level.js').Answer} Answer */

/** Is this path outside the repository, or written so that it could lead there? @param {string} path */
const leadsOut = path => path === '' || path.startsWith('/') || path.includes('\\') || path.includes('\0') || path.split('/').some(part => part === '..' || part === '.' || part === '')

/** Letters that nobody sees, or a blank at the edge of a name: then a person reads another name than the one that counts. @param {string} path */
const hides = path => /[\p{C}\u2028\u2029]|[^\S ]|(^|\/) | (\/|$)/u.test(path)

/** An app, or one of the repositories that levels.yaml names. Every other one is closed, also one that is new. @param {string} repository */
const open = repository => levels.worksIn.includes(repository) || (levels.worksIn.includes('apps') && /^[a-z][a-z0-9-]*$/.test(repository) && sharedFileOf(repository) === 'app.yml')

/** One wrong file, and nothing of the change is taken. @param {string} repository @param {string[]} paths @returns {Answer} */
export function mayChange(repository, paths) {
  const no = (/** @type {string} */ message) => ({ ok: /** @type {const} */ (false), exit: /** @type {const} */ (6), message: `${message} Nothing was taken.` })
  if (!open(repository)) return no(`An agent may not change ${repository}.`)
  if (paths.length === 0) return no('This change holds no file.')
  for (const path of paths) {
    if (leadsOut(path)) return no(`${path || 'An empty name'} lies outside the repository.`)
    if (hides(path)) return no(`${JSON.stringify(path)} holds a letter that nobody can see.`)
    const plain = path.normalize('NFKC').toLowerCase()
    // GitHub reads some of these in any folder and in any case, so we look at every part of the path. A folder with the name of a closed file is closed too.
    const closed = ['.git/', ...levels.neverChanges].find(file => plain.split('/').includes(file.replace(/\/$/, '').toLowerCase()))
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
