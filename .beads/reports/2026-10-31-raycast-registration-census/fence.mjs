import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, lstatSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const repo = '/Users/taowang/projects/tockteam'
const root = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const files = ['scripts/trusted-raycast-process.mjs', 'scripts/user-raycast-owned-temporary.mjs',
  'scripts/user-raycast-applications-build.mjs', 'scripts/user-raycast-clipboard-build.mjs',
  'src/user-raycast-process.ts', 'src/user-raycast-build-tools.ts', 'src/user-raycast-git-source.ts',
  'src/user-raycast-application-helper.ts', 'tests/user-raycast-process-ownership.test.ts',
  'tests/fixtures/user-raycast-process-ownership.mjs', 'tests/fixtures/user-raycast-process-integration.mjs',
  '.stage/node-runtime/bin/node', 'node_modules/.pnpm/typescript@6.0.3/node_modules/typescript/lib/tsc.js']
const rows = files.map(path => {
  const full = join(repo, path), stat = lstatSync(full, { bigint: true }), bytes = readFileSync(full)
  assert.ok(stat.isFile() && !stat.isSymbolicLink(), path)
  assert.equal(realpathSync(full), full, path)
  return { path, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length,
    dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mode: String(stat.mode),
    mtimeNs: String(stat.mtimeNs), ctimeNs: String(stat.ctimeNs) }
})
const phase = process.argv[2]
assert.ok(phase === 'before' || phase === 'after')
if (phase === 'after') assert.deepEqual(rows, JSON.parse(readFileSync(join(root, 'process-registration-census-before.json'), 'utf8')))
writeFileSync(join(root, `process-registration-census-${phase}.json`), JSON.stringify(rows, null, 2) + '\n', { flag: 'wx' })
console.log(JSON.stringify({ phase, files: rows.length, stable: true }))
