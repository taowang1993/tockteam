import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { describeFullSetupFailure } from './saved-menu-full-setup-failure.mjs'

function assertOwnFrozenScalars(report) {
  assert.equal(Object.isFrozen(report), true)
  assert.deepEqual(Reflect.ownKeys(report).sort(), [
    'codePrefix', 'digestScope', 'encoding', 'messageSource', 'prefixBase64',
    'prefixBytes', 'reasonKind', 'sha256', 'sourceCodeUnits', 'stackCaptured', 'truncated',
  ].sort())
  assert.ok(Object.values(report).every(value => value === null ||
    (typeof value !== 'object' && typeof value !== 'function')))
  assert.doesNotThrow(() => JSON.stringify(report))
  assert.equal(report.stackCaptured, false)
  assert.equal(report.encoding, 'base64')
  assert.equal(report.digestScope, 'retained-prefix')
}

function assertTextSummary(report, text, { source, kind, codePrefix = null }) {
  assertOwnFrozenScalars(report)
  const encoded = Buffer.from(text, 'utf8')
  const retained = encoded.subarray(0, 4096)
  assert.equal(report.messageSource, source)
  assert.equal(report.reasonKind, kind)
  assert.equal(report.sourceCodeUnits, text.length)
  assert.equal(report.prefixBytes, retained.length)
  assert.equal(report.prefixBase64, retained.toString('base64'))
  assert.equal(report.sha256, createHash('sha256').update(retained).digest('hex'))
  assert.equal(report.truncated, encoded.length > 4096)
  assert.equal(report.codePrefix, codePrefix)
}

test('failure summaries bound ASCII, UTF-8, and surrogate-boundary prefixes', () => {
  const exactUtf8 = '界'.repeat(1365) + 'a'
  const overUtf8 = '界'.repeat(1366)
  const cases = [
    { text: '' },
    { text: 'a'.repeat(4096) },
    { text: 'a'.repeat(4097) },
    { text: exactUtf8 },
    { text: overUtf8 },
    { text: 'a'.repeat(4095) + '😀' },
  ]
  assert.equal(Buffer.byteLength(exactUtf8), 4096)
  assert.equal(Buffer.byteLength(overUtf8), 4098)
  for (const { text } of cases) {
    assertTextSummary(describeFullSetupFailure(text), text, { source: 'string-reason', kind: 'string' })
  }
})

test('native errors use only own data messages and own data code prefixes', () => {
  let stackReads = 0, nameReads = 0, codeReads = 0
  const reason = new Error('Controlled setup denial')
  Object.defineProperty(reason, 'stack', { configurable: true, get() { stackReads++; throw new Error('stack read') } })
  Object.defineProperty(reason, 'name', { configurable: true, get() { nameReads++; throw new Error('name read') } })
  Object.defineProperty(reason, 'code', { configurable: true, value: 'C'.repeat(65), enumerable: true })
  assertTextSummary(describeFullSetupFailure(reason), 'Controlled setup denial', {
    source: 'own-message-data', kind: 'native-error', codePrefix: 'C'.repeat(64),
  })
  assert.deepEqual({ stackReads, nameReads, codeReads }, { stackReads: 0, nameReads: 0, codeReads: 0 })

  const ownMessageAccessor = new Error()
  Object.defineProperty(ownMessageAccessor, 'message', { configurable: true, get() { codeReads++; throw new Error('message read') } })
  Object.defineProperty(ownMessageAccessor, 'stack', { configurable: true, get() { stackReads++; throw new Error('stack read') } })
  Object.defineProperty(ownMessageAccessor, 'code', { configurable: true, get() { codeReads++; throw new Error('code read') } })
  const fallback = 'Native error without an own data message'
  assertTextSummary(describeFullSetupFailure(ownMessageAccessor), fallback, {
    source: 'unavailable-own-message', kind: 'native-error',
  })
  assert.deepEqual({ stackReads, codeReads }, { stackReads: 0, codeReads: 0 })

  let inheritedMessageReads = 0
  const noOwnMessage = new Error()
  const inherited = Object.create(Error.prototype, {
    message: { configurable: true, get() { inheritedMessageReads++; throw new Error('inherited message read') } },
  })
  Object.setPrototypeOf(noOwnMessage, inherited)
  assert.equal(Object.hasOwn(noOwnMessage, 'message'), false)
  assertTextSummary(describeFullSetupFailure(noOwnMessage), fallback, {
    source: 'unavailable-own-message', kind: 'native-error',
  })
  assert.equal(inheritedMessageReads, 0)

  const nonStringMessage = new Error()
  Object.defineProperty(nonStringMessage, 'message', { configurable: true, value: { toString() { codeReads++; throw new Error('message conversion') } } })
  assertTextSummary(describeFullSetupFailure(nonStringMessage), fallback, {
    source: 'unavailable-own-message', kind: 'native-error',
  })
  assert.equal(codeReads, 0)
})

test('non-error reasons are classified without coercion or proxy traps', () => {
  const falsy = [
    { reason: null, text: 'Non-error rejection (null)', kind: 'null', source: 'non-error-reason' },
    { reason: undefined, text: 'Non-error rejection (undefined)', kind: 'undefined', source: 'non-error-reason' },
    { reason: false, text: 'Non-error rejection (boolean)', kind: 'boolean', source: 'non-error-reason' },
    { reason: 0, text: 'Non-error rejection (number)', kind: 'number', source: 'non-error-reason' },
    { reason: '', text: '', kind: 'string', source: 'string-reason' },
  ]
  for (const { reason, text, kind, source } of falsy) {
    assertTextSummary(describeFullSetupFailure(reason), text, { source, kind })
  }

  let coercions = 0, traps = 0
  const objectReason = Object.defineProperty({}, 'toString', {
    value() { coercions++; throw new Error('object coercion') },
  })
  const functionReason = function failureReason() { coercions++; throw new Error('function coercion') }
  Object.defineProperty(functionReason, 'toString', {
    value() { coercions++; throw new Error('function toString') },
  })
  const handler = {
    get() { traps++; throw new Error('proxy get trap') },
    ownKeys() { traps++; throw new Error('proxy ownKeys trap') },
    getOwnPropertyDescriptor() { traps++; throw new Error('proxy descriptor trap') },
    getPrototypeOf() { traps++; throw new Error('proxy prototype trap') },
    apply() { traps++; throw new Error('proxy apply trap') },
  }
  const objectProxy = new Proxy(objectReason, handler)
  const functionProxy = new Proxy(functionReason, handler)
  const revocable = Proxy.revocable({ value: true }, handler)
  revocable.revoke()
  const opaqueCases = [
    { reason: objectReason, text: 'Non-error rejection (object)', kind: 'object' },
    { reason: functionReason, text: 'Non-error rejection (function)', kind: 'function' },
    { reason: objectProxy, text: 'Non-error rejection (proxy)', kind: 'proxy' },
    { reason: functionProxy, text: 'Non-error rejection (proxy)', kind: 'proxy' },
    { reason: revocable.proxy, text: 'Non-error rejection (proxy)', kind: 'proxy' },
    { reason: Symbol('opaque'), text: 'Non-error rejection (symbol)', kind: 'symbol' },
    { reason: 1n, text: 'Non-error rejection (bigint)', kind: 'bigint' },
  ]
  for (const { reason, text, kind } of opaqueCases) {
    assertTextSummary(describeFullSetupFailure(reason), text, { source: 'non-error-reason', kind })
  }
  assert.equal(coercions, 0)
  assert.equal(traps, 0)

  let codeReads = 0
  const codeAccessor = new Error('Accessor-free message')
  Object.defineProperty(codeAccessor, 'code', { configurable: true, get() { codeReads++; throw new Error('code getter') } })
  assertTextSummary(describeFullSetupFailure(codeAccessor), 'Accessor-free message', {
    source: 'own-message-data', kind: 'native-error',
  })
  assert.equal(codeReads, 0)
})
