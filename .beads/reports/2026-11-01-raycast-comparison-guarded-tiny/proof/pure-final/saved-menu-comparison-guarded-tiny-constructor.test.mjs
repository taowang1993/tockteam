import assert from 'node:assert/strict'
import test from 'node:test'
import { createTinySavedMenuHarness } from './saved-menu-comparison-guarded-tiny-harness.mjs'

test('the guarded tiny factory requires own synchronous controls before setup can begin', () => {
  let getters = 0, callbacks = 0
  const controls = Object.create(null)
  Object.defineProperty(controls, 'sample', { get() { getters++; return () => { callbacks++ } } })
  Object.defineProperty(controls, 'now', { value() { callbacks++; return 0 } })
  Object.defineProperty(controls, 'ensureCurrent', { value() { callbacks++ } })
  assert.throws(() => createTinySavedMenuHarness({
    parentDirectory: '/constructor-only-no-fixture-created.noindex', comparisonControls: controls,
  }), TypeError, 'Accessor control ports must be refused before any fixture setup')
  assert.equal(getters, 0)
  assert.equal(callbacks, 0)
})
