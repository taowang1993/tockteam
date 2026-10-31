import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const repository = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const head = 'a0eadb25c8f814a646caa158941e1056e3f26db7'
const reportBase = '.beads/reports/2026-11-01-saved-menu-batch-contracts/system-resource-sampler'
const destination = join(repository, reportBase)
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const git = args => execFileSync('/usr/bin/git', args, { cwd: repository, encoding: 'utf8' }).trim()
const safe = path => typeof path === 'string' && path && !path.startsWith('/') && !path.includes('\\') && path.split('/').every(part => part && part !== '.' && part !== '..')
assert.equal(git(['rev-parse', 'HEAD']), head)
assert.equal(git(['status', '--porcelain=v1']), '')
assert.equal(existsSync(destination), false)

function read(relative) {
  assert.ok(safe(relative))
  const path = join(work, relative), stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === process.getuid() && stat.size <= 512 * 1024)
  const bytes = readFileSync(path)
  assert.equal(bytes.length, stat.size)
  return bytes
}
const inputs = []
function retain(originalPath, path, expectedSha256) {
  assert.ok(safe(path) && !inputs.some(row => row.path === path))
  const bytes = read(originalPath)
  if (expectedSha256) assert.equal(sha(bytes), expectedSha256)
  inputs.push({ originalPath, path, bytes })
  return bytes
}
const inventoryName = 'saved-menu-sampler-history-inventory.json'
const inventoryBytes = retain(inventoryName, 'history-inventory.json', 'bf36f0c18358f5a91f8f176ea91e4af4a4ffc72d44817405c7899b8ffd71e468')
const history = JSON.parse(inventoryBytes)
assert.equal(history.files.length, 33)
assert.equal(history.counts.roots, 8)
assert.equal(history.counts.sourceBytes, 102264)
assert.equal(history.files.reduce((sum, row) => sum + row.bytes, 0), 102264)
assert.equal(history.expectedHistoryMismatches.length, 0)
const expectedExecutions = [
  ['saved-menu-sampler-cycle-01-red.noindex', '5ce90f', 1],
  ['saved-menu-sampler-cycle-01-green.noindex', '740acf', 0],
  ['saved-menu-sampler-cycle-02-red.noindex', '7d7774', 1],
  ['saved-menu-sampler-cycle-02-green.noindex', 'd9ab59', 1],
  ['saved-menu-sampler-cycle-02-green-02.noindex', 'ad576f', 0],
  ['saved-menu-sampler-cycle-03-red.noindex', '5c5151', 1],
  ['saved-menu-sampler-cycle-03-green.noindex', '3e4684', 0],
  ['saved-menu-sampler-coverage-01.noindex', '2b043e', 0],
]
assert.deepEqual(history.executions.map(row => [row.root, row.actualChunkId, row.actualExitCode]), expectedExecutions)
for (const root of history.roots) {
  assert.deepEqual(root.manifestFlags, { actualHostResourcesRead: false, nativeAddonLoaded: false, largeFixtureCreated: false })
  const rows = history.files.filter(row => dirname(row.path) === root.root)
  assert.deepEqual(readdirSync(join(work, root.root)).sort(), rows.map(row => row.path.slice(root.root.length + 1)).sort())
  const manifest = JSON.parse(read(`${root.root}/frozen.json`))
  for (const row of manifest.files) {
    const bytes = read(`${root.root}/${row.name}`)
    assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256)
  }
}
for (const row of history.files) {
  const bytes = retain(row.path, `evidence/${row.path}`, row.sha256)
  assert.equal(bytes.length, row.bytes)
}
for (const [root, chunkId, exitCode] of expectedExecutions) {
  const receipt = JSON.parse(read(`${root}/exec-result.json`))
  assert.equal(receipt.chunk_id, chunkId); assert.equal(receipt.exit_code, exitCode); assert.equal(receipt.session_id, undefined)
}
const coverage = JSON.parse(read('saved-menu-sampler-coverage-01.noindex/exec-result.json'))
for (const line of ['# tests 14', '# pass 14', '# fail 0', '# cancelled 0', '# skipped 0']) assert.ok(coverage.output.split('\n').includes(line))

const preflightRoot = 'saved-menu-resource-preflight-01.noindex'
const manifestBytes = read(`${preflightRoot}/frozen.json`)
assert.equal(sha(manifestBytes), '72155aa4576e94a557bef1b06c4270b517614dc57055f8bca1c476691bdf7b22')
const preflightFrozen = JSON.parse(manifestBytes)
const preflightNames = [...preflightFrozen.files.map(row => row.name), 'frozen.json', 'node-runtime-pin-exec-result.json', 'source-verification-exec-result.json', 'exec-result.json'].sort()
assert.equal(preflightNames.length, 8)
assert.deepEqual(readdirSync(join(work, preflightRoot)).sort(), preflightNames)
for (const row of preflightFrozen.files) {
  const bytes = read(`${preflightRoot}/${row.name}`)
  assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256)
}
for (const name of preflightNames) retain(`${preflightRoot}/${name}`, `evidence/${preflightRoot}/${name}`)
const verification = JSON.parse(read(`${preflightRoot}/source-verification-exec-result.json`))
assert.equal(verification.chunk_id, '8cefc6'); assert.equal(verification.exit_code, 0); assert.equal(verification.session_id, undefined)
assert.equal(JSON.parse(verification.output).manifestSha256, sha(manifestBytes))
const runtimePin = JSON.parse(read(`${preflightRoot}/node-runtime-pin-exec-result.json`))
assert.equal(runtimePin.chunk_id, '9506ba'); assert.equal(runtimePin.exit_code, 0); assert.equal(runtimePin.session_id, undefined)
assert.equal(runtimePin.output, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a  .stage/node-runtime/bin/node\n')
const actual = JSON.parse(read(`${preflightRoot}/exec-result.json`))
assert.equal(actual.chunk_id, '61a9bf'); assert.equal(actual.exit_code, 0); assert.equal(actual.session_id, undefined)
const observation = JSON.parse(actual.output)
assert.equal(observation.readCount, 1); assert.equal(observation.sample.failures.length, 0)
assert.equal(observation.policy.passed, true); assert.equal(observation.refusalCode, null)
assert.deepEqual(observation.before, observation.after)
for (const [key, value] of Object.entries(observation.sample.values)) assert.equal(observation.policy[key], value)
for (const key of ['nativeAddonLoaded', 'largeFixtureCreated', 'driverLaunched', 'performanceMeasured', 'launchApproved']) assert.equal(observation[key], false)
assert.equal(observation.actualHostResourcesRead, true)

const notes = [
  ['saved-menu-system-sampler-review.md', '5a6bb4cd737d250e274736bee901b7dbfe8ffe5d87ca65ee60d43dced3d37d57'],
  ['saved-menu-system-sampler-review-addendum.md', '34b00fa57746fe0d8b54d4ff1d2dff80cc84d8a4f3a9286080e6470b6a0408e4'],
  ['saved-menu-resource-preflight-review.md', '9835f2911ff8f341d55e8aca5bb4afae0da59c64766bfecedb06f7a0818c47c7'],
]
for (const [name, hash] of notes) retain(name, `reviews/${name}`, hash)
retain('saved-menu-system-sampler-report.md', 'report.md', '7156e31bb168bb0fa7b24bde60c500b1cf6b9ef95f22f3bd17b28847764b31d4')
retain('archive-saved-menu-system-sampler.mjs', 'archive-tool.mjs')
assert.equal(inputs.length, 47)
assert.ok(inputs.reduce((sum, row) => sum + row.bytes.length, 0) < 512 * 1024)
const references = [
  { path: '.beads/plans/2026-11-01-bounded-saved-menu-snapshot-batches.md', sha256: 'feb816dd536c7d141a2f656961de8769363ca9f77a338e0afcde35f60ad21e65' },
  { path: '.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json', sha256: '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257' },
]
for (const row of references) assert.equal(sha(readFileSync(join(repository, row.path))), row.sha256)

// Every input is checked before creating the new archive. A partial archive is preserved on failure.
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
  histories: history.executions, finalControls: { actualChunkId: '2b043e', actualExitCode: 0, tests: 14, passed: 14, failed: 0, skipped: 0, cancelled: 0 },
  readOnlyPreflight: { actualChunkId: '61a9bf', actualExitCode: 0, actualHostResourcesRead: true, readCount: 1, directoryEndpointIdentitiesMatch: true, policyPassed: true, estimates: observation.sample.values },
  findings: { confirmedHistoricalPrivateTool: 1, resolved: 1, currentConfirmed: 0 },
  ledgerUnchanged: true, ledgerVerificationEntries: 277, ledgerSourcePins: 1057,
  actualDriverVerified: false, actualChildCustodyVerified: false, largeFixtureCreated: false, nativeAddonLoaded: false, performanceMeasured: false,
  launchApproved: false, requirementAuditComplete: false, fullGoalComplete: false }
const checksBytes = Buffer.from(`${JSON.stringify(checks, null, 2)}\n`)
writeFileSync(join(destination, 'checks.json'), checksBytes, { flag: 'wx', mode: 0o600 })
const sums = [...artifacts.map(row => ({ path: row.path, sha256: row.sha256 })), { path: 'checks.json', sha256: sha(checksBytes) }].sort((a,b) => a.path.localeCompare(b.path, 'en'))
const sumsBytes = Buffer.from(sums.map(row => `${row.sha256}  ${row.path}\n`).join(''))
writeFileSync(join(destination, 'SHA256SUMS'), sumsBytes, { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify({ destination, artifacts: artifacts.length, archiveFiles: artifacts.length + 2, artifactBytes: checks.totalArtifactBytes, checksSha256: sha(checksBytes), sumsSha256: sha(sumsBytes), historicalPrivateFindings: 1, currentFindings: 0, fullGoalComplete: false }, null, 2))
