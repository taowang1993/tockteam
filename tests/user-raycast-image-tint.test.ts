import assert from 'node:assert/strict'
import { test } from 'node:test'
import { userRaycastImageTint } from '../src/user-raycast-image-tint.ts'
import { launcherOriginalThemeTokens, type LauncherThemeProjection } from '../src/launcher-theme.ts'
import { TOCKTEAM_SKINS } from '../plugins/skins/src/skins.ts'

const paletteCases = [
  ...(['light', 'dark'] as const).map(mode => ({ theme: { mode, skinId: null, revision: 1 } as const, tokens: launcherOriginalThemeTokens(mode) })),
  ...TOCKTEAM_SKINS.flatMap(skin => (['light', 'dark'] as const).map(mode => ({
    theme: { mode, skinId: skin.id, revision: 1 } as const,
    tokens: skin.palettes[mode].tokens,
  }))),
]

const channels = (hex: string): [number, number, number, number] => {
  assert.match(hex, /^#[\da-f]{8}$/iu)
  return [1, 3, 5, 7].map(index => Number.parseInt(hex.slice(index, index + 2), 16) / 255) as [number, number, number, number]
}
const linear = (value: number): number => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
const luminance = (rgb: readonly number[]): number => 0.2126 * linear(rgb[0]!) + 0.7152 * linear(rgb[1]!) + 0.0722 * linear(rgb[2]!)
const composited = (front: readonly number[], background: readonly number[]): number[] => front.slice(0, 3).map((channel, index) => channel * front[3]! + background[index]! * (1 - front[3]!))
const contrast = (one: readonly number[], two: readonly number[]): number => {
  const left = luminance(one), right = luminance(two)
  return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05)
}
const hexRGB = (hex: string): number[] => [1, 3, 5].map(index => Number.parseInt(hex.slice(index, index + 2), 16) / 255)

test('automatic tint contrast stays at least 3:1 on the selected card surface across all eight palettes', () => {
  for (const { theme, tokens } of paletteCases) {
    const result = userRaycastImageTint('red', theme as LauncherThemeProjection)
    assert.match(result!, /^#[\da-f]{8}$/iu)
    const background = hexRGB(tokens['--dsw-alias-bg-overlay']!)
    const visibleTint = composited(channels(result!), background)
    assert.ok(contrast(visibleTint, background) >= 2.99, `${theme.skinId ?? 'original'}:${theme.mode}: ${result}`)
  }
})

test('dynamic theme selection, built-in text aliases, and explicit no-adjust colors canonicalize', () => {
  const light = { mode: 'light', skinId: null, revision: 1 } as const
  const dark = { mode: 'dark', skinId: null, revision: 1 } as const
  assert.equal(userRaycastImageTint({ light: '#f008', dark: '#1234', adjustContrast: false }, light), '#ff000088')
  assert.equal(userRaycastImageTint({ light: '#f008', dark: '#1234', adjustContrast: false }, dark), '#11223344')
  assert.equal(userRaycastImageTint('#f008', light), userRaycastImageTint({ light: '#f008', dark: '#00f' }, light))
  assert.equal(userRaycastImageTint(undefined, light), undefined)
  assert.equal(userRaycastImageTint(null, dark), undefined)
  assert.equal(userRaycastImageTint({ light: '#f008', dark: '#1234', adjustContrast: null }, light), userRaycastImageTint('#f008', light))
  assert.equal(userRaycastImageTint({ light: '#f008', dark: '#1234', adjustContrast: true }, dark), userRaycastImageTint('#1234', dark))

  for (const [input, expected] of [
    ['#abc', '#aabbccff'], ['#abcd', '#aabbccdd'], ['#AABBCCDD', '#aabbccdd'],
    ['rgb(255 0 0 / 50%)', '#ff000080'], ['rgb(255, 0, 0)', '#ff0000ff'], ['rgba(100%,0%,0%,50%)', '#ff000080'],
    ['hsl(120 100% 50%)', '#00ff00ff'], ['hsl(120, 100%, 50%)', '#00ff00ff'], ['hsla(240,100%,50%,0.25)', '#0000ff40'],
    ['rebeccapurple', '#663399ff'], ['transparent', '#00000000'], ['rgb(1 2 3 / 2)', '#010203ff'],
  ] as const) assert.equal(userRaycastImageTint({ light: input, dark: input, adjustContrast: false }, light), expected, input)

  for (const { theme, tokens } of paletteCases) {
    const background = hexRGB(tokens['--dsw-alias-bg-overlay']!)
    for (const builtin of ['raycast-blue', 'raycast-green', 'raycast-magenta', 'raycast-orange', 'raycast-purple', 'raycast-red', 'raycast-yellow', 'PrimaryText', 'SecondaryText']) {
      const result = userRaycastImageTint(builtin, theme as LauncherThemeProjection)
      assert.match(result!, /^#[\da-f]{8}$/iu, builtin)
      assert.ok(contrast(composited(channels(result!), background), background) >= 2.99, `${theme.skinId ?? 'original'}:${theme.mode}:${builtin}`)
    }
  }
})

test('transparent tint stays transparent and alpha is not reduced while automatic contrast adjusts', () => {
  for (const { theme, tokens } of paletteCases) {
    assert.equal(userRaycastImageTint('transparent', theme as LauncherThemeProjection), '#00000000')
    const original = { light: 'rgba(255 0 0 / 20%)', dark: 'rgba(255 0 0 / 20%)' }
    const output = userRaycastImageTint(original, theme as LauncherThemeProjection)!
    const alphaIn = Math.round(0.2 * 255)
    const alphaOut = channels(output)[3] * 255
    assert.ok(alphaOut >= alphaIn - 1, `${theme.skinId ?? 'original'}:${theme.mode}: alpha ${alphaOut}`)
    const background = hexRGB(tokens['--dsw-alias-bg-overlay']!)
    assert.ok(contrast(composited(channels(output), background), background) >= 2.99, `${theme.skinId ?? 'original'}:${theme.mode}`)
  }
})

test('raw CSS keywords and function names accept ASCII case without changing canonical colors', () => {
  const theme = { mode: 'dark', skinId: null, revision: 1 } as const
  for (const [input, expected] of [
    [' RED ', '#ff0000ff'], ['RGB(255, 0, 0)', '#ff0000ff'], ['HSL(120, 100%, 50%)', '#00ff00ff'], ['TrAnSpArEnT', '#00000000'],
  ] as const) assert.equal(userRaycastImageTint({ light: input, dark: input, adjustContrast: false }, theme), expected, input)
})

test('tint parsing rejects resource expressions, declarations, markup, malformed and oversized values', () => {
  const theme = { mode: 'light', skinId: null, revision: 1 } as const
  for (const tint of [
    'url(https://example.invalid/a)', 'var(--secret)', 'color: red', '<svg/>', 'rgb(NaN 0 0)', 'rgb(1 2 / 3)', '#12', 'not a color', 'x'.repeat(300),
    { light: '#000', dark: 'url(http://example.invalid)' }, { light: '#000', dark: 'rgb(1 2 / 3)' }, { light: '#000', dark: '#fff', extra: true },
  ]) assert.throws(() => userRaycastImageTint(tint as never, theme), /invalid|color|tint/iu, JSON.stringify(tint))
})
