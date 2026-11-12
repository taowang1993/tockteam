import assert from 'node:assert/strict'
import test from 'node:test'
// @ts-expect-error First-party fixed native SVG pixel evaluator.
import { CASE_IDS, evaluateNativeSVGArtworkFrames } from '../scripts/raycast-native-svg-artwork-pixels.mjs'

type Appearance = 'light' | 'dark'
const appearances: Appearance[] = ['light', 'dark']
const targets = ['status', 'row']
const colors: Record<Appearance, {root: number[]; themed: number[]; tint: number[]}> = {
  light: { root: [161, 26, 255, 255], themed: [24, 216, 48, 255], tint: [255, 0, 0, 255] },
  dark: { root: [240, 128, 32, 255], themed: [24, 48, 232, 255], tint: [0, 0, 255, 255] },
}

function canvas() { return Buffer.alloc(32 * 32 * 4) }
function set(bytes: Buffer, x: number, y: number, rgba: number[]) { Buffer.from(rgba).copy(bytes, (y * 32 + x) * 4) }
function solid(rgba: number[]) {
  const bytes = canvas()
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) set(bytes, x, y, rgba)
  return bytes
}
function glyphs(positions: number[], rgba = [255, 0, 0, 255]) {
  const bytes = canvas(), pattern = ['1110', '1001', '1001', '1110', '1001', '1001', '1110']
  for (const x0 of positions) for (let y = 0; y < pattern.length; y++) for (let x = 0; x < 4; x++) {
    if (pattern[y]?.[x] === '1') set(bytes, x0 + x, 16 + y, rgba)
  }
  return bytes
}
function roundedMask(circle = false) {
  const bytes = canvas()
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const inside = circle
      ? (x - 15.5) ** 2 + (y - 15.5) ** 2 <= 15.5 ** 2
      : x >= 5 || y >= 5 ? x <= 26 && y <= 26 : (x - 5) ** 2 + (y - 5) ** 2 <= 25
    if (inside) set(bytes, x, y, [255, 255, 255, 255])
  }
  return bytes
}
function gradientLeft() {
  const bytes = canvas()
  for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) {
    const t = x / 15
    set(bytes, x, y, [Math.round(255 * (1 - t)), 0, Math.round(255 * t), 255])
  }
  return bytes
}
function emoji() {
  const bytes = canvas()
  for (let y = 7; y <= 24; y++) for (let x = 7; x <= 24; x++) {
    if ((x - 15.5) ** 2 + (y - 15.5) ** 2 <= 8.5 ** 2) {
      const rgba = y < 15 ? [252, 190, 45, 255] : [235, 105, 40, 255]
      set(bytes, x, y, rgba)
    }
  }
  set(bytes, 12, 13, [20, 30, 60, 255]); set(bytes, 20, 13, [20, 30, 60, 255])
  return bytes
}
function rowPixels(id: string, appearance: Appearance) {
  switch (id) {
    case 'themed-primary': case 'fallback-only': return solid(colors[appearance].themed)
    case 'template-white': return solid(appearance === 'light' ? [0, 0, 0, 216] : [255, 255, 255, 216])
    case 'tint-white': return solid(colors[appearance].tint)
    case 'circle-mask': return roundedMask(true)
    case 'rounded-rectangle-mask': return roundedMask(false)
    case 'plain-white-control': return solid([255, 255, 255, 255])
    case 'gradient-left-half-clip': case 'gradient-left-half-direct-control': return gradientLeft()
    case 'white-mask-red-rect': case 'plain-red-mask-control': return solid([255, 0, 0, 255])
    case 'arcs-fixed-line-corner': return glyphs([4, 12], [255, 0, 0, 255])
    case 'soft-hyphen-plain-ab': case 'soft-hyphen-ab': return glyphs([2, 8])
    case 'soft-hyphen-positioned-x': case 'plain-x-control': return glyphs([2, 16])
    case 'color-emoji-red': case 'color-emoji-blue-shy-spans': return emoji()
    case 'leading-shy-end-span': case 'plain-end-anchor-control': return glyphs([18, 24])
    default: throw new Error(`Unknown synthetic case ${id}`)
  }
}

function fixture() {
  const generations = Object.fromEntries(CASE_IDS.map((id: string) => [id, `generation-${id}`]))
  const frames: any[] = []
  for (const id of CASE_IDS) for (const appearance of appearances) for (const target of targets) {
    const rgba = target === 'status' ? solid(colors[appearance].root) : rowPixels(id, appearance)
    frames.push({
      id, appearance, target, part: target, state: 'sampled', statusVisible: true, menuAttached: true,
      itemIdentity: { statusTitle: 'Owned SVG Menu', title: 'SVG Artwork', eventId: 'action-0', generation: generations[id], rowIdentity: 'action:action-0' },
      width: 32, height: 32, scale: 2, pointSize: [16, 16], colorSpace: 'sRGB', samplesPerPixel: 4,
      bitsPerSample: 8, channelOrder: 'RGBA', rowOrder: 'CGBitmapContext.data-forward', template: id === 'template-white',
      labelColorRGBA: appearance === 'light' ? [0, 0, 0, 216] : [255, 255, 255, 216],
      rgbaBase64: rgba.toString('base64'),
    })
  }
  return { frames, generations }
}
function copyFixture() {
  const { frames, generations } = fixture()
  return { frames: frames.map(frame => ({ ...frame, itemIdentity: { ...frame.itemIdentity }, pointSize: [...frame.pointSize] })), generations: { ...generations } }
}
function flipFirstPixel(frame: any) {
  const bytes = Buffer.from(frame.rgbaBase64, 'base64'); bytes.writeUInt8(bytes.readUInt8(0) ^ 1, 0); frame.rgbaBase64 = bytes.toString('base64')
}

test('fixed 80-frame observer batch passes identity, image-format, marker, and pair checks', () => {
  const { frames, generations } = fixture()
  assert.deepEqual(evaluateNativeSVGArtworkFrames(frames, generations), {
    cases: 20, frames: 80, appearances, targets, checksPassed: true,
    pixelFormat: '32×32, straight RGBA, sRGB; observer row order CGBitmapContext.data-forward', arcsGeometryVerified: false,
  })
})

test('rejects missing, duplicate, misordered, wrong-generation, and wrong-identity samples', () => {
  const missing = copyFixture(); missing.frames.pop()
  assert.throws(() => evaluateNativeSVGArtworkFrames(missing.frames, missing.generations), /exactly 80/u)

  const duplicate = copyFixture(); duplicate.frames[3] = { ...duplicate.frames[2] }
  assert.throws(() => evaluateNativeSVGArtworkFrames(duplicate.frames, duplicate.generations), /target identity changed/u)

  const generation = copyFixture(); generation.frames[5].itemIdentity.generation = 'stale-packet'
  assert.throws(() => evaluateNativeSVGArtworkFrames(generation.frames, generation.generations), /packet generation changed/u)

  const identity = copyFixture(); identity.frames[1].itemIdentity.statusTitle = 'Other Menu'
  assert.throws(() => evaluateNativeSVGArtworkFrames(identity.frames, identity.generations), /Owned SVG Menu/u)

  const invisible = copyFixture(); invisible.frames[0].state = 'no-image'
  assert.throws(() => evaluateNativeSVGArtworkFrames(invisible.frames, invisible.generations), /did not produce an image/u)
})

test('rejects fallback-color regressions and status/row swaps', () => {
  const fallback = copyFixture(); flipFirstPixel(fallback.frames[7])
  assert.throws(() => evaluateNativeSVGArtworkFrames(fallback.frames, fallback.generations), /Fallback themed row/u)

  const swapped = copyFixture()
  const status = swapped.frames[0].rgbaBase64
  swapped.frames[0].rgbaBase64 = swapped.frames[1].rgbaBase64
  swapped.frames[1].rgbaBase64 = status
  assert.throws(() => evaluateNativeSVGArtworkFrames(swapped.frames, swapped.generations), /root marker|confused/u)
})

test('rejects a broken same-route pixel-equivalence control', () => {
  const broken = copyFixture()
  const row = broken.frames.find(frame => frame.id === 'soft-hyphen-ab' && frame.appearance === 'dark' && frame.target === 'row')
  assert.ok(row)
  flipFirstPixel(row)
  assert.throws(() => evaluateNativeSVGArtworkFrames(broken.frames, broken.generations), /Plain AB\/SHY AB/u)
})

test('rejects a consistent foreign row identity instead of the production action identity', () => {
  const { frames, generations } = copyFixture()
  for (const frame of frames.slice(0, 4)) frame.itemIdentity.rowIdentity = 'foreign-row'
  assert.throws(() => evaluateNativeSVGArtworkFrames(frames, generations), /row identity/u)
})

test('rejects identical wrong gradient and white-mask pair outputs', () => {
  for (const ids of [['gradient-left-half-clip', 'gradient-left-half-direct-control'], ['white-mask-red-rect', 'plain-red-mask-control']]) {
    const { frames, generations } = copyFixture()
    for (const frame of frames) if (frame.target === 'row' && ids.includes(frame.id)) frame.rgbaBase64 = solid([0, 0, 255, 255]).toString('base64')
    assert.throws(() => evaluateNativeSVGArtworkFrames(frames, generations), /gradient|red control/iu)
  }
})

test('rejects transparent tint centers and a circle substituted for the rounded rectangle', () => {
  const tint = copyFixture(), tintFrame = tint.frames.find(frame => frame.id === 'tint-white' && frame.appearance === 'light' && frame.target === 'row')!
  const bytes = Buffer.from(tintFrame.rgbaBase64, 'base64'); bytes[(16 * 32 + 16) * 4 + 3] = 0
  tintFrame.rgbaBase64 = bytes.toString('base64')
  assert.throws(() => evaluateNativeSVGArtworkFrames(tint.frames, tint.generations), /tint/iu)
  const mask = copyFixture()
  for (const frame of mask.frames) if (frame.id === 'rounded-rectangle-mask' && frame.target === 'row') frame.rgbaBase64 = roundedMask(true).toString('base64')
  assert.throws(() => evaluateNativeSVGArtworkFrames(mask.frames, mask.generations), /Rounded rectangle/iu)
})

test('rejects arbitrary colored template outputs and monochrome emoji controls', () => {
  const template = copyFixture()
  for (const frame of template.frames) if (frame.id === 'template-white' && frame.target === 'row') frame.rgbaBase64 = solid(frame.appearance === 'light' ? [255, 0, 0, 255] : [0, 0, 255, 255]).toString('base64')
  assert.throws(() => evaluateNativeSVGArtworkFrames(template.frames, template.generations), /Template/iu)
  const emoji = copyFixture()
  for (const frame of emoji.frames) if (frame.target === 'row' && ['color-emoji-red', 'color-emoji-blue-shy-spans'].includes(frame.id)) frame.rgbaBase64 = glyphs([2, 8]).toString('base64')
  assert.throws(() => evaluateNativeSVGArtworkFrames(emoji.frames, emoji.generations), /emoji/iu)
})

test('template pixels must match independently resolved AppKit label color including opacity', () => {
  const { frames, generations } = copyFixture()
  for (const frame of frames) if (frame.id === 'template-white' && frame.target === 'row') {
    const color = frame.appearance === 'light' ? [0, 0, 0, 1] : [255, 255, 255, 1]
    frame.rgbaBase64 = solid(color).toString('base64')
  }
  assert.throws(() => evaluateNativeSVGArtworkFrames(frames, generations), /Template.*label color/u)
})
