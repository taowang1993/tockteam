import assert from 'node:assert/strict'

export function runDescriptorAdapterArgumentChecks(applyNoCache, owned) {
  assert.strictEqual(typeof applyNoCache, 'function', 'Missing descriptor cache adapter')

  const cases = []
  const add = (label, args) => cases.push({ label, args })
  const { fd, dev, ino } = owned

  add('arity-0', [])
  add('arity-1', [fd])
  add('arity-2', [fd, dev])
  add('arity-4', [fd, dev, ino, 'extra'])
  add('arity-5', [fd, dev, ino, 'extra-a', 'extra-b'])

  let coercions = 0
  const coercionObject = {
    [Symbol.toPrimitive]() { coercions++; throw new Error('coercion must not run') },
    valueOf() { coercions++; throw new Error('coercion must not run') },
    toString() { coercions++; throw new Error('coercion must not run') },
  }
  const proxy = new Proxy({}, {
    get() { coercions++; throw new Error('proxy trap must not run') },
    getPrototypeOf() { coercions++; throw new Error('proxy trap must not run') },
    ownKeys() { coercions++; throw new Error('proxy trap must not run') },
  })
  const invalidFds = [
    ['fd-null', null], ['fd-string', '7'], ['fd-object', coercionObject], ['fd-proxy', proxy],
    ['fd-nan', NaN], ['fd-infinity', Infinity], ['fd-negative-infinity', -Infinity],
    ['fd-negative', -1], ['fd-fraction', 1.5], ['fd-int-max-plus-one', 2 ** 31],
    ['fd-max-safe-integer', Number.MAX_SAFE_INTEGER],
  ]
  for (const [label, bad] of invalidFds) add(label, [bad, dev, ino])

  const invalidUnsigned = [
    ['number', 1], ['negative', -1n], ['at-or-above-u64', 1n << 64n],
  ]
  for (const [label, bad] of invalidUnsigned) {
    add(`dev-${label}`, [fd, bad, ino])
    add(`ino-${label}`, [fd, dev, bad])
  }

  for (const { label, args } of cases) {
    let error
    try { applyNoCache(...args) } catch (caught) { error = caught }
    assert.ok(error, `${label}: expected argument rejection`)
    assert.strictEqual(error.code, 'ERR_DESCRIPTOR_CACHE_ARGUMENT', `${label}: error code`)
    assert.strictEqual(error.policyAttempted, false, `${label}: policy must not be attempted`)
    assert.strictEqual(error.policyCallAccepted, false, `${label}: policy call must not be accepted`)
  }
  assert.strictEqual(coercions, 0, 'Invalid arguments must not trigger coercion or proxy traps')
  return Object.freeze({ argumentChecks: cases.length, coercions })
}
