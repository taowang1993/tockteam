import assert from 'node:assert/strict'
import { chmodSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
// @ts-expect-error First-party reference driver is JavaScript-only.
import { runSVGTextOracle, validateOracleOutput } from '../scripts/user-raycast-svg-text-oracle.mjs'

test('SVG oracle output requires a new private directory and preserves existing evidence', { skip: process.platform === 'win32' }, () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-svg-oracle-output-'))), link = root + '-link'
  try {
    chmodSync(root, 0o700)
    assert.equal(validateOracleOutput(root), root)
    symlinkSync(root, link)
    assert.throws(() => validateOracleOutput(link), 'symlink aliases cannot own oracle evidence')
    chmodSync(root, 0o755)
    assert.throws(() => validateOracleOutput(root), 'public directories cannot own a browser profile or evidence')
    chmodSync(root, 0o700)
    const original = '{"existing":true}\n'
    writeFileSync(join(root, 'oracle.json'), original)
    assert.throws(() => validateOracleOutput(root), 'existing evidence cannot be overwritten')
    assert.equal(readFileSync(join(root, 'oracle.json'), 'utf8'), original)
  } finally {
    rmSync(link, { force: true })
    rmSync(root, { recursive: true })
  }
})

test('SVG oracle rejects an unknown corpus before runtime or filesystem setup', async () => {
  await assert.rejects(runSVGTextOracle(undefined, undefined, 'invalid'), /Oracle corpus must be default or bidi/)
})
