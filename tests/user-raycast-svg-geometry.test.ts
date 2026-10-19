import assert from 'node:assert/strict'
import { test } from 'node:test'
import { userRaycastSVGTransform, userRaycastSVGViewport } from '../src/user-raycast-svg-geometry.ts'

test('SVG transform lists preserve authored order, pivots and all affine transform types', () => {
  assert.deepEqual(userRaycastSVGTransform('translate(10,20) scale(2,3)'), [2, 0, 0, 3, 10, 20])
  const rotate = userRaycastSVGTransform('rotate(90 2 3)')!
  assert.ok(rotate)
  const point = (x: number, y: number) => [rotate[0] * x + rotate[2] * y + rotate[4], rotate[1] * x + rotate[3] * y + rotate[5]]
  assert.ok(point(2, 3).every((v, i) => Math.abs(v - [2, 3][i]!) < 1e-12))
  assert.ok(point(3, 3).every((v, i) => Math.abs(v - [2, 4][i]!) < 1e-12))
  assert.deepEqual(userRaycastSVGTransform('matrix(1 2 3 4 5 6)'), [1, 2, 3, 4, 5, 6])
  const skew = userRaycastSVGTransform('skewX(45),skewY(-45)')!
  assert.ok(skew && skew.every((v, i) => Math.abs(v - [0, -1, 1, 1, 0, 0][i]!) < 1e-12))
  assert.deepEqual(userRaycastSVGTransform('translate(5) scale(0)'), [0, 0, 0, 0, 5, 0])
  assert.deepEqual(userRaycastSVGTransform(''), [1, 0, 0, 1, 0, 0])
})

test('SVG view boxes preserve meet, slice, alignment, independent scaling and nonzero origins', () => {
  assert.deepEqual(userRaycastSVGViewport('10 20 20 10', 100, 100), [5, 0, 0, 5, -50, -75])
  assert.deepEqual(userRaycastSVGViewport('10 20 20 10', 100, 100, 'xMaxYMin slice'), [10, 0, 0, 10, -200, -200])
  assert.deepEqual(userRaycastSVGViewport('10 20 20 10', 100, 100, 'none'), [5, 0, 0, 10, -50, -200])
  assert.deepEqual(userRaycastSVGViewport('0 0 10 20', 100, 100, 'defer xMinYMax meet'), [5, 0, 0, 5, 0, 0])
  assert.deepEqual(userRaycastSVGViewport(undefined, 24, 24), [1, 0, 0, 1, 0, 0])
})

test('invalid SVG transforms and view boxes never reach the drawing adapter', () => {
  for (const source of ['scale()', 'rotate(1 2)', 'translate(1,,2)', 'translate(1,)', 'matrix(1 0 0 1 0)', 'scale(Infinity)', 'scale(1e9) scale(1e9)', 'translate(1px)', 'url(#x)', ',scale(1)', 'scale(1),', 'scale(1)'.repeat(257)]) {
    assert.equal(userRaycastSVGTransform(source), undefined, source.slice(0, 80))
  }
  for (const box of ['', '0 0 0 10', '0 0 -1 10', '0 0 1e999 10', '0,0,,10,10', '0 0 10 10 10']) assert.equal(userRaycastSVGViewport(box, 24, 24), undefined, box)
  for (const aspect of ['bad', 'xmidymid', 'xMidYMid bad', 'xMinYMin meet slice']) assert.equal(userRaycastSVGViewport('0 0 24 24', 24, 24, aspect), undefined, aspect)
  for (const size of [0, -1, Infinity, NaN, 4097]) assert.equal(userRaycastSVGViewport('0 0 10 10', size, 24), undefined)
})
