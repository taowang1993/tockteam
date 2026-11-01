import assert from 'node:assert/strict'
import test from 'node:test'
import { createFullSetupProgressCoalescer } from './saved-menu-full-setup-progress.mjs'

function ordinaryRequest(calls, rows = []) {
  return function request(stage, metadata) {
    calls.count++
    rows.push({ receiver: this, stage, metadata })
    return Promise.resolve(undefined)
  }
}

async function acceptsObservation(stage, metadata, expected = metadata) {
  const calls = { count: 0 }, rows = []
  const options = { request: ordinaryRequest(calls, rows) }
  const progress = createFullSetupProgressCoalescer(options)
  assert.doesNotThrow(() => progress.observe(stage, metadata))
  assert.equal(calls.count, 1)
  assert.strictEqual(rows[0].receiver, options)
  assert.equal(rows[0].stage, stage)
  assert.deepEqual(rows[0].metadata, expected)
  assert.notStrictEqual(rows[0].metadata, metadata)
  assert.equal(Object.isFrozen(rows[0].metadata), true)
  await progress.drain()
}

async function rejectsObservation(stage, metadata) {
  const calls = { count: 0 }
  const progress = createFullSetupProgressCoalescer({ request: ordinaryRequest(calls) })
  let failure
  assert.throws(() => progress.observe(stage, metadata), error => { failure = error; return true })
  assert.ok(failure instanceof TypeError)
  assert.equal(calls.count, 0)
  assert.throws(() => progress.throwIfFailed(), error => error === failure)
  const drained = progress.drain().then(
    value => ({ status: 'fulfilled', value }),
    reason => ({ status: 'rejected', reason }),
  )
  const outcome = await drained
  assert.equal(outcome.status, 'rejected')
  assert.strictEqual(outcome.reason, failure)
  assert.equal(calls.count, 0)
}

test('setup progress captures one own synchronous request without evaluating rejected inputs', async () => {
  const calls = { count: 0 }, rows = []
  const plainOptions = { request: ordinaryRequest(calls, rows) }
  const plainProgress = createFullSetupProgressCoalescer(plainOptions)
  const originalPlainRequest = plainOptions.request
  plainOptions.request = () => { throw new Error('Replacement request must not run') }
  plainProgress.observe('setup-current', { accepted: true })
  assert.equal(calls.count, 1)
  assert.strictEqual(rows[0].receiver, plainOptions)
  assert.strictEqual(rows[0].stage, 'setup-current')
  await plainProgress.drain()

  const nullOptions = Object.assign(Object.create(null), { request: ordinaryRequest(calls, rows) })
  const nullProgress = createFullSetupProgressCoalescer(nullOptions)
  nullProgress.observe('setup-current', { accepted: true })
  assert.strictEqual(rows.at(-1).receiver, nullOptions)
  await nullProgress.drain()

  const getterCalls = { count: 0 }, optionProxyTraps = { count: 0 }, requestProxyTraps = { count: 0 }
  const accessorOptions = Object.defineProperty({}, 'request', {
    enumerable: true,
    get() { getterCalls.count++; throw new Error('Request getter must not run') },
  })
  const inheritedPrototype = Object.defineProperty({}, 'request', {
    get() { getterCalls.count++; throw new Error('Inherited request getter must not run') },
  })
  const inheritedOptions = Object.create(inheritedPrototype)
  const proxiedOptions = new Proxy({ request: ordinaryRequest({ count: 0 }) }, {
    get() { optionProxyTraps.count++; throw new Error('Option proxy trap must not run') },
    ownKeys() { optionProxyTraps.count++; throw new Error('Option proxy trap must not run') },
    getOwnPropertyDescriptor() { optionProxyTraps.count++; throw new Error('Option proxy trap must not run') },
    getPrototypeOf() { optionProxyTraps.count++; throw new Error('Option proxy trap must not run') },
  })
  const proxiedRequest = new Proxy(function request() { throw new Error('Request proxy target must not run') }, {
    apply() { requestProxyTraps.count++; throw new Error('Request proxy trap must not run') },
  })
  const invalidOptions = [
    ['option proxy', proxiedOptions],
    ['request accessor', accessorOptions],
    ['inherited request', inheritedOptions],
    ['extra string key', { request: ordinaryRequest({ count: 0 }), extra: true }],
    ['symbol key', Object.assign({ request: ordinaryRequest({ count: 0 }) }, { [Symbol('extra')]: true })],
    ['request function proxy', { request: proxiedRequest }],
    ['async request', { request: async function request() {} }],
    ['generator request', { request: function* request() {} }],
    ['async generator request', { request: async function* request() {} }],
  ]
  for (const [label, options] of invalidOptions) {
    assert.throws(() => createFullSetupProgressCoalescer(options), TypeError, label)
  }
  assert.equal(getterCalls.count, 0)
  assert.equal(optionProxyTraps.count, 0)
  assert.equal(requestProxyTraps.count, 0)
  assert.notStrictEqual(originalPlainRequest, plainOptions.request)
})

test('setup progress accepts the stage, key, field-count, and scalar protocol edges', async () => {
  const key64 = 'A' + 'b'.repeat(63)
  const exactUtf8 = '界'.repeat(1365) + 'a'
  const metadata = Object.assign(Object.create(null), {
    nil: null,
    yes: true,
    no: false,
    max: Number.MAX_SAFE_INTEGER,
    min: -Number.MAX_SAFE_INTEGER,
    empty: '',
    exactUtf8,
  })
  metadata[key64] = 4096
  for (let index = 0; index < 36; index++) metadata[`field${index}`] = index
  assert.equal(Reflect.ownKeys(metadata).length, 44)
  assert.equal(Buffer.byteLength(exactUtf8), 4096)
  const expected = Object.fromEntries(Reflect.ownKeys(metadata).map(key => [key, metadata[key]]))
  await acceptsObservation('a', { nil: null })
  await acceptsObservation('0-9', { valid: true })
  await acceptsObservation('-'.repeat(73), { valid: false })
  await acceptsObservation('a'.repeat(73), metadata, expected)
})

test('setup progress rejects stages and metadata outside the own-data scalar protocol', async () => {
  const invalidStages = [
    '', 'a'.repeat(74), 'Upper', 'under_score', 'space here', 'é', 1, null,
  ]
  for (const stage of invalidStages) await rejectsObservation(stage, { valid: true })

  const symbolKey = { valid: true }
  Object.defineProperty(symbolKey, Symbol('extra'), { value: true, enumerable: true })
  const metadataGetterCalls = { count: 0 }
  const accessor = Object.defineProperty({}, 'value', {
    enumerable: true,
    get() { metadataGetterCalls.count++; throw new Error('Metadata getter must not run') },
  })
  const proxyTraps = { count: 0 }
  const proxyMetadata = new Proxy({ valid: true }, {
    get() { proxyTraps.count++; throw new Error('Metadata proxy trap must not run') },
    ownKeys() { proxyTraps.count++; throw new Error('Metadata proxy trap must not run') },
    getOwnPropertyDescriptor() { proxyTraps.count++; throw new Error('Metadata proxy trap must not run') },
    getPrototypeOf() { proxyTraps.count++; throw new Error('Metadata proxy trap must not run') },
  })
  const inheritedMetadata = Object.create({ inherited: true })
  const fields45 = Object.fromEntries(Array.from({ length: 45 }, (_, index) => [`field${index}`, index]))
  const key65 = { ['a' + 'b'.repeat(64)]: true }
  const invalidMetadata = [
    ['null metadata', null],
    ['array metadata', []],
    ['inherited prototype', inheritedMetadata],
    ['proxy metadata', proxyMetadata],
    ['symbol key', symbolKey],
    ['accessor field', accessor],
    ['45 fields', fields45],
    ['empty key', { '': true }],
    ['digit-leading key', { '1field': true }],
    ['non-ASCII key', { 'café': true }],
    ['65-character key', key65],
    ['worker request sequence reserved key', { workerRequestSequence: 1 }],
    ['worker request digest reserved key', { workerRequestSha256: 'a'.repeat(64) }],
    ['worker channel reserved key', { workerChannelId: 'channel' }],
    ['worker child PID reserved key', { workerChildPid: 1 }],
    ['nested object', { value: {} }],
    ['array value', { value: [] }],
    ['undefined value', { value: undefined }],
    ['bigint value', { value: 1n }],
    ['symbol value', { value: Symbol('value') }],
    ['function value', { value() {} }],
    ['NaN value', { value: Number.NaN }],
    ['positive infinity', { value: Number.POSITIVE_INFINITY }],
    ['negative infinity', { value: Number.NEGATIVE_INFINITY }],
    ['positive unsafe integer', { value: Number.MAX_SAFE_INTEGER + 1 }],
    ['negative unsafe integer', { value: -Number.MAX_SAFE_INTEGER - 1 }],
    ['overlong ASCII string', { value: 'x'.repeat(4097) }],
    ['overlong UTF-8 string', { value: '界'.repeat(1366) }],
  ]
  for (const [label, metadata] of invalidMetadata) {
    await rejectsObservation('setup-current', metadata)
  }
  assert.equal(proxyTraps.count, 0)
  assert.equal(metadataGetterCalls.count, 0)
})
