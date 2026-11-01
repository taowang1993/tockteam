import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, copyFileSync, fchmodSync, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const base = '.beads/reports/2026-11-01-saved-menu-batch-contracts/worker-progress-parent-port', root = join(repo, base)
const head = '6f6da5e43097700b265d598ea8bd14a61a01ecb5'
const selfSha = process.env.TOCKTEAM_PROGRESS_PARENT_ARCHIVER_SHA256, reviewSha = process.argv[2]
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


const receiptFile=pin('saved-menu-worker-progress-parent-port-proof-index-01.json','9c0e45d715958ca68c6889723fd45ff16a8451a0ef9682860e6de7f83c466969')
const receipt=json(receiptFile)
const actualPackFile=pin('saved-menu-worker-progress-parent-port-pack-exec-result.json','00eaa7cc6f0861072af641b1e7641a548c2afb09973360985c0ebc2944c0c55a')
const actualPack=json(actualPackFile)
assert.equal(actualPack.chunk_id,'a75bca');assert.equal(actualPack.exit_code,0);assert.equal(Object.hasOwn(actualPack,'session_id'),false)
const packed=JSON.parse(actualPack.output)
assert.equal(receipt.fileCount,234);assert.equal(receipt.entries.length,234)
assert.equal(receipt.rawBytes,3720635);assert.equal(receipt.gzipBytes,848643)
assert.equal(receipt.gzipSha256,'c71bbd6e677e3e2590379b609d4e0e0ff0f756d3cfe6f324a8a7916d210e52ef')
assert.equal(receipt.configPin,'c17186e678918539ef8278352c521c0d0bf2a7e2467f03edb000e1b1cbafb98a')
assert.equal(receipt.scriptPin,'0ea552568deb7286029117cdfdc561661152feb4256788cca50e2bc38903d50b')
for(const key of ['fileCount','rawBytes','gzipBytes','gzipSha256','scope'])assert.equal(packed[key],receipt[key])
assert.equal(packed.outputGzip,join(work,'saved-menu-worker-progress-parent-port-proof-01.json.gz'))
assert.equal(packed.outputReceipt,receiptFile.path)
const postFile=pin('saved-menu-worker-progress-parent-port-postpack-exec-result.json','89428c75d6c03747c26e67bd454b3128a14ca26a650d3930dabade88eaae081a')
const actualPost=json(postFile)
assert.equal(actualPost.chunk_id,'14c19b');assert.equal(actualPost.exit_code,0);assert.equal(Object.hasOwn(actualPost,'session_id'),false)
const post=JSON.parse(actualPost.output),summary=post.summary
assert.equal(post.sourceFiles,191);assert.equal(post.sourceBytes,1797046)
assert.equal(post.recordsSha256,'19db601bf53814e8392d0f21678cd57a47e3c07ba26a988cedd581da747bb82d')
assert.equal(post.proofIndexSha256,receiptFile.sha256);assert.equal(post.proofIndexBytes,receiptFile.bytes)
assert.equal(post.packedFiles,234);assert.equal(post.rawPackedBytes,receipt.rawBytes);assert.equal(post.rawPackedSha256,receipt.rawSha256)
assert.equal(post.gzipBytes,receipt.gzipBytes);assert.equal(post.gzipSha256,receipt.gzipSha256)
assert.equal(post.actualTerminalPackerChunk,actualPack.chunk_id);assert.equal(post.actualTerminalPackerMatched,true)
assert.equal(post.portableVerifierExecuted,false);assert.equal(post.fullGoalComplete,false)
assert.deepEqual(summary.totals,{tests:134,pass:89,fail:45,cancelled:0,skipped:0,todo:0})
assert.deepEqual(summary.finalGate,{tests:61,pass:61,fail:0})
assert.equal(summary.originalApiReturnsMatched,35);assert.equal(summary.immutableProofFiles,171)
assert.equal(summary.confirmedHistoricalActorsClosed,7);assert.equal(summary.unconfirmedHistoricalActorCloses,1)
assert.equal(summary.removedFixtureBytes,5377);assert.equal(summary.knownRemovedPaths.length,16)
assert.equal(summary.minimalDiagnosticReproduced,true);assert.equal(summary.comparisonLaunchAuthorized,false);assert.equal(summary.fullGoalComplete,false)
const preserved=[
 {path:join(work,'saved-menu-worker-progress-ipc-01-green.noindex/progress-ipc-tmp-d5ae8bbb-9e52-4956-8594-b3ae76e79a6f.noindex'),dev:16777234,ino:521575478,uid:501,mode:16832},
 {path:join(work,'saved-menu-worker-progress-ipc-01-green.noindex/tockteam-user-raycast-roster-877c27ca-7609-4a96-8107-be57b54ab179.noindex'),dev:16777234,ino:521575475,uid:501,mode:16832},
]
assert.equal(summary.preservedDirectories.length,2)
assert.deepEqual(summary.preservedDirectories.map(row=>row.path).sort(),preserved.map(row=>row.path).sort())
for(const expected of preserved){
 const row=summary.preservedDirectories.find(item=>item.path===expected.path)
 assert.deepEqual({path:row.path,dev:row.dev,ino:row.ino,uid:row.uid,mode:row.mode},expected)
 assert.deepEqual(directoryPin(expected.path,true),expected)
 assert.equal(summary.knownRemovedPaths.includes(expected.path),false)
}
for(const path of summary.knownRemovedPaths){
 assert.ok(path.startsWith(work+'/saved-menu-worker-progress-'));assert.throws(()=>lstatSync(path),{code:'ENOENT'})
}
const inputs=[
 ['report.md',pin('saved-menu-worker-progress-parent-port-report-02.md','1a86b61bf47faf53d3bac5c9e9c264f3ee6f92876de918ab6c7d89c58973d0cc')],
 ['final-review.md',pin('saved-menu-worker-progress-parent-port-final-review.md','2eefb3df9cba4c32e5dfb1649df346b72763d57a7db31e08807b94a12cee6ccb')],
 ['packing-review.md',pin('saved-menu-worker-progress-parent-port-packing-review.md','23070f5b68846e97c172213d3cd926f98da96ac38cceab1895a9938e16a1a487')],
 ['publication-review.md',pin('saved-menu-worker-progress-parent-port-publication-review.md',reviewSha)],
 ['inventory-verification.json',pin('saved-menu-worker-progress-parent-port-inventory-exec-result-02.json','92b2380d6070954f696757e7fa8c0d129bff95cc46e458be31d33edb56ec4421')],
 ['postpack-verification.json',postFile],
 ['pack-exec-result.json',actualPackFile],
 ['proof-index.json',receiptFile],
 ['proof.json.gz',pin('saved-menu-worker-progress-parent-port-proof-01.json.gz',receipt.gzipSha256,4*1024**2)],
 ['verify-evidence.mjs',pin('verify-saved-menu-worker-progress-parent-port-evidence-02.mjs','9a52f53db67c171d0dd1046d9a059b149f42d93329ad9d578e324145ec85dd18')],
 ['tools/saved-menu-snapshot-custody-prepare.mjs',helperFile],
 ['tools/archive-evidence.mjs',pin('archive-saved-menu-worker-progress-parent-port-evidence.mjs',selfSha)],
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
const copied=inputs.map(([name,file])=>copy(name,file))
for(const[,file]of inputs)recheck(file)
recheck(actualPackFile);recheck(postFile)
const checks={schemaVersion:1,sourceHead:head,productSourceCommit:'e78fb59dd37f3c8fab007af59a57cff6dcfd633f',
 scope:'Finite parent progress port, tiny real writer and first-party Node IPC; full comparison worker remains open',
 artifacts:copied,packedFiles:receipt.fileCount,rawPackedBytes:receipt.rawBytes,rawPackedSha256:receipt.rawSha256,
 actualPackerReturn:actualPack,actualPostPackOriginReturn:actualPost,
 finalFocusedRun:{chunk:'321a08',exitCode:0,tests:61,pass:61,fail:0,skipped:0,cancelled:0,todo:0},
 originalApiReturnsJoined:35,inventoriedFiles:171,baseFiles:191,inventoriedBytes:1797046,historicalFixtureRootsAbsent:9,historicalTemporaryRootsAbsent:7,
 preservedHistoricalDirectories:2,confirmedHistoricalActorsClosed:7,unconfirmedHistoricalActorCloses:1,cleanupBytes:5377,finalGateCleanupBytes:2564,
 historicalTests:134,historicalPass:89,historicalFail:45,historicalUnhandledRejectionWarnings:0,
 historicalInspectorFindings:2,currentInspectorFindings:0,currentParentPortFindings:0,currentIpcFindings:0,productFindings:0,
 progressServerVerified:true,progressClientVerified:true,parentPortVerified:true,actualWriterExercised:true,actualTransportExercised:true,workerProcessCreated:true,
 diagnosticLifecycleClockRead:true,requiresExternalExecutionOriginAuthentication:true,requiresSeparateCustodyValidation:true,preservedDirectoryCleanupAuthorized:false,
 comparisonWorkerCreated:false,fullBuilderImported:false,fullBuilderInvoked:false,nativeHashAddonLoaded:false,
 actualHostResourcesRead:false,benchmarkClockRead:false,largeFixtureCreated:false,performanceMeasured:false,materialGainEvaluated:false,
 launchAuthorized:false,requirementAuditComplete:false,fullGoalComplete:false}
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
