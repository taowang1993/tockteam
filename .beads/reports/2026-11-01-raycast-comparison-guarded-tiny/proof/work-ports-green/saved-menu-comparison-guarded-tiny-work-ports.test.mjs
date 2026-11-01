import assert from 'node:assert/strict'
import test from 'node:test'
import { createGuardedTinyControlPorts } from './saved-menu-comparison-guarded-tiny-harness.mjs'

test('inactive work cannot invoke control ports, while later active work preserves receiver and arguments', () => {
  let active = false
  const calls = [], event = Object.freeze({ comparator: 'current-node', group: 0, stage: 'before-group' })
  const controls = {
    sample(...args) { assert.strictEqual(this, controls); calls.push(['sample', args]); return undefined },
    now(...args) { assert.strictEqual(this, controls); calls.push(['now', args]); return 17 },
    ensureCurrent(...args) { assert.strictEqual(this, controls); calls.push(['ensureCurrent', args]); return undefined },
  }
  const ports = createGuardedTinyControlPorts(controls, () => active)
  assert.throws(() => ports.sample(event), /active/u)
  assert.deepEqual(calls, [])
  active = true
  assert.equal(ports.sample(event), undefined); assert.equal(ports.now(), 17); assert.equal(ports.ensureCurrent(), undefined)
  assert.deepEqual(calls, [['sample', [event]], ['now', []], ['ensureCurrent', []]])
  assert.deepEqual(ports.snapshot().calls, { sample: 1, now: 1, ensureCurrent: 1 })
  active = false
  assert.throws(() => ports.now(), /active/u)
  assert.equal(calls.length, 3)
})
