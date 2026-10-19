import assert from 'node:assert/strict'
import { test } from 'node:test'
import { userRaycastSVGPath } from '../src/user-raycast-svg-path.ts'

function near(actual: unknown, expected: unknown): void {
  if (typeof expected === 'number') { assert.equal(typeof actual, 'number'); assert.ok(Math.abs(Number(actual) - expected) < 1e-10, `${actual} ≈ ${expected}`); return }
  assert.ok(Array.isArray(actual) && Array.isArray(expected)); assert.equal(actual.length, expected.length)
  expected.forEach((value, i) => near(actual[i], value))
}

test('SVG paths preserve relative moves, implicit lines, horizontal/vertical segments and closed subpaths', () => {
  assert.deepEqual(userRaycastSVGPath('m1 2 3 4h5v-2H0V1z m2 3l4 5'), [
    [0, 1, 2], [1, 4, 6], [1, 9, 6], [1, 9, 4], [1, 0, 4], [1, 0, 1], [3], [0, 3, 5], [1, 7, 10],
  ])
})

test('SVG elliptical arcs preserve sweep, compact flags, radius correction and degenerate segments', () => {
  const k = 4 / 3 * Math.tan(Math.PI / 8)
  near(userRaycastSVGPath('M1 0A1 1 0 010 1'), [[0, 1, 0], [2, 1, k, k, 1, 0, 1]])
  near(userRaycastSVGPath('M1 0a1 1 0 0 0-1-1'), [[0, 1, 0], [2, 1, -k, k, -1, 0, -1]])
  near(userRaycastSVGPath('M0 2A2 1 90 0 1-1 0'), [[0, 0, 2], [2, -k, 2, -1, 2 * k, -1, 0]])
  near(userRaycastSVGPath('M0 0A1 1 0 0 1 4 0'), [
    [0, 0, 0], [2, 0, -2 * k, 2 - 2 * k, -2, 2, -2], [2, 2 + 2 * k, -2, 4, -2 * k, 4, 0],
  ])
  near(userRaycastSVGPath('M0 0A-1-1 0 0 1 4 0'), userRaycastSVGPath('M0 0A1 1 0 0 1 4 0'))
  assert.deepEqual(userRaycastSVGPath('M0 0A0 1 0 0 0 2 3'), [[0, 0, 0], [1, 2, 3]])
  assert.deepEqual(userRaycastSVGPath('M1 1A1 1 0 0 1 1 1'), [[0, 1, 1]])
  const large = userRaycastSVGPath('M1 0A1 1 0 1 1 0 1')!
  assert.equal(large.length, 4); near(large.at(-1)!.slice(-2), [0, 1])
  for (const value of ['M0 0A1 1 0 2 0 1 1', 'M0 0A1 1 0 0 -1 1 1', 'M0 0A1 1 0 0.0 1 1 1']) assert.equal(userRaycastSVGPath(value), undefined)
})

test('SVG cubic and quadratic curves retain reflected controls and reset them after other commands', () => {
  assert.deepEqual(userRaycastSVGPath('M0 0C1 2 3 4 5 6s2 3 4 5Q12 14 15 17t6 6L22 24S23 25 24 26T27 29'), [
    [0, 0, 0], [2, 1, 2, 3, 4, 5, 6], [2, 7, 8, 7, 9, 9, 11],
    [2, 11, 13, 13, 15, 15, 17], [2, 17, 19, 19, 21, 21, 23],
    [1, 22, 24], [2, 22, 24, 23, 25, 24, 26], [2, 24, 26, 25, 27, 27, 29],
  ])
  assert.deepEqual(userRaycastSVGPath('M1 2c1 2 3 4 5 6'), [[0, 1, 2], [2, 2, 4, 4, 6, 6, 8]])
})

test('SVG path numbers accept compact SVG syntax and reject malformed or unbounded geometry', () => {
  assert.deepEqual(userRaycastSVGPath(' M.5-.5 1e1,2E-1\nL3.5.5 '), [[0, .5, -.5], [1, 10, .2], [1, 3.5, .5]])
  for (const source of ['L0 0', 'M', 'M,0 0', 'M0,,0', 'M0 0,', 'M0 0 L1', 'M0 0z1 1', 'M0 0X1 1', 'MNaN 0', 'M1e999 0', 'M1e10 0', 'M0 0\u00a0L1 1', 'M0 0'.padEnd(4097)]) {
    assert.equal(userRaycastSVGPath(source), undefined, source.slice(0, 80))
  }
  assert.deepEqual(userRaycastSVGPath(''), [])
  assert.deepEqual(userRaycastSVGPath('none'), [])
  const value = userRaycastSVGPath('M0 0L1 1')!
  assert.ok(Object.isFrozen(value) && value.every(Object.isFrozen))
})
