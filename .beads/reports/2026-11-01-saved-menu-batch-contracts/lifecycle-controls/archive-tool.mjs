import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

const repository = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const head = '4e0d429c6a544a3f17f2eec2d44c063c06783066'
const reportBase = '.beads/reports/2026-11-01-saved-menu-batch-contracts/lifecycle-controls'
const destination = join(repository, reportBase), sha = bytes => createHash('sha256').update(bytes).digest('hex')
const git = args => execFileSync('/usr/bin/git', args, { cwd: repository, encoding: 'utf8' }).trim()
const safe = path => typeof path === 'string' && path && !path.startsWith('/') && !path.includes('\\') && path.split('/').every(part => part && part !== '.' && part !== '..')
assert.equal(git(['rev-parse', 'HEAD']), head)
assert.equal(git(['status', '--porcelain=v1']), '')
assert.equal(existsSync(destination), false)
const read = relative => {
  assert.ok(safe(relative))
  const path = join(work, relative), stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === process.getuid() && stat.size <= 512 * 1024)
  const bytes = readFileSync(path)
  assert.equal(bytes.length, stat.size)
  return bytes
}
const inputs = []
const retain = (originalPath, path, expected) => {
  assert.ok(safe(path) && !inputs.some(row => row.path === path))
  const bytes = read(originalPath)
  if (expected) assert.equal(sha(bytes), expected)
  inputs.push({ originalPath, path, bytes })
  return bytes
}
const inventoryBytes = retain('saved-menu-lifecycle-inventory.json', 'inventory.json', '65987a4231994bee3b00daa6c0aa9de1e8749522a01ba07eb9dc7900fa69add3')
const inventory = JSON.parse(inventoryBytes)
assert.equal(inventory.files.length, 25)
assert.equal(inventory.counts.sourceBytes, 94261)
assert.equal(inventory.files.reduce((sum, row) => sum + row.bytes, 0), 94261)
assert.equal(inventory.counts.historyMismatches, 0)
assert.deepEqual(inventory.expectedHistoryMismatches, [])
const expectedExecutions = [
  ['saved-menu-lifecycle-cycle-01-red.noindex', '93307f', 1, 1, 0, 1],
  ['saved-menu-lifecycle-cycle-01-green.noindex', 'af4ad8', 0, 1, 1, 0],
  ['saved-menu-lifecycle-coverage-01.noindex', '7493ce', 0, 10, 10, 0],
  ['saved-menu-lifecycle-interop-01.noindex', '43ae18', 0, 6, 6, 0],
]
assert.deepEqual(inventory.executions.map(row => [row.root, row.chunkId, row.exitCode]), expectedExecutions.map(row => row.slice(0,3)))
for (const root of inventory.roots) {
  const rows = inventory.files.filter(row => dirname(row.path) === root.root)
  assert.equal(rows.length, root.expectedFileCount)
  assert.deepEqual(readdirSync(join(work, root.root)).sort(), rows.map(row => basename(row.path)).sort())
  const frozen = JSON.parse(read(`${root.root}/frozen.json`))
  for (const row of frozen.files) {
    const bytes = read(`${root.root}/${row.name}`)
    assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256)
  }
}
for (const row of inventory.files) {
  const target = row.kind === 'review' ? `reviews/${basename(row.path)}` : `evidence/${row.path}`
  const bytes = retain(row.path, target, row.sha256)
  assert.equal(bytes.length, row.bytes)
}
for (const [root, chunkId, exitCode, tests, passed, failed] of expectedExecutions) {
  const receipt = JSON.parse(read(`${root}/exec-result.json`))
  assert.equal(receipt.chunk_id, chunkId); assert.equal(receipt.exit_code, exitCode); assert.equal(receipt.session_id, undefined)
  for (const line of [`# tests ${tests}`, `# pass ${passed}`, `# fail ${failed}`, '# skipped 0', '# cancelled 0']) assert.ok(receipt.output.split('\n').includes(line))
}
const composition = JSON.parse(read('saved-menu-lifecycle-interop-01.noindex/exec-result.json'))
const diagnostics = composition.output.split('\n').filter(line => line.startsWith('# {"event":"lifecycle-interop-harness-cleanup"')).map(line => JSON.parse(line.slice(2)))
assert.equal(diagnostics.length, 6)
const results = diagnostics.flatMap(row => { assert.equal(row.actualActorCustody, false); assert.equal(row.results.length, 2); return row.results })
assert.equal(results.length, 12); assert.ok(results.every(row => row.removed === true))
assert.equal(results.reduce((sum, row) => sum + row.knownFiles, 0), 28)
for (const [label, count] of [['data', 4], ['progress', 24]]) assert.equal(results.filter(row => row.label === label).reduce((sum, row) => sum + row.knownFiles, 0), count)
retain('saved-menu-lifecycle-final-review.md', 'reviews/saved-menu-lifecycle-final-review.md', 'e59f4314529bc33879f7180d276c69ffe16c540825d6be8d088a2de7ed2b8798')
retain('saved-menu-lifecycle-report.md', 'report.md', '19984f6992e37b8522b630d1a91ff06d82875e0b393fba1943820a14e797612e')
retain('archive-saved-menu-lifecycle.mjs', 'archive-tool.mjs')
assert.equal(inputs.length, 29)
assert.ok(inputs.reduce((sum, row) => sum + row.bytes.length, 0) < 512 * 1024)
const references = [
  { path: '.beads/plans/2026-11-01-bounded-saved-menu-snapshot-batches.md', sha256: 'feb816dd536c7d141a2f656961de8769363ca9f77a338e0afcde35f60ad21e65' },
  { path: '.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json', sha256: '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257' },
  { path: 'scripts/user-raycast-roster-saved-state.mjs', sha256: '0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0' },
]
for (const row of references) assert.equal(sha(readFileSync(join(repository, row.path))), row.sha256)

// All inputs are authenticated before mutation. A partial new archive is preserved on failure.
mkdirSync(destination, { mode: 0o700 })
const artifacts = []
for (const row of inputs) {
  const path = join(destination, row.path)
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  writeFileSync(path, row.bytes, { flag: 'wx', mode: 0o600 })
  assert.deepEqual(readFileSync(path), row.bytes)
  artifacts.push({ path: row.path, originalPath: row.originalPath, bytes: row.bytes.length, sha256: sha(row.bytes) })
}
const checks = { schemaVersion: 1, headAtArchive: head, sourceHead: 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f', reportBase,
  artifactCount: artifacts.length, totalArtifactBytes: artifacts.reduce((sum, row) => sum + row.bytes, 0), artifacts, sourcePins: [], references,
  histories: inventory.executions, controls: { standalone: { actualChunkId: '7493ce', actualExitCode: 0, passed: 10 },
    composition: { actualChunkId: '43ae18', actualExitCode: 0, passed: 6, rootsRemoved: 12, knownFiles: 28, fakeActorAcknowledgements: true }, separateCommands: true },
  findings: { confirmedHistoricalTestHarness: 1, fixedBeforeExecution: 1, currentConfirmed: 0 },
  ledgerUnchanged: true, ledgerVerificationEntries: 277, ledgerSourcePins: 1057,
  actualHostResourcesRead: false, actualChildCustodyVerified: false, actualDriverVerified: false, nativeAddonLoaded: false,
  largeFixtureCreated: false, performanceMeasured: false, launchApproved: false, requirementAuditComplete: false, fullGoalComplete: false }
const checksBytes = Buffer.from(`${JSON.stringify(checks, null, 2)}\n`)
writeFileSync(join(destination, 'checks.json'), checksBytes, { flag: 'wx', mode: 0o600 })
const sums = [...artifacts.map(row => ({ path: row.path, sha256: row.sha256 })), { path: 'checks.json', sha256: sha(checksBytes) }].sort((a,b) => a.path.localeCompare(b.path, 'en'))
const sumsBytes = Buffer.from(sums.map(row => `${row.sha256}  ${row.path}\n`).join(''))
writeFileSync(join(destination, 'SHA256SUMS'), sumsBytes, { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify({ destination, artifactCount: artifacts.length, archiveFiles: artifacts.length + 2, artifactBytes: checks.totalArtifactBytes,
  checksSha256: sha(checksBytes), sumsSha256: sha(sumsBytes), standalonePassed: 10, compositionPassed: 6, rootsRemoved: 12, actualActorCustody: false, fullGoalComplete: false }, null, 2))
