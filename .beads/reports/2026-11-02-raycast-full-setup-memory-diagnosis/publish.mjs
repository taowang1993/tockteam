import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 2)
assert.equal(process.argv[1], join(work, 'publish-saved-menu-setup-memory-01.mjs'))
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



import { mkdirSync, opendirSync } from 'node:fs'
const evidenceCommit = 'f09efe9e845201abc3d222f17291a94a98790db8'
const relativeRoot = '.beads/reports/2026-11-02-raycast-full-setup-memory-diagnosis'
const target = join(repo, relativeRoot)
const config = {"inputs":[{"name":"report.md","source":{"name":"saved-menu-setup-memory-diagnosis-02.md","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-setup-memory-diagnosis-02.md","bytes":5453,"sha256":"1e9b7759a72b596ca3c1214e4a9588b64e71af8d1a4d70e4f4ff09eed032a89c","identity":{"dev":"16777234","ino":"521753374","uid":"501","mode":"33152","size":"5453","mtimeNs":"1793571256156189909","ctimeNs":"1793571256156189909"}}},{"name":"report-original.md","source":{"name":"saved-menu-setup-memory-diagnosis-01.md","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-setup-memory-diagnosis-01.md","bytes":5374,"sha256":"4c98ff2d53bfcab4baf2e5596fe89d3252ddc1d730e2092429e36b7cd592f163","identity":{"dev":"16777234","ino":"521753211","uid":"501","mode":"33152","size":"5374","mtimeNs":"1793571080243525578","ctimeNs":"1793571080243525578"}}},{"name":"diagnosis.json","source":{"name":"saved-menu-setup-memory-diagnosis-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-setup-memory-diagnosis-01.json","bytes":16922,"sha256":"a20722f17cb50dd2e555ced0bda5f6b215b7645300414309f7d4b12920e14c11","identity":{"dev":"16777234","ino":"521753210","uid":"501","mode":"33152","size":"16922","mtimeNs":"1793571080238665164","ctimeNs":"1793571080238665164"}}},{"name":"analyze.mjs","source":{"bytes":24700,"sha256":"e751e37182d014c5c07feff5ab8ae9f05f7d3133c14b1c477d051777b9af7884","identity":{"dev":"16777234","ino":"521753175","uid":"501","mode":"33152","size":"24700","mtimeNs":"1793571069121113856","ctimeNs":"1793571069121113856"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/analyze-saved-menu-setup-memory-01.mjs"}},{"name":"numerical-audit.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-setup-memory-numerical-audit-01.json","bytes":5493,"sha256":"d06ed4593397f0f82691a4daa4189a95908a55488680f804a8fa38a5d5f29964","identity":{"dev":"16777234","ino":"521753362","uid":"501","mode":"33152","size":"5493","mtimeNs":"1793571235783579836","ctimeNs":"1793571235783579836"}}},{"name":"verification.json","source":{"name":"saved-menu-setup-memory-verification-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-setup-memory-verification-01.json","bytes":13841,"sha256":"5244c3e0cd7af7ec63ac517d8dc4dfbee0048ec9549968a14ad05ddf27bb8a8e","identity":{"dev":"16777234","ino":"521753393","uid":"501","mode":"33152","size":"13841","mtimeNs":"1793571284236204615","ctimeNs":"1793571284236204615"}}},{"name":"source-review.json","source":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-setup-memory-source-review-01.json","bytes":9210,"sha256":"667091d544be2253ee38e16fb2ecaa505a3b7901d7068105ec9bb2877e3203f0","identity":{"dev":"16777234","ino":"521753495","uid":"501","mode":"33152","size":"9210","mtimeNs":"1793571436535708277","ctimeNs":"1793571436535708277"}}}],"rootAcceptedSourceReview":true,"rootFinalReview":{"referencesApplied":[{"name":"code-simplification","path":"/Users/taowang/.agents/skills/review/references/code-simplification.md","bytes":4631,"sha256":"874758398a2bca0c94a619d58aa752275d88344eb3edd8360c4bd6a3a4c01993"},{"name":"security-and-hardening","path":"/Users/taowang/.agents/skills/review/references/security-and-hardening.md","bytes":7685,"sha256":"08d9691925d4c4dfe4519ab9f6af14d3f062aa08c7a1d15dab1fd861b5607140"},{"name":"performance-optimization","path":"/Users/taowang/.agents/skills/review/references/performance-optimization.md","bytes":6484,"sha256":"d91b14088626b46b69c5e7388aabaf35badd8914bafe12625103a584c11c6bd9"}],"analyzerAndReportCurrentFindings":0,"productFindings":0,"publisherReview":"Fixed seven supplied work files plus own publisher source; preflight existing parent, absent new destination, exact input hash/full7 pins, clean pinned Git head, exclusive private writes, bounded directory iteration, independent close handling, source/copy rechecks, exact expected untracked inventory. No deletion, captured code import, resource sampling or original producer execution.","sourceReviewFullRead":true,"numericalAuditFullRead":true,"publisherFullyRead":true,"metadataPublicationOnly":true,"fullGoalComplete":false}}
const git = args => execFileSync('/usr/bin/git', args, { cwd: repo, timeout: 10000, maxBuffer: 65536 })
const cleanBefore = () => {
  assert.equal(git(['rev-parse', 'HEAD']).toString('utf8').trim(), evidenceCommit)
  assert.equal(git(['status', '--porcelain=v1', '--untracked-files=all']).length, 0)
}
cleanBefore()
const parent = directoryPin(dirname(target))
assert.equal(parent.uid, process.getuid()); assert.equal(parent.mode & 0o022, 0)
assert.throws(() => lstatSync(target), { code: 'ENOENT' })
const payloads = config.inputs.map(row => {
  assert.match(row.name, /^[a-z0-9][a-z0-9.-]{0,80}$/u)
  assert.equal(dirname(row.source.path), work)
  const file = checkedFile(row.source.path, 65536)
  assert.equal(file.bytes, row.source.bytes); assert.equal(file.sha256, row.source.sha256)
  assert.deepEqual(file.identity, row.source.identity)
  return { ...row, content: file.content }
})
const self = checkedFile(process.argv[1], 65536)
payloads.push({ name: 'publish.mjs', source: { path: process.argv[1], bytes: self.bytes, sha256: self.sha256, identity: self.identity }, content: self.content })
assert.equal(payloads.length, 8)
assert.equal(new Set(payloads.map(row => row.name)).size, payloads.length)
const data = name => JSON.parse(payloads.find(row => row.name === name).content.toString('utf8'))
const diagnosis = data('diagnosis.json'), audit = data('numerical-audit.json'), proof = data('verification.json')
assert.equal(diagnosis.evidenceCommit, evidenceCommit)
assert.equal(diagnosis.canonicalRecords.count, 84)
assert.equal(diagnosis.sampledPasses, 83); assert.equal(diagnosis.sampledRefusals, 1)
assert.equal(diagnosis.effects.fullGoalComplete, false)
assert.equal(audit.findings.numericalOrReportIssues.length, 0)
assert.equal(proof.originalNativeApiReturns.analysis.exit_code, 0)
assert.equal(proof.originalNativeApiReturns.syntaxCheck.exit_code, 0)
assert.equal(proof.analyzer.sha256, payloads.find(row => row.name === 'analyze.mjs').source.sha256)
assert.equal(config.rootAcceptedSourceReview, true)
cleanBefore()
assert.deepEqual(directoryPin(dirname(target)), parent)
assert.throws(() => lstatSync(target), { code: 'ENOENT' })
mkdirSync(target, { mode: 0o700 })
const root = directoryPin(target, true)
assert.equal(root.mode & 0o777, 0o700)
function saveLeaf(name, bytes) {
  assert.match(name, /^[A-Za-z0-9][A-Za-z0-9.-]{0,80}$/u)
  assert.ok(Buffer.isBuffer(bytes) && bytes.length <= 65536)
  assert.deepEqual(directoryPin(target, true), root)
  const path = join(target, name)
  assert.throws(() => lstatSync(path), { code: 'ENOENT' })
  const fd = openSync(path, 'wx', 0o600), errors = []
  let identity
  try { writeFileSync(fd, bytes); fsyncSync(fd); identity = full(fstatSync(fd, { bigint: true })) }
  catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Publication write and close failed', { cause: errors[0] })
  const saved = checkedFile(path, 65536)
  assert.ok(saved.content.equals(bytes)); assert.deepEqual(saved.identity, identity)
  assert.equal(Number(identity.mode) & 0o777, 0o600)
  assert.deepEqual(directoryPin(target, true), root)
  return { name, path, bytes: saved.bytes, sha256: saved.sha256, identity }
}
const copied = payloads.map(row => ({ ...saveLeaf(row.name, row.content), source: row.source }))
const manifestData = {
  schemaVersion: 1, kind: 'saved-full-setup-memory-diagnosis-manifest',
  issue: diagnosis.issue, evidenceCommit, root, payloadFiles: copied.length,
  payloadBytes: copied.reduce((sum, row) => sum + row.bytes, 0), files: copied, rootFinalReview: config.rootFinalReview,
  capturedCodeImported: false, originalProducerReplayed: false, liveResourceReads: 0,
  fixtureCreated: false, productOrLedgerChanged: false, fullGoalComplete: false,
}
const manifest = saveLeaf('manifest.json', Buffer.from(JSON.stringify(manifestData, null, 2) + '\n'))
const expectedSums = [...copied, manifest].sort((a, b) => a.name.localeCompare(b.name, 'en'))
  .map(row => row.sha256 + '  ' + row.name + '\n').join('')
const sums = saveLeaf('SHA256SUMS', Buffer.from(expectedSums))
const all = [...copied, manifest, sums]
const expectedNames = all.map(row => row.name).sort()
function boundedNames() {
  assert.deepEqual(directoryPin(target, true), root)
  const directory = opendirSync(target, { bufferSize: 1 }), names = [], errors = []
  try {
    for (;;) {
      const entry = directory.readSync()
      if (entry === null) break
      assert.ok(names.length < expectedNames.length, 'Unexpected publication entry')
      assert.ok(entry.isFile() && !entry.isSymbolicLink())
      names.push(entry.name)
    }
  } catch (error) { errors.push(error) }
  try { directory.closeSync() } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Directory read and close failed', { cause: errors[0] })
  assert.deepEqual(directoryPin(target, true), root)
  return names.sort()
}
assert.deepEqual(boundedNames(), expectedNames)
for (const row of all) {
  const file = checkedFile(row.path, 65536)
  assert.equal(file.sha256, row.sha256); assert.deepEqual(file.identity, row.identity)
}
for (const row of payloads) {
  const file = checkedFile(row.source.path, 65536)
  assert.equal(file.sha256, row.source.sha256); assert.deepEqual(file.identity, row.source.identity)
}
assert.deepEqual(directoryPin(dirname(target)), parent)
assert.equal(git(['rev-parse', 'HEAD']).toString('utf8').trim(), evidenceCommit)
const actualStatus = git(['status', '--porcelain=v1', '--untracked-files=all', '-z']).toString('utf8').split('\0').filter(Boolean).sort()
assert.deepEqual(actualStatus, all.map(row => '?? ' + relativeRoot + '/' + row.name).sort())
console.log(JSON.stringify({ target, root, payloadFiles: copied.length, files: all.map(({ source, ...row }) => row),
  gitFiles: all.length, gitBytes: all.reduce((sum, row) => sum + row.bytes, 0), manifest, sums,
  allSourcesAndCopiesMatched: true, savedDataOnly: true, fixtureCreated: false, fullGoalComplete: false }))
