import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { isUserRaycastEmptyViewProjection, projectUserRaycastEmptyView } from '../src/user-raycast-empty-view.ts'

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='

test('EmptyView projects only literal metadata and a snapshot of shared artwork', () => {
  const sources = { light: png, dark: '🌱' }
  const projected = projectUserRaycastEmptyView({ title: '<No Results>', description: 'Choose another search.', icon: { source: sources, mask: 'circle', tintColor: { light: 'raycast-red', dark: 'raycast-blue' } }, actions: () => {}, extra: 'discard' })
  sources.dark = 'Changed'
  assert.equal(projected.title, '<No Results>'); assert.equal(projected.description, 'Choose another search.')
  assert.equal(projected.iconLight, png); assert.equal(projected.iconDark, '🌱'); assert.equal(projected.iconMask, 'circle')
  assert.equal(projected.iconTintLight, 'raycast-red'); assert.equal(projected.iconTintDark, 'raycast-blue')
  assert.equal(Object.hasOwn(projected, 'actions'), false); assert.equal(Object.hasOwn(projected, 'extra'), false)
  assert.deepEqual(projectUserRaycastEmptyView({ icon: null }), {})
  assert.deepEqual(projectUserRaycastEmptyView({ title: '', description: undefined, icon: undefined }), { title: '' })
  for (const value of [null, false, {}, 'é'.repeat(8193)]) assert.throws(() => projectUserRaycastEmptyView({ title: value, icon: null }))
  assert.equal(projectUserRaycastEmptyView({ description: 'é'.repeat(8192) }).description, 'é'.repeat(8192))
})

test('EmptyView packets reject extra capabilities and accessor metadata without reading it', () => {
  const valid = { title: 'Empty', description: 'Try Again', iconLight: png, iconDark: png, iconRenderingLight: 'template', iconRenderingDark: 'template' }
  assert.equal(isUserRaycastEmptyViewProjection(valid), true)
  assert.equal(isUserRaycastEmptyViewProjection({}), true)
  let reads = 0
  const getter = Object.defineProperty({}, 'title', { enumerable: true, get: () => { reads++; return 'Empty' } })
  for (const invalid of [
    null, [], new (class { title = 'Empty' })(), getter,
    Object.defineProperty({}, 'title', { value: 'Empty', enumerable: false }), { [Symbol('hidden')]: true },
    { ...valid, title: false }, { ...valid, description: null }, { ...valid, title: 'é'.repeat(8193) },
    { ...valid, actionEventId: 'forged' }, { ...valid, onAction: 'forged' }, { ...valid, extra: true },
    { title: 'Empty', iconLight: png }, { ...valid, iconRenderingLight: 'untrusted' },
  ]) assert.equal(isUserRaycastEmptyViewProjection(invalid), false)
  assert.equal(reads, 0)
})

test('the browser EmptyView contract excludes Host readers and artwork metadata', async () => {
  const require = createRequire(import.meta.url), esbuild = require('esbuild')
  try {
    const result = await esbuild.build({ entryPoints: [resolve('src/user-raycast-empty-view.ts'), resolve('src/user-raycast-empty-view-renderer.ts')], outdir: 'unused', platform: 'browser', format: 'esm', bundle: true, write: false, metafile: true })
    const inputs = Object.keys(result.metafile.inputs)
    for (const forbidden of ['user-raycast-image-assets.ts', 'user-raycast-image-constants.ts', 'user-raycast-image-tint.ts', 'user-raycast-builtin-image-data.ts']) assert.equal(inputs.some(path => path.endsWith(forbidden)), false, forbidden)
    assert.deepEqual(Object.values(result.metafile.outputs).flatMap((output: any) => output.imports.filter((entry: any) => entry.external)), [])
  } finally { esbuild.stop() }
})
