import assert from 'node:assert/strict'

export const CASE_IDS = Object.freeze([
  'themed-primary', 'fallback-only', 'template-white', 'tint-white', 'circle-mask', 'rounded-rectangle-mask',
  'plain-white-control', 'gradient-left-half-clip', 'gradient-left-half-direct-control', 'white-mask-red-rect',
  'plain-red-mask-control', 'arcs-fixed-line-corner', 'soft-hyphen-plain-ab', 'soft-hyphen-ab',
  'soft-hyphen-positioned-x', 'plain-x-control', 'color-emoji-red', 'color-emoji-blue-shy-spans',
  'leading-shy-end-span', 'plain-end-anchor-control',
])

const appearances = ['light', 'dark']
const targets = ['status', 'row']
const pixelsPerFrame = 32 * 32
const pixelBytes = pixelsPerFrame * 4
const marker = Object.freeze({ light: [161, 26, 255, 255], dark: [240, 128, 32, 255] })

function expectedGenerationMap(value) {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value), 'Expected generation map keyed by fixed case ID')
  assert.deepEqual(Object.keys(value).sort(), [...CASE_IDS].sort(), 'Generation map must cover exactly the fixed cases')
  for (const id of CASE_IDS) assert.ok(typeof value[id] === 'string' && value[id].length > 0, `Missing expected generation for ${id}`)
  return value
}

function decodeFrame(frame, id, appearance, target, generations) {
  assert.ok(frame && typeof frame === 'object', 'Every SVG artwork frame must be an object')
  assert.equal(frame.id, id, 'Fixed frame order or case identity changed')
  assert.equal(frame.appearance, appearance, `${id} appearance identity changed`)
  assert.equal(frame.target, target, `${id} target identity changed`)
  assert.equal(frame.part, target, `${id} target does not match observer part`)
  assert.equal(frame.state, 'sampled', `${id}/${appearance}/${target} did not produce an image`)
  assert.equal(frame.statusVisible, true, `${id}/${appearance}/${target} status item is not visible`)
  assert.equal(frame.menuAttached, true, `${id}/${appearance}/${target} menu is not attached`)

  const identity = frame.itemIdentity
  assert.ok(identity && typeof identity === 'object', `${id} has no native item identity`)
  assert.equal(identity.statusTitle, 'Owned SVG Menu')
  assert.equal(identity.title, 'SVG Artwork')
  assert.equal(identity.eventId, 'action-0', 'Fixed action identity changed')
  assert.equal(identity.generation, generations[id], `${id} packet generation changed`)
  assert.equal(identity.rowIdentity, 'action:action-0', `${id} row identity must match the production action`)

  assert.equal(frame.width, 32); assert.equal(frame.height, 32)
  assert.equal(frame.scale, 2); assert.deepEqual(frame.pointSize, [16, 16])
  assert.equal(frame.colorSpace, 'sRGB'); assert.equal(frame.samplesPerPixel, 4); assert.equal(frame.bitsPerSample, 8)
  assert.equal(frame.channelOrder, 'RGBA'); assert.equal(frame.rowOrder, 'CGBitmapContext.data-forward')
  assert.equal(typeof frame.template, 'boolean', 'Observer template metadata must remain present, but is not interpreted as the row policy')
  assert.equal(typeof frame.rgbaBase64, 'string')
  assert.ok(frame.rgbaBase64.length > 0 && frame.rgbaBase64.length <= 8192, 'RGBA payload exceeds observer bound')
  const bytes = Buffer.from(frame.rgbaBase64, 'base64')
  assert.equal(bytes.toString('base64'), frame.rgbaBase64, 'RGBA payload is not canonical base64')
  assert.equal(bytes.length, pixelBytes, 'RGBA payload must contain exactly 32×32 straight RGBA bytes')
  return bytes
}

function pixel(bytes, x, y) {
  const offset = (y * 32 + x) * 4
  return [...bytes.subarray(offset, offset + 4)]
}

function equalPixels(a, b, label) {
  assert.deepEqual(a, b, `${label} must be an exact same-route pixel match`)
}

function nonempty(bytes, label) {
  let visible = 0
  for (let index = 3; index < bytes.length; index += 4) if (bytes[index] !== 0) visible++
  assert.ok(visible > 0, `${label} is empty`)
  return visible
}

function solid(bytes, rgba, label) {
  for (let offset = 0; offset < bytes.length; offset += 4) {
    assert.deepEqual([...bytes.subarray(offset, offset + 4)], rgba, `${label} is not the expected full-rect color`)
  }
}

function compareCases(rows, a, b, appearance, label) {
  equalPixels(rows.get(`${a}:${appearance}`), rows.get(`${b}:${appearance}`), label)
}

/** Evaluate only fixed first-party frames sampled by the owned native menu observer. */
export function evaluateNativeSVGArtworkFrames(frames, expectedGenerations) {
  assert.ok(Array.isArray(frames) && frames.length === CASE_IDS.length * appearances.length * targets.length,
    'Require exactly 80 fixed SVG artwork frames')
  const generations = expectedGenerationMap(expectedGenerations)
  const decoded = new Map()
  let index = 0
  for (const id of CASE_IDS) for (const appearance of appearances) for (const target of targets) {
    const bytes = decodeFrame(frames[index++], id, appearance, target, generations)
    decoded.set(`${id}:${appearance}:${target}`, bytes)
  }

  const rows = new Map(), labelColors = new Map()
  for (const id of CASE_IDS) for (const appearance of appearances) {
    const status = decoded.get(`${id}:${appearance}:status`)
    const row = decoded.get(`${id}:${appearance}:row`)
    solid(status, marker[appearance], `${id}/${appearance} root marker`)
    nonempty(row, `${id}/${appearance} row artwork`)
    assert.notDeepEqual(row, status, `${id}/${appearance} root marker and row artwork were swapped or confused`)
    rows.set(`${id}:${appearance}`, row)
    if (id === 'template-white') {
      const frame = frames.find(frame => frame.id === id && frame.appearance === appearance && frame.target === 'row')
      assert.ok(Array.isArray(frame.labelColorRGBA) && frame.labelColorRGBA.length === 4 && frame.labelColorRGBA.every(value => Number.isInteger(value) && value >= 0 && value <= 255), 'Template AppKit label color oracle is missing')
      labelColors.set(appearance, frame.labelColorRGBA)
    }
  }

  const themed = { light: [24, 216, 48, 255], dark: [24, 48, 232, 255] }
  for (const appearance of appearances) {
    const primary = rows.get(`themed-primary:${appearance}`)
    const fallback = rows.get(`fallback-only:${appearance}`)
    solid(primary, themed[appearance], `Primary themed row (${appearance})`)
    solid(fallback, themed[appearance], `Fallback themed row (${appearance})`)
    equalPixels(primary, fallback, `Primary/fallback themed row (${appearance})`)

    const template = rows.get(`template-white:${appearance}`), templateColor = pixel(template, 16, 16)
    assert.deepEqual(templateColor, labelColors.get(appearance), 'Template pixels must match AppKit label color including opacity')
    solid(template, templateColor, `Template-policy row (${appearance})`)
    assert.ok(templateColor[3] > 0 && templateColor[0] === templateColor[1] && templateColor[1] === templateColor[2], 'Template label color must be visible and neutral')
    solid(rows.get(`tint-white:${appearance}`), appearance === 'light' ? [255, 0, 0, 255] : [0, 0, 255, 255], `Explicit ${appearance} tint`)

    const circle = rows.get(`circle-mask:${appearance}`), rounded = rows.get(`rounded-rectangle-mask:${appearance}`)
    const plainWhite = rows.get(`plain-white-control:${appearance}`)
    assert.deepEqual(pixel(circle, 16, 16), [255, 255, 255, 255], 'Circle mask center must remain white')
    assert.deepEqual(pixel(rounded, 16, 16), [255, 255, 255, 255], 'Rounded rectangle mask center must remain white')
    assert.equal(pixel(circle, 0, 0)[3], 0, 'Circle mask corner must be transparent')
    assert.equal(pixel(rounded, 0, 0)[3], 0, 'Rounded rectangle mask corner must be transparent')
    assert.equal(pixel(circle, 2, 2)[3], 0, 'Circle mask must remove a point outside its radius')
    assert.deepEqual(pixel(rounded, 2, 2), [255, 255, 255, 255], 'Rounded rectangle mask must retain its distinct corner region')
    assert.deepEqual(pixel(plainWhite, 0, 0), [255, 255, 255, 255], 'Unmasked white control corner must remain opaque')
    assert.deepEqual(pixel(plainWhite, 16, 16), [255, 255, 255, 255], 'Unmasked white control center must remain white')

    const gradient = rows.get(`gradient-left-half-direct-control:${appearance}`)
    const near = pixel(gradient, 2, 16), far = pixel(gradient, 13, 16)
    assert.ok(near[3] === 255 && far[3] === 255 && near[1] === 0 && far[1] === 0 && near[0] > far[0] && near[2] < far[2], 'User-space gradient must vary from red toward blue on the left')
    for (let y = 0; y < 32; y++) for (let x = 17; x < 32; x++) assert.equal(pixel(gradient, x, y)[3], 0, 'User-space gradient right half must be transparent')
    compareCases(rows, 'gradient-left-half-clip', 'gradient-left-half-direct-control', appearance, 'User-space gradient clip/direct control')
    solid(rows.get(`plain-red-mask-control:${appearance}`), [255, 0, 0, 255], 'Plain red control')
    compareCases(rows, 'white-mask-red-rect', 'plain-red-mask-control', appearance, 'White luminance mask/plain red control')
    compareCases(rows, 'soft-hyphen-plain-ab', 'soft-hyphen-ab', appearance, 'Plain AB/SHY AB')
    compareCases(rows, 'soft-hyphen-positioned-x', 'plain-x-control', appearance, 'Positioned SHY/plain x control')
    compareCases(rows, 'color-emoji-red', 'color-emoji-blue-shy-spans', appearance, 'Emoji/blue SHY spans')
    const emoji = rows.get(`color-emoji-red:${appearance}`), colors = new Set()
    for (let offset = 0; offset < emoji.length; offset += 4) if (emoji[offset + 3] >= 128) colors.add(emoji.subarray(offset, offset + 3).toString('hex'))
    assert.ok(colors.size > 1, 'Color emoji must retain multiple intrinsic colors')
    compareCases(rows, 'leading-shy-end-span', 'plain-end-anchor-control', appearance, 'Leading SHY end-anchor/plain end-anchor')

    const arcs = rows.get(`arcs-fixed-line-corner:${appearance}`)
    nonempty(arcs, 'Existing arcs line-corner sample') // Presence only; no arcs geometry oracle is claimed.
  }
  assert.ok(pixel(rows.get('template-white:light'), 16, 16)[0] < pixel(rows.get('template-white:dark'), 16, 16)[0], 'Template label color must become lighter in dark appearance')
  return Object.freeze({ cases: CASE_IDS.length, frames: frames.length, appearances: [...appearances], targets: [...targets], checksPassed: true,
    pixelFormat: '32×32, straight RGBA, sRGB; observer row order CGBitmapContext.data-forward', arcsGeometryVerified: false })
}
