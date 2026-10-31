import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, fstatSync, lstatSync, openSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

const repo = path.resolve(process.argv[2] || '/Users/taowang/projects/tockteam')
const root = path.join(repo, '.beads/reports/2026-10-31-raycast-compatibility-reconciliation')
const sourceHead = 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f'
const evidenceHead = 'def33c7dd0c3b2e23136767689c0b61130e2e515'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')

function readRegular(base, rel) {
  assert(rel && !rel.startsWith('/') && !rel.includes('\\') && rel.split('/').every(part => part && part !== '.' && part !== '..'), `unsafe relative path: ${rel}`)
  let full = base
  for (const part of rel.split('/')) {
    full = path.join(full, part)
    const stat = lstatSync(full)
    assert.equal(stat.isSymbolicLink(), false, `symlink path: ${rel}`)
  }
  const before = lstatSync(full)
  assert.equal(before.isFile(), true, `not a regular file: ${rel}`)
  assert(before.size <= 64 * 1024 * 1024, `oversized file: ${rel}`)
  const fd = openSync(full, 'r')
  try {
    const opened = fstatSync(fd)
    assert.equal(opened.dev, before.dev); assert.equal(opened.ino, before.ino)
    const bytes = readFileSync(fd)
    const after = fstatSync(fd)
    assert.equal(after.dev, opened.dev); assert.equal(after.ino, opened.ino); assert.equal(after.size, opened.size)
    return bytes
  } finally { closeSync(fd) }
}

function walk(base, rel = '') {
  const full = rel ? path.join(base, rel) : base
  const entries = readdirSync(full, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
  const files = []
  for (const entry of entries) {
    const child = rel ? `${rel}/${entry.name}` : entry.name
    const childFull = path.join(base, child)
    const stat = lstatSync(childFull)
    assert.equal(stat.isSymbolicLink(), false, `symlink in archive: ${child}`)
    if (entry.isDirectory()) files.push(...walk(base, child))
    else { assert.equal(entry.isFile(), true, `special file in archive: ${child}`); files.push(child) }
  }
  return files
}


const checks = JSON.parse(readRegular(root, 'checks.json'))
assert.equal(checks.schemaVersion, 1)
assert.equal(checks.sourceHead, sourceHead)
assert.equal(checks.evidenceHead, evidenceHead)
const artifactByPath = new Map()
for (const artifact of checks.artifacts) {
  assert.equal(artifactByPath.has(artifact.archivePath), false, `duplicate artifact: ${artifact.archivePath}`)
  artifactByPath.set(artifact.archivePath, artifact)
  assert(!artifact.archivePath.startsWith('node_modules/') && !artifact.archivePath.startsWith('.stage/'), `tool artifact copied: ${artifact.archivePath}`)
  const bytes = readRegular(root, artifact.archivePath)
  assert.equal(bytes.length, artifact.bytes, `artifact size mismatch: ${artifact.archivePath}`)
  assert.equal(sha(bytes), artifact.sha256, `artifact hash mismatch: ${artifact.archivePath}`)
}
const expectedFiles = [...artifactByPath.keys(), 'checks.json'].sort()
assert.deepEqual(walk(root).sort(), expectedFiles, 'archive has missing or unpinned files')

const sourcePins = JSON.parse(readRegular(root, 'data/current-source-pins.json'))
assert.equal(sourcePins.checkpoint, sourceHead)
assert.equal(sourcePins.pins.length, 1057)
assert.equal(checks.sources.length, 1057)
assert.deepEqual(checks.sources.map(x => x.path), sourcePins.pins.map(x => x.path))
for (let index = 0; index < checks.sources.length; index++) {
  const row = checks.sources[index]
  assert(!row.path.startsWith('node_modules/') && !row.path.startsWith('.stage/'))
  const checkout = readRegular(repo, row.path)
  assert.equal(checkout.length, row.bytes, `source size changed: ${row.path}`)
  assert.equal(sha(checkout), row.sha256, `source checkout changed: ${row.path}`)
  assert.deepEqual(sourcePins.pins[index], row, `source pin row differs: ${row.path}`)
}

const data = name => JSON.parse(readRegular(root, `data/${name}`))
const currentLedger = data('compatibility-ledger.json')
const currentMember = data('member-evidence.json')
const pathMap = data('semantic-path-map.json')
const outputManifest = data('assembly-manifest.json')
const oldLedgerAlias = checks.legacyInputs.ledger
const oldMemberAlias = checks.legacyInputs.member
const dcManifestAlias = checks.legacyInputs.dcManifest
const oldLedger = JSON.parse(readRegular(root, oldLedgerAlias))
const oldMember = JSON.parse(readRegular(root, oldMemberAlias))
const dcManifest = JSON.parse(readRegular(root, dcManifestAlias))
for (const [name, bytes, expectedSha] of [
  ['data/current-source-pins.json', 423077, '2738a65c8c3fd30bea5174ecde6374a01711dd60e0d073ac633064f1f4e82aea'],
  ['data/compatibility-ledger.json', 848153, '62864549aa53b00208638caed39d4ab05f18599fc437b9b352ebf9735e9c21cb'],
  ['data/member-evidence.json', 2113167, '32e1b3218618d5bd9e0ff45d4634c667fe7416e3567038f0d5202bcc4d805f53'],
  ['data/semantic-path-map.json', 102200, '38da3c50ad92d70acbd1150a0472c70002fb56f8f00f91afaa74d655b646b211'],
]) {
  const b = readRegular(root, name)
  assert.equal(b.length, bytes); assert.equal(sha(b), expectedSha)
}
assert.equal(outputManifest.sourceHead, sourceHead)
assert.equal(outputManifest.evidenceHead, evidenceHead)
assert.equal(outputManifest.counts.currentSourcePins, 1057)
assert.equal(outputManifest.counts.changedScopePaths, 387)
assert.equal(outputManifest.counts.scopeAdded, 247)
assert.equal(outputManifest.counts.scopeModified, 140)
assert.equal(outputManifest.counts.sourceScriptPaths, 99)
assert.equal(outputManifest.counts.stylesheetPaths, 1)
assert.equal(outputManifest.counts.codePaths, 100)
assert.equal(outputManifest.counts.modifiedCodePaths, 39)
assert.equal(outputManifest.counts.addedCodePaths, 61)
assert.equal(outputManifest.counts.originalVerificationValuesPreserved, 271)
assert.equal(outputManifest.counts.memberEvidence, 510)
assert.equal(outputManifest.counts.assertionLocations, 809)
assert.equal(checks.counts.currentSourcePins, 1057)
assert.equal(checks.counts.changedScopePaths, 387)
assert.equal(checks.counts.codePaths, 100)
assert.equal(checks.counts.sourceScriptPaths, 99)
assert.equal(checks.inputs.filter(row => row.manifest === 'e78').length, 15)
assert.equal(checks.inputs.filter(row => row.manifest === 'dc').length, 15)
for (const version of ['e78', 'dc']) {
  const manifest = version === 'e78' ? outputManifest : dcManifest
  const inputRows = new Map(manifest.inputs.map(row => [row.name, row]))
  const aliases = checks.inputs.filter(row => row.manifest === version)
  for (const alias of aliases) {
    const original = inputRows.get(alias.name)
    assert.ok(original, `unlisted ${version} manifest input: ${alias.name}`)
    assert.equal(alias.originalPath, original.path)
    assert.equal(alias.bytes, original.bytes)
    assert.equal(alias.sha256, original.sha256)
    const copied = readRegular(root, alias.archivePath)
    assert.equal(copied.length, original.bytes); assert.equal(sha(copied), original.sha256)
  }
}
assert.equal(checks.references.length, 59)
const reportIndex = new Map(outputManifest.reports.map(row => [row.path, row]))
for (const reference of checks.references) {
  const pinned = reportIndex.get(reference.originalPath)
  assert.ok(pinned, `report ref not present in assembly manifest: ${reference.originalPath}`)
  assert.equal(reference.bytes, pinned.bytes); assert.equal(reference.sha256, pinned.sha256)
}

assert.deepEqual(Object.keys(oldLedger.verification), Object.keys(currentLedger.verification).filter(key => Object.hasOwn(oldLedger.verification, key)))
for (const [key, value] of Object.entries(oldLedger.verification)) assert.deepEqual(currentLedger.verification[key], value, `historical verification changed: ${key}`)
assert.equal(Object.keys(oldLedger.verification).length, 271)
assert.deepEqual(currentLedger.requirements, oldLedger.requirements)
assert.deepEqual(currentLedger.explicitExceptions, oldLedger.explicitExceptions)
assert.deepEqual(currentLedger.invariants, oldLedger.invariants)
assert.equal(currentLedger.requirements.length, 37)
assert.equal(currentLedger.explicitExceptions.length, 3)
assert.equal(currentLedger.invariants.length, 6)
assert.deepEqual(currentMember.records, oldMember.records)
assert.deepEqual(currentMember.historicalEvidence, oldMember.evidence)
assert.deepEqual(currentMember.historicalMetadata, Object.fromEntries(Object.entries(oldMember).filter(([key]) => key !== 'records' && key !== 'evidence')))
assert.equal(currentMember.records.length, 131)
assert.equal(currentMember.historicalEvidence.length, 510)
assert.equal(currentMember.evidence.length, 510)
assert.equal(currentMember.evidence.reduce((n, item) => n + (item.current?.assertions?.length ?? 0), 0), 809)
assert.deepEqual(currentMember.summary, { ...oldMember.summary, source: 270, test: 240, assertionLocations: 809, semanticProof: false })
for (const flags of [
  currentLedger, currentMember, sourcePins, pathMap,
]) for (const key of ['sourceIndexComplete','semanticReconciliationComplete','requirementAuditComplete','fullAcceptance','goalComplete','currentRootSelectionMembershipEstablished','semanticAcceptance']) if (Object.hasOwn(flags, key)) assert.equal(flags[key], false, `${key} must remain false`)
for (const [key, value] of Object.entries(outputManifest.flags)) if (typeof value === 'boolean') assert.equal(value, false, `${key} must remain false`)
for (const [key, value] of Object.entries(checks.state)) if (typeof value === 'boolean' && /Acceptance|Complete|Readiness|Build|Membership/.test(key)) assert.equal(value, false, `${key} must remain false`)

assert.equal(pathMap.paths.length, 100)
assert.equal(pathMap.paths.filter(x => x.change === 'modified').length, 39)
assert.equal(pathMap.paths.filter(x => x.change === 'added').length, 61)
assert.equal(pathMap.paths.filter(x => x.path.startsWith('src/') || x.path.startsWith('scripts/')).length, 99)
assert.equal(pathMap.paths.filter(x => x.path === 'plugins/skins/src/client/tailwind.css').length, 1)
assert.equal(pathMap.expectedSourceScriptPaths, 99)
assert.equal(pathMap.expectedStylesheetPaths, 1)
assert.equal(pathMap.expectedCodePaths, 100)
assert.equal(pathMap.semanticAcceptance, false); assert.equal(pathMap.fullAcceptance, false)

for (const output of outputManifest.outputs) {
  const bytes = readRegular(root, `data/${output.path}`)
  assert.equal(bytes.length, output.bytes); assert.equal(sha(bytes), output.sha256)
}
const expectedRootProjection = ['assembly-manifest.json','compatibility-ledger.json','current-source-pins.json','member-evidence.json','semantic-path-map.json']
assert.deepEqual(checks.rootProjection.map(row => row.path).sort(), expectedRootProjection)
for (const row of checks.rootProjection) {
  const rootBytes = readRegular(root, row.path)
  const dataBytes = readRegular(root, row.dataPath)
  assert.equal(rootBytes.length, row.bytes); assert.equal(sha(rootBytes), row.sha256)
  assert.deepEqual(rootBytes, dataBytes, `root projection differs from data copy: ${row.path}`)
}
assert.equal(sha(readRegular(root, 'compatibility-ledger.json')), '62864549aa53b00208638caed39d4ab05f18599fc437b9b352ebf9735e9c21cb')
assert.equal(checks.references.length, 59)
for (const reference of checks.references) {
  const bytes = readRegular(root, reference.archivePath)
  const current = readRegular(repo, reference.originalPath)
  assert.equal(bytes.length, reference.bytes); assert.equal(sha(bytes), reference.sha256)
  assert.deepEqual(bytes, current, `report reference copy differs: ${reference.originalPath}`)
}
assert.deepEqual(readRegular(repo, checks.outerReport.originalPath), readRegular(root, checks.outerReport.archivePath))
for (const entry of checks.inputs) {
  const bytes = readRegular(root, entry.archivePath)
  assert.equal(bytes.length, entry.bytes); assert.equal(sha(bytes), entry.sha256)
}
assert.equal(checks.state.fullAcceptance, false)
assert.equal(checks.state.semanticAcceptance, false)
assert.equal(checks.state.executionReadiness, false)
console.log(JSON.stringify({ passed: true, artifacts: checks.artifacts.length, sourcePins: checks.sources.length, reports: checks.references.length, historicalVerification: 271, requirements: 37, clauses: 131, exclusions: 3, invariants: 6, evidence: 510, assertions: 809, fullAcceptance: false, savedDataAndCurrentSourceOnly: true }))
