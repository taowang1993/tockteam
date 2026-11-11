import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const stage = import.meta.dirname
const expectedStage = { dev: '16777234', ino: '582089327', uid: '501', mode: '16832' }
const targetByScene = {
  guards: 'launcher-current-reviewed-f25-guards',
  color: 'launcher-current-reviewed-f25-color',
  bundled: 'launcher-current-bundled-f25',
}
const schemaByScene = {
  guards: 'launcher-reviewed-f25-guards-archive/v1',
  color: 'launcher-reviewed-f25-color-archive/v1',
}
const expectedHead = 'add30a15fa6973fcf3d9ccc140a3e88aed784ca4'
const expectedProduct = 'f25c66a94cc73bd803dc31f2edf862e6cdeb0241'
const fileFlags = fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const encode = value => Buffer.from(JSON.stringify(value, null, 2) + '\n')
const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const dirIdentity = pathName => {
  assert.equal(fs.realpathSync(pathName), pathName, `Require canonical directory: ${pathName}`)
  const stat = fs.lstatSync(pathName, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink(), `Require directory: ${pathName}`)
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
}
function readPinned(file, expected = {}, maxBytes = 512 * 1024 * 1024) {
  assert.ok(typeof file === 'string' && path.resolve(file) === file, `Require canonical absolute path: ${file}`)
  assert.equal(fs.realpathSync(file), file, `Refuse symlink or noncanonical path: ${file}`)
  const before = fs.lstatSync(file, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.nlink === 1n, `Require single-link regular file: ${file}`)
  assert.ok(before.size <= BigInt(maxBytes), `File exceeds read bound: ${file}`)
  const beforeIdentity = identity(before)
  if (expected.identity) assert.deepEqual(beforeIdentity, expected.identity, `File identity changed: ${file}`)
  const fd = fs.openSync(file, fileFlags)
  let bytes
  try {
    assert.deepEqual(identity(fs.fstatSync(fd, { bigint: true })), beforeIdentity, `File changed before read: ${file}`)
    bytes = fs.readFileSync(fd)
    assert.ok(bytes.length <= maxBytes, `File exceeds read bound: ${file}`)
    assert.deepEqual(identity(fs.fstatSync(fd, { bigint: true })), beforeIdentity, `File changed during read: ${file}`)
  } finally { fs.closeSync(fd) }
  assert.deepEqual(identity(fs.lstatSync(file, { bigint: true })), beforeIdentity, `File changed after read: ${file}`)
  const sha256 = digest(bytes)
  if (expected.bytes !== undefined) assert.equal(bytes.length, expected.bytes, `File size changed: ${file}`)
  if (expected.sha256 !== undefined) assert.equal(sha256, expected.sha256, `File hash changed: ${file}`)
  return { path: file, bytes: bytes.length, sha256, identity: beforeIdentity, data: bytes }
}
function writeExclusive(file, bytes) {
  const fd = fs.openSync(file, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, 0o600)
  try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd) } finally { fs.closeSync(fd) }
  const row = readPinned(file, { bytes: bytes.length, sha256: digest(bytes) })
  return { bytes: row.bytes, sha256: row.sha256, identity: row.identity }
}
function jsonPinned(file, expected = {}) {
  const row = readPinned(file, expected)
  return { row, value: JSON.parse(row.data.toString('utf8')) }
}
const requirePin = (row, label) => {
  assert.ok(row && typeof row.path === 'string' && path.resolve(row.path) === row.path, `${label}: missing canonical path`)
  assert.ok(Number.isSafeInteger(row.bytes) && row.bytes >= 0, `${label}: invalid byte count`)
  assert.match(row.sha256 ?? '', /^[a-f0-9]{64}$/u, `${label}: invalid SHA-256`)
  assert.ok(row.identity && ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].every(key => typeof row.identity[key] === 'string'), `${label}: invalid identity`)
}
const args = process.argv.slice(2)
assert.equal(args.length, 1, 'Usage: node publish-archives.mjs <root-reviewed-plan.json>')
const planFile = args[0]
assert.ok(path.resolve(planFile) === planFile, 'Plan path must be canonical and absolute')
const planRow = readPinned(planFile, {}, 2 * 1024 * 1024)
const plan = JSON.parse(planRow.data.toString('utf8'))
assert.equal(plan.schema, 'launcher-current-reviewed-f25-publication-plan/v1')
assert.ok(Object.hasOwn(targetByScene, plan.scene), 'Unknown scene')
assert.equal(plan.targetBasename, targetByScene[plan.scene], 'Target basename is not allowed for this scene')
assert.deepEqual(plan.productRevision, { head: expectedHead, signedProduct: expectedProduct })
assert.equal(plan.productFindings, 0, 'Keep confirmed product findings numeric and explicit')
assert.ok(Array.isArray(plan.toolingFixes), 'Tooling fixes must be listed separately from product findings')
assert.ok(typeof plan.reportText === 'string' && Buffer.byteLength(plan.reportText) > 0 && Buffer.byteLength(plan.reportText) <= 2 * 1024 * 1024)
assert.match(plan.archiveManifestSha256 ?? '', /^[a-f0-9]{64}$/u)
assert.match(plan.retirementSha256 ?? '', /^[a-f0-9]{64}$/u)
assert.match(plan.proofVerificationSha256 ?? '', /^[a-f0-9]{64}$/u)
assert.ok(typeof plan.sourceArchive === 'string' && path.resolve(plan.sourceArchive) === plan.sourceArchive)
assert.ok(plan.sourceArchive.startsWith(work + '/'), 'Source archive is outside the expected work tree')
if (plan.scene === 'guards') assert.ok(plan.sourceArchive.endsWith('/launcher-current-reviewed-f25-guards-archive.noindex-final-01/accepted-reviewed-f25-guards'))
if (plan.scene === 'color') assert.ok(plan.sourceArchive.endsWith('/launcher-current-reviewed-f25-color-archive.noindex-_qf38q4w/accepted-reviewed-f25-color'))
if (plan.scene === 'bundled') assert.match(path.basename(plan.sourceArchive), /^accepted-[A-Za-z0-9-]*bundled[A-Za-z0-9-]*$/u)
assert.equal(fs.realpathSync(stage), stage)
assert.deepEqual(dirIdentity(stage), expectedStage, 'Publisher stage identity changed')
const destinationParent = path.join(repo, '.beads/reports')
assert.equal(fs.realpathSync(destinationParent), destinationParent)
const destination = path.join(destinationParent, plan.targetBasename)
assert.throws(() => fs.lstatSync(destination), { code: 'ENOENT' }, 'Publication destination must be absent')
const destinationParentIdentity = dirIdentity(destinationParent)
const targetStat = fs.lstatSync(destinationParent, { bigint: true })
assert.equal(String(targetStat.dev), expectedStage.dev, 'Private staging and target must share a filesystem for atomic promotion')

const archive = plan.sourceArchive
assert.equal(fs.realpathSync(archive), archive)
const manifestFile = path.join(archive, 'archive-manifest.json')
const retirementFile = path.join(archive, 'retirement.json')
const { row: manifestPin, value: manifest } = jsonPinned(manifestFile, { sha256: plan.archiveManifestSha256 })
const { row: retirementPin, value: retirement } = jsonPinned(retirementFile, { sha256: plan.retirementSha256 })
if (plan.scene === 'bundled') assert.match(manifest.schema ?? '', /^launcher-[A-Za-z0-9-]*bundled[A-Za-z0-9-]*-archive\/v1$/u)
else assert.equal(manifest.schema, schemaByScene[plan.scene])
assert.deepEqual([manifest.head ?? manifest.sourceRevision, manifest.signedProduct, manifest.wholeGoalComplete], [expectedHead, expectedProduct, false])
assert.equal(manifest.verification?.sha256, plan.proofVerificationSha256)
assert.equal(manifest.archiveIdentity.uid, '501')
assert.equal(manifest.archiveIdentity.mode, '16832')
assert.deepEqual(dirIdentity(archive), Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(manifest.archiveIdentity[key])])))
assert.equal(retirement.schema, manifest.schema.replace('-archive/', '-retirement/'))
assert.deepEqual([retirement.verificationSha256, retirement.archiveManifestSha256, retirement.retired, retirement.wholeGoalComplete],
  [plan.proofVerificationSha256, plan.archiveManifestSha256, true, false])
assert.deepEqual(retirement.limitations, manifest.limitations)
assert.ok(Array.isArray(manifest.roots) && manifest.roots.length === 2, 'Expect exactly the two verification roots')
assert.deepEqual(retirement.rootsRemoved.slice().sort(), manifest.roots.map(root => root.path).sort())
assert.equal(retirement.transitionRemovedWithConsumerRoot, manifest.transition.path)
for (const removed of retirement.rootsRemoved) {
  assert.ok(typeof removed === 'string' && path.resolve(removed) === removed && removed.startsWith(path.join(repo, '.cache') + '/'))
  assert.throws(() => fs.lstatSync(removed), { code: 'ENOENT' }, `Retired root still exists: ${removed}`)
}
assert.throws(() => fs.lstatSync(retirement.transitionRemovedWithConsumerRoot), { code: 'ENOENT' }, 'Retired consumer transition still exists')
assert.deepEqual([retirement.protectedFilesUnchanged, manifest.protectedFiles], [manifest.protectedFiles, manifest.protectedFiles])
assert.equal(retirement.actorsAbsent, manifest.actors ?? manifest.actorIdentitiesAbsent)
assert.equal(retirement.profileEntriesPreservedBeforeRetirement, manifest.profile?.preservedEntries ?? manifest.profile?.entries)

assert.ok(Array.isArray(manifest.files) && manifest.files.length > 0)
const names = manifest.files.map(row => row.file)
assert.equal(new Set(names).size, names.length, 'Archive file names must be unique')
for (const record of manifest.files) {
  assert.match(record.file, /^[a-zA-Z0-9.-]+$/u)
  assert.ok(typeof record.source === 'string' && path.resolve(record.source) === record.source)
  assert.ok(record.sourceIdentity && record.archivePin?.identity, `Missing recorded identities: ${record.file}`)
  assert.deepEqual([record.archivePin.bytes, record.archivePin.sha256], [record.bytes, record.sha256])
  requirePin({ path: path.join(archive, record.file), bytes: record.bytes, sha256: record.sha256,
    identity: record.archivePin.identity }, `archive ${record.file}`)
  readPinned(path.join(archive, record.file), {bytes:record.bytes,sha256:record.sha256,identity:record.archivePin.identity})
}
assert.deepEqual(fs.readdirSync(archive).sort(), [...names, 'archive-manifest.json', 'retirement.json'].sort(), 'Unexpected archive entries')
const proofRecord = manifest.files.find(row => row.file === 'verification.json')
assert.ok(proofRecord, 'Archive does not include its raw verification proof')
assert.deepEqual([proofRecord.source, proofRecord.bytes, proofRecord.sha256], [manifest.verification.path, manifest.verification.bytes, plan.proofVerificationSha256])
const proofFile = readPinned(path.join(archive, proofRecord.file), {
  bytes: proofRecord.bytes, sha256: proofRecord.sha256, identity: proofRecord.archivePin.identity,
})
const proof = JSON.parse(proofFile.data.toString('utf8'))
assert.deepEqual([proof.head ?? proof.sourceRevision, proof.signedProduct, proof.wholeGoalComplete], [expectedHead, expectedProduct, false])
assert.deepEqual([proof.scope.sha256, proof.closure.sha256, proof.terminal.sha256, proof.consumer.sha256],
  [manifest.files.find(row => row.file === 'scope.json')?.sha256,
    manifest.files.find(row => row.file === 'closure.json')?.sha256,
    manifest.files.find(row => row.file === 'supervisor.json')?.sha256,
    manifest.files.find(row => row.file === 'app.json')?.sha256])
const appRecord = manifest.files.find(row => row.file === 'app.json')
const supervisorRecord = manifest.files.find(row => row.file === 'supervisor.json')
assert.ok(appRecord && supervisorRecord, 'Archive must preserve raw app and supervisor JSON')
const appFile = readPinned(path.join(archive, appRecord.file), { bytes: appRecord.bytes, sha256: appRecord.sha256, identity: appRecord.archivePin.identity })
const supervisorFile = readPinned(path.join(archive, supervisorRecord.file), { bytes: supervisorRecord.bytes, sha256: supervisorRecord.sha256, identity: supervisorRecord.archivePin.identity })
const app = JSON.parse(appFile.data.toString('utf8'))
const supervisor = JSON.parse(supervisorFile.data.toString('utf8'))
assert.equal(app.checksPassed, true); assert.equal(app.cleanupPassed, true)
assert.ok(Array.isArray(app.errors) && Array.isArray(app.failedRequests))
assert.equal(supervisor.stopped, true); assert.equal(supervisor.verificationProcessComplete, true)
assert.deepEqual([app.root, supervisor.consumerRoot], [proof.profileRoot, proof.profileRoot])
assert.ok(Array.isArray(supervisor.observedProcesses))
if (Array.isArray(app.processTree)) assert.ok(app.processTree.length >= 0)
const readerRecord = manifest.files.find(row => /(?:recovery|readback|reader)/iu.test(row.file)) ?? null
if (plan.readerStatus !== undefined) assert.ok(plan.readerStatus && typeof plan.readerStatus === 'object', 'Reader status must remain a raw object')

const helpers = plan.extraHelpers ?? []
assert.ok(Array.isArray(helpers))
const helperNames = new Set(['publish-archives.mjs', 'archive-manifest.json', 'retirement.json', 'report.md', 'verification.json', 'publication-plan.json'])
for (const helper of helpers) {
  assert.match(helper.basename ?? '', /^[a-zA-Z0-9.-]+$/u)
  assert.notEqual(helper.basename, 'proof-verification.json')
  assert.ok(!helperNames.has(helper.basename), `Reserved or duplicate publication name: ${helper.basename}`)
  helperNames.add(helper.basename)
  requirePin(helper.sourcePin, `helper ${helper.basename}`)
  readPinned(helper.sourcePin.path, helper.sourcePin)
}
for (const record of manifest.files) {
  const publishedName = record.file === 'verification.json' ? 'proof-verification.json' : record.file
  assert.ok(!helperNames.has(publishedName), `Publication name collision: ${publishedName}`)
  helperNames.add(publishedName)
}

// All source hashes, identities, raw proofs, retirement roots, and target absence are validated before staging output.
const pending = fs.mkdtempSync(path.join(stage, `.publish-${plan.scene}-`))
fs.chmodSync(pending, 0o700)
const artifacts = []
function copyBytes(basename, source, bytes, sha256, sourceIdentity, data, archiveIdentity = undefined) {
  const destinationName = path.join(pending, basename)
  const written = writeExclusive(destinationName, data)
  assert.deepEqual([written.bytes, written.sha256], [bytes, sha256])
  artifacts.push({ file: basename, sourcePath: source, sourceIdentity, ...(archiveIdentity ? { archiveIdentity } : {}), publishedIdentity: written.identity, bytes, sha256 })
}
for (const record of manifest.files) {
  const source = path.join(archive, record.file)
  const original = readPinned(source, { bytes: record.bytes, sha256: record.sha256, identity: record.archivePin.identity })
  const publishedName = record.file === 'verification.json' ? 'proof-verification.json' : record.file
  copyBytes(publishedName, record.source, original.bytes, original.sha256, record.sourceIdentity, original.data, record.archivePin.identity)
}
copyBytes('archive-manifest.json', manifestFile, manifestPin.bytes, manifestPin.sha256, manifestPin.identity, manifestPin.data)
copyBytes('retirement.json', retirementFile, retirementPin.bytes, retirementPin.sha256, retirementPin.identity, retirementPin.data)
copyBytes('publication-plan.json', planFile, planRow.bytes, planRow.sha256, planRow.identity, planRow.data)
const self = readPinned(import.meta.filename)
copyBytes('publish-archives.mjs', import.meta.filename, self.bytes, self.sha256, self.identity, self.data)
for (const helper of helpers) {
  const source = readPinned(helper.sourcePin.path, helper.sourcePin)
  copyBytes(helper.basename, helper.sourcePin.path, source.bytes, source.sha256, source.identity, source.data)
}
const reportBytes = Buffer.from(plan.reportText, 'utf8')
const reportPin = writeExclusive(path.join(pending, 'report.md'), reportBytes)
const rawOriginalOuter = Object.hasOwn(proof, 'originalOuter') ? proof.originalOuter : undefined
const index = {
  schema: 'launcher-current-reviewed-f25-publication/v1',
  scene: plan.scene,
  targetBasename: plan.targetBasename,
  source: {
    archivePath: archive,
    archiveManifestPath: manifestFile,
    archiveManifestBytes: manifestPin.bytes,
    archiveManifestSha256: manifestPin.sha256,
    archiveManifestIdentity: manifestPin.identity,
    retirementPath: retirementFile,
    retirementBytes: retirementPin.bytes,
    retirementSha256: retirementPin.sha256,
    retirementIdentity: retirementPin.identity,
    proofVerificationPath: proofRecord.source,
    publishedProofVerificationPath: 'proof-verification.json',
    proofVerificationBytes: proofFile.bytes,
    proofVerificationSha256: proofFile.sha256,
    proofVerificationSourceIdentity: proofRecord.sourceIdentity,
  },
  product: {
    head: proof.head ?? proof.sourceRevision,
    signedProduct: proof.signedProduct,
    wholeGoalComplete: false,
    confirmedProductFindings: 0,
    toolingFixes: plan.toolingFixes,
  },
  rawEvidence: {
    app: {
      archivePath: appRecord.source,
      archiveIdentity: appRecord.archivePin.identity,
      publishedPath: 'app.json',
      checksPassed: app.checksPassed,
      cleanupPassed: app.cleanupPassed,
      errors: app.errors,
      failedRequests: app.failedRequests,
      remainingOwned: app.remainingOwned,
      changedProtectedFiles: app.changedProtectedFiles,
      sessions: (app.sessions ?? []).map(session => ({ normalExit: session.normalExit ?? null })),
      processTreeCount: Array.isArray(app.processTree) ? app.processTree.length : null,
    },
    supervisor: {
      archivePath: supervisorRecord.source,
      archiveIdentity: supervisorRecord.archivePin.identity,
      publishedPath: 'supervisor.json',
      closeResult: supervisor.closeResult,
      stopped: supervisor.stopped,
      verificationProcessComplete: supervisor.verificationProcessComplete,
      observedProcessCount: supervisor.observedProcesses.length,
    },
    childCensus: proof.childCensus ?? {appChildWitnesses: proof.childWitnessCount, supervisorChildSamples: proof.sampledChildCount, totalUniqueActorIdentities: proof.totalUniqueActorIdentities},
    rootsRemoved: retirement.rootsRemoved,
    protectedFilesUnchanged: retirement.protectedFilesUnchanged,
    profileEntriesPreserved: retirement.profileEntriesPreservedBeforeRetirement ?? null,
    ...(rawOriginalOuter === undefined ? {} : { originalOuter: rawOriginalOuter }),
    ...(readerRecord ? { readerArtifact: { archivePath: readerRecord.source, sourceIdentity: readerRecord.sourceIdentity, file: readerRecord.file, sha256: readerRecord.sha256 } } : {}),
    ...(plan.readerStatus === undefined ? {} : { readerStatus: plan.readerStatus }),
  },
  limitations: manifest.limitations,
  report: { file: 'report.md', bytes: reportPin.bytes, sha256: reportPin.sha256 },
  artifacts,
  manifestAndRetirementIncluded: true,
  wholeGoalComplete: false,
}
const indexBytes = encode(index)
const indexPin = writeExclusive(path.join(pending, 'verification.json'), indexBytes)
const expectedEntries = [...artifacts.map(row => row.file), 'report.md', 'verification.json'].sort()
assert.deepEqual(fs.readdirSync(pending).sort(), expectedEntries, 'Private publication stage contains unexpected entries')
for (const artifact of artifacts) readPinned(path.join(pending, artifact.file), { bytes: artifact.bytes, sha256: artifact.sha256, identity: artifact.publishedIdentity })
const rereadIndex = jsonPinned(path.join(pending, 'verification.json'), { bytes: indexPin.bytes, sha256: indexPin.sha256 })
assert.deepEqual(rereadIndex.value, index)
assert.deepEqual(dirIdentity(destinationParent), destinationParentIdentity, 'Target parent changed while staging')
assert.throws(() => fs.lstatSync(destination), { code: 'ENOENT' }, 'Publication destination appeared before promotion')
fs.renameSync(pending, destination)
assert.equal(fs.realpathSync(destination), destination)
const promotedIdentity = dirIdentity(destination)
assert.deepEqual([promotedIdentity.dev, promotedIdentity.uid, promotedIdentity.mode], [expectedStage.dev, expectedStage.uid, expectedStage.mode])
assert.deepEqual(fs.readdirSync(destination).sort(), expectedEntries)
console.log(JSON.stringify({ scene: plan.scene, destination, artifacts: artifacts.length, reportSha256: reportPin.sha256,
  publicationIndexSha256: indexPin.sha256, confirmedProductFindings: 0, wholeGoalComplete: false }))
