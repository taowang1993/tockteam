import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, fstatSync, lstatSync, openSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

const repo = '/Users/taowang/projects/tockteam'
const archive = `${repo}/.beads/reports/2026-10-31-raycast-compatibility-build-ledger-fence`
const outerReportPath = `${repo}/.beads/reports/2026-10-31-raycast-compatibility-build-ledger-fence.md`
const maxBytes = 4 * 1024 * 1024
const expected = Object.freeze({
  repositoryHead: '106248fdba198e6ab7877718388cd0f6353cc4a1',
  currentLedgerSha256: '62864549aa53b00208638caed39d4ab05f18599fc437b9b352ebf9735e9c21cb',
  currentChecksSha256: 'f22f687862b228dbc8dcaaaf4b5d44b8c0b3eb19c6240d187de4e986568f8f77',
  outerReportSha256: 'e002fe15d7498b008eba2daebfb3a61f52cccd76d382d75cb5de58b22615bb5f',
  v1DriverSha256: 'c219e9acabce82d3a7afba5131ede350e84bc6d7af2b47052d9ecef6a20efc02',
  v1SupervisorSha256: '5732c2a2c956516ba5e4ea4ac42239b7ef477d10c322d9b22aedcfd829bd4649',
  v2DriverSha256: '1752a596c057350b8ef426f29844d2cd289c523109b53c4cdc285f97f831286c',
  v2SupervisorSha256: 'dc8d292ffb47ff7876075839513647d7635342e24bba15112a92174fb02e88dc',
  custodySha256: '0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41',
  testSha256: '7d1cc0a0198d613eb33794a59d2955f21c8452a0e58acae4b2b05e9a989ac9a3',
  v2PreparationSha256: '64b2c0949448e90095876599efd18c16685ab4237349a6e359435c3353302d12',
  v1ReviewSha256: '3abeaf2b82de88244e62c8c95fc9479ad93408a7f65528c4bfd164331bf11dc2',
  v2ReviewSha256: '7d44894bae66461345cf0665969732686c39dd9d2d7e141a37314fb904f869ed',
  baselineArchiveSha256: '487b2523864c62a3a2ce535285ea3a4047b665f92600bf5349b3bb593fcee8df',
  baselineRawSha256: '8cb289127213ca9e331669218e016e6faa18a5d85ddb2789dd3abf2ff7fd8943',
})

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

function assertNoSymlinkComponents(file) {
  const absolute = path.resolve(file)
  const parsed = path.parse(absolute)
  let cursor = parsed.root
  for (const part of absolute.slice(parsed.root.length).split(path.sep).filter(Boolean)) {
    cursor = path.join(cursor, part)
    assert.equal(lstatSync(cursor).isSymbolicLink(), false, `symlink component: ${cursor}`)
  }
}

function readRegular(file) {
  assertNoSymlinkComponents(file)
  const before = lstatSync(file)
  assert.equal(before.isSymbolicLink(), false, `symlink input: ${file}`)
  assert.equal(before.isFile(), true, `not a regular file: ${file}`)
  assert(before.size <= maxBytes, `file exceeds bound: ${file}`)
  const fd = openSync(file, 'r')
  try {
    const opened = fstatSync(fd)
    assert.equal(opened.dev, before.dev)
    assert.equal(opened.ino, before.ino)
    const bytes = readFileSync(fd)
    const after = fstatSync(fd)
    assert.equal(after.dev, opened.dev)
    assert.equal(after.ino, opened.ino)
    assert.equal(after.size, opened.size)
    return bytes
  } finally {
    closeSync(fd)
  }
}

function safeRelative(relative) {
  assert.equal(typeof relative, 'string')
  assert(relative.length > 0 && !relative.startsWith('/') && !relative.includes('\\'), `unsafe archive path: ${relative}`)
  assert(relative.split('/').every(part => part && part !== '.' && part !== '..'), `unsafe archive path: ${relative}`)
  return relative
}

function walkFiles(directory, prefix = '') {
  const files = []
  for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name
    safeRelative(relative)
    const absolute = path.join(directory, entry.name)
    const stat = lstatSync(absolute)
    assert.equal(stat.isSymbolicLink(), false, `archive symlink: ${relative}`)
    if (stat.isDirectory()) files.push(...walkFiles(absolute, relative))
    else {
      assert.equal(stat.isFile(), true, `archive special file: ${relative}`)
      files.push(relative)
    }
  }
  return files
}

const archiveStat = lstatSync(archive)
assert.equal(archiveStat.isDirectory(), true, 'archive root must be a directory')
assert.equal(archiveStat.isSymbolicLink(), false, 'archive root may not be a symlink')
const checksPath = path.join(archive, 'checks.json')
const checksBytes = readRegular(checksPath)
const checks = JSON.parse(checksBytes.toString('utf8'))
assert.equal(checks.schemaVersion, 1)
assert.equal(checks.expectedRepositoryHead, expected.repositoryHead)
assert.deepEqual(checks.sources, [], 'this archive contains no repository source-file set or runtime/tool binaries')
const checksCompanionPath = safeRelative(checks.manifestCompanionPath)
assert.equal(checksCompanionPath, 'checks.sha256', 'manifest companion path must be the named SHA-256 sidecar')
const checksCompanionBytes = readRegular(path.join(archive, checksCompanionPath))
assert.equal(checksCompanionBytes.toString('utf8'), `${sha256(checksBytes)}\n`, 'checks.sha256 must pin the exact checks.json bytes')

const artifactPaths = checks.artifacts.map(row => safeRelative(row.path))
assert.equal(new Set(artifactPaths).size, artifactPaths.length, 'archive manifest artifact paths must be unique')
assert.deepEqual(artifactPaths, [...artifactPaths].sort(), 'archive manifest artifacts must be sorted')
assert(!artifactPaths.some(relative => /(?:^|\/)(?:node-runtime|typescript)(?:\/|$)/u.test(relative)), 'runtime and TypeScript binaries may not be copied')
assert(!artifactPaths.some(relative => relative.endsWith('current-compatibility-build-baseline.json.gz')), 'the 10 MB baseline archive is metadata-only')

const actualPaths = walkFiles(archive).sort()
const expectedPaths = [...artifactPaths, 'checks.json', checksCompanionPath].sort()
assert.deepEqual(actualPaths, expectedPaths, 'archive tree must exactly match the manifest plus checks.json')

const artifacts = new Map()
for (const row of checks.artifacts) {
  assert(Number.isSafeInteger(row.bytes) && row.bytes >= 0)
  assert.match(row.sha256, /^[0-9a-f]{64}$/u)
  const bytes = readRegular(path.join(archive, ...safeRelative(row.path).split('/')))
  assert.equal(bytes.length, row.bytes, `artifact byte count: ${row.path}`)
  assert.equal(sha256(bytes), row.sha256, `artifact SHA-256: ${row.path}`)
  artifacts.set(row.path, bytes)
}

const archived = relative => {
  const key = safeRelative(relative)
  const bytes = artifacts.get(key)
  assert(bytes, `missing archived artifact: ${key}`)
  return bytes
}

assert.deepEqual(archived('report.md'), readRegular(outerReportPath), 'archived report must equal the outer report byte-for-byte')
assert.equal(sha256(archived('report.md')), expected.outerReportSha256)

assert.equal(checks.references.currentLedger.archivePath, 'references/current-compatibility-ledger.json')
assert.equal(checks.references.currentLedger.sha256, expected.currentLedgerSha256)
assert.equal(checks.references.currentReconciliationChecks.archivePath, 'references/current-reconciliation-checks.json')
assert.equal(checks.references.currentReconciliationChecks.sha256, expected.currentChecksSha256)
assert.equal(checks.references.outerReport.sha256, expected.outerReportSha256)
const currentLedgerPath = path.join(repo, checks.references.currentLedger.originalPath)
const currentChecksPath = path.join(repo, checks.references.currentReconciliationChecks.originalPath)
assert.deepEqual(archived(checks.references.currentLedger.archivePath), readRegular(currentLedgerPath), 'current ledger archive must match the referenced repository file')
assert.deepEqual(archived(checks.references.currentReconciliationChecks.archivePath), readRegular(currentChecksPath), 'current reconciliation checks archive must match the referenced repository file')
assert.equal(sha256(readRegular(currentLedgerPath)), expected.currentLedgerSha256)
assert.equal(sha256(readRegular(currentChecksPath)), expected.currentChecksSha256)

const helperPins = checks.helperPins
assert.equal(helperPins.v1.driver.sha256, expected.v1DriverSha256)
assert.equal(helperPins.v1.supervisor.sha256, expected.v1SupervisorSha256)
assert.equal(helperPins.v1.custody.sha256, expected.custodySha256)
assert.equal(helperPins.v2.driver.sha256, expected.v2DriverSha256)
assert.equal(helperPins.v2.supervisor.sha256, expected.v2SupervisorSha256)
assert.equal(helperPins.v2.custody.sha256, expected.custodySha256)
assert.deepEqual(archived(helperPins.v1.custody.archivePath), archived(helperPins.v2.custody.archivePath), 'v1 and v2 custody copies must be byte-identical')
assert.equal(checks.pureTest.sha256, expected.testSha256)
assert.equal(checks.preparations.v2.sha256, expected.v2PreparationSha256)
assert.equal(checks.reviews.v1.sha256, expected.v1ReviewSha256)
assert.equal(checks.reviews.v2.sha256, expected.v2ReviewSha256)

const originalPreparation = JSON.parse(archived('receipts/original-v1-preparation.json').toString('utf8'))
const v2Preparation = JSON.parse(archived('receipts/v2-preparation.json').toString('utf8'))
assert.equal(originalPreparation.newPins.driver.prepared.sha256, expected.v1DriverSha256)
assert.equal(originalPreparation.newPins.supervisor.prepared.sha256, expected.v1SupervisorSha256)
assert.equal(originalPreparation.newPins.custody.prepared.sha256, expected.custodySha256)
assert.equal(v2Preparation.newHelpers.driver.sha256, expected.v2DriverSha256)
assert.equal(v2Preparation.newHelpers.supervisor.sha256, expected.v2SupervisorSha256)
assert.equal(v2Preparation.inputPins.custodyUnchanged.sha256, expected.custodySha256)
assert.equal(v2Preparation.redGreenEvidence.testFixtureAndScript.sha256, expected.testSha256)
assert.equal(v2Preparation.redGreenEvidence.redResults.tests, 6)
assert.equal(v2Preparation.redGreenEvidence.greenResults.tests, 8)

const tap = archived('receipts/root-final.tap').toString('utf8')
for (const [key, value] of Object.entries({ tests: 8, suites: 0, pass: 8, fail: 0, cancelled: 0, skipped: 0, todo: 0 })) {
  assert.match(tap, new RegExp(`^# ${key} ${value}$`, 'mu'), `final TAP ${key} count`)
}
assert.doesNotMatch(tap, /^not ok /mu)
const greenLog = archived('receipts/final-green.stdout.log').toString('utf8')
assert.match(greenLog, /ℹ tests 8[\s\S]*ℹ pass 8[\s\S]*ℹ fail 0/u)

const redLog = archived('receipts/original-red.stdout.log').toString('utf8')
assert.match(redLog, /ℹ tests 6[\s\S]*ℹ pass 0[\s\S]*ℹ fail 6/u)
const redSnapshots = JSON.parse(archived('receipts/original-red-snapshots.json').toString('utf8'))
assert.equal(redSnapshots.driverSha256, checks.redEvidence.unpatchedDriverSha256)
assert.equal(redSnapshots.sourceInputsFunctionSha256, checks.redEvidence.unpatchedSourceInputsSha256)
assert.equal(redSnapshots.ledgerOnlyJsonBytesChanged, true)
assert.equal(redSnapshots.ledgerRowPresentBefore, false)
assert.equal(redSnapshots.ledgerRowPresentAfterLedgerOnlyChange, false)
assert.equal(redSnapshots.sourcePinPathsUnchanged, true)
assert.equal(redSnapshots.inputSnapshotsEqualBeforePatch, true)
assert.equal(redSnapshots.baseSnapshot.length, 21)
assert.equal(redSnapshots.changedLedgerOnlySnapshot.length, 21)
assert(!redSnapshots.baseSnapshot.some(row => row.path === redSnapshots.ledgerRelative))
assert(!redSnapshots.changedLedgerOnlySnapshot.some(row => row.path === redSnapshots.ledgerRelative))

const before = JSON.parse(archived('receipts/root-before.json').toString('utf8'))
const after = JSON.parse(archived('receipts/root-after.json').toString('utf8'))
assert.equal(before.length, 13)
assert.equal(after.length, 13)
assert.deepEqual(before, after, 'all 13 Root before/after pins must match')
assert.equal(checks.rootPins.rows, 13)
assert.equal(checks.rootPins.beforeAndAfterEqual, true)
assert.equal(checks.rootPins.writer.archivePath, 'scripts/root-pin-writer.mjs')

const rootPreparationCheck = JSON.parse(archived('receipts/root-preparation-check.json').toString('utf8'))
assert.equal(rootPreparationCheck.baselineRaw.sha256, expected.baselineRawSha256)
assert.equal(rootPreparationCheck.baselineRaw.head, checks.baseline.snapshotHead)
assert.equal(rootPreparationCheck.ownerCreated, false)
assert.equal(rootPreparationCheck.processCensus, false)
assert.equal(rootPreparationCheck.buildExecuted, false)
assert.equal(rootPreparationCheck.currentDistOrStageScanned, false)
const reconstruction = JSON.parse(archived('receipts/baseline-reconstruction-receipt.json').toString('utf8'))
assert.equal(reconstruction.reconstructedSnapshot.sha256, expected.baselineRawSha256)
assert.equal(reconstruction.reconstructedSnapshot.bytes, checks.baseline.rawBytes)
assert.equal(reconstruction.outputArchive.sha256, expected.baselineArchiveSha256)
assert.equal(checks.baseline.compressedArchive.sha256, expected.baselineArchiveSha256)
assert.equal(checks.baseline.compressedArchive.copied, false)

assert.equal(checks.preOwnerChecks.v2ExecutionPerformed, false)
assert.equal(checks.preOwnerChecks.ownerCreated, false)
assert.equal(checks.preOwnerChecks.buildExecuted, false)
assert.deepEqual(checks.sources, [])
assert(Object.values(checks.state).every(value => value === false), 'all acceptance and execution flags must remain false')

console.log(JSON.stringify({
  archive,
  checksSha256: sha256(checksBytes),
  verifiedArtifacts: checks.artifacts.length,
  recursiveFiles: actualPaths.length,
  rootBeforeAfterRows: before.length,
  finalTap: { tests: 8, pass: 8, fail: 0, skipped: 0, cancelled: 0 },
  originalRed: { tests: 6, pass: 0, fail: 6, ledgerRowAbsent: true, ledgerOnlySnapshotsEqual: true },
  currentLedgerSha256: expected.currentLedgerSha256,
  currentChecksSha256: expected.currentChecksSha256,
  outerReportSha256: expected.outerReportSha256,
  sources: checks.sources.length,
  baselineArchiveCopied: false,
  stateAllFalse: true,
}, null, 2))
