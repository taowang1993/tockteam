import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, readdirSync, lstatSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { workBase, repo, record, verifyPins, verifyTree, sha256 } from './parallel-hash-inputs.mjs'

const read = path => JSON.parse(readFileSync(path))
const specs = [
  { id: 'attempt1', locator: 'parallel-hash-root.json', phases: [['compile', 1]] },
  { id: 'attempt2', locator: 'parallel-hash-root-v2.json', phases: [['compile', 1]] },
  { id: 'attempt3', locator: 'parallel-hash-root-v3.json', phases: [['compile', 0], ['small', 0], ['measure', 1]] },
  { id: 'limited', locator: 'parallel-hash-limited-root.json', phases: [['measure', 0]] },
]
const runs = []
for (const spec of specs) {
  const locator = read(join(workBase, spec.locator)), ownerPath = join(locator.root, 'owner.json')
  assert.deepEqual(record(ownerPath), locator.ownerPin)
  const owner = read(ownerPath), stat = lstatSync(locator.root)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.dev === owner.dev && stat.ino === owner.ino && stat.uid === owner.uid && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700 && realpathSync(locator.root) === locator.root)
  verifyPins(owner.frozenProofPins)
  assert.ok(!readdirSync(locator.root).some(name => name.includes('-tmp.noindex-')))
  const phases = spec.phases.map(([phase, code]) => {
    const result = read(join(locator.root, `${phase}-result.json`)), driver = read(join(locator.root, `${phase}-driver.json`))
    assert.deepEqual(result.terminal, { code, signal: null })
    assert.equal(result.checkPassed, code === 0)
    for (const key of ['preflightCensusPassed', 'childClosed', 'finalCensusPassed', 'processCleanupPassed', 'cleanupPassed', 'homePreserved', 'terminalInspectionPassed']) assert.equal(result[key], true)
    for (const key of ['remainingOwned', 'unresolvedOwnership', 'unownedMarkerMatches', 'unownedGroupMatches']) assert.deepEqual(result[key], [])
    assert.equal(result.tmpCleanup.removed, true)
    assert.equal(result.securityAgent, undefined)
    assert.equal(driver.inputsBefore, true)
    assert.equal(driver.inputsAfter, code === 0)
    assert.equal(driver.checksPassed, code === 0)
    assert.equal(driver.productMutation, false)
    assert.equal(driver.guiOrAppRun, false)
    return { phase, code, observedActorRows: result.observed.length, checkPassed: result.checkPassed, cleanupPassed: true, inputsBefore: driver.inputsBefore, inputsAfter: driver.inputsAfter, resultSha256: record(join(locator.root, `${phase}-result.json`)).sha256 }
  })
  runs.push({ id: spec.id, root: locator.root, ownerSha256: locator.ownerPin.sha256, phases })
}
const main = runs.find(row => row.id === 'attempt3'), limited = runs.find(row => row.id === 'limited')
const checks = read(join(main.root, 'small-checks.json'))
assert.equal(checks.checks, 89); assert.equal(checks.passed, 89); assert.equal(checks.failed, 0)
assert.equal(readdirSync(main.root).includes('measurement.json'), false)
const measurement = read(join(limited.root, 'measurement.json')), owner = read(join(limited.root, 'owner.json'))
verifyPins([...owner.sources, ...owner.proofPins, ...owner.frozenProofPins, ...owner.supportPins, ...owner.reusePins, owner.nodePin, owner.modulePin])
verifyTree(join(repo, 'dist'), owner.dist)
verifyTree(owner.includeRoot, owner.headers)
verifyTree(owner.cppIncludeRoot, owner.cppHeaders)
for (const row of owner.sdkLinks) assert.equal(realpathSync(row.path), row.target)
assert.equal(measurement.samples.length, 9)
assert.equal(measurement.summary.jobCount, 8)
assert.equal(measurement.summary.totalFileCount, 1024)
assert.equal(measurement.summary.aggregateSpanBytes, 133730964)
assert.equal(new Set(measurement.expected).size, 8)
assert.deepEqual(measurement.framingDistribution, { ordinary: 4, executable: 4 })
const methods = ['node-openssl', 'native-1', 'native-4'], medians = {}
for (const method of methods) {
  const rows = measurement.samples.filter(row => row.method === method)
  assert.equal(rows.length, 3)
  for (const row of rows) {
    assert.equal(row.hashes, 8); assert.equal(row.bytes, 133730964); assert.equal(row.batches.length, 1)
    assert.equal(row.callMs, row.batches[0].elapsedMs)
    if (method !== 'node-openssl') {
      const workers = method === 'native-1' ? 1 : 4, batch = row.batches[0]
      assert.equal(batch.threadsStarted, workers); assert.equal(batch.threadsJoined, workers); assert.equal(batch.pendingThreads, 0)
      assert.equal(batch.peakActive, workers)
      assert.equal(batch.spanBytes, 133730964); assert.equal(batch.backingBytes, 133824512)
    }
  }
  medians[method] = rows.map(row => row.callMs).sort((a, b) => a - b)[1]
}
assert.deepEqual(measurement.medians, medians)
const four = measurement.samples.filter(row => row.method === 'native-4')
const maxBatch = Math.max(...four.map(row => row.maximumBatchMs)), ratio = medians['native-4'] / medians['node-openssl']
const everyPair = four.every(row => row.callMs < measurement.samples.find(other => other.sample === row.sample && other.method === 'node-openssl').callMs)
assert.equal(measurement.fractionOfNode, ratio); assert.equal(measurement.maximumNativeFourBatchMs, maxBatch)
assert.deepEqual(measurement.threshold, { nativeFourMedianAtMostFractionOfNode: 0.6, everyNativeFourSampleFasterThanNode: true, maximumNativeFourBatchMs: 50 })
assert.ok(ratio <= 0.6 && maxBatch <= 50 && everyPair && measurement.materialGain)
assert.equal(measurement.productIntegration, false); assert.equal(measurement.oneGiBMeasurementComplete, false); assert.equal(measurement.fullGoalComplete, false)
const summary = { schemaVersion: 1, scope: 'Saved filesystem/JSON analysis only; no process queries or native/benchmark replay', runs, capturedActorRows: runs.flatMap(row => row.phases).reduce((sum, row) => sum + row.observedActorRows, 0), boundaryChecks: 89, measuredBytesPerPass: 133730964, medians, ratio, speedup: 1 / ratio, maxNativeFourBatchMs: maxBatch, materialGain: true, sourcePins: owner.sources.length, distEntries: owner.dist.length, nodeHeaderEntries: owner.headers.length, cppHeaderEntries: owner.cppHeaders.length, nativeModuleSha256: owner.modulePin.sha256, measurementSha256: record(join(limited.root, 'measurement.json')).sha256, oneGiBMeasurementComplete: false, existingSaved64MaximumMs: 735.324, productIntegration: false, fullGoalComplete: false, checkedAt: new Date().toISOString() }
writeFileSync(join(workBase, 'parallel-hash-summary.json'), JSON.stringify(summary, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify(summary))
