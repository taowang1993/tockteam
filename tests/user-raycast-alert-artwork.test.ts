import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { resolveUserRaycastAlertArtwork, snapshotUserRaycastAlertArtwork } from '../src/user-raycast-alert-artwork.ts'
import type { UserRaycastAlertIcon } from '../src/user-raycast-alert-contract.ts'
import { canonicalUserRaycastSVG } from '../src/user-raycast-svg.ts'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
const pngData = `data:image/png;base64,${png.toString('base64')}`
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="#258754"/></svg>'
const svgData = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`

test('alert artwork snapshots strict data-only icon structure and preserves display transforms', () => {
  const icon = snapshotUserRaycastAlertArtwork({
    source: { light: pngData, dark: svgData }, fallback: { light: svgData, dark: pngData },
    mask: 'roundedRectangle', tintColor: { light: '#fff', dark: '#111', adjustContrast: null },
  })
  assert.deepEqual(icon, {
    source: { light: pngData, dark: svgData }, fallback: { light: svgData, dark: pngData },
    mask: 'roundedRectangle', tintColor: { light: '#fff', dark: '#111', adjustContrast: null },
  })
  assert.ok(Object.isFrozen(icon))
  assert.ok(typeof icon !== 'string' && 'source' in icon && Object.isFrozen(icon.source))
  assert.deepEqual(snapshotUserRaycastAlertArtwork({ source: pngData, fallback: null, mask: null, tintColor: null }), {
    source: pngData, fallback: null, mask: null, tintColor: null,
  })
})

test('alert artwork snapshots reject file icons, named icons, paths, URLs, and malformed projections', () => {
  for (const icon of [
    { fileIcon: '/tmp/private.txt' }, { source: 'raycast-icon-name' }, { source: 'image.png' },
    { source: 'https://example.invalid/icon.png' }, { source: { light: pngData, dark: 'image.png' } },
    { source: pngData, fallback: { light: svgData, dark: 'file:///private/icon.png' } },
    { source: pngData, extra: true }, { source: pngData, mask: 'square' },
  ]) assert.throws(() => snapshotUserRaycastAlertArtwork(icon), /alert icon|alert artwork|invalid/iu)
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
