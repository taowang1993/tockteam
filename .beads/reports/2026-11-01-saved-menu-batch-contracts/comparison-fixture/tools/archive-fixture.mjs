import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, fsyncSync, lstatSync, mkdirSync, openSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { checkedFile, directoryPin } from './saved-menu-snapshot-custody-prepare.mjs'

const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const head = '6fc261be3f4e2ecd52a5a1c2bd5f2d71dd4f7ee0'
const base = '.beads/reports/2026-11-01-saved-menu-batch-contracts/comparison-fixture', root = join(repo, base)
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const selfSha = process.env.TOCKTEAM_FIXTURE_ARCHIVER_SHA256
assert.match(selfSha ?? '', /^[a-f0-9]{64}$/u)
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.arch, 'arm64'); assert.equal(process.platform, 'darwin'); assert.deepEqual(process.execArgv, [])
const small = (name, sha256) => {
  const file = checkedFile(join(work, name), 65536)
  assert.equal(file.sha256, sha256)
  return { name, ...file }
}
const inventory = small('saved-menu-comparison-fixture-inventory-01.json', '36dfa8e17436170487bd9c4a19936b0ff659e2d5debec8a376694c4ffea7cf10')
assert.equal(inventory.bytes, 34891)
const m = JSON.parse(inventory.content), names = [
  "saved-menu-comparison-fixture-emitter-cycle-01-red.noindex",
  "saved-menu-comparison-fixture-emitter-cycle-01-green.noindex",
  "saved-menu-comparison-fixture-owner-cycle-02-red.noindex",
  "saved-menu-comparison-fixture-emitter-cycle-02-green.noindex",
  "saved-menu-full-fixture-source-01.noindex",
  "saved-menu-full-fixture-source-02.noindex"
]

assert.deepEqual(m.roots.map(row => row.relative), names)
assert.deepEqual(m.roots.map(row => row.entryCount), [6, 6, 6, 7, 3, 3])
assert.equal(m.extras.length, 1); assert.equal(m.extras[0].relative, 'saved-menu-comparison-fixture-variant-draft-01.test.mjs')
const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const rootCheck = row => {
  assert.equal(row.path, join(work, row.relative)); directoryPin(row.path, true)
  assert.deepEqual(identity(lstatSync(row.path, { bigint: true })), row.identity)
  assert.deepEqual(readdirSync(row.path).sort(), row.entryNames)
  assert.equal(row.entries.length, row.entryCount)
}
for (const row of m.roots) rootCheck(row)
const inputs = m.roots.flatMap(row => row.entries).concat(m.extras)
assert.equal(inputs.length, 32); assert.equal(new Set(inputs.map(row => row.relative)).size, 32)
assert.equal(inputs.reduce((n, row) => n + row.bytes, 0), 170287)
assert.deepEqual(m.totals.testTotals, { tests: 11, pass: 7, fail: 4, cancelled: 0, skipped: 0, todo: 0 })
const sources = inputs.map(row => {
  assert.ok(typeof row.relative === 'string' && !row.relative.includes('\\') && row.relative.split('/').every(part => part && part !== '.' && part !== '..'))
  assert.equal(row.path, join(work, row.relative))
  const file = checkedFile(row.path, 65536)
  assert.equal(file.bytes, row.bytes); assert.equal(file.sha256, row.sha256); assert.deepEqual(file.identity, row.identity)
  return { path: 'artifacts/' + row.relative, source: row.relative, ...file }
})
const supplements = [
  ['inventory.json', inventory],
  ['report.md', small('saved-menu-comparison-fixture-report.md', 'e88b5f1d57628f607519b84a0a55b96a5f911304a6bd5cf48e26665dbd200d9b')],
  ['reviews/fixture-review.md', small('saved-menu-comparison-fixture-emitter-review.md', 'ea1f803d25c594857ae43242a01b3715a3d61ac1f3a8ff3b52b5f2189d31b37b')],
  ['origin-verification.json', small('saved-menu-comparison-fixture-origin-verification.json', '06a31d44d9ef3752432a97c1a6a6d7ee76e0358f7dd9689db526b35123fd1d0f')],
  ['tools/archive-fixture.mjs', small('archive-saved-menu-comparison-fixture.mjs', selfSha)],
  ['tools/evidence-io-helper.mjs', small('saved-menu-snapshot-custody-prepare.mjs', 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b')],
].map(([path, file]) => ({ path, source: file.name, ...file }))
const origin = JSON.parse(supplements.find(row => row.path === 'origin-verification.json').content)
assert.equal(origin.actualOriginalApiReturnsMatched, 14); assert.equal(origin.sourcePinCount, 32)
assert.equal(hash(Buffer.from(JSON.stringify(inputs.map(row => [row.relative, row.bytes, row.sha256])) + '\n')), origin.sourcePinsSha256)
const actualOrigin = origin.records.find(row => row.kind === 'full-compact-verification').record
assert.equal(actualOrigin.chunk_id, '59bd67'); assert.equal(actualOrigin.exit_code, 0); assert.equal(Object.hasOwn(actualOrigin, 'session_id'), false)
const verifiedOrigin = JSON.parse(actualOrigin.output)
assert.equal(verifiedOrigin.actualApiReturnsMatched, 14); assert.equal(verifiedOrigin.sourcePinsSha256, origin.sourcePinsSha256)
const artifacts = [...sources, ...supplements]
assert.equal(artifacts.length, 38); assert.equal(new Set(artifacts.map(row => row.path)).size, 38)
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
const checks = { schemaVersion: 1, scope: 'Source-only full-recipe emitter and isolated read-only creator guard', sourceHead: head,
  productSourceCommit: 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f', compatibilityLedgerSha256: '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257',
  inventory: { sha256: inventory.sha256, bytes: inventory.bytes, sourceTotals: m.totals }, artifacts: copied,
  finalFocusedRun: { chunk: '2bc3bb', exitCode: 0, tests: 4, pass: 4, fail: 0, cancelled: 0, skipped: 0 },
  sourceEmission: { sourceOnly: true, moduleBytes: 14453, moduleSha256: '2c24d79d83f3e9254fe2f7825da93dea67450138098c0f9e73af2a964745dfde', parseOnlyChildChecks: 2 },
  ownerGuard: { isolatedReadOnlyBlock: true, standardCreatorReceiptAccepted: true, immutableOwnDataSnapshot: true, cacheBytes: 0 },
  historicalFindings: { privateToolingConfirmed: 2, fixed: 2, current: 0, product: 0 },
  requiresExternalExecutionOriginAuthentication: true, requiresSeparateCustodyValidation: true,
  fullBuilderImported: false, fullBuilderInvoked: false, actualNativeAddonLoaded: false, actualHostClockRead: false,
  actualHostResourcesRead: false, largeFixtureCreated: false, performanceMeasured: false, materialGainEvaluated: false,
  largeLaunchApproved: false, requirementAuditComplete: false, fullGoalComplete: false }
const checksRow = save('checks.json', Buffer.from(JSON.stringify(checks, null, 2) + '\n'))
const sums = [...copied, checksRow].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0).map(row => row.sha256 + '  ' + row.path + '\n').join('')
const sumsRow = save('SHA256SUMS', Buffer.from(sums))
const expected = [...copied.map(row => row.path), 'checks.json', 'SHA256SUMS'].sort(), leaves = []
function walk(path, prefix = '', depth = 0) {
  assert.ok(depth <= 8 && leaves.length <= 40); directory(path)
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
console.log(JSON.stringify({ destination: root, artifacts: 38, files: 40, artifactBytes,
  checksSha256: checksRow.sha256, sumsSha256: sumsRow.sha256, fullGoalComplete: false }))
