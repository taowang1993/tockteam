import assert from 'node:assert/strict'
import { test } from 'node:test'
import { userRaycastImageColor, userRaycastImagePalette, type UserRaycastImageColorContext } from '../src/user-raycast-image-color.ts'
import { USER_RAYCAST_SVG_COLOR_NAMES } from '../src/user-raycast-svg-palette.ts'
import { userRaycastImageThemePalette, userRaycastImageTint } from '../src/user-raycast-image-tint.ts'
import { launcherOriginalThemeTokens } from '../src/launcher-theme.ts'
import { TOCKTEAM_SKINS } from '../plugins/skins/src/skins.ts'

const cases = [
  ...(['light', 'dark'] as const).map(mode => ({ mode, skinId: null, tokens: launcherOriginalThemeTokens(mode) })),
  ...TOCKTEAM_SKINS.flatMap(skin => (['light', 'dark'] as const).map(mode => ({ mode, skinId: skin.id, tokens: skin.palettes[mode].tokens }))),
]

const contextFor = (mode: 'light' | 'dark', tokens: Record<string, string>): UserRaycastImageColorContext => ({
  mode,
  primary: tokens['--dsw-alias-label-primary']!,
  secondary: tokens['--dsw-alias-label-secondary']!,
  background: tokens['--dsw-alias-bg-overlay']!,
})

test('pure color core matches Host tint results and returns the nine-token palette for every captured theme', () => {
  for (const { mode, skinId, tokens } of cases) {
    const context = contextFor(mode, tokens)
    const theme = { mode, skinId, revision: 1 } as const
    const palette = userRaycastImagePalette(context)
    const themePalette = userRaycastImageThemePalette(theme)
    assert.deepEqual(Object.keys(palette).sort(), [...USER_RAYCAST_SVG_COLOR_NAMES].sort())
    assert.ok(Object.isFrozen(palette))
    assert.deepEqual(palette, themePalette)
    for (const name of USER_RAYCAST_SVG_COLOR_NAMES) {
      assert.equal(palette[name], userRaycastImageTint(name === 'raycast-primary-text' ? 'PrimaryText' : name === 'raycast-secondary-text' ? 'SecondaryText' : name, theme))
    }
    for (const value of ['red', 'raycast-primary-text', 'raycast-secondary-text', 'transparent', { light: '#f008', dark: 'hsl(120 100% 50%)', adjustContrast: false }]) {
      assert.equal(userRaycastImageColor(value as never, context), userRaycastImageTint(value as never, theme), `${skinId ?? 'original'}:${mode}`)
    }
  }
})

test('documented SDK Color.Raw examples resolve consistently in pure and Host tint paths', () => {
  // Verbatim Color.Raw examples from the pinned Raycast API 2.0.3 declaration, lines 1456–1465.
  // The HSL value converts to sRGB (67.32, 89.76, 100.98), rounded to #435a65; alpha .2 rounds to 0x33.
  const examples = [
    ['#FF0000', '#ff0000ff'],
    ['#F00', '#ff0000ff'],
    ['rgb(255, 0, 0)', '#ff0000ff'],
    ['rgb(255, 0, 0, 1.0)', '#ff0000ff'],
    ['hsla(200, 20%, 33%, 0.2)', '#435a6533'],
    ['red', '#ff0000ff'],
  ] as const

  for (const [raw, canonical] of examples) {
    for (const { mode, skinId, tokens } of cases) {
      const context = contextFor(mode, tokens)
      const theme = { mode, skinId, revision: 1 } as const
      const dynamic = { light: raw, dark: raw, adjustContrast: false }
      assert.equal(userRaycastImageColor(dynamic, context), canonical, `${raw}:${skinId ?? 'original'}:${mode}`)
      assert.equal(userRaycastImageTint(dynamic, theme), canonical, `${raw}:${skinId ?? 'original'}:${mode}`)
      assert.equal(userRaycastImageColor(raw, context), userRaycastImageColor(canonical, context), `${raw}:pure default contrast`)
      assert.equal(userRaycastImageTint(raw, theme), userRaycastImageTint(canonical, theme), `${raw}:Host default contrast`)
    }
  }

  const light = { mode: 'light', skinId: null, revision: 1 } as const
  const dark = { mode: 'dark', skinId: null, revision: 1 } as const
  const contextLight = contextFor('light', launcherOriginalThemeTokens('light'))
  const contextDark = contextFor('dark', launcherOriginalThemeTokens('dark'))
  const dynamic = { light: '#F00', dark: 'rgb(0, 0, 255)', adjustContrast: false }
  assert.equal(userRaycastImageColor(dynamic, contextLight), '#ff0000ff')
  assert.equal(userRaycastImageColor(dynamic, contextDark), '#0000ffff')
  assert.equal(userRaycastImageTint(dynamic, light), '#ff0000ff')
  assert.equal(userRaycastImageTint(dynamic, dark), '#0000ffff')
})

test('pure color core snapshots only plain data context fields and requires an opaque background', () => {
  const valid = { mode: 'light', primary: '#111', secondary: '#555', background: '#fff' } as const
  let getterRead = false
  const getterContext = Object.defineProperty({ ...valid }, 'primary', { enumerable: true, get() { getterRead = true; return '#111' } })
  assert.throws(() => userRaycastImageColor('red', getterContext as never), /invalid/iu)
  assert.equal(getterRead, false)
  assert.throws(() => userRaycastImageColor('red', { ...valid, extra: true } as never), /invalid/iu)
  assert.throws(() => userRaycastImageColor('red', { ...valid, background: '#fff8' }), /invalid/iu)
  assert.throws(() => userRaycastImageColor('red', { ...valid, primary: 'x'.repeat(257) }), /invalid/iu)
  assert.throws(() => userRaycastImageColor('red', { ...valid, secondary: 'not-a-color' }), /invalid/iu)
  assert.throws(() => userRaycastImageColor('red', Object.assign(Object.create({ inherited: true }), valid) as never), /invalid/iu)
  assert.equal(userRaycastImageColor(null, null as never), undefined)
  assert.equal(userRaycastImageColor(undefined, null as never), undefined)
})
