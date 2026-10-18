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
