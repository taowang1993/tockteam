import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { UserRaycastIcon } from '../src/user-raycast-image-constants.ts'
import { resolveUserRaycastImageAsset, resolveUserRaycastImagePair } from '../src/user-raycast-image-assets.ts'
import { userRaycastImageResourceTarget } from '../src/user-raycast-image-resource-target.ts'
import { createUserRaycastMarkdownImageResources } from '../src/user-raycast-markdown-image-resources.ts'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')

test('image pair resolver promotes one valid raster or built-in template when primary is missing', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-image-pair-core-'))
  const assets = join(root, 'assets')
  const raster = `data:image/png;base64,${png.toString('base64')}`
  try {
    mkdirSync(assets)
    writeFileSync(join(assets, 'safe.png'), png)
    const fromRaster = resolveUserRaycastImagePair('missing.png', 'safe.png', assets)
    assert.deepEqual(Object.keys(fromRaster), ['primary'])
    assert.equal(fromRaster.primary.source, raster)
    assert.equal(fromRaster.primary.rendering, undefined)

    const icon = UserRaycastIcon.Star
    const fromTemplate = resolveUserRaycastImagePair('also-missing.png', icon, assets)
    assert.deepEqual(Object.keys(fromTemplate), ['primary'])
    assert.ok(fromTemplate.primary.source.startsWith('data:image/svg+xml;base64,'))
    assert.equal(fromTemplate.primary.rendering, 'template')
    assert.equal(fromTemplate.primary.source.includes(icon), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('valid primary survives an unavailable optional fallback, and two valid sources keep independent template flags', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-image-pair-core-'))
  const assets = join(root, 'assets')
  try {
    mkdirSync(assets)
    writeFileSync(join(assets, 'primary.png'), png)
    const primaryOnly = resolveUserRaycastImagePair('primary.png', 'absent.png', assets)
    assert.deepEqual(Object.keys(primaryOnly), ['primary'])
    assert.equal(primaryOnly.primary.source, `data:image/png;base64,${png.toString('base64')}`)
    assert.throws(() => resolveUserRaycastImageAsset('absent.png', assets), /ENOENT/iu)

    const appearances = resolveUserRaycastImagePair(UserRaycastIcon.Star, 'primary.png', assets)
    assert.deepEqual(Object.keys(appearances), ['primary', 'fallback'])
    assert.equal(appearances.primary.rendering, 'template')
    assert.equal(appearances.fallback?.rendering, undefined)
    assert.ok(appearances.primary.source.startsWith('data:image/svg+xml;base64,'))
    assert.equal(appearances.fallback?.source, `data:image/png;base64,${png.toString('base64')}`)

    const reverse = resolveUserRaycastImagePair('primary.png', UserRaycastIcon.Checkmark, assets)
    assert.equal(reverse.primary.rendering, undefined)
    assert.equal(reverse.fallback?.rendering, 'template')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('pair resolver preserves primary failure when neither resource is available', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-image-pair-core-'))
  const assets = join(root, 'assets')
  try {
    mkdirSync(assets)
    assert.throws(() => resolveUserRaycastImagePair('missing-primary.png', 'missing-fallback.png', assets), /ENOENT.*missing-primary\.png/iu)
    assert.throws(() => resolveUserRaycastImagePair('missing-primary.png', undefined, assets), /ENOENT.*missing-primary\.png/iu)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('forbidden paths and unsafe sources never reach a promoted fallback result', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-image-pair-core-'))
  const assets = join(root, 'assets')
  const outside = join(root, 'outside.png')
  const unsafeSvg = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64')
  const forbidden = [
    '../outside.png', 'linked.png', 'linked-dir/linked.png', 'https://example.invalid/image.png', unsafeSvg,
  ]
  const safe = `data:image/png;base64,${png.toString('base64')}`
  try {
    mkdirSync(assets)
    writeFileSync(join(assets, 'safe.png'), png)
    writeFileSync(outside, png)
    mkdirSync(join(root, 'outside-dir'))
    writeFileSync(join(root, 'outside-dir', 'linked.png'), png)
    symlinkSync(outside, join(assets, 'linked.png'))
    symlinkSync(join(root, 'outside-dir'), join(assets, 'linked-dir'))
    for (const source of forbidden) {
      assert.throws(() => resolveUserRaycastImageAsset(source, assets), Error, `direct resolver must reject ${source.slice(0, 48)}`)
      const result = resolveUserRaycastImagePair(source, 'safe.png', assets)
      assert.deepEqual(Object.keys(result), ['primary'])
      assert.equal(result.primary.source, safe)
      assert.equal(result.primary.rendering, undefined)
      assert.equal(JSON.stringify(result).includes(source), false)
      assert.equal(JSON.stringify(result).includes(outside), false)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('assets without a dark sibling share bounded image work across appearances', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-shared-asset-budget-'))
  const resources = createUserRaycastMarkdownImageResources(root, () => {})
  t.after(() => { resources.close(); rmSync(root, { recursive: true }) })
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><!--' + 'x'.repeat(42 * 1024) + '--><rect width="16" height="16"/></svg>'
  const targets = ['first.svg', 'second.svg', 'third.svg', 'fourth.svg'].flatMap(name => {
    writeFileSync(join(root, name), svg)
    return [false, true].map(preferDark => userRaycastImageResourceTarget(name, root, preferDark).target)
  })
  const images = await resources.resolve(targets, new AbortController().signal)
  assert.deepEqual(images.map(image => image.status), Array.from({ length: 8 }, () => 'ready'))
})
