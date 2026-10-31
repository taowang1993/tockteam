import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'

const repo = resolve(process.argv[2] || '/Users/taowang/projects/tockteam')
const report = '.beads/reports/2026-11-01-raycast-reconciled-source-mac-build'
const root = join(repo, report)
const MAX = 128 * 1024 * 1024
const HEAD = '58487e51e68ecf62b6018b7b33633049b0b52874'
const SOURCE_HEAD = 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f'
const NODE = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const SHARED = '.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/build-after.json.gz'
const SHARED_SHA = 'ea1397241c0077001ee7ae13f5385006161d2c73b627242d063067e4aa3297e4'
const PRIOR_INVENTORIES = '.beads/reports/2026-10-31-raycast-ownership-mac-build/inventories.json.gz'
const PRIOR_INVENTORIES_SHA = '2facf87c293fb2f6c1ef5193366a413d0f6295ef813459bc93c9d2f083af8e1a'
const PRIOR_STATIC = '.beads/reports/2026-10-31-raycast-controls-mac-build/static-admission.json'
const PRIOR_STATIC_SHA = 'fd04048a0e7495547f5ff612853dfa51da72d11bae4c47ed54dafb4c81021361'
const OLD_LEDGER = '.beads/reports/2026-10-31-raycast-compatibility-reconciliation/compatibility-ledger.json'
const OLD_LEDGER_SHA = '62864549aa53b00208638caed39d4ab05f18599fc437b9b352ebf9735e9c21cb'
const SOURCE_INDEX = '.beads/reports/2026-10-31-raycast-compatibility-reconciliation/current-source-pins.json'
const SOURCE_INDEX_SHA = '2738a65c8c3fd30bea5174ecde6374a01711dd60e0d073ac633064f1f4e82aea'
const SOURCE_CHECKS = '.beads/reports/2026-10-31-raycast-compatibility-reconciliation/checks.json'
const SOURCE_CHECKS_SHA = 'f22f687862b228dbc8dcaaaf4b5d44b8c0b3eb19c6240d187de4e986568f8f77'
const GUARD_REPORT = '.beads/reports/2026-10-31-raycast-compatibility-build-ledger-fence.md'
const GUARD_REPORT_SHA = 'e002fe15d7498b008eba2daebfb3a61f52cccd76d382d75cb5de58b22615bb5f'
const GUARD_CHECKS = '.beads/reports/2026-10-31-raycast-compatibility-build-ledger-fence/checks.json'
const GUARD_CHECKS_SHA = 'f835b46e0cd21fa060115994a0835d6b35a7e1dba3a621b5ba8fd0ef31323b84'
const WORK = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const TOOL_ROWS = [
  ['current-compatibility-build-v2-driver.mjs', '1752a596c057350b8ef426f29844d2cd289c523109b53c4cdc285f97f831286c'],
  ['current-compatibility-build-v2-supervisor.mjs', 'dc8d292ffb47ff7876075839513647d7635342e24bba15112a92174fb02e88dc'],
  ['current-compatibility-build-process-custody.mjs', '0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41'],
]
const hash = bytes => createHash('sha256').update(bytes).digest('hex')

const rootStat = lstatSync(root)
assert.equal(rootStat.isSymbolicLink(), false)
assert.equal(rootStat.isDirectory(), true)

function checkedPath(base, path) {
  assert.equal(typeof path, 'string')
  assert.ok(path && !isAbsolute(path) && !path.includes('\\') && !path.includes('\0'))
  const parts = path.split('/')
  assert.ok(parts.every(part => part && part !== '.' && part !== '..'))
  let current = base
  for (const [index, part] of parts.entries()) {
    current = join(current, part)
    const stat = lstatSync(current)
    assert.equal(stat.isSymbolicLink(), false, path)
    assert.equal(index === parts.length - 1 ? stat.isFile() : stat.isDirectory(), true, path)
    if (index === parts.length - 1) assert.ok(stat.size <= MAX, path)
  }
  return current
}

function readArchive(path) {
  return readFileSync(checkedPath(root, path))
}

function readRepo(path) {
  return readFileSync(checkedPath(repo, path))
}

function json(bytes) {
  return JSON.parse(bytes.toString('utf8'))
}

function decode(bytes) {
  let raw
  try {
    raw = gunzipSync(bytes, { maxOutputLength: MAX })
  } catch {
    raw = bytes
  }
  assert.ok(raw.length <= MAX)
  return json(raw)
}

function entries(rootPath, prefix = '') {
  return readdirSync(join(rootPath, prefix), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap(entry => {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name
    const absolute = join(rootPath, relative)
    const stat = lstatSync(absolute)
    assert.equal(stat.isSymbolicLink(), false, relative)
    if (entry.isDirectory()) return entries(rootPath, relative)
    assert.ok(entry.isFile(), relative)
    assert.ok(stat.size <= MAX, relative)
    return [relative]
  })
}

const checks = json(readArchive('checks.json'))
assert.equal(checks.schemaVersion, 1)
assert.equal(checks.report, report)
assert.equal(checks.sourceHead, SOURCE_HEAD)
assert.equal(checks.executionHead, HEAD)
assert.equal(checks.checksSidecar, false)
assert.equal(checks.sha256, undefined)
assert.equal(checks.flags.productCpuBuildPassed, true)
assert.equal(checks.flags.packageBuilt, false)
assert.equal(checks.flags.appLaunched, false)
assert.equal(checks.flags.nativeAcceptance, false)
assert.equal(checks.flags.visualAcceptance, false)
assert.equal(checks.flags.installedAcceptance, false)
assert.equal(checks.flags.fullAcceptance, false)
assert.equal(checks.flags.fullGoalComplete, false)
assert.equal(checks.flags.dependenciesSealed, false)
assert.equal(checks.flags.requirementAuditComplete, false)
assert.equal(checks.flags.sourceIndexComplete, false)
assert.equal(checks.flags.currentRootSelectionMembershipEstablished, false)
assert.equal(checks.flags.extensionCodeExecuted, false)
assert.equal(checks.flags.securityAgentObserved, false)
assert.equal(checks.flags.browserOrAppLaunched, false)
assert.equal(checks.flags.buildExecutedByVerifier, false)
assert.equal(checks.flags.sourceModulesExecuted, false)
assert.equal(checks.flags.processQueriesPerformed, false)
assert.equal(checks.flags.gitQueriesPerformed, false)
assert.equal(checks.flags.dependencyInstallPerformed, false)
assert.equal(checks.flags.nativeExtensionExecuted, false)

const artifactRows = checks.artifacts
assert.ok(Array.isArray(artifactRows) && artifactRows.length > 0)
const artifactPaths = new Set()
for (const row of artifactRows) {
  assert.ok(row && typeof row.path === 'string')
  assert.equal(artifactPaths.has(row.path), false, row.path)
  artifactPaths.add(row.path)
  const bytes = readArchive(row.path)
  assert.equal(bytes.length, row.bytes, row.path)
  assert.equal(hash(bytes), row.sha256, row.path)
}
assert.ok(artifactPaths.has('proof.json'))
assert.ok(artifactPaths.has('verify-current-compatibility-postbuild-archive.mjs'))
assert.ok(artifactPaths.has('archive-generator.mjs'))
assert.ok(artifactPaths.has('compatibility-ledger.json'))
assert.ok(artifactPaths.has('inventories-pack.json.gz'))
assert.ok(artifactPaths.has('report.md'))
for (const path of [
  'owner.json', 'before-launched.json', 'before-result.json', 'before.log',
  'build-launched.json', 'build-result.json', 'build.log', 'after-launched.json',
  'after-result.json', 'after.log', 'build-admission.json', 'static-admission.json',
  'pack-generator.mjs', 'pack-receipt.json', 'pack.stdout.log', 'summary.json', 'style-check.json',
  'static-admission.mjs', 'static-admission.log', 'postbuild-review.md', 'goal-observation.json',
  'pre-owner-check.mjs', 'pre-owner-check.json', 'pre-owner-check.log', 'root-locator.json',
  'owner-creation.log', 'baseline-reconstruction-receipt.json', 'reconstruct-baseline.mjs',
  'baseline.json.gz', 'build-preparation-pins.json', 'current-source-pins.json',
]) assert.ok(artifactPaths.has(path), path)
assert.ok(!artifactPaths.has('checks.json'))
assert.equal(checks.checksSidecar, false)
assert.equal(entries(root).sort().join('\n'), [...artifactPaths, 'checks.json'].sort().join('\n'))

const reportBytes = readArchive('report.md')
assert.deepEqual(reportBytes, readRepo(`${report}.md`))

const references = checks.references
assert.ok(Array.isArray(references))
const referenceMap = new Map()
for (const row of references) {
  assert.ok(row && typeof row.path === 'string')
  assert.equal(referenceMap.has(row.path), false, row.path)
  referenceMap.set(row.path, row)
  const bytes = readRepo(row.path)
  assert.equal(bytes.length, row.bytes, row.path)
  assert.equal(hash(bytes), row.sha256, row.path)
}
for (const [path, sha256] of [
  [SHARED, SHARED_SHA],
  [PRIOR_INVENTORIES, PRIOR_INVENTORIES_SHA],
  [PRIOR_STATIC, PRIOR_STATIC_SHA],
  [OLD_LEDGER, OLD_LEDGER_SHA],
  [SOURCE_INDEX, SOURCE_INDEX_SHA],
  [SOURCE_CHECKS, SOURCE_CHECKS_SHA],
  [GUARD_REPORT, GUARD_REPORT_SHA],
  [GUARD_CHECKS, GUARD_CHECKS_SHA],
]) assert.equal(referenceMap.get(path)?.sha256, sha256, path)
assert.equal(referenceMap.size, 8)

const sourceIndex = json(readRepo(SOURCE_INDEX))
assert.equal(sourceIndex.pins.length, 1057)
assert.equal(checks.sources.length, 1057)
assert.deepEqual(checks.sources, sourceIndex.pins)
assert.deepEqual(json(readArchive('current-source-pins.json')), sourceIndex)
const sourcePaths = new Set()
for (const row of checks.sources) {
  assert.equal(sourcePaths.has(row.path), false, row.path)
  sourcePaths.add(row.path)
  const bytes = readRepo(row.path)
  assert.equal(bytes.length, row.bytes, row.path)
  assert.equal(hash(bytes), row.sha256, row.path)
}

const proof = json(readArchive('proof.json'))
assert.equal(proof.version, 1)
assert.equal(proof.head, HEAD)
assert.equal(proof.sourceHead, SOURCE_HEAD)
assert.deepEqual(proof.counts, { inputs: 3111, distEntries: 225, distFiles: 207, stageEntries: 292383, observedActors: 16 })
assert.deepEqual(proof.flags, {
  productCpuBuildPassed: true,
  packageBuilt: false,
  appLaunched: false,
  nativeAcceptance: false,
  visualAcceptance: false,
  installedAcceptance: false,
  fullAcceptance: false,
  fullGoalComplete: false,
  dependenciesSealed: false,
  requirementAuditComplete: false,
  sourceIndexComplete: false,
  currentRootSelectionMembershipEstablished: false,
  extensionCodeExecuted: false,
  securityAgentObserved: false,
})

const packBytes = readArchive('inventories-pack.json.gz')
const pack = decode(packBytes)
assert.equal(hash(packBytes), '39e272859fe353e7ad45c7b405785bdb8d53ecb806ea359765fc4f2dc8053242')
assert.equal(pack.sharedStage.path, SHARED)
assert.equal(pack.sharedStage.sha256, SHARED_SHA)
assert.equal(pack.sharedStage.entries, 292383)
const shared = decode(readRepo(SHARED))
assert.equal(shared.head, '2a431c53bad265363fb6fae7272794ead3a17e41')
assert.equal(shared.stage.length, 292383)

const priorBytes = readRepo(PRIOR_INVENTORIES)
const prior = decode(priorBytes)
assert.equal(hash(priorBytes), PRIOR_INVENTORIES_SHA)
assert.equal(prior.sharedStage.path, SHARED)
assert.equal(prior.sharedStage.sha256, SHARED_SHA)
const oldPin = prior.snapshots.after
const oldRaw = Buffer.from(oldPin.prefix + JSON.stringify(shared.stage) + oldPin.suffix)
assert.equal(oldRaw.length, 82923790)
assert.equal(hash(oldRaw), '8cb289127213ca9e331669218e016e6faa18a5d85ddb2789dd3abf2ff7fd8943')
assert.equal(oldRaw.length, oldPin.bytes)
assert.equal(hash(oldRaw), oldPin.sha256)
const f71 = json(oldRaw)
assert.equal(f71.head, 'f71f447db6f397723c7f97917be4acb942a5b53f')
assert.equal(f71.inputs.length, 3109)
assert.equal(f71.dist.length, 225)
assert.equal(f71.stage.length, 292383)
assert.equal(f71.node.sha256, NODE)
const baselineBytes = readArchive('baseline.json.gz')
assert.equal(baselineBytes.length, 10745103)
assert.equal(hash(baselineBytes), '487b2523864c62a3a2ce535285ea3a4047b665f92600bf5349b3bb593fcee8df')
assert.deepEqual(gunzipSync(baselineBytes, { maxOutputLength: MAX }), oldRaw)

const snapshots = {}
for (const phase of ['before', 'after']) {
  const pin = pack.snapshots[phase]
  const raw = Buffer.from(pin.prefix + JSON.stringify(shared.stage) + pin.suffix)
  assert.ok(raw.length <= MAX)
  assert.equal(raw.length, pin.bytes)
  assert.equal(hash(raw), pin.sha256)
  const inventory = json(raw)
  assert.equal(inventory.head, HEAD)
  assert.equal(inventory.inputs.length, 3111)
  assert.equal(inventory.dist.length, 225)
  assert.equal(inventory.stage.length, 292383)
  assert.equal(inventory.node.sha256, NODE)
  snapshots[phase] = inventory
  assert.deepEqual({ bytes: raw.length, sha256: hash(raw) }, proof.snapshots[phase])
}
const buildRaw = Buffer.from(pack.snapshots.build.data, 'base64')
assert.equal(buildRaw.length, 559113)
assert.equal(hash(buildRaw), 'b2dd4ccae730210ab6a833e56eb04066b62289501847068e2c2befdf58d9297d')
assert.equal(buildRaw.length, pack.snapshots.build.bytes)
assert.equal(hash(buildRaw), pack.snapshots.build.sha256)
assert.deepEqual({ bytes: buildRaw.length, sha256: hash(buildRaw) }, proof.snapshots.build)
const build = json(buildRaw)
assert.equal(build.head, HEAD)
assert.equal(build.inputs.length, 3111)
assert.equal(build.dist.length, 225)
assert.equal(build.stageUnchanged, true)
const { before, after } = snapshots
assert.deepEqual(before.dist, f71.dist)
assert.deepEqual(before.stage, f71.stage)
assert.deepEqual(before.node, f71.node)
assert.deepEqual(before.stage, shared.stage)
assert.deepEqual(after.stage, shared.stage)
assert.deepEqual(after.changedStage, [])
assert.deepEqual(after.removedStage, [])
assert.deepEqual(before.inputs, after.inputs)
assert.deepEqual(before.inputs, build.inputs)
assert.deepEqual(before.node, after.node)
assert.deepEqual(before.node, build.node)
assert.equal(before.archive.sha256, '487b2523864c62a3a2ce535285ea3a4047b665f92600bf5349b3bb593fcee8df')
assert.deepEqual(proof.baseline, {
  head: f71.head,
  bytes: oldRaw.length,
  sha256: hash(oldRaw),
  inputs: f71.inputs.length,
  distEntries: f71.dist.length,
  stageEntries: f71.stage.length,
  archiveBytes: baselineBytes.length,
  archiveSha256: hash(baselineBytes),
})

const afterRows = new Map(after.dist.map(row => [row.path, row]))
const beforeRows = new Map(before.dist.map(row => [row.path, row]))
assert.equal(beforeRows.size, 225)
assert.equal(afterRows.size, 225)
const added = after.dist.filter(row => !beforeRows.has(row.path)).map(row => row.path).sort()
const removed = before.dist.filter(row => !afterRows.has(row.path)).map(row => row.path).sort()
const changed = after.dist.filter(row => beforeRows.has(row.path) && JSON.stringify(row) !== JSON.stringify(beforeRows.get(row.path))).map(row => row.path).sort()
assert.deepEqual(added, [])
assert.deepEqual(removed, [])
assert.deepEqual(changed, [
  'dist/launcher.css',
  'dist/main.js',
  'dist/main.js.map',
  'dist/plugins/skins/client.js',
  'dist/plugins/trusted-raycast/runtime.js',
  'dist/plugins/trusted-raycast/runtime.js.map',
  'dist/splash.html',
].sort())
assert.equal(after.dist.filter(row => row.sha256).length, 207)
assert.deepEqual(changed, proof.changedPaths)
assert.deepEqual(added, proof.addedPaths)
assert.deepEqual(removed, proof.removedPaths)

const summary = json(readArchive('summary.json'))
assert.equal(summary.sourceHead, SOURCE_HEAD)
assert.equal(summary.executionHead, HEAD)
assert.equal(summary.inputCount, 3111)
assert.equal(summary.distEntries, 225)
assert.equal(summary.distFiles, 207)
assert.equal(summary.stageEntries, 292383)
assert.equal(summary.inputsUnchanged, true)
assert.equal(summary.stageUnchanged, true)
assert.equal(summary.nodeUnchanged, true)
assert.equal(summary.observedActorRows, 16)
assert.deepEqual(summary.changed.map(row => row.path).sort(), changed)
for (const row of summary.changed) {
  assert.equal(row.before.sha256, beforeRows.get(row.path).sha256, row.path)
  assert.equal(row.after.sha256, afterRows.get(row.path).sha256, row.path)
}
assert.deepEqual(summary.removed, [])
assert.deepEqual(proof.changedPaths, summary.changed.map(row => row.path).sort())
for (const [key, value] of Object.entries({
  productCpuBuildPassed: true,
  packageBuilt: false,
  appLaunched: false,
  nativeAcceptance: false,
  visualAcceptance: false,
  installedAcceptance: false,
  fullGoalComplete: false,
  dependenciesSealed: false,
})) assert.equal(summary[key], value, key)

const ledger = json(readArchive('compatibility-ledger.json'))
const oldLedger = json(readRepo(OLD_LEDGER))
assert.equal(ledger.verification && Object.keys(ledger.verification).length, 274)
assert.equal(Object.keys(oldLedger.verification).length, 273)
const oldVerificationKeys = Object.keys(oldLedger.verification)
assert.deepEqual(oldVerificationKeys.filter(key => !(key in ledger.verification)), [])
assert.deepEqual(oldVerificationKeys.filter(key => JSON.stringify(oldLedger.verification[key]) !== JSON.stringify(ledger.verification[key])), [])
assert.deepEqual(Object.keys(ledger.verification).filter(key => !(key in oldLedger.verification)), ['reconciledSourceCpuBuild'])
assert.deepEqual(ledger.sourcePins, oldLedger.sourcePins)
assert.equal(ledger.sourcePins.length, 1057)
const sourceHashMap = new Map(checks.sources.map(row => [row.path, row.sha256]))
assert.deepEqual(ledger.sourcePins.map(row => [row.path, row.sha256]).sort(), [...sourceHashMap].sort())
assert.deepEqual(ledger.requirements, oldLedger.requirements)
assert.deepEqual(ledger.explicitExceptions, oldLedger.explicitExceptions)
assert.deepEqual(ledger.invariants, oldLedger.invariants)
assert.equal(ledger.requirements.length, 37)
assert.equal(ledger.requirements.reduce((count, group) => count + group.members.length, 0), 131)
assert.equal(ledger.explicitExceptions.length, 3)
assert.equal(ledger.invariants.length, 6)
for (const key of ['sourceIndexComplete', 'requirementAuditComplete', 'fullAcceptance', 'goalComplete', 'currentRootSelectionMembershipEstablished']) assert.equal(ledger[key], false, key)
assert.equal(ledger.currentReconciliation.sourceIndexComplete, false)
assert.equal(ledger.currentReconciliation.requirementAuditComplete, false)
assert.equal(ledger.currentReconciliation.semanticAcceptance, false)
assert.equal(ledger.currentReconciliation.fullAcceptance, false)
assert.equal(ledger.currentReconciliation.goalComplete, false)
assert.equal(ledger.currentCpuBuild.state, 'passed-finite-cpu-build-only')
assert.equal(ledger.currentCpuBuild.sourceHead, SOURCE_HEAD)
assert.equal(ledger.currentCpuBuild.executionHead, HEAD)
assert.equal(ledger.currentCpuBuild.inputLedger.path, OLD_LEDGER)
assert.equal(ledger.currentCpuBuild.inputLedger.sha256, OLD_LEDGER_SHA)
assert.deepEqual(ledger.currentCpuBuild.counts, { inputs: 3111, distEntries: 225, distFiles: 207, stageEntries: 292383, capturedActorRows: 16 })
assert.deepEqual(proof.ledger, { verificationValuesBefore: 273, verificationValuesAfter: 274, sourcePins: 1057, requirementGroups: 37, requirementClauses: 131, explicitExceptions: 3, invariants: 6 })
assert.deepEqual(ledger.currentCpuBuild.phases.map(row => [row.phase, row.terminal, row.cleanupPassed, row.temporaryRootRemoved, row.homePreserved, row.securityAgentObserved, row.capturedActorRows]), [
  ['before', { code: 0, signal: null }, true, true, true, false, 1],
  ['build', { code: 0, signal: null }, true, true, true, false, 14],
  ['after', { code: 0, signal: null }, true, true, true, false, 1],
])

const ledgerInputRows = before.inputs.filter(row => row.path === OLD_LEDGER)
assert.equal(ledgerInputRows.length, 1)
assert.equal(ledgerInputRows[0].bytes, referenceMap.get(OLD_LEDGER).bytes)
assert.equal(ledgerInputRows[0].sha256, OLD_LEDGER_SHA)
for (const [name, sha256] of TOOL_ROWS) {
  const archivePath = `tools/${name}`
  const toolBytes = readArchive(archivePath)
  assert.equal(hash(toolBytes), sha256, archivePath)
  const inputPath = `external:${WORK}/${name}`
  const rows = before.inputs.filter(row => row.path === inputPath)
  assert.equal(rows.length, 1, inputPath)
  assert.equal(rows[0].bytes, toolBytes.length, inputPath)
  assert.equal(rows[0].sha256, sha256, inputPath)
}
assert.equal(proof.tools.length, 3)

const owner = json(readArchive('owner.json'))
assert.equal(owner.head, HEAD)
assert.equal(owner.sourceHead, SOURCE_HEAD)
assert.equal(Object.keys(owner.tools).length, 3)
const launchCounts = { before: 1, build: 14, after: 1 }
let actorRows = 0
for (const phase of ['before', 'build', 'after']) {
  const result = json(readArchive(`${phase}-result.json`))
  const launched = json(readArchive(`${phase}-launched.json`))
  assert.equal(result.phase, phase)
  assert.equal(launched.phase, phase)
  for (const key of ['checkPassed', 'childClosed', 'processCleanupPassed', 'cleanupPassed', 'terminalInspectionPassed', 'homePreserved', 'finalCensusPassed', 'preflightCensusPassed']) assert.equal(result[key], true, `${phase}:${key}`)
  assert.deepEqual(result.terminal, { code: 0, signal: null })
  assert.deepEqual(result.childTerminal, { code: 0, signal: null })
  for (const key of ['remainingOwned', 'unresolvedOwnership', 'unownedMarkerMatches', 'unownedGroupMatches', 'failures']) assert.deepEqual(result[key], [], `${phase}:${key}`)
  assert.equal(result.tmpCleanup.removed, true)
  assert.equal(result.securityAgent, undefined)
  assert.equal(result.observed.length, launchCounts[phase])
  actorRows += result.observed.length
}
assert.equal(actorRows, 16)
assert.deepEqual(proof.phases.map(row => [row.phase, row.observedRows, row.code, row.signal, row.childClosed, row.cleanupPassed, row.temporaryRootRemoved, row.homePreserved, row.securityAgentObserved, row.failures, row.remainingOwned, row.unresolvedOwnership, row.unownedMarkerMatches, row.unownedGroupMatches]), [
  ['before', 1, 0, null, true, true, true, true, false, 0, 0, 0, 0, 0],
  ['build', 14, 0, null, true, true, true, true, false, 0, 0, 0, 0, 0],
  ['after', 1, 0, null, true, true, true, true, false, 0, 0, 0, 0, 0],
])

const admission = json(readArchive('build-admission.json'))
assert.equal(admission.head, HEAD)
assert.equal(admission.before.sha256, pack.snapshots.before.sha256)
const staticAdmission = json(readArchive('static-admission.json'))
const priorStatic = json(readRepo(PRIOR_STATIC))
assert.equal(staticAdmission.head, HEAD)
assert.equal(staticAdmission.allPassed, true)
assert.equal(staticAdmission.admitted.length, 3)
assert.equal(staticAdmission.admitted.every(row => row.extensionCodeExecuted === false), true)
assert.deepEqual(staticAdmission.admitted.map(row => row.extensionId).sort(), ['can-i-use', 'google-translate', 'kaomoji-search'])
const priorById = new Map(priorStatic.admitted.map(row => [row.extensionId, row]))
for (const bundle of staticAdmission.admitted) {
  const previous = priorById.get(bundle.extensionId)
  assert.ok(previous)
  assert.equal(bundle.staticAdmissionPassed, true)
  assert.equal(bundle.extensionCodeExecuted, false)
  assert.equal(bundle.unchangedSincePriorBuild, true)
  assert.equal(bundle.pins.length, 5)
  assert.deepEqual(bundle.identity, previous.identity)
  assert.deepEqual(bundle.pins, previous.pins)
  for (const pin of bundle.pins) {
    for (const row of [beforeRows.get(pin.path), afterRows.get(pin.path)]) {
      assert.ok(row, pin.path)
      assert.equal(row.bytes, pin.bytes, pin.path)
      assert.equal(row.sha256, pin.sha256, pin.path)
    }
  }
}
assert.deepEqual(proof.static, { nativeFiles: 3, staticBundles: 3, staticBundlePins: 15, nativeFilesUnchanged: true, staticBundlesUnchanged: true, extensionCodeExecuted: false })

const style = json(readArchive('style-check.json'))
assert.equal(style.sourceHead, SOURCE_HEAD)
assert.equal(style.executionHead, HEAD)
assert.equal(style.allNativeFilesUnchanged, true)
assert.equal(style.artifactCodeExecuted, false)
assert.equal(style.browserOrAppLaunched, false)
assert.equal(style.visualAcceptance, false)
assert.equal(style.nativeAcceptance, false)
assert.equal(style.fullGoalComplete, false)
assert.equal(style.nativeFiles.length, 3)
assert.equal(style.stylesheet.path, 'dist/launcher.css')
assert.equal(style.stylesheet.editorUtilityChecks, 6)
assert.ok(style.stylesheet.hiddenRules.length > 0)
for (const pin of [style.stylesheet, ...style.nativeFiles]) {
  const beforeRow = beforeRows.get(pin.path)
  const afterRow = afterRows.get(pin.path)
  assert.ok(beforeRow && afterRow, pin.path)
  assert.equal(afterRow.bytes, pin.bytes, pin.path)
  assert.equal(afterRow.sha256, pin.sha256, pin.path)
  if (pin.path !== style.stylesheet.path) assert.deepEqual(beforeRow, afterRow, pin.path)
}
assert.deepEqual(proof.nativeFiles, style.nativeFiles.map(({ path, bytes, sha256 }) => ({ path, bytes, sha256 })))
assert.deepEqual(proof.stylesheet, { path: style.stylesheet.path, bytes: style.stylesheet.bytes, sha256: style.stylesheet.sha256 })
assert.deepEqual(proof.report, { path: '.beads/reports/2026-11-01-raycast-reconciled-source-mac-build.md', bytes: reportBytes.length, sha256: hash(reportBytes) })

assert.equal(checks.counts.inputs, 3111)
assert.equal(checks.counts.distEntries, 225)
assert.equal(checks.counts.distFiles, 207)
assert.equal(checks.counts.stageEntries, 292383)
assert.equal(checks.counts.changedOutputs, 7)
assert.equal(checks.counts.addedOutputs, 0)
assert.equal(checks.counts.removedOutputs, 0)
assert.equal(checks.counts.sourcePins, 1057)
assert.equal(checks.counts.verificationValuesBefore, 273)
assert.equal(checks.counts.verificationValuesAfter, 274)
assert.equal(checks.counts.requirementGroups, 37)
assert.equal(checks.counts.requirementClauses, 131)
assert.equal(checks.counts.explicitExceptions, 3)
assert.equal(checks.counts.invariants, 6)
console.log(JSON.stringify({ passed: true, report, artifacts: artifactRows.length, sourcePins: checks.sources.length, inputs: before.inputs.length, distEntries: after.dist.length, distFiles: after.dist.filter(row => row.sha256).length, stageEntries: after.stage.length, changedOutputs: changed, observedActors: actorRows, phases: 3, staticBundles: 3, staticBundlePins: 15, verificationValues: [273, 274], noBuildOrProcessQueries: true }, null, 2))
