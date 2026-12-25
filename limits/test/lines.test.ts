import assert from 'node:assert/strict'
import { test } from 'node:test'
import { onlyVersions } from '../index.js'

const one = (path: string, before: string, after: string) => onlyVersions([{ path, before, after }])
const digest = (letter: string) => `sha256:${letter.repeat(64)}`
const lock = (version: string, letter: string, fetched = version) => `"version": "${version}",\n"resolved": "https://registry.npmjs.org/left-lane/-/left-lane-${fetched}.tgz",\n"integrity": "sha512-${letter.repeat(86)}=="\n`

test('A line that holds only versions may merge alone', () => {
  assert.equal(one('Dockerfile', `FROM images/node:26.4.0@${digest('a')}\n`, `FROM images/node:26.4.2@${digest('b')}\n`).ok, true)
  assert.equal(one('package.json', '{"left-lane": "2.4.1"}', '{"left-lane": "2.5.0"}').ok, true)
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
    ['an older major version', 'package.json', '"lane": "2.4.1"', '"lane": "1.0.0"'],
    ['the address of the bank', 'Dockerfile', 'ENV BANK=http://192.0.2.1:8080', 'ENV BANK=http://198.51.100.6:8080'],
    ['an address without its beginning', 'versions.yaml', 'bank: 192.0.2.1', 'bank: 192.0.3.1'],
    ['a name with numbers in an address', 'package.json', '"x": "https://a-1.2.3.example/x"', '"x": "https://a-1.2.4.example/x"'],
    ['the place where packages come from', 'requirements.txt', '--index-url http://192.0.2.1/simple', '--index-url http://203.0.113.9/simple'],
    ['a setting beside the image', 'Dockerfile', 'ENV RATE=1.20', 'ENV RATE=1.25'],
    ['an older version, which can bring a flaw back', 'versions.yaml', 'hand-plane: 4.9.2', 'hand-plane: 4.0.1'],
    ['two versions change places', 'versions.yaml', 'a: 4.0.2\nb: 4.9.0', 'a: 4.9.0\nb: 4.0.2'],
    ['a version that is not finished', 'versions.yaml', 'hand-plane: 4.0.2', 'hand-plane: 4.0.3-rc.1'],
    ['another kind of image', 'Dockerfile', 'FROM a/postgres:18.7-alpine', 'FROM a/postgres:18.8-full'],
    ['a digest without a version', 'Dockerfile', `FROM a/node@${digest('a')}`, `FROM a/node@${digest('b')}`],
    ['another image behind the same version', 'Dockerfile', `FROM a/node:26.5.0@${digest('a')}`, `FROM a/node:26.5.0@${digest('b')}`],
    ['a commit without a version', 'package.json', `"x": "github:a/b#${'a'.repeat(40)}"`, `"x": "github:a/b#${'b'.repeat(40)}"`],
    ['only the digest in the lock', 'package-lock.json', lock('2.4.1', 'a'), lock('2.4.1', 'b')],
    ['the lock says one version and fetches another', 'package-lock.json', lock('2.4.1', 'a'), lock('2.4.2', 'b', '2.4.3')],
    ['the lock fetches from somewhere else', 'package-lock.json', lock('2.4.1', 'a'), lock('2.4.3', 'b').replace('registry.npmjs.org', 'registry.example')]
  ] as const) assert.equal(one(path, before, after).ok, false, why)
  assert.equal(onlyVersions([]).ok, false)
  assert.equal(onlyVersions([{ path: 'package.json', before: null, after: 'a: 1.2.3' }]).ok, false)
})
