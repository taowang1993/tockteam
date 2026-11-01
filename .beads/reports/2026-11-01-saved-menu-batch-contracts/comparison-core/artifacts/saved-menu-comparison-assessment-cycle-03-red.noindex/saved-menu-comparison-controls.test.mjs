import assert from 'node:assert/strict'
import test from 'node:test'
import { assessSavedMenuComparison } from './saved-menu-comparison-assessment.mjs'

test('every unfinished verification or cleanup keeps a favorable comparison unevaluated', () => {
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
  for (const name of Object.keys(controls)) {
    const result = assessSavedMenuComparison({ rows, controls: { ...controls, [name]: false } })
    assert.equal(result.evaluated, false, name)
    assert.equal(result.materialGain, null, name)
  }
})
