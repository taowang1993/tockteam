import assert from 'node:assert/strict'
import { test } from 'node:test'
import { userRaycastSVGFontFamily, userRaycastSVGFontSize, userRaycastSVGFontWeight } from '../src/user-raycast-svg-font-values.ts'

test('SVG font families preserve quoted names and normalize bounded literal lists', () => {
  for (const [source, expected] of [
    ['Arial, "Times, New Roman", \'Emoji 😀\'', [{ kind: 'family', name: 'Arial' }, { kind: 'family', name: 'Times, New Roman' }, { kind: 'family', name: 'Emoji 😀' }]],
    ['  Arial\t  Black , serif ', [{ kind: 'family', name: 'Arial Black' }, { kind: 'generic', name: 'serif' }]],
    ['"inherit", ""', [{ kind: 'family', name: 'inherit' }, { kind: 'family', name: '' }]],
    ['Noto 日本語', [{ kind: 'family', name: 'Noto 日本語' }]],
  ] as const) {
    const actual = userRaycastSVGFontFamily(source)
    assert.deepEqual(actual, expected, source)
    assert.ok(Object.isFrozen(actual))
    assert.ok(actual.every(Object.isFrozen))
  }
})

test('SVG font families reject malformed, dynamic, oversized, and cascade values', () => {
  for (const source of [
    '', 'Arial,', ',Arial', 'Arial,,serif', '"unfinished', '"Arial" Black', 'A\\ B',
    'url(font.woff2)', 'var(--font)', 'calc(1px)', 'inherit', 'INITIAL', 'revert-layer', 'default',
    '"line\nbreak"', '"control\u0001"', 'x'.repeat(4097), Array(17).fill('A').join(','), '😀'.repeat(65),
  ]) assert.equal(userRaycastSVGFontFamily(source), undefined, source.slice(0, 80))
})

test('SVG font sizes accept nonnegative literal lengths and case-insensitive size keywords', () => {
  for (const [source, expected] of [
    ['2.5em', [2.5, 'em']], ['25%', [25, '%']], ['.5ex', [.5, 'ex']], ['1in', [96, 'px']],
    [' X-Large ', 'x-large'], ['XXX-LARGE', 'xxx-large'], ['smaller', 'smaller'], ['LARGER', 'larger'],
  ] as const) assert.deepEqual(userRaycastSVGFontSize(source), expected, source)
  for (const source of ['-1px', '-.5em', 'NaN', 'normal', 'var(--size)', 'calc(1px)', '1e999px', '1'.repeat(4097)]) assert.equal(userRaycastSVGFontSize(source), undefined, source.slice(0, 80))
})

test('SVG font weights accept bounded numeric values and named keywords', () => {
  for (const [source, expected] of [
    ['1', 1], ['350.5', 350.5], ['1e3', 1000], ['NORMAL', 'normal'], ['BOLD', 'bold'], ['Bolder', 'bolder'], ['LIGHTER', 'lighter'],
  ] as const) assert.equal(userRaycastSVGFontWeight(source), expected, source)
  for (const source of ['0', '1000.1', '-1', '0x3e8', 'Infinity', '1px', 'var(--weight)', 'bold!important', '1'.repeat(4097)]) assert.equal(userRaycastSVGFontWeight(source), undefined, source.slice(0, 80))
})

test('SVG font normalization distinguishes generic families from quoted literal font names', () => {
  assert.deepEqual(userRaycastSVGFontFamily('"serif", SERIF, Arial'), [
    { kind: 'family', name: 'serif' }, { kind: 'generic', name: 'serif' }, { kind: 'family', name: 'Arial' },
  ])
  for (const source of ['Arial inherit', 'Serif Example', 'Foo DEFAULT']) assert.equal(userRaycastSVGFontFamily(source), undefined, source)
})

test('SVG font names retain the existing emoji artwork font fallback chain', () => {
  assert.deepEqual(userRaycastSVGFontFamily('Apple Color Emoji, Segoe UI Emoji, sans-serif'), [
    { kind: 'family', name: 'Apple Color Emoji' }, { kind: 'family', name: 'Segoe UI Emoji' }, { kind: 'generic', name: 'sans-serif' },
  ])
})
