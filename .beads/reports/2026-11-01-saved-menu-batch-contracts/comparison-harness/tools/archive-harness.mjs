import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, fsyncSync, lstatSync, mkdirSync, openSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { checkedFile, directoryPin } from './saved-menu-snapshot-custody-prepare.mjs'

const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const head = '67ce75dcc1af6dcd0ce600b7257e08f93282f4e0'
const base = '.beads/reports/2026-11-01-saved-menu-batch-contracts/comparison-harness', root = join(repo, base)
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const selfSha = process.env.TOCKTEAM_HARNESS_ARCHIVER_SHA256
assert.match(selfSha ?? '', /^[a-f0-9]{64}$/u)
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.arch, 'arm64'); assert.equal(process.platform, 'darwin'); assert.deepEqual(process.execArgv, [])
const small = (name, sha256) => {
  const file = checkedFile(join(work, name), 65536)
  assert.equal(file.sha256, sha256)
  return { name, ...file }
}
const inventory = small('saved-menu-comparison-harness-inventory-01.json', '1707a871576af9e4c183949efc2f95ada7108b9628fde3577c7fe51b9e660f97')
assert.equal(inventory.bytes, 39932)
const m = JSON.parse(inventory.content), names = [
  'saved-menu-comparison-harness-public-api-cycle-01-red.noindex',
  'saved-menu-comparison-harness-public-api-cycle-01-green.noindex',
  'saved-menu-comparison-harness-boundary-cycle-02-red.noindex',
  'saved-menu-comparison-harness-cycle-02-green.noindex',
]
assert.deepEqual(m.roots.map(row => row.relative), names)
assert.deepEqual(m.roots.map(row => row.entryCount), [11, 11, 8, 12])
assert.equal(m.extras.length, 1); assert.equal(m.extras[0].relative, 'saved-menu-comparison-harness-public-api-draft-01.test.mjs')
const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const rootCheck = row => {
  assert.equal(row.path, join(work, row.relative)); directoryPin(row.path, true)
  assert.deepEqual(identity(lstatSync(row.path, { bigint: true })), row.identity)
  assert.deepEqual(readdirSync(row.path).sort(), row.entryNames)
  assert.equal(row.entries.length, row.entryCount)
}
for (const row of m.roots) rootCheck(row)
const inputs = m.roots.flatMap(row => row.entries).concat(m.extras)
assert.equal(inputs.length, 43); assert.equal(new Set(inputs.map(row => row.relative)).size, 43)
assert.equal(inputs.reduce((n, row) => n + row.bytes, 0), 284798)
assert.deepEqual(m.totals.testTotals, { tests: 19, pass: 17, fail: 2, cancelled: 0, skipped: 0, todo: 0 })
const sources = inputs.map(row => {
  assert.ok(typeof row.relative === 'string' && !row.relative.includes('\\') && row.relative.split('/').every(part => part && part !== '.' && part !== '..'))
  assert.equal(row.path, join(work, row.relative))
  const file = checkedFile(row.path, 65536)
  assert.equal(file.bytes, row.bytes); assert.equal(file.sha256, row.sha256); assert.deepEqual(file.identity, row.identity)
  return { path: 'artifacts/' + row.relative, source: row.relative, ...file }
})
const supplements = [
  ['inventory.json', inventory],
  ['report.md', small('saved-menu-comparison-harness-report.md', '49e9388388883cc4ead181cf2b853f679c6ec1d256cb1df74c8883e2a1c691c2')],
  ['reviews/harness-review.md', small('saved-menu-comparison-harness-review.md', '96b59742686c349f17b1aa65be21a20c48fa3f927eed6e9039805541de2c1649')],
  ['origin-verification.json', small('saved-menu-comparison-harness-origin-verification.json', 'e28bdae0b9d33f406b0d0db613f524e21af50c39e5d30e56b7ef6e12aa74894b')],
  ['tools/archive-harness.mjs', small('archive-saved-menu-comparison-harness.mjs', selfSha)],
  ['tools/evidence-io-helper.mjs', small('saved-menu-snapshot-custody-prepare.mjs', 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b')],
].map(([path, file]) => ({ path, source: file.name, ...file }))
const origin = JSON.parse(supplements.find(row => row.path === 'origin-verification.json').content)
assert.equal(origin.actualOriginalApiReturnsMatched, 11); assert.equal(origin.sourcePinCount, 43)
assert.equal(hash(Buffer.from(JSON.stringify(inputs.map(row => [row.relative, row.bytes, row.sha256])) + '\n')), origin.sourcePinsSha256)
const actualOrigin = origin.records.find(row => row.kind === 'full-compact-verification').record
assert.equal(actualOrigin.chunk_id, '88c55f'); assert.equal(actualOrigin.exit_code, 0); assert.equal(Object.hasOwn(actualOrigin, 'session_id'), false)
const verifiedOrigin = JSON.parse(actualOrigin.output)
assert.equal(verifiedOrigin.actualApiReturnsMatched, 11); assert.equal(verifiedOrigin.sourcePinsSha256, origin.sourcePinsSha256)
const artifacts = [...sources, ...supplements]
assert.equal(artifacts.length, 49); assert.equal(new Set(artifacts.map(row => row.path)).size, 49)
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
const checks = { schemaVersion: 1, scope: 'Private comparison harness and small fake-port evidence only', sourceHead: head,
  productSourceCommit: 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f', compatibilityLedgerSha256: '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257',
  inventory: { sha256: inventory.sha256, bytes: inventory.bytes, sourceTotals: m.totals }, artifacts: copied,
  finalFocusedRun: { chunk: '3a84bd', exitCode: 0, tests: 9, pass: 9, fail: 0, cancelled: 0, skipped: 0 },
  publicApi: { parityCases: 3, rotatedCases: 9, restoredAndClosedControllers: 108, fakeResourceEvents: 96, manualClockReads: 48, fakeNativeCalls: 8, fixtureBytes: 115356, fixtureRemoved: true },
  historicalFindings: { privateToolingConfirmed: 4, fixed: 4, current: 0, product: 0 },
  requiresExternalExecutionOriginAuthentication: true, actualNativeAddonLoaded: false, actualHostClockRead: false,
  actualHostResourcesRead: false, largeFixtureCreated: false, performanceMeasured: false, materialGainEvaluated: false,
  largeLaunchApproved: false, requirementAuditComplete: false, fullGoalComplete: false }
const checksRow = save('checks.json', Buffer.from(JSON.stringify(checks, null, 2) + '\n'))
const sums = [...copied, checksRow].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0).map(row => row.sha256 + '  ' + row.path + '\n').join('')
const sumsRow = save('SHA256SUMS', Buffer.from(sums))
const expected = [...copied.map(row => row.path), 'checks.json', 'SHA256SUMS'].sort(), leaves = []
function walk(path, prefix = '', depth = 0) {
  assert.ok(depth <= 8 && leaves.length <= 51); directory(path)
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
console.log(JSON.stringify({ destination: root, artifacts: 49, files: 51, artifactBytes,
  checksSha256: checksRow.sha256, sumsSha256: sumsRow.sha256, fullGoalComplete: false }))
