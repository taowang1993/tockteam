import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, fsyncSync, lstatSync, mkdirSync, openSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { checkedFile, directoryPin } from './saved-menu-snapshot-custody-prepare.mjs'

const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const head = 'b0f45788aaf602df41448fc820faecda0c4a23ed'
const base = '.beads/reports/2026-11-01-saved-menu-batch-contracts/mutation-witness-rotations', root = join(repo, base)
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const selfSha = process.env.TOCKTEAM_ROTATION_STAGE_ARCHIVER_SHA256
assert.match(selfSha ?? '', /^[a-f0-9]{64}$/u)
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.arch, 'arm64'); assert.equal(process.platform, 'darwin'); assert.deepEqual(process.execArgv, [])
const small = (name, sha256) => {
  const file = checkedFile(join(work, name), 65536)
  assert.equal(file.sha256, sha256)
  return { name, ...file }
}
const inventory = small('saved-menu-fixture-mutation-witness-rotations-inventory-01.json', '4c3205c9013c34d4238f3a5e4b88c116441adf2ee0b698d30d0686ad561a3ac5')
assert.equal(inventory.bytes, 48013)
const m = JSON.parse(inventory.content), names = [
  'saved-menu-comparison-mutation-witness-rotations-cycle-01-red.noindex',
  'saved-menu-comparison-mutation-witness-rotations-cycle-01-green.noindex',
  'saved-menu-comparison-mutation-witness-rotations-regression-01.noindex'
]
assert.deepEqual(m.roots.map(row => basename(row.path)), names)
assert.deepEqual(m.roots.map(row => row.entryCount), [8, 8, 13])
assert.deepEqual(m.extras.map(row => row.relative), ["saved-menu-fixture-mutation-witness-rotations-draft-01.test.mjs","saved-menu-fixture-mutation-witness-rotations-implementation-draft-01.mjs","saved-menu-fixture-mutation-witness-removal-boundary-draft-01.test.mjs","saved-menu-fixture-mutation-witness-source-boundaries-before-rotations.test.mjs"])
assert.deepEqual(m.totals, {"rootCount":3,"rootFileCount":29,"extraFileCount":4,"fileCount":33,"sourceBytes":320474,"historicalTests":11,"historicalPass":10,"historicalFail":1,"latestTests":9,"latestPass":9,"latestFail":0,"skips":0,"cancels":0,"todo":0,"plannedFixturePaths":11,"fixturePathsAbsent":11,"fixtureRootsRemoved":11,"fixtureBytesRemoved":163,"rotationRunsWithNonzeroCreatedThenRemovedFiles":2,"expectedDirectoryReuseCovered":false,"promiseFilesystemCoverage":false,"fileHandleCoverage":false,"publicSetupComplete":false,"fullBuilderImported":false,"fullBuilderInvoked":false,"nativeAddonLoaded":false,"performanceMeasured":false,"fullMutationWitnessComplete":false,"fullGoalComplete":false})
const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const rootCheck = row => {
  assert.ok(names.includes(basename(row.path))); assert.equal(row.path, join(work, basename(row.path)))
  directoryPin(row.path, true)
  assert.deepEqual(identity(lstatSync(row.path, { bigint: true })), row.identity)
  assert.deepEqual(readdirSync(row.path).sort(), row.entryNames)
  assert.equal(row.entries.length, row.entryCount)
}
for (const row of m.roots) rootCheck(row)
const inputs = m.files
assert.equal(inputs.length, 33); assert.equal(new Set(inputs.map(row => row.relative)).size, 33)
assert.equal(inputs.reduce((n, row) => n + row.bytes, 0), 320474)
const expectedInputs = m.roots.flatMap(row => row.entries).concat(m.extras)
for (const row of inputs) assert.deepEqual(expectedInputs.find(x => x.relative === row.relative), row)
const sources = inputs.map(row => {
  assert.ok(typeof row.relative === 'string' && !row.relative.includes('\\') && row.relative.split('/').every(part => part && part !== '.' && part !== '..'))
  assert.equal(row.path, join(work, row.relative))
  const file = checkedFile(row.path, 65536)
  assert.equal(file.bytes, row.bytes); assert.equal(file.sha256, row.sha256); assert.deepEqual(file.identity, row.identity)
  return { ...file, path: 'artifacts/' + row.relative, source: row.relative }
})
const supplements = [
  ['inventory.json', inventory],
  ['report.md', small('saved-menu-fixture-mutation-witness-rotations-report.md', '360a379f1f9b69a25601039f0da17a121975094be12ac48dde3cd75d288dc904')],
  ['reviews/mutation-witness-rotations-review.md', small('saved-menu-fixture-mutation-witness-rotations-review.md', '629bf5f1d9b4ced5765b54df61e51125ab181714697094621b5bacdf2df3e159')],
  ['reviews/source-write-map.md', small('saved-menu-fixture-mutation-argument-inventory.md', '6a322337bc96fa4712ead20a632520e7c9bb8220fe4bac2b6d7eff54e3265d42')],
  ['origin-verification.json', small('saved-menu-fixture-mutation-witness-rotations-origin-verification.json', '1a2bae16365dff5880a9c8c53970408e0a5115da0cccd3eb68d1a2945712bc54')],
  ['tools/archive-mutation-witness-rotations.mjs', small('archive-saved-menu-fixture-mutation-witness-rotations.mjs', selfSha)],
  ['tools/evidence-io-helper.mjs', small('saved-menu-snapshot-custody-prepare.mjs', 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b')],
].map(([path, file]) => ({ ...file, path, source: file.name }))
const origin = JSON.parse(supplements.find(row => row.path === 'origin-verification.json').content)
assert.equal(origin.inventorySha256, inventory.sha256)
const actualOrigin = origin.finalReadOnlyVerifierAttempt
assert.equal(actualOrigin.chunk_id, 'e9bc1c'); assert.equal(actualOrigin.exit_code, 0); assert.equal(Object.hasOwn(actualOrigin, 'session_id'), false)
const verifiedOrigin = JSON.parse(actualOrigin.output)
const pins = inputs.map(({ relative, bytes, sha256 }) => ({ relative, bytes, sha256 })).sort((a, b) => a.relative < b.relative ? -1 : a.relative > b.relative ? 1 : 0)
const pinsSha256 = hash(Buffer.from(JSON.stringify(pins)))
assert.equal(pinsSha256, '2bc6ffab599cdf3e1ad75eb8b74731b62ecd1d4435ffa3fa078da61989b33d3d')
assert.equal(verifiedOrigin.sourcePinsSha256, pinsSha256)
assert.equal(verifiedOrigin.originalApiReturnsJoined, 9); assert.equal(verifiedOrigin.files, 33); assert.equal(verifiedOrigin.finalTests, 9)
assert.equal(verifiedOrigin.fixtureRootsAbsent.length, 11)
for (const path of verifiedOrigin.fixtureRootsAbsent) assert.throws(() => lstatSync(path), { code: 'ENOENT' })
const artifacts = [...sources, ...supplements]
assert.equal(artifacts.length, 40); assert.equal(new Set(artifacts.map(row => row.path)).size, 40)
const artifactBytes = artifacts.reduce((n, row) => n + row.bytes, 0)
assert.ok(artifactBytes < 2 * 1024 ** 2)
const git = args => execFileSync('/usr/bin/git', args, { cwd: repo, encoding: 'utf8', timeout: 5000, maxBuffer: 1048576,
  env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C' } })
assert.equal(git(['rev-parse', 'HEAD']).trim(), head); assert.equal(git(['status', '--porcelain=v1', '-z', '--untracked-files=all']), '')
const runtime = checkedFile(join(repo, '.stage/node-runtime/bin/node'), 121911744, false)
assert.equal(runtime.bytes, 121911744); assert.equal(runtime.sha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
const ledgerPath = join(repo, '.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json')
assert.equal(checkedFile(ledgerPath, 1048576, false).sha256, '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257')
assert.throws(() => lstatSync(root), { code: 'ENOENT' })
const directories = new Map([[dirname(root), { pin: directoryPin(dirname(root)), privateMode: false }]])
function directory(path) {
  const known = directories.get(path)
  if (known) { assert.deepEqual(directoryPin(path, known.privateMode), known.pin); return }
  assert.ok(path === root || path.startsWith(root + '/'))
  directory(dirname(path)); assert.throws(() => lstatSync(path), { code: 'ENOENT' })
  mkdirSync(path, { mode: 0o700 }); directories.set(path, { pin: directoryPin(path, true), privateMode: true })
}
function save(relative, content) {
  assert.ok(relative.split('/').every(part => part && part !== '.' && part !== '..') && !relative.includes('\\'))
  assert.ok(content.length <= 524288)
  const path = join(root, relative); directory(dirname(path))
  assert.throws(() => lstatSync(path), { code: 'ENOENT' })
  const fd = openSync(path, 'wx', 0o600), errors = []
  try { writeFileSync(fd, content); fsyncSync(fd) } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Archive write and close failed', { cause: errors[0] })
  const file = checkedFile(path, 524288, false)
  assert.equal(file.bytes, content.length); assert.equal(file.sha256, hash(content))
  return { path: relative, bytes: file.bytes, sha256: file.sha256 }
}
directory(root)
const copied = artifacts.map(row => ({ ...save(row.path, row.content), source: row.source }))
for (const row of sources) {
  const current = checkedFile(join(work, row.source), 65536)
  assert.equal(current.sha256, row.sha256); assert.deepEqual(current.identity, row.identity)
}
for (const row of supplements) {
  const current = small(row.source, row.sha256); assert.deepEqual(current.identity, row.identity)
}
for (const row of m.roots) rootCheck(row)
const checks = { schemaVersion: 1, scope: 'Finite synchronous creator-owned rotation and removal observer', sourceHead: head,
  productSourceCommit: 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f', compatibilityLedgerSha256: '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257',
  inventory: { sha256: inventory.sha256, bytes: inventory.bytes, sourceTotals: m.totals, pinsSha256 }, artifacts: copied,
  finalFocusedRun: { chunk: 'e1f3d7', exitCode: 0, tests: 9, pass: 9, fail: 0, cancelled: 0, skipped: 0, todo: 0 },
  rotationStageCoverage: { nativeUndefinedReturns: 11, createdFiles: 3, createdDirectories: 2, removedFiles: 3, removedDirectories: 2, finalReceiptBytes: 0, unobservedNestedChildRefused: true, restoredSyncBindings: 11, restoredPromiseBindings: 5 },
  origin: { originalApiReturnsJoined: 9, sourceFiles: 33, sourceBytes: 320474, fixtureRootsAbsent: 11, verifierChunk: 'e9bc1c' },
  historicalFindings: { privateTestDraftConfirmed: 3, fixed: 3, current: 0, product: 0 },
  requiresExternalExecutionOriginAuthentication: true, requiresSeparateCustodyValidation: true,
  sourceStageWitnessImplemented: true, descriptorStageWitnessImplemented: true, rotationStageWitnessImplemented: true, directoryReuseImplemented: false, completeMutationWitnessImplemented: false, publicSetupExercised: false,
  fullBuilderImported: false, fullBuilderInvoked: false, actualNativeAddonLoaded: false, actualHostClockRead: false,
  actualHostResourcesRead: false, largeFixtureCreated: false, performanceMeasured: false, materialGainEvaluated: false,
  largeLaunchApproved: false, requirementAuditComplete: false, fullGoalComplete: false }
const checksRow = save('checks.json', Buffer.from(JSON.stringify(checks, null, 2) + '\n'))
const sums = [...copied, checksRow].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0).map(row => row.sha256 + '  ' + row.path + '\n').join('')
const sumsRow = save('SHA256SUMS', Buffer.from(sums))
const expected = [...copied.map(row => row.path), 'checks.json', 'SHA256SUMS'].sort(), leaves = []
function walk(path, prefix = '', depth = 0) {
  assert.ok(depth <= 8 && leaves.length <= 42); directory(path)
  for (const name of readdirSync(path)) {
    const full = join(path, name), relative = prefix ? prefix + '/' + name : name, stat = lstatSync(full)
    assert.equal(stat.isSymbolicLink(), false)
    if (stat.isDirectory()) walk(full, relative, depth + 1)
    else { assert.equal(stat.isFile(), true); leaves.push(relative) }
  }
}
walk(root); assert.deepEqual(leaves.sort(), expected)
for (const row of [...copied, checksRow, sumsRow]) assert.equal(checkedFile(join(root, row.path), 524288, false).sha256, row.sha256)
for (const [path] of directories) directory(path)
console.log(JSON.stringify({ destination: root, artifacts: 40, files: 42, artifactBytes,
  checksSha256: checksRow.sha256, sumsSha256: sumsRow.sha256, fullGoalComplete: false }))
