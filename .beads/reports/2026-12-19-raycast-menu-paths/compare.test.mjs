import { test } from 'node:test'
import assert from 'node:assert/strict'
import { orders, summarize } from './compare.mjs'

test('each block of six trials covers all orders once', () => {
  assert.equal(orders.length, 18)
  for (let i = 0; i < orders.length; i += 6) {
    const block = orders.slice(i, i + 6)
    assert.equal(new Set(block.map(row => row.join())).size, 6)
    for (const row of block) assert.deepEqual([...row].sort(), ['current', 'four', 'relative'])
  }
})

function fixture() {
  return orders.map((order, i) => order.map(name => {
    const validation = name === 'current' ? i + 10 : i + (i < 10 ? 7 : 14)
    return { name, validation, validationCpu: name === 'current' ? 10 : 20, afterDiscovery: 40,
      first: 100, elapsed: 120, totalCpu: 121, contents: 'a'.repeat(64), created: 64, closed: 64,
      reads: 16, joins: 16, walks: { prepare: 129, validate: 257, deferred: 280 } }
  }))
}

test('the time saved is paired by run and reports CPU independently', () => {
  const result = summarize(fixture())
  assert.equal(result.four.validation.delta, -3)
  assert.equal(result.four.validation.faster, 10)
  assert.equal(result.relative.validationCpu.delta, 10)
  assert.equal(result.relative.elapsed.faster, 0)
})

test('a missing read, a skipped check, a different result or a live handle invalidates the comparison', () => {
  for (const change of [{ joins: 15 }, { walks: { prepare: 129, validate: 256, deferred: 280 } },
    { contents: 'b'.repeat(64) }, { closed: 63 }, { validation: -1 }, { first: NaN }, { name: 'wrong' }]) {
    const groups = fixture()
    Object.assign(groups[4][2], change)
    assert.throws(() => summarize(groups), assert.AssertionError)
  }
  assert.throws(() => summarize(fixture().slice(1)), assert.AssertionError)
})
