import assert from 'node:assert/strict'
import { test } from 'node:test'
import { userRaycastSVGDeclarations } from '../src/user-raycast-svg-declarations.ts'

test('SVG declarations preserve quoted separators, functions and original whitespace', () => {
  const source = ' font-family:"A; B",\'C; D\';fill:rgb(1 2 3);stroke:url("#paint") red;'
  const parts = userRaycastSVGDeclarations(source)
  assert.deepEqual(parts, [' font-family:"A; B",\'C; D\'', 'fill:rgb(1 2 3)', 'stroke:url("#paint") red', ''])
  assert.equal(parts.join(';'), source)
  assert.ok(Object.isFrozen(parts))
  assert.deepEqual(userRaycastSVGDeclarations(''), [''])
  assert.deepEqual(userRaycastSVGDeclarations(';fill:rgb(calc(1;2) 0 0);;'), ['', 'fill:rgb(calc(1;2) 0 0)', '', ''])
})

test('SVG declaration splitting rejects incomplete syntax and bounds source, nesting and work', () => {
  for (const source of ['font-family:"A; B', 'fill:rgb(1 2 3', 'fill:red)', 'font-family:"A\\B"', 'a'.repeat(4097), 'fill:red;'.repeat(257), 'fill:' + '('.repeat(33) + 'x' + ')'.repeat(33)]) assert.equal(userRaycastSVGDeclarations(source), undefined, source.slice(0, 80))
  const source = 'fill:red;'.repeat(256)
  assert.equal(userRaycastSVGDeclarations(source)?.join(';'), source)
})
