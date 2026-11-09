import assert from 'node:assert/strict'

const glyphCases = [
  { id: 'glyph-circle', centerFilled: false, minArea: 0.15, maxArea: 0.56 },
  { id: 'glyph-circle-fill', centerFilled: true, minArea: 0.66, maxArea: 0.86 },
  { id: 'glyph-square-fill', centerFilled: true, minArea: 0.89, maxArea: 1 },
]

export async function inspectNativeArtworkImages(nativeOutputRecords) {
  if (!Array.isArray(nativeOutputRecords) || nativeOutputRecords.length > 24) throw new Error('Expected at most 24 image records')
  const seen = new Set()
  const rows = []
  for (const output of nativeOutputRecords) {
    if (output === null || typeof output !== 'object' || Array.isArray(output) || ![Object.prototype, null].includes(Object.getPrototypeOf(output))) throw new Error('Image records must be plain objects')
    if (typeof output.id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(output.id) || seen.has(output.id)) throw new Error('Image record id is invalid or duplicated')
    if (typeof output.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(output.sha256)) throw new Error(`Invalid SHA-256 for ${output.id}`)
    if (typeof output.pngBase64 !== 'string' || output.pngBase64.length === 0 || output.pngBase64.length > 87384 || output.pngBase64.length % 4 !== 0 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(output.pngBase64)) throw new Error(`Invalid PNG base64 for ${output.id}`)
    seen.add(output.id)
    const image = new Image()
    let timer
    try {
      await new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new Error(`PNG decode timed out for ${output.id}`)), 3000)
        image.onload = resolve
        image.onerror = () => reject(new Error(`PNG decode failed for ${output.id}`))
        image.src = `data:image/png;base64,${output.pngBase64}`
      })
      if (image.naturalWidth !== 80 || image.naturalHeight !== 80) throw new Error(`Expected an 80x80 decoded image for ${output.id}`)
      const canvas = document.createElement('canvas')
      canvas.width = 80
      canvas.height = 80
      const context = canvas.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true })
      if (!context) throw new Error(`Unable to create sRGB canvas for ${output.id}`)
      context.drawImage(image, 0, 0)
      const imageData = context.getImageData(0, 0, 80, 80, { colorSpace: 'srgb' })
      if (imageData.colorSpace !== 'srgb') throw new Error(`Expected sRGB pixels for ${output.id}`)
      const pixels = imageData.data
      let left = 80, top = 80, right = -1, bottom = -1
      const inspectGlyph = output.id.startsWith('glyph-')
      const whiteBounds = { left: 80, top: 80, right: -1, bottom: -1 }
      let whitePixels = 0
      for (let y = 0; y < 80; y++) {
        for (let x = 0; x < 80; x++) {
          const offset = (y * 80 + x) * 4
          if (pixels[offset + 3] > 0) {
            if (x < left) left = x
            if (y < top) top = y
            if (x > right) right = x
            if (y > bottom) bottom = y
          }
          if (inspectGlyph && pixels[offset + 3] === 255
            && pixels[offset] >= 250 && pixels[offset + 1] >= 250 && pixels[offset + 2] >= 250) {
            whitePixels++
            whiteBounds.left = Math.min(whiteBounds.left, x)
            whiteBounds.right = Math.max(whiteBounds.right, x)
            whiteBounds.top = Math.min(whiteBounds.top, y)
            whiteBounds.bottom = Math.max(whiteBounds.bottom, y)
          }
        }
      }
      const sampleAt = (x, y) => {
        const offset = (y * 80 + x) * 4
        return [pixels[offset], pixels[offset + 1], pixels[offset + 2], pixels[offset + 3]]
      }
      rows.push({
        id: output.id,
        sha256: output.sha256,
        width: 80,
        height: 80,
        colorSpace: 'srgb',
        bounds: right < 0 ? null : { left, top, right, bottom },
        allTransparent: right < 0,
        ...(inspectGlyph ? { glyph: { whitePixels, bounds: whitePixels ? whiteBounds : null } } : {}),
        samples: {
          topLeft: sampleAt(31, 22), topRight: sampleAt(49, 22),
          bottomLeft: sampleAt(31, 58), bottomRight: sampleAt(49, 58),
          tile: sampleAt(10, 40), center: sampleAt(40, 40), corner: sampleAt(0, 0),
        },
      })
    } finally {
      clearTimeout(timer)
      image.onload = null
      image.onerror = null
    }
  }
  return rows
}

function validatePixel(pixel, label) {
  assert.ok(Array.isArray(pixel) && pixel.length === 4, `${label} must be RGBA`)
  for (const channel of pixel) assert.ok(Number.isInteger(channel) && channel >= 0 && channel <= 255, `${label} channel must be a byte`)
}

function near(actual, expected, label) {
  for (let channel = 0; channel < 3; channel++) assert.ok(Math.abs(actual[channel] - expected[channel]) <= 2, `${label} channel ${channel}`)
}

function validateSamples(row) {
  for (const name of ['topLeft', 'topRight', 'bottomLeft', 'bottomRight', 'tile', 'center', 'corner']) validatePixel(row.samples?.[name], `${row.id}.${name}`)
}

function validateBounds(row) {
  if (row.bounds === null) {
    assert.equal(row.allTransparent, true, `${row.id} with null bounds must be transparent`)
    return null
  }
  assert.ok(row.bounds && typeof row.bounds === 'object', `${row.id} requires alpha bounds`)
  const { left, top, right, bottom } = row.bounds
  for (const [key, value] of Object.entries({ left, top, right, bottom })) assert.ok(Number.isInteger(value) && value >= 0 && value < 80, `${row.id} ${key} bound`)
  assert.ok(left <= right && top <= bottom, `${row.id} bounds ordering`)
  assert.equal(row.allTransparent, false, `${row.id} with alpha bounds cannot be transparent`)
  return { left, top, right, bottom, width: right - left + 1, height: bottom - top + 1 }
}

function centered(bounds, id) {
  assert.equal(bounds.left + bounds.right, 79, `${id} horizontal center`)
  assert.equal(bounds.top + bounds.bottom, 79, `${id} vertical center`)
}

function assertSymbolTile(row, tileRgb, artHeight, centerFilled) {
  const bounds = validateBounds(row)
  centered(bounds, row.id)
  const extent = Math.max(bounds.width, bounds.height)
  assert.ok(extent >= 66 && extent <= 68, `${row.id} symbol extent`)
  assert.ok(extent >= artHeight + 4, `${row.id} must exceed artwork height by four pixels`)
  near(row.samples.tile, tileRgb, `${row.id}.tile`)
  assert.equal(row.samples.tile[3], 255, `${row.id}.tile alpha`)
  near(row.samples.center, centerFilled ? [255, 255, 255] : tileRgb, `${row.id}.center`)
  assert.equal(row.samples.center[3], 255, `${row.id}.center alpha`)
  assert.equal(row.samples.corner[3], 0, `${row.id}.corner alpha`)
  return extent
}

const tintRgb = color => [1, 3, 5].map(index => Number.parseInt(color.slice(index, index + 2), 16))

export function assertNativeArtworkImages(rows, palette) {
  assert.ok(Array.isArray(palette) && palette.length === 18, 'palette must contain exactly 18 colors')
  const paletteIds = new Set()
  for (const item of palette) {
    assert.ok(item && typeof item === 'object' && !Array.isArray(item), 'palette entries must be objects')
    assert.ok(typeof item.id === 'string' && /^[a-z0-9-]{1,64}$/.test(item.id), 'palette id')
    assert.ok(!paletteIds.has(item.id), `duplicate palette id ${item.id}`)
    assert.ok(typeof item.color === 'string' && /^#[0-9a-f]{6}$/.test(item.color), `palette color for ${item.id}`)
    paletteIds.add(item.id)
  }
  const expectedIds = ['asymmetric-tight', 'asymmetric-padded', 'transparent-blank',
    ...palette.map(item => `symbol-${item.id}`), ...glyphCases.map(item => item.id)]
  assert.ok(Array.isArray(rows) && rows.length === expectedIds.length, 'expected exactly three artwork rows, 18 palette rows and three glyph rows')
  const byId = new Map()
  for (const row of rows) {
    assert.ok(row && typeof row === 'object' && !Array.isArray(row), 'inspection rows must be objects')
    assert.ok(typeof row.id === 'string' && !byId.has(row.id), `duplicate or invalid inspection id ${row.id}`)
    assert.ok(/^[a-f0-9]{64}$/i.test(row.sha256), `${row.id} SHA-256`)
    assert.equal(row.width, 80, `${row.id} width`)
    assert.equal(row.height, 80, `${row.id} height`)
    assert.equal(row.colorSpace, 'srgb', `${row.id} color space`)
    validateSamples(row)
    byId.set(row.id, row)
  }
  assert.deepEqual([...byId.keys()].sort(), [...expectedIds].sort(), 'inspection ids must match the requested fixture set')

  const tight = byId.get('asymmetric-tight')
  const padded = byId.get('asymmetric-padded')
  const blank = byId.get('transparent-blank')
  const expectedArtwork = {
    topLeft: [240, 16, 32], topRight: [16, 32, 240],
    bottomLeft: [24, 216, 48], bottomRight: [240, 216, 16],
  }
  const artworkBounds = {}
  for (const row of [tight, padded]) {
    const bounds = validateBounds(row)
    assert.ok(bounds.width >= 36 && bounds.width <= 38, `${row.id} artwork width`)
    assert.ok(bounds.height >= 60 && bounds.height <= 62, `${row.id} artwork height`)
    centered(bounds, row.id)
    for (const [sample, rgb] of Object.entries(expectedArtwork)) {
      near(row.samples[sample], rgb, `${row.id}.${sample}`)
      assert.equal(row.samples[sample][3], 255, `${row.id}.${sample} alpha`)
    }
    assert.equal(row.samples.corner[3], 0, `${row.id} transparent corner`)
    artworkBounds[row.id] = { left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom }
  }
  const artHeight = Math.max(validateBounds(tight).height, validateBounds(padded).height)
  assert.equal(tight.sha256, padded.sha256, 'tight and padded artwork SHA must match after trimming identical pixels')
  assert.equal(blank.width, 80, 'transparent-blank width')
  assert.equal(blank.height, 80, 'transparent-blank height')
  assert.equal(blank.colorSpace, 'srgb', 'transparent-blank color space')
  assert.equal(validateBounds(blank), null)
  assert.equal(blank.allTransparent, true)
  for (const [name, pixel] of Object.entries(blank.samples)) assert.equal(pixel[3], 0, `transparent-blank.${name} alpha`)

  const extents = palette.map(item => assertSymbolTile(byId.get(`symbol-${item.id}`), tintRgb(item.color), artHeight, true))
  const glyphTint = tintRgb(palette[0].color)
  const glyphs = glyphCases.map(({ id, centerFilled, minArea, maxArea }) => {
    const row = byId.get(id)
    assertSymbolTile(row, glyphTint, artHeight, centerFilled)
    const whitePixels = row.glyph?.whitePixels
    assert.ok(Number.isInteger(whitePixels) && whitePixels > 0, `${id} requires white glyph pixels`)
    const bounds = validateBounds({ id, bounds: row.glyph.bounds, allTransparent: false })
    assert.ok(bounds.width >= 24 && bounds.width <= 42 && bounds.height >= 24 && bounds.height <= 42, `${id} white glyph extent`)
    assert.ok(Math.abs(bounds.width - bounds.height) <= 3, `${id} white glyph aspect ratio`)
    assert.ok(Math.abs(bounds.left + bounds.right - 79) <= 4 && Math.abs(bounds.top + bounds.bottom - 79) <= 4, `${id} white glyph center`)
    // Filling the bounding box distinguishes the square from the solid circle. The hollow circle also has a tinted center.
    const whiteArea = whitePixels / (bounds.width * bounds.height)
    assert.ok(whiteArea >= minArea && whiteArea <= maxArea, `${id} white glyph area ${whiteArea}`)
    return { id, whitePixels, whiteArea, centerFilled }
  })
  return { passed: true, paletteCount: 18, artworkBounds, symbolExtentRange: { min: Math.min(...extents), max: Math.max(...extents) }, glyphs, tolerance: 2 }
}
