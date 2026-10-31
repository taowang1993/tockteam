import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import { gunzipSync } from 'node:zlib'

const DEFAULT_REPORT = '.beads/reports/2026-10-31-raycast-controls-mac-build'
const SHARED_STAGE_PATH = '.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/build-after.json.gz'
const SHARED_STAGE_SHA256 = 'ea1397241c0077001ee7ae13f5385006161d2c73b627242d063067e4aa3297e4'
const SHARED_STAGE_HEAD = '2a431c53bad265363fb6fae7272794ead3a17e41'
const PREVIOUS_PACK_PATH = '.beads/reports/2026-10-30-raycast-command-nicknames-mac-build/inventories.json.gz'
const PREVIOUS_PACK_SHA256 = 'fb98d25130adc5708cf953fabf4e16788a6e190297317330656347ac8595b970'
const PREVIOUS_BASELINE_BYTES = 82828970
const PREVIOUS_BASELINE_SHA256 = 'a467edeaf1b32cc5d097eac786df948e42c8949ef1f5da15df79de425341d601'
const PREVIOUS_BASELINE_HEAD = 'd229959ee2227cfeeefdb4339a98127fc86bb307'
const PREVIOUS_BASELINE_ARCHIVE_SHA256 = '920d8a1ea11b45c951bfed35c311da3e4e1445952eff70ed0b5aaf4f9053e168'
const EXPECTED_HEAD = '39545c7a5fa0a2851e38d406a67412a398f9b65d'
const EXPECTED_COUNTS = Object.freeze({ inputs: 3097, distEntries: 225, stageEntries: 292383 })
const BEFORE_DIST_ENTRIES = 223
const MAX_EVIDENCE_BYTES = 128 * 1024 * 1024
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const repo = resolve(process.argv[2] || '/Users/taowang/projects/tockteam')
const reportRelative = process.argv[3] || DEFAULT_REPORT

function assertSafeRelative(value, label) {
  assert.equal(typeof value, 'string', `${label} must be a relative path`)
  assert.ok(value.length > 0 && !isAbsolute(value) && !value.includes('\\') && !value.includes('\0'), `${label} must be a safe relative path`)
  const parts = value.split('/')
  assert.ok(parts.every(part => part.length > 0 && part !== '.' && part !== '..'), `${label} must not contain traversal or empty path segments`)
  return value
}

function readRegularFile(root, relativePath, label = relativePath) {
  assertSafeRelative(relativePath, label)
  const rootPath = resolve(root)
  const targetPath = resolve(rootPath, relativePath)
  const fromRoot = relative(rootPath, targetPath)
  assert.ok(fromRoot !== '..' && !fromRoot.startsWith(`..${sep}`) && !isAbsolute(fromRoot), `${label} escapes its evidence root`)

  let currentPath = rootPath
  const parts = relativePath.split('/')
  for (const [index, part] of parts.entries()) {
    currentPath = resolve(currentPath, part)
    let stat
    try { stat = lstatSync(currentPath) }
    catch (error) {
      if (error.code === 'ENOENT') throw new Error(`Build report is not ready or required evidence is missing: ${label}`)
      throw error
    }
    assert.equal(stat.isSymbolicLink(), false, `${label} must not traverse a symbolic link`)
    assert.ok(stat.size <= MAX_EVIDENCE_BYTES, `${label} exceeds the evidence size limit`)
    if (index === parts.length - 1) assert.equal(stat.isFile(), true, `${label} must be a regular file`)
    else assert.equal(stat.isDirectory(), true, `${label} parent must be a regular directory`)
  }
  return readFileSync(targetPath)
}

function parseJson(bytes, label) {
  try { return JSON.parse(bytes.toString('utf8')) }
  catch (error) { throw new Error(`${label} is not valid JSON: ${error.message}`) }
}

function listRegularFiles(directory, prefix = '') {
  const found = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name
    const absolutePath = resolve(directory, entry.name)
    const stat = lstatSync(absolutePath)
    assert.equal(stat.isSymbolicLink(), false, `${relativePath} must not be a symbolic link`)
    if (stat.isDirectory()) found.push(...listRegularFiles(absolutePath, relativePath))
    else {
      assert.equal(stat.isFile(), true, `${relativePath} must be a regular file`)
      assert.ok(stat.size <= MAX_EVIDENCE_BYTES, `${relativePath} exceeds the evidence size limit`)
      found.push(relativePath)
    }
  }
  return found
}

assertSafeRelative(reportRelative, 'report directory')
const reportRoot = resolve(repo, reportRelative)
if (!existsSync(reportRoot)) throw new Error(`Build report is not ready: ${reportRelative}`)
const repoStat = lstatSync(repo)
assert.ok(repoStat.isDirectory() && !repoStat.isSymbolicLink(), 'Repository root must be a regular directory')
assert.equal(realpathSync(repo), repo, 'Repository root must be canonical')
const reportStat = lstatSync(reportRoot)
assert.ok(reportStat.isDirectory() && !reportStat.isSymbolicLink(), 'Report root must be a regular directory')
assert.equal(realpathSync(reportRoot), reportRoot, 'Report root must be canonical')

const proof = parseJson(readRegularFile(reportRoot, 'proof.json'), 'proof.json')
assert.equal(proof.head, EXPECTED_HEAD, 'Proof must pin the admitted HEAD')
assert.deepEqual(proof.counts, EXPECTED_COUNTS, 'Proof inventory counts must match the admitted snapshot')
assert.ok(Array.isArray(proof.artifacts), 'Proof artifact pins must be an array')
assert.ok(proof.report && typeof proof.report === 'object' && !Array.isArray(proof.report), 'Proof must pin report.md separately')
assert.equal(proof.report.path, 'report.md', 'Proof report pin must name top-level report.md')
const owner = parseJson(readRegularFile(reportRoot, 'owner.json'), 'owner.json')
assert.equal(owner.head, proof.head, 'Build owner HEAD differs from the proof')

const artifactPaths = new Set()
for (const pin of proof.artifacts) {
  assert.ok(pin && typeof pin === 'object' && !Array.isArray(pin), 'Each artifact pin must be a record')
  const artifactPath = assertSafeRelative(pin.path, 'artifact path')
  assert.notEqual(artifactPath, 'proof.json', 'proof.json cannot pin its own content')
  assert.notEqual(artifactPath, 'report.md', 'Top-level report.md is deliberately unpinned')
  assert.equal(artifactPaths.has(artifactPath), false, `Duplicate artifact pin: ${artifactPath}`)
  artifactPaths.add(artifactPath)
  assert.ok(Number.isSafeInteger(pin.bytes) && pin.bytes >= 0 && pin.bytes <= MAX_EVIDENCE_BYTES, `${artifactPath} byte count must fit the evidence size limit`)
  assert.match(pin.sha256, /^[0-9a-f]{64}$/u, `${artifactPath} SHA256 must be lowercase hexadecimal`)
  const bytes = readRegularFile(reportRoot, artifactPath)
  assert.equal(bytes.length, pin.bytes, `${artifactPath} byte count changed`)
  assert.equal(sha256(bytes), pin.sha256, `${artifactPath} SHA256 changed`)
}

const reportMarkdown = readRegularFile(reportRoot, 'report.md', 'report.md')
assert.ok(reportMarkdown.length > 0, 'Top-level report.md must not be empty')
assert.equal(proof.report.bytes, reportMarkdown.length, 'Proof report.md byte count changed')
assert.match(proof.report.sha256, /^[0-9a-f]{64}$/u, 'Proof report.md SHA256 must be lowercase hexadecimal')
assert.equal(sha256(reportMarkdown), proof.report.sha256, 'Proof report.md SHA256 changed')
const externalReportPath = `${reportRelative}.md`
if (existsSync(resolve(repo, externalReportPath))) {
  const externalReport = readRegularFile(repo, externalReportPath, 'external report copy')
  assert.deepEqual(externalReport, reportMarkdown, 'External report copy differs from report.md')
}
const actualArtifactFiles = listRegularFiles(reportRoot)
  .filter(path => path !== 'proof.json' && path !== 'report.md')
  .sort()
assert.deepEqual([...artifactPaths].sort(), actualArtifactFiles, 'Proof pins must cover every report file except proof.json and top-level report.md')

const packedBytes = readRegularFile(reportRoot, 'inventories.json.gz')
const packed = parseJson(gunzipSync(packedBytes, { maxOutputLength: MAX_EVIDENCE_BYTES }), 'inventories.json.gz')
assert.equal(packed.version, 1, 'Unsupported packed inventory version')
assert.equal(packed.sharedStage.path, SHARED_STAGE_PATH, 'Shared stage archive path changed')
assert.equal(packed.sharedStage.sha256, SHARED_STAGE_SHA256, 'Shared stage archive pin changed')
const sharedStageArchive = readRegularFile(repo, packed.sharedStage.path, 'shared stage archive')
assert.equal(sha256(sharedStageArchive), packed.sharedStage.sha256, 'Shared stage archive SHA256 changed')
const sharedStage = parseJson(gunzipSync(sharedStageArchive, { maxOutputLength: MAX_EVIDENCE_BYTES }), 'shared stage archive')
assert.equal(sharedStage.head, SHARED_STAGE_HEAD, 'Shared stage archive HEAD changed')
assert.ok(Array.isArray(sharedStage.stage), 'Shared stage archive must contain a stage inventory')
assert.equal(sharedStage.stage.length, EXPECTED_COUNTS.stageEntries, 'Shared stage inventory count changed')

const previousPackBytes = readRegularFile(repo, PREVIOUS_PACK_PATH, 'previous nickname inventory pack')
assert.equal(sha256(previousPackBytes), PREVIOUS_PACK_SHA256, 'Previous nickname inventory pack SHA256 changed')
const previousPack = parseJson(gunzipSync(previousPackBytes, { maxOutputLength: MAX_EVIDENCE_BYTES }), 'previous nickname inventory pack')
assert.equal(previousPack.format, 'tockteam-build-inventories-with-shared-stage-v1', 'Previous nickname inventory format changed')
assert.equal(previousPack.baseline?.path, SHARED_STAGE_PATH, 'Previous nickname pack references a different shared stage archive')
assert.equal(previousPack.baseline?.sha256, SHARED_STAGE_SHA256, 'Previous nickname pack shared stage pin changed')
assert.ok(Array.isArray(previousPack.snapshots), 'Previous nickname snapshots must be an array')
const previousAfterRows = previousPack.snapshots.filter(snapshot => snapshot.name === 'after.json')
assert.equal(previousAfterRows.length, 1, 'Previous nickname pack must contain exactly one after.json snapshot')
const previousAfterEntry = previousAfterRows[0]
assert.equal(previousAfterEntry.bytes, PREVIOUS_BASELINE_BYTES, 'Previous after snapshot byte count pin changed')
assert.equal(previousAfterEntry.sha256, PREVIOUS_BASELINE_SHA256, 'Previous after snapshot SHA256 pin changed')
assert.ok(previousAfterEntry.value && typeof previousAfterEntry.value === 'object' && !Array.isArray(previousAfterEntry.value), 'Previous after snapshot value must be an object')
assert.equal(previousAfterEntry.value.stage, null, 'Previous after snapshot must use the shared-stage reconstruction marker')
const previousAfterRaw = Buffer.from(JSON.stringify({ ...previousAfterEntry.value, stage: sharedStage.stage }) + '\n', 'utf8')
assert.ok(previousAfterRaw.length <= MAX_EVIDENCE_BYTES, 'Reconstructed previous after snapshot exceeds the evidence size limit')
assert.equal(previousAfterRaw.length, PREVIOUS_BASELINE_BYTES, 'Reconstructed previous after snapshot byte count changed')
assert.equal(sha256(previousAfterRaw), PREVIOUS_BASELINE_SHA256, 'Reconstructed previous after snapshot SHA256 changed')
const previousAfter = parseJson(previousAfterRaw, 'reconstructed previous after snapshot')
assert.equal(previousAfter.head, PREVIOUS_BASELINE_HEAD, 'Previous after snapshot HEAD changed')

assert.ok(packed.snapshots && typeof packed.snapshots === 'object' && !Array.isArray(packed.snapshots), 'Packed snapshots must be keyed by phase')
const snapshots = {}
for (const phase of ['before', 'after']) {
  const pin = packed.snapshots[phase]
  assert.ok(pin && typeof pin === 'object' && !Array.isArray(pin), `Missing packed ${phase} snapshot`)
  assert.equal(typeof pin.prefix, 'string', `${phase} snapshot prefix must be text`)
  assert.equal(typeof pin.suffix, 'string', `${phase} snapshot suffix must be text`)
  assert.ok(Number.isSafeInteger(pin.bytes) && pin.bytes >= 0 && pin.bytes <= MAX_EVIDENCE_BYTES, `${phase} snapshot bytes must fit the evidence size limit`)
  assert.match(pin.sha256, /^[0-9a-f]{64}$/u, `${phase} snapshot SHA256 must be lowercase hexadecimal`)
  const raw = Buffer.from(pin.prefix + JSON.stringify(sharedStage.stage) + pin.suffix, 'utf8')
  assert.ok(raw.length <= MAX_EVIDENCE_BYTES, `${phase} reconstructed snapshot exceeds the evidence size limit`)
  assert.equal(raw.length, pin.bytes, `${phase} reconstructed snapshot byte count changed`)
  assert.equal(sha256(raw), pin.sha256, `${phase} reconstructed snapshot SHA256 changed`)
  const inventoryPin = proof.inventories?.[phase]
  assert.ok(inventoryPin, `Proof is missing ${phase} inventory pin`)
  assert.equal(inventoryPin.bytes, raw.length, `${phase} proof inventory byte count changed`)
  assert.equal(inventoryPin.sha256, sha256(raw), `${phase} proof inventory SHA256 changed`)
  snapshots[phase] = parseJson(raw, `${phase} reconstructed snapshot`)
}

const before = snapshots.before
const after = snapshots.after
const build = parseJson(readRegularFile(reportRoot, 'build.json'), 'build.json')
assert.equal(before.archive?.sha256, PREVIOUS_BASELINE_ARCHIVE_SHA256, 'Current before snapshot prior archive pin changed')
assert.equal(before.head, proof.head)
assert.equal(after.head, proof.head)
assert.equal(build.head, proof.head)
assert.ok(Array.isArray(before.inputs) && Array.isArray(after.inputs) && Array.isArray(build.inputs), 'Before, after, and build source inputs must be arrays')
assert.equal(before.inputs.length, EXPECTED_COUNTS.inputs)
assert.deepEqual(after.inputs, before.inputs, 'Source inputs changed between before and after snapshots')
assert.deepEqual(build.inputs, before.inputs, 'Build input receipt differs from the admitted source inputs')
assert.ok(Array.isArray(before.dist) && Array.isArray(after.dist) && Array.isArray(build.dist), 'Before, after, and build dist inventories must be arrays')
assert.equal(before.dist.length, BEFORE_DIST_ENTRIES)
assert.equal(after.dist.length, EXPECTED_COUNTS.distEntries)
assert.equal(build.dist.length, EXPECTED_COUNTS.distEntries)
assert.deepEqual(after.dist, build.dist, 'After inventory differs from the completed build output')
assert.ok(Array.isArray(before.stage) && Array.isArray(after.stage), 'Before and after stage inventories must be arrays')
assert.equal(before.stage.length, EXPECTED_COUNTS.stageEntries)
assert.deepEqual(before.dist, previousAfter.dist, 'Current before dist differs from the independently reconstructed prior after inventory')
assert.deepEqual(before.stage, sharedStage.stage, 'Before stage inventory differs from the pinned shared archive')
assert.deepEqual(before.stage, previousAfter.stage, 'Current before stage differs from the independently reconstructed prior after inventory')
assert.deepEqual(after.stage, sharedStage.stage, 'After stage inventory differs from the pinned shared archive')
assert.deepEqual(after.stage, before.stage, 'The staged runtime changed during the build')
assert.deepEqual(build.node, before.node, 'Pinned Node differs between build and before inventories')
assert.deepEqual(before.node, previousAfter.node, 'Current before Node differs from the independently reconstructed prior after inventory')
assert.deepEqual(after.node, before.node, 'Pinned Node changed during the build')
assert.equal(build.stageUnchanged, true, 'Build receipt must certify the staged runtime remained unchanged')
assert.ok(Array.isArray(after.changedStage) && Array.isArray(after.removedStage), 'After inventory must record staged changes and removals')
assert.equal(after.changedStage.length, 0, 'Staged files changed during the build')
assert.equal(after.removedStage.length, 0, 'Staged files were removed during the build')

const admission = parseJson(readRegularFile(reportRoot, 'build-admission.json'), 'build-admission.json')
assert.equal(admission.head, proof.head, 'Build admission HEAD differs from the proof')
assert.equal(admission.before?.path, 'before.json', 'Build admission must refer to the before snapshot')
assert.equal(admission.before?.bytes, proof.inventories.before.bytes, 'Build admission byte count differs from the before snapshot')
assert.equal(admission.before?.sha256, proof.inventories.before.sha256, 'Build admission SHA256 differs from the before snapshot')

for (const phase of ['before', 'build', 'after']) {
  const result = parseJson(readRegularFile(reportRoot, `${phase}-result.json`), `${phase}-result.json`)
  assert.equal(result.phase, phase, `${phase} receipt phase mismatch`)
  assert.equal(result.head ?? result.owner?.head, proof.head, `${phase} receipt HEAD differs from the proof`)
  assert.equal(result.terminal?.code, 0, `${phase} process did not exit successfully`)
  assert.equal(result.terminal?.signal, null, `${phase} process exited by signal`)
  assert.equal(result.childTerminal?.code, 0, `${phase} child did not exit successfully`)
  assert.equal(result.childTerminal?.signal, null, `${phase} child exited by signal`)
  assert.deepEqual(result.failures, [], `${phase} receipt records failures`)
  assert.equal(result.homePreserved, true, `${phase} receipt did not preserve HOME`)
  assert.equal(result.checkPassed, true, `${phase} receipt checks failed`)
  assert.equal(result.cleanupPassed, true, `${phase} cleanup did not pass`)
  assert.equal(result.processCleanupPassed, true, `${phase} process cleanup did not pass`)
  assert.equal(result.tmpCleanup?.removed, true, `${phase} temporary root was not removed`)
  assert.equal(result.terminalInspectionPassed, true, `${phase} terminal inspection did not pass`)
  assert.equal(result.finalCensusPassed, true, `${phase} final process census did not pass`)
  assert.deepEqual(result.remainingOwned, [], `${phase} owned processes remain`)
  assert.deepEqual(result.unownedMarkerMatches, [], `${phase} unowned marker matches remain`)
  assert.deepEqual(result.unownedGroupMatches, [], `${phase} unowned process-group matches remain`)
}

const staticAdmission = parseJson(readRegularFile(reportRoot, 'static-admission.json'), 'static-admission.json')
assert.equal(staticAdmission.head, proof.head, 'Static admission HEAD differs from the proof')
assert.equal(staticAdmission.allPassed, true, 'Static admission did not pass')
assert.match(staticAdmission.scope, /no extension or app executed/iu, 'Static admission scope must state that no extension or app executed')
assert.ok(Array.isArray(staticAdmission.admitted), 'Static admission rows must be an array')
assert.equal(staticAdmission.admitted.length, 3, 'Expected exactly three static artifacts')
for (const row of staticAdmission.admitted) {
  assert.equal(row.staticAdmissionPassed, true, `${row.extensionId} static admission failed`)
  assert.equal(row.extensionCodeExecuted, false, `${row.extensionId} code was executed`)
}
const bundled = parseJson(gunzipSync(readRegularFile(reportRoot, 'before-bundled.json.gz'), { maxOutputLength: MAX_EVIDENCE_BYTES }), 'before-bundled.json.gz')
assert.equal(bundled.head, proof.head, 'Bundled static evidence HEAD differs from the proof')
assert.equal(bundled.admitted?.length, 3, 'Bundled static evidence must contain three artifacts')
const expectedExtensionIds = ['can-i-use', 'google-translate', 'kaomoji-search']
const sortedUniqueIds = rows => {
  const ids = rows.map(row => row.extensionId)
  assert.equal(new Set(ids).size, ids.length, 'Static evidence extension IDs must be unique')
  return ids.sort()
}
assert.deepEqual(sortedUniqueIds(bundled.admitted), expectedExtensionIds, 'Before bundle must contain exactly the admitted extensions')
assert.deepEqual(sortedUniqueIds(staticAdmission.admitted), expectedExtensionIds, 'Static admission must contain exactly the admitted extensions')
const beforeDist = new Map(before.dist.map(entry => [entry.path, entry]))
const afterDist = new Map(after.dist.map(entry => [entry.path, entry]))
const staticDirectories = {
  'google-translate': 'trusted-raycast',
  'kaomoji-search': 'trusted-raycast-kaomoji',
  'can-i-use': 'trusted-raycast-can-i-use',
}
function correlateStaticPins(pins, inventory, directory, extensionId, phase) {
  assert.ok(Array.isArray(pins), `${phase} ${extensionId} pins must be an array`)
  const expectedPaths = ['artifact.tar', 'build.json', 'child.mjs', 'resolution.mjs', `${extensionId}.png`]
    .map(name => `dist/${directory}/${name}`)
    .sort()
  const actualPaths = pins.map(pin => pin.path)
  assert.equal(new Set(actualPaths).size, actualPaths.length, `${phase} ${extensionId} static paths must be unique`)
  assert.equal(actualPaths.length, 5, `${phase} ${extensionId} must pin exactly five static files`)
  assert.deepEqual(actualPaths.sort(), expectedPaths, `${phase} ${extensionId} static paths changed`)
  for (const pin of pins) {
    const entry = inventory.get(pin.path)
    assert.ok(entry, `${phase} ${extensionId} ${pin.path} is missing from ${phase} dist inventory`)
    assert.equal(pin.bytes, entry.bytes, `${phase} ${extensionId} ${pin.path} byte count differs from ${phase} dist inventory`)
    assert.equal(pin.sha256, entry.sha256, `${phase} ${extensionId} ${pin.path} SHA256 differs from ${phase} dist inventory`)
  }
}
const stableIdentityFields = ['artifactSha256', 'command', 'extensionId', 'projectionSha256', 'react', 'reconciler', 'resolutionSha256']
for (const current of staticAdmission.admitted) {
  const prior = bundled.admitted.find(row => row.extensionId === current.extensionId)
  assert.ok(prior, `${current.extensionId} is missing from before-bundled evidence`)
  correlateStaticPins(prior.pins, beforeDist, staticDirectories[current.extensionId], current.extensionId, 'Before')
  correlateStaticPins(current.pins, afterDist, staticDirectories[current.extensionId], current.extensionId, 'After')
  assert.deepEqual(current.previousIdentity, prior.identity, `${current.extensionId} previous identity differs from before-bundled evidence`)
  for (const field of stableIdentityFields) {
    assert.equal(current.identity[field], prior.identity[field], `${current.extensionId} ${field} changed`)
  }
  assert.notEqual(current.identity.childSha256, prior.identity.childSha256, `${current.extensionId} child bytes were expected to change`)
  assert.notEqual(current.identity.metadataSha256, prior.identity.metadataSha256, `${current.extensionId} metadata bytes were expected to change`)
  assert.equal(typeof prior.childBase64, 'string', `${current.extensionId} before child bytes are missing`)
  const oldChildBytes = Buffer.from(prior.childBase64, 'base64')
  assert.equal(oldChildBytes.toString('base64'), prior.childBase64, `${current.extensionId} before child base64 is malformed`)
  const childPath = `dist/${staticDirectories[current.extensionId]}/child.mjs`
  const beforeChild = beforeDist.get(childPath)
  const afterChild = afterDist.get(childPath)
  assert.ok(beforeChild && afterChild, `${current.extensionId} child inventory pins are missing`)
  assert.equal(sha256(oldChildBytes), prior.identity.childSha256, `${current.extensionId} before child hash differs from its identity`)
  assert.equal(sha256(oldChildBytes), beforeChild.sha256, `${current.extensionId} before child hash differs from before inventory`)
  assert.equal(current.identity.childSha256, afterChild.sha256, `${current.extensionId} current child hash differs from after inventory`)
  const currentChildPin = current.pins.find(pin => pin.path === childPath)
  assert.ok(currentChildPin, `${current.extensionId} static admission child pin is missing`)
  assert.equal(currentChildPin.sha256, afterChild.sha256, `${current.extensionId} admitted child hash differs from after inventory`)
}

console.log(JSON.stringify({
  artifactsVerified: proof.artifacts.length,
  originalSnapshotsReconstructed: ['before', 'after'],
  inputs: EXPECTED_COUNTS.inputs,
  distEntries: EXPECTED_COUNTS.distEntries,
  stageEntries: EXPECTED_COUNTS.stageEntries,
  terminalPhasesVerified: ['before', 'build', 'after'],
  staticArtifactsAdmitted: staticAdmission.admitted.length,
  scope: 'Saved report evidence only; no application, native integration, or reproducibility claim was tested.',
}))
