import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { UserRaycastIcon } from '../src/user-raycast-image-constants.ts'
import { resolveUserRaycastImageAsset } from '../src/user-raycast-image-assets.ts'
import { decodeUserRaycastSVG, USER_RAYCAST_IMAGE_BYTES } from '../src/user-raycast-grid-content.ts'
import { isUserRaycastSVGSource } from '../src/user-raycast-svg.ts'
import { isUserRaycastBrowserImageSource } from '../src/user-raycast-svg-content.ts'
// @ts-expect-error First-party build-time artwork generator uses JavaScript.
import { generateUserRaycastIconData } from '../scripts/user-raycast-icon-build.mjs'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')

test('every pinned built-in icon resolves as bounded passive artwork and aliases share their literal image', () => {
  const assets = mkdtempSync(join(tmpdir(), 'tockteam-built-in-images-'))
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  try {
    const distinct = new Map<string, string>()
    for (const [key, literal] of Object.entries(UserRaycastIcon)) {
      const image = resolveUserRaycastImageAsset(literal, assets)
      assert.equal(isUserRaycastSVGSource(image), true, key)
      assert.equal(isUserRaycastBrowserImageSource(dom.window.document, image), true, key)
      const svg = decodeUserRaycastSVG(image)!
      assert.ok(Buffer.byteLength(svg) <= USER_RAYCAST_IMAGE_BYTES, key)
      assert.match(svg, /<(?:path|circle|rect|polygon|polyline|line|ellipse|text)\b/u, key)
      assert.doesNotMatch(svg, /<script|<foreignObject|\bon\w+=|(?:href|src)="https?:/iu, key)
      if (distinct.has(literal)) assert.equal(image, distinct.get(literal), key)
      else distinct.set(literal, image)
    }
    assert.equal(distinct.size, 458)
    assert.throws(() => resolveUserRaycastImageAsset('not-a-declared-sdk-icon-16', assets), /ENOENT|invalid|unsupported/iu)
  } finally { dom.window.close(); rmSync(assets, { recursive: true, force: true }) }
})

test('saved artwork and provenance reproduce exactly from the pinned library and owned geometry', () => {
  const generated = generateUserRaycastIconData()
  assert.equal(readFileSync(new URL('../src/user-raycast-builtin-image-data.ts', import.meta.url), 'utf8'), generated.source)
  assert.equal(readFileSync(new URL('../assets/raycast/builtin-image-provenance.json', import.meta.url), 'utf8'), JSON.stringify(generated.inventory, null, 2) + '\n')
})
