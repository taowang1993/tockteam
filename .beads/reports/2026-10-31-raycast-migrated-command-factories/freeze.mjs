import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const phase = process.argv[2]; assert.ok(['before', 'after'].includes(phase))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const baselinePath = '.beads/reports/2026-10-31-raycast-ownership-mac-build/build.json'
const baselineBytes = readFileSync(join(repo, baselinePath))
assert.equal(sha(baselineBytes), '95393001116ce719d6866db2619480a4ef38371ae1051a142b015319d9c79d60')
const baseline = JSON.parse(baselineBytes); assert.equal(baseline.inputs.length, 3109)
const tablePath = 'tests/user-raycast-markdown-tables-child.test.ts'
const tablePin = 'eb2f09cf1e98e3437c1bf6e0050c479d844fa5db67c5ff8905c7965913b9905a'
const previous = phase === 'after' ? JSON.parse(readFileSync(join(work, 'migrated-command-factories-before.json'))) : undefined
const inputs = baseline.inputs.map(row => ({ ...row, role: 'cpu-input', ...(row.path === tablePath ? { sha256: tablePin, bytes: 0 } : {}) }))
for (const path of [
  'migrated-command-factories-root-preflight.md',
  'migrated-command-factories-preflight-review.md',
  'freeze-migrated-command-factories.mjs',
]) inputs.push({ path: `external:${join(work, path)}`, role: 'verification-tool' })
for (const [path, sha256] of [
  ['.stage/node-runtime/bin/node', '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'],
  ['dist/main.js', 'b46875e5c55c857d5f7e4f16eda0fa8acdb1f5a2099c957fadcc292eb37a7061'],
  ['dist/main.js.map', 'abe58fc65f3506543933e73c67891bf4891f6c33c3819964c1c62db6af257165'],
  ['dist/plugins/trusted-raycast/runtime.js', '64c411ba34bfa0cc0bca638c4b2056a300c6c490c07e1e86d19466ba21ccab1c'],
  ['dist/plugins/trusted-raycast/runtime.js.map', '1bb27ee3aecb629f834f36e331a3138a8df7f250a0b4e35a124155d747b7991b'],
]) {
  const prior = inputs.find(row => row.path === path)
  if (prior) assert.equal(prior.sha256, sha256, path)
  else inputs.push({ path, sha256, role: 'node-or-selected-output' })
}
assert.equal(inputs.length, 3116)
assert.equal(inputs.filter(row => row.path === tablePath).length, 1)
assert.equal(new Set(inputs.map(row => row.path)).size, inputs.length)
const external = new Set([
  ...baseline.inputs.filter(row => row.path.startsWith('external:')).map(row => row.path),
  ...inputs.filter(row => row.role === 'verification-tool').map(row => row.path),
])
function read(row) {
  let path
  if (row.path.startsWith('external:')) { assert.ok(external.has(row.path)); path = row.path.slice(9) }
  else { assert.ok(row.path && !row.path.startsWith('/') && row.path.split('/').every(part => part && part !== '.' && part !== '..')); path = join(repo, row.path) }
  const canonical = realpathSync(path)
  const dependencyPrefix = 'node_modules/typescript/'
  const expectedCanonical = row.role === 'cpu-input' && row.path.startsWith(dependencyPrefix)
    ? join(repo, 'node_modules/.pnpm/typescript@6.0.3/node_modules/typescript', row.path.slice(dependencyPrefix.length))
    : path
  assert.equal(canonical, expectedCanonical, `Only the five checksum-pinned TypeScript dependency aliases may resolve differently: ${row.path}`)
  const before = lstatSync(path); assert.ok(before.isFile() && !before.isSymbolicLink() && before.size <= 128 * 1024 * 1024)
  const fd = openSync(canonical, constants.O_RDONLY | constants.O_NOFOLLOW)
  let bytes
  try {
    const opened = fstatSync(fd); assert.equal(opened.dev, before.dev); assert.equal(opened.ino, before.ino)
    bytes = readFileSync(fd)
    const after = fstatSync(fd); assert.equal(after.size, opened.size); assert.equal(after.mtimeMs, opened.mtimeMs); assert.equal(after.ctimeMs, opened.ctimeMs)
  } finally { closeSync(fd) }
  if (row.sha256) assert.equal(sha(bytes), row.sha256, row.path)
  if (row.bytes) assert.equal(bytes.length, row.bytes, row.path)
  if (row.mode) assert.equal(before.mode, row.mode, row.path)
  return { path: row.path, canonicalPath: canonical, role: row.role, bytes: bytes.length, sha256: sha(bytes), dev: before.dev, ino: before.ino, uid: before.uid, mode: before.mode, mtimeMs: before.mtimeMs, ctimeMs: before.ctimeMs }
}
const rows = inputs.map(read)
if (previous) assert.deepEqual(rows, previous.inputs, 'No source/tool/Node/selected-output drift is allowed during execution')
const output = { phase, head: '540df0e845bce870a440154a21b3689e6083ef47', baselinePath, baselineSha256: sha(baselineBytes), inputs: rows, cpuInputs: 3109, totalInputs: rows.length, inputDrift: false, fullStageReinspected: false }
const outputPath = join(work, `migrated-command-factories-${phase}.json`)
writeFileSync(outputPath, JSON.stringify(output, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify({ phase, outputPath, sha256: sha(readFileSync(outputPath)), inputs: rows.length, baselineInputs: 3109, onlyReviewedBaselineChange: tablePath, noDrift: true }))
