import assert from 'node:assert/strict'
import { test } from 'node:test'
import { installSavedDataOnlyFsGuard, readSmallPinnedJson } from './launcher-package-tool-payload-session-fs-guard-01.mjs'
import { makeToolPayloadPlanFixture } from './launcher-package-tool-payload-plan-fixture-01.mjs'
import { createSyntheticToolPayloadSessionFixture } from './launcher-package-tool-payload-session-synthetic-01.mjs'

const CONTRACT = {
  name: 'launcher-package-tool-payload-session-contract-01.json',
  path: '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-session-contract-01.json',
  bytes: 12495,
  sha256: '1f57e0c2e3fe0daf370bfff8b3d1ebd923e7a11f5427d07a49388f79b0272f6d',
  identity: {
    dev: '16777234', ino: '521930645', uid: '501', mode: '33152', size: '12495',
    mtimeNs: '1793720244690204923', ctimeNs: '1793720244690204923',
  },
}

let sourceFixturePromise
async function setup(t) {
  const fsGuard = installSavedDataOnlyFsGuard()
  t.after(() => fsGuard.restore())
  const contract = readSmallPinnedJson(CONTRACT)
  sourceFixturePromise ??= makeToolPayloadPlanFixture()
  const saved = await sourceFixturePromise
  const { prepareToolPayloadPlan } = await import('./launcher-package-tool-payload-plan-01.mjs')
  const plan = prepareToolPayloadPlan(structuredClone(saved.input))
  const synthetic = createSyntheticToolPayloadSessionFixture(plan)
  const config = structuredClone({ ...contract.components, parserPins: contract.parserPins, limits: contract.maximumLimits })
  const callbacks = { ...synthetic.callbacks }
  const { runPinnedToolPayloadCapture } = await import('./launcher-package-tool-payload-session-01.mjs')
  return { contract, config, plan, synthetic, callbacks, fsGuard, runPinnedToolPayloadCapture }
}

async function expectReject(promise, pattern) {
  await assert.rejects(promise, pattern)
  await new Promise(resolve => setImmediate(resolve))
}

async function rejection(promise) {
  try { return { threw: false, value: await promise } }
  catch (value) { return { threw: true, value } }
}

function outcome(fn) {
  try { return { threw: false, value: fn() } }
  catch (value) { return { threw: true, value } }
}

function assertNoFsEscape(context) {
  assert.equal(context.fsGuard.counts.blockedReads, 0)
  assert.equal(context.fsGuard.counts.blockedWrites, 0)
}

function countCallbacks(callbacks) {
  const counts = { identity: 0, createCaptureSession: 0, ports: 0, clock: 0 }
  for (const key of Object.keys(counts)) {
    const original = callbacks[key]
    callbacks[key] = (...args) => {
      counts[key]++
      return Reflect.apply(original, callbacks, args)
    }
  }
  return counts
}

test('refuses an unreviewed capture code SHA before calling fixture callbacks', async t => {
  const context = await setup(t)
  const callbacks = countCallbacks(context.callbacks)
  context.config.capture.sha256 = '0'.repeat(64)
  await expectReject(context.runPinnedToolPayloadCapture(context.config, context.callbacks), /Unreviewed component pin/)
  assert.deepEqual(callbacks, { identity: 0, createCaptureSession: 0, ports: 0, clock: 0 })
  assert.equal(context.synthetic.observations.originalIdentityCalls, 0)
  assert.equal(context.synthetic.observations.syntheticPortCalls, 0)
  assertNoFsEscape(context)
})

test('refuses a changed original source inode pin before any fixture callback', async t => {
  const context = await setup(t)
  const callbacks = countCallbacks(context.callbacks)
  context.config.inputs.identity.ino = (BigInt(context.config.inputs.identity.ino) + 1n).toString()
  await expectReject(context.runPinnedToolPayloadCapture(context.config, context.callbacks), /Source pin identity changed/)
  assert.deepEqual(callbacks, { identity: 0, createCaptureSession: 0, ports: 0, clock: 0 })
  assert.equal(context.synthetic.observations.originalIdentityCalls, 0)
  assert.equal(context.synthetic.observations.syntheticPortCalls, 0)
  assertNoFsEscape(context)
})

test('rejects zero arguments before callback invocation', async t => {
  const context = await setup(t)
  await expectReject(context.runPinnedToolPayloadCapture(), /Expected one production argument or two private fixture arguments/)
  assert.equal(context.synthetic.observations.originalIdentityCalls, 0)
  assertNoFsEscape(context)
})

test('rejects three arguments before callback invocation', async t => {
  const context = await setup(t)
  await expectReject(context.runPinnedToolPayloadCapture(context.config, context.callbacks, {}), /Expected one production argument or two private fixture arguments/)
  assert.equal(context.synthetic.observations.originalIdentityCalls, 0)
  assertNoFsEscape(context)
})

test('detects drift in the first original identity before payload ports run', async t => {
  const context = await setup(t)
  const originalIdentity = context.callbacks.identity
  let calls = 0
  context.callbacks.identity = path => {
    calls++
    const identity = originalIdentity(path)
    if (calls === 1) return { ...identity, ino: (BigInt(identity.ino) + 1n).toString() }
    return identity
  }
  await expectReject(context.runPinnedToolPayloadCapture(context.config, context.callbacks), /Original source identity changed/)
  assert.equal(calls, 1)
  assert.equal(context.synthetic.observations.syntheticPortCalls, 0)
  assertNoFsEscape(context)
})

test('enforces the original identity guard limit before another identity callback', async t => {
  const context = await setup(t)
  context.config.limits.maxOriginalGuardCalls = 1
  await expectReject(context.runPinnedToolPayloadCapture(context.config, context.callbacks), /Original identity guard calls exceed their cap/)
  assert.equal(context.synthetic.observations.originalIdentityCalls, 1)
  assert.equal(context.synthetic.observations.syntheticPortCalls, 0)
  assertNoFsEscape(context)
})

test('refuses a hash budget one byte short of the first root two-pass requirement', async t => {
  const context = await setup(t)
  context.config.limits.maxHashBytes = 2 * context.plan.plans[0].request.namespace.logicalFileBytes - 1
  await expectReject(context.runPinnedToolPayloadCapture(context.config, context.callbacks), /hash budget cannot cover two passes/)
  assert.equal(context.synthetic.observations.hashFileCalls, 0)
  assert.equal(context.synthetic.observations.hashBytes, 0)
  assertNoFsEscape(context)
})

test('enforces the aggregate port limit before invoking an extra synthetic port', async t => {
  const context = await setup(t)
  context.config.limits.maxTotalPortCalls = 1
  const create = context.callbacks.createCaptureSession
  context.callbacks.createCaptureSession = options => create({ ...options, maxPortCalls: 4_000_000 })
  await expectReject(context.runPinnedToolPayloadCapture(context.config, context.callbacks), /Aggregate payload port calls exceed their cap/)
  assert.equal(context.synthetic.observations.capturePortCalls, 1)
  assert.equal(context.synthetic.observations.syntheticPortCalls, 1)
  assertNoFsEscape(context)
})

test('enforces the flat captured-record byte cap', async t => {
  const context = await setup(t)
  context.config.limits.maxRecordsJsonBytes = 1
  await expectReject(context.runPinnedToolPayloadCapture(context.config, context.callbacks), /Flat payload records exceed their encoded bound/)
  assert.ok(context.synthetic.observations.capturePortCalls > 0)
  assertNoFsEscape(context)
})

test('taints the returned snapshot at the captured-identity postcheck limit and keeps failure sticky', async t => {
  const context = await setup(t)
  context.config.limits.maxCapturedIdentityPostcheckCalls = 1
  const result = await context.runPinnedToolPayloadCapture(context.config, context.callbacks)
  const first = outcome(() => result.guardCapturedIdentities())
  assert.equal(first.threw, true)
  assert.match(String(first.value), /Captured identity postchecks exceed their cap/)
  assert.equal(result.snapshot().failed, true)
  assert.equal(result.snapshot().capturedIdentityPostcheckCalls, 1)
  const before = { ...context.synthetic.observations }
  const second = outcome(() => result.guardOriginals())
  assert.equal(second.threw, true)
  assert.strictEqual(second.value, first.value)
  result.snapshot()
  assert.deepEqual(context.synthetic.observations, before)
  assertNoFsEscape(context)
})

test('detects drift at the last retained record during captured identity postchecks', async t => {
  const context = await setup(t)
  const basePorts = context.callbacks.ports
  const lastExpected = context.synthetic.expectedRecords.at(-1)
  const seen = new Map()
  context.callbacks.ports = base => {
    const ports = basePorts(base)
    return Object.freeze({
      ...ports,
      stat(path) {
        const key = `${base}\0${path}`
        const count = (seen.get(key) ?? 0) + 1
        seen.set(key, count)
        const identity = ports.stat(path)
        if (base === context.plan.plans.at(-1).sourceBase && path === lastExpected.row.path && count === 3) {
          return { ...identity, ino: (BigInt(identity.ino) + 1n).toString() }
        }
        return identity
      },
    })
  }
  const result = await context.runPinnedToolPayloadCapture(context.config, context.callbacks)
  const beforeCapturePorts = context.synthetic.observations.capturePortCalls
  const failure = outcome(() => result.guardCapturedIdentities())
  assert.equal(failure.threw, true)
  assert.match(String(failure.value), /Captured payload identity changed after hashing/)
  assert.equal(result.snapshot().failed, true)
  assert.equal(result.snapshot().capturedIdentityPostcheckCalls, context.synthetic.expectedRecords.length)
  assert.equal(context.synthetic.observations.capturePortCalls, beforeCapturePorts)
  assert.equal(context.synthetic.observations.postCapturePortCalls, context.synthetic.expectedRecords.length)
  assertNoFsEscape(context)
})

test('rejects a non-finite clock before original identity callbacks', async t => {
  const context = await setup(t)
  let calls = 0
  context.callbacks.clock = () => { calls++; return NaN }
  await expectReject(context.runPinnedToolPayloadCapture(context.config, context.callbacks), /Invalid tool payload clock/)
  assert.equal(calls, 1)
  assert.equal(context.synthetic.observations.originalIdentityCalls, 0)
  assertNoFsEscape(context)
})

test('rejects a decreasing clock before original identity callbacks', async t => {
  const context = await setup(t)
  let calls = 0
  context.callbacks.clock = () => calls++ === 0 ? 10 : 9
  await expectReject(context.runPinnedToolPayloadCapture(context.config, context.callbacks), /Tool payload clock moved backwards/)
  assert.equal(calls, 2)
  assert.equal(context.synthetic.observations.originalIdentityCalls, 0)
  assertNoFsEscape(context)
})

test('rejects an expired deadline before original identity callbacks', async t => {
  const context = await setup(t)
  context.config.limits.deadlineMs = 1
  let calls = 0
  context.callbacks.clock = () => calls++ === 0 ? 0 : 2
  await expectReject(context.runPinnedToolPayloadCapture(context.config, context.callbacks), /Tool payload deadline exceeded/)
  assert.equal(calls, 2)
  assert.equal(context.synthetic.observations.originalIdentityCalls, 0)
  assertNoFsEscape(context)
})

test('rejects a declared async provider without invoking it', async t => {
  const context = await setup(t)
  let calls = 0
  context.callbacks.identity = async () => { calls++; return {} }
  await expectReject(context.runPinnedToolPayloadCapture(context.config, context.callbacks), /Tool namespace callbacks must be synchronous/)
  assert.equal(calls, 0)
  assert.equal(context.synthetic.observations.originalIdentityCalls, 0)
  assertNoFsEscape(context)
})

test('drains and rejects a promise returned by the clock callback', async t => {
  const context = await setup(t)
  let calls = 0
  context.callbacks.clock = () => { calls++; return Promise.reject(new Error('clock promise rejection')) }
  await expectReject(context.runPinnedToolPayloadCapture(context.config, context.callbacks), /Tool namespace callbacks must be synchronous/)
  assert.equal(calls, 1)
  assert.equal(context.synthetic.observations.originalIdentityCalls, 0)
  assertNoFsEscape(context)
})

test('drains and rejects a promise returned by the identity callback', async t => {
  const context = await setup(t)
  let calls = 0
  context.callbacks.identity = () => { calls++; return Promise.reject(new Error('identity promise rejection')) }
  await expectReject(context.runPinnedToolPayloadCapture(context.config, context.callbacks), /Tool namespace callbacks must be synchronous/)
  assert.equal(calls, 1)
  assertNoFsEscape(context)
})

test('drains and rejects a promise returned by the session factory callback', async t => {
  const context = await setup(t)
  let calls = 0
  context.callbacks.createCaptureSession = () => { calls++; return Promise.reject(new Error('factory promise rejection')) }
  await expectReject(context.runPinnedToolPayloadCapture(context.config, context.callbacks), /Tool namespace callbacks must be synchronous/)
  assert.equal(calls, 1)
  assert.equal(context.synthetic.observations.syntheticPortCalls, 0)
  assertNoFsEscape(context)
})

test('drains and rejects a promise returned by the ports callback', async t => {
  const context = await setup(t)
  let calls = 0
  context.callbacks.ports = () => { calls++; return Promise.reject(new Error('ports promise rejection')) }
  await expectReject(context.runPinnedToolPayloadCapture(context.config, context.callbacks), /Tool namespace callbacks must be synchronous/)
  assert.equal(calls, 1)
  assert.equal(context.synthetic.observations.syntheticPortCalls, 0)
  assertNoFsEscape(context)
})

test('keeps falsy thrown clock failures sticky', async t => {
  const context = await setup(t)
  for (const thrown of [0, false, undefined]) {
    const synthetic = createSyntheticToolPayloadSessionFixture(context.plan)
    const callbacks = { ...synthetic.callbacks }
    const config = structuredClone(context.config)
    let armed = false, calls = 0
    callbacks.clock = () => { calls++; if (armed) throw thrown; return 0 }
    const result = await context.runPinnedToolPayloadCapture(config, callbacks)
    const before = { ...synthetic.observations }
    const baselineClockCalls = calls
    armed = true
    const first = outcome(() => result.guardOriginals())
    assert.deepEqual(first, { threw: true, value: thrown })
    assert.equal(result.snapshot().failed, true)
    assert.equal(calls, baselineClockCalls + 1)
    const afterFirst = calls
    const afterFailure = { ...synthetic.observations }
    assert.deepEqual(afterFailure, before)
    const second = outcome(() => result.guardCapturedIdentities())
    assert.deepEqual(second, { threw: true, value: thrown })
    assert.equal(calls, afterFirst)
    result.snapshot()
    assert.deepEqual(synthetic.observations, afterFailure)
    assertNoFsEscape(context)
  }
})

test('preserves the first reentrancy failure when an identity callback catches it and returns normally', async t => {
  const context = await setup(t)
  let result, armed = false, entered = false, nestedError
  const identity = context.callbacks.identity
  context.callbacks.identity = path => {
    if (armed && !entered) {
      entered = true
      const nested = outcome(() => result.guardOriginals())
      assert.equal(nested.threw, true)
      nestedError = nested.value
    }
    return identity(path)
  }
  result = await context.runPinnedToolPayloadCapture(context.config, context.callbacks)
  armed = true
  const outer = outcome(() => result.guardOriginals())
  assert.equal(outer.threw, true)
  assert.strictEqual(outer.value, nestedError)
  assert.match(String(nestedError), /already active/)
  assert.equal(result.snapshot().failed, true)
  const before = { ...context.synthetic.observations }
  assert.strictEqual(outcome(() => result.guardCapturedIdentities()).value, nestedError)
  result.snapshot()
  assert.deepEqual(context.synthetic.observations, before)
  assertNoFsEscape(context)
})

test('keeps the first reentrancy failure when identity later throws a different error', async t => {
  const context = await setup(t)
  let result, armed = false, entered = false, nestedError
  const identity = context.callbacks.identity
  context.callbacks.identity = path => {
    if (armed && !entered) {
      entered = true
      const nested = outcome(() => result.guardOriginals())
      assert.equal(nested.threw, true)
      nestedError = nested.value
      throw new Error('later identity failure')
    }
    return identity(path)
  }
  result = await context.runPinnedToolPayloadCapture(context.config, context.callbacks)
  armed = true
  const outer = outcome(() => result.guardOriginals())
  assert.equal(outer.threw, true)
  assert.strictEqual(outer.value, nestedError)
  assert.notEqual(String(nestedError), 'later identity failure')
  assert.equal(result.snapshot().failed, true)
  assertNoFsEscape(context)
})

test('drains a rejected clock promise after a caught nested reentrancy failure', async t => {
  const context = await setup(t)
  let result, armed = false, entered = false, nestedError
  const clock = context.callbacks.clock
  context.callbacks.clock = () => {
    if (armed && !entered) {
      entered = true
      const nested = outcome(() => result.guardOriginals())
      assert.equal(nested.threw, true)
      nestedError = nested.value
      return Promise.reject(new Error('later clock rejection'))
    }
    return clock()
  }
  result = await context.runPinnedToolPayloadCapture(context.config, context.callbacks)
  armed = true
  const outer = outcome(() => result.guardOriginals())
  assert.equal(outer.threw, true)
  assert.strictEqual(outer.value, nestedError)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(result.snapshot().failed, true)
  assertNoFsEscape(context)
})

test('drains a rejected port promise after a caught nested reentrancy failure', async t => {
  const context = await setup(t)
  let result, armed = false, entered = false, nestedError
  const ports = context.callbacks.ports
  context.callbacks.ports = base => {
    const source = ports(base)
    return Object.freeze({
      ...source,
      stat(path) {
        if (armed && !entered) {
          entered = true
          const nested = outcome(() => result.guardOriginals())
          assert.equal(nested.threw, true)
          nestedError = nested.value
          return Promise.reject(new Error('later port rejection'))
        }
        return source.stat(path)
      },
    })
  }
  result = await context.runPinnedToolPayloadCapture(context.config, context.callbacks)
  armed = true
  const outer = outcome(() => result.guardCapturedIdentities())
  assert.equal(outer.threw, true)
  assert.strictEqual(outer.value, nestedError)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(result.snapshot().failed, true)
  assertNoFsEscape(context)
})
