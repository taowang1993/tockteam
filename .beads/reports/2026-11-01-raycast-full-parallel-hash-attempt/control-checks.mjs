import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const sourcePath = '/Users/taowang/Documents/Codex/2026-10-31/read/work/parallel-hash-full-measure.mjs'
const expectedSourceSha256 = '409617da63b1332f36bd6479dfd401dcef3f9d2a74b6795e6191e6f2cb608db1'
const gib = 1024 ** 3
const mib = 1024 ** 2
const methods = ['node-openssl', 'native-1', 'native-4']

const hash = bytes => createHash('sha256').update(bytes).digest('hex')

function replaceOnce(source, before, after, label) {
  const first = source.indexOf(before)
  assert.notEqual(first, -1, `${label} import/control anchor missing`)
  assert.equal(source.indexOf(before, first + before.length), -1, `${label} import/control anchor must occur once`)
  return source.slice(0, first) + after + source.slice(first + before.length)
}

function loadControlledModule(fixture) {
  const sourceBytes = readFileSync(sourcePath)
  const sourceSha256 = hash(sourceBytes)
  assert.equal(sourceSha256, expectedSourceSha256, 'Full measurement source pin changed')
  let source = sourceBytes.toString('utf8')
  source = replaceOnce(source, "import { freemem, totalmem } from 'node:os'", 'const { freemem, totalmem } = globalThis.__parallelHashControlFixture.os', 'os')
  source = replaceOnce(source, "import { performance } from 'node:perf_hooks'", 'const { performance } = globalThis.__parallelHashControlFixture', 'perf_hooks')
  source = replaceOnce(source, "import { digestFiles } from '/Users/taowang/projects/tockteam/src/user-raycast-install.ts'", 'const { digestFiles } = globalThis.__parallelHashControlFixture', 'product')
  source = replaceOnce(source, "import { makeDistinctWorkload, nodeDigest } from './parallel-hash-workload.mjs'", 'const { makeDistinctWorkload, nodeDigest } = globalThis.__parallelHashControlFixture', 'workload')
  source = replaceOnce(source, 'const methodsExpected =', 'const process = globalThis.__parallelHashControlFixture.process\nconst Date = globalThis.__parallelHashControlFixture.Date\nconst methodsExpected =', 'lexical process')
  globalThis.__parallelHashControlFixture = fixture
  return import(`data:text/javascript;base64,${Buffer.from(source, 'utf8').toString('base64')}`).then(module => ({ module, sourceSha256 }))
}

function createFixture() {
  const runtime = { mode: 'complete', clock: 0, resourceSnapshotIndex: 0, memoryUsageCallCount: 0, workloadCalls: 0, nativeCalls: 0 }
  const sharedBytes = Buffer.alloc(1, 7)
  const sharedPaths = ['package.json', 'command.js', ...Array.from({ length: 126 }, (_, index) => `metadata/file-${String(index).padStart(3, '0')}.bin`)]
  const fakeJobs = Array.from({ length: 64 }, (_, index) => {
    const files = new Map(sharedPaths.map(path => [path, sharedBytes]))
    files.syntheticIndex = index
    files.isExecutable = path => path === 'command.js' && index % 2 === 1
    const payload = {
      buffer: new ArrayBuffer(1),
      length: 16 * 1024 * 1024 - 65_536,
      0: index + 1,
      at: position => position === -1 ? index + 1 : undefined,
    }
    const spanCount = index % 2 === 1 ? 385 : 256
    const spans = new Array(spanCount)
    spans.syntheticIndex = index
    return { index, files, payload, spans }
  })
  const syntheticDigests = new Map(fakeJobs.map(job => [job.index, job.index.toString(16).padStart(64, '0')]))
  const controlBytes = sharedBytes.length + fakeJobs.reduce((sum, job) => sum + job.payload.buffer.byteLength, 0)
  assert.ok(controlBytes <= 1024 * 1024, 'Control fixture payload bytes must stay below 1 MiB')

  class FixedDate {
    toISOString() { return '2026-11-01T00:00:00.000Z' }
  }

  const fixture = {
    Date: FixedDate,
    controlLabel: 'CONTROL-FLOW ONLY; not native, parity, benchmark, or resource proof',
    performance: {
      now() { runtime.clock += 1; return runtime.clock },
    },
    freemem() { return 2 * gib },
    totalmem() { return 64 * gib },
    process: {
      availableMemory() {
        runtime.resourceSnapshotIndex += 1
        if (runtime.mode === 'preallocation-floor-refusal' && runtime.resourceSnapshotIndex === 1) return 3 * gib
        if (runtime.mode === 'after-method-resource-failure' && runtime.resourceSnapshotIndex === 5) return 3 * gib
        return 16 * gib
      },
      constrainedMemory() { return 0 },
      memoryUsage() {
        runtime.memoryUsageCallCount += 1
        const rss = runtime.mode === 'postfixture-rss-refusal' && runtime.memoryUsageCallCount === 2 ? 3 * gib : 44 * mib
        return { rss, heapTotal: 8 * mib, heapUsed: 4 * mib, external: controlBytes, arrayBuffers: controlBytes }
      },
    },
    os: {
      freemem: () => fixture.freemem(),
      totalmem: () => fixture.totalmem(),
    },
    digestFiles(files) { return syntheticDigests.get(files.syntheticIndex) },
    nodeDigest(spans) {
      runtime.clock += 1
      const digest = syntheticDigests.get(spans.syntheticIndex)
      return runtime.mode === 'parity-mismatch' && runtime.workloadCalls > 0 && runtime.nativeCalls === 0
        ? (spans.syntheticIndex === 0 ? 'f'.repeat(64) : digest)
        : digest
    },
    makeDistinctWorkload() {
      runtime.workloadCalls += 1
      return {
        jobs: fakeJobs,
        summary: {
          jobCount: 64,
          fileCountPerJob: 128,
          totalFileCount: 8192,
          aggregateFileBytes: 64 * (16 * 1024 * 1024 - 65_536),
          aggregateSpanBytes: 64 * 16 * 1024 * 1024,
          perJob: [],
          framingScope: 'synthetic control fixture only',
        },
      }
    },
    native: null,
    runtime,
    controlBytes,
  }
  fixture.native = {
    digestJobs(parts, workers) {
      const callIndex = runtime.nativeCalls++
      runtime.clock += workers === 4 ? 1 : 2
      if (runtime.mode === 'native-failure' && workers === 1 && callIndex === 3) {
        const error = new Error('Synthetic native control failure')
        error.threadsStarted = 1
        error.threadsJoined = 0
        error.peakActive = 1
        error.pendingThreads = 1
        error.spanBytes = 8 * mib
        error.backingBytes = 8 * mib
        throw error
      }
      const digests = parts.map(spans => syntheticDigests.get(spans.syntheticIndex))
      return {
        digests,
        threadsStarted: workers,
        threadsJoined: workers,
        peakActive: workers,
        pendingThreads: 0,
        spanBytes: 8 * mib,
        backingBytes: 8 * mib,
      }
    },
  }
  return fixture
}

const decision = {
  measurement: {
    jobs: 64,
    batches: 8,
    batchJobs: 8,
    samples: 3,
    methods,
    maxCorpusSpanBytes: 64 * 17 * mib,
    maxCorpusFileBytes: gib,
    resources: {
      minimumAvailableBytes: 4 * gib,
      minimumUnusedFreeBytes: 512 * mib,
      minimumTotalBytes: 8 * gib,
      maximumRssBytes: 2 * gib,
      minimumNonzeroConstraintBytes: 4 * gib,
      zeroConstraintMeaning: 'No known process limit; not a memory reservation',
      liveChecks: 'Fresh before owner creation, before allocation, after allocation, after parity and before/after every method; abort and retain partial data on any failure',
    },
    materialGainThreshold: {
      nativeFourMedianAtMostFractionOfNode: 0.6,
      everyNativeFourSampleFasterThanNode: true,
      maximumNativeFourBatchMs: 50,
    },
  },
}

async function runControlChecks() {
  const fixture = createFixture()
  const { module, sourceSha256 } = await loadControlledModule(fixture)
  const summaries = []
  const run = (mode, check, failCheckpointStage) => {
    Object.assign(fixture.runtime, { mode, clock: 0, resourceSnapshotIndex: 0, memoryUsageCallCount: 0, workloadCalls: 0, nativeCalls: 0 })
    const checkpoints = []
    let failOnce = failCheckpointStage
    const checkpoint = (stage, result) => {
      const snapshot = JSON.parse(JSON.stringify({
        checksPassed: result.checksPassed,
        complete: result.complete,
        materialGain: result.materialGain,
        oneGiBWorkingSetMeasured: result.oneGiBWorkingSetMeasured,
        errors: result.errors,
        sampleStates: result.samples.map(sample => ({
          sample: sample.sample,
          method: sample.method,
          complete: sample.complete,
          hashes: sample.hashes,
          batches: sample.batches.map(batch => ({ batch: batch.batch, status: batch.status, checksPassed: batch.checksPassed, hashes: batch.hashes, elapsedMs: batch.elapsedMs, nativeStats: batch.nativeStats })),
        })),
        resourceStages: result.resourceSnapshots.map(entry => entry.stage),
      }))
      checkpoints.push({ stage, snapshot })
      if (failOnce && stage === failOnce) {
        failOnce = undefined
        throw new Error('Synthetic checkpoint failure')
      }
    }
    const result = module.runMeasurement(fixture.native, decision, checkpoint)
    check(result, fixture.runtime, checkpoints)
    summaries.push({ mode, checksPassed: result.checksPassed, complete: result.complete, materialGain: result.materialGain, samples: result.samples.length, batches: result.samples.reduce((sum, sample) => sum + sample.batches.length, 0), errorCount: result.errors.length, checkpointCount: checkpoints.length, terminalCheckpoint: checkpoints.at(-1)?.stage, resourceStages: result.resourceSnapshots.map(entry => entry.stage) })
  }

  run('preallocation-floor-refusal', (result, runtime) => {
    assert.equal(runtime.workloadCalls, 0)
    assert.equal(result.complete, false)
    assert.equal(result.materialGain, false)
    assert.equal(result.summary, undefined)
    assert.equal(result.resourceSnapshots[0].stage, 'before-allocation')
  })
  run('postfixture-rss-refusal', (result, runtime) => {
    assert.equal(runtime.workloadCalls, 1)
    assert.ok(result.summary)
    assert.equal(result.complete, false)
    assert.ok(result.resourceSnapshots.some(snapshot => snapshot.stage === 'after-fixture'))
    assert.equal(result.samples.length, 0)
  })
  run('parity-mismatch', result => {
    assert.equal(result.complete, false)
    assert.ok(result.expected.length < 64)
    assert.ok(result.resourceSnapshots.some(snapshot => snapshot.stage === 'after-parity'))
    assert.equal(result.samples.length, 0)
  })
  run('native-failure', (result, runtime, checkpoints) => {
    assert.equal(result.complete, false)
    assert.equal(result.samples.length, 2)
    assert.equal(result.samples[0].method, 'node-openssl')
    assert.equal(result.samples[0].complete, true)
    assert.equal(result.samples[0].batches.length, 8)
    assert.equal(result.samples[1].method, 'native-1')
    assert.equal(result.samples[1].batches.length, 4)
    assert.ok(result.samples[1].batches.slice(0, 3).every(batch => batch.checksPassed && batch.hashes === 8))
    assert.equal(result.samples[1].hashes, 24)
    assert.equal(result.samples[1].batches[3].status, 'error')
    assert.equal(result.samples[1].batches[3].nativeStats.pendingThreads, 1)
    assert.ok(result.errors.some(error => error.nativeStats?.pendingThreads === 1))
    assert.equal(result.materialGain, false)
    const failedBatchCheckpoint = checkpoints.find(checkpoint => checkpoint.stage === 'after-batch-1-native-1-3')
    assert.equal(failedBatchCheckpoint.snapshot.sampleStates[1].batches[3].nativeStats.pendingThreads, 1)
  })
  run('after-method-resource-failure', result => {
    assert.equal(result.complete, false)
    assert.equal(result.samples.length, 1)
    assert.equal(result.samples[0].method, 'node-openssl')
    assert.equal(result.samples[0].complete, true)
    assert.equal(result.samples[0].batches.length, 8)
    assert.equal(result.materialGain, false)
    assert.ok(result.resourceSnapshots.some(snapshot => snapshot.stage === 'after-method-1-node-openssl'))
  })
  run('complete', (result, runtime, checkpoints) => {
    assert.equal(result.checksPassed, true)
    assert.equal(result.complete, true)
    assert.equal(result.oneGiBWorkingSetMeasured, true)
    assert.equal(result.samples.length, 9)
    assert.equal(result.samples.reduce((sum, sample) => sum + sample.batches.length, 0), 72)
    assert.deepEqual(result.samples.slice(0, 3).map(sample => sample.method), ['node-openssl', 'native-1', 'native-4'])
    assert.deepEqual(result.samples.slice(3, 6).map(sample => sample.method), ['native-1', 'native-4', 'node-openssl'])
    assert.deepEqual(result.samples.slice(6, 9).map(sample => sample.method), ['native-4', 'node-openssl', 'native-1'])
    assert.equal(result.everyNativeFourSampleFasterThanNode, true)
    assert.equal(result.materialGain, true)
    assert.equal(checkpoints.length, 94)
    assert.equal(checkpoints.at(-1).snapshot.complete, true)
    assert.equal(checkpoints.at(-1).snapshot.materialGain, true)
  })
  run('checkpoint-failure', (result, runtime, checkpoints) => {
    assert.equal(result.complete, false)
    assert.equal(result.materialGain, false)
    assert.equal(result.samples.length, 1)
    assert.equal(result.samples[0].method, 'node-openssl')
    assert.equal(result.samples[0].batches.length, 1)
    assert.equal(result.samples[0].batches[0].status, 'complete')
    assert.ok(result.errors.some(error => error.message.includes('Synthetic checkpoint failure')))
    assert.equal(checkpoints.at(-1).stage, 'terminal')
    const firstBatchCheckpoint = checkpoints.find(checkpoint => checkpoint.stage === 'after-batch-1-node-openssl-0')
    assert.equal(firstBatchCheckpoint.snapshot.sampleStates[0].batches.length, 1)
    assert.equal(firstBatchCheckpoint.snapshot.sampleStates[0].batches[0].status, 'complete')
    assert.ok(checkpoints.at(-1).snapshot.errors.some(error => error.message.includes('Synthetic checkpoint failure')))
    assert.equal(runtime.nativeCalls, 0)
  }, 'after-batch-1-node-openssl-0')
  run('terminal-checkpoint-failure', (result, runtime, checkpoints) => {
    for (const key of ['complete', 'checksPassed', 'materialGain', 'oneGiBWorkingSetMeasured']) assert.equal(result[key], false)
    assert.equal(result.samples.length, 9)
    assert.ok(result.samples.every(sample => sample.complete && sample.batches.length === 8))
    assert.equal(checkpoints.at(-1).stage, 'terminal')
    assert.ok(result.errors.some(error => error.stage === 'terminal-checkpoint' && error.message.includes('Synthetic checkpoint failure')))
  }, 'terminal')

  assert.ok(fixture.controlBytes <= 1024 * 1024)
  return {
    label: fixture.controlLabel,
    sourceSha256,
    controlPayloadBytes: fixture.controlBytes,
    scenarios: summaries,
  }
}

runControlChecks().then(summary => console.log(JSON.stringify(summary))).catch(error => {
  console.error(error?.stack ?? String(error))
  process.exitCode = 1
})
