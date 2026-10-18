import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build, stop } from 'esbuild'
import { isUserRaycastDropdownItemProjection } from '../src/user-raycast-dropdown-item.ts'

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='

test('collection choice packets retain existing labels, search terms and shared image grammar', () => {
  const legacy = `\0${'x'.repeat(16380)}\ud800`
  for (const props of [
    { value: '' }, { value: legacy, title: legacy }, { value: 'plain', title: '<b>Literal</b>', keywords: '["Section","Alias"]' },
    { value: 'icon', iconLight: png, iconDark: png, iconRenderingLight: 'template', iconMask: 'circle', iconTooltip: '<img>' },
    { value: 'colored', iconLight: png, iconDark: png, iconFallbackLight: png, iconFallbackDark: png, iconTintLight: 'raycast-red', iconTintDark: 'raycast-blue', iconTintAdjustContrast: false },
    Object.assign(Object.create(null), { value: 'plain' }),
  ]) assert.equal(isUserRaycastDropdownItemProjection(props), true)
})

test('collection choice packets reject incomplete, executable or open-ended fields', () => {
  let reads = 0
  const getter = Object.defineProperty({}, 'value', { enumerable: true, get() { reads++; return 'unsafe' } })
  for (const props of [
    null, [], { value: null }, { value: 7 }, { value: 'x'.repeat(16385) }, { value: 'x', title: null },
    { value: 'x', keywords: 'null' }, { value: 'x', keywords: '{}' }, { value: 'x', keywords: '[7]' },
    { value: 'x', keywords: JSON.stringify(Array(129).fill('word')) }, { value: 'x', keywords: '["unterminated' },
    { value: 'x', iconLight: png }, { value: 'x', iconTooltip: 'Orphan' }, { value: 'x', iconRenderingLight: 'template' },
    { value: 'x', iconLight: png, iconDark: png, iconMask: 'unknown' },
    { value: 'x', iconLight: png, iconDark: png, iconTintLight: 'raycast-red' },
    { value: 'x', iconLight: png, iconDark: png, iconTintLight: 'url(https://example.invalid)', iconTintDark: 'red', iconTintAdjustContrast: false },
    { value: 'x', actionEventId: 'action-0' }, { value: 'x', icon: png }, { value: 'x', extra: true },
    { value: 'x', [Symbol('hidden')]: true }, getter, new (class Choice { value = 'x' })(),
    Object.defineProperty({ value: 'x' }, 'title', { value: 'hidden' }),
  ]) assert.equal(isUserRaycastDropdownItemProjection(props), false)
  assert.equal(reads, 0, 'Projection admission must reject accessors before reading values')
})

test('the collection icon renderer excludes Host resources and icon metadata', async () => {
  try {
    const result = await build({ absWorkingDir: fileURLToPath(new URL('../', import.meta.url)), entryPoints: ['src/user-raycast-dropdown-icon-renderer.ts'],
      bundle: true, format: 'esm', platform: 'browser', target: 'es2022', minify: true, metafile: true, write: false, logLevel: 'silent' })
    const inputs = Object.keys(result.metafile!.inputs)
    for (const path of ['src/user-raycast-image-constants.ts', 'src/user-raycast-image-assets.ts', 'src/user-raycast-image-tint.ts', 'src/user-raycast-builtin-image-data.ts']) assert.equal(inputs.includes(path), false, path)
    assert.deepEqual(Object.values(result.metafile!.outputs).flatMap(output => output.imports.filter(entry => entry.external)), [])
  } finally { stop() }
})
