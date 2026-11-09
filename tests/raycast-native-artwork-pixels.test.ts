import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  assertNativeArtworkImages,
  type NativeArtworkImageRow,
  type NativeArtworkPaletteEntry,
  type NativeArtworkPixelBounds,
  type NativeArtworkRgba,
  type NativeArtworkSampleSet,
} from '../scripts/raycast-native-artwork-pixels.mjs'

type TestRow = {
  id: string
  sha256: string
  width: number
  height: number
  colorSpace: 'srgb'
  bounds: NativeArtworkPixelBounds | null
  allTransparent: boolean
  samples: NativeArtworkSampleSet
  glyph?: { whitePixels: number; bounds: NativeArtworkPixelBounds }
}

const sha = (digit: string) => digit.repeat(64)
const rgba = (r: number, g: number, b: number, a = 255): NativeArtworkRgba => [r, g, b, a]
const palette: NativeArtworkPaletteEntry[] = Array.from({ length: 18 }, (_, index) => ({
  id: `sym${String(index).padStart(2, '0')}`,
  color: `#${(index + 1).toString(16).padStart(6, '0')}`,
}))
const samples = (tile: NativeArtworkRgba): NativeArtworkSampleSet => ({
  topLeft: rgba(240, 16, 32), topRight: rgba(16, 32, 240),
  bottomLeft: rgba(24, 216, 48), bottomRight: rgba(240, 216, 16),
  tile, center: rgba(255, 255, 255), corner: rgba(0, 0, 0, 0),
})
const blankSamples: NativeArtworkSampleSet = {
  topLeft: rgba(0, 0, 0, 0), topRight: rgba(0, 0, 0, 0),
  bottomLeft: rgba(0, 0, 0, 0), bottomRight: rgba(0, 0, 0, 0),
  tile: rgba(0, 0, 0, 0), center: rgba(0, 0, 0, 0), corner: rgba(0, 0, 0, 0),
}

function validRows(): { rows: TestRow[]; palette: NativeArtworkPaletteEntry[] } {
  const artworkSamples = samples(rgba(120, 80, 40))
  const artworkBounds = { left: 21, top: 9, right: 58, bottom: 70 }
  const rows: TestRow[] = [
    { id: 'asymmetric-tight', sha256: sha('a'), width: 80, height: 80, colorSpace: 'srgb', bounds: artworkBounds, allTransparent: false, samples: artworkSamples },
    { id: 'asymmetric-padded', sha256: sha('a'), width: 80, height: 80, colorSpace: 'srgb', bounds: artworkBounds, allTransparent: false, samples: artworkSamples },
    { id: 'transparent-blank', sha256: sha('b'), width: 80, height: 80, colorSpace: 'srgb', bounds: null, allTransparent: true, samples: blankSamples },
    ...palette.map((item, index) => {
      const color: NativeArtworkRgba = [
        Number.parseInt(item.color.slice(1, 3), 16),
        Number.parseInt(item.color.slice(3, 5), 16),
        Number.parseInt(item.color.slice(5, 7), 16),
        255,
      ]
      return { id: `symbol-${item.id}`, sha256: (index + 1).toString(16).padStart(64, '0'), width: 80, height: 80, colorSpace: 'srgb' as const, bounds: { left: 6, top: 6, right: 73, bottom: 73 }, allTransparent: false, samples: samples(color) }
    }),
    ...[
      { id: 'glyph-circle', hash: 'c', whitePixels: 460, center: rgba(0, 0, 1) },
      { id: 'glyph-circle-fill', hash: 'd', whitePixels: 930, center: rgba(255, 255, 255) },
      { id: 'glyph-square-fill', hash: 'e', whitePixels: 1140, center: rgba(255, 255, 255) },
    ].map(({ id, hash, whitePixels, center }) => ({
      id, sha256: sha(hash), width: 80, height: 80, colorSpace: 'srgb' as const,
      bounds: { left: 6, top: 6, right: 73, bottom: 73 }, allTransparent: false,
      samples: { ...samples(rgba(0, 0, 1)), center },
      glyph: { whitePixels, bounds: { left: 23, top: 23, right: 56, bottom: 56 } },
    })),
  ]
  return { rows, palette }
}

function rowAt(rows: TestRow[], index: number): TestRow {
  const row = rows[index]
  assert.ok(row, `expected test row at ${index}`)
  return row
}

test('rejects symbol artwork whose sampled quadrant orientation is flipped', () => {
  const { rows, palette } = validRows()
  const row = rowAt(rows, 0)
  rows[0] = { ...row, samples: { ...row.samples, topLeft: row.samples.topRight, topRight: row.samples.topLeft } }
  assert.throws(() => assertNativeArtworkImages(rows, palette), /topLeft/i)
})

test('accepts the artwork and palette with distinct hollow circle, filled circle and filled square glyphs', () => {
  const { rows, palette } = validRows()
  const summary = assertNativeArtworkImages(rows, palette)
  assert.deepEqual(summary, {
    passed: true,
    paletteCount: 18,
    artworkBounds: {
      'asymmetric-tight': { left: 21, top: 9, right: 58, bottom: 70 },
      'asymmetric-padded': { left: 21, top: 9, right: 58, bottom: 70 },
    },
    symbolExtentRange: { min: 68, max: 68 },
    glyphs: [
      { id: 'glyph-circle', whitePixels: 460, whiteArea: 460 / 1156, centerFilled: false },
      { id: 'glyph-circle-fill', whitePixels: 930, whiteArea: 930 / 1156, centerFilled: true },
      { id: 'glyph-square-fill', whitePixels: 1140, whiteArea: 1140 / 1156, centerFilled: true },
    ],
    tolerance: 2,
  })
})

test('rejects different native-output hashes for trimmed identical artwork', () => {
  const { rows, palette } = validRows()
  rows[1] = { ...rowAt(rows, 1), sha256: sha('c') }
  assert.throws(() => assertNativeArtworkImages(rows, palette), /SHA must match/i)
})

test('rejects filled, hollow, or absent glyphs in the wrong output', () => {
  const { rows, palette } = validRows()
  const circle = rowAt(rows, 21)
  const solid = rowAt(rows, 22)
  const square = rowAt(rows, 23)
  assert.throws(() => assertNativeArtworkImages([...rows.slice(0, 21), { ...solid, id: circle.id }, solid, square], palette), /glyph-circle\.center/)
  assert.throws(() => assertNativeArtworkImages([...rows.slice(0, 23), { ...solid, id: square.id }], palette), /glyph-square-fill white glyph area/)
  assert.throws(() => assertNativeArtworkImages([...rows.slice(0, 23), { ...square, glyph: { ...square.glyph!, whitePixels: 0 } }], palette), /requires white glyph pixels/)
})

test('rejects missing, duplicate, and extra output rows', () => {
  const { rows, palette } = validRows()
  assert.throws(() => assertNativeArtworkImages(rows.slice(1), palette), /exactly three artwork rows/i)
  const invalidHash = validRows()
  invalidHash.rows[0] = { ...rowAt(invalidHash.rows, 0), sha256: 'not-a-hash' }
  assert.throws(() => assertNativeArtworkImages(invalidHash.rows, invalidHash.palette), /SHA-256/i)
  const duplicate = [...rows]
  duplicate[1] = { ...rowAt(duplicate, 1), id: rowAt(duplicate, 0).id }
  assert.throws(() => assertNativeArtworkImages(duplicate, palette), /duplicate or invalid inspection id/i)
  const extra = [...rows, { ...rowAt(rows, 0), id: 'unexpected-row' }]
  assert.throws(() => assertNativeArtworkImages(extra, palette), /exactly three artwork rows/i)
})

test('rejects miscentered or incorrectly sized alpha geometry', () => {
  const { rows, palette } = validRows()
  rows[0] = { ...rowAt(rows, 0), width: 79 }
  assert.throws(() => assertNativeArtworkImages(rows, palette), /width/i)
  const centeredCase = validRows()
  const tight = rowAt(centeredCase.rows, 0)
  assert.ok(tight.bounds)
  centeredCase.rows[0] = { ...tight, bounds: { ...tight.bounds, right: 57 } }
  assert.throws(() => assertNativeArtworkImages(centeredCase.rows, centeredCase.palette), /horizontal center/i)
  const wrongSize = validRows()
  wrongSize.rows[3] = { ...rowAt(wrongSize.rows, 3), bounds: { left: 8, top: 8, right: 71, bottom: 71 } }
  assert.throws(() => assertNativeArtworkImages(wrongSize.rows, wrongSize.palette), /symbol extent/i)
})

test('requires the blank output to be all transparent with null bounds', () => {
  const { rows, palette } = validRows()
  const blank = rowAt(rows, 2)
  rows[2] = { ...blank, samples: { ...blank.samples, corner: rgba(0, 0, 0, 255) } }
  assert.throws(() => assertNativeArtworkImages(rows, palette), /transparent-blank.corner alpha/i)
})

test('rejects wrong artwork colors, symbol colors, and non-sRGB rows', () => {
  const colorCase = validRows()
  const tight = rowAt(colorCase.rows, 0)
  colorCase.rows[0] = { ...tight, samples: { ...tight.samples, bottomRight: rgba(240, 216, 20) } }
  assert.throws(() => assertNativeArtworkImages(colorCase.rows, colorCase.palette), /bottomRight channel/i)
  const symbolCase = validRows()
  const symbol = rowAt(symbolCase.rows, 3)
  symbolCase.rows[3] = { ...symbol, samples: { ...symbol.samples, tile: rgba(255, 0, 0) } }
  assert.throws(() => assertNativeArtworkImages(symbolCase.rows, symbolCase.palette), /tile channel/i)
  const spaceCase = validRows()
  const invalidSpaceRows: unknown[] = [...spaceCase.rows]
  invalidSpaceRows[4] = { ...rowAt(spaceCase.rows, 4), colorSpace: 'display-p3' }
  // Intentional invalid runtime input for the assessor's sRGB rejection path.
  assert.throws(() => assertNativeArtworkImages(invalidSpaceRows as NativeArtworkImageRow[], spaceCase.palette), /color space/i)
})

test('rejects malformed palette colors and missing palette entries', () => {
  const { rows, palette } = validRows()
  assert.throws(() => assertNativeArtworkImages(rows, palette.slice(1)), /exactly 18 colors/i)
  const invalid = [...palette]
  const first = invalid[0]
  assert.ok(first)
  invalid[0] = { ...first, color: '#ABCDEF' }
  assert.throws(() => assertNativeArtworkImages(rows, invalid), /palette color/i)
})
