import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const stage = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-reviewed-f25-views.noindex-dmBnmnCA'
const repo = '/Users/taowang/projects/tockteam'
const archive = path.join(stage, 'accepted-reviewed-f25-views')
const destination = path.join(repo, '.beads/reports/launcher-current-reviewed-f25-views')
const verificationName = 'launcher-current-reviewed-views-verification-01.json'
const expectedStage = { dev: '16777234', ino: '580837721', uid: '501', mode: '16832' }
const expectedArchiveHelperSha = '618902c445861f2c51f780768c0ce5a933192e713a31137aad720fe5e2ce05b5'
const expectedManifestSha = 'e8b9e186f854adcc503354c125eda3b2ff1c7f395b5e8082c4c8a91cc956ea42'
const expectedVerificationSha = '80bbc6480b60102ab89ec8bfa0d6a4fbc8eb4eee8890b5e14e330c99b9149e2e'
const expectedCaptures = new Map([
  ['reviewed-google-chrome.png', ['440543', '629a80408f9922dd99b75bca80d196693759b8494c4a24abc03bb947b1cb8b14']],
  ['reviewed-google-translate.png', ['478336', '7fec1f6d25866c1cad005c601c7a9bb8b42799bc816e5a76e205dc56b4e2296f']],
  ['reviewed-kill-process.png', ['444190', 'be9596c6588d44770530c4a865b4ef50ea4cc9316cd36764bf6571ea9599c95f']],
  ['reviewed-visual-studio-code-recent-projects.png', ['471445', 'c3c984c0d519ff5ecd4bb8edb6d97cf5b8b0cc6e3c01f0f6903a8d46fb690eea']],
])

function digest(bytes) { return createHash('sha256').update(bytes).digest('hex') }
function fileIdentity(stat) {
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
}
function readPinned(file, expected = {}) {
  assert.equal(path.resolve(file), file, `Require canonical path: ${file}`)
  assert.equal(fs.realpathSync(file), file, `Refuse symlink or noncanonical path: ${file}`)
  const before = fs.lstatSync(file, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.nlink === 1n, `Require single-link file: ${file}`)
  const beforeIdentity = fileIdentity(before)
  if (expected.identity) assert.deepEqual(beforeIdentity, expected.identity, `Identity changed: ${file}`)
  const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
  let bytes
  try {
    assert.deepEqual(fileIdentity(fs.fstatSync(fd, { bigint: true })), beforeIdentity)
    bytes = fs.readFileSync(fd)
    assert.deepEqual(fileIdentity(fs.fstatSync(fd, { bigint: true })), beforeIdentity)
  } finally { fs.closeSync(fd) }
  assert.deepEqual(fileIdentity(fs.lstatSync(file, { bigint: true })), beforeIdentity)
  const sha256 = digest(bytes)
  if (expected.bytes !== undefined) assert.equal(bytes.length, expected.bytes, `Size changed: ${file}`)
  if (expected.sha256 !== undefined) assert.equal(sha256, expected.sha256, `Hash changed: ${file}`)
  return { path: file, bytes: bytes.length, sha256, identity: beforeIdentity, data: bytes }
}
function writeExclusive(file, bytes) {
  const fd = fs.openSync(file, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, 0o600)
  try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd) } finally { fs.closeSync(fd) }
  const written = readPinned(file, { bytes: bytes.length, sha256: digest(bytes) })
  return { bytes: written.bytes, sha256: written.sha256 }
}
function copyPinned(source, target, expected) {
  const original = readPinned(source, expected)
  const written = writeExclusive(target, original.data)
  assert.deepEqual([written.bytes, written.sha256], [original.bytes, original.sha256])
  return { sourcePath: source, archivePath: path.basename(target), encoding: 'identity', bytes: original.bytes,
    sha256: original.sha256, sourceIdentity: original.identity }
}
function jsonFile(file, expected = {}) {
  const row = readPinned(file, expected)
  return { row, value: JSON.parse(row.data.toString('utf8')) }
}
function encode(value) { return Buffer.from(JSON.stringify(value, null, 2) + '\n') }

const args = process.argv.slice(2)
assert.equal(args.length, 3, 'Usage: node publish-views.mjs <archive-manifest-sha256> <retirement-sha256> <archive-helper-sha256>')
const [manifestSha, retirementSha, helperSha] = args
for (const value of args) assert.match(value, /^[a-f0-9]{64}$/u)
assert.equal(manifestSha, expectedManifestSha, 'Archive manifest must match the Root-reviewed immutable archive')
assert.equal(helperSha, expectedArchiveHelperSha, 'Archive helper must match Root-reviewed current version')
assert.equal(fs.realpathSync(stage), stage)
const stageStat = fs.lstatSync(stage, { bigint: true })
assert.deepEqual(Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stageStat[key])])), expectedStage)
assert.equal(fs.realpathSync(archive), archive)
assert.equal(fs.realpathSync(path.dirname(destination)), path.dirname(destination))
assert.throws(() => fs.lstatSync(destination), { code: 'ENOENT' }, 'Publication destination must be absent')

const manifestFile = path.join(archive, 'archive-manifest.json')
const retirementFile = path.join(archive, 'retirement.json')
const { row: manifestPin, value: manifest } = jsonFile(manifestFile, { sha256: manifestSha })
const { row: retirementPin, value: retirement } = jsonFile(retirementFile, { sha256: retirementSha })
assert.equal(manifest.schema, 'launcher-reviewed-f25-views-archive/v1')
assert.equal(manifest.archiveIdentity.uid, '501')
assert.equal(manifest.archiveIdentity.mode, '16832')
const archiveStat = fs.lstatSync(archive, { bigint: true })
assert.deepEqual(Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(archiveStat[key])])), manifest.archiveIdentity)
assert.deepEqual([manifest.head, manifest.signedProduct, manifest.wholeGoalComplete],
  ['add30a15fa6973fcf3d9ccc140a3e88aed784ca4', 'f25c66a94cc73bd803dc31f2edf862e6cdeb0241', false])
assert.equal(manifest.verification.sha256, expectedVerificationSha)
assert.deepEqual([manifest.childWitnesses, manifest.captureCount, manifest.actors, manifest.protectedFiles,
  manifest.profile.preservedEntries, manifest.wholeGoalComplete], [4, 4, 154, 16635, 1621, false])
assert.equal(retirement.schema, 'launcher-reviewed-f25-views-retirement/v1')
assert.deepEqual([retirement.verificationSha256, retirement.archiveManifestSha256, retirement.actorsAbsent,
  retirement.protectedFilesUnchanged, retirement.profileEntriesPreservedBeforeRetirement, retirement.captures,
  retirement.retired, retirement.wholeGoalComplete], [expectedVerificationSha, manifestSha, 154, 16635, 1621, 4, true, false])
assert.equal(retirement.rootsRemoved.length, 2)
assert.deepEqual(retirement.rootsRemoved.slice().sort(), manifest.roots.map(root => root.path).sort())
assert.equal(retirement.transitionRemovedWithConsumerRoot, manifest.transition.path)
assert.deepEqual(retirement.limitations, manifest.limitations)

const sourceVerification = path.join(stage, verificationName)
const { row: verificationPin, value: verification } = jsonFile(sourceVerification, { sha256: expectedVerificationSha })
assert.deepEqual([verification.head, verification.signedProduct, verification.wholeGoalComplete,
  verification.appAndSupervisorStopped, verification.strictWorkerPassed, verification.childWitnessCount,
  verification.childCensus.totalUniqueActorIdentities, verification.allObservedIdentitiesAbsent],
  ['add30a15fa6973fcf3d9ccc140a3e88aed784ca4', 'f25c66a94cc73bd803dc31f2edf862e6cdeb0241', false, true, true, 4, 154, true])
assert.deepEqual(new Map(verification.captures.map(capture => [capture.file, [String(capture.bytes), capture.sha256]])), expectedCaptures)
assert.equal(manifest.files.length, 28)
const manifestFiles = manifest.files
const names = manifestFiles.map(file => file.file)
assert.equal(new Set(names).size, names.length)
for (const captureName of expectedCaptures.keys()) assert.ok(names.includes(captureName), `Missing captured image ${captureName}`)
for (const record of manifestFiles) {
  assert.match(record.file, /^[a-zA-Z0-9.-]+$/u)
  assert.equal(typeof record.source, 'string')
  assert.ok(record.sourceIdentity && record.archivePin?.identity, `Missing source/archive identity: ${record.file}`)
  assert.equal(record.archivePin.bytes, record.bytes)
  assert.equal(record.archivePin.sha256, record.sha256)
}
const archivedJson = name => {
  const pin = manifestFiles.find(file => file.file === name)
  assert.ok(pin, `Archive does not pin ${name}`)
  return JSON.parse(readPinned(path.join(archive, name),
    { bytes: pin.bytes, sha256: pin.sha256, identity: pin.archivePin.identity }).data.toString('utf8'))
}
const app = archivedJson('app.json')
const supervisor = archivedJson('supervisor.json')
assert.deepEqual([app.checksPassed, app.cleanupPassed, app.errors.length, app.failedRequests.length,
  app.securityAgentAppeared, app.reviewedInstalled.rows.length, app.reviewedInstalled.search.length,
  app.reviewedInstalled.views.length, app.reviewedInstalled.childWitnesses.length, app.captures.length],
  [true, true, 0, 0, false, 12, 12, 4, 4, 4])
assert.deepEqual(new Map(app.captures.map(capture => [capture.file, [String(capture.bytes), capture.sha256]])), expectedCaptures)
const vscodeCapture = app.captures.find(capture => capture.file === 'reviewed-visual-studio-code-recent-projects.png')
assert.ok(vscodeCapture.state.text.includes('Failed to fetch latest data'))
assert.ok(vscodeCapture.state.text.includes('Application lookup is no longer current'))
assert.equal(app.sessions.length, 1)
assert.deepEqual([app.sessions[0].normalExit.code, app.sessions[0].normalExit.signal,
  app.sessions[0].focus.focusedWindowCount, app.sessions[0].afterReviewedInstalled.focusedWindowCount,
  app.privateInstallation.removal.profilePreserved.entries], [0, null, 0, 0, 1621])
assert.deepEqual([supervisor.closeResult.code, supervisor.closeResult.signal, supervisor.stopped,
  supervisor.verificationProcessComplete, supervisor.systemInstallation], [0, null, true, true, false])
const archivedNames = fs.readdirSync(archive).sort()
assert.deepEqual(archivedNames, [...names, 'archive-manifest.json', 'retirement.json'].sort(), 'Unexpected archive entries')

fs.mkdirSync(destination, { mode: 0o700 })
const artifactRows = []
for (const record of manifestFiles) {
  const source = path.join(archive, record.file)
  const publishedName = record.file === 'verification.json' ? 'proof-verification.json' : record.file
  const copied = copyPinned(source, path.join(destination, publishedName),
    { bytes: record.bytes, sha256: record.sha256, identity: record.archivePin.identity })
  artifactRows.push({ ...copied, sourcePath: record.source, sourceIdentity: record.sourceIdentity,
    archivedIdentity: record.archivePin.identity })
}
for (const [name, source, expected] of [
  ['archive-manifest.json', manifestFile, { bytes: manifestPin.bytes, sha256: manifestSha }],
  ['retirement.json', retirementFile, { bytes: retirementPin.bytes, sha256: retirementSha }],
]) artifactRows.push(copyPinned(source, path.join(destination, name), expected))
const helperSources = [
  ['publish-views.mjs', import.meta.filename],
  ['archive-retire.mjs', path.join(stage, 'archive-retire.mjs'), expectedArchiveHelperSha],
  ['archive-retire-original-63031.mjs', path.join(stage, 'archive-retire-original-63031.mjs')],
  ['archive-retire-10363.mjs', path.join(stage, 'archive-retire-10363.mjs')],
  ['archive-retire-67820.mjs', path.join(stage, 'archive-retire-67820.mjs')],
  ['archive-retire-78897.mjs', path.join(stage, 'archive-retire-78897.mjs')],
]
for (const [name, source, expectedSha] of helperSources) {
  const expected = expectedSha ? { sha256: expectedSha } : {}
  const copied = copyPinned(source, path.join(destination, name), expected)
  artifactRows.push({ ...copied, archivePath: name, category: 'archive-tooling' })
}

const report = `# Reviewed f25 Catalog Views\n\nConfirmed product findings: **0**. Six tooling findings were fixed; all three review references were applied. Run 33392 completed successfully with four controlled catalog views and 12 result rows. Four captured images were inspected. Signed product revision: ${manifest.signedProduct}. Harness source revision: ${manifest.head}.\n\nThe run retired 154 recorded actor identities and preserved all 16,635 protected files and 1,621 profile entries. Focus checks were 0/0, and no SecurityAgent appeared. The signed source package remains unchanged; the disposable installed copy was removed. The four captures are included with their original hashes.\n\nThe Visual Studio Code recent-projects view showed “Failed to fetch latest data” and “Application lookup is no longer current.” This is the expected guarded native-lookup denial; it is not a real application lookup or launch. No account action, global input effect, or successful native effect is claimed. This evidence does not complete the whole goal.\n\nFour archive-only helper attempts failed before creating files or removing roots: 63031 used a capture-path field not present in the app capture rows; 10363 required a private mode on a shared cache parent; 67820 rejected private-profile dependency symlinks; 78897 rejected a legitimate protected-source hardlink. The corrected archive and retirement completed afterward. These were tooling failures, separate from the successful run 33392.\n\n1. **P2 — Fixed:** Capture path lookup in archive-retire-original-63031.mjs blocked export; the corrected helper uses the verified capture pin.\n2. **P2 — Fixed:** Cache-parent mode in archive-retire-10363.mjs blocked export; parent identity is checked without requiring private mode.\n3. **P2 — Fixed:** Link inventory in archive-retire-67820.mjs rejected normal profile dependencies; links are sealed without traversal.\n4. **P2 — Fixed:** Protected-source reading in archive-retire-78897.mjs rejected a valid hardlink; the producer’s read-only fingerprint helper is reused.\n5. **P2 — Fixed Before Execution:** publish-views.mjs treated the view array as a count; it now checks its length.\n6. **P2 — Fixed Before Execution:** publish-views.mjs reused verification.json for two records, which would block publication; the original receipt is copied as proof-verification.json.\n`
const reportRow = writeExclusive(path.join(destination, 'report.md'), Buffer.from(report))
const verificationIndex = {
  schema: 'launcher-current-reviewed-f25-views-publication/v1',
  source: { stage, archive, manifestSha256: manifestSha, retirementSha256: retirementSha,
    proofVerificationPath: verificationName, publishedProofVerificationPath: 'proof-verification.json', proofVerificationBytes: verificationPin.bytes, proofVerificationSha256: verificationPin.sha256,
    harnessSourceRevision: manifest.head, signedProductRevision: manifest.signedProduct, wholeGoalComplete: false },
  result: { runId: 33392, exitCode: 0, controlledViews: 4, resultRows: 12, inspectedCaptures: 4,
    actorsRetired: retirement.actorsAbsent, protectedFilesUnchanged: retirement.protectedFilesUnchanged,
    profileEntriesPreserved: retirement.profileEntriesPreservedBeforeRetirement, focusChecks: [0, 0], securityAgentAppeared: false,
    confirmedProductFindings: 0, accountActions: false, globalInputEffects: false, successfulNativeEffect: false,
    limitation: 'VS Code recent-projects showed the expected guarded lookup denial; this is not a real native app lookup or launch.' },
  archiveToolingFailures: [
    { helper: 'archive-retire-original-63031.mjs', phase: 'before archive writes', cause: 'Used a capture path field absent from app capture rows.' },
    { helper: 'archive-retire-10363.mjs', phase: 'before archive writes', cause: 'Required private mode on a shared cache parent.' },
    { helper: 'archive-retire-67820.mjs', phase: 'before archive writes', cause: 'Rejected private-profile dependency symlinks instead of inventorying link text.' },
    { helper: 'archive-retire-78897.mjs', phase: 'before archive writes', cause: 'Rejected a legitimate protected-source hardlink instead of using the producer read-only fingerprint helper.' },
  ],
  report: { archivePath: 'report.md', bytes: reportRow.bytes, sha256: reportRow.sha256 },
  artifacts: artifactRows,
  copiedArtifactCount: artifactRows.length,
  manifestSelfHashExcluded: true,
}
const indexBytes = encode(verificationIndex)
const indexRow = writeExclusive(path.join(destination, 'verification.json'), indexBytes)
const rereadIndex = readPinned(path.join(destination, 'verification.json'), indexRow)
assert.deepEqual(JSON.parse(rereadIndex.data.toString('utf8')), verificationIndex)
for (const record of artifactRows) {
  const copied = readPinned(path.join(destination, record.archivePath), { bytes: record.bytes, sha256: record.sha256 })
  assert.equal(copied.sha256, record.sha256)
}
assert.deepEqual(fs.readdirSync(destination).sort(),
  [...artifactRows.map(row => row.archivePath), 'report.md', 'verification.json'].sort(),
  'Publication directory contains an unexpected entry')
console.log(JSON.stringify({ destination, manifestSha256: manifestSha, retirementSha256: retirementSha,
  archiveHelperSha256: expectedArchiveHelperSha, artifacts: artifactRows.length, reportSha256: reportRow.sha256,
  verificationSha256: indexRow.sha256, wholeGoalComplete: false }))
