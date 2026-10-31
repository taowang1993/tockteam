import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const archive = path.join(repo, '.beads/reports/2026-10-31-raycast-compatibility-reconciliation')
const reportSource = '.beads/reports/2026-10-31-raycast-compatibility-reconciliation.md'
const sourceHead = 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f'
const evidenceHead = 'def33c7dd0c3b2e23136767689c0b61130e2e515'
const expectedInputManifests = {
  e78: { path: path.join(work, 'compatibility-reconciliation-e78fb59d/assembly-manifest.json'), sha256: '9337b677f909b7aa1d48a7d613d76c0f5f55827fba54854f11632e2b7e858365' },
  dc: { path: path.join(work, 'compatibility-reconciliation-dc1133/assembly-manifest.json'), sha256: '8fb09c1dd6ee4cc5a4cf1ff6132602f8ba4698579598520ad222ad67f4bab2c6' },
}
const expectedReviews = {
  e78: { path: path.join(work, 'compatibility-reconciliation-e78fb59d-preassembly-review.md'), sha256: '498ea94517f62a2664be26fab9dedd17a419ece7c6c153443ab8db6723550859' },
  dcIndependent: { path: path.join(work, 'compatibility-parent-semantic-review-dc1133.md'), sha256: '656184bf51714743f3edd2ee26d806bf747559e20c32f0958ed86f5bb2b7440c' },
}
const hiddenHistory = [
  { path: path.join(work, 'launcher-hidden-panels-assembly-attempt-notes.json'), alias: 'history/hidden-panels/assembly-attempt-notes.json', sha256: 'e264fdc8cea820834da7f8dc8f9d7d4f4df2c288aacaea2a6efaf1d579983baa' },
  { path: path.join(work, 'archive-launcher-hidden-panels.log'), alias: 'history/hidden-panels/archive-attempt-overwritten.log', sha256: 'cdf40eb89bc05e8078e8f6d55a0dedda63eb260a24d0e9baa428e7b33791a875' },
  { path: path.join(work, 'archive-launcher-hidden-panels-v2.log'), alias: 'history/hidden-panels/archive-attempt-v2.log', sha256: '8fdf519075d21d69a91fb37f33f61c715a0be206de77f8004e50a890abf41ff7' },
  { path: path.join(work, 'archive-launcher-hidden-panels-v3.log'), alias: 'history/hidden-panels/archive-attempt-v3.log', sha256: 'a2084db140782540f061bf78082463e476fd40d6eb5bc5466e87a3119ec0a57c' },
]
const maxBytes = 64 * 1024 * 1024
const sha = bytes => createHash('sha256').update(bytes).digest('hex')

function readRegular(file) {
  const stat = lstatSync(file)
  assert.equal(stat.isSymbolicLink(), false, `symlink input: ${file}`)
  assert.equal(stat.isFile(), true, `not a regular file: ${file}`)
  assert(stat.size <= maxBytes, `file exceeds bound: ${file}`)
  const fd = openSync(file, 'r')
  try {
    const opened = fstatSync(fd)
    assert.equal(opened.dev, stat.dev); assert.equal(opened.ino, stat.ino)
    const bytes = readFileSync(fd)
    const after = fstatSync(fd)
    assert.equal(after.dev, opened.dev); assert.equal(after.ino, opened.ino); assert.equal(after.size, opened.size)
    return bytes
  } finally { closeSync(fd) }
}
function safeRel(rel) {
  assert(rel && !rel.startsWith('/') && !rel.includes('\\') && rel.split('/').every(x => x && x !== '.' && x !== '..'), `unsafe relative path: ${rel}`)
  return rel
}
function repoRead(rel) {
  let cursor = repo
  for (const part of safeRel(rel).split('/')) {
    cursor = path.join(cursor, part)
    assert.equal(lstatSync(cursor).isSymbolicLink(), false, `repo symlink: ${rel}`)
  }
  return readRegular(cursor)
}
function sourceAt(originalPath) {
  if (path.isAbsolute(originalPath)) return readRegular(originalPath)
  return repoRead(originalPath)
}
function inputAlias(version, inputName, pathName) {
  const extension = path.extname(pathName) || '.data'
  return `inputs/${version}/${version}-${inputName}-${path.basename(pathName, extension)}${extension}`
}
function addArtifact(rows, rel, bytes, originalPath, category) {
  safeRel(rel)
  if (rows.has(rel)) throw new Error(`duplicate archive artifact: ${rel}`)
  rows.set(rel, { bytes, originalPath, category })
}
function gitBlobMap(paths) {
  const input = paths.map(p => `${sourceHead}:${p}`).join('\n') + '\n'
  const result = spawnSync('git', ['-C', repo, 'cat-file', '--batch'], { input, maxBuffer: 512 * 1024 * 1024 })
  assert.equal(result.status, 0, `git cat-file failed: ${String(result.stderr)}`)
  const out = new Map(); let offset = 0
  for (const rel of paths) {
    const headerEnd = result.stdout.indexOf(0x0a, offset)
    assert(headerEnd >= 0, `truncated git header: ${rel}`)
    const header = result.stdout.subarray(offset, headerEnd).toString('utf8').split(' ')
    assert.equal(header[1], 'blob', `not a blob at ${sourceHead}: ${rel}`)
    const size = Number(header[2]), start = headerEnd + 1, end = start + size
    assert(Number.isSafeInteger(size) && end < result.stdout.length && result.stdout[end] === 0x0a, `bad Git object: ${rel}`)
    out.set(rel, result.stdout.subarray(start, end)); offset = end + 1
  }
  assert.equal(offset, result.stdout.length)
  return out
}
function writeExclusive(file, bytes) {
  const fd = openSync(file, 'wx', 0o600)
  try { writeFileSync(fd, bytes) } finally { closeSync(fd) }
}

assert.equal(execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), evidenceHead)
assert.equal(lstatSync(archive, { throwIfNoEntry: false }), undefined, 'exclusive archive directory already exists')
const verifierPath = path.join(work, 'verify-compatibility-reconciliation-e78fb59d.mjs')

const e78ManifestBytes = readRegular(expectedInputManifests.e78.path)
const dcManifestBytes = readRegular(expectedInputManifests.dc.path)
assert.equal(sha(e78ManifestBytes), expectedInputManifests.e78.sha256)
assert.equal(sha(dcManifestBytes), expectedInputManifests.dc.sha256)
const e78 = JSON.parse(e78ManifestBytes), dc = JSON.parse(dcManifestBytes)
assert.equal(e78.sourceHead, sourceHead); assert.equal(e78.evidenceHead, evidenceHead)
assert.equal(e78.inputs.length, 15); assert.equal(dc.inputs.length, 15); assert.equal(e78.reports.length, 59)
assert.equal(e78.counts.currentSourcePins, 1057); assert.equal(e78.counts.changedScopePaths, 387)
assert.equal(e78.counts.codePaths, 100); assert.equal(e78.counts.sourceScriptPaths, 99)
assert.equal(e78.counts.originalVerificationValuesPreserved, 271)

const artifactRows = new Map()
const inputAliases = []
const addPinnedInputSet = (version, manifest) => {
  for (const input of manifest.inputs) {
    const bytes = sourceAt(input.path)
    assert.equal(bytes.length, input.bytes, `${version} input bytes: ${input.name}`)
    assert.equal(sha(bytes), input.sha256, `${version} input SHA: ${input.name}`)
    const alias = inputAlias(version, input.name, input.path)
    addArtifact(artifactRows, alias, bytes, input.path, `${version}-input`)
    inputAliases.push({ manifest: version, name: input.name, originalPath: input.path, archivePath: alias, bytes: bytes.length, sha256: sha(bytes) })
  }
}
addPinnedInputSet('e78', e78)
addPinnedInputSet('dc', dc)

const outputs = []
for (const output of e78.outputs) {
  const bytes = readRegular(path.join(work, 'compatibility-reconciliation-e78fb59d', output.path))
  assert.equal(bytes.length, output.bytes); assert.equal(sha(bytes), output.sha256)
  const alias = `data/${output.path}`
  addArtifact(artifactRows, alias, bytes, path.join(work, 'compatibility-reconciliation-e78fb59d', output.path), 'current-output')
  outputs.push({ path: output.path, archivePath: alias, bytes: bytes.length, sha256: sha(bytes) })
}
const assemblyBytes = readRegular(path.join(work, 'compatibility-reconciliation-e78fb59d/assembly-manifest.json'))
addArtifact(artifactRows, 'data/assembly-manifest.json', assemblyBytes, path.join(work, 'compatibility-reconciliation-e78fb59d/assembly-manifest.json'), 'current-manifest')
const outerReportBytes = repoRead(reportSource)
addArtifact(artifactRows, 'report.md', outerReportBytes, reportSource, 'outer-report')

const referenceRows = []
for (const ref of e78.reports) {
  const bytes = repoRead(ref.path)
  assert.equal(bytes.length, ref.bytes, `report bytes: ${ref.path}`)
  assert.equal(sha(bytes), ref.sha256, `report SHA: ${ref.path}`)
  const alias = `references/${ref.path}`
  addArtifact(artifactRows, alias, bytes, ref.path, 'source-report-reference')
  referenceRows.push({ originalPath: ref.path, archivePath: alias, bytes: bytes.length, sha256: sha(bytes) })
}

const extraFiles = [
  { source: expectedReviews.e78.path, alias: 'reviews/e78-preassembly-review.md', sha256: expectedReviews.e78.sha256, category: 'parent-review' },
  { source: expectedReviews.dcIndependent.path, alias: 'reviews/dc-independent-parent-review.md', sha256: expectedReviews.dcIndependent.sha256, category: 'historical-parent-review' },
  { source: e78.config.path, alias: 'provenance/e78/reconciliation-config.json', sha256: e78.config.sha256, category: 'e78-generator-input' },
  { source: e78.generator.path, alias: 'provenance/e78/assemble-reconciliation.mjs', sha256: e78.generator.sha256, category: 'e78-generator' },
  { source: path.join(work, 'compatibility-reconciliation-e78fb59d-assembly.log'), alias: 'provenance/e78/assembly.stdout.log', category: 'e78-assembly-log' },
  { source: path.join(work, 'compatibility-overlays-e78fb59d.mjs'), alias: 'provenance/e78/overlay-generator.mjs', category: 'e78-overlay-generator' },
  { source: path.join(work, 'compatibility-overlays-e78fb59d.stdout.log'), alias: 'provenance/e78/overlay-generator.stdout.log', category: 'e78-overlay-log' },
  { source: path.join(work, 'compatibility-overlays-e78fb59d-attempt2.stdout.log'), alias: 'provenance/e78/overlay-generator-attempt2.stdout.log', category: 'e78-overlay-log' },
  { source: path.join(work, 'compatibility-current-anchor-index-e78fb59d.mjs'), alias: 'provenance/e78/anchor-index-generator.mjs', category: 'e78-anchor-generator' },
  { source: path.join(work, 'compatibility-current-anchor-index-e78fb59d.stdout.log'), alias: 'provenance/e78/anchor-index-generator.stdout.log', category: 'e78-anchor-log' },
  { source: path.join(work, 'compatibility-current-anchor-index-e78fb59d-verification.json'), alias: 'provenance/e78/anchor-index-verification.json', category: 'e78-anchor-verification' },
]
for (const [index, item] of extraFiles.entries()) {
  const bytes = sourceAt(item.source)
  if (item.bytes !== undefined) assert.equal(bytes.length, item.bytes, `extra length ${item.alias}`)
  if (item.sha256) assert.equal(sha(bytes), item.sha256, `extra SHA ${item.alias}`)
  item.bytes = bytes.length; item.sha256 = sha(bytes)
  addArtifact(artifactRows, item.alias, bytes, item.source, item.category)
}
const oldParentReviewBytes = readRegular(expectedReviews.dcIndependent.path)
assert.equal(sha(oldParentReviewBytes), expectedReviews.dcIndependent.sha256)

const dcLogs = [
  ['compatibility-reconciliation-dc1133-assembly.log', 'v1.log'],
  ...Array.from({ length: 10 }, (_, i) => [`compatibility-reconciliation-dc1133-assembly-v${i + 2}.log`, `v${i + 2}.log`]),
]
assert.equal(dcLogs.length, 11)
for (const [name, version] of dcLogs) {
  const source = path.join(work, name), bytes = readRegular(source)
  addArtifact(artifactRows, `provenance/dc1133-assembly/${version}`, bytes, source, 'dc1133-assembly-attempt-log')
}
for (const item of hiddenHistory) {
  const bytes = readRegular(item.path)
  assert.equal(sha(bytes), item.sha256, `hidden-panel history SHA: ${path.basename(item.path)}`)
  addArtifact(artifactRows, item.alias, bytes, item.path, 'hidden-panel-archive-history')
}

const pinsFile = readRegular(path.join(work, 'compatibility-reconciliation-e78fb59d/current-source-pins.json'))
const pinsData = JSON.parse(pinsFile)
assert.equal(pinsData.pins.length, 1057)
const sourcePaths = pinsData.pins.map(row => row.path)
assert.equal(new Set(sourcePaths).size, 1057)
const gitBlobs = gitBlobMap(sourcePaths)
const sourceRows = []
for (const row of pinsData.pins) {
  safeRel(row.path)
  const bytes = repoRead(row.path), blob = gitBlobs.get(row.path)
  assert.equal(bytes.length, row.bytes, `source length ${row.path}`)
  assert.equal(sha(bytes), row.sha256, `source checkout ${row.path}`)
  assert.equal(blob.length, row.bytes, `source Git length ${row.path}`)
  assert.equal(sha(blob), row.sha256, `source Git blob ${row.path}`)
  sourceRows.push({ ...row })
}

const verifierBytes = readRegular(verifierPath)
const verifierAlias = 'verify-compatibility-reconciliation-e78fb59d.mjs'
addArtifact(artifactRows, verifierAlias, verifierBytes, verifierPath, 'saved-only-verifier')
const writerBytes = readRegular(path.join(work, 'archive-compatibility-reconciliation-e78fb59d.mjs'))
addArtifact(artifactRows, 'provenance/archive-generator.mjs', writerBytes, path.join(work, 'archive-compatibility-reconciliation-e78fb59d.mjs'), 'archive-generator')
const artifactPins = [...artifactRows].map(([archivePath, row]) => ({ archivePath, originalPath: row.originalPath, category: row.category, bytes: row.bytes.length, sha256: sha(row.bytes) })).sort((a, b) => a.archivePath.localeCompare(b.archivePath))
const checks = {
  schemaVersion: 1,
  sourceHead,
  evidenceHead,
  purpose: 'Portable saved-evidence and current-source verifier. It does not establish complete semantic or product acceptance.',
  artifacts: artifactPins,
  inputs: inputAliases.sort((a, b) => a.manifest.localeCompare(b.manifest) || a.name.localeCompare(b.name)),
  references: referenceRows.sort((a, b) => a.originalPath.localeCompare(b.originalPath)),
  outputs: outputs.sort((a, b) => a.path.localeCompare(b.path)),
  sources: sourceRows,
  legacyInputs: {
    ledger: inputAliases.find(x => x.manifest === 'e78' && x.name === 'oldLedger').archivePath,
    member: inputAliases.find(x => x.manifest === 'e78' && x.name === 'oldMember').archivePath,
    dcManifest: inputAliases.find(x => x.manifest === 'e78' && x.name === 'dcManifest').archivePath,
  },
  outerReport: { originalPath: reportSource, archivePath: 'report.md', bytes: outerReportBytes.length, sha256: sha(outerReportBytes) },
  counts: { currentSourcePins: 1057, changedScopePaths: 387, scopeAdded: 247, scopeModified: 140, sourceScriptPaths: 99, stylesheetPaths: 1, codePaths: 100, modifiedCodePaths: 39, addedCodePaths: 61, historicalVerification: 271, groups: 37, clauses: 131, exclusions: 3, invariants: 6, historicalEvidence: 510, currentEvidence: 510, assertionLocations: 809, featureReports: 59, dc1133AssemblyAttemptLogs: 11, dc1133Inputs: 15, e78Inputs: 15 },
  state: { sourceIndexComplete: false, semanticAcceptance: false, requirementAuditComplete: false, fullAcceptance: false, goalComplete: false, currentRootSelectionMembershipEstablished: false, currentBuild: false, nativeAcceptance: false, installedAcceptance: false, humanAcceptance: false, executionReadiness: false },
  scopeLimit: 'Verifier checks saved artifact integrity, source pins, preserved history, and finite inventory counts only. It does not establish semantic coverage, current build, native/installed/UI/provider/account/human acceptance, or completion.',
}

// Recheck all inputs, sources, report references, and work extras before any archive directory is created.
for (const alias of inputAliases) {
  const bytes = sourceAt(alias.originalPath)
  assert.equal(bytes.length, alias.bytes); assert.equal(sha(bytes), alias.sha256)
}
for (const row of sourceRows) assert.equal(sha(repoRead(row.path)), row.sha256, `source changed during preparation: ${row.path}`)
for (const row of referenceRows) assert.equal(sha(repoRead(row.originalPath)), row.sha256, `report changed during preparation: ${row.originalPath}`)
assert.equal(execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), evidenceHead)

mkdirSync(archive, { recursive: false, mode: 0o700 })
for (const [rel, row] of artifactRows) {
  const destination = path.join(archive, rel)
  mkdirSync(path.dirname(destination), { recursive: true, mode: 0o700 })
  writeExclusive(destination, row.bytes)
}
writeExclusive(path.join(archive, 'checks.json'), Buffer.from(`${JSON.stringify(checks, null, 2)}\n`))
for (const [rel, row] of artifactRows) {
  const bytes = readRegular(path.join(archive, rel))
  assert.equal(bytes.length, row.bytes.length); assert.equal(sha(bytes), sha(row.bytes), `archive copy mismatch: ${rel}`)
}
assert.equal(sha(readRegular(path.join(archive, 'checks.json'))), sha(Buffer.from(`${JSON.stringify(checks, null, 2)}\n`)))
console.log(JSON.stringify({ archive, sourcePins: sourceRows.length, featureReports: referenceRows.length, inputAliases: inputAliases.length, dc1133Logs: dcLogs.length, artifacts: artifactPins.length, checksBytes: Buffer.byteLength(JSON.stringify(checks, null, 2)) + 1, sourceHead, evidenceHead }))
