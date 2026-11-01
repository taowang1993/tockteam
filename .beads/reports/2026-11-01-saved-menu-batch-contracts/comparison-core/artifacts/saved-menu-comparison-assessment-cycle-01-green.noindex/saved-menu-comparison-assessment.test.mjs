import assert from 'node:assert/strict'
import test from 'node:test'
import { assessSavedMenuComparison } from './saved-menu-comparison-assessment.mjs'

test('an incomplete comparison cannot report an improvement', () => {
  const names = ['current-node', 'batched-node', 'batched-native-four']
  const rows = Array.from({ length: 3 }, (_, round) => Array.from({ length: 3 }, (_, order) => {
    const comparator = names[(round + order) % 3]
    return { round, comparator, wallMs: comparator === 'current-node' ? 100 : 50,
      maxEventLoopGapMs: comparator === 'current-node' ? 100 : 50,
      restoredButtons: 64, closedControllers: 64, runtimeCalls: 0,
      nativeCallMs: comparator === 'batched-native-four' ? Array(8).fill(10) : [] }
  })).flat()
  const controls = { matrixFinished: true, sourceIntegrity: true, fixtureIntegrity: true,
    resourcesPassed: true, actorsStopped: true, fixtureRemoved: true, resultSaved: true }
  const complete = assessSavedMenuComparison({ rows, controls })
  assert.equal(complete.evaluated, true)
  assert.equal(complete.materialGain, true)
  const partial = assessSavedMenuComparison({ rows: rows.slice(0, -1), controls })
  assert.equal(partial.evaluated, false)
  assert.equal(partial.materialGain, null)
})
