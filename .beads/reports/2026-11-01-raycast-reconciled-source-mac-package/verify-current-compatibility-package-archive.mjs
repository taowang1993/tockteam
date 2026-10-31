import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'

const repo = resolve(process.argv[2] || '/Users/taowang/projects/tockteam')
const report = '.beads/reports/2026-11-01-raycast-reconciled-source-mac-package'
const root = join(repo, report), MAX = 128 * 1024 * 1024
const SOURCE = 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f'
const EXECUTION = '9e209e0971916f970148d7c0bfbdc202f67d6f29'
const BUILD = '58487e51e68ecf62b6018b7b33633049b0b52874'
const NODE = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const CPU = '.beads/reports/2026-11-01-raycast-reconciled-source-mac-build'
const SHARED = '.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/build-after.json.gz'
const WORK = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const OWNER = '/Users/taowang/projects/tockteam/.cache/raycast-reconciled-package.noindex-NoAhNm'
const INNER = '/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-mT8qnq'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const json = bytes => JSON.parse(bytes.toString('utf8'))
function checked(base, relative) {
  assert.ok(typeof relative === 'string' && relative && !isAbsolute(relative) && !relative.includes('\\') && !relative.includes('\0'))
  const parts = relative.split('/'); assert.ok(parts.every(part => part && part !== '.' && part !== '..'))
  let current = base
  for (const [index, part] of parts.entries()) {
    current = join(current, part); const stat = lstatSync(current)
    assert.equal(stat.isSymbolicLink(), false, relative)
    assert.equal(index === parts.length - 1 ? stat.isFile() : stat.isDirectory(), true, relative)
    if (index === parts.length - 1) assert.ok(stat.size <= MAX, relative)
  }
  return current
}
const read = name => readFileSync(checked(root, name))
const readRepo = name => readFileSync(checked(repo, name))
const decode = bytes => json(gunzipSync(bytes, { maxOutputLength: MAX }))
function files(base, prefix = '') {
  return readdirSync(join(base, prefix), { withFileTypes: true }).flatMap(entry => {
    const name = prefix ? prefix + '/' + entry.name : entry.name, stat = lstatSync(join(base, name))
    assert.equal(stat.isSymbolicLink(), false, name)
    if (stat.isDirectory()) return files(base, name)
    assert.equal(stat.isFile(), true, name); return [name]
  })
}
const checks = json(read('checks.json'))
assert.equal(checks.schemaVersion, 1); assert.equal(checks.report, report)
assert.equal(checks.sourceHead, SOURCE); assert.equal(checks.executionHead, EXECUTION); assert.equal(checks.sourceBuildHead, BUILD)
assert.equal(checks.checksSidecar, false); assert.equal(checks.sha256, undefined)
for (const key of ['privatePackageBuilt', 'staticPackageAdmissionPassed']) assert.equal(checks.flags[key], true, key)
for (const key of ['appLaunched', 'installedAcceptance', 'nativeAcceptance', 'visualAcceptance', 'providerAcceptance', 'humanAcceptance', 'fullAcceptance', 'fullGoalComplete', 'requirementAuditComplete', 'sourceIndexComplete', 'dependenciesSealed']) assert.equal(checks.flags[key], false, key)
assert.ok(Array.isArray(checks.artifacts) && Array.isArray(checks.sources) && Array.isArray(checks.references))
const names = new Set(), originals = new Map()
for (const row of checks.artifacts) {
  assert.equal(names.has(row.path), false, row.path); names.add(row.path)
  const bytes = read(row.path); assert.equal(bytes.length, row.bytes, row.path); assert.equal(hash(bytes), row.sha256, row.path)
  if (row.originalPath) {
    const existing = originals.get(row.originalPath)
    if (existing) assert.equal(existing.sha256, row.sha256)
    originals.set(row.originalPath, row)
  }
}
assert.deepEqual(files(root).sort(), [...names, 'checks.json'].sort())
for (const name of ['report.md', 'summary.json', 'compatibility-ledger.json', 'evidence-pack.json.gz', 'evidence-config.json', 'evidence-receipt.json', 'post-review.md', 'prelaunch-review.md', 'verify-current-compatibility-package-archive.mjs']) assert.equal(names.has(name), true, name)
for (const row of [...checks.sources, ...checks.references]) {
  const bytes = readRepo(row.path); assert.equal(bytes.length, row.bytes, row.path); assert.equal(hash(bytes), row.sha256, row.path)
}
assert.equal(checks.sources.length, 1057)
assert.equal(new Set(checks.sources.map(row => row.path)).size, 1057)
const cpuLedgerBytes = readRepo(CPU + '/compatibility-ledger.json')
assert.equal(hash(cpuLedgerBytes), '71b70cc0bcfebc71fb6b33a070dc00a96b62e00f6d68a96bca8522530e6f0482')
const prior = json(cpuLedgerBytes)
assert.deepEqual(checks.sources.map(row => [row.path, row.sha256]).sort(), prior.sourcePins.map(row => [row.path, row.sha256]).sort())
const reportBytes = read('report.md'); assert.deepEqual(reportBytes, readRepo(report + '.md'))
assert.equal(hash(reportBytes), '12ba00ba9fb75c9bf7a2103b868190de90cdbc7f82b3bc5263036fe525a065d4')
const summaryBytes = read('summary.json'), summary = json(summaryBytes)
assert.equal(hash(summaryBytes), 'cdcaef020be11b8ad9c4f8bd570091b90e37a124e47862cb8733d9998504740f')
assert.deepEqual(summary.counts, { inputs: 3123, distEntries: 225, distFiles: 207, stageEntries: 292383, electronEntries: 586, capturedActorRows: 11 })
assert.deepEqual(checks.counts, summary.counts)
const packBytes = read('evidence-pack.json.gz'), pack = decode(packBytes)
assert.equal(hash(packBytes), 'f840df99e3e8afdb6cd213d0d453344d5a79dab9baf84f467ea1024a0041f3b5')
assert.equal(pack.provenance.currentHead, EXECUTION); assert.equal(pack.provenance.executionHead, EXECUTION)
assert.equal(pack.provenance.sourceHead, SOURCE); assert.equal(pack.provenance.sourceBuildHead, BUILD)
assert.equal(pack.provenance.stagedNode.sha256, NODE)
const config = json(read('evidence-config.json'))
assert.equal(hash(read('evidence-config.json')), pack.provenance.config.sha256)
assert.equal(config.ownerRoot, OWNER); assert.equal(config.expected.currentHead, EXECUTION)
assert.equal(config.expected.executionHead, BUILD); assert.equal(config.expected.sourceHead, SOURCE)
const sharedBytes = readRepo(SHARED)
assert.equal(hash(sharedBytes), 'ea1397241c0077001ee7ae13f5385006161d2c73b627242d063067e4aa3297e4')
assert.equal(pack.provenance.sharedStage.sha256, hash(sharedBytes))
const shared = decode(sharedBytes), stageText = JSON.stringify(shared.stage)
assert.equal(shared.stage.length, 292383)
const snapshots = {}, snapshotRaw = {}
for (const phase of ['before', 'after']) {
  const pin = pack.snapshots[phase], raw = Buffer.from(pin.prefix + stageText + pin.suffix)
  assert.equal(raw.length, pin.bytes); assert.equal(hash(raw), pin.sha256)
  assert.equal(raw.length, summary.snapshots[phase].bytes); assert.equal(hash(raw), summary.snapshots[phase].sha256)
  snapshots[phase] = json(raw); snapshotRaw[phase] = raw
}
function unpack(pin, label) {
  const raw = Buffer.from(pin.data, 'base64')
  assert.equal(raw.length, pin.bytes, label); assert.equal(hash(raw), pin.sha256, label); return raw
}
for (const [name, pin] of Object.entries(pack.files)) unpack(pin, name)
const evidenceBytes = unpack(pack.packageEvidence, 'package evidence'), evidence = json(evidenceBytes)
assert.equal(evidenceBytes.length, 572309); assert.equal(hash(evidenceBytes), '20e458d73d80e42adc1621711c68817f260b505be375af73e9a810a6e2b46e9e')
const before = snapshots.before, after = snapshots.after
for (const value of [before, evidence, after]) { assert.equal(value.head, EXECUTION); assert.equal(value.sourceBuildHead, BUILD); assert.equal(value.inputs.length, 3123); assert.equal(value.node.sha256, NODE) }
for (const key of ['inputs', 'dist', 'stage', 'node', 'electron']) assert.deepEqual(before[key], after[key], key)
assert.deepEqual(before.inputs, evidence.inputs); assert.deepEqual(before.node, evidence.node)
assert.deepEqual(before.stage, shared.stage); assert.equal(before.dist.length, 225); assert.equal(before.dist.filter(row => row.sha256).length, 207)
assert.equal(before.electron.length, 586); assert.equal(after.packageBundleUnchanged, true)
assert.equal(after.packageReceipt.sha256, hash(evidenceBytes))
for (const value of [evidence, after]) { assert.equal(value.launched, false); assert.equal(value.installed, false) }
for (const key of ['admissionPassed', 'sharedDistUnchanged', 'sharedStageUnchanged', 'electronInputUnchanged', 'homePreserved']) assert.equal(evidence[key], true, key)
for (const key of ['addonLoaded', 'dependencyTreeSealed', 'fullGoalComplete']) assert.equal(evidence[key], false, key)
const cpuPackBytes = readRepo(CPU + '/inventories-pack.json.gz')
assert.equal(hash(cpuPackBytes), '39e272859fe353e7ad45c7b405785bdb8d53ecb806ea359765fc4f2dc8053242')
const cpuPack = decode(cpuPackBytes), cpuAfterRaw = Buffer.from(cpuPack.snapshots.after.prefix + stageText + cpuPack.snapshots.after.suffix)
assert.equal(hash(cpuAfterRaw), '31ff7d3dc38a4b2bd98d58fae2ce882e77bcbd1afcbe5ce618698dae6c8d6035')
const cpuAfter = json(cpuAfterRaw)
assert.deepEqual(before.dist, cpuAfter.dist); assert.deepEqual(before.stage, cpuAfter.stage); assert.deepEqual(before.node, cpuAfter.node)
const beforeInputs = new Map(before.inputs.map(row => [row.path, row]))
for (const row of cpuAfter.inputs) if (!row.path.startsWith('external:') && row.path !== '.beads/reports/2026-10-31-raycast-compatibility-reconciliation/compatibility-ledger.json') assert.deepEqual(beforeInputs.get(row.path), row, row.path)
const rawFile = name => unpack(pack.files[name], name), fileJson = name => json(rawFile(name))
const owner = fileJson('owner.json'), preflightBytes = rawFile('preflight.json'), preflight = json(preflightBytes)
assert.equal(owner.head, EXECUTION); assert.equal(owner.sourceHead, SOURCE); assert.equal(owner.sourceBuildHead, BUILD)
assert.equal(hash(preflightBytes), owner.preflight.sha256); assert.equal(hash(preflightBytes), '8113d87213284f6dd3a8061ea04820d8cf5747e54be139bc748d08323ee30d67')
assert.equal(preflight.proofPins.length, 29); assert.equal(preflight.declaredSourcePinsChecked, 1057)
assert.equal(hash(JSON.stringify(before.electron)), preflight.electron.treeSha256)
for (const pin of preflight.proofPins) {
  const archived = originals.get(pin.path); assert.ok(archived, pin.path)
  assert.equal(archived.bytes, pin.bytes); assert.equal(archived.sha256, pin.sha256)
}
let actorRows = 0
for (const [phase, count] of [['before', 1], ['package', 9], ['after', 1]]) {
  const resultRaw = rawFile(phase + '-result.json'), launchedRaw = rawFile(phase + '-launched.json')
  const result = json(resultRaw), launched = json(launchedRaw)
  assert.deepEqual(resultRaw, unpack(pack.phaseEvidence[phase].result, phase + ' result'))
  assert.deepEqual(launchedRaw, unpack(pack.phaseEvidence[phase].launched, phase + ' launch'))
  assert.equal(result.phase, phase); assert.equal(launched.phase, phase)
  assert.deepEqual(result.terminal, { code: 0, signal: null }); assert.deepEqual(result.childTerminal, { code: 0, signal: null })
  for (const key of ['checkPassed', 'childClosed', 'processCleanupPassed', 'cleanupPassed', 'terminalInspectionPassed', 'homePreserved', 'finalCensusPassed', 'preflightCensusPassed']) assert.equal(result[key], true, phase + ':' + key)
  for (const key of ['remainingOwned', 'unresolvedOwnership', 'unownedMarkerMatches', 'unownedGroupMatches', 'failures']) assert.deepEqual(result[key], [], phase + ':' + key)
  assert.equal(result.tmpCleanup.removed, true); assert.equal(result.securityAgent, undefined); assert.equal(result.securityAgentReceipt, undefined)
  assert.equal(result.owner.head, EXECUTION); assert.equal(result.rootPid, launched.pid); assert.equal(launched.pid, launched.group)
  assert.equal(launched.homePreserved, true); assert.equal(launched.node, config.stagedNode.path)
  const captured = result.observed.find(row => row.pid === launched.pid); assert.ok(captured); assert.equal(captured.birth, launched.birth)
  assert.equal(result.observed.length, count); actorRows += count
}
assert.equal(actorRows, 11); assert.equal(pack.counts.observedActorRows, 11)
const admission = fileJson('package-admission.json')
assert.equal(admission.head, EXECUTION); assert.equal(admission.before.sha256, hash(snapshotRaw.before))
const creator = fileJson('creator-result.json')
assert.equal(creator.built, true); assert.equal(creator.launched, false); assert.equal(creator.installed, false)
assert.equal(creator.adHoc, true); assert.equal(creator.notarized, false); assert.equal(creator.homePreserved, true)
assert.equal(creator.inspection.node.executed, false); assert.equal(creator.inspection.assetCount, 66)
assert.equal(creator.inspection.assetsVerified, true); assert.equal(creator.inspection.noticesVerified, true)
assert.equal(creator.work, INNER); assert.deepEqual(creator.bundle, evidence.bundle)
assert.deepEqual(evidence.bundle, summary.bundle); assert.equal(evidence.bundle.sha256, 'e66a87c74f09b6683fad76fbff943dab6662732cfe870e503fbd7c52c16f3a95')
assert.deepEqual(evidence.bundle, { schemaVersion: 1, sha256: 'e66a87c74f09b6683fad76fbff943dab6662732cfe870e503fbd7c52c16f3a95', files: 233157, directories: 41012, symlinks: 18845, bytes: 3101896483 })
assert.equal(evidence.appInput.entries, 163); assert.equal(evidence.appInput.files, 156)
assert.equal(evidence.completeDeploySource.entries, 225); assert.equal(evidence.completeDeploySource.files, 207)
assert.equal(evidence.privateStage.entries, 292383); assert.equal(evidence.shippedFiles, 149); assert.equal(evidence.physicalUnpackedFiles, 72)
assert.equal(evidence.extraResources.length, 7); assert.equal(evidence.packagedFiles.length, 149)
const dist = new Map(before.dist.map(row => [row.path, row]))
for (const row of evidence.packagedFiles) { const expected = dist.get(row.path); assert.ok(expected); for (const key of ['bytes', 'sha256', 'mode']) assert.equal(row[key], expected[key], row.path + ':' + key) }
assert.equal(evidence.explicitResourceExclusion.source.bytes, 0)
assert.equal(evidence.explicitResourceExclusion.source.path, '.stage/node-runtime/lib/node_modules/pnpm/dist/node_modules/undici/lib/llhttp/.gitkeep')
for (const name of ['package-creator-command.json', 'package-signature-command.json']) { const result = fileJson(name); assert.equal(result.code, 0); assert.equal(result.signal, null) }
const signature = rawFile('package-signature.stderr').toString('utf8') + rawFile('package-signature.stdout').toString('utf8')
assert.match(signature, /Signature=adhoc/u); assert.doesNotMatch(signature, /^Authority=/mu)
for (const name of ['package.npmrc', 'package-global.npmrc']) assert.equal(rawFile(name).length, 0)
assert.equal(evidence.packageConfiguration.registry, 'https://registry.npmjs.org/')
assert.equal(evidence.packageConfiguration.ambientRegistryAuthAndNodePreloadsRemoved, true)
const ledgerBytes = read('compatibility-ledger.json'), ledger = json(ledgerBytes)
assert.equal(hash(ledgerBytes), 'a76e49e5aa948ff35d67377b7a4a5d058a19ddca5f65f9dba3e240c5d2eff569')
assert.equal(Object.keys(prior.verification).length, 274); assert.equal(Object.keys(ledger.verification).length, 275)
for (const [key, value] of Object.entries(prior.verification)) assert.deepEqual(ledger.verification[key], value, key)
assert.deepEqual(Object.keys(ledger.verification).filter(key => !(key in prior.verification)), ['reconciledSourceMacPackage'])
for (const key of ['sourcePins', 'requirements', 'explicitExceptions', 'invariants', 'currentReconciliation', 'currentCpuBuild']) assert.deepEqual(ledger[key], prior[key], key)
assert.equal(ledger.sourcePins.length, 1057); assert.equal(ledger.requirements.length, 37)
assert.equal(ledger.requirements.reduce((sum, group) => sum + group.members.length, 0), 131)
assert.equal(ledger.explicitExceptions.length, 3); assert.equal(ledger.invariants.length, 6)
for (const key of ['fullAcceptance', 'goalComplete', 'sourceIndexComplete', 'requirementAuditComplete', 'currentRootSelectionMembershipEstablished']) assert.equal(ledger[key], false, key)
const record = ledger.currentPrivateMacPackage
assert.deepEqual(record, ledger.verification.reconciledSourceMacPackage)
assert.equal(record.executionHead, EXECUTION); assert.equal(record.sourceHead, SOURCE); assert.equal(record.sourceBuildHead, BUILD)
assert.equal(record.privatePackageBuilt, true); assert.equal(record.staticPackageAdmissionPassed, true)
assert.equal(record.inputLedger.sha256, hash(cpuLedgerBytes)); assert.equal(record.summary.sha256, hash(summaryBytes)); assert.equal(record.report.sha256, hash(reportBytes))
for (const key of ['fullAcceptance', 'goalComplete', 'semanticAcceptance', 'sourceIndexComplete', 'requirementAuditComplete', 'installedAcceptance', 'nativeAcceptance', 'nativeAddonLoaded', 'visualAcceptance', 'providerAcceptance', 'humanAcceptance', 'appLaunched', 'notarized', 'dependencyTreeSealed']) assert.equal(record[key], false, key)
console.log(JSON.stringify({ passed: true, report, artifacts: checks.artifacts.length, sourcePins: checks.sources.length, references: checks.references.length, inputs: 3123, distEntries: 225, stageEntries: 292383, electronEntries: 586, observedActorRows: 11, shippedFiles: 149, physicallyUnpackedFiles: 72, assets: 66, priorVerificationRecords: 274, verificationRecords: 275, noBuildOrProcessQueries: true, appLaunched: false, installed: false }, null, 2))
