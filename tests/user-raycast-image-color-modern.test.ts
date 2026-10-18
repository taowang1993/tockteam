import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { userRaycastImageColor } from '../src/user-raycast-image-color.ts'

// Resolve through the installed workbench jsdom, keeping this conversion oracle test-only.
const workbenchRequire = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const jsdomPath = workbenchRequire.resolve('jsdom')
const cssColorPath = createRequire(jsdomPath).resolve('@asamuzakjp/css-color')
const { convert } = await import(pathToFileURL(cssColorPath).href) as {
  convert: { colorToHex(value: string, options: { alpha: boolean }): string | null }
}

const context = Object.freeze({ mode: 'light' as const, primary: '#202020', secondary: '#606060', background: '#ffffff' })
const samples = [
  // Modern RGB channels: mixed numbers and percentages, exponent notation, and none.
  'rgb(10 20% 30 / 0.5)', 'rgb(1e2 2e1 3e0 / 1e-1)', 'rgb(10% 20 30%)',
  'rgb(none 50% 0 / none)', 'rgb(1e2% 2e1% 3e0%)', 'rgb(0 0 0 / 25%)',
  // HSL hue units and modern space/slash syntax.
  'hsl(120 100% 50%)', 'hsl(.5turn 100% 50% / .25)', 'hsl(200grad 80% 40%)',
  'hsl(3.141592653589793rad 100% 50% / 75%)', 'hsl(none 0% 50%)', 'hsl(30 20% 90% / none)',
  // HWB, including normalization when whiteness plus blackness exceeds 100%.
  'hwb(0 0% 0%)', 'hwb(120 20% 30% / .4)', 'hwb(240 80% 50%)', 'hwb(1turn 10% 20% / 25%)',
  'hwb(200grad 0% 100%)', 'hwb(none 25% 25% / none)',
  // CIE Lab/LCH, including percentage axes, alpha and missing components.
  'lab(50% 0 0)', 'lab(75% 20% -30% / .5)', 'lab(100% 0 0)', 'lab(0% 0 0 / 25%)',
  'lab(50 none 20)', 'lch(50% 40 30)', 'lch(60% 40% 1turn / .25)',
  'lch(50% none 120deg)', 'lch(0% 0 0)', 'lch(100% 0 0 / none)',
  // OKLab/OKLCH number and percentage axes, polar hue units, alpha and none.
  'oklab(0.5 0 0)', 'oklab(75% 20% -30% / .5)', 'oklab(100% 0 0)', 'oklab(0% 0 0 / 25%)',
  'oklab(50% none 20%)', 'oklch(50% 0.1 30)', 'oklch(60% 20% .5turn / .25)',
  'oklch(50% none 200grad)', 'oklch(0% 0 0)', 'oklch(100% 0 0 / none)',
] as const

function channels(hex: string): number[] {
  assert.match(hex, /^#[\da-f]{6}(?:[\da-f]{2})?$/iu)
  const canonical = hex.length === 7 ? `${hex}ff` : hex
  return canonical.match(/[0-9a-f]{2}/giu)!.map(byte => Number.parseInt(byte, 16))
}

test('image tint accepts the admitted modern CSS literal families and matches independent sRGB conversion', () => {
  assert.equal(samples.length, 38)
  for (const input of samples) {
    const expected = convert.colorToHex(input, { alpha: true })
    assert.ok(expected, `oracle must support corpus value ${input}`)
    const actual = userRaycastImageColor({ light: input, dark: input, adjustContrast: false }, context)!
    const expectedBytes = channels(expected)
    const actualBytes = channels(actual)
    assert.equal(actualBytes.length, 4, input)
    assert.equal(expectedBytes.length, 4, input)
    for (let index = 0; index < 4; index++) {
      assert.ok(Math.abs(actualBytes[index]! - expectedBytes[index]!) <= (index === 3 ? 0 : 1),
        `${input}: channel ${index}, expected ${expected}, got ${actual}`)
    }
  }
})

test('modern color endpoints preserve canonical neutral and finite values', () => {
  for (const [input, expected] of [
    ['lab(0% 0 0)', '#000000ff'], ['lab(100% 0 0)', '#ffffffff'],
    ['oklab(0% 0 0)', '#000000ff'], ['oklab(100% 0 0)', '#ffffffff'],
    ['oklch(0% 0 0)', '#000000ff'], ['oklch(100% 0 0)', '#ffffffff'],
    ['rgb(1e-9999 2 3)', '#000203ff'],
    ['rgb(1\n2\t3 / 50%)', '#01020380'],
  ] as const) {
    assert.equal(channels(convert.colorToHex(input, { alpha: true })!).join(','), channels(expected).join(','), `oracle endpoint ${input}`)
    assert.equal(userRaycastImageColor({ light: input, dark: input, adjustContrast: false }, context), expected, input)
  }
})

test('HSL and HWB retain out-of-reference-range components until conversion and final sRGB clipping', () => {
  // CSS Color 4 sections 7-8: the test reference clamps these inputs too early.
  for (const [input, expected] of [
    ['hsl(0 150% 25%)', '#9f0000ff'], ['hsl(0 150% 150%)', '#bfffffff'],
    ['hsl(0 150% -50%)', '#004040ff'], ['hsl(120 -50% 25%)', '#404040ff'],
    ['hwb(0 50% 150%)', '#404040ff'], ['hwb(0 150% 50%)', '#bfbfbfff'],
    ['hwb(30 -25% 0%)', '#ff6000ff'], ['hwb(180 0 -20)', '#00ffffff'],
  ] as const) assert.equal(userRaycastImageColor({ light: input, dark: input, adjustContrast: false }, context), expected, input)
})

test('modern-color parser rejects malformed legacy, non-finite, extreme and out-of-scope syntax', () => {
  for (const input of [
    'rgb(1. 2 3)', 'lab(1. 0 0)', 'rgb(\u00a01 2 3)', 'rgb(1 2 3\u00a0)', 'rgb(1,\u00a02,3)',
    'rgb(1 2 3 /\u00a00.5)', '\u00a0rgb(1 2 3)', 'rgb(1 2 3)\u00a0',
    'rgb(1,\n2 3)', 'rgb(1, 2 3)', 'rgb(1 2 3, .5)', 'rgb(1 2 3 / .5 1)', 'rgb(1e999 2 3)',
    'hsl(1e999 50% 50%)', 'lab(50% 1e999 0)', 'lab(50% 1e200 0)', 'oklch(50% 0.1 30deg / 1e999)',
    'lab(50% 1deg 0)', 'rgb(-1e999 2 3)', 'color(display-p3 1 0 0)',
    'rgb(from red r g b)', 'rgb(calc(1 + 2) 0 0)', 'lab(50% calc(1 + 2) 0)',
  ]) {
    assert.throws(() => userRaycastImageColor({ light: input, dark: input, adjustContrast: false }, context), /invalid/iu, input)
  }
})
