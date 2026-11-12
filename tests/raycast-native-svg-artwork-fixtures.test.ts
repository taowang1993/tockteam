import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
// @ts-expect-error First-party fixed native SVG verification fixtures.
const { createNativeSVGArtworkPackets } = await import('../scripts/raycast-native-svg-artwork-fixtures.mjs')

test('fixed SVG proof packets use normalized Host artwork with exact private menu identities', () => {
  const packets = createNativeSVGArtworkPackets() as Array<{ id: string; wire: string }>
  assert.equal(packets.length, 20)
  assert.equal(new Set(packets.map(packet => packet.id)).size, 20)
  const generations = new Set<string>()
  for (const packet of packets) {
    assert.match(packet.id, /^[a-z0-9-]{1,64}$/u)
    assert.ok(Buffer.byteLength(packet.wire) < 256 * 1024)
    const snapshot = JSON.parse(packet.wire)
    assert.match(snapshot.generation, /^[a-f0-9-]{36}$/u)
    generations.add(snapshot.generation)
    assert.equal(snapshot.title, 'Owned SVG Menu')
    assert.equal(snapshot.symbol, '')
    assert.equal(snapshot.loading, false); assert.equal(snapshot.busy, false); assert.equal(snapshot.placeholder, false)
    assert.equal(snapshot.rows.length, 1)
    const row = snapshot.rows[0]
    assert.equal(row.kind, 'item'); assert.equal(row.title, 'SVG Artwork'); assert.equal(row.eventId, 'action-0')
    assert.equal(row.symbol, ''); assert.equal(row.key, ''); assert.equal(row.modifiers, 0); assert.deepEqual(row.children, [])
    for (const artwork of [snapshot.artwork, row.artwork]) {
      assert.ok(artwork)
      const sources = ['light', 'dark', 'fallbackLight', 'fallbackDark'].map(key => artwork[key]).filter(Boolean) as string[]
      assert.equal(sources.length, 2, 'each target provides one SVG source per appearance')
      for (const source of sources) {
        const prefix = 'data:application/vnd.tockteam.svg+json;base64,'
        assert.ok(source.startsWith(prefix), 'Native receives the existing normalized model, without raw XML or raster fallback')
        const model = JSON.parse(Buffer.from(source.slice(prefix.length), 'base64').toString())
        assert.ok(Array.isArray(model.nodes) && model.nodes.length > 0 && model.nodes.length <= 512)
        assert.ok(model.work.pixels > 0 && model.work.pixels <= 1024 * 1024)
      }
    }
  }
  assert.equal(generations.size, 20, 'each update has a distinct generation')
})

test('fixed SVG corpus refuses caller-provided fixture overrides', () => {
  assert.throws(() => createNativeSVGArtworkPackets({ fixtures: [] }), /fixed SVG corpus.*override/iu)
})

test('SVG packets retain the mandatory first-party native status fallback without using raster row artwork', () => {
  const packets = createNativeSVGArtworkPackets() as Array<{ id: string; wire: string }>
  for (const { wire } of packets) {
    const snapshot = JSON.parse(wire), fallback = Buffer.from(snapshot.image, 'base64')
    assert.equal(fallback.length, 661, 'Native update requires a valid PNG even when SVG artwork is present')
    assert.equal(fallback.toString('base64'), snapshot.image)
    assert.equal(fallback.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(createHash('sha256').update(fallback).digest('hex'), '4e0222f966510f377d4f2063d824528ebd97278234e80f5fe0810724f1f47ffd')
    assert.equal(snapshot.rows[0].symbol, '', 'Rows have no symbol fallback')
  }
})
