import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, copyFileSync, fchmodSync, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const base = '.beads/reports/2026-11-01-saved-menu-batch-contracts/mutation-witness-async', root = join(repo, base)
const head = 'f6aa84125b44dc5c453e5004e12d29632ef949fc'
const selfSha = process.env.TOCKTEAM_ASYNC_WITNESS_ARCHIVER_SHA256, reviewSha = process.argv[2]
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
const receiptFile = pin('saved-menu-fixture-mutation-witness-async-proof-index-01.json', 'f3d606085d1b21503a24115dc45336f9f6e400bcd6e0df8b640497b88cb4ca19')
const receipt = json(receiptFile)
const actualPackFile = pin('saved-menu-fixture-mutation-witness-async-pack-exec-result.json', '43c876b4dfdf7514ef59bfff882a9f177ba2a1285b8672e7d28bb5fa11457ab2')
const actualPack = json(actualPackFile)
assert.equal(actualPack.chunk_id, '7cd645'); assert.equal(actualPack.exit_code, 0)
assert.equal(Object.hasOwn(actualPack, 'session_id'), false)
const packed = JSON.parse(actualPack.output)
assert.equal(receipt.checksPassed, true); assert.equal(receipt.fileCount, 168)
assert.equal(receipt.rawBytes, 2908650); assert.equal(receipt.gzipBytes, 621263)
assert.equal(receipt.gzipSha256, '41417ad4191e2a20e9101201978739538787e6abc328aa4aa7b6f5cf75c637d7')
assert.equal(receipt.entries.length, 168)
assert.equal(packed.fileCount, receipt.fileCount); assert.equal(packed.rawBytes, receipt.rawBytes)
assert.equal(packed.gzipBytes, receipt.gzipBytes); assert.equal(packed.gzipSha256, receipt.gzipSha256)
assert.equal(packed.outputGzip, join(work, 'saved-menu-fixture-mutation-witness-async-proof-01.json.gz'))
assert.equal(packed.outputReceipt, receiptFile.path)
const postFile = pin('saved-menu-fixture-mutation-witness-async-postpack-exec-result.json', '126619e212db3ab3d9585c5799f730e6a3270983a5b36427f189145419a4b60b')
const actualPost = json(postFile)
assert.equal(actualPost.chunk_id, 'd35c2d'); assert.equal(actualPost.exit_code, 0)
assert.equal(Object.hasOwn(actualPost, 'session_id'), false)
const post = JSON.parse(actualPost.output)
assert.equal(post.sourcePinsSha256, 'fd017b30d2b594026f5647a4098e10a73e39ba7ba644b12bc68a0f6422993e46')
assert.equal(post.originalApiReturnsJoined, 34); assert.equal(post.files, 133); assert.equal(post.sourceBytes, 1550929)
assert.equal(post.fixtureRootsAbsent.length, 56); assert.equal(post.cleanupBytes, 39017)
assert.equal(post.finalTests, 17); assert.equal(post.finalPass, 17)
assert.equal(post.publicSourceInputs, 60); assert.equal(post.publicSourceBytes, 518220)
for (const path of post.fixtureRootsAbsent) assert.throws(() => lstatSync(path), { code: 'ENOENT' })

const inputs = [
  ['report.md', pin('saved-menu-fixture-mutation-witness-async-report.md', '5ab629fccbd0bd09dbd8d10bb70c9fc77af93acf40287e741d7fa5f4a7160fda')],
  ['review.md', pin('saved-menu-fixture-mutation-witness-async-final-review.md', 'f7578e9f8734315d8510d2555604b5cf7a2c1e475b1042cac8fa92a3f82daf8d')],
  ['publication-review.md', pin('saved-menu-fixture-mutation-witness-async-publication-review.md', reviewSha)],
  ['origin-verification.json', pin('saved-menu-fixture-mutation-witness-async-origin-verification.json', '66d10d1d35b0d1c4bf99400d9e3bfc7e0528b689336f4f3188dd1a6a6f246fa1')],
  ['proof-index.json', receiptFile],
  ['proof.json.gz', pin('saved-menu-fixture-mutation-witness-async-proof-01.json.gz', receipt.gzipSha256, 4 * 1024 ** 2)],
  ['verify-evidence.mjs', pin('verify-saved-menu-fixture-mutation-witness-async-evidence.mjs', '2d5857668539d0c25b0d2d16feca15881de516463e41aea80bcfccd915fd063f')],
  ['tools/saved-menu-snapshot-custody-prepare.mjs', helperFile],
  ['tools/archive-evidence.mjs', pin('archive-saved-menu-fixture-mutation-witness-async-evidence.mjs', selfSha)],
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
  scope: 'Finite setup mutation observer and exact saved evidence; full comparison worker remains open',
  artifacts: copied, packedFiles: receipt.fileCount, rawPackedBytes: receipt.rawBytes, rawPackedSha256: receipt.rawSha256,
  actualPackerReturn: actualPack, actualPostPackOriginReturn: actualPost,
  finalFocusedRun: { chunk: 'b0cd37', exitCode: 0, tests: 17, pass: 17, fail: 0, skipped: 0, cancelled: 0, todo: 0 },
  originalApiReturnsJoined: 34, inventoriedFiles: 133, inventoriedBytes: 1550929, historicalFixtureRootsAbsent: 56, cleanupBytes: 39017,
  historicalWitnessFindings: 8, currentWitnessFindings: 0, productFindings: 0,
  sourceStageWitnessImplemented: true, descriptorStageWitnessImplemented: true, rotationStageWitnessImplemented: true,
  directoryReuseImplemented: true, asyncFilesystemWitnessImplemented: true, fileHandleWitnessImplemented: true,
  finiteSetupObserverVerified: true, publicSetupExercised: true, requiresExternalExecutionOriginAuthentication: true,
  requiresSeparateCustodyValidation: true, fullBuilderImported: false, fullBuilderInvoked: false, nativeHashAddonLoaded: false,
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
    else { assert.ok(stat.isFile()); leaves.push(relative); assert.ok(leaves.length <= 11) }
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
