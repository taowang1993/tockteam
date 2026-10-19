import assert from 'node:assert/strict'
import { test } from 'node:test'
import { userRaycastSVGLiteralColor } from '../src/user-raycast-image-color.ts'

test('SVG literal colors become lowercase RGBA hex without changing their color', () => {
  const cases: [string, string][] = [
    ['red', '#ff0000ff'],
    ['#abc', '#aabbccff'],
    ['#AbCd', '#aabbccdd'],
    ['rgb(1 2 3 / 50%)', '#01020380'],
    ['hsl(120 100% 50%)', '#00ff00ff'],
    ['oklab(0.5 0 0)', '#636363ff'],
    ['transparent', '#00000000'],
    ['\t #111111 \n', '#111111ff'],
  ]
  for (const [input, expected] of cases) assert.equal(userRaycastSVGLiteralColor(input), expected, input)
})

test('SVG literal colors reject invalid, dynamic, and resource values', () => {
  for (const input of ['', 'invalid-color', 'currentColor', 'none', 'var(--icon-color)', 'url(icon.svg#paint)', 'calc(1px)', 'rgb(1 2 var(--x))']) {
    assert.equal(userRaycastSVGLiteralColor(input), undefined, input)
  }
})
