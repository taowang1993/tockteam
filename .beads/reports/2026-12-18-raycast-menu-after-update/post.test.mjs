import { test } from 'node:test'
import assert from 'node:assert/strict'
import { measureGaps, samplesInGap } from './post.mjs'

const fixture = {
  publication: { end: 100 },
  samples: [20, 64, 104, 111],
  // Each first row is a synchronous baseline, never a callback.
  stamps: [[1, 0], [9, 500], [33, 2000], [46, 3000]],
  settlingStamps: [[1, 0], [5, 200], [38, 5000]],
}

test('Keep the whole gap across the last update and merge overlapping observers', () => {
  const g = measureGaps(fixture)
  assert.deepEqual(g.crossing, [-36, 4])
  assert.deepEqual(g.later, [11, 33])
  assert.deepEqual(g.full, [-36, 4])
  assert.deepEqual(g.settling, [51, 84])
  assert.deepEqual(g.all, [-80, -36])
})
test('An exact callback at publication starts the next gap once', () => {
  const g = measureGaps({ ...fixture, samples: [91, 100, 109] })
  assert.deepEqual(g.crossing, [0, 9])
  assert.deepEqual(g.full, [51, 84])
  assert.deepEqual(g.later, [9, 33])
})
test('A timer after the synchronous baseline can beat the first live callback', () => {
  const g = measureGaps({ ...fixture, samples: [99, 101, 144] })
  assert.deepEqual(g.crossing, [-1, 1])
  assert.deepEqual(g.later, [9, 33])
})
test('Reject missing, reordered and non-finite clocks', () => {
  for (const samples of [[110, 112], [85, 84, 109], [50, NaN]]) {
    assert.throws(() => measureGaps({ ...fixture, samples }))
  }
  assert.throws(() => measureGaps({ ...fixture, stamps: [[0, 0], [7, 1], [1, 2]] }))
  assert.throws(() => measureGaps({ ...fixture, settlingStamps: [] }))
})
test('Anchor profiler samples to publication and count each side of a boundary once', () => {
  const input = [[1000000, 1000000, 7], [5000000, 1000000, 9], [9000000, 1000000, 4]]
  assert.deepEqual(samplesInGap(input, 5000000, [-4, 0]), [input[0]])
  assert.deepEqual(samplesInGap(input, 5000000, [0, 4]), [input[1]])
  assert.deepEqual(samplesInGap(input, 5000000, [1, 2]), [])
})
