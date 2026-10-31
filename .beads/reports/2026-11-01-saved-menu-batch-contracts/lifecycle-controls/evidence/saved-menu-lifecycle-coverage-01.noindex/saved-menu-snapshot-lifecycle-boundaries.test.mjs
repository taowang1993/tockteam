import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const lifecycleURL = new URL('./saved-menu-snapshot-lifecycle.mjs', import.meta.url)
const frozenURL = new URL('./frozen.json', import.meta.url)
const primaryTestURL = new URL('./saved-menu-snapshot-lifecycle.test.mjs', import.meta.url)
const lifecycleSHA = 'ec28f8d21ef253bddddb423d4970c1bcab9574854eba4ccc5e6a5142668b47bb'
const primaryTestSHA = '1bee20ab461f327a609966f0fd0381a32717c3c8d2b447ee2e3a3e33138289ca'

async function lifecycle() {
  const name = 'saved-menu-snapshot-lifecycle.mjs'
  const bytes = readFileSync(lifecycleURL)
  const primaryBytes = readFileSync(primaryTestURL)
  const frozen = JSON.parse(readFileSync(frozenURL))
  const digest = data => createHash('sha256').update(data).digest('hex')
  assert.equal(digest(bytes), lifecycleSHA)
  assert.equal(digest(bytes), frozen.files.find(row => row.name === name)?.sha256)
  assert.equal(digest(primaryBytes), primaryTestSHA)
  assert.equal(digest(primaryBytes), frozen.files.find(row => row.name === 'saved-menu-snapshot-lifecycle.test.mjs')?.sha256)
  assert.ok(bytes.length < 65536)
  return import(lifecycleURL.href)
}

function deferred() {
  let resolve, reject
  const promise = new Promise((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

function basicPorts(overrides = {}) {
  return {
    admit: async () => true,
    work: async () => 'completed work',
    stopActors: async () => true,
    removeFixture: async () => true,
    checkpoint: async () => true,
    ...overrides,
  }
}

async function captureFailure(promise) {
  let failure
  try { await promise } catch (error) { failure = error }
  assert.ok(failure, 'expected lifecycle rejection')
  return failure
}

test('success returns the work result only after actors, fixture, and terminal evidence finish', { timeout: 5000 }, async () => {
  const { runSnapshotLifecycle } = await lifecycle()
  const stopGate = deferred(), removeGate = deferred(), terminalGate = deferred()
  const stopStarted = deferred(), removeStarted = deferred(), terminalStarted = deferred()
  const value = { completed: true }
  const order = [], snapshots = []
  const running = runSnapshotLifecycle({
    async admit() { order.push('admit'); return true },
    async work() { order.push('work'); return value },
    async stopActors() { order.push('stop-start'); stopStarted.resolve(); await stopGate.promise; order.push('stop-finish'); return true },
    async removeFixture() { order.push('remove-start'); removeStarted.resolve(); await removeGate.promise; order.push('remove-finish'); return true },
    async checkpoint(stage, metadata) {
      order.push(`checkpoint:${stage}`)
      snapshots.push({ stage, metadata })
      if (stage === 'terminal-evidence') { terminalStarted.resolve(); await terminalGate.promise }
      return true
    },
  })
  let settled = false
  running.then(() => { settled = true }, () => { settled = true })
  await stopStarted.promise
  assert.equal(settled, false)
  stopGate.resolve()
  await removeStarted.promise
  assert.equal(settled, false)
  removeGate.resolve()
  await terminalStarted.promise
  assert.equal(settled, false)
  terminalGate.resolve()
  const result = await running
  assert.equal(result.value, value)
  assert.equal(result.outcome.success, true)
  assert.equal(result.outcome.terminalEvidenceWritten, true)
  assert.deepEqual(order, [
    'admit', 'checkpoint:begin-work', 'work', 'stop-start', 'stop-finish',
    'checkpoint:actors-stopped', 'remove-start', 'remove-finish',
    'checkpoint:fixture-removed', 'checkpoint:terminal-evidence',
  ])
  assert.deepEqual(snapshots.map(row => row.stage), ['begin-work', 'actors-stopped', 'fixture-removed', 'terminal-evidence'])
})

test('work and actor-stop errors retain both original reasons in order and preserve the fixture', async () => {
  const { runSnapshotLifecycle } = await lifecycle()
  const workError = new Error('work failed')
  const actorError = new Error('actor stop failed')
  const calls = [], snapshots = []
  const failure = await captureFailure(runSnapshotLifecycle(basicPorts({
    work: async () => { calls.push('work'); throw workError },
    stopActors: async () => { calls.push('stop'); throw actorError },
    removeFixture: async () => { calls.push('remove'); return true },
    checkpoint: async (stage, metadata) => { snapshots.push({ stage, metadata }); return true },
  })))
  assert.ok(failure instanceof AggregateError)
  assert.equal(failure.errors.length, 2)
  assert.equal(failure.errors[0], workError)
  assert.equal(failure.errors[1], actorError)
  assert.equal(failure.cause, workError)
  assert.ok(Object.isFrozen(failure.outcome))
  assert.ok(Object.isFrozen(failure.failures))
  assert.equal(Object.getOwnPropertyDescriptor(failure, 'failures').enumerable, false)
  for (const row of failure.failures) {
    assert.ok(Object.isFrozen(row))
    assert.equal(Object.getOwnPropertyDescriptor(row, 'error').enumerable, false)
  }
  assert.deepEqual(calls, ['work', 'stop'])
  assert.equal(failure.outcome.actorsStopped, false)
  assert.equal(failure.outcome.fixtureRemoved, false)
  assert.equal(snapshots.at(-1).stage, 'terminal-evidence')
  assert.equal(JSON.stringify(snapshots.map(row => row.metadata)).includes('work failed'), false)
})

test('work and fixture errors retain both original reasons after actor stop is confirmed', async () => {
  const { runSnapshotLifecycle } = await lifecycle()
  const workError = new Error('work reason')
  const fixtureError = new Error('fixture reason')
  const calls = []
  const failure = await captureFailure(runSnapshotLifecycle(basicPorts({
    work: async () => { calls.push('work'); throw workError },
    stopActors: async () => { calls.push('stop'); return true },
    removeFixture: async () => { calls.push('remove'); throw fixtureError },
  })))
  assert.ok(failure instanceof AggregateError)
  assert.equal(failure.errors.length, 2)
  assert.equal(failure.errors[0], workError)
  assert.equal(failure.errors[1], fixtureError)
  assert.equal(failure.outcome.actorsStopped, true)
  assert.equal(failure.outcome.fixtureRemoved, false)
  assert.deepEqual(calls, ['work', 'stop', 'remove'])
})

test('a begin checkpoint failure blocks work, latches the writer, and still cleans up', async () => {
  const { runSnapshotLifecycle } = await lifecycle()
  const checkpointError = new Error('begin checkpoint failed')
  const calls = []
  const failure = await captureFailure(runSnapshotLifecycle(basicPorts({
    work: async () => { calls.push('work'); return 'unexpected' },
    stopActors: async () => { calls.push('stop'); return true },
    removeFixture: async () => { calls.push('remove'); return true },
    checkpoint: async stage => { calls.push(`checkpoint:${stage}`); throw checkpointError },
  })))
  assert.equal(failure.cause, checkpointError)
  assert.deepEqual(failure.failures.map(row => row.stage), ['begin-work-checkpoint'])
  assert.deepEqual(calls, ['checkpoint:begin-work', 'stop', 'remove'])
  assert.equal(failure.outcome.workStarted, false)
  assert.equal(failure.outcome.actorsStopped, true)
  assert.equal(failure.outcome.fixtureRemoved, true)
  assert.equal(failure.outcome.checkpointFailed, true)
  assert.equal(failure.outcome.terminalEvidenceWritten, false)
})

test('checkpoint failures after actor stop or at terminal still prevent success without retry', async () => {
  const { runSnapshotLifecycle } = await lifecycle()
  for (const failingStage of ['actors-stopped', 'fixture-removed', 'terminal-evidence']) {
    const checkpointError = new Error(`failed:${failingStage}`)
    const calls = []
    const failure = await captureFailure(runSnapshotLifecycle(basicPorts({
      checkpoint: async stage => {
        calls.push(stage)
        if (stage === failingStage) throw checkpointError
        return true
      },
      stopActors: async () => { calls.push('stop'); return true },
      removeFixture: async () => { calls.push('remove'); return true },
    })))
    assert.equal(failure.cause, checkpointError)
    assert.equal(failure.outcome.success, false)
    assert.equal(failure.outcome.actorsStopped, true)
    assert.equal(failure.outcome.fixtureRemoved, true)
    assert.equal(failure.outcome.terminalEvidenceWritten, false)
    assert.equal(calls.filter(value => value === failingStage).length, 1)
    assert.equal(calls.filter(value => value === 'stop').length, 1)
    assert.equal(calls.filter(value => value === 'remove').length, 1)
  }
})

test('false and undefined acknowledgements cannot confirm admission, actor stop, fixture removal, or checkpoints', async () => {
  const { runSnapshotLifecycle } = await lifecycle()
  for (const result of [false, undefined]) {
    {
      const calls = []
      const failure = await captureFailure(runSnapshotLifecycle(basicPorts({
        admit: async () => { calls.push('admit'); return result },
        work: async () => { calls.push('work'); return 'unexpected' },
        stopActors: async () => { calls.push('stop'); return true },
        removeFixture: async () => { calls.push('remove'); return true },
      })))
      assert.equal(failure.outcome.admitted, false)
      assert.equal(failure.outcome.workStarted, false)
      assert.equal(failure.outcome.actorsStopped, true)
      assert.deepEqual(calls, ['admit', 'stop', 'remove'])
    }
    {
      const calls = []
      const failure = await captureFailure(runSnapshotLifecycle(basicPorts({
        stopActors: async () => { calls.push('stop'); return result },
        removeFixture: async () => { calls.push('remove'); return true },
      })))
      assert.equal(failure.outcome.actorsStopped, false)
      assert.equal(failure.outcome.fixtureRemoved, false)
      assert.deepEqual(calls, ['stop'])
    }
    {
      const failure = await captureFailure(runSnapshotLifecycle(basicPorts({ removeFixture: async () => result })))
      assert.equal(failure.outcome.actorsStopped, true)
      assert.equal(failure.outcome.fixtureRemoved, false)
      assert.equal(failure.outcome.success, false)
    }
    {
      const calls = []
      const failure = await captureFailure(runSnapshotLifecycle(basicPorts({
        work: async () => { calls.push('work'); return 'blocked by checkpoint' },
        checkpoint: async stage => { calls.push(`checkpoint:${stage}`); return result },
        stopActors: async () => { calls.push('stop'); return true },
        removeFixture: async () => { calls.push('remove'); return true },
      })))
      assert.equal(failure.outcome.workStarted, false)
      assert.equal(failure.outcome.actorsStopped, true)
      assert.equal(failure.outcome.fixtureRemoved, true)
      assert.equal(calls.filter(value => value === 'checkpoint:begin-work').length, 1)
      assert.equal(calls.includes('work'), false)
    }
  }
})

test('distinct errors with the same name and message are both retained', async () => {
  const { runSnapshotLifecycle } = await lifecycle()
  const first = new Error('same reason')
  const second = new Error('same reason')
  const failure = await captureFailure(runSnapshotLifecycle(basicPorts({
    work: async () => { throw first },
    stopActors: async () => { throw second },
  })))
  assert.ok(failure instanceof AggregateError)
  assert.equal(failure.errors.length, 2)
  assert.equal(failure.errors[0], first)
  assert.equal(failure.errors[1], second)
  assert.notEqual(failure.errors[0], failure.errors[1])
})

test('strict own plain port validation rejects malformed inputs before any callback', async () => {
  const { runSnapshotLifecycle } = await lifecycle()
  const callbacks = []
  const make = () => ({
    admit() { callbacks.push('admit'); return true },
    work() { callbacks.push('work'); return true },
    stopActors() { callbacks.push('stopActors'); return true },
    removeFixture() { callbacks.push('removeFixture'); return true },
    checkpoint() { callbacks.push('checkpoint'); return true },
  })
  let getterCalls = 0, inputProxyCalls = 0, functionProxyCalls = 0
  const missing = make(); delete missing.checkpoint
  const extra = { ...make(), extra: () => callbacks.push('extra') }
  const symbolKey = { ...make(), [Symbol('extra')]: 1 }
  const accessor = make()
  Object.defineProperty(accessor, 'work', { configurable: true, enumerable: true, get() { getterCalls++; return () => true } })
  const inherited = Object.assign(Object.create({ checkpoint: () => true }), {
    admit: () => true, work: () => true, stopActors: () => true, removeFixture: () => true,
  })
  const inputProxy = new Proxy(make(), {
    getPrototypeOf() { inputProxyCalls++; return Object.prototype },
    ownKeys() { inputProxyCalls++; return Reflect.ownKeys(make()) },
    getOwnPropertyDescriptor() { inputProxyCalls++; return { configurable: true, enumerable: true, value: () => true } },
  })
  const nonFunction = { ...make(), work: 1 }
  const generator = { ...make(), work: function* workGenerator() { callbacks.push('generator'); yield true } }
  const asyncGenerator = { ...make(), work: async function* () { callbacks.push('async-generator'); yield true } }
  const proxiedFunction = new Proxy(() => true, { apply() { functionProxyCalls++; return true } })
  const functionProxyInput = { ...make(), work: proxiedFunction }
  const cases = [null, undefined, [], missing, extra, symbolKey, accessor, inherited, inputProxy, nonFunction, generator, asyncGenerator, functionProxyInput]
  for (const input of cases) await assert.rejects(runSnapshotLifecycle(input), TypeError)
  assert.deepEqual(callbacks, [])
  assert.equal(getterCalls, 0)
  assert.equal(inputProxyCalls, 0)
  assert.equal(functionProxyCalls, 0)

  const asyncCalls = []
  const success = await runSnapshotLifecycle({
    async admit() { asyncCalls.push('admit'); return true },
    async work() { asyncCalls.push('work'); return 'awaited' },
    async stopActors() { asyncCalls.push('stop'); return true },
    async removeFixture() { asyncCalls.push('remove'); return true },
    async checkpoint() { asyncCalls.push('checkpoint'); return true },
  })
  assert.equal(success.value, 'awaited')
  assert.deepEqual(asyncCalls, ['admit', 'checkpoint', 'work', 'stop', 'checkpoint', 'remove', 'checkpoint', 'checkpoint'])
})

test('captured ports keep their original receiver and checkpoint metadata stays scalar and partial', async () => {
  const { runSnapshotLifecycle } = await lifecycle()
  const binary = Buffer.from([7, 8, 9])
  const calls = [], snapshots = []
  let ports
  const replaced = () => { calls.push('replacement') }
  ports = {
    admit() {
      assert.equal(this, ports)
      calls.push('admit')
      for (const name of ['admit', 'work', 'stopActors', 'removeFixture', 'checkpoint']) this[name] = replaced
      return true
    },
    work() { assert.equal(this, ports); calls.push('work'); return binary },
    stopActors() { assert.equal(this, ports); calls.push('stop'); return true },
    removeFixture() { assert.equal(this, ports); calls.push('remove'); return true },
    checkpoint(stage, metadata) { assert.equal(this, ports); calls.push(`checkpoint:${stage}`); snapshots.push(metadata); return true },
  }
  const result = await runSnapshotLifecycle(ports)
  assert.equal(result.value, binary)
  assert.equal(Buffer.isBuffer(result.value), true)
  assert.equal(result.outcome.success, true)
  assert.deepEqual(calls, ['admit', 'checkpoint:begin-work', 'work', 'stop', 'checkpoint:actors-stopped', 'remove', 'checkpoint:fixture-removed', 'checkpoint:terminal-evidence'])
  assert.equal(snapshots.length, 4)
  const keys = ['admitted', 'workStarted', 'workCompleted', 'actorsStopped', 'fixtureRemoved', 'checkpointFailed', 'terminalEvidenceWritten', 'failureCount', 'successClaim']
  for (const snapshot of snapshots) {
    assert.ok(Object.isFrozen(snapshot))
    assert.deepEqual(Object.keys(snapshot).sort(), [...keys].sort())
    assert.equal(snapshot.successClaim, false)
    for (const value of Object.values(snapshot)) assert.ok(value === null || ['boolean', 'number', 'string'].includes(typeof value))
  }
  const serialized = JSON.stringify(snapshots)
  assert.equal(serialized.includes('7,8,9'), false)
  assert.equal(serialized.includes('replacement'), false)
})
