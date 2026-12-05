import assert from 'node:assert/strict'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { once } from 'node:events'

function tockHardenedRuntimeSum(a,b) { return a + b }
function measure() {
  %PrepareFunctionForOptimization(tockHardenedRuntimeSum);
  for (let index = 0; index < 100; index++) {
    assert.equal(tockHardenedRuntimeSum(index, 5), index + 5)
  }
  %OptimizeFunctionOnNextCall(tockHardenedRuntimeSum);
  assert.equal(tockHardenedRuntimeSum(37, 32), 69)
  return { value: 69, optimizerStatus: %GetOptimizationStatus(tockHardenedRuntimeSum) }
}
if (isMainThread) {
  const main = measure()
  const worker = new Worker(new URL(import.meta.url))
  const exitEvent = once(worker, 'exit')
  const [thread] = await once(worker, 'message')
  const [exit] = await exitEvent
  assert.equal(exit, 0)
  console.log(JSON.stringify({ main, thread, exit, arch: process.arch, node: process.version }))
} else parentPort.postMessage(measure())
