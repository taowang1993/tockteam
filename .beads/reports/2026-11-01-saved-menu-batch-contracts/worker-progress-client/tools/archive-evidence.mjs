import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, copyFileSync, fchmodSync, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const base = '.beads/reports/2026-11-01-saved-menu-batch-contracts/worker-progress-client', root = join(repo, base)
const head = '1048a5986158dfb4e39ba1b395be79356698e3cb'
const selfSha = process.env.TOCKTEAM_PROGRESS_CLIENT_ARCHIVER_SHA256, reviewSha = process.argv[2]
assert.equal(process.argv.length, 3)
for (const value of [selfSha, reviewSha]) assert.match(value ?? '', /^[a-f0-9]{64}$/u)
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, [])
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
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

const pin = (name, sha256, maximum = 65536) => {
  const path = join(work, name), file = checkedFile(path, maximum, false)
  assert.equal(file.sha256, sha256); assert.ok([0o600, 0o644].includes(Number(file.identity.mode) & 0o777))
  return { path, maximum, ...file }
}
const json = file => {
  const current = checkedFile(file.path, 65536)
  assert.equal(current.sha256, file.sha256); assert.deepEqual(current.identity, file.identity)
  return JSON.parse(current.content)
}
const helperFile = pin(helperName, helperSha)
assert.deepEqual(helperFile.identity, helperIdentity)

const receiptFile = pin('saved-menu-worker-progress-client-proof-index-01.json', "9bd08df65292c990c5d72fc1e87f315779e982e51631ab7139bacc3a9fdc5144")
const receipt = json(receiptFile)
const actualPackFile = pin('saved-menu-worker-progress-client-pack-exec-result.json', "b5302115e8ea05c231644f2fb3fd6eda354951d8e01805eeba3b7ccdce5d5ccd")
const actualPack = json(actualPackFile)
assert.equal(actualPack.chunk_id, "44db94"); assert.equal(actualPack.exit_code, 0)
assert.equal(Object.hasOwn(actualPack, 'session_id'), false)
const packed = JSON.parse(actualPack.output)
assert.equal(receipt.checksPassed, true); assert.equal(receipt.fileCount, 147)
assert.equal(receipt.rawBytes, 1798309); assert.equal(receipt.gzipBytes, 452799)
assert.equal(receipt.gzipSha256, "e288403f7fcf726189331804cd697e5456a18ccb45f0b605475896a39d1fcfd7")
assert.equal(receipt.entries.length, 147)
assert.equal(packed.fileCount, receipt.fileCount); assert.equal(packed.rawBytes, receipt.rawBytes)
assert.equal(packed.gzipBytes, receipt.gzipBytes); assert.equal(packed.gzipSha256, receipt.gzipSha256)
assert.equal(packed.outputGzip, join(work, 'saved-menu-worker-progress-client-proof-01.json.gz'))
assert.equal(packed.outputReceipt, receiptFile.path)
const postFile = pin('saved-menu-worker-progress-client-postpack-exec-result.json', "18d2d39473ce1b27805fcfb4004386f0cb70a23b220a4682ed548743f89247c5")
const actualPost = json(postFile)
assert.equal(actualPost.chunk_id, "865846"); assert.equal(actualPost.exit_code, 0)
assert.equal(Object.hasOwn(actualPost, 'session_id'), false)
const post = JSON.parse(actualPost.output)
assert.equal(post.inventorySha256, 'c3ab2ed19a4f93a0f56da11fa3c724131ccadd769b3fe2cde47ddea6881515cc')
assert.equal(post.sourcePinsSha256, '886d914dc5fac62996ab6fd949c89c31d5355a22728bd05ba9f748a839daaa2d')
assert.equal(post.originalApiReturnsJoined, 29); assert.equal(post.inventoriedFiles, 115); assert.equal(post.sourceBytes, 813634)
assert.equal(post.fixtureRootsAbsent.length, 4); assert.equal(post.cleanupBytes, 2522)
assert.equal(post.finalTests, 37); assert.equal(post.finalPass, 37)
assert.equal(post.historicalTests, 138); assert.equal(post.historicalPass, 106); assert.equal(post.historicalFail, 32)
assert.equal(post.unhandledRejectionWarnings, 1)
assert.equal(post.actualWriterExercised, true); assert.equal(post.actualTransportExercised, false)
assert.equal(post.workerProcessCreated, false); assert.equal(post.performanceMeasured, false); assert.equal(post.fullGoalComplete, false)
for (const path of post.fixtureRootsAbsent) assert.throws(() => lstatSync(path), { code: 'ENOENT' })

const inputs = [
  ['report.md', pin('saved-menu-worker-progress-client-report.md', '6a2357949aec1866ab2c8cd658c2ce6727f99ee9b99d251ee54162bdbd201130')],
  ['client-review.md', pin('saved-menu-worker-progress-client-review.md', '773849e3198bb055c51b0c35ea83267687fd1a05edc1b24726d2b507d0a3f10b')],
  ['writer-review.md', pin('saved-menu-worker-progress-writer-review.md', '7218ea6888a31a020a4ec4ec4608c0f1c2058995261dcb7b4e40bd31f36713bb')],
  ['server-review.md', pin('saved-menu-worker-progress-server-review.md', '36fe746e385a3d09de1d14da90e54d81b3821c5095127549a9d8e8cb9ce14d32')],
  ['packing-review.md', pin('saved-menu-worker-progress-client-packing-review.md', "e8b761ebfa1966d48af0581d4360048b2ef7b7a8b1729fc311dc831fff57b029")],
  ['publication-review.md', pin('saved-menu-worker-progress-client-publication-review.md', reviewSha)],
  ['origin-verification.json', pin('saved-menu-worker-progress-client-origin-verification.json', '30807af8f28c441f3ba63c395eb154dfc5cc2a48187f5c76e42197409a3b7181')],
  ['proof-index.json', receiptFile],
  ['proof.json.gz', pin('saved-menu-worker-progress-client-proof-01.json.gz', receipt.gzipSha256, 4 * 1024 ** 2)],
  ['verify-evidence.mjs', pin('verify-saved-menu-worker-progress-client-evidence.mjs', 'a12ebbdcd20491e8d29c091a0eddb7723618889c4493ffd0612473b04ca79fb9')],
  ['tools/saved-menu-snapshot-custody-prepare.mjs', helperFile],
  ['tools/archive-evidence.mjs', pin('archive-saved-menu-worker-progress-client-evidence.mjs', selfSha)],
]
const git = args => execFileSync('/usr/bin/git', args, { cwd: repo, encoding: 'utf8', timeout: 5000, maxBuffer: 1048576,
  env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C' } })
assert.equal(git(['rev-parse', 'HEAD']).trim(), head)
assert.equal(git(['status', '--porcelain=v1', '-z', '--untracked-files=all']), '')
assert.equal(checkedFile(process.execPath, 121911744, false).sha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
assert.equal(checkedFile(join(repo, '.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json'), 1048576, false).sha256,
  '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257')
assert.throws(() => lstatSync(root), { code: 'ENOENT' })
const directories = new Map([[dirname(root), { pin: directoryPin(dirname(root)), privateMode: false }]])
function directory(path) {
  const known = directories.get(path)
  if (known) { assert.deepEqual(directoryPin(path, known.privateMode), known.pin); return }
  assert.ok(path === root || path.startsWith(root + '/'))
  directory(dirname(path)); assert.throws(() => lstatSync(path), { code: 'ENOENT' })
  mkdirSync(path, { mode: 0o700 }); directories.set(path, { pin: directoryPin(path, true), privateMode: true })
}
function recheck(file) {
  const current = checkedFile(file.path, file.maximum, false)
  assert.equal(current.bytes, file.bytes); assert.equal(current.sha256, file.sha256)
  assert.deepEqual(current.identity, file.identity)
}
function copy(name, file) {
  const destination = join(root, name)
  directory(dirname(destination)); recheck(file)
  assert.throws(() => lstatSync(destination), { code: 'ENOENT' })
  copyFileSync(file.path, destination, constants.COPYFILE_EXCL)
  const created = checkedFile(destination, file.maximum, false)
  assert.equal(created.sha256, file.sha256); assert.equal(created.bytes, file.bytes)
  const fd = openSync(destination, constants.O_RDWR | constants.O_NOFOLLOW), errors = []
  try {
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), created.identity)
    fchmodSync(fd, 0o600); fsyncSync(fd)
    const opened = full(fstatSync(fd, { bigint: true }))
    for (const key of ['dev', 'ino', 'uid', 'size', 'mtimeNs']) assert.equal(opened[key], created.identity[key])
    assert.equal(Number(opened.mode) & 0o777, 0o600)
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Archive copy and close failed', { cause: errors[0] })
  const current = checkedFile(destination, file.maximum, false)
  assert.equal(current.sha256, file.sha256); assert.equal(current.bytes, file.bytes)
  assert.equal(Number(current.identity.mode) & 0o777, 0o600)
  recheck(file); directory(dirname(destination))
  return { path: name, bytes: current.bytes, sha256: current.sha256 }
}
function save(name, bytes) {
  assert.ok(bytes.length <= 65536)
  const path = join(root, name); directory(dirname(path)); assert.throws(() => lstatSync(path), { code: 'ENOENT' })
  const fd = openSync(path, 'wx', 0o600), errors = []
  try { writeFileSync(fd, bytes); fsyncSync(fd) } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Archive write and close failed', { cause: errors[0] })
  const file = checkedFile(path, 65536, false)
  assert.equal(file.bytes, bytes.length); assert.equal(file.sha256, hash(bytes))
  directory(dirname(path))
  return { path: name, bytes: file.bytes, sha256: file.sha256 }
}
directory(root)
const copied = inputs.map(([name, file]) => copy(name, file))
for (const [, file] of inputs) recheck(file)
recheck(actualPackFile); recheck(postFile)
const checks = { schemaVersion: 1, sourceHead: head, productSourceCommit: 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f',
  scope: 'Finite worker progress protocol and tiny real checkpoint writer; full comparison worker remains open',
  artifacts: copied, packedFiles: receipt.fileCount, rawPackedBytes: receipt.rawBytes, rawPackedSha256: receipt.rawSha256,
  actualPackerReturn: actualPack, actualPostPackOriginReturn: actualPost,
  finalFocusedRun: { chunk: '2e607f', exitCode: 0, tests: 37, pass: 37, fail: 0, skipped: 0, cancelled: 0, todo: 0 },
  originalApiReturnsJoined: 29, inventoriedFiles: 115, inventoriedBytes: 813634, historicalFixtureRootsAbsent: 4, cleanupBytes: 2522,
  historicalTests: 138, historicalPass: 106, historicalFail: 32, historicalUnhandledRejectionWarnings: 1,
  historicalClientFindings: 1, currentClientFindings: 0, currentWriterFindings: 0, productFindings: 0,
  progressServerVerified: true, progressClientVerified: true, actualWriterExercised: true, actualTransportExercised: false,
  requiresExternalExecutionOriginAuthentication: true, requiresSeparateCustodyValidation: true,
  comparisonWorkerCreated: false, fullBuilderImported: false, fullBuilderInvoked: false, nativeHashAddonLoaded: false,
  actualHostResourcesRead: false, benchmarkClockRead: false, largeFixtureCreated: false, performanceMeasured: false,
  materialGainEvaluated: false, launchAuthorized: false, requirementAuditComplete: false, fullGoalComplete: false }
const checksRow = save('checks.json', Buffer.from(JSON.stringify(checks, null, 2) + '\n'))
const sums = [...copied, checksRow].sort((a, b) => a.path < b.path ? -1 : 1).map(row => row.sha256 + '  ' + row.path).join('\n') + '\n'
const sumsRow = save('SHA256SUMS', Buffer.from(sums))
const expected = copied.map(row => row.path).concat('checks.json', 'SHA256SUMS').sort(), leaves = []
function walk(path, prefix = '') {
  directory(path)
  for (const name of readdirSync(path)) {
    const fullPath = join(path, name), relative = prefix ? prefix + '/' + name : name, stat = lstatSync(fullPath)
    assert.equal(stat.isSymbolicLink(), false)
    if (stat.isDirectory()) walk(fullPath, relative)
    else { assert.ok(stat.isFile()); leaves.push(relative); assert.ok(leaves.length <= 14) }
  }
}
walk(root); assert.deepEqual(leaves.sort(), expected)
for (const row of [...copied, checksRow, sumsRow]) assert.equal(checkedFile(join(root, row.path), 4 * 1024 ** 2, false).sha256, row.sha256)
for (const [path] of directories) directory(path)
const allowed = new Set(expected.map(name => base + '/' + name))
for (const record of git(['status', '--porcelain=v1', '-z', '--untracked-files=all']).split('\0').filter(Boolean)) assert.ok(allowed.has(record.slice(3)), 'Unexpected repository change')
assert.equal(git(['rev-parse', 'HEAD']).trim(), head)
assert.deepEqual(bootstrapHelper(), helperIdentity)
console.log(JSON.stringify({ destination: root, artifacts: copied.length, files: expected.length,
  artifactBytes: copied.reduce((n, row) => n + row.bytes, 0), checksSha256: checksRow.sha256, sumsSha256: sumsRow.sha256,
  actualPackerChunk: actualPack.chunk_id, sourceOriginChunk: actualPost.chunk_id, fullGoalComplete: false }))
