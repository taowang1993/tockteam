import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, fstatSync, lstatSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const priorAnchorPath = path.join(work, 'compatibility-current-anchor-index-dc1133.json')
const priorAnchorSha256 = '6af5353d6aecfb3ae9fc425fa4abfa9a40f7d3c92de674adae82aeff17592931'
const overlayManifestPath = path.join(work, 'compatibility-overlays-e78fb59d/manifest.json')
const overlayManifestSha256 = '5ff62d382146fc8f1115d78eccf73ae2cbc280e1ac3687485a1d3e97de713fae'
const target = 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f'
const changedPaths = ['plugins/skins/src/client/tailwind.css', 'tests/launcher-control-styles.test.ts']
const outputPath = path.join(work, 'compatibility-current-anchor-index-e78fb59d.json')
const verificationPath = path.join(work, 'compatibility-current-anchor-index-e78fb59d-verification.json')
const maxBytes = 128 * 1024 * 1024
const sha = bytes => createHash('sha256').update(bytes).digest('hex')

function readPinnedWork(file, expectedSha256) {
  const stat = lstatSync(file)
  assert.equal(stat.isSymbolicLink(), false, `work evidence is a symlink: ${file}`)
  assert.equal(stat.isFile(), true, `work evidence is not regular: ${file}`)
  assert(stat.size <= maxBytes)
  const bytes = readFileSync(file)
  assert(bytes.length <= maxBytes)
  assert.equal(sha(bytes), expectedSha256, `work evidence SHA mismatch: ${file}`)
  return bytes
}

function readCheckout(relative) {
  assert.equal(path.isAbsolute(relative), false)
  assert(!relative.includes('\\'))
  assert(relative.split('/').every(part => part && part !== '.' && part !== '..'))
  let current = repo
  const parts = relative.split('/')
  for (let index = 0; index < parts.length; index += 1) {
    current = path.join(current, parts[index])
    const stat = lstatSync(current)
    assert.equal(stat.isSymbolicLink(), false, `checkout symlink: ${relative}`)
    if (index < parts.length - 1) assert.equal(stat.isDirectory(), true, `invalid checkout ancestor: ${relative}`)
  }
  const stat = lstatSync(current)
  assert.equal(stat.isFile(), true, `not a regular checkout file: ${relative}`)
  assert(stat.size <= maxBytes)
  const fd = openSync(current, 'r')
  try {
    const opened = fstatSync(fd)
    assert.equal(opened.dev, stat.dev)
    assert.equal(opened.ino, stat.ino)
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

function gitBlob(relative) {
  return execFileSync('git', ['show', `${target}:${relative}`], {
    cwd: repo,
    encoding: 'buffer',
    maxBuffer: maxBytes,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function writeExclusive(file, bytes) {
  const fd = openSync(file, 'wx', 0o600)
  try { writeFileSync(fd, bytes) } finally { closeSync(fd) }
}

for (const output of [outputPath, verificationPath]) {
  assert.equal(lstatSync(output, { throwIfNoEntry: false }), undefined, `output already exists: ${output}`)
}
const priorBytes = readPinnedWork(priorAnchorPath, priorAnchorSha256)
const anchor = JSON.parse(priorBytes.toString('utf8'))
const overlayBytes = readPinnedWork(overlayManifestPath, overlayManifestSha256)
const overlayManifest = JSON.parse(overlayBytes.toString('utf8'))
assert.equal(overlayManifest.currentHead, target)
assert.deepEqual(overlayManifest.overlayPins.map(row => row.path), changedPaths)
assert.equal(anchor.sourceHead, 'dc1133acd778262b7b20acbce3fe7632a114991e')
assert.equal(anchor.files.length, 216)
assert.equal(anchor.evidence.length, 510)
assert.equal(anchor.records.length, 131)
assert.equal(anchor.counts.assertionEntries, 809)
for (const key of ['semanticReconciliationComplete', 'sourceIndexComplete', 'requirementAuditComplete', 'fullAcceptance', 'goalComplete', 'currentRootSelectionMembershipEstablished']) {
  assert.equal(anchor[key], false, `historical acceptance flag changed: ${key}`)
}

const indexedPaths = new Set(anchor.files.map(file => file.path))
const pathMembership = Object.fromEntries(changedPaths.map(filePath => [filePath, indexedPaths.has(filePath)]))
const evidenceReferences = Object.fromEntries(changedPaths.map(filePath => [filePath, anchor.evidence
  .filter(entry => entry.path === filePath || entry.historical?.path === filePath || entry.current?.path === filePath)
  .map(entry => ({ id: entry.id, kind: entry.kind, historicalLine: entry.historical?.line, currentLine: entry.current?.line }))]))
const indexedPathChecks = []
for (const file of anchor.files) {
  const git = gitBlob(file.path)
  const checkout = readCheckout(file.path)
  assert.deepEqual(checkout, git, `checkout differs from Git ${target}: ${file.path}`)
  assert.equal(checkout.length, git.length)
  indexedPathChecks.push({
    path: file.path,
    bytes: git.length,
    indexSha256: file.sha256,
    gitE78Sha256: sha(git),
    checkoutSha256: sha(checkout),
    indexPinMatchesE78: file.sha256 === sha(git),
    checkoutMatchesE78: true,
  })
}
const targetPinDifferences = indexedPathChecks
  .filter(check => !check.indexPinMatchesE78)
  .map(check => ({ path: check.path, indexSha256: check.indexSha256, gitE78Sha256: check.gitE78Sha256 }))
const membershipHits = changedPaths.filter(filePath => pathMembership[filePath])
if (membershipHits.length || targetPinDifferences.length) {
  const preciseEvidence = Object.fromEntries(membershipHits.map(filePath => [filePath, evidenceReferences[filePath]]))
  throw new Error(JSON.stringify({ stopBeforeIndexEdit: true, membershipHits, targetPinDifferences, preciseEvidence }, null, 2))
}
assert.equal(indexedPathChecks.length, 216)
assert.equal(targetPinDifferences.length, 0)
assert.deepEqual(pathMembership, {
  'plugins/skins/src/client/tailwind.css': false,
  'tests/launcher-control-styles.test.ts': false,
})
assert.deepEqual(evidenceReferences, {
  'plugins/skins/src/client/tailwind.css': [],
  'tests/launcher-control-styles.test.ts': [],
})

const targetVerification = `All ${indexedPathChecks.length} indexed paths were byte-compared with Git ${target} and the current checkout, then reread during this derivative refresh. This confirms file pins only; neither changed overlay path is indexed.`
const derivative = structuredClone(anchor)
derivative.sourceHead = target
derivative.sourceHeadVerificationHistory = [
  ...(anchor.sourceHeadVerificationHistory ?? []),
  {
    sourceHead: anchor.sourceHead,
    statement: anchor.sourceHeadVerification,
    classification: 'historical-only; this receipt must not be described as target-head semantic verification',
  },
]
derivative.sourceHeadVerification = targetVerification
assert.equal(derivative.sourceHead, target)
assert.deepEqual(derivative.files, anchor.files)
assert.deepEqual(derivative.evidence, anchor.evidence)
assert.deepEqual(derivative.evidence.map(entry => entry.historical), anchor.evidence.map(entry => entry.historical))
assert.deepEqual(derivative.records, anchor.records)
assert.deepEqual(derivative.counts, anchor.counts)
assert.deepEqual(derivative.requirementEnvelope, anchor.requirementEnvelope)
for (const key of ['semanticReconciliationComplete', 'sourceIndexComplete', 'requirementAuditComplete', 'fullAcceptance', 'goalComplete', 'currentRootSelectionMembershipEstablished']) assert.equal(derivative[key], false)
assert.equal(derivative.anchorLocationsComplete, anchor.anchorLocationsComplete)
assert.equal(derivative.files.length, 216)
assert.equal(derivative.evidence.length, 510)
assert.equal(derivative.records.length, 131)
assert.equal(derivative.counts.assertionEntries, 809)

const finalIndexedPathChecks = []
for (const file of derivative.files) {
  const bytes = readCheckout(file.path)
  assert.equal(sha(bytes), file.sha256, `indexed checkout pin changed during verification: ${file.path}`)
  finalIndexedPathChecks.push({ path: file.path, bytes: bytes.length, sha256: sha(bytes) })
}
assert.deepEqual(finalIndexedPathChecks, indexedPathChecks.map(check => ({ path: check.path, bytes: check.bytes, sha256: check.gitE78Sha256 })))
assert.equal(sha(readPinnedWork(priorAnchorPath, priorAnchorSha256)), priorAnchorSha256)
assert.equal(sha(readPinnedWork(overlayManifestPath, overlayManifestSha256)), overlayManifestSha256)
assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(), target)

const derivativeBytes = Buffer.from(`${JSON.stringify(derivative, null, 2)}\n`)
writeExclusive(outputPath, derivativeBytes)
assert.deepEqual(readFileSync(outputPath), derivativeBytes)
const changedTopLevelKeys = Object.keys(anchor).filter(key => JSON.stringify(anchor[key]) !== JSON.stringify(derivative[key]))
assert.deepEqual(changedTopLevelKeys.sort(), ['sourceHead', 'sourceHeadVerification', 'sourceHeadVerificationHistory'].sort())
const verification = {
  version: 1,
  purpose: 'read-only pin verification for the 216 indexed files at e78; no semantic refresh or acceptance claim',
  input: { path: priorAnchorPath, sha256: priorAnchorSha256, sourceHead: anchor.sourceHead },
  target: { commit: target, checkoutHead: target },
  overlayManifest: { path: overlayManifestPath, sha256: overlayManifestSha256, changedPaths },
  counts: {
    indexedPaths: indexedPathChecks.length,
    checkedAgainstGitE78: indexedPathChecks.length,
    checkedAgainstCheckoutE78: indexedPathChecks.length,
    anchorPinsMatchingE78: indexedPathChecks.filter(check => check.indexPinMatchesE78).length,
    pinDifferences: targetPinDifferences.length,
    changedOverlayPathsInIndex: membershipHits.length,
    evidenceEntries: anchor.evidence.length,
    records: anchor.records.length,
    assertions: anchor.counts.assertionEntries,
  },
  changedPathMembership: pathMembership,
  changedPathEvidenceReferences: evidenceReferences,
  indexedPathChecks,
  derivative: {
    path: outputPath,
    bytes: derivativeBytes.length,
    sha256: sha(derivativeBytes),
    exactChangedTopLevelKeys: changedTopLevelKeys,
    pinsLocationsEvidenceRecordsAndCountsUnchanged: true,
    historicalEvidencePreserved: true,
    sourceHeadHistoryAppended: derivative.sourceHeadVerificationHistory.length === (anchor.sourceHeadVerificationHistory?.length ?? 0) + 1,
  },
  flags: {
    anchorLocationsComplete: derivative.anchorLocationsComplete,
    semanticReconciliationComplete: derivative.semanticReconciliationComplete,
    sourceIndexComplete: derivative.sourceIndexComplete,
    requirementAuditComplete: derivative.requirementAuditComplete,
    fullAcceptance: derivative.fullAcceptance,
    goalComplete: derivative.goalComplete,
    currentRootSelectionMembershipEstablished: derivative.currentRootSelectionMembershipEstablished,
  },
}
const verificationBytes = Buffer.from(`${JSON.stringify(verification, null, 2)}\n`)
writeExclusive(verificationPath, verificationBytes)
assert.deepEqual(readFileSync(verificationPath), verificationBytes)
const generatorSha256 = sha(readFileSync(new URL(import.meta.url)))
process.stdout.write(`${JSON.stringify({
  generatorSha256,
  derivative: { path: outputPath, bytes: derivativeBytes.length, sha256: sha(derivativeBytes) },
  verification: { path: verificationPath, bytes: verificationBytes.length, sha256: sha(verificationBytes) },
  counts: verification.counts,
  changedPathMembership: pathMembership,
  exactChangedTopLevelKeys: changedTopLevelKeys,
  flags: verification.flags,
}, null, 2)}\n`)
