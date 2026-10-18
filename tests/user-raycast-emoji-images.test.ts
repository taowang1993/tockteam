import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { resolveUserRaycastImageAsset } from '../src/user-raycast-image-assets.ts'
import { decodeUserRaycastSVG } from '../src/user-raycast-grid-content.ts'
import { isUserRaycastSVGSource } from '../src/user-raycast-svg.ts'

test('single emoji sources preserve their grapheme while ordinary strings retain asset lookup', () => {
  const assets = mkdtempSync(join(tmpdir(), 'tockteam-emoji-images-'))
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
  try {
    for (const emoji of ['🙂', '👩🏽‍💻', '🇨🇳', '1️⃣', '❤️', '🐈‍⬛', '🏳️‍🌈', '❤', '©', '™', '☺', '🏽']) {
      const image = resolveUserRaycastImageAsset(emoji, assets)
      assert.equal(isUserRaycastSVGSource(image), true, emoji)
      const svg = decodeUserRaycastSVG(image)!
      assert.ok(svg.includes(emoji), emoji)
      assert.match(svg, /font-family="[^"<>]*Emoji/u)
    }
    writeFileSync(join(assets, 'A'), png)
    assert.equal(resolveUserRaycastImageAsset('A', assets), `data:image/png;base64,${png.toString('base64')}`)
    for (const value of ['🙂🙂', '👩🏽‍💻 text', 'Plain Text', '<script>🙂</script>', '1', '#', '*', '🇨']) {
      assert.throws(() => resolveUserRaycastImageAsset(value, assets), /ENOENT|invalid|unsupported/iu, value)
    }
  } finally { rmSync(assets, { recursive: true, force: true }) }
})
