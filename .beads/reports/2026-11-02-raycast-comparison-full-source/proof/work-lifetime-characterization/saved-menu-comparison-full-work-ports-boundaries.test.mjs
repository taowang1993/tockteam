import { createFullSavedMenuWorkPorts } from './saved-menu-comparison-full-harness.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'

function makeCallCounts() {
  return { sample: 0, now: 0, ensureCurrent: 0, digest: 0, measure: 0 }
}

function makeValidOptions(prototype = Object.prototype, calls = makeCallCounts()) {
  const comparisonControls = {
    sample() { calls.sample += 1 },
    now() { calls.now += 1; return 17 },
    ensureCurrent() { calls.ensureCurrent += 1 },
  }
  const options = Object.create(prototype)
  options.comparisonControls = comparisonControls
  options.digestJobs = function digestJobs() { calls.digest += 1; return {} }
  options.measure = function measure() { calls.measure += 1; return {} }
  return { options, comparisonControls, calls }
}

function assertNoBusinessCalls(calls) {
  assert.deepStrictEqual(calls, {
    sample: 0,
    now: 0,
    ensureCurrent: 0,
    digest: 0,
    measure: 0,
  })
}

function assertThrowsSame(callback, expected) {
  let didThrow = false
  let caught
  try {
    callback()
  } catch (error) {
    didThrow = true
    caught = error
  }
  assert.strictEqual(didThrow, true)
  assert.strictEqual(caught, expected)
}

test('captures valid plain and null-prototype options without invoking business callbacks', () => {
  for (const prototype of [Object.prototype, null]) {
    const { options, calls } = makeValidOptions(prototype)
    if (prototype === null) {
      options.measure = async function measure() { calls.measure += 1 }
    }
    createFullSavedMenuWorkPorts(options, () => true)
    assertNoBusinessCalls(calls)
  }
})

test('retains captured callback values, receivers, and argument identities after mutation', () => {
  const controlRecord = {}
  let sampleReceiver, sampledEvent, nowReceiver, ensureReceiver, ensureArguments
  controlRecord.sample = function sample(event) {
    sampleReceiver = this
    sampledEvent = event
  }
  controlRecord.now = function now() {
    nowReceiver = this
    return 23
  }
  controlRecord.ensureCurrent = function ensureCurrent(...args) {
    ensureReceiver = this
    ensureArguments = args
  }

  let digestReceiver, digestArguments, measureReceiver, measureArguments
  const digestValue = {}
  const measureValue = {}
  const options = {
    comparisonControls: controlRecord,
    digestJobs: function digestJobs(...args) {
      digestReceiver = this
      digestArguments = args
      return digestValue
    },
    measure: function measure(...args) {
      measureReceiver = this
      measureArguments = args
      return measureValue
    },
  }
  const ports = createFullSavedMenuWorkPorts(options, () => true)

  const sampleEvent = {}
  const digestArgA = {}
  const digestArgB = {}
  const measureArg = {}
  const replacement = function replacement() { throw new Error('replacement callback ran') }
  controlRecord.sample = replacement
  controlRecord.now = replacement
  controlRecord.ensureCurrent = replacement
  options.comparisonControls = {
    sample: replacement,
    now: replacement,
    ensureCurrent: replacement,
  }
  options.digestJobs = replacement
  options.measure = replacement

  assert.strictEqual(ports.sample(sampleEvent), undefined)
  assert.strictEqual(ports.now(), 23)
  assert.strictEqual(ports.ensureCurrent(), undefined)
  assert.strictEqual(ports.digestJobs(digestArgA, digestArgB), digestValue)
  assert.strictEqual(ports.measure(measureArg), measureValue)

  assert.strictEqual(sampleReceiver, controlRecord)
  assert.strictEqual(sampledEvent, sampleEvent)
  assert.strictEqual(nowReceiver, controlRecord)
  assert.strictEqual(ensureReceiver, controlRecord)
  assert.deepStrictEqual(ensureArguments, [])
  assert.strictEqual(digestReceiver, options)
  assert.strictEqual(digestArguments[0], digestArgA)
  assert.strictEqual(digestArguments[1], digestArgB)
  assert.strictEqual(measureReceiver, options)
  assert.strictEqual(measureArguments[0], measureArg)
})

test('preserves digest return identity and the exact thrown reason', () => {
  const returnValue = {}
  const thrownReason = false
  const { options } = makeValidOptions()
  options.digestJobs = function digestJobs(mode) {
    if (mode === 'throw') throw thrownReason
    return returnValue
  }
  const ports = createFullSavedMenuWorkPorts(options, () => true)

  assert.strictEqual(ports.digestJobs('return'), returnValue)
  assertThrowsSame(() => ports.digestJobs('throw'), thrownReason)
})

test('returns the supplied measurement Promise and preserves synchronous error identity', async () => {
  const operation = {}
  const argument = {}
  const expectedResult = {}
  const suppliedPromise = Promise.resolve(expectedResult)
  let receiver, receivedOperation, receivedArgument
  const { options } = makeValidOptions()
  options.measure = function measure(actualOperation, actualArgument) {
    receiver = this
    receivedOperation = actualOperation
    receivedArgument = actualArgument
    return suppliedPromise
  }
  const ports = createFullSavedMenuWorkPorts(options, () => true)
  const returnedPromise = ports.measure(operation, argument)

  assert.strictEqual(returnedPromise, suppliedPromise)
  assert.strictEqual(receiver, options)
  assert.strictEqual(receivedOperation, operation)
  assert.strictEqual(receivedArgument, argument)
  assert.strictEqual(await returnedPromise, expectedResult)

  const synchronousReason = new Error('measurement failed synchronously')
  const failing = makeValidOptions().options
  failing.measure = function measure() { throw synchronousReason }
  const failingPorts = createFullSavedMenuWorkPorts(failing, () => true)
  assertThrowsSame(() => failingPorts.measure(operation), synchronousReason)
})

test('all work ports run while owned and reject after ownership ends', () => {
  let owned = true
  const calls = makeCallCounts()
  const digestValue = {}
  const measureValue = {}
  const { options } = makeValidOptions(Object.prototype, calls)
  options.digestJobs = function digestJobs() { calls.digest += 1; return digestValue }
  options.measure = function measure() { calls.measure += 1; return measureValue }
  const ports = createFullSavedMenuWorkPorts(options, () => owned)
  const event = {}
  const digestArg = {}
  const measureArg = {}

  assert.strictEqual(ports.sample(event), undefined)
  const currentTime = ports.now()
  assert.ok(Number.isFinite(currentTime))
  assert.ok(currentTime >= 0)
  assert.strictEqual(ports.ensureCurrent(), undefined)
  assert.strictEqual(ports.digestJobs(digestArg), digestValue)
  assert.strictEqual(ports.measure(measureArg), measureValue)
  const callsBeforeRevocation = { ...calls }

  owned = false
  const blockedCalls = [
    () => ports.sample(event),
    () => ports.now(),
    () => ports.ensureCurrent(),
    () => ports.digestJobs(digestArg),
    () => ports.measure(measureArg),
  ]
  for (const call of blockedCalls) {
    assert.throws(call, /active owned work/)
  }
  assert.deepStrictEqual(calls, callsBeforeRevocation)
})

test('requires boolean owner results without invoking business callbacks or thenable getters', () => {
  const invalidResults = [undefined, null, 0, 1, '', {}, Promise.resolve(true)]
  for (const result of invalidResults) {
    const { options, calls } = makeValidOptions()
    const ports = createFullSavedMenuWorkPorts(options, () => result)
    const argument = {}
    const callsToCheck = [
      () => ports.sample(argument),
      () => ports.digestJobs(argument),
      () => ports.measure(argument),
    ]
    for (const call of callsToCheck) assert.throws(call, TypeError)
    assertNoBusinessCalls(calls)
  }

  let thenReads = 0
  const thenable = Object.defineProperty({}, 'then', {
    get() {
      thenReads += 1
      throw new Error('then getter ran')
    },
  })
  const { options, calls } = makeValidOptions()
  const ports = createFullSavedMenuWorkPorts(options, () => thenable)
  const argument = {}
  const callsToCheck = [
    () => ports.sample(argument),
    () => ports.digestJobs(argument),
    () => ports.measure(argument),
  ]
  for (const call of callsToCheck) assert.throws(call, TypeError)
  assert.strictEqual(thenReads, 0)
  assertNoBusinessCalls(calls)
})

test('observes and rejects a rejected Promise from a synchronous owner reader', async () => {
  for (const portName of ['sample', 'digestJobs', 'measure']) {
    const rejectedOwnerResult = Promise.reject(new Error('owner result rejected: ' + portName))
    const { options, calls } = makeValidOptions()
    const ports = createFullSavedMenuWorkPorts(options, function ownerReader() {
      return rejectedOwnerResult
    })

    assert.throws(() => ports[portName]({}), TypeError)
    assertNoBusinessCalls(calls)
    await Promise.resolve()
    await Promise.resolve()
  }
})

test('rejects malformed measurement, owner, and control ports without running getters or traps', () => {
  const syncGenerator = function* syncGenerator() {}
  const asyncGenerator = async function* asyncGenerator() {}
  const invalidMeasures = [
    syncGenerator,
    syncGenerator.bind(undefined),
    asyncGenerator,
    asyncGenerator.bind(undefined),
  ]
  for (const measure of invalidMeasures) {
    const { options } = makeValidOptions()
    options.measure = measure
    assert.throws(() => createFullSavedMenuWorkPorts(options, () => true), TypeError)
  }

  let measureTraps = 0
  const measureProxy = new Proxy(function measure() {}, {
    getPrototypeOf() { measureTraps += 1; throw new Error('measure prototype trap ran') },
    apply() { measureTraps += 1; throw new Error('measure apply trap ran') },
  })
  const proxyMeasureOptions = makeValidOptions().options
  proxyMeasureOptions.measure = measureProxy
  assert.throws(() => createFullSavedMenuWorkPorts(proxyMeasureOptions, () => true), TypeError)
  assert.strictEqual(measureTraps, 0)

  let sampleGets = 0
  const accessorControls = {
    now() { return 1 },
    ensureCurrent() {},
  }
  Object.defineProperty(accessorControls, 'sample', {
    enumerable: true,
    configurable: true,
    get() {
      sampleGets += 1
      throw new Error('sample getter ran')
    },
  })
  const accessorOptions = makeValidOptions().options
  accessorOptions.comparisonControls = accessorControls
  assert.throws(() => createFullSavedMenuWorkPorts(accessorOptions, () => true), TypeError)
  assert.strictEqual(sampleGets, 0)

  let controlTraps = 0
  const controlProxy = new Proxy(makeValidOptions().comparisonControls, {
    get() { controlTraps += 1; throw new Error('control get trap ran') },
    getPrototypeOf() { controlTraps += 1; throw new Error('control prototype trap ran') },
    ownKeys() { controlTraps += 1; throw new Error('control ownKeys trap ran') },
    getOwnPropertyDescriptor() { controlTraps += 1; throw new Error('control descriptor trap ran') },
  })
  const proxyControlOptions = makeValidOptions().options
  proxyControlOptions.comparisonControls = controlProxy
  assert.throws(() => createFullSavedMenuWorkPorts(proxyControlOptions, () => true), TypeError)
  assert.strictEqual(controlTraps, 0)

  const invalidOwnerFunctions = [
    async function asyncOwner() { return true },
    function* generatorOwner() {},
  ]
  for (const canCall of invalidOwnerFunctions) {
    assert.throws(() => createFullSavedMenuWorkPorts(makeValidOptions().options, canCall), TypeError)
  }

  let ownerTraps = 0
  const ownerProxy = new Proxy(function owner() { return true }, {
    getPrototypeOf() { ownerTraps += 1; throw new Error('owner prototype trap ran') },
    apply() { ownerTraps += 1; throw new Error('owner apply trap ran') },
  })
  assert.throws(() => createFullSavedMenuWorkPorts(makeValidOptions().options, ownerProxy), TypeError)
  assert.strictEqual(ownerTraps, 0)
})
