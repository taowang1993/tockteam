import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { copyFileSync, constants, createReadStream, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { gunzipSync } from 'node:zlib'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const report = '.beads/reports/2026-11-01-raycast-reconciled-source-mac-build'
const root = join(repo, report)
const ownerRoot = join(repo, '.cache/raycast-controls-build.noindex-rSN2Al')
const ownerRelRoot = '.cache/raycast-controls-build.noindex-rSN2Al'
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
const REPORT_SOURCE = `${report}.md`
const NEW_LEDGER = 'current-compatibility-postbuild-ledger.json'
const OWNER_LEDGER = join(ownerRoot, 'compatibility-ledger.json')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')

const TOOLS = [
  { name: 'current-compatibility-build-v2-driver.mjs', sha256: '1752a596c057350b8ef426f29844d2cd289c523109b53c4cdc285f97f831286c' },
  { name: 'current-compatibility-build-v2-supervisor.mjs', sha256: 'dc8d292ffb47ff7876075839513647d7635342e24bba15112a92174fb02e88dc' },
  { name: 'current-compatibility-build-process-custody.mjs', sha256: '0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41' },
]

const COPIES = [
  ['repo', `${ownerRelRoot}/owner.json`, 'owner.json'],
  ['repo', `${ownerRelRoot}/before-launched.json`, 'before-launched.json'],
  ['repo', `${ownerRelRoot}/before-result.json`, 'before-result.json'],
  ['repo', `${ownerRelRoot}/before.log`, 'before.log'],
  ['repo', `${ownerRelRoot}/build-launched.json`, 'build-launched.json'],
  ['repo', `${ownerRelRoot}/build-result.json`, 'build-result.json'],
  ['repo', `${ownerRelRoot}/build.log`, 'build.log'],
  ['repo', `${ownerRelRoot}/after-launched.json`, 'after-launched.json'],
  ['repo', `${ownerRelRoot}/after-result.json`, 'after-result.json'],
  ['repo', `${ownerRelRoot}/after.log`, 'after.log'],
  ['repo', `${ownerRelRoot}/build-admission.json`, 'build-admission.json'],
  ['repo', `${ownerRelRoot}/static-admission.json`, 'static-admission.json'],
  ['work', 'current-compatibility-postbuild-pack.json.gz', 'inventories-pack.json.gz'],
  ['work', 'current-compatibility-postbuild-pack.mjs', 'pack-generator.mjs'],
  ['work', 'current-compatibility-postbuild-pack-receipt.json', 'pack-receipt.json'],
  ['work', 'current-compatibility-postbuild-pack.stdout.log', 'pack.stdout.log'],
  ['work', 'current-compatibility-postbuild-summary.json', 'summary.json'],
  ['work', 'current-compatibility-postbuild-style-check.json', 'style-check.json'],
  ['work', 'current-compatibility-postbuild-static-admission.mjs', 'static-admission.mjs'],
  ['work', 'current-compatibility-postbuild-static-admission.log', 'static-admission.log'],
  ['work', 'current-compatibility-postbuild-review.md', 'postbuild-review.md'],
  ['work', 'current-compatibility-postbuild-goal.json', 'goal-observation.json'],
  ['work', NEW_LEDGER, 'compatibility-ledger.json'],
  ['work', 'current-compatibility-build-v2-pre-owner-check.mjs', 'pre-owner-check.mjs'],
  ['work', 'current-compatibility-build-v2-pre-owner-check.json', 'pre-owner-check.json'],
  ['work', 'current-compatibility-build-v2-pre-owner-check.log', 'pre-owner-check.log'],
  ['work', 'current-compatibility-build-v2-root.json', 'root-locator.json'],
  ['work', 'current-compatibility-build-v2-owner-creation.log', 'owner-creation.log'],
  ['work', 'current-compatibility-build-baseline-reconstruction-receipt.json', 'baseline-reconstruction-receipt.json'],
  ['work', 'current-compatibility-build-reconstruct-baseline.mjs', 'reconstruct-baseline.mjs'],
  ['work', 'current-compatibility-build-baseline.json.gz', 'baseline.json.gz'],
  ['work', 'current-compatibility-build-preparation.json', 'build-preparation-pins.json'],
  ['repo', SOURCE_INDEX, 'current-source-pins.json'],
  ['repo', REPORT_SOURCE, 'report.md'],
  ['work', 'current-compatibility-postbuild-archive.mjs', 'archive-generator.mjs'],
  ['work', 'verify-current-compatibility-postbuild-archive.mjs', 'verify-current-compatibility-postbuild-archive.mjs'],
]

function safeParts(path) {
  assert.equal(typeof path, 'string')
  assert.ok(path && !isAbsolute(path) && !path.includes('\\') && !path.includes('\0'))
  const parts = path.split('/')
  assert.ok(parts.every(part => part && part !== '.' && part !== '..'))
  return parts
}

function checkedSource(base, path) {
  let current = base
  for (const [index, part] of safeParts(path).entries()) {
    current = join(current, part)
    const stat = lstatSync(current)
    assert.equal(stat.isSymbolicLink(), false, path)
    assert.equal(index === path.split('/').length - 1 ? stat.isFile() : stat.isDirectory(), true, path)
  }
  return current
}

function bytesAt(base, path) {
  return readFileSync(checkedSource(base, path))
}

function bytesWork(path) {
  assert.ok(!path.includes('/') && path !== '.' && path !== '..')
  const absolute = join(work, path)
  const stat = lstatSync(absolute)
  assert.equal(stat.isSymbolicLink(), false, path)
  assert.equal(stat.isFile(), true, path)
  return readFileSync(absolute)
}

function decode(bytes) {
  let raw
  try {
    raw = gunzipSync(bytes, { maxOutputLength: MAX })
  } catch {
    raw = bytes
  }
  assert.ok(raw.length <= MAX)
  return JSON.parse(raw.toString('utf8'))
}

function hashObject(value) {
  return hash(Buffer.from(JSON.stringify(value)))
}

async function hashFile(path) {
  const stat = lstatSync(path)
  assert.equal(stat.isSymbolicLink(), false, path)
  assert.equal(stat.isFile(), true, path)
  const digest = createHash('sha256')
  let bytes = 0
  for await (const chunk of createReadStream(path)) {
    bytes += chunk.length
    digest.update(chunk)
  }
  return { bytes, sha256: digest.digest('hex') }
}

function archiveList(base, prefix = '') {
  return readdirSync(join(base, prefix), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap(entry => {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name
    const absolute = join(base, relative)
    const stat = lstatSync(absolute)
    assert.equal(stat.isSymbolicLink(), false, relative)
    if (entry.isDirectory()) return archiveList(base, relative)
    assert.ok(entry.isFile(), relative)
    return [relative]
  })
}

function lstatMaybe(path) {
  try {
    return lstatSync(path)
  } catch (error) {
    if (error?.code === 'ENOENT') return null
    throw error
  }
}

function checkPin(bytes, expected, path) {
  assert.equal(bytes.length, expected.bytes, path)
  assert.equal(hash(bytes), expected.sha256, path)
}

async function main() {
  assert.equal(lstatMaybe(root), null, 'Archive destination already exists; preserve it and stop')
  for (const name of [
    'current-compatibility-postbuild-archive.stdout.log',
    'current-compatibility-postbuild-archive-receipt.json',
  ]) assert.equal(lstatMaybe(join(work, name)), null, `${name} already exists; preserve it and stop`)

  const expectedWorkPins = {
    'current-compatibility-postbuild-pack.json.gz': '39e272859fe353e7ad45c7b405785bdb8d53ecb806ea359765fc4f2dc8053242',
    'current-compatibility-postbuild-pack.mjs': 'b264b3971a2553823623b90134e99df7aa1387358ac50086213163d52e313adc',
    'current-compatibility-postbuild-pack-receipt.json': '17fd3fb6bdaa4a45ad605a1847db7d7d18d49623ab1a5fb633f08d9cfd6ebf9e',
    'current-compatibility-postbuild-pack.stdout.log': '641f13fb64cd6f6d864eb73993c2c40f1648eadefa5845f2373900a1c5d0159b',
    'current-compatibility-postbuild-summary.json': 'e68d82145cb980a6cd088124af15b070723646f3534f37e1cff80ce55a7b6b8f',
    'current-compatibility-postbuild-style-check.json': '971241fa808ec05ea28719fa8939a4552b43060e1a2a09668b82ca1b4a25f773',
    'current-compatibility-postbuild-static-admission.mjs': 'ff8fc0f0b3905296cb25a8cda87d5d07134dc0f7b2d75d3ce003c252b86f0d55',
    'current-compatibility-postbuild-static-admission.log': '244de781d07979197b59739c141c214c280a19eefe33ed379f830846c8ee2e55',
    'current-compatibility-postbuild-review.md': '4165efa8852411b1e5dc4026ceb9c0b4de8f5dab3e5de299c19bb196c1caa6d3',
    'current-compatibility-postbuild-goal.json': '0e4b1323a3449e97caf23e92c962482eeaf45f947f245c0ee5a6a1ea48c9326b',
    [NEW_LEDGER]: '71b70cc0bcfebc71fb6b33a070dc00a96b62e00f6d68a96bca8522530e6f0482',
    'current-compatibility-build-v2-pre-owner-check.mjs': '22b2bd446fcd78a68bdd1a5e89c83c4b923a145672b29bbf7a323f473dd03f78',
    'current-compatibility-build-v2-pre-owner-check.json': '5c048ad1359f80599027fa079c5cbb322f3c93db3bad4afa7e6fc3ce8f24275d',
    'current-compatibility-build-v2-pre-owner-check.log': '68081a4490be8a0385c08f3a2ee3f432eebd96c06cc97c93608e66680bf146ec',
    'current-compatibility-build-v2-root.json': 'cb2d2f61ec2619709dfa23ec5992c97c18254c0c1456c7eb7b731f966e83713b',
    'current-compatibility-build-v2-owner-creation.log': 'a037396b6bc9790c5cb9986dfe589c039b89f81851eda400d0f8c0cb5043e482',
    'current-compatibility-build-baseline-reconstruction-receipt.json': 'cd2a989ff583c6a3e2a86f27da38d40424beb9fcfc556624054527656ffb37b9',
    'current-compatibility-build-reconstruct-baseline.mjs': '8b80d4a9d7542e3a4d73fa7a382998aca77ed336a5ed32390526ec3594b2da18',
    'current-compatibility-build-baseline.json.gz': '487b2523864c62a3a2ce535285ea3a4047b665f92600bf5349b3bb593fcee8df',
    'current-compatibility-build-preparation.json': '4e75a8f9dca0803f0cfdaa1a9cc7c13747cc6950d6e5a1f7cbf2ae7d5910f129',
  }
  for (const [name, expectedSha] of Object.entries(expectedWorkPins)) assert.equal(hash(bytesWork(name)), expectedSha, name)

  const packBytes = bytesWork('current-compatibility-postbuild-pack.json.gz')
  const pack = decode(packBytes)
  assert.equal(pack.version, 1)
  assert.deepEqual(pack.counts, { inputs: 3111, distEntries: 225, distFiles: 207, stageEntries: 292383, changedOutputs: 7, removedOutputs: 0, observedActorRows: 16 })
  assert.equal(pack.scope.productCpuBuildPassed, true)
  for (const key of ['packageBuilt', 'appLaunched', 'nativeAcceptance', 'visualAcceptance', 'installedAcceptance', 'fullGoalComplete', 'dependenciesSealed']) assert.equal(pack.scope[key], false, key)
  assert.equal(pack.sharedStage.path, SHARED)
  assert.equal(pack.sharedStage.sha256, SHARED_SHA)
  assert.equal(pack.sharedStage.entries, 292383)

  const sourceIndexBytes = bytesAt(repo, SOURCE_INDEX)
  checkPin(sourceIndexBytes, { bytes: 423077, sha256: SOURCE_INDEX_SHA }, SOURCE_INDEX)
  const sourceIndex = JSON.parse(sourceIndexBytes)
  assert.equal(sourceIndex.pins.length, 1057)
  assert.equal(sourceIndex.sourceIndexComplete, false)
  assert.equal(sourceIndex.semanticAcceptance, false)
  assert.equal(sourceIndex.fullAcceptance, false)

  const locator = JSON.parse(bytesWork('current-compatibility-build-v2-root.json'))
  assert.equal(locator.root, ownerRoot)
  assert.equal(locator.buildStarted, false)
  assert.equal(locator.owner.head, HEAD)
  assert.equal(locator.owner.sourceHead, SOURCE_HEAD)
  assert.deepEqual(locator.owner.tools.map(row => row.sha256).sort(), TOOLS.map(row => row.sha256).sort())
  const ownerCreation = JSON.parse(bytesWork('current-compatibility-build-v2-owner-creation.log'))
  assert.equal(ownerCreation.root, ownerRoot)
  assert.equal(ownerCreation.owner.head, HEAD)
  assert.equal(ownerCreation.owner.sourceHead, SOURCE_HEAD)
  const preOwner = JSON.parse(bytesWork('current-compatibility-build-v2-pre-owner-check.json'))
  assert.equal(preOwner.head, HEAD)
  assert.equal(preOwner.historicalBuildHead, 'f71f447db6f397723c7f97917be4acb942a5b53f')
  assert.equal(preOwner.historicalRawSha256, '8cb289127213ca9e331669218e016e6faa18a5d85ddb2789dd3abf2ff7fd8943')
  assert.equal(preOwner.distEntries, 225)
  assert.equal(preOwner.stageEntries, 292383)
  assert.equal(preOwner.distBaselineMatched, true)
  assert.equal(preOwner.completeStageBaselineMatched, true)
  assert.equal(preOwner.ownerCreated, false)
  assert.equal(preOwner.processCensus, false)
  assert.equal(preOwner.productBuild, false)

  const oldLedgerBytes = bytesAt(repo, OLD_LEDGER)
  checkPin(oldLedgerBytes, { bytes: 848153, sha256: OLD_LEDGER_SHA }, OLD_LEDGER)
  const oldLedger = JSON.parse(oldLedgerBytes)
  const newLedgerBytes = bytesWork(NEW_LEDGER)
  const newLedger = JSON.parse(newLedgerBytes)
  assert.equal(hash(newLedgerBytes), expectedWorkPins[NEW_LEDGER])
  assert.equal(Object.keys(oldLedger.verification).length, 273)
  assert.equal(Object.keys(newLedger.verification).length, 274)
  for (const [key, value] of Object.entries(oldLedger.verification)) assert.deepEqual(newLedger.verification[key], value, key)
  assert.deepEqual(Object.keys(newLedger.verification).filter(key => !(key in oldLedger.verification)), ['reconciledSourceCpuBuild'])
  assert.deepEqual(newLedger.sourcePins, oldLedger.sourcePins)
  assert.equal(newLedger.sourcePins.length, 1057)
  const ledgerHashes = new Map(newLedger.sourcePins.map(row => [row.path, row.sha256]))
  assert.equal(ledgerHashes.size, 1057)
  assert.deepEqual([...ledgerHashes].sort(), sourceIndex.pins.map(row => [row.path, row.sha256]).sort())
  assert.deepEqual(newLedger.requirements, oldLedger.requirements)
  assert.deepEqual(newLedger.explicitExceptions, oldLedger.explicitExceptions)
  assert.deepEqual(newLedger.invariants, oldLedger.invariants)
  assert.equal(newLedger.requirements.length, 37)
  assert.equal(newLedger.requirements.reduce((count, group) => count + group.members.length, 0), 131)
  assert.equal(newLedger.explicitExceptions.length, 3)
  assert.equal(newLedger.invariants.length, 6)
  for (const key of ['sourceIndexComplete', 'requirementAuditComplete', 'fullAcceptance', 'goalComplete', 'currentRootSelectionMembershipEstablished']) assert.equal(newLedger[key], false, key)
  for (const key of ['sourceIndexComplete', 'requirementAuditComplete', 'semanticAcceptance', 'fullAcceptance', 'goalComplete']) assert.equal(newLedger.currentReconciliation[key], false, key)
  assert.equal(newLedger.currentCpuBuild.state, 'passed-finite-cpu-build-only')
  assert.equal(newLedger.currentCpuBuild.sourceHead, SOURCE_HEAD)
  assert.equal(newLedger.currentCpuBuild.executionHead, HEAD)
  assert.equal(newLedger.currentCpuBuild.inputLedger.path, OLD_LEDGER)
  assert.equal(newLedger.currentCpuBuild.inputLedger.sha256, OLD_LEDGER_SHA)
  assert.deepEqual(newLedger.currentCpuBuild.counts, { inputs: 3111, distEntries: 225, distFiles: 207, stageEntries: 292383, capturedActorRows: 16 })

  for (const row of sourceIndex.pins) {
    const pathname = checkedSource(repo, row.path)
    const current = await hashFile(pathname)
    assert.equal(current.bytes, row.bytes, row.path)
    assert.equal(current.sha256, row.sha256, row.path)
  }

  const summaryBytes = bytesWork('current-compatibility-postbuild-summary.json')
  const summary = JSON.parse(summaryBytes)
  const packedSummary = Buffer.from(pack.provenance.summary.data, 'base64')
  assert.equal(packedSummary.length, pack.provenance.summary.bytes)
  assert.equal(hash(packedSummary), pack.provenance.summary.sha256)
  assert.deepEqual(packedSummary, summaryBytes)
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
  for (const key of ['productCpuBuildPassed']) assert.equal(summary[key], true, key)
  for (const key of ['packageBuilt', 'appLaunched', 'nativeAcceptance', 'visualAcceptance', 'installedAcceptance', 'fullGoalComplete', 'dependenciesSealed']) assert.equal(summary[key], false, key)
  assert.equal(summary.phases.length, 3)
  assert.deepEqual(summary.phases.map(row => row.phase), ['before', 'build', 'after'])
  assert.deepEqual(summary.removed, [])

  const priorInventoriesBytes = bytesAt(repo, PRIOR_INVENTORIES)
  checkPin(priorInventoriesBytes, { bytes: 323034, sha256: PRIOR_INVENTORIES_SHA }, PRIOR_INVENTORIES)
  const priorInventories = decode(priorInventoriesBytes)
  assert.equal(priorInventories.sharedStage.path, SHARED)
  assert.equal(priorInventories.sharedStage.sha256, SHARED_SHA)
  const sharedBytes = bytesAt(repo, SHARED)
  checkPin(sharedBytes, { bytes: 11089386, sha256: SHARED_SHA }, SHARED)
  const shared = decode(sharedBytes)
  assert.equal(shared.head, '2a431c53bad265363fb6fae7272794ead3a17e41')
  assert.equal(shared.stage.length, 292383)

  const f71Raw = Buffer.from(priorInventories.snapshots.after.prefix + JSON.stringify(shared.stage) + priorInventories.snapshots.after.suffix)
  assert.equal(f71Raw.length, 82923790)
  assert.equal(hash(f71Raw), '8cb289127213ca9e331669218e016e6faa18a5d85ddb2789dd3abf2ff7fd8943')
  const f71 = JSON.parse(f71Raw)
  assert.equal(f71.head, 'f71f447db6f397723c7f97917be4acb942a5b53f')
  assert.equal(f71.inputs.length, 3109)
  assert.equal(f71.dist.length, 225)
  assert.equal(f71.stage.length, 292383)
  assert.equal(f71.node.sha256, NODE)
  const reconstructionReceipt = JSON.parse(bytesWork('current-compatibility-build-baseline-reconstruction-receipt.json'))
  assert.equal(reconstructionReceipt.inputs.inventoriesArchive.path, PRIOR_INVENTORIES)
  assert.equal(reconstructionReceipt.inputs.inventoriesArchive.after.sha256, PRIOR_INVENTORIES_SHA)
  assert.equal(reconstructionReceipt.inputs.sharedStageArchive.path, SHARED)
  assert.equal(reconstructionReceipt.inputs.sharedStageArchive.after.sha256, SHARED_SHA)
  assert.equal(reconstructionReceipt.inputs.stagedNode.after.sha256, NODE)
  assert.deepEqual(reconstructionReceipt.reconstructedSnapshot, {
    head: f71.head,
    bytes: f71Raw.length,
    sha256: hash(f71Raw),
    counts: { inputs: 3109, dist: 225, stage: 292383 },
  })
  const baselineBytes = bytesWork('current-compatibility-build-baseline.json.gz')
  assert.equal(baselineBytes.length, 10745103)
  assert.equal(hash(baselineBytes), '487b2523864c62a3a2ce535285ea3a4047b665f92600bf5349b3bb593fcee8df')
  assert.deepEqual(gunzipSync(baselineBytes, { maxOutputLength: MAX }), f71Raw)
  assert.equal(reconstructionReceipt.outputArchive.bytes, baselineBytes.length)
  assert.equal(reconstructionReceipt.outputArchive.sha256, hash(baselineBytes))
  const preparation = JSON.parse(bytesWork('current-compatibility-build-preparation.json'))
  assert.equal(preparation.baseline.sourceHead, f71.head)
  assert.equal(preparation.baseline.reconstructedSnapshot.sha256, hash(f71Raw))
  assert.equal(preparation.baseline.outputArchive.sha256, hash(baselineBytes))

  const snapshots = {}
  for (const phase of ['before', 'after']) {
    const pin = pack.snapshots[phase]
    const raw = Buffer.from(pin.prefix + JSON.stringify(shared.stage) + pin.suffix)
    assert.ok(raw.length <= MAX)
    assert.equal(raw.length, pin.bytes)
    assert.equal(hash(raw), pin.sha256)
    const inventory = JSON.parse(raw)
    assert.equal(inventory.head, HEAD)
    assert.equal(inventory.inputs.length, 3111)
    assert.equal(inventory.dist.length, 225)
    assert.equal(inventory.stage.length, 292383)
    assert.equal(inventory.node.sha256, NODE)
    snapshots[phase] = inventory
  }
  const buildRaw = Buffer.from(pack.snapshots.build.data, 'base64')
  assert.equal(buildRaw.length, 559113)
  assert.equal(hash(buildRaw), 'b2dd4ccae730210ab6a833e56eb04066b62289501847068e2c2befdf58d9297d')
  assert.equal(buildRaw.length, pack.snapshots.build.bytes)
  assert.equal(hash(buildRaw), pack.snapshots.build.sha256)
  const build = JSON.parse(buildRaw)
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
  assert.equal(build.head, HEAD)
  assert.equal(build.stageUnchanged, true)
  assert.equal(before.archive.sha256, '487b2523864c62a3a2ce535285ea3a4047b665f92600bf5349b3bb593fcee8df')

  const beforeRows = new Map(before.dist.map(row => [row.path, row]))
  const afterRows = new Map(after.dist.map(row => [row.path, row]))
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
  assert.deepEqual(summary.changed.map(row => row.path).sort(), changed)

  const ledgerInputRows = before.inputs.filter(row => row.path === OLD_LEDGER)
  assert.equal(ledgerInputRows.length, 1)
  assert.equal(ledgerInputRows[0].bytes, oldLedgerBytes.length)
  assert.equal(ledgerInputRows[0].sha256, OLD_LEDGER_SHA)
  const toolInputRows = []
  for (const tool of TOOLS) {
    const toolBytes = bytesWork(tool.name)
    assert.equal(hash(toolBytes), tool.sha256, tool.name)
    const inputPath = `external:${work}/${tool.name}`
    const rows = before.inputs.filter(row => row.path === inputPath)
    assert.equal(rows.length, 1, inputPath)
    assert.equal(rows[0].bytes, toolBytes.length, inputPath)
    assert.equal(rows[0].sha256, tool.sha256, inputPath)
    toolInputRows.push({ path: inputPath, bytes: toolBytes.length, sha256: tool.sha256 })
  }

  const ownerBytes = bytesAt(repo, `${ownerRelRoot}/owner.json`)
  const owner = JSON.parse(ownerBytes)
  assert.equal(owner.head, HEAD)
  assert.equal(owner.sourceHead, SOURCE_HEAD)
  assert.equal(Object.keys(owner.tools).length, 3)
  const ownerToolHashes = Object.values(owner.tools).map(value => typeof value === 'string' ? value : value.sha256).sort()
  assert.deepEqual(ownerToolHashes, TOOLS.map(row => row.sha256).sort())

  const resultRows = []
  let observedActorRows = 0
  const phaseCounts = { before: 1, build: 14, after: 1 }
  for (const phase of ['before', 'build', 'after']) {
    const launched = JSON.parse(bytesAt(repo, `${ownerRelRoot}/${phase}-launched.json`))
    const result = JSON.parse(bytesAt(repo, `${ownerRelRoot}/${phase}-result.json`))
    assert.equal(launched.phase, phase)
    assert.equal(result.phase, phase)
    for (const key of ['checkPassed', 'childClosed', 'processCleanupPassed', 'cleanupPassed', 'terminalInspectionPassed', 'homePreserved', 'finalCensusPassed', 'preflightCensusPassed']) assert.equal(result[key], true, `${phase}:${key}`)
    assert.deepEqual(result.terminal, { code: 0, signal: null })
    assert.deepEqual(result.childTerminal, { code: 0, signal: null })
    for (const key of ['remainingOwned', 'unresolvedOwnership', 'unownedMarkerMatches', 'unownedGroupMatches', 'failures']) assert.deepEqual(result[key], [], `${phase}:${key}`)
    assert.equal(result.tmpCleanup.removed, true)
    assert.equal(result.securityAgent, undefined)
    assert.equal(result.observed.length, phaseCounts[phase])
    observedActorRows += result.observed.length
    resultRows.push({
      phase,
      code: result.terminal.code,
      signal: result.terminal.signal,
      childClosed: result.childClosed,
      cleanupPassed: result.cleanupPassed,
      temporaryRootRemoved: result.tmpCleanup.removed,
      homePreserved: result.homePreserved,
      securityAgentObserved: false,
      observedRows: result.observed.length,
      failures: result.failures.length,
      remainingOwned: result.remainingOwned.length,
      unresolvedOwnership: result.unresolvedOwnership.length,
      unownedMarkerMatches: result.unownedMarkerMatches.length,
      unownedGroupMatches: result.unownedGroupMatches.length,
    })
  }
  assert.equal(observedActorRows, 16)

  const admissionBytes = bytesAt(repo, `${ownerRelRoot}/build-admission.json`)
  const admission = JSON.parse(admissionBytes)
  assert.equal(admission.head, HEAD)
  assert.equal(admission.before.sha256, pack.snapshots.before.sha256)
  const staticAdmissionBytes = bytesAt(repo, `${ownerRelRoot}/static-admission.json`)
  const staticAdmission = JSON.parse(staticAdmissionBytes)
  const priorStaticBytes = bytesAt(repo, PRIOR_STATIC)
  checkPin(priorStaticBytes, { bytes: 7632, sha256: PRIOR_STATIC_SHA }, PRIOR_STATIC)
  const priorStatic = JSON.parse(priorStaticBytes)
  assert.equal(staticAdmission.head, HEAD)
  assert.equal(staticAdmission.allPassed, true)
  assert.equal(staticAdmission.admitted.length, 3)
  assert.deepEqual(staticAdmission.admitted.map(row => row.extensionId).sort(), ['can-i-use', 'google-translate', 'kaomoji-search'])
  const previousBundles = new Map(priorStatic.admitted.map(row => [row.extensionId, row]))
  for (const bundle of staticAdmission.admitted) {
    const previous = previousBundles.get(bundle.extensionId)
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

  const styleBytes = bytesWork('current-compatibility-postbuild-style-check.json')
  const style = JSON.parse(styleBytes)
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

  const currentChecksBytes = bytesAt(repo, SOURCE_CHECKS)
  checkPin(currentChecksBytes, { bytes: 499946, sha256: SOURCE_CHECKS_SHA }, SOURCE_CHECKS)
  const guardReportBytes = bytesAt(repo, GUARD_REPORT)
  checkPin(guardReportBytes, { bytes: 4208, sha256: GUARD_REPORT_SHA }, GUARD_REPORT)
  const guardChecksBytes = bytesAt(repo, GUARD_CHECKS)
  checkPin(guardChecksBytes, { bytes: 17397, sha256: GUARD_CHECKS_SHA }, GUARD_CHECKS)
  const references = [
    [SHARED, sharedBytes],
    [PRIOR_INVENTORIES, priorInventoriesBytes],
    [PRIOR_STATIC, priorStaticBytes],
    [OLD_LEDGER, oldLedgerBytes],
    [SOURCE_INDEX, sourceIndexBytes],
    [SOURCE_CHECKS, currentChecksBytes],
    [GUARD_REPORT, guardReportBytes],
    [GUARD_CHECKS, guardChecksBytes],
  ].map(([path, bytes]) => ({ path, bytes: bytes.length, sha256: hash(bytes) }))

  const ownerReceiptNames = [
    'owner.json', 'before-launched.json', 'before-result.json', 'before.log',
    'build-launched.json', 'build-result.json', 'build.log', 'after-launched.json',
    'after-result.json', 'after.log', 'build-admission.json',
  ]
  const packReceipt = JSON.parse(bytesWork('current-compatibility-postbuild-pack-receipt.json'))
  assert.equal(packReceipt.counts.inputs, 3111)
  assert.equal(packReceipt.counts.distEntries, 225)
  assert.equal(packReceipt.counts.distFiles, 207)
  assert.equal(packReceipt.counts.stageEntries, 292383)
  assert.equal(packReceipt.output.sha256, hash(packBytes))
  assert.equal(packReceipt.output.gzipBytes, packBytes.length)
  assert.equal(packReceipt.summary.sha256, hash(summaryBytes))
  assert.equal(packReceipt.summary.bytes, summaryBytes.length)
  assert.equal(packReceipt.sharedStage.path, SHARED)
  assert.equal(packReceipt.sharedStage.sha256, SHARED_SHA)
  assert.equal(packReceipt.sharedStage.bytes, sharedBytes.length)
  assert.equal(packReceipt.stagedNode.sha256, NODE)
  assert.equal(packReceipt.stagedNode.afterSha256, NODE)
  const packedReceipts = pack.receipts
  for (const name of ownerReceiptNames) {
    const packed = packedReceipts[name]
    assert.ok(packed, name)
    const decoded = Buffer.from(packed.data, 'base64')
    assert.equal(decoded.length, packed.bytes, name)
    assert.equal(hash(decoded), packed.sha256, name)
    assert.deepEqual(decoded, bytesAt(repo, `${ownerRelRoot}/${name}`), name)
  }
  assert.deepEqual(Object.keys(packReceipt.selectedReceipts).sort(), ownerReceiptNames.sort())
  assert.equal(pack.provenance.sourceHead, SOURCE_HEAD)
  assert.equal(pack.provenance.executionHead, HEAD)

  const exactReport = bytesAt(repo, REPORT_SOURCE)
  assert.equal(exactReport.length, 4971)
  assert.equal(hash(exactReport), 'fc8045b7b7cf9e68aa73aeed9f6cd82cc432539729cc6f2ab570e70bcb2915de')
  const reportHash = hash(exactReport)
  const archiveSources = sourceIndex.pins

  const proof = {
    version: 1,
    head: HEAD,
    sourceHead: SOURCE_HEAD,
    counts: { inputs: 3111, distEntries: 225, distFiles: 207, stageEntries: 292383, observedActors: 16 },
    snapshots: {
      before: { bytes: pack.snapshots.before.bytes, sha256: pack.snapshots.before.sha256 },
      build: { bytes: pack.snapshots.build.bytes, sha256: pack.snapshots.build.sha256 },
      after: { bytes: pack.snapshots.after.bytes, sha256: pack.snapshots.after.sha256 },
    },
    baseline: { head: f71.head, bytes: f71Raw.length, sha256: hash(f71Raw), inputs: f71.inputs.length, distEntries: f71.dist.length, stageEntries: f71.stage.length, archiveBytes: baselineBytes.length, archiveSha256: hash(baselineBytes) },
    changedPaths: changed,
    addedPaths: added,
    removedPaths: removed,
    tools: toolInputRows.map(row => ({ inputPath: row.path, archivePath: `tools/${row.path.slice(`external:${work}/`.length)}`, bytes: row.bytes, sha256: row.sha256 })),
    ledgerInput: { path: OLD_LEDGER, bytes: oldLedgerBytes.length, sha256: OLD_LEDGER_SHA },
    phases: resultRows,
    static: { nativeFiles: 3, staticBundles: 3, staticBundlePins: 15, nativeFilesUnchanged: true, staticBundlesUnchanged: true, extensionCodeExecuted: false },
    nativeFiles: style.nativeFiles.map(({ path, bytes, sha256 }) => ({ path, bytes, sha256 })),
    stylesheet: { path: style.stylesheet.path, bytes: style.stylesheet.bytes, sha256: style.stylesheet.sha256 },
    ledger: { verificationValuesBefore: 273, verificationValuesAfter: 274, sourcePins: 1057, requirementGroups: 37, requirementClauses: 131, explicitExceptions: 3, invariants: 6 },
    report: { path: REPORT_SOURCE, bytes: exactReport.length, sha256: reportHash },
    flags: {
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
    },
  }

  const ownerLedgerStat = lstatMaybe(OWNER_LEDGER)
  if (ownerLedgerStat) {
    assert.equal(ownerLedgerStat.isSymbolicLink(), false, OWNER_LEDGER)
    assert.equal(ownerLedgerStat.isFile(), true, OWNER_LEDGER)
    assert.deepEqual(readFileSync(OWNER_LEDGER), newLedgerBytes, 'Existing owner ledger differs; preserve it and stop')
  }

  const workSelf = bytesWork('current-compatibility-postbuild-archive.mjs')
  const verifierSelf = bytesWork('verify-current-compatibility-postbuild-archive.mjs')
  assert.equal(hash(verifierSelf), hash(bytesWork('verify-current-compatibility-postbuild-archive.mjs')))
  for (const [kind, source, destination] of COPIES) {
    const absolute = kind === 'repo' ? checkedSource(repo, source) : checkedSource(work, source)
    const stat = lstatSync(absolute)
    assert.equal(stat.isSymbolicLink(), false, source)
    assert.equal(stat.isFile(), true, source)
    const data = readFileSync(absolute)
    assert.ok(data.length <= MAX || source.endsWith('.json.gz'), source)
    assert.equal(hash(data), hash(kind === 'repo' ? bytesAt(repo, source) : bytesWork(source)))
  }
  assert.equal(bytesWork('current-compatibility-postbuild-pack.stdout.log').length > 0, true)

  if (!ownerLedgerStat) writeFileSync(OWNER_LEDGER, newLedgerBytes, { flag: 'wx', mode: 0o600 })
  assert.deepEqual(readFileSync(OWNER_LEDGER), newLedgerBytes)
  mkdirSync(root, { mode: 0o700 })
  mkdirSync(join(root, 'tools'), { mode: 0o700 })
  for (const [kind, source, destination] of COPIES) {
    const from = kind === 'repo' ? checkedSource(repo, source) : checkedSource(work, source)
    const to = join(root, destination)
    if (destination.includes('/')) mkdirSync(join(root, destination.split('/').slice(0, -1).join('/')), { recursive: true, mode: 0o700 })
    copyFileSync(from, to, constants.COPYFILE_EXCL)
    assert.deepEqual(readFileSync(from), readFileSync(to), destination)
  }
  for (const tool of TOOLS) {
    const from = checkedSource(work, tool.name)
    const to = join(root, 'tools', tool.name)
    copyFileSync(from, to, constants.COPYFILE_EXCL)
    assert.deepEqual(readFileSync(from), readFileSync(to), tool.name)
  }
  writeFileSync(join(root, 'proof.json'), `${JSON.stringify(proof, null, 2)}\n`, { flag: 'wx', mode: 0o600 })

  const artifacts = archiveList(root).sort().map(path => {
    const bytes = readFileSync(join(root, path))
    return { path, bytes: bytes.length, sha256: hash(bytes) }
  })
  const flags = {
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
    browserOrAppLaunched: false,
    buildExecutedByVerifier: false,
    sourceModulesExecuted: false,
    processQueriesPerformed: false,
    gitQueriesPerformed: false,
    dependencyInstallPerformed: false,
    nativeExtensionExecuted: false,
  }
  const checks = {
    schemaVersion: 1,
    report,
    sourceHead: SOURCE_HEAD,
    executionHead: HEAD,
    checksSidecar: false,
    counts: {
      inputs: 3111,
      distEntries: 225,
      distFiles: 207,
      stageEntries: 292383,
      changedOutputs: 7,
      addedOutputs: 0,
      removedOutputs: 0,
      observedActors: 16,
      sourcePins: 1057,
      verificationValuesBefore: 273,
      verificationValuesAfter: 274,
      requirementGroups: 37,
      requirementClauses: 131,
      explicitExceptions: 3,
      invariants: 6,
    },
    flags,
    artifacts,
    sources: archiveSources,
    references,
  }
  writeFileSync(join(root, 'checks.json'), `${JSON.stringify(checks, null, 2)}\n`, { flag: 'wx', mode: 0o600 })
  const actualPaths = archiveList(root).sort()
  assert.deepEqual(actualPaths, [...artifacts.map(row => row.path), 'checks.json'].sort())
  assert.deepEqual(readFileSync(join(root, 'report.md')), exactReport)

  const checksBytes = readFileSync(join(root, 'checks.json'))
  const proofBytes = readFileSync(join(root, 'proof.json'))
  const verifierBytes = readFileSync(join(root, 'verify-current-compatibility-postbuild-archive.mjs'))
  assert.equal(hash(verifierBytes), hash(verifierSelf))
  assert.equal(hash(readFileSync(join(root, 'archive-generator.mjs'))), hash(workSelf))
  const receipt = {
    report: root,
    head: HEAD,
    sourceHead: SOURCE_HEAD,
    artifacts: artifacts.length,
    sourcePins: sourceIndex.pins.length,
    references: references.length,
    counts: checks.counts,
    proofSha256: hash(proofBytes),
    checksSha256: hash(checksBytes),
    verifier: { path: join(root, 'verify-current-compatibility-postbuild-archive.mjs'), sha256: hash(verifierBytes) },
    archiveGenerator: { path: join(root, 'archive-generator.mjs'), sha256: hash(readFileSync(join(root, 'archive-generator.mjs'))) },
    ownerLedgerCopy: { path: OWNER_LEDGER, bytes: newLedgerBytes.length, sha256: hash(newLedgerBytes) },
    reconstructedSnapshots: proof.snapshots,
    changedPaths: changed,
    phases: resultRows,
    static: proof.static,
    flags,
  }
  const receiptBytes = Buffer.from(`${JSON.stringify(receipt, null, 2)}\n`)
  writeFileSync(join(work, 'current-compatibility-postbuild-archive-receipt.json'), receiptBytes, { flag: 'wx', mode: 0o600 })
  writeFileSync(join(work, 'current-compatibility-postbuild-archive.stdout.log'), receiptBytes, { flag: 'wx', mode: 0o600 })
  process.stdout.write(receiptBytes)
}

await main()
