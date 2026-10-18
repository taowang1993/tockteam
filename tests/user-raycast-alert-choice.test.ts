import assert from 'node:assert/strict'
import { test } from 'node:test'
import { snapshotUserRaycastAlertChoice } from '../src/user-raycast-alert-choice.ts'

test('private choices retain both boolean answers and remember permission without coercion', () => {
  for (const confirmed of [false, true]) for (const remember of [false, true]) {
    const input = { confirmed, remember }, choice = snapshotUserRaycastAlertChoice(input, true)
    assert.deepEqual(choice, input); assert.notEqual(choice, input); assert.ok(Object.isFrozen(choice))
  }
  assert.throws(() => snapshotUserRaycastAlertChoice({ confirmed: false, remember: true }, false), /Invalid confirmation answer/u)
  for (const input of [null, [], {}, { confirmed: 1, remember: false }, { confirmed: true, remember: 'true' }, { confirmed: false, remember: false, extra: true }]) {
    assert.throws(() => snapshotUserRaycastAlertChoice(input, true), /Invalid confirmation answer/u)
  }
})

test('private choice records cannot execute getters or inherit, hide, or inject answer fields', () => {
  let reads = 0
  for (const value of [
    { get confirmed() { reads++; return true }, remember: false },
    Object.create({ confirmed: true, remember: false }),
    Object.defineProperty({ confirmed: true }, 'remember', { value: false, enumerable: false }),
    { confirmed: false, remember: false, [Symbol('hidden')]: true },
  ]) assert.throws(() => snapshotUserRaycastAlertChoice(value, true), /Invalid confirmation answer/u)
  assert.equal(reads, 0)
  assert.deepEqual(snapshotUserRaycastAlertChoice(Object.assign(Object.create(null), { confirmed: false, remember: false }), false), { confirmed: false, remember: false })
})
