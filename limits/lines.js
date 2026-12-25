// Did a change move versions and nothing else? Only then may it merge without a yes, and only at level 3.
import { levels } from './data.js'

/** @typedef {import('./level.js').Answer} Answer */

/** A digest, a commit, or a version. */
const version = /sha256:[0-9a-f]{64}|sha512-[A-Za-z0-9+/]{86}==|\b[0-9a-f]{40}\b|(?<![\w.])v?\d+(?:\.\d+)+(?:-[0-9A-Za-z][0-9A-Za-z.]*)?(?!\w)/g
/** The number that says "something old breaks". @param {string} text */
const first = text => { const parts = /^v?(\d+)\.(\d+)/.exec(text); return parts ? (parts[1] === '0' ? `0.${parts[2]}` : parts[1]) : '' }

/**
 * @param {{ path: string, before: string | null, after: string | null }[]} files every file that is not the same any more
 * @returns {Answer} ok when it may merge alone at level 3
 */
export function onlyVersions(files) {
  const no = (/** @type {string} */ message) => ({ ok: /** @type {const} */ (false), exit: /** @type {const} */ (10), message: `${message} So a person reads it and says yes.` })
  if (files.length === 0) return no('Nothing has changed.')
  for (const { path, before, after } of files) {
    if (before === null || after === null) return no(`${path} is ${before === null ? 'new' : 'gone'}.`)
    if (!levels.mergesAlone.files.includes(path.split('/').at(-1) ?? '')) return no(`${path} holds more than versions.`)
    const old = before.split('\n'), now = after.split('\n')
    if (old.length !== now.length) return no(`${path} has lines that came or went.`)
    for (const [i, line] of now.entries()) {
      const was = old[i] ?? ''
      if (line === was) continue
      if (line.replace(version, '#') !== was.replace(version, '#')) return no(`Line ${i + 1} of ${path} changes more than a version.`)
      const steps = (was.match(version) ?? []).map((text, at) => [first(text), first((line.match(version) ?? [])[at] ?? '')])
      if (steps.some(([from, to]) => from !== to)) return no(`Line ${i + 1} of ${path} moves to a new major version.`)
    }
  }
  return { ok: true, message: 'Only versions changed.' }
}
