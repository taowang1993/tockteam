import assert from 'node:assert/strict'
import { lstatSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { workBase, repo, record, verifyPins, verifyTree, sha256 } from './parallel-hash-inputs.mjs'

const read = path => JSON.parse(readFileSync(path, 'utf8'))
const expectedModuleSha256 = '394f999d3b7c0c3873712cfd60fa0288d326d517e5e7f0fc61f49f402635b599'
const locatorPath = join(workBase, 'parallel-hash-full-root.json')
const locator = read(locatorPath)
const root = locator.root
assert.equal(dirname(root), workBase)
assert.match(basename(root), /^parallel-hash-experiment\.noindex-[A-Za-z0-9][A-Za-z0-9-]{0,63}$/u)

const ownerPath = join(root, 'owner.json')
assert.deepEqual(record(ownerPath), locator.ownerPin)
const ownerBytes = readFileSync(ownerPath)
const owner = JSON.parse(ownerBytes.toString('utf8'))
const ownerStat = lstatSync(ownerPath)
const rootStat = lstatSync(root)
assert.ok(ownerStat.isFile() && !ownerStat.isSymbolicLink() && ownerStat.uid === owner.uid && (ownerStat.mode & 0o777) === 0o600)
assert.ok(rootStat.isDirectory() && !rootStat.isSymbolicLink() && (rootStat.mode & 0o777) === 0o700)
assert.equal(realpathSync(root), root)
assert.equal(rootStat.dev, owner.dev)
assert.equal(rootStat.ino, owner.ino)
assert.equal(rootStat.uid, owner.uid)
assert.equal(rootStat.uid, process.getuid())
assert.equal(owner.root, root)
assert.equal(owner.modulePin.sha256, expectedModuleSha256)
assert.equal(locator.moduleSha256, expectedModuleSha256)
assert.equal(owner.reuse.moduleSha256, expectedModuleSha256)

verifyPins([
  ...owner.sources,
  ...owner.proofPins,
  ...owner.frozenProofPins,
  ...owner.supportPins,
  ...owner.reusePins,
  owner.nodePin,
  owner.modulePin,
])
assert.equal(owner.sources.length, 1057)
assert.equal(owner.dist.length, 225)
assert.equal(owner.headers.length, 3428)
assert.equal(owner.cppHeaders.length, 1774)
verifyTree(join(repo, 'dist'), owner.dist)
verifyTree(owner.includeRoot, owner.headers)
verifyTree(owner.cppIncludeRoot, owner.cppHeaders)
for (const row of owner.sdkLinks) assert.equal(realpathSync(row.path), row.target)
assert.deepEqual(record(owner.modulePin.path), owner.modulePin)

const decisionPath = join(workBase, 'parallel-hash-full-decision.json')
const decision = read(decisionPath)
assert.deepEqual(owner.decision, decision)
assert.equal(owner.reuse.root, decision.reuse.root)
assert.equal(owner.reuse.ownerSha256, decision.reuse.ownerSha256)
assert.equal(owner.reuse.executionHead, decision.reuse.executionHead)
assert.equal(owner.reuse.locator, decision.reuse.locator)
assert.equal(decision.reuse.boundaryChecksPassed, 89)

// Verify only the one explicitly reused 89-check receipt; do not revisit the other historical roots.
const reuseOwnerPath = join(owner.reuse.root, 'owner.json')
const reuseOwnerBytes = readFileSync(reuseOwnerPath)
assert.equal(sha256(reuseOwnerBytes), owner.reuse.ownerSha256)
const reuseOwner = JSON.parse(reuseOwnerBytes.toString('utf8'))
const reuseRootStat = lstatSync(owner.reuse.root)
assert.ok(reuseRootStat.isDirectory() && !reuseRootStat.isSymbolicLink() && (reuseRootStat.mode & 0o777) === 0o700)
assert.equal(realpathSync(owner.reuse.root), owner.reuse.root)
assert.equal(reuseOwner.root, owner.reuse.root)
assert.equal(reuseRootStat.dev, reuseOwner.dev)
assert.equal(reuseRootStat.ino, reuseOwner.ino)
assert.equal(reuseRootStat.uid, reuseOwner.uid)
assert.equal(reuseRootStat.uid, process.getuid())
assert.equal(reuseOwner.head, owner.reuse.executionHead)
const reuseLocator = read(join(workBase, owner.reuse.locator))
assert.equal(reuseLocator.root, owner.reuse.root)
assert.deepEqual(record(reuseOwnerPath), reuseLocator.ownerPin)
const old89 = read(join(owner.reuse.root, 'small-checks.json'))
assert.equal(old89.checks, 89)
assert.equal(old89.passed, 89)
assert.equal(old89.failed, 0)

const preflight = owner.resourcePreflight
assert.equal(preflight.stage, 'before-owner-creation')
assert.equal(preflight.passed, true)
assert.deepEqual(preflight.issues, [])
assert.ok(Number.isSafeInteger(preflight.availableMemory) && preflight.availableMemory >= decision.measurement.resources.minimumAvailableBytes)
assert.ok(Number.isSafeInteger(preflight.freeMemory) && preflight.freeMemory >= decision.measurement.resources.minimumUnusedFreeBytes)
assert.ok(Number.isSafeInteger(preflight.totalMemory) && preflight.totalMemory >= decision.measurement.resources.minimumTotalBytes)
assert.ok(Number.isSafeInteger(preflight.rss) && preflight.rss <= decision.measurement.resources.maximumRssBytes)
assert.ok(Number.isSafeInteger(preflight.constrainedMemory) && preflight.constrainedMemory >= 0)
if (preflight.constrainedMemory === 0) assert.equal(preflight.constrainedMemoryState, 'unknown-zero')
else {
  assert.ok(preflight.constrainedMemory >= decision.measurement.resources.minimumNonzeroConstraintBytes)
  assert.equal(preflight.constrainedMemoryState, 'known')
}
const preflightEvidence = read(join(workBase, 'parallel-hash-full-preflight.json'))
assert.equal(preflightEvidence.decisionSha256, record(decisionPath).sha256)
assert.deepEqual(preflightEvidence.resources, preflight)

const resultPath = join(root, 'measure-result.json')
const driverPath = join(root, 'measure-driver.json')
const measurementPath = join(root, 'measurement.json')
const result = read(resultPath)
const driver = read(driverPath)
const measurement = read(measurementPath)
assert.deepEqual(result.terminal, { code: 1, signal: null })
assert.deepEqual(result.childTerminal, { code: 1, signal: null })
assert.equal(result.checkPassed, false)
for (const key of ['preflightCensusPassed', 'childClosed', 'finalCensusPassed', 'processCleanupPassed', 'cleanupPassed', 'homePreserved', 'terminalInspectionPassed']) assert.equal(result[key], true)
for (const key of ['remainingOwned', 'unresolvedOwnership', 'unownedMarkerMatches', 'unownedGroupMatches']) assert.deepEqual(result[key], [])
assert.equal(result.tmpCleanup.removed, true)
assert.equal(result.securityAgent, undefined)
assert.equal(result.securityAgentReceipt, undefined)
assert.equal(result.observed.length, 1, 'Expected only the one supervised measurement driver actor')
assert.equal(result.observed[0].pid, result.rootPid)
assert.equal(result.observed[0].group, result.rootPid)
assert.equal(result.observed[0].uid, owner.uid)
assert.equal(result.failures.length, 1)
assert.equal(result.failures[0].stage, 'phase')
assert.ok(result.failures[0].error.includes('Driver phase measure exited unsuccessfully'))
for (const key of ['stopFailure', 'logCloseFailure', 'finalCensusFailure', 'terminalInspectionFailure', 'terminalStopFailure', 'cleanupFailure']) assert.equal(result[key], undefined)

assert.equal(driver.inputsBefore, true)
assert.equal(driver.ownerSha256, sha256(ownerBytes))
assert.equal(driver.inputsAfter, true)
assert.equal(driver.checksPassed, false)
assert.equal(driver.oneGiBMeasurementComplete, false)
assert.equal(driver.measurementSaved, true)
assert.equal(driver.checkpointsWritten, 5)
assert.equal(driver.reusedBoundaryChecks, 89)
assert.equal(driver.reusedFrom, owner.reuse.root)
assert.equal(driver.experimentalCpuNativeAddonLoadAttempted, true)
assert.equal(driver.experimentalCpuNativeAddonLoaded, true)
assert.equal(driver.productNativeAddonLoaded, false)
assert.equal(driver.productMutation, false)
assert.equal(driver.productIntegration, false)
assert.equal(driver.guiOrAppRun, false)
assert.equal(driver.fullGoalComplete, false)
assert.ok(driver.failure.includes('false !== true'))

assert.equal(measurement.checksPassed, false)
assert.equal(measurement.complete, false)
assert.equal(measurement.materialGain, false)
assert.equal(measurement.oneGiBWorkingSetMeasured, false)
assert.equal(measurement.reusedBoundaryChecks, 89)
assert.equal(measurement.productIntegration, false)
assert.equal(measurement.fullGoalComplete, false)
assert.deepEqual(measurement.samples, [])
for (const key of ['medians', 'fractionOfNode', 'threshold', 'maximumNativeFourBatchMs']) assert.equal(measurement[key], undefined)
assert.equal(measurement.errors.length, 2)
assert.deepEqual(measurement.errors.map(error => error.stage), ['after-parity', 'measurement'])
for (const error of measurement.errors) {
  assert.equal(error.name, 'AssertionError')
  assert.equal(error.message, 'after-parity: free memory below 512 MiB')
}
assert.deepEqual(driver.measurement.errors, measurement.errors)
assert.equal(driver.measurement.complete, false)
assert.equal(driver.measurement.checksPassed, false)
assert.equal(driver.measurement.materialGain, false)

const thresholdResources = decision.measurement.resources
assert.deepEqual(measurement.resourceCaps, {
  minimumAvailableBytes: thresholdResources.minimumAvailableBytes,
  minimumUnusedFreeBytes: thresholdResources.minimumUnusedFreeBytes,
  minimumTotalBytes: thresholdResources.minimumTotalBytes,
  minimumNonzeroConstraintBytes: thresholdResources.minimumNonzeroConstraintBytes,
  maximumRssBytes: thresholdResources.maximumRssBytes,
  maxCorpusFileBytes: decision.measurement.maxCorpusFileBytes,
  maxCorpusSpanBytes: decision.measurement.maxCorpusSpanBytes,
})
assert.equal(measurement.resourceSnapshots.length, 3)
assert.deepEqual(measurement.resourceSnapshots.map(snapshot => snapshot.stage), ['before-allocation', 'after-fixture', 'after-parity'])
for (const snapshot of measurement.resourceSnapshots) {
  for (const key of ['availableMemory', 'constrainedMemory', 'freeMemory', 'totalMemory']) assert.ok(Number.isSafeInteger(snapshot[key]) && snapshot[key] >= 0)
  assert.ok(snapshot.availableMemory >= thresholdResources.minimumAvailableBytes)
  assert.ok(snapshot.totalMemory >= thresholdResources.minimumTotalBytes)
  assert.ok(Number.isSafeInteger(snapshot.memoryUsage?.rss) && snapshot.memoryUsage.rss <= thresholdResources.maximumRssBytes)
  if (snapshot.constrainedMemory === 0) assert.equal(snapshot.constrainedMemoryState, 'unknown-zero')
  else {
    assert.ok(snapshot.constrainedMemory >= thresholdResources.minimumNonzeroConstraintBytes)
    assert.equal(snapshot.constrainedMemoryState, 'known')
  }
  assert.deepEqual(snapshot.issues, [])
}
assert.ok(measurement.resourceSnapshots[0].freeMemory >= thresholdResources.minimumUnusedFreeBytes)
assert.ok(measurement.resourceSnapshots[1].freeMemory >= thresholdResources.minimumUnusedFreeBytes)
assert.ok(measurement.resourceSnapshots[2].freeMemory < thresholdResources.minimumUnusedFreeBytes)

assert.equal(measurement.summary.jobCount, 64)
assert.equal(measurement.summary.fileCountPerJob, 128)
assert.equal(measurement.summary.totalFileCount, 8192)
assert.equal(measurement.summary.aggregateFileBytes, 1069661386)
assert.equal(measurement.summary.aggregateSpanBytes, 1069854570)
assert.equal(measurement.summary.perJob.length, 64)
assert.ok(measurement.summary.aggregateFileBytes <= decision.measurement.maxCorpusFileBytes)
assert.ok(measurement.summary.aggregateSpanBytes <= decision.measurement.maxCorpusSpanBytes)
assert.equal(measurement.summary.aggregateFileBytes, measurement.summary.perJob.reduce((sum, job) => sum + job.fileBytes, 0))
assert.equal(measurement.summary.aggregateSpanBytes, measurement.summary.perJob.reduce((sum, job) => sum + job.spanBytes, 0))
assert.deepEqual(measurement.framingDistribution, { ordinary: 32, executable: 32 })
assert.equal(measurement.expected.length, 64)
assert.equal(new Set(measurement.expected).size, 64)
assert.ok(measurement.expected.every(digest => /^[a-f0-9]{64}$/u.test(digest)))
for (let index = 0; index < 64; index += 1) {
  const job = measurement.summary.perJob[index]
  assert.equal(job.index, index)
  assert.equal(job.fileCount, 128)
  assert.equal(job.spanCount, index % 2 === 1 ? 385 : 256)
  assert.ok(job.fileBytes <= 16 * 1024 * 1024)
}

const checkpointNames = readdirSync(root).filter(name => name.startsWith('measure-checkpoint-')).sort()
assert.deepEqual(checkpointNames, Array.from({ length: 5 }, (_, index) => `measure-checkpoint-${String(index).padStart(3, '0')}.json`))
const checkpoints = checkpointNames.map((name, sequence) => {
  const path = join(root, name)
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === owner.uid && (stat.mode & 0o777) === 0o600 && stat.size <= 512 * 1024)
  assert.equal(realpathSync(path), path)
  const checkpoint = read(path)
  assert.equal(checkpoint.schemaVersion, 1)
  assert.equal(checkpoint.sequence, sequence)
  assert.equal(checkpoint.ownerSha256, locator.ownerPin.sha256)
  return checkpoint
})
assert.deepEqual(checkpoints.map(checkpoint => checkpoint.stage), ['before-native-load', 'before-allocation', 'after-fixture', 'after-parity', 'terminal'])
assert.equal(checkpoints[0].result.experimentalCpuNativeAddonLoadAttempted, false)
assert.equal(checkpoints[0].result.experimentalCpuNativeAddonLoaded, false)
assert.equal(checkpoints[3].result.errors.length, 1)
assert.equal(checkpoints[3].result.errors[0].stage, 'after-parity')
assert.equal(checkpoints[3].result.samples.length, 0)
const terminalMeasurement = { ...measurement }
delete terminalMeasurement.reusedBoundaryChecks
assert.deepEqual(checkpoints[4].result, terminalMeasurement)
assert.ok(!readdirSync(root).some(name => name.includes('-tmp.noindex-')))

const summary = {
  schemaVersion: 1,
  status: 'resource-guard-declined-after-reference-parity',
  scope: 'Saved filesystem/JSON analysis only; no process queries, native replay, or benchmark replay',
  root,
  rootOwnerSha256: locator.ownerPin.sha256,
  old89Receipt: { root: owner.reuse.root, checks: old89.checks, passed: old89.passed, failed: old89.failed },
  checkpointFiles: checkpoints.length,
  oneGiBWorkingSetMeasured: false,
  referenceParityHashes: measurement.expected.length,
  timedSamples: measurement.samples.length,
  preparedFileCount: measurement.summary.totalFileCount,
  preparedFileBytes: measurement.summary.aggregateFileBytes,
  preparedSpanBytes: measurement.summary.aggregateSpanBytes,
  afterParityFreeMemory: measurement.resourceSnapshots[2].freeMemory,
  requiredFreeMemory: thresholdResources.minimumUnusedFreeBytes,
  framingDistribution: measurement.framingDistribution,
  resourceGuardStage: measurement.errors[0].stage,
  resourceGuardMessage: measurement.errors[0].message,
  materialGainEvaluated: false,
  materialGain: null,
  nativeModuleSha256: owner.modulePin.sha256,
  boundaryChecks: old89.passed,
  sourcePins: owner.sources.length,
  distEntries: owner.dist.length,
  nodeHeaderEntries: owner.headers.length,
  cppHeaderEntries: owner.cppHeaders.length,
  measurementSha256: record(measurementPath).sha256,
  measureDriverSha256: record(driverPath).sha256,
  measureSupervisorSha256: record(resultPath).sha256,
  productIntegration: false,
  fullGoalComplete: false,
  existingSaved64MaximumMs: 735.324,
  checkedAt: new Date().toISOString(),
}
writeFileSync(join(workBase, 'parallel-hash-full-summary.json'), JSON.stringify(summary, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify(summary))
