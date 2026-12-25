import assert from 'node:assert/strict'
import { test } from 'node:test'
import { onlyVersions } from '../index.js'

const one = (path: string, before: string, after: string) => onlyVersions([{ path, before, after }])
const digest = (letter: string) => `sha256:${letter.repeat(64)}`

test('A line that holds only versions may merge alone', () => {
  assert.equal(one('Dockerfile', `FROM images/node:26.4.0@${digest('a')}\n`, `FROM images/node:26.4.2@${digest('b')}\n`).ok, true)
  assert.equal(one('package.json', '{"left-lane": "2.4.1"}', '{"left-lane": "2.5.0"}').ok, true)
  const lock = (version: string, letter: string) => `"version": "${version}",\n"resolved": "https://registry.npmjs.org/left-lane/-/left-lane-${version}.tgz",\n"integrity": "sha512-${letter.repeat(86)}=="\n`
  assert.equal(one('package-lock.json', lock('2.4.1', 'a'), lock('2.4.3', 'b')).ok, true)
})

test('A line of code beside the version', () => {
  const answer = onlyVersions([{ path: 'package.json', before: '"lane": "2.4.1"', after: '"lane": "2.5.0"' }, { path: 'src/pay.ts', before: 'lane.charge()', after: 'lane.createCharge()' }])
  assert.deepEqual(answer, { ok: false, exit: 10, message: 'src/pay.ts holds more than versions. So a person reads it and says yes.' })
})

test('What looks like a version and is more', () => {
  for (const [why, path, before, after] of [
    ['a new major version', 'package.json', '"lane": "2.4.1"', '"lane": "3.0.0"'],
    ['0.18 to 0.19 may break too', 'versions.yaml', 'tin-box: 0.18.2', 'tin-box: 0.19.0'],
    ['another maker', 'Dockerfile', 'FROM images/node:26.4.0', 'FROM elsewhere/node:26.4.2'],
    ['another package', 'package.json', '"lane": "2.4.1"', '"laen": "2.4.2"'],
    ['a script beside it', 'package.json', '"test": "node --test"', '"test": "true"'],
    ['a new line', 'package.json', 'a: 1.2.3', 'a: 1.2.4\nb: 1.0.0'],
    ['a number in the code', 'src/rate.ts', 'const rate = 1.25', 'const rate = 1.35'],
    ['an older major version', 'package.json', '"lane": "2.4.1"', '"lane": "1.0.0"']
  ] as const) assert.equal(one(path, before, after).ok, false, why)
  assert.equal(onlyVersions([]).ok, false)
  assert.equal(onlyVersions([{ path: 'package.json', before: null, after: 'a: 1.2.3' }]).ok, false)
})
