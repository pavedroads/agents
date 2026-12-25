import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

test('The types that others import are made from this code', () => {
  const root = join(import.meta.dirname, '../..'), made = mkdtempSync(join(tmpdir(), 'agents-types-'))
  try {
    execFileSync(join(root, 'node_modules/.bin/tsc'), ['-p', 'limits', '--outDir', made], { cwd: root })
    const files = readdirSync(join(root, 'limits/types')).sort()
    assert.deepEqual(readdirSync(made).sort(), files, 'npm run types:write')
    for (const file of files) assert.equal(readFileSync(join(root, 'limits/types', file), 'utf8'), readFileSync(join(made, file), 'utf8'), `${file} is old. Type: npm run types:write`)
  } finally { rmSync(made, { recursive: true }) }
})
