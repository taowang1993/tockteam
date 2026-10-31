import assert from 'node:assert/strict'
import { freemem, totalmem } from 'node:os'
import { performance } from 'node:perf_hooks'
import { digestFiles } from '/Users/taowang/projects/tockteam/src/user-raycast-install.ts'
import { makeDistinctWorkload, nodeDigest } from './parallel-hash-limited-workload.mjs'

const median = values => [...values].sort((a, b) => a - b)[1]
const nativeStats = result => Object.fromEntries(['threadsStarted', 'threadsJoined', 'peakActive', 'pendingThreads', 'spanBytes', 'backingBytes'].map(key => [key, result[key]]))

export function runMeasurement(native, decision) {
  const memoryBefore = { ...process.memoryUsage(), systemFree: freemem(), systemTotal: totalmem() }
  assert.ok(memoryBefore.systemTotal >= 8 * 1024 ** 3 && memoryBefore.systemFree >= 512 * 1024 ** 2, 'Require room for the private128MiB memory fixture')
  assert.deepEqual(decision.measurement.methods, ['node-openssl', 'native-1', 'native-4'])
  assert.equal(decision.measurement.samples, 3)
  assert.equal(decision.measurement.jobs, 8)
  assert.equal(decision.measurement.batchJobs, 8)
  const { jobs, summary } = makeDistinctWorkload()
  assert.equal(jobs.length, 8)
  assert.equal(new Set(jobs.map(job => job.payload.buffer)).size, 8, 'Every large payload needs a distinct backing store')
  assert.ok(summary.aggregateFileBytes > 130_000_000 && summary.aggregateSpanBytes <= 135_000_000)
  const expected = []
  const framingDistribution = { ordinary: 0, executable: 0 }
  for (const job of jobs) {
    assert.equal(job.files.size, 128)
    assert.equal(job.payload.length, 16 * 1024 * 1024 - 65_536)
    assert.equal(job.payload[0], job.index + 1)
    assert.equal(job.payload.at(-1), job.index + 1)
    const executable = job.files.isExecutable('command.js')
    assert.equal(executable, job.index % 2 === 1)
    assert.equal(job.spans.length, executable ? 385 : 256)
    ++framingDistribution[executable ? 'executable' : 'ordinary']
    assert.ok([...job.files.values()].reduce((sum, bytes) => sum + bytes.length, 0) <= 16 * 1024 * 1024)
    const digest = digestFiles(job.files)
    assert.equal(nodeDigest(job.spans), digest, 'Every framed stream must match the unchanged product digest')
    expected.push(digest)
  }
  assert.equal(new Set(expected).size, 8)
  const batches = []
  for (let start = 0; start < jobs.length; start += 8) batches.push({ index: start / 8, parts: jobs.slice(start, start + 8).map(job => job.spans), expected: expected.slice(start, start + 8) })
  const memoryWithFixture = process.memoryUsage()
  const methods = decision.measurement.methods
  const samples = []
  for (let sample = 0; sample < 3; ++sample) {
    // Balanced rotation gives each method one first, middle and last position.
    const order = [...methods.slice(sample), ...methods.slice(0, sample)]
    for (const method of order) {
      const rows = [], methodStart = performance.now()
      for (const batch of batches) {
        const start = performance.now()
        const result = method === 'node-openssl' ? { digests: batch.parts.map(nodeDigest) } : native.digestJobs(batch.parts, method === 'native-1' ? 1 : 4)
        const elapsedMs = performance.now() - start
        assert.deepEqual(result.digests, batch.expected, 'Every measured digest must match the checked reference')
        if (method !== 'node-openssl') {
          const workers = method === 'native-1' ? 1 : 4
          assert.equal(result.threadsStarted, workers)
          assert.equal(result.threadsJoined, workers)
          assert.equal(result.pendingThreads, 0)
          assert.ok(result.peakActive >= 1 && result.peakActive <= workers)
          assert.ok(result.spanBytes <= 136 * 1024 * 1024 && result.backingBytes <= 136 * 1024 * 1024)
        }
        rows.push({ batch: batch.index, hashes: 8, elapsedMs, ...(method === 'node-openssl' ? {} : nativeStats(result)) })
      }
      samples.push({ sample: sample + 1, order, method, hashes: 8, bytes: summary.aggregateSpanBytes, callMs: rows.reduce((sum, row) => sum + row.elapsedMs, 0), wallMs: performance.now() - methodStart, maximumBatchMs: Math.max(...rows.map(row => row.elapsedMs)), batches: rows, memoryAfter: process.memoryUsage() })
    }
  }
  const medians = Object.fromEntries(methods.map(method => [method, median(samples.filter(row => row.method === method).map(row => row.callMs))]))
  const limit = decision.measurement.materialGainThreshold
  const nativeFour = samples.filter(row => row.method === 'native-4')
  const maximumNativeFourBatchMs = Math.max(...nativeFour.map(row => row.maximumBatchMs))
  const everyNativeFourSampleFasterThanNode = nativeFour.every(row => row.callMs < samples.find(item => item.sample === row.sample && item.method === 'node-openssl').callMs)
  const fractionOfNode = medians['native-4'] / medians['node-openssl']
  const materialGain = fractionOfNode <= limit.nativeFourMedianAtMostFractionOfNode && everyNativeFourSampleFasterThanNode && maximumNativeFourBatchMs <= limit.maximumNativeFourBatchMs
  return {
    scope: 'One private Node process, 8 distinct synthetic near16MiB resident inputs (about128MiB), identical preframed SHA256 streams; no file/read/restore/UI or product speedup claim',
    preparationExcludedFromTiming: 'Fixture allocation, locale-en sorting, executable mode/domain/header encoding, 8 actual digestFiles plus 8 Node reference parity checks; inputs are memory-resident and warmed',
    summary, framingDistribution, expected, samples, medians, threshold: limit, fractionOfNode, maximumNativeFourBatchMs, everyNativeFourSampleFasterThanNode, materialGain,
    memoryBefore, memoryWithFixture, memoryAfter: process.memoryUsage(), resourceUsage: process.resourceUsage(),
    checksPassed: true,
    productIntegration: false,
    existingSaved64MaximumMs: 735.324,
    fullGoalComplete: false,
  }
}
