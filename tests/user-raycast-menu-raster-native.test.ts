import assert from 'node:assert/strict'
import type { ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { userRaycastMenuRaster } from '../src/user-raycast-menu-raster.ts'
import { menuGIF, menuJPEG, menuWebP } from './fixtures/user-raycast-menu-rasters.ts'
// @ts-expect-error First-party macOS toolchain resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
import { hasOwnedChildRetired, spawnOwnedChild as spawn, stopOwnedChild } from '../src/user-raycast-process.ts'

type Case = Readonly<{ name: string; mime: string; bytes: Buffer }>
type NativeResult = Readonly<{ width: number; height: number; frames: number; orientation: number; hex: string }>
type Transform = Readonly<{ a: number; b: number; c: number; d: number; tx: number; ty: number; width: number; height: number }>
type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>

const decode = (source: string): Buffer => Buffer.from(source.slice(source.indexOf(',') + 1), 'base64')
const be16 = (value: number): Buffer => { const bytes = Buffer.alloc(2); bytes.writeUInt16BE(value); return bytes }
function exifOrientation(value: number, little: boolean): Buffer {
  const bytes = Buffer.alloc(26); bytes.write(little ? 'II' : 'MM', 0, 'ascii')
  const w16 = (n: number, at: number) => little ? bytes.writeUInt16LE(n, at) : bytes.writeUInt16BE(n, at)
  const w32 = (n: number, at: number) => little ? bytes.writeUInt32LE(n, at) : bytes.writeUInt32BE(n, at)
  w16(42, 2); w32(8, 4); w16(1, 8); w16(0x112, 10); w16(3, 12); w32(1, 14); w16(value, 18)
  return Buffer.concat([Buffer.from('Exif\0\0'), bytes])
}
const segment = (marker: number, data: Buffer): Buffer => Buffer.concat([Buffer.from([255, marker]), be16(data.length + 2), data])
function jpegWithApp1(source: Buffer, payload: Buffer): Buffer { return Buffer.concat([source.subarray(0, 2), segment(0xe1, payload), source.subarray(2)]) }
function malformedJpegOrientation(): Buffer {
  const bytes = Buffer.from('II\x2a\x00\xff\xff\xff\xff')
  return jpegWithApp1(decode(menuJPEG), Buffer.concat([Buffer.from('Exif\0\0'), bytes]))
}

function gifImageBlock(source = decode(menuGIF)): { prefix: Buffer; image: Buffer; palette: Buffer } {
  const packed = source[10]!, colors = packed & 128 ? 1 << ((packed & 7) + 1) : 0, start = 13 + colors * 3
  let offset = start
  while (offset < source.length && source[offset] !== 0x2c) {
    if (source[offset] === 0x21) { offset += 2; while (offset < source.length) { const size = source[offset++]!; if (!size) break; offset += size } continue }
    throw Error('GIF fixture did not contain an image descriptor')
  }
  if (source[offset] !== 0x2c || offset + 10 > source.length) throw Error('GIF fixture image descriptor is malformed')
  const imageStart = offset, descriptor = Buffer.from(source.subarray(offset, offset + 10)), local = descriptor[9]! & 128 ? 1 << ((descriptor[9]! & 7) + 1) : 0
  offset += 10 + local * 3
  if (offset >= source.length) throw Error('GIF fixture palette is truncated')
  offset++
  while (offset < source.length) { const size = source[offset++]!; if (!size) break; offset += size }
  if (offset > source.length) throw Error('GIF fixture image data is truncated')
  return { prefix: source.subarray(0, start), image: source.subarray(imageStart, offset), palette: source.subarray(13, start) }
}
function gifFrame(x = 0, localPalette = false): Buffer {
  const fixture = gifImageBlock(), descriptor = Buffer.from(fixture.image.subarray(0, 10))
  descriptor.writeUInt16LE(x, 1); descriptor[9] = localPalette ? 0x87 : 0
  const dataOffset = 10 + ((fixture.image[9]! & 128) ? 3 * (1 << ((fixture.image[9]! & 7) + 1)) : 0)
  const imageData = fixture.image.subarray(dataOffset)
  return Buffer.concat([descriptor, localPalette ? fixture.palette : Buffer.alloc(0), imageData])
}
function gifLocalTwoColorFrame(x = 0): Buffer {
  const descriptor = Buffer.alloc(10); descriptor[0] = 0x2c; descriptor.writeUInt16LE(x, 1); descriptor.writeUInt16LE(2, 5); descriptor.writeUInt16LE(2, 7); descriptor[9] = 0x80
  return Buffer.concat([descriptor, Buffer.from([255, 0, 0, 0, 255, 0, 2, 2, 0x44, 1, 0])])
}
function plainText(options: { x?: number; y?: number; width?: number; height?: number; cellWidth?: number; cellHeight?: number; foreground?: number; background?: number } = {}): Buffer {
  const header = Buffer.alloc(12)
  header.writeUInt16LE(options.x ?? 0, 0); header.writeUInt16LE(options.y ?? 0, 2)
  header.writeUInt16LE(options.width ?? 2, 4); header.writeUInt16LE(options.height ?? 2, 6)
  header[8] = options.cellWidth ?? 1; header[9] = options.cellHeight ?? 1
  header[10] = options.foreground ?? 0; header[11] = options.background ?? 1
  return Buffer.concat([Buffer.from([0x21, 0x01, 12]), header, Buffer.from([1, 0x41, 0])])
}
function graphicControl(index: number, enabled = true): Buffer {
  return Buffer.from([0x21, 0xf9, 4, enabled ? 1 : 0, 0, 0, index, 0])
}
function gifWithPalette(options: { width?: number; height?: number; packed?: number; background?: number; palette?: Buffer; blocks: Buffer[] }): Buffer {
  const width = options.width ?? 2, height = options.height ?? 2, screen = Buffer.alloc(7)
  screen.writeUInt16LE(width, 0); screen.writeUInt16LE(height, 2); screen[4] = options.packed ?? 0x80; screen[5] = options.background ?? 0
  return Buffer.concat([Buffer.from('GIF89a'), screen, options.palette ?? Buffer.from([255, 0, 0, 0, 255, 0]), ...options.blocks, Buffer.from([0x3b])])
}
function gifWithFrames(frames: Buffer[], comment = true, width = 2): Buffer {
  const { prefix: originalPrefix } = gifImageBlock(), prefix = Buffer.from(originalPrefix)
  prefix.writeUInt16LE(width, 6)
  const metadata = comment ? Buffer.from([0x21, 0xfe, 3, 0x6d, 0x65, 0x74, 0]) : Buffer.alloc(0)
  return Buffer.concat([prefix, metadata, ...frames, Buffer.from([0x3b])])
}

function chunk(kind: string, data: Buffer): Buffer {
  const bytes = Buffer.alloc(8 + data.length + (data.length & 1)); bytes.write(kind, 0, 'ascii'); bytes.writeUInt32LE(data.length, 4); data.copy(bytes, 8); return bytes
}
function webp(chunks: Buffer[]): Buffer {
  const body = Buffer.concat([Buffer.from('WEBP'), ...chunks]), head = Buffer.alloc(8); head.write('RIFF'); head.writeUInt32LE(body.length, 4); return Buffer.concat([head, body])
}
function webpChunks(bytes: Buffer): Array<{ kind: string; data: Buffer }> {
  const chunks: Array<{ kind: string; data: Buffer }> = []
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const size = bytes.readUInt32LE(offset + 4), end = offset + 8 + size
    chunks.push({ kind: bytes.toString('ascii', offset, offset + 4), data: bytes.subarray(offset + 8, end) }); offset = end + (size & 1)
  }
  return chunks
}
function vp8x(width: number, height: number, flags = 0): Buffer {
  const data = Buffer.alloc(10); data[0] = flags; data.writeUIntLE(width - 1, 4, 3); data.writeUIntLE(height - 1, 7, 3); return chunk('VP8X', data)
}
function fixtureVP8L(): Buffer {
  const source = decode(menuWebP)
  let offset = 12
  while (offset + 8 <= source.length) {
    const size = source.readUInt32LE(offset + 4), end = offset + 8 + size + (size & 1)
    if (source.toString('ascii', offset, offset + 4) === 'VP8L') return Buffer.from(source.subarray(offset, end))
    offset = end
  }
  throw Error('WebP fixture has no VP8L image chunk')
}
function webpFrame(x: number, image = fixtureVP8L(), options: { nestedUnknown?: boolean; flags?: number } = {}): Buffer {
  const fields = Buffer.alloc(16); fields.writeUIntLE(x / 2, 0, 3); fields.writeUIntLE(1, 6, 3); fields.writeUIntLE(1, 9, 3)
  fields.writeUIntLE(17, 12, 3); fields[15] = options.flags ?? 0
  const unknown = options.nestedUnknown ? [chunk('JUNK', Buffer.from([0x41, 0x42, 0x43]))] : []
  return chunk('ANMF', Buffer.concat([fields, ...unknown, image]))
}
function cases(): Case[] {
  const result: Case[] = [
    { name: 'fixture-jpeg', mime: 'image/jpeg', bytes: decode(menuJPEG) },
    { name: 'fixture-gif', mime: 'image/gif', bytes: decode(menuGIF) },
    { name: 'fixture-webp', mime: 'image/webp', bytes: decode(menuWebP) },
    { name: 'gif-two-frames-offset-local-palette', mime: 'image/gif', bytes: gifWithFrames([gifFrame(), gifFrame(2, true)], true, 4) },
    { name: 'gif-no-global-local-palette', mime: 'image/gif', bytes: gifWithPalette({ packed: 0, palette: Buffer.alloc(0), blocks: [gifLocalTwoColorFrame()] }) },
    { name: 'gif-plain-text-valid', mime: 'image/gif', bytes: gifWithPalette({ blocks: [plainText(), gifFrame()] }) },
    { name: 'gif-plain-text-transparency-valid', mime: 'image/gif', bytes: gifWithPalette({ blocks: [graphicControl(1), plainText(), gifFrame()] }) },
    { name: 'gif-plain-text-count-128', mime: 'image/gif', bytes: gifWithPalette({ blocks: [...Array.from({ length: 127 }, () => plainText()), gifFrame()] }) },
    { name: 'gif-plain-text-zero-cell-height', mime: 'image/gif', bytes: gifWithPalette({ blocks: [plainText({ cellHeight: 0 }), gifFrame()] }) },
    { name: 'gif-plain-text-background-index-outside-gct', mime: 'image/gif', bytes: gifWithPalette({ blocks: [plainText({ background: 2 }), gifFrame()] }) },
    { name: 'webp-animation-drops-unknown-nested', mime: 'image/webp', bytes: webp([vp8x(4, 2, 2), chunk('ANIM', Buffer.alloc(6)), webpFrame(0), webpFrame(2, fixtureVP8L(), { nestedUnknown: true, flags: 3 })]) },
    { name: 'gif-background-index-outside-gct', mime: 'image/gif', bytes: gifWithPalette({ background: 2, blocks: [gifLocalTwoColorFrame()] }) },
    { name: 'gif-gce-transparency-outside-gct', mime: 'image/gif', bytes: gifWithPalette({ blocks: [graphicControl(2), gifLocalTwoColorFrame()] }) },
    { name: 'gif-plain-text-outside-canvas', mime: 'image/gif', bytes: gifWithPalette({ blocks: [plainText({ x: 1, width: 2 }), gifFrame()] }) },
    { name: 'gif-plain-text-zero-cell-width', mime: 'image/gif', bytes: gifWithPalette({ blocks: [plainText({ cellWidth: 0 }), gifFrame()] }) },
    { name: 'gif-plain-text-foreground-index-outside-gct', mime: 'image/gif', bytes: gifWithPalette({ blocks: [plainText({ foreground: 2 }), gifFrame()] }) },
    { name: 'gif-plain-text-transparency-outside-gct', mime: 'image/gif', bytes: gifWithPalette({ blocks: [graphicControl(2), plainText(), gifFrame()] }) },
    { name: 'gif-graphic-count-129', mime: 'image/gif', bytes: gifWithPalette({ blocks: [...Array.from({ length: 128 }, () => plainText()), gifFrame()] }) },
    { name: 'webp-animation-and-exif', mime: 'image/webp', bytes: webp([vp8x(4, 2, 0x2e), chunk('EXIF', exifOrientation(7, false)), chunk('ANIM', Buffer.alloc(6)), webpFrame(0), webpFrame(2)]) },
    { name: 'webp-extended-still', mime: 'image/webp', bytes: webp([vp8x(2, 2, 0x2c), chunk('ICCP', Buffer.from([1, 2, 3])), chunk('EXIF', exifOrientation(3, true)), fixtureVP8L()]) },
    { name: 'jpeg-bad-exif-offset', mime: 'image/jpeg', bytes: malformedJpegOrientation() },
    { name: 'wrong-mime', mime: 'image/png', bytes: decode(menuJPEG) },
  ]
  for (const little of [false, true]) for (let value = 1; value <= 8; value++) {
    result.push({ name: `jpeg-orientation-${little ? 'le' : 'be'}-${value}`, mime: 'image/jpeg', bytes: jpegWithApp1(decode(menuJPEG), exifOrientation(value, little)) })
  }
  const originals = result.slice(0, 13)
  for (const source of originals) {
    const limit = Math.min(source.bytes.length, 24)
    for (let offset = 0; offset < limit; offset += 3) {
      const changed = Buffer.from(source.bytes); changed[offset] = changed[offset]! ^ 0x40
      result.push({ name: `${source.name}-flip-${offset}`, mime: source.mime, bytes: changed })
      const highBit = Buffer.from(source.bytes); highBit[offset] = highBit[offset]! ^ 0x80
      result.push({ name: `${source.name}-high-bit-${offset}`, mime: source.mime, bytes: highBit })
    }
    for (const length of [0, 1, 2, 8, source.bytes.length - 2, source.bytes.length - 1]) {
      result.push({ name: `${source.name}-truncate-${length}`, mime: source.mime, bytes: source.bytes.subarray(0, Math.max(0, length)) })
    }
  }
  return result
}

const nativeSource = String.raw`#include "user-raycast-menu-raster.h"
#include <iostream>
#include <sstream>
#include <string>
using namespace UserRaycastMenuRaster;
int main() {
  std::string line;
  while (std::getline(std::cin, line)) {
    if (line.size() > 140000) { std::cout << "null\n"; continue; }
    std::istringstream fields(line); std::string mode; fields >> mode;
    if (mode == "transform" || mode == "transform-svg" || mode == "transform-limit") {
      size_t width = 0, height = 0; unsigned orientation = 0;
      if (!(fields >> width >> height >> orientation)) { std::cout << "null\n"; continue; }
      size_t maxDimension = mode == "transform-svg" ? 4096 : 256;
      if (mode == "transform-limit" && !(fields >> maxDimension)) { std::cout << "null\n"; continue; }
      auto value = orientationTransform(width, height, orientation, maxDimension);
      if (!value) { std::cout << "null\n"; continue; }
      std::cout << "{\"a\":" << value->a << ",\"b\":" << value->b << ",\"c\":" << value->c << ",\"d\":" << value->d
        << ",\"tx\":" << value->tx << ",\"ty\":" << value->ty << ",\"width\":" << value->width << ",\"height\":" << value->height << "}\n";
      continue;
    }
    bool svg = mode == "svg", limited = mode == "read-limit";
    size_t maxDimension = svg ? 4096 : 256;
    std::string mime, hex;
    if (svg) { if (!(fields >> mime >> hex)) { std::cout << "null\n"; continue; } }
    else if (limited) { if (!(fields >> maxDimension >> mime >> hex)) { std::cout << "null\n"; continue; } }
    else { mime = mode; if (!(fields >> hex)) { std::cout << "null\n"; continue; } }
    if (hex.size() % 2) { std::cout << "null\n"; continue; }
    if (hex.size() > 131072) { std::cout << "null\n"; continue; }
    Bytes bytes; bytes.reserve(hex.size() / 2);
    auto digit = [](char c) -> int { return c >= '0' && c <= '9' ? c - '0' : c >= 'a' && c <= 'f' ? c - 'a' + 10 : c >= 'A' && c <= 'F' ? c - 'A' + 10 : -1; };
    bool valid = true;
    for (size_t i = 0; i < hex.size(); i += 2) { int a = digit(hex[i]), b = digit(hex[i + 1]); if (a < 0 || b < 0) { valid = false; break; } bytes.push_back(uint8_t(a * 16 + b)); }
    if (!valid) { std::cout << "null\n"; continue; }
    auto image = read({bytes.data(), bytes.size()}, mime, maxDimension);
    if (!image) { std::cout << "null\n"; continue; }
    std::cout << "{\"width\":" << image->width << ",\"height\":" << image->height
      << ",\"frames\":" << image->frames << ",\"orientation\":" << image->orientation << ",\"hex\":\"";
    static const char digits[] = "0123456789abcdef";
    for (uint8_t byte : image->bytes) std::cout << digits[byte >> 4] << digits[byte & 15];
    std::cout << "\"}\n";
  }
  return 0;
}`

function transformExpected(value: number): Transform | null {
  const values: Array<Transform | null> = [
    { a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0, width: 3, height: 2 },
    { a: -1, b: 0, c: 0, d: 1, tx: 3, ty: 0, width: 3, height: 2 },
    { a: -1, b: 0, c: 0, d: -1, tx: 3, ty: 2, width: 3, height: 2 },
    { a: 1, b: 0, c: 0, d: -1, tx: 0, ty: 2, width: 3, height: 2 },
    { a: 0, b: -1, c: -1, d: 0, tx: 2, ty: 3, width: 2, height: 3 },
    { a: 0, b: -1, c: 1, d: 0, tx: 0, ty: 3, width: 2, height: 3 },
    { a: 0, b: 1, c: 1, d: 0, tx: 0, ty: 0, width: 2, height: 3 },
    { a: 0, b: 1, c: -1, d: 0, tx: 2, ty: 0, width: 2, height: 3 },
  ]
  return values[value - 1] ?? null
}

async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, recordChild: (child: ChildProcess) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, total = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (target: Buffer[]) => (value: Buffer) => {
      total += value.byteLength
      if (total > outputLimit) { reject(Error(`raster parity harness exceeded its ${outputLimit}-byte output bound`)); return }
      target.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  void completed.catch(() => {})
  try {
    recordChild(child); assert.ok(child.pid); child.stdin?.end(input)
    const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error(`raster parity process timed out after ${timeoutMs}ms`)), timeoutMs) })
    return await Promise.race([completed, timeout])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true); assertStopped(child) }
}
function assertStopped(child: ChildProcess): void {
  assert.equal(hasOwnedChildRetired(child, { group: true }), true)
}

function resizeJPEG(bytes: Buffer, width: number): Buffer {
  const result = Buffer.from(bytes)
  const sof = result.findIndex((value, index) => value === 0xff && result[index + 1] === 0xc0)
  assert.ok(sof >= 0, 'JPEG fixture has a baseline SOF marker')
  result.writeUInt16BE(width, sof + 7)
  return result
}
function resizeGIF(bytes: Buffer, width: number): Buffer {
  const result = Buffer.from(bytes); result.writeUInt16LE(width, 6); return result
}
function resizeWebP(bytes: Buffer, width: number): Buffer {
  const result = Buffer.from(bytes), marker = result.indexOf(Buffer.from('VP8L'))
  assert.ok(marker >= 0, 'WebP fixture has a VP8L chunk')
  const data = marker + 8, word = result.readUInt32LE(data + 1)
  result.writeUInt32LE((word & ~0x3fff) | (width - 1), data + 1)
  return result
}
function nativeImage(value: ReturnType<typeof userRaycastMenuRaster>): NativeResult | null {
  return value ? { width: value.width, height: value.height, frames: value.frames, orientation: value.orientation, hex: value.bytes.toString('hex') } : null
}

test('pure C++ menu raster reader matches TypeScript decisions and canonical bytes', { skip: process.platform !== 'darwin', timeout: 180_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-menu-raster-native-'))
  const root = `${temporary}.noindex`; renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerChildren: ChildProcess[] = [], readerChildren: ChildProcess[] = []
  const compilerPath = join(root, 'raster-parity.cc'), binary = join(root, 'raster-parity')
  let compiler: ChildProcess | undefined, reader: ChildProcess | undefined
  let proofPassed = false
  try {
    const [clang, sdk] = userRaycastMacToolchain()
    const clangxx = join(dirname(clang), 'clang++')
    mkdirSync(join(root, 'modules'), { recursive: true })
    writeFileSync(compilerPath, nativeSource)
    compiler = spawn(clangxx, ['-std=c++17', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, compilerPath, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: join(root, 'modules') },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, child => compilerChildren.push(child))
    assert.equal(compilerChildren.length, 1)
    assert.equal(built.code, 0, `metadata-only C++ compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')

    const corpus = cases()
    const positiveNames = ['fixture-jpeg', 'fixture-gif', 'fixture-webp', 'gif-two-frames-offset-local-palette', 'gif-no-global-local-palette', 'gif-plain-text-valid', 'gif-plain-text-transparency-valid', 'gif-plain-text-count-128', 'webp-animation-and-exif', 'webp-extended-still', 'webp-animation-drops-unknown-nested']
    const negativeNames = ['gif-background-index-outside-gct', 'gif-gce-transparency-outside-gct', 'gif-plain-text-outside-canvas', 'gif-plain-text-zero-cell-width', 'gif-plain-text-zero-cell-height', 'gif-plain-text-foreground-index-outside-gct', 'gif-plain-text-background-index-outside-gct', 'gif-plain-text-transparency-outside-gct', 'gif-graphic-count-129']
    for (const name of positiveNames) { const vector = corpus.find(value => value.name === name); assert.ok(vector && userRaycastMenuRaster(vector.bytes, vector.mime), `${name} must be positively admitted`) }
    for (const name of negativeNames) { const vector = corpus.find(value => value.name === name); assert.ok(vector && !userRaycastMenuRaster(vector.bytes, vector.mime), `${name} must be rejected`) }
    const unknownFrameInput = corpus.find(value => value.name === 'webp-animation-drops-unknown-nested')!
    const unknownFrame = userRaycastMenuRaster(unknownFrameInput.bytes, unknownFrameInput.mime)
    assert.ok(unknownFrame, 'ANMF with unknown nested metadata remains admissible')
    assert.ok(!unknownFrame.bytes.includes(Buffer.from('JUNK')), 'unknown nested frame chunks are dropped')
    const frames = webpChunks(unknownFrame.bytes).filter(value => value.kind === 'ANMF')
    assert.equal(frames.length, 2); assert.equal(frames[1]!.data.readUIntLE(0, 3) * 2, 2, 'second frame offset is preserved')
    assert.equal(frames[1]!.data.readUIntLE(12, 3), 17, 'frame duration is preserved')
    assert.equal(frames[1]!.data[15], 3, 'blend/disposal flags are preserved')
    assert.ok(frames[1]!.data.includes(Buffer.from('VP8L')), 'the actual compressed frame chunk remains')
    const expected = corpus.map(({ bytes, mime }) => {
      const value = userRaycastMenuRaster(bytes, mime)
      return value ? { width: value.width, height: value.height, frames: value.frames, orientation: value.orientation, hex: value.bytes.toString('hex') } : null
    })
    const transformVectors = [1, 2, 3, 4, 5, 6, 7, 8, 0, 9].map(value => ({ name: `transform-${value}`, input: `transform 3 2 ${value}\n`, expected: transformExpected(value) }))
      .concat([{ name: 'transform-zero-width', input: 'transform 0 2 1\n', expected: null }, { name: 'transform-over-bound', input: 'transform 257 2 1\n', expected: null }])
    const dimensionSources = [
      { name: 'jpeg', mime: 'image/jpeg', source: corpus.find(value => value.name === 'fixture-jpeg')!.bytes, resize: resizeJPEG },
      { name: 'gif', mime: 'image/gif', source: corpus.find(value => value.name === 'fixture-gif')!.bytes, resize: resizeGIF },
      { name: 'webp', mime: 'image/webp', source: corpus.find(value => value.name === 'fixture-webp')!.bytes, resize: resizeWebP },
    ]
    const dimensionVectors: Array<{ name: string; input: string; expected: NativeResult | null }> = []
    for (const format of dimensionSources) {
      const narrow = format.resize(format.source, 257), wide = format.resize(format.source, 4096), over = format.resize(format.source, 4097)
      dimensionVectors.push({ name: `${format.name}-default-257`, input: `${format.mime} ${narrow.toString('hex')}\n`, expected: nativeImage(userRaycastMenuRaster(narrow, format.mime)) })
      dimensionVectors.push({ name: `${format.name}-svg-4096`, input: `svg ${format.mime} ${wide.toString('hex')}\n`, expected: nativeImage(userRaycastMenuRaster(wide, format.mime, 4096)) })
      dimensionVectors.push({ name: `${format.name}-svg-4097`, input: `svg ${format.mime} ${over.toString('hex')}\n`, expected: nativeImage(userRaycastMenuRaster(over, format.mime, 4096)) })
      dimensionVectors.push({ name: `${format.name}-invalid-limit`, input: `read-limit 512 ${format.mime} ${wide.toString('hex')}\n`, expected: nativeImage(userRaycastMenuRaster(wide, format.mime, 512 as 256 | 4096)) })
    }
    const dimensionTransforms = [
      { name: 'transform-svg-4096', input: 'transform-svg 4096 2 1\n', expected: { a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0, width: 4096, height: 2 } },
      { name: 'transform-svg-4097', input: 'transform-svg 4097 2 1\n', expected: null },
      { name: 'transform-default-4096', input: 'transform 4096 2 1\n', expected: null },
      { name: 'transform-invalid-limit', input: 'transform-limit 4096 2 1 512\n', expected: null },
    ]
    const input = corpus.map(({ bytes, mime }) => `${mime} ${bytes.toString('hex')}\n`).join('')
      + transformVectors.map(value => value.input).join('') + dimensionVectors.map(value => value.input).join('') + dimensionTransforms.map(value => value.input).join('')
    reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const actualRun = await runOwned(reader, input, 15_000, 4 * 1024 * 1024, child => readerChildren.push(child))
    assert.equal(readerChildren.length, 1)
    assert.equal(actualRun.code, 0, `metadata-only C++ reader failed (${actualRun.signal ?? actualRun.code}): ${actualRun.stderr}`)
    assert.equal(actualRun.stderr, '')
    const lines = actualRun.stdout.trimEnd().split('\n')
    assert.equal(lines.length, corpus.length + transformVectors.length + dimensionVectors.length + dimensionTransforms.length, 'C++ reader must return one result for every bounded test vector')
    const actual = lines.map(line => JSON.parse(line) as NativeResult | Transform | null)
    for (let index = 0; index < corpus.length; index++) {
      assert.deepEqual(actual[index], expected[index], `parser parity failed for ${corpus[index]!.name} (${corpus[index]!.mime}, ${corpus[index]!.bytes.length} bytes)`)
    }
    for (let index = 0; index < transformVectors.length; index++) {
      const vector = transformVectors[index]!, result = actual[corpus.length + index]
      assert.deepEqual(result, vector.expected, `orientation mapping failed for ${vector.name}`)
      if (result && 'a' in result) {
        const corners = [[0, 0], [3, 0], [0, 2], [3, 2]].map(([x, y]) => [result.a * x! + result.c * y! + result.tx, result.b * x! + result.d * y! + result.ty])
        assert.deepEqual(corners, vector.name === 'transform-1' ? [[0,0],[3,0],[0,2],[3,2]]
          : vector.name === 'transform-2' ? [[3,0],[0,0],[3,2],[0,2]]
            : vector.name === 'transform-3' ? [[3,2],[0,2],[3,0],[0,0]]
              : vector.name === 'transform-4' ? [[0,2],[3,2],[0,0],[3,0]]
                : vector.name === 'transform-5' ? [[2,3],[2,0],[0,3],[0,0]]
                  : vector.name === 'transform-6' ? [[0,3],[0,0],[2,3],[2,0]]
                    : vector.name === 'transform-7' ? [[0,0],[0,3],[2,0],[2,3]]
                      : [[2,0],[2,3],[0,0],[0,3]], `${vector.name} corner mapping`)
      }
    }
    const dimensionOffset = corpus.length + transformVectors.length
    for (let index = 0; index < dimensionVectors.length; index++) assert.deepEqual(actual[dimensionOffset + index], dimensionVectors[index]!.expected, `${dimensionVectors[index]!.name} dimension admission`)
    const transformOffset = dimensionOffset + dimensionVectors.length
    for (let index = 0; index < dimensionTransforms.length; index++) assert.deepEqual(actual[transformOffset + index], dimensionTransforms[index]!.expected, `${dimensionTransforms[index]!.name} dimension admission`)
    t.diagnostic(`compared ${corpus.length} metadata vectors, ${transformVectors.length} standard transforms, and ${dimensionVectors.length + dimensionTransforms.length} SVG/default dimension cases; compressed pixel decoding was not exercised`)
    proofPassed = true
  } finally {
    const cleanupErrors: unknown[] = []
    const started = [reader, compiler].filter((child): child is ChildProcess => child !== undefined)
    for (const child of started) try {
      if (!child.pid) throw Error('Started fixture has no process handle identity')
      if (!hasOwnedChildRetired(child, { group: true })) await stopOwnedChild(child, 250, true)
      assertStopped(child)
    } catch (error) { cleanupErrors.push(error) }
    const recorded = started.length === compilerChildren.length + readerChildren.length && started.every(child => compilerChildren.includes(child) || readerChildren.includes(child))
    if (!recorded) cleanupErrors.push(Error('Compiler or reader process handle was not retained'))
    let removed = false
    try {
      const after = lstatSync(root)
      assert.equal(after.dev, identity.dev); assert.equal(after.ino, identity.ino); assert.ok(after.isDirectory() && !after.isSymbolicLink())
      if (!cleanupErrors.length && proofPassed) { rmSync(root, { recursive: true }); assert.equal(existsSync(root), false); removed = true }
    } catch (error) { cleanupErrors.push(error) }
    const retirement = cleanupErrors.length ? `${cleanupErrors.length} cleanup error(s)` : 'compiler/reader child handles publicly retired'
    const compilerPids = compilerChildren.map(child => child.pid ?? 'unknown').join(',') || 'not-started'
    const readerPids = readerChildren.map(child => child.pid ?? 'unknown').join(',') || 'not-started'
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) ${removed ? 'removed' : 'preserved after incomplete proof or cleanup'}; ${retirement}; compiler handles [${compilerPids}], reader handles [${readerPids}]`)
    if (cleanupErrors.length) throw new AggregateError(cleanupErrors, 'C++ raster parity harness cleanup failed')
  }
})
