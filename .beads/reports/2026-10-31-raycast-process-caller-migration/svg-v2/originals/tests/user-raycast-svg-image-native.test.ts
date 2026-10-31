import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { crc32, deflateSync } from 'node:zlib'
import { userRaycastSVGModel } from '../src/user-raycast-svg-model.ts'
import { menuJPEG, menuGIF, menuWebP } from './fixtures/user-raycast-menu-rasters.ts'
// @ts-expect-error First-party macOS compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error First-party cleanup owns the detached child and its process group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const nativeSource = String.raw`#include "user-raycast-menu-svg.h"
#include "user-raycast-menu-svg-image.h"
#include <iostream>
#include <string>
using UserRaycastMenuSVGImage::Placement;
int main() {
  std::string line;
  while (std::getline(std::cin, line)) { @autoreleasepool {
    NSData *lineData = [NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *payload = [NSJSONSerialization JSONObjectWithData:lineData options:NSJSONReadingFragmentsAllowed error:nil];
    NSData *data = payload ? [NSJSONSerialization dataWithJSONObject:payload[@"model"] options:0 error:nil] : nil;
    auto model = UserRaycastMenuSVG::read(data);
    if (!model) { std::cout << "{\"read\":false,\"placement\":null}\n"; continue; }
    NSArray *nodes = model->value[@"nodes"];
    UserRaycastMenuSVGImage::Resources resources(*model);
    auto placement = resources.resolve(nodes.count-1, 100, 50, 16, 8);
    auto first=placement ? placement->raster : nullptr;
    for (NSDictionary *call in payload[@"calls"]) placement=resources.resolve(
      call[@"index"] ? [call[@"index"] unsignedIntegerValue] : nodes.count-1,
      call[@"width"] ? [call[@"width"] doubleValue] : 100, call[@"height"] ? [call[@"height"] doubleValue] : 50,
      call[@"em"] ? [call[@"em"] doubleValue] : 16, call[@"ex"] ? [call[@"ex"] doubleValue] : 8);
    if (!placement) { std::cout << "{\"read\":true,\"reads\":" << resources.reads << ",\"placement\":null}\n"; continue; }
    NSMutableArray *box = [NSMutableArray arrayWithCapacity:4];
    for (double value : {placement->box.x, placement->box.y, placement->box.width, placement->box.height}) [box addObject:@(value)];
    NSMutableArray *matrix = [NSMutableArray arrayWithCapacity:6];
    for (double value : placement->matrix) [matrix addObject:@(value)];
    NSDictionary *result = @{
      @"read": @YES, @"reads":@(resources.reads), @"shared":@(first && first==placement->raster),
      @"placement": @{
        @"empty": @(placement->empty),
        @"raster": @{
          @"byteCount": @(placement->raster ? placement->raster->bytes.size() : 0),
          @"width": @(placement->raster ? placement->raster->width : 0),
          @"height": @(placement->raster ? placement->raster->height : 0),
          @"frames": @(placement->raster ? placement->raster->frames : 0),
          @"orientation": @(placement->raster ? placement->raster->orientation : 1)
        },
        @"orientation": @(placement->orientation),
        @"box": box,
        @"matrix": matrix
      }
    };
    NSData *output = [NSJSONSerialization dataWithJSONObject:result options:0 error:nil];
    if (!output) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(output.bytes), output.length); std::cout << '\n';
  }}
  return 0;
}`

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG image placement fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG image placement fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

type Placement = Readonly<{
  empty: boolean
  raster: { width: number; height: number; frames: number; orientation: number; byteCount: number }
  orientation: number
  box: readonly number[]
  matrix: readonly number[]
}>
type ExpectedPlacement = Omit<Placement, 'raster'> & { raster: Omit<Placement['raster'], 'byteCount'> }
type Vector = Readonly<{ name: string; model: unknown; expected: ExpectedPlacement | null; calls?: readonly { index?: number; width?: number; height?: number; em?: number; ex?: number }[]; reads?: number; shared?: boolean }>

function pngChunk(type: string, data: Buffer): Buffer {
  const value = Buffer.alloc(data.length + 12)
  value.writeUInt32BE(data.length, 0); value.write(type, 4); data.copy(value, 8)
  value.writeUInt32BE(crc32(value.subarray(4, value.length - 4)), value.length - 4)
  return value
}
function png(width: number, height: number): string {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6
  const raw = Buffer.alloc(height * (width * 4 + 1))
  return `data:image/png;base64,${Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'), pngChunk('IHDR', header), pngChunk('IDAT', deflateSync(raw)), pngChunk('IEND', Buffer.alloc(0)),
  ]).toString('base64')}`
}

test('native SVG image placement resolves intrinsic sizing, aspect fitting, and orientation', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-image-placement-'))
  const root = `${temporary}.noindex`; renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), clangxx = join(dirname(clang), 'clang++')
    const modules = join(root, 'modules'), source = join(root, 'image.mm'), binary = join(root, 'image')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(clangxx, ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')

    const natural = png(2, 1)
    const toModel = (svg: string): unknown => userRaycastSVGModel(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`)
    const vectors: Vector[] = [
      {
        name: 'explicit box with nonuniform scaling',
        model: toModel(`<svg><image x="2" y="3" width="20" height="10" preserveAspectRatio="none" href="${menuJPEG}"/></svg>`),
        expected: { empty: false, raster: { width: 2, height: 2, frames: 1, orientation: 1 }, orientation: 1, box: [2, 3, 20, 10], matrix: [10, 0, 0, -5, 2, 13] },
      },
      {
        name: 'missing dimensions use intrinsic natural size',
        model: toModel(`<svg><image href="${natural}"/></svg>`),
        expected: { empty: false, raster: { width: 2, height: 1, frames: 1, orientation: 1 }, orientation: 1, box: [0, 0, 2, 1], matrix: [1, 0, 0, -1, 0, 1] },
      },
      {
        name: 'one explicit width derives height from intrinsic ratio',
        model: toModel(`<svg><image x="2" y="3" width="10" href="${natural}"/></svg>`),
        expected: { empty: false, raster: { width: 2, height: 1, frames: 1, orientation: 1 }, orientation: 1, box: [2, 3, 10, 5], matrix: [5, 0, 0, -5, 2, 8] },
      },
      {
        name: 'one explicit height derives width from intrinsic ratio',
        model: toModel(`<svg><image x="2" y="3" height="6" href="${natural}"/></svg>`),
        expected: { empty: false, raster: { width: 2, height: 1, frames: 1, orientation: 1 }, orientation: 1, box: [2, 3, 12, 6], matrix: [6, 0, 0, -6, 2, 9] },
      },
      {
        name: 'percentage and em ex lengths resolve with explicit metrics',
        model: toModel(`<svg><image x="10%" y="1ex" width="50%" height="2em" preserveAspectRatio="none" href="${natural}"/></svg>`),
        expected: { empty: false, raster: { width: 2, height: 1, frames: 1, orientation: 1 }, orientation: 1, box: [10, 8, 50, 32], matrix: [25, 0, 0, -32, 10, 40] },
      },
      {
        name: 'meet fitting honors bottom alignment',
        model: toModel(`<svg><image width="10" height="10" preserveAspectRatio="xMinYMax meet" href="${natural}"/></svg>`),
        expected: { empty: false, raster: { width: 2, height: 1, frames: 1, orientation: 1 }, orientation: 1, box: [0, 0, 10, 10], matrix: [5, 0, 0, -5, 0, 10] },
      },
      {
        name: 'slice fitting honors centered crop',
        model: toModel(`<svg><image width="10" height="10" preserveAspectRatio="xMidYMid slice" href="${natural}"/></svg>`),
        expected: { empty: false, raster: { width: 2, height: 1, frames: 1, orientation: 1 }, orientation: 1, box: [0, 0, 10, 10], matrix: [10, 0, 0, -10, -5, 10] },
      },
      {
        name: 'none fitting stretches both axes to the requested box',
        model: toModel(`<svg><image width="10" height="10" preserveAspectRatio="none" href="${natural}"/></svg>`),
        expected: { empty: false, raster: { width: 2, height: 1, frames: 1, orientation: 1 }, orientation: 1, box: [0, 0, 10, 10], matrix: [5, 0, 0, -10, 0, 10] },
      },
      {
        name: 'zero dimension is an empty placement',
        model: toModel(`<svg><image width="0" height="3" href="${natural}"/></svg>`),
        expected: { empty: true, raster: { width: 0, height: 0, frames: 0, orientation: 1 }, orientation: 1, box: [0, 0, 0, 0], matrix: [1, 0, 0, 1, 0, 0] },
      },
      {
        name: 'missing embedded image is an empty placement',
        model: toModel('<svg><image x="2" y="3" width="20" height="10"/></svg>'),
        expected: { empty: true, raster: { width: 0, height: 0, frames: 0, orientation: 1 }, orientation: 1, box: [0, 0, 0, 0], matrix: [1, 0, 0, 1, 0, 0] },
      },
      {
        name: 'derived right edge beyond the numeric bound is rejected',
        model: toModel(`<svg><image x="999999999" width="10" href="${natural}"/></svg>`),
        expected: null,
      },
      {
        name: 'reused source data is read once while each viewport changes placement',
        model: toModel(`<svg><image width="50%" height="25%" preserveAspectRatio="none" href="${natural}"/></svg>`),
        calls: [{ width: 200, height: 100 }], reads: 1, shared: true,
        expected: { empty: false, raster: { width: 2, height: 1, frames: 1, orientation: 1 }, orientation: 1, box: [0, 0, 100, 25], matrix: [50, 0, 0, -25, 0, 25] },
      },
      {
        name: 'cached raster bytes are shared while font-relative placement changes',
        model: toModel(`<svg><image width="1em" href="${natural}"/></svg>`), calls: [{ em: 10 }], reads: 1, shared: true,
        expected: { empty: false, raster: { width: 2, height: 1, frames: 1, orientation: 1 }, orientation: 1, box: [0, 0, 10, 5], matrix: [5, 0, 0, -5, 0, 5] },
      },
      {
        name: 'missing source never reads or retains raster data',
        model: toModel('<svg><image/></svg>'), calls: [{ width: 200 }], reads: 0, shared: false,
        expected: { empty: true, raster: { width: 0, height: 0, frames: 0, orientation: 1 }, orientation: 1, box: [0, 0, 0, 0], matrix: [1, 0, 0, 1, 0, 0] },
      },
      {
        name: 'out-of-range resource index is rejected without another read',
        model: toModel(`<svg><image href="${natural}"/></svg>`), calls: [{ index: 512 }], reads: 1, expected: null,
      },
      {
        name: 'each original source node has its own cached raster',
        model: toModel(`<svg><image href="${natural}"/><image href="${menuJPEG}"/></svg>`), calls: [{ index: 1 }], reads: 2, shared: false,
        expected: { empty: false, raster: { width: 2, height: 1, frames: 1, orientation: 1 }, orientation: 1, box: [0, 0, 2, 1], matrix: [1, 0, 0, -1, 0, 1] },
      },
      {
        name: 'returning to an earlier resource reuses its cached byte handle',
        model: toModel(`<svg><image href="${natural}"/><image href="${menuJPEG}"/></svg>`), calls: [{ index: 1 }, { index: 2 }], reads: 2, shared: true,
        expected: { empty: false, raster: { width: 2, height: 2, frames: 1, orientation: 1 }, orientation: 1, box: [0, 0, 2, 2], matrix: [1, 0, 0, -1, 0, 2] },
      },
      ...[menuGIF, menuWebP].map((source, index): Vector => ({
        name: `${index ? 'WebP' : 'GIF'} retains first-frame metadata without native decode`, model: toModel(`<svg><image href="${source}"/></svg>`),
        expected: { empty: false, raster: { width: 2, height: 2, frames: 1, orientation: 1 }, orientation: 1, box: [0, 0, 2, 2], matrix: [1, 0, 0, -1, 0, 2] },
      })),
    ]
    const orientationBase = JSON.parse(JSON.stringify(toModel(`<svg><image href="${natural}"/></svg>`))) as { nodes: Array<{ image?: { orientation: number } }> }
    const orientationCases = [
      [1, [1, 0, 0, -1, 0, 1], [0, 0, 2, 1]],
      [2, [-1, 0, 0, -1, 2, 1], [0, 0, 2, 1]],
      [3, [-1, 0, 0, 1, 2, 0], [0, 0, 2, 1]],
      [4, [1, 0, 0, 1, 0, 0], [0, 0, 2, 1]],
      [5, [0, 1, -1, 0, 1, 0], [0, 0, 1, 2]],
      [6, [0, 1, 1, 0, 0, 0], [0, 0, 1, 2]],
      [7, [0, -1, 1, 0, 0, 2], [0, 0, 1, 2]],
      [8, [0, -1, -1, 0, 1, 2], [0, 0, 1, 2]],
    ] as const
    for (const [orientation, matrix, box] of orientationCases) {
      const model = structuredClone(orientationBase)
      const image = model.nodes.at(-1)?.image
      assert.ok(image, 'orientation fixture targets the Host-normalized image node')
      image.orientation = orientation
      vectors.push({
        name: `strict-native-schema orientation ${orientation}`,
        model,
        expected: { empty: false, raster: { width: 2, height: 1, frames: 1, orientation: 1 }, orientation, box, matrix },
      })
    }
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, `${vectors.map(vector => JSON.stringify({ name: vector.name, model: vector.model, calls: vector.calls })).join('\n')}\n`, 15_000, 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation native reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const observations = result.stdout.trim().split('\n').map(line => JSON.parse(line)) as {
      read: boolean
      reads: number
      shared: boolean
      placement: null | {
        empty: boolean
        raster: { byteCount: number; width: number; height: number; frames: number; orientation: number }
        orientation: number
        box: number[]
        matrix: number[]
      }
    }[]
    assert.equal(observations.length, vectors.length)
    for (let index = 0; index < vectors.length; index++) {
      const vector = vectors[index]!, observed = observations[index]!
      assert.equal(observed.read, true, `${vector.name}: Foundation independently accepts the Host-normalized SVG model and embedded metadata`)
      if (vector.reads !== undefined) assert.equal(observed.reads, vector.reads, `${vector.name}: metadata read count`)
      if (vector.shared !== undefined) assert.equal(observed.shared, vector.shared, `${vector.name}: immutable canonical bytes are shared`)
      if (vector.expected === null) {
        assert.equal(observed.placement, null, `${vector.name}: unsafe derived geometry is rejected`)
        continue
      }
      assert.ok(observed.placement, `${vector.name}: image placement is returned`)
      assert.equal(observed.placement.empty, vector.expected.empty, `${vector.name}: empty state`)
      const actualRaster = observed.placement.raster
      const expectedRaster = vector.expected.raster
      assert.deepEqual({ width: actualRaster.width, height: actualRaster.height, frames: actualRaster.frames, orientation: actualRaster.orientation }, expectedRaster, `${vector.name}: raster dimensions and metadata`)
      if (vector.expected.empty) assert.equal(actualRaster.byteCount, 0, `${vector.name}: empty placements do not retain pixels`)
      else assert.ok(actualRaster.byteCount > 0, `${vector.name}: canonical raster bytes are retained without decoding`)
      assert.equal(observed.placement.orientation, vector.expected.orientation, `${vector.name}: projected orientation`)
      assert.deepEqual(observed.placement.box, vector.expected.box, `${vector.name}: oriented placement box`)
      assert.deepEqual(observed.placement.matrix, vector.expected.matrix, `${vector.name}: raw raster y-up to SVG y-down placement matrix`)
    }
    t.diagnostic(`${vectors.length} Host and strict-schema SVG image placement vectors through Foundation metadata reader; no image decoder or drawing API`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
