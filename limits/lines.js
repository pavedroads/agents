// Did a change move versions and nothing else? Only then may it merge without a yes, and only at level 3.
// Whatever is not plain to see here is no version, and then a person reads it.
import { levels } from './data.js'

/** @typedef {import('./level.js').Answer} Answer */

/** The host in an address, then a digest or a commit, then a version of two or three numbers. Four in a row are an address too. */
const parts = /(\/\/[^/\s"'<>]*)|(sha256:[0-9a-f]{64}|sha512-[A-Za-z0-9+/]{86}==|\b[0-9a-f]{40}\b)|((?<![\w.])v?\d+(?:\.\d+){1,2}(?:-[0-9A-Za-z][0-9A-Za-z.]*)?(?!\w|\.\d))/g

/** What a line says beside its versions, and what these are. @param {string} line */
function read(line) {
  /** @type {string[]} */ const digests = [], /** @type {string[]} */ versions = []
  const rest = line.replace(parts, (all, host, digest) => host !== undefined ? host : digest !== undefined ? (digests.push(all), '\0digest') : (versions.push(all), '\0version'))
  return { rest, digests, versions }
}

/** Up, the same, or something that a person has to see. @param {string} was @param {string} now @returns {'up' | 'same' | 'new major' | 'down' | 'other'} */
function step(was, now) {
  if (was === now) return 'same'
  const [old, next] = [was, now].map(text => { const [, numbers = '', word = ''] = /^v?([\d.]+)(.*)$/.exec(text) ?? []; return { numbers: numbers.split('.').map(Number), word } })
  if (!old || !next || old.word !== next.word || old.numbers.length !== next.numbers.length) return 'other'
  const at = old.numbers.findIndex((number, i) => number !== next.numbers[i])
  if (at === -1) return 'other'
  if (Number(next.numbers[at]) < Number(old.numbers[at])) return 'down'
  return at === 0 || (at === 1 && old.numbers[0] === 0) ? 'new major' : 'up'
}

/** Files where only some lines name a version, and any other number is a setting. @type {Record<string, RegExp>} */
const only = { Dockerfile: /^(FROM|COPY --from=\S+) /, 'requirements.txt': /^[A-Za-z0-9]/ }

/**
 * @param {{ path: string, before: string | null, after: string | null }[]} files every file that is not the same any more
 * @returns {Answer} ok when it may merge alone at level 3
 */
export function onlyVersions(files) {
  const no = (/** @type {string} */ message) => ({ ok: /** @type {const} */ (false), exit: /** @type {const} */ (10), message: `${message} So a person reads it and says yes.` })
  if (files.length === 0) return no('Nothing has changed.')
  for (const { path, before, after } of files) {
    const name = path.split('/').at(-1) ?? ''
    if (before === null || after === null) return no(`${path} is ${before === null ? 'new' : 'gone'}.`)
    if (!levels.mergesAlone.files.includes(name)) return no(`${path} holds more than versions.`)
    const old = before.split('\n'), now = after.split('\n')
    if (old.length !== now.length) return no(`${path} has lines that came or went.`)
    for (const [i, line] of now.entries()) {
      if (line === old[i]) continue
      const where = `Line ${i + 1} of ${path}`, was = read(old[i] ?? ''), is = read(line)
      if (is.rest !== was.rest || (Object.hasOwn(only, name) && !only[name]?.test(line))) return no(`${where} changes more than a version.`)
      const steps = is.versions.map((version, at) => step(was.versions[at] ?? '', version))
      if (steps.includes('new major')) return no(`${where} moves to a new major version.`)
      if (steps.includes('down')) return no(`${where} goes back to an older version.`)
      if (steps.includes('other')) return no(`${where} moves to another kind of version.`)
      if (is.digests.every((digest, at) => digest === was.digests[at])) {
        // npm fetches what stands behind "resolved", so it has to be the version in the line above.
        const above = read(now[i - 1] ?? '')
        if (name === 'package-lock.json' && /"resolved":/.test(line) && (!/"version":/.test(above.rest) || is.versions.at(-1) !== above.versions[0])) return no(`${where} names another version than the line above.`)
        continue
      }
      // A digest says nothing to a reader. Its version has to move with it: on the same line, or in npm's lock on the line above.
      if (!steps.includes('up') && !(name === 'package-lock.json' && /"integrity":/.test(line) && /"resolved":/.test(now[i - 1] ?? '') && now[i - 1] !== old[i - 1])) return no(`${where} changes a digest and no version.`)
    }
  }
  return { ok: true, message: 'Only versions changed.' }
}
