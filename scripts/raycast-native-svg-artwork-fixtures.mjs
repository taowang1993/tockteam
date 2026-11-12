import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createUserRaycastMenuArtwork } from '../src/user-raycast-menu-artwork.ts'

export const NATIVE_SVG_MENU_TITLE = 'Owned SVG Menu'
export const NATIVE_SVG_ROW_TITLE = 'SVG Artwork'
export const NATIVE_SVG_CASE_IDS = Object.freeze([
  'themed-primary', 'fallback-only', 'template-white', 'tint-white', 'circle-mask', 'rounded-rectangle-mask',
  'plain-white-control', 'gradient-left-half-clip', 'gradient-left-half-direct-control', 'white-mask-red-rect',
  'plain-red-mask-control', 'arcs-fixed-line-corner', 'soft-hyphen-plain-ab', 'soft-hyphen-ab',
  'soft-hyphen-positioned-x', 'plain-x-control', 'color-emoji-red', 'color-emoji-blue-shy-spans',
  'leading-shy-end-span', 'plain-end-anchor-control',
])

/** Fixed first-party input through the production Host normalizer and shared budget. */
export function createNativeSVGArtworkPackets() {
  assert.equal(arguments.length, 0, 'The fixed SVG corpus does not accept overrides')
  const bytes = readFileSync(new URL('../tests/fixtures/raycast-native-svg-artwork-cases.json', import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex'), '43ef35644843887db0f87fe215a109a52b95fe3da9da2a228d402b33641ead01', 'Fixed SVG fixture bytes changed')
  const cases = JSON.parse(bytes)
  assert.ok(Array.isArray(cases)); assert.deepEqual(cases.map(row => row.id), NATIVE_SVG_CASE_IDS)
  // Native update requires the ordinary Host status fallback even when SVG is present.
  // The observer's 16-point gate and the distinct SVG pixels reject its substitution.
  const fallback = readFileSync(new URL('../assets/icons/16x16.png', import.meta.url))
  assert.equal(fallback.length, 661)
  assert.equal(createHash('sha256').update(fallback).digest('hex'), '4e0222f966510f377d4f2063d824528ebd97278234e80f5fe0810724f1f47ffd')
  return cases.map(({ id, rootProps, rowProps }) => {
    assert.equal(rootProps.title, NATIVE_SVG_MENU_TITLE)
    const project = createUserRaycastMenuArtwork()
    const artwork = project(rootProps), rowArtwork = project(rowProps)
    assert.ok(artwork && rowArtwork, 'Fixed SVG sources must reach Host artwork projection')
    for (const target of [artwork, rowArtwork]) {
      const sources = ['light', 'dark', 'fallbackLight', 'fallbackDark'].map(key => target[key]).filter(Boolean)
      assert.equal(sources.length, 2)
      assert.ok(sources.every(source => source.startsWith('data:application/vnd.tockteam.svg+json;base64,')), 'Require normalized SVG models only')
    }
    const snapshot = {
      generation: randomUUID(), title: NATIVE_SVG_MENU_TITLE, tooltip: 'Private SVG Proof', symbol: '', artwork, image: fallback.toString('base64'),
      loading: false, busy: false, placeholder: false,
      rows: [{ kind: 'item', title: NATIVE_SVG_ROW_TITLE, subtitle: '', tooltip: '', symbol: '', artwork: rowArtwork,
        alternate: false, key: '', modifiers: 0, eventId: 'action-0', children: [] }],
    }
    const wire = JSON.stringify(snapshot)
    assert.ok(Buffer.byteLength(wire) < 256 * 1024, 'Fixed SVG snapshot exceeds its private bound')
    return { id, wire }
  })
}
