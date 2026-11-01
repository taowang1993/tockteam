import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const head = 'a357b1fc66ac39893e5e4ea5a634edbd6fe43fa3'
const base = '.beads/reports/2026-11-01-saved-menu-batch-contracts/worker-progress-server', root = join(repo, base)
const selfSha = process.env.TOCKTEAM_WORKER_PROGRESS_ARCHIVER_SHA256
assert.equal(process.argv.length, 2); assert.match(selfSha ?? '', /^[a-f0-9]{64}$/u)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, [])
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const helperName = 'saved-menu-snapshot-custody-prepare.mjs'
const helperPath = join(work, helperName)
const helperSha = 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b'
const folderIdentity = () => {
  assert.equal(realpathSync(work), work)
  const stat = lstatSync(work, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
}
const bootstrapFolder = folderIdentity()
function bootstrapHelper() {
  assert.deepEqual(folderIdentity(), bootstrapFolder)
  assert.equal(realpathSync(helperPath), helperPath)
  const before = lstatSync(helperPath, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && (Number(before.mode) & 0o022) === 0)
  assert.equal(before.size, 12476n)
  const identity = full(before), fd = openSync(helperPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  const errors = []
  try {
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    const buffer = Buffer.alloc(12477)
    let total = 0
    while (total < buffer.length) {
      const count = readSync(fd, buffer, total, buffer.length - total, null)
      if (count === 0) break
      total += count
    }
    assert.equal(total, 12476); assert.equal(hash(buffer.subarray(0, total)), helperSha)
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    assert.deepEqual(full(lstatSync(helperPath, { bigint: true })), identity)
    assert.deepEqual(folderIdentity(), bootstrapFolder)
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Helper preflight and close failed', { cause: errors[0] })
  return identity
}
const helperIdentity = bootstrapHelper()
const { checkedFile, directoryPin } = await import(pathToFileURL(helperPath).href)
assert.deepEqual(bootstrapHelper(), helperIdentity)

const small = (name, sha256) => {
  const path = join(work, name), file = checkedFile(path, 65536)
  assert.equal(file.sha256, sha256); return { source: name, sourcePath: path, ...file }
}
const inventory = small('saved-menu-worker-progress-server-inventory-01.json', 'a92e1ddcf8ecc2c6f706fa653bf2ecb9f821c0b906d14c5608bee96b257f25e6')
const m = JSON.parse(inventory.content)
assert.equal(m.fileCount, 41); assert.equal(m.inventoryBytes, 184205); assert.equal(m.sourceFileCount, 21); assert.equal(m.sourceBytes, 133490)
const names = ['saved-menu-worker-progress-cycle-01-red.noindex', 'saved-menu-worker-progress-cycle-01-green.noindex', 'saved-menu-worker-progress-cycle-02-red.noindex', 'saved-menu-worker-progress-cycle-02-green.noindex']
assert.deepEqual(m.roots.map(row => row.name), names)
const rootGuard = () => {
  for (const row of m.roots) {
    assert.equal(row.path, join(work, row.name)); assert.deepEqual(directoryPin(row.path, true), row.rootDirectoryIdentity)
    assert.deepEqual(readdirSync(row.path).sort(), row.entryNames); assert.equal(row.entryNames.length, 10)
  }
}
rootGuard()
assert.equal(new Set(m.files.map(row => row.path)).size, 41)
const sources = m.files.map(row => {
  assert.equal(typeof row.path, 'string'); assert.ok(!row.path.includes('\\') && !row.path.includes('\0'))
  assert.ok(row.path.split('/').every(part => part && part !== '.' && part !== '..'))
  const file = small(row.path, row.sha256)
  assert.equal(file.bytes, row.bytes); assert.deepEqual(file.identity, row.identity)
  return { ...file, path: 'artifacts/' + row.path }
})
assert.equal(sources.reduce((n, row) => n + row.bytes, 0), 184205)
const supplements = [
  ['inventory.json', inventory],
  ['report.md', small('saved-menu-worker-progress-server-report.md', '90caecc1138fb837c7fd770838be86c59d4c8fa694368c6ef50641194bef34ff')],
  ['reviews/server-review.md', small('saved-menu-worker-progress-server-review.md', '36fe746e385a3d09de1d14da90e54d81b3821c5095127549a9d8e8cb9ce14d32')],
  ['origin/original-api.json', small('saved-menu-worker-progress-server-original-api.json', '0e4ec05d8565e39286b25738c7bfca3fe8b305c08935cc0ba2358fc70746d556')],
  ['origin/verification.json', small('saved-menu-worker-progress-server-origin-verification.json', '844e0995e6fdf8600bd38eceec26bfabeea8ee733054ff6b909ae499a5c1984b')],
  ['tools/verify-original-inventory.mjs', small('verify-saved-menu-worker-progress-server-inventory.mjs', 'f17015fd953a664748eaaad1c7bef547cf1672bda451ba9ebd14521e2b37558e')],
  ['tools/archive-worker-progress-server.mjs', small('archive-saved-menu-worker-progress-server.mjs', selfSha)],
  ['tools/saved-menu-snapshot-custody-prepare.mjs', small(helperName, helperSha)],
].map(([path, file]) => ({ ...file, path }))
const origin = JSON.parse(supplements.find(row => row.path === 'origin/verification.json').content)
assert.equal(origin.inventorySha256, inventory.sha256); assert.equal(origin.fullGoalComplete, false)
const actual = origin.actualReadOnlyVerifierReturn
assert.equal(actual.chunk_id, '6bbab1'); assert.equal(actual.exit_code, 0); assert.equal(Object.hasOwn(actual, 'session_id'), false)
const verified = JSON.parse(actual.output)
const sourcePinsSha256 = hash(JSON.stringify(m.files.map(({ path, bytes, sha256 }) => ({ path, bytes, sha256 })).sort((a, b) => a.path < b.path ? -1 : 1)))
assert.equal(sourcePinsSha256, 'bd384e3477cdfaf45c1a3ff2323fbc7220c7374841d8137d922267bb9fbda0c7')
assert.equal(verified.sourcePinsSha256, sourcePinsSha256); assert.equal(verified.originalApiReturnsJoined, 12)
assert.equal(verified.files, 41); assert.equal(verified.sourceBytes, 184205); assert.equal(verified.finalTests, 15); assert.equal(verified.finalPass, 15)
assert.equal(verified.actualWriterExercised, false); assert.equal(verified.clientImplemented, false)
const artifacts = [...sources, ...supplements]
assert.equal(artifacts.length, 49); assert.equal(new Set(artifacts.map(row => row.path)).size, 49)
const artifactBytes = artifacts.reduce((n, row) => n + row.bytes, 0); assert.ok(artifactBytes <= 2 * 1024 ** 2)
const git = args => execFileSync('/usr/bin/git', args, { cwd: repo, encoding: 'utf8', timeout: 5000, maxBuffer: 1048576,
  env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C' } })
assert.equal(git(['rev-parse', 'HEAD']).trim(), head); assert.equal(git(['status', '--porcelain=v1', '-z', '--untracked-files=all']), '')
assert.equal(checkedFile(process.execPath, 121911744, false).sha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
assert.equal(checkedFile(join(repo, '.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json'), 1048576, false).sha256, '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257')
assert.throws(() => lstatSync(root), { code: 'ENOENT' })
const directories = new Map([[dirname(root), { pin: directoryPin(dirname(root)), privateMode: false }]])
function directory(path) {
  const known = directories.get(path)
  if (known) { assert.deepEqual(directoryPin(path, known.privateMode), known.pin); return }
  assert.ok(path === root || path.startsWith(root + '/')); directory(dirname(path))
  assert.throws(() => lstatSync(path), { code: 'ENOENT' }); mkdirSync(path, { mode: 0o700 })
  directories.set(path, { pin: directoryPin(path, true), privateMode: true })
}
function recheck(row) {
  const file = checkedFile(row.sourcePath, 65536)
  assert.equal(file.sha256, row.sha256); assert.deepEqual(file.identity, row.identity); assert.equal(file.bytes, row.bytes)
}
function save(relative, content) {
  assert.ok(relative.split('/').every(part => part && part !== '.' && part !== '..') && !relative.includes('\\') && !relative.includes('\0'))
  assert.ok(content.length <= 65536)
  const path = join(root, relative); directory(dirname(path)); assert.throws(() => lstatSync(path), { code: 'ENOENT' })
  const fd = openSync(path, 'wx', 0o600), errors = []
  let identity
  try { writeFileSync(fd, content); fsyncSync(fd); identity = full(fstatSync(fd, { bigint: true })) } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Archive write and close failed', { cause: errors[0] })
  const file = checkedFile(path, 65536)
  assert.equal(file.bytes, content.length); assert.equal(file.sha256, hash(content)); assert.deepEqual(file.identity, identity)
  directory(dirname(path)); return { path: relative, bytes: file.bytes, sha256: file.sha256 }
}
directory(root)
const copied = artifacts.map(row => { recheck(row); return { ...save(row.path, row.content), source: row.source } })
for (const row of artifacts) recheck(row)
rootGuard(); assert.deepEqual(bootstrapHelper(), helperIdentity)
const checks = { schemaVersion: 1, scope: 'Pure first-party worker progress server only', sourceHead: head,
  productSourceCommit: 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f', compatibilityLedgerSha256: '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257',
  inventorySha256: inventory.sha256, sourcePinsSha256, inventoriedFiles: 41, inventoriedBytes: 184205, sourceCodeFiles: 21, sourceCodeBytes: 133490,
  artifacts: copied, actualReadOnlyOriginVerification: actual,
  finalFocusedRun: { chunk: 'bfe394', exitCode: 0, tests: 15, pass: 15, fail: 0, skipped: 0, cancelled: 0, todo: 0 },
  historicalTests: 32, historicalPass: 17, historicalFail: 15, testDraftPortSignatureCorrectedBeforeExecution: true,
  currentFindings: 0, productFindings: 0, trustedSynchronousWriterRequired: true,
  requiresExternalExecutionOriginAuthentication: true, requiresSeparateCustodyValidation: true,
  actualWriterExercised: false, clientImplemented: false, workerProcessCreated: false, fixtureCreated: false, collectorIntegrated: false,
  fullBuilderImported: false, fullBuilderInvoked: false, actualNativeAddonLoaded: false, actualHostResourcesRead: false,
  benchmarkClockRead: false, largeFixtureCreated: false, performanceMeasured: false, materialGainEvaluated: false,
  launchAuthorized: false, requirementAuditComplete: false, fullGoalComplete: false }
const checksRow = save('checks.json', Buffer.from(JSON.stringify(checks, null, 2) + '\n'))
const sums = [...copied, checksRow].sort((a, b) => a.path < b.path ? -1 : 1).map(row => row.sha256 + '  ' + row.path).join('\n') + '\n'
const sumsRow = save('SHA256SUMS', Buffer.from(sums))
const expected = copied.map(row => row.path).concat('checks.json', 'SHA256SUMS').sort(), leaves = []
function walk(path, prefix = '', depth = 0) {
  assert.ok(depth <= 8); directory(path)
  for (const name of readdirSync(path)) {
    const child = join(path, name), relative = prefix ? prefix + '/' + name : name, stat = lstatSync(child)
    assert.equal(stat.isSymbolicLink(), false)
    if (stat.isDirectory()) walk(child, relative, depth + 1)
    else { assert.ok(stat.isFile()); leaves.push(relative); assert.ok(leaves.length <= 51) }
  }
}
walk(root); assert.deepEqual(leaves.sort(), expected)
for (const row of [...copied, checksRow, sumsRow]) assert.equal(checkedFile(join(root, row.path), 65536).sha256, row.sha256)
for (const row of artifacts) recheck(row)
rootGuard(); assert.deepEqual(bootstrapHelper(), helperIdentity)
for (const [path] of directories) directory(path)
assert.equal(git(['rev-parse', 'HEAD']).trim(), head)
assert.deepEqual(git(['status', '--porcelain=v1', '-z', '--untracked-files=all']).split('\0').filter(Boolean).map(row => row.slice(3)).sort(), expected.map(path => base + '/' + path).sort())
console.log(JSON.stringify({ destination: root, artifacts: 49, files: 51, artifactBytes, checksSha256: checksRow.sha256, sumsSha256: sumsRow.sha256, fullGoalComplete: false }))
