import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

async function protocol() {
  const name = 'saved-menu-snapshot-custody-child.mjs'
  const bytes = readFileSync(new URL(`./${name}`, import.meta.url))
  const frozen = JSON.parse(readFileSync(new URL('./frozen.json', import.meta.url)))
  assert.equal(createHash('sha256').update(bytes).digest('hex'), frozen.files.find(row => row.name === name)?.sha256)
  assert.ok(bytes.length < 65536)
  return import(`./${name}`)
}

const identities = {
  phase: 'hold',
  childPid: 73,
  parentPid: 61,
  ownerSha256: 'a'.repeat(64),
  rootDev: '3',
  rootIno: '7',
  rootUid: '501',
}
const identityFields = Object.keys(identities)
const messageFor = identity => ({ type: 'captured', ...identity })
const nullRecord = values => Object.assign(Object.create(null), values)

test('all three release phases accept exact plain and null-prototype records and return frozen copies', async () => {
  const { validateSnapshotCustodyRelease } = await protocol()
  for (const phase of ['success', 'failure', 'hold']) {
    const expected = { ...identities, phase }
    const message = messageFor(expected)
    const result = validateSnapshotCustodyRelease(message, expected)
    assert.deepEqual(result, message)
    assert.equal(Object.isFrozen(result), true)
    assert.notEqual(result, message)

    const nullMessage = nullRecord({ type: 'captured', ...expected })
    const nullExpected = nullRecord(expected)
    const nullResult = validateSnapshotCustodyRelease(nullMessage, nullExpected)
    assert.deepEqual(nullResult, message)
    assert.equal(Object.isFrozen(nullResult), true)
  }

  const message = messageFor(identities)
  const expected = { ...identities }
  const copied = validateSnapshotCustodyRelease(message, expected)
  message.childPid = 74
  expected.rootDev = '9'
  assert.equal(copied.childPid, 73)
  assert.equal(copied.rootDev, '3')
})

test('each identity mismatch and a wrong message type is refused', async () => {
  const { validateSnapshotCustodyRelease } = await protocol()
  const replacements = {
    phase: 'success',
    childPid: 74,
    parentPid: 62,
    ownerSha256: 'b'.repeat(64),
    rootDev: '4',
    rootIno: '8',
    rootUid: '502',
  }
  for (const field of identityFields) {
    const expected = { ...identities }
    const message = messageFor(expected)
    message[field] = replacements[field]
    assert.throws(() => validateSnapshotCustodyRelease(message, expected), TypeError, field)
  }
  assert.throws(() => validateSnapshotCustodyRelease({ ...messageFor(identities), type: 'released' }, identities), TypeError)
})

test('phase values, owner digests, and pid integers follow their exact scalar rules', async () => {
  const { validateSnapshotCustodyRelease } = await protocol()
  for (const phase of ['', 'SUCCESS', 'captured', 1, null]) {
    const expected = { ...identities, phase }
    const message = messageFor(expected)
    assert.throws(() => validateSnapshotCustodyRelease(message, expected), TypeError)
  }
  for (const ownerSha256 of ['a'.repeat(63), 'A'.repeat(64), 'g'.repeat(64), 'a'.repeat(65), 'a'.repeat(64) + '\n', null, 64]) {
    const expected = { ...identities, ownerSha256 }
    assert.throws(() => validateSnapshotCustodyRelease(messageFor(expected), expected), TypeError)
  }
  const validPids = { ...identities, childPid: Number.MAX_SAFE_INTEGER, parentPid: 2 }
  assert.equal(validateSnapshotCustodyRelease(messageFor(validPids), validPids).childPid, Number.MAX_SAFE_INTEGER)
  const badPids = [
    ['childPid', 1], ['childPid', 0], ['childPid', -1], ['childPid', 1.5],
    ['childPid', Number.MAX_SAFE_INTEGER + 1], ['childPid', '73'],
    ['parentPid', 1], ['parentPid', 0], ['parentPid', 1.25],
    ['parentPid', Number.MAX_SAFE_INTEGER + 1], ['parentPid', '61'],
  ]
  for (const [field, value] of badPids) {
    const expected = { ...identities, [field]: value }
    const message = messageFor(expected)
    assert.throws(() => validateSnapshotCustodyRelease(message, expected), TypeError, `${field}:${String(value)}`)
  }
  const equalPids = { ...identities, childPid: 71, parentPid: 71 }
  assert.throws(() => validateSnapshotCustodyRelease(messageFor(equalPids), equalPids), TypeError)
})

test('all root identity fields share canonical uint64 decimal bounds', async () => {
  const { validateSnapshotCustodyRelease } = await protocol()
  const maximum = '18446744073709551615'
  const boundary = { ...identities, rootDev: '0', rootIno: maximum, rootUid: maximum }
  assert.deepEqual(validateSnapshotCustodyRelease(messageFor(boundary), boundary), messageFor(boundary))
  for (const field of ['rootDev', 'rootIno', 'rootUid']) {
    for (const value of ['18446744073709551616', '-1', '00', '01', 1, '', ' 1', '1 ', '1\n', '1\0']) {
      const expected = { ...identities, [field]: value }
      const message = messageFor(expected)
      assert.throws(() => validateSnapshotCustodyRelease(message, expected), TypeError, `${field}:${String(value)}`)
    }
  }
})

test('message and expected records reject malformed own-data shapes without running getters or proxy traps', async () => {
  const { validateSnapshotCustodyRelease } = await protocol()
  let getterCalls = 0, proxyCalls = 0
  const validMessage = () => messageFor(identities)
  const validExpected = () => ({ ...identities })
  const makeMalformed = (side, shape) => {
    let message = validMessage(), expected = validExpected()
    let target = side === 'message' ? message : expected
    if (shape === 'missing') delete target.phase
    if (shape === 'extra') target.extra = 1
    if (shape === 'symbol') target[Symbol('extra')] = 1
    if (shape === 'accessor') Object.defineProperty(target, 'phase', { enumerable: true, configurable: true, get() { getterCalls++; return 'hold' } })
    if (shape === 'class') {
      class CustodyRecord { constructor(values) { Object.assign(this, values) } }
      target = new CustodyRecord(target)
    }
    if (shape === 'proxy') {
      target = new Proxy(target, {
        getPrototypeOf() { proxyCalls++; return Object.prototype },
        ownKeys() { proxyCalls++; return Reflect.ownKeys(side === 'message' ? validMessage() : validExpected()) },
        getOwnPropertyDescriptor() { proxyCalls++; return { configurable: true, enumerable: true, value: 'trap' } },
        get() { proxyCalls++; return 'trap' },
      })
    }
    if (side === 'message') message = target
    else expected = target
    return [message, expected]
  }
  for (const side of ['message', 'expected']) {
    for (const shape of ['missing', 'extra', 'symbol', 'accessor', 'class', 'proxy']) {
      const [message, expected] = makeMalformed(side, shape)
      assert.throws(() => validateSnapshotCustodyRelease(message, expected), TypeError, `${side}:${shape}`)
    }
  }
  assert.equal(getterCalls, 0)
  assert.equal(proxyCalls, 0)
})

test('binary and function records are rejected before identity validation', async () => {
  const { validateSnapshotCustodyRelease } = await protocol()
  assert.throws(() => validateSnapshotCustodyRelease(Buffer.from([1, 2]), identities), TypeError)
  assert.throws(() => validateSnapshotCustodyRelease(messageFor(identities), () => identities), TypeError)
})

test('invalid scalar objects are rejected without coercion hooks', async () => {
  const { validateSnapshotCustodyRelease } = await protocol()
  let hooks = 0
  const invalid = { [Symbol.toPrimitive]() { hooks++; throw new Error('Scalar coercion ran') }, toString() { hooks++; return '3' } }
  for (const field of identityFields) {
    const expected = { ...identities, [field]: invalid }
    assert.throws(() => validateSnapshotCustodyRelease(messageFor(expected), expected), TypeError, field)
  }
  assert.equal(hooks, 0)
})
