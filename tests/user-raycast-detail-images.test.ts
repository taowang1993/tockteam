import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build, stop } from 'esbuild'
import {
  isUserRaycastDetailMetadataProjection,
  projectUserRaycastDetailLabel,
  projectUserRaycastDetailTag,
} from '../src/user-raycast-detail-metadata.ts'

const colors = ['raycast-blue', 'raycast-green', 'raycast-magenta', 'raycast-orange', 'raycast-purple', 'raycast-red', 'raycast-yellow', 'raycast-primary-text', 'raycast-secondary-text']
const pixel = `data:image/png;base64,${Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64').toString('base64')}`

test('Detail labels snapshot title, wrapped text color, and the shared ImageLike packet', () => {
  const text = { value: '<b>Literal text</b>', color: 'raycast-red' }
  const source = { source: { light: 'label.png', dark: 'label-dark.png' }, fallback: 'fallback.png', mask: 'circle', tintColor: 'raycast-blue' }
  const input = { title: 'Image Label', text, icon: source }
  const result = projectUserRaycastDetailLabel(input)
  text.value = 'mutated'; text.color = 'raycast-green'; source.source.light = 'changed.png'; input.title = 'changed'
  assert.deepEqual(result, {
    title: 'Image Label', text: '<b>Literal text</b>', colorLight: 'raycast-red', colorDark: 'raycast-red', colorAdjustContrast: true,
    iconLight: 'label.png', iconDark: 'label-dark.png', iconDarkExplicit: true, iconFallbackLight: 'fallback.png', iconFallbackDark: 'fallback.png',
    iconMask: 'circle', iconTintLight: 'raycast-blue', iconTintDark: 'raycast-blue', iconTintAdjustContrast: true,
  })
  assert.equal(Object.isFrozen(result), true)
  assert.ok(Object.values(result).every(value => typeof value === 'string' || typeof value === 'boolean'))
})

test('Detail labels preserve existing plain string grammar and default missing text to empty', () => {
  const legacyString = `\0${'x'.repeat(16380)}\ud800`
  assert.equal(Buffer.byteLength(legacyString) <= 16_384, true)
  assert.deepEqual(projectUserRaycastDetailLabel({ title: legacyString }), { title: legacyString, text: '' })
  assert.deepEqual(projectUserRaycastDetailLabel({ title: 'Plain', text: legacyString }), { title: 'Plain', text: legacyString })
  assert.throws(() => projectUserRaycastDetailLabel({ title: 'x'.repeat(16_385) }), /invalid/iu)
  assert.throws(() => projectUserRaycastDetailLabel({ title: 'Title', text: 'x'.repeat(16_385) }), /invalid/iu)
})

test('Detail label wrappers accept only exact plain data records and enum text colors', () => {
  for (const color of colors) {
    const projected = projectUserRaycastDetailLabel({ title: 'Color', text: { value: 'Colored', color } })
    assert.equal(projected.colorLight, color); assert.equal(projected.colorDark, color); assert.equal(projected.colorAdjustContrast, true)
  }
  assert.deepEqual(projectUserRaycastDetailLabel({ title: 'Null color', text: { value: 'Text', color: null } }), { title: 'Null color', text: 'Text' })
  assert.deepEqual(projectUserRaycastDetailLabel({ title: 'Null prototype', text: Object.assign(Object.create(null), { value: 'Text', color: 'raycast-blue' }) }), {
    title: 'Null prototype', text: 'Text', colorLight: 'raycast-blue', colorDark: 'raycast-blue', colorAdjustContrast: true,
  })
  let reads = 0
  const getter = Object.defineProperty({}, 'value', { enumerable: true, get() { reads++; return 'unsafe' } })
  const invalid: unknown[] = [
    { title: 'Missing wrapper value', text: { color: 'raycast-red' } },
    { title: 'Extra wrapper field', text: { value: 'x', extra: true } },
    { title: 'Invalid enum', text: { value: 'x', color: '#123456' } },
    { title: 'Legacy tint alias is not an enum', text: { value: 'x', color: 'PrimaryText' } },
    { title: 'Text is not a string', text: { value: 7 } },
    { title: 'Getter wrapper', text: getter },
    { title: 'Hidden wrapper field', text: Object.defineProperty({ value: 'x' }, 'color', { value: 'raycast-red' }) },
    { title: 'Symbol wrapper field', text: { value: 'x', [Symbol('hidden')]: true } },
    { title: 'Class wrapper', text: new (class TextWrapper { value = 'x' })() },
  ]
  for (const value of invalid) assert.throws(() => projectUserRaycastDetailLabel(value as Record<string, unknown>), /invalid/iu)
  assert.equal(reads, 0, 'A wrapper getter is rejected without invocation')
})

test('the metadata browser helper excludes icon metadata and Host image/resource code', async () => {
  try {
    const result = await build({ absWorkingDir: fileURLToPath(new URL('../', import.meta.url)), entryPoints: ['src/user-raycast-detail-metadata-renderer.ts'],
      bundle: true, format: 'esm', platform: 'browser', target: 'es2022', minify: true, metafile: true, write: false, logLevel: 'silent' })
    const inputs = Object.keys(result.metafile!.inputs)
    for (const path of ['src/user-raycast-image-constants.ts', 'src/user-raycast-image-assets.ts', 'src/user-raycast-image-tint.ts', 'src/user-raycast-builtin-image-data.ts']) {
      assert.equal(inputs.includes(path), false, `The browser metadata helper must not bundle ${path}`)
    }
    assert.deepEqual(Object.values(result.metafile!.outputs).flatMap(output => output.imports.filter(entry => entry.external)), [])
  } finally { stop() }
})

test('Detail tags snapshot optional text, icon, ColorLike, and no callback data', () => {
  const color = { light: 'raycast-red', dark: 'raycast-blue', adjustContrast: false }
  const image = { source: 'tag.png', mask: 'roundedRectangle' }
  const onAction = () => { throw new Error('Projection must not invoke callbacks') }
  const result = projectUserRaycastDetailTag({ text: 'Tag text', icon: image, color, onAction })
  color.light = 'raycast-green'; image.source = 'changed.png'
  assert.deepEqual(result, {
    text: 'Tag text', colorLight: 'raycast-red', colorDark: 'raycast-blue', colorAdjustContrast: false,
    iconLight: 'tag.png', iconDark: 'tag.png', iconMask: 'roundedRectangle',
  })
  assert.equal(Object.isFrozen(result), true)
  assert.equal(Object.hasOwn(result, 'onAction'), false)
  assert.deepEqual(projectUserRaycastDetailTag({ text: 'Raw CSS', color: '#345678' }), {
    text: 'Raw CSS', colorLight: '#345678', colorDark: '#345678', colorAdjustContrast: true,
  })
  assert.deepEqual(projectUserRaycastDetailTag({ text: 'Nullable values', icon: null, color: null }), { text: 'Nullable values' })
  const iconOnly = projectUserRaycastDetailTag({ icon: 'Star' })
  assert.equal(iconOnly.text, undefined); assert.equal(iconOnly.iconLight, 'Star'); assert.equal(iconOnly.iconDark, 'Star')
})

test('Detail tag records enforce exact data fields, optional text/icon requirement, and safe colors', () => {
  assert.throws(() => projectUserRaycastDetailTag({}), /invalid/iu)
  for (const invalid of [
    { text: null }, { text: 7 }, { text: 'x', color: { light: 'raycast-red', extra: true } },
    { text: 'x', color: { light: 'raycast-red', dark: 'raycast-blue', adjustContrast: 'false' } },
    { icon: { source: 'tag.png', unknown: true } },
    { icon: 'Star', color: 'url(javascript:alert(1))' },
  ]) assert.throws(() => projectUserRaycastDetailTag(invalid), /invalid/iu)
})

test('Detail metadata validator accepts closed label/tag packets including a current action handle', () => {
  assert.equal(isUserRaycastDetailMetadataProjection('label', { title: 'Label', text: 'text' }), true)
  assert.equal(isUserRaycastDetailMetadataProjection('label', { title: 'Label', text: 'text', iconLight: pixel, iconDark: pixel, colorLight: 'raycast-red', colorDark: 'raycast-red', colorAdjustContrast: true }), true)
  assert.equal(isUserRaycastDetailMetadataProjection('tag', { text: 'Tag', actionEventId: 'action-0' }), true)
  assert.equal(isUserRaycastDetailMetadataProjection('tag', { iconLight: pixel, iconDark: pixel, actionEventId: 'action-12' }), true)
  assert.equal(isUserRaycastDetailMetadataProjection('tag', { iconLight: pixel, iconDark: pixel, iconRenderingLight: 'template' }), true)
  for (const [kind, props] of [
    ['label', { text: 'Missing title' }], ['label', { title: 'Label', icon: { source: 'raw.png' } }],
    ['label', { title: 'Label', text: 'text', onAction() {} }], ['tag', {}], ['tag', { text: 'x', actionEventId: 'action-00' }],
    ['label', { title: 'Label', colorLight: '#f00', colorDark: '#f00', colorAdjustContrast: true }],
    ['label', { title: 'Label', colorLight: 'raycast-red', colorDark: 'raycast-blue', colorAdjustContrast: true }],
    ['tag', { text: 'x', actionEventId: 'forged' }], ['tag', { text: 'x', color: 'raycast-red' }],
    ['tag', { text: 'x', iconLight: pixel }], ['tag', { text: 'x', unknown: true }],
  ] as const) assert.equal(isUserRaycastDetailMetadataProjection(kind, props), false, `${kind}: ${JSON.stringify(props)}`)
})
