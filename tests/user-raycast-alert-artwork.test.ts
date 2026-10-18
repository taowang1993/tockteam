import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { resolveUserRaycastAlertArtwork, snapshotUserRaycastAlertArtwork } from '../src/user-raycast-alert-artwork.ts'
import type { UserRaycastAlertIcon } from '../src/user-raycast-alert-contract.ts'
import { canonicalUserRaycastSVG } from '../src/user-raycast-svg.ts'
import { UserRaycastIcon } from '../src/user-raycast-image-constants.ts'
import { resolveUserRaycastImageAsset } from '../src/user-raycast-image-assets.ts'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
const pngData = `data:image/png;base64,${png.toString('base64')}`
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="#258754"/></svg>'
const svgData = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`

test('alert artwork snapshots strict data-only icon structure and preserves display transforms', () => {
  const icon = snapshotUserRaycastAlertArtwork({
    source: { light: pngData, dark: svgData }, fallback: { light: svgData, dark: pngData },
    mask: 'roundedRectangle', tintColor: { light: '#fff', dark: '#111', adjustContrast: null },
    sourceRendering: 'template', fallbackRendering: 'template',
  })
  assert.deepEqual(icon, {
    source: { light: pngData, dark: svgData }, fallback: { light: svgData, dark: pngData },
    mask: 'roundedRectangle', tintColor: { light: '#fff', dark: '#111', adjustContrast: null },
    sourceRendering: 'template', fallbackRendering: 'template',
  })
  assert.ok(Object.isFrozen(icon))
  assert.ok(typeof icon !== 'string' && 'source' in icon && Object.isFrozen(icon.source))
  assert.ok(typeof icon !== 'string' && 'fallback' in icon && typeof icon.fallback === 'object' && icon.fallback !== null && Object.isFrozen(icon.fallback))
  assert.ok(typeof icon !== 'string' && 'tintColor' in icon && typeof icon.tintColor === 'object' && icon.tintColor !== null && Object.isFrozen(icon.tintColor))
  assert.deepEqual(snapshotUserRaycastAlertArtwork({ source: pngData, fallback: null, mask: null, tintColor: null }), {
    source: pngData, fallback: null, mask: null, tintColor: null,
  })
  assert.equal(snapshotUserRaycastAlertArtwork(pngData), pngData)
})

test('source and fallback rendering markers are independently optional and preserve explicit null fields', () => {
  const sourceOnly = snapshotUserRaycastAlertArtwork({ source: pngData, sourceRendering: 'template' })
  assert.deepEqual(sourceOnly, { source: pngData, sourceRendering: 'template' })
  assert.ok(Object.isFrozen(sourceOnly))

  const fallbackOnly = snapshotUserRaycastAlertArtwork({ source: pngData, fallback: svgData, fallbackRendering: 'template' })
  assert.deepEqual(fallbackOnly, { source: pngData, fallback: svgData, fallbackRendering: 'template' })
  assert.ok(Object.isFrozen(fallbackOnly))

  const explicitNulls = snapshotUserRaycastAlertArtwork({ source: pngData, fallback: null, mask: null, tintColor: null, sourceRendering: 'template' })
  assert.deepEqual(explicitNulls, { source: pngData, fallback: null, mask: null, tintColor: null, sourceRendering: 'template' })
  assert.ok(Object.isFrozen(explicitNulls))
})

test('alert artwork snapshots reject file icons, named icons, paths, URLs, and malformed projections', () => {
  for (const icon of [
    { fileIcon: '/tmp/private.txt' }, { source: 'raycast-icon-name' }, { source: 'image.png' },
    { source: 'https://example.invalid/icon.png' }, { source: { light: pngData, dark: 'image.png' } },
    { source: pngData, fallback: { light: svgData, dark: 'file:///private/icon.png' } },
    { source: pngData, extra: true }, { source: pngData, mask: 'square' },
    { source: pngData, sourceRendering: 'bitmap' }, { source: pngData, sourceRendering: false },
    { source: pngData, sourceRendering: undefined }, { source: pngData, sourceRendering: null },
    { source: pngData, fallback: svgData, fallbackRendering: 'bitmap' }, { source: pngData, fallback: svgData, fallbackRendering: true },
    { source: pngData, fallbackRendering: 'template' }, { source: pngData, fallback: null, fallbackRendering: 'template' },
    { source: pngData, sourceRendering: 'template', extra: true },
  ]) assert.throws(() => snapshotUserRaycastAlertArtwork(icon), /alert icon|alert artwork|invalid/iu)
  let sourceGetterRead = false
  const sourceGetter = { source: pngData }
  Object.defineProperty(sourceGetter, 'sourceRendering', { enumerable: true, get() { sourceGetterRead = true; throw new Error('source marker getter ran') } })
  assert.throws(() => snapshotUserRaycastAlertArtwork(sourceGetter), /alert icon|alert artwork|invalid/iu)
  assert.equal(sourceGetterRead, false)
  let fallbackGetterRead = false
  const fallbackGetter = { source: pngData, fallback: svgData }
  Object.defineProperty(fallbackGetter, 'fallbackRendering', { enumerable: true, get() { fallbackGetterRead = true; throw new Error('fallback marker getter ran') } })
  assert.throws(() => snapshotUserRaycastAlertArtwork(fallbackGetter), /alert icon|alert artwork|invalid/iu)
  assert.equal(fallbackGetterRead, false)
  assert.throws(() => snapshotUserRaycastAlertArtwork(`data:image/png;base64,${'A'.repeat(100_000)}`), /alert icon|artwork|invalid/iu)
})

test('theme selection ignores the unused asset variant and keeps a valid primary when fallback is missing', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-alert-art-')), assets = join(root, 'assets')
  mkdirSync(assets)
  writeFileSync(join(assets, 'light.png'), png)
  const controller = new AbortController()
  try {
    const icon = {
      source: { light: 'light.png', dark: 'missing-unused.png' }, fallback: { light: 'missing-fallback.png', dark: 'missing-unused-fallback.png' },
      mask: 'circle', tintColor: { light: '#fff', dark: '#111', adjustContrast: false },
    } as unknown as UserRaycastAlertIcon
    const result = await resolveUserRaycastAlertArtwork(icon, assets, controller.signal, 'light')
    assert.deepEqual(result, {
      source: pngData,
      mask: 'circle', tintColor: { light: '#fff', dark: '#111', adjustContrast: false },
    })
    assert.equal(JSON.stringify(result).includes(assets), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('a valid selected fallback replaces a missing primary and is not repeated as a fallback', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-alert-art-fallback-')), assets = join(root, 'assets')
  mkdirSync(assets)
  writeFileSync(join(assets, 'dark.svg'), svg)
  try {
    const result = await resolveUserRaycastAlertArtwork({
      source: { light: 'missing-light.png', dark: 'missing-primary.png' }, fallback: { light: 'unused.svg', dark: 'dark.svg' },
      mask: 'roundedRectangle', tintColor: null,
    } as unknown as UserRaycastAlertIcon, assets, new AbortController().signal, 'dark')
    assert.deepEqual(result, { source: canonicalUserRaycastSVG(svgData), mask: 'roundedRectangle', tintColor: null })
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('only built-in classification creates rendering markers, independently for primary and fallback', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-alert-art-rendering-')), assets = join(root, 'assets')
  mkdirSync(assets)
  writeFileSync(join(assets, 'primary.png'), png)
  writeFileSync(join(assets, 'fallback.svg'), svg)
  try {
    const resolve = (icon: UserRaycastAlertIcon) => resolveUserRaycastAlertArtwork(icon, assets, new AbortController().signal, 'light')
    const builtIn = resolveUserRaycastImageAsset(UserRaycastIcon.Star, assets)
    assert.deepEqual(await resolve(UserRaycastIcon.Star), { source: builtIn, sourceRendering: 'template' })
    assert.deepEqual(await resolve({ source: UserRaycastIcon.Star, fallback: 'primary.png', mask: null, tintColor: null }), {
      source: builtIn, sourceRendering: 'template', fallback: pngData, mask: null, tintColor: null,
    })
    assert.deepEqual(await resolve({ source: 'primary.png', fallback: UserRaycastIcon.Star }), {
      source: pngData, fallback: builtIn, fallbackRendering: 'template',
    })
    assert.deepEqual(await resolve({ source: 'missing.png', fallback: UserRaycastIcon.Star }), {
      source: builtIn, sourceRendering: 'template',
    })
    for (const field of ['sourceRendering', 'fallbackRendering']) {
      await assert.rejects(resolve({ source: 'primary.png', fallback: 'fallback.svg', [field]: 'template' } as UserRaycastAlertIcon), /invalid alert options/iu)
    }
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('selected primary and selected fallback both failing rejects the artwork', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-alert-art-no-fallback-')), assets = join(root, 'assets')
  mkdirSync(assets)
  try {
    await assert.rejects(resolveUserRaycastAlertArtwork({
      source: { light: 'missing-primary.png', dark: 'missing-unused.png' }, fallback: { light: 'missing-fallback.png', dark: 'missing-unused-fallback.png' },
    } as unknown as UserRaycastAlertIcon, assets, new AbortController().signal, 'light'), /missing|ENOENT|artwork/iu)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('alert artwork resolution rejects traversal, symlinks, unsupported data, and aborted work', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-alert-art-reject-')), assets = join(root, 'assets')
  mkdirSync(assets)
  writeFileSync(join(root, 'outside.png'), png)
  symlinkSync(join(root, 'outside.png'), join(assets, 'linked.png'))
  writeFileSync(join(assets, 'invalid.svg'), '<svg onload="alert(1)"/>')
  writeFileSync(join(assets, 'oversized.png'), Buffer.alloc(64 * 1024 + 1))
  const signal = new AbortController().signal
  try {
    for (const source of ['../outside.png', 'linked.png', 'invalid.svg', 'oversized.png', 'https://example.invalid/a.png', 'raycast-name']) {
      await assert.rejects(resolveUserRaycastAlertArtwork({ source } as unknown as UserRaycastAlertIcon, assets, signal, 'light'), /invalid|unsupported|linked|assets|SVG|regular file|size bound/iu)
    }
    const cancelled = new AbortController(); cancelled.abort()
    await assert.rejects(resolveUserRaycastAlertArtwork(pngData, assets, cancelled.signal, 'light'), /abort/iu)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
