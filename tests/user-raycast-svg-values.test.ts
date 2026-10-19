import assert from 'node:assert/strict'
import { test } from 'node:test'
import { userRaycastSVGLength, userRaycastSVGOpacity, userRaycastSVGPaint } from '../src/user-raycast-svg-values.ts'

test('SVG literal lengths normalize absolute units and retain font/viewport-relative measurements', () => {
  for (const [source, expected] of [
    ['12', [12, 'px']], ['-.5px', [-.5, 'px']], ['1in', [96, 'px']], ['2.54cm', [96, 'px']],
    ['25.4mm', [96, 'px']], ['72pt', [96, 'px']], ['6pc', [96, 'px']], ['1e2%', [100, '%']],
    ['2em', [2, 'em']], [' .5ex ', [.5, 'ex']], ['1e9px', [1e9, 'px']], ['-0', [0, 'px']],
    ['2EM', [2, 'em']], ['.5EX', [.5, 'ex']], ['1IN', [96, 'px']], ['12PX', [12, 'px']],
  ] as const) {
    const actual = userRaycastSVGLength(source)
    assert.ok(actual, source); assert.equal(actual[1], expected[1]); assert.ok(Math.abs(actual[0] - expected[0]) < 1e-10, source)
    assert.ok(Object.isFrozen(actual))
  }
  for (const source of ['', 'NaN', 'Infinity', '1e999px', '1e10', '1e9in', '10 px', '1,2', 'calc(1px + 2%)', 'var(--size)', 'url(#size)', '1px;', '0'.repeat(4097)]) assert.equal(userRaycastSVGLength(source), undefined, source.slice(0, 80))
})

test('SVG opacity clamps finite literal numbers and percentages to the drawing interval', () => {
  for (const [source, expected] of [['.5', .5], [' 25% ', .25], ['-1', 0], ['200%', 1], ['1e100', 1], ['0', 0]] as const) assert.equal(userRaycastSVGOpacity(source), expected, source)
  for (const source of ['', 'NaN', 'Infinity', '1e999', '50px', '1,2', 'calc(.5)', 'var(--alpha)', '0'.repeat(4097)]) assert.equal(userRaycastSVGOpacity(source), undefined, source.slice(0, 80))
})

test('SVG paint preserves local gradient references and explicit fallbacks without forwarding raw CSS', () => {
  assert.equal(userRaycastSVGPaint('NONE'), 'none')
  assert.equal(userRaycastSVGPaint(' currentcolor '), 'currentColor')
  assert.equal(userRaycastSVGPaint('#1234'), '#11223344')
  assert.equal(userRaycastSVGPaint('rgb(1 2 3 / 50%)'), '#01020380')
  for (const source of ['url(#paint)', 'URL( "#paint" )', "url('#paint')"]) assert.deepEqual(userRaycastSVGPaint(source), { ref: 'paint', fallback: null })
  assert.deepEqual(userRaycastSVGPaint('url(#paint) red'), { ref: 'paint', fallback: '#ff0000ff' })
  assert.deepEqual(userRaycastSVGPaint('url(#paint) currentColor'), { ref: 'paint', fallback: 'currentColor' })
  assert.deepEqual(userRaycastSVGPaint('url(#paint) none'), { ref: 'paint', fallback: 'none' })
  assert.ok(Object.isFrozen(userRaycastSVGPaint('url(#paint) red')))
  for (const source of ['', 'url(https://example.invalid/p)', 'url(file:///p)', 'url(data:image/png;base64,AA==)', 'url(#paint) url(#other)', 'url(#paint) var(--color)', 'var(--color)', 'red!important', 'url(#paint) garbage', `url(#${'a'.repeat(129)})`, 'url("#paint\')', 'url(#paint:other)', 'r'.repeat(4097)]) assert.equal(userRaycastSVGPaint(source), undefined, source.slice(0, 80))
})
