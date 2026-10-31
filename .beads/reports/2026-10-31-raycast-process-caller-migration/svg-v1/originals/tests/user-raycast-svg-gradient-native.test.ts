import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { userRaycastSVGModel } from '../src/user-raycast-svg-model.ts'
// @ts-expect-error First-party macOS compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error First-party cleanup owns the exact detached child and its process group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const nativeSource = String.raw`#include "user-raycast-menu-svg.h"
#include "user-raycast-menu-svg-primitives.h"
#include "user-raycast-menu-svg-bounds.h"
#include "user-raycast-menu-svg-gradient.h"
#include <iostream>
#include <string>
using namespace UserRaycastMenuSVGGradient;
NSString *kindName(Kind kind) {
  switch (kind) {
    case Kind::None: return @"None";
    case Kind::Solid: return @"Solid";
    case Kind::Linear: return @"Linear";
    case Kind::Radial: return @"Radial";
  }
  return @"Unknown";
}
NSArray *matrixArray(const UserRaycastMenuSVGGeometry::Matrix& matrix) {
  NSMutableArray *array = [NSMutableArray arrayWithCapacity:6];
  for (double value : matrix) [array addObject:@(value)];
  return array;
}
int main() {
  std::string line;
  while (std::getline(std::cin, line)) { @autoreleasepool {
    NSData *data = [NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *input=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    auto model = UserRaycastMenuSVG::read([NSJSONSerialization dataWithJSONObject:input[@"model"] options:0 error:nil]);
    if (!model) { std::cout << "{\"read\":false}\n"; continue; }
    Resources resources(*model);
    NSDictionary *shape=[model->value[@"nodes"] lastObject], *style=resources.styleAt([model->value[@"nodes"] count]-1);
    if (!style) { std::cout << "{\"read\":true,\"primitive\":false}\n"; continue; }
    auto primitive = UserRaycastMenuSVGPrimitives::resolve(shape, 100, 50, [style[@"font-size"][0] doubleValue], 0);
    auto bounds = primitive ? UserRaycastMenuSVGBounds::resolve(*primitive) : std::nullopt;
    if (!primitive || !bounds) { std::cout << "{\"read\":true,\"primitive\":false}\n"; continue; }
    bool stroke=[input[@"paint"] isEqual:@"stroke"];
    auto paint = resolve(resources, style[stroke ? @"stroke" : @"fill"], style[@"color"], [style[stroke ? @"stroke-opacity" : @"fill-opacity"] doubleValue], bounds->box, 100, 50);
    if (!paint) { std::cout << "{\"read\":true,\"primitive\":true,\"bounds\":true,\"paint\":null}\n"; continue; }
    NSMutableArray *geometry = [NSMutableArray arrayWithCapacity:5], *stops = [NSMutableArray arrayWithCapacity:paint->stops.size()];
    for (double value : paint->geometry) [geometry addObject:@(value)];
    for (const auto& stop : paint->stops) {
      NSMutableArray *rgba = [NSMutableArray arrayWithCapacity:4];
      for (double channel : stop.rgba) [rgba addObject:@(channel)];
      [stops addObject:@{ @"offset": @(stop.offset), @"rgba": rgba }];
    }
    NSMutableDictionary *paintData=[@{@"kind":kindName(paint->kind),@"matrix":matrixArray(paint->matrix),@"geometry":geometry,@"stops":stops} mutableCopy];
    if (input[@"samples"]) {
      NSMutableArray *samples=[NSMutableArray array];
      for (NSNumber *at in input[@"samples"]) {
        NSMutableArray *rgba=[NSMutableArray array]; for (double v:sample(*paint,at.doubleValue)) [rgba addObject:@(v)];
        [samples addObject:rgba];
      }
      paintData[@"samples"]=samples;
    }
    if (paint->kind==Kind::None || paint->kind==Kind::Solid) {
      NSMutableArray *rgba=[NSMutableArray array]; for(double channel:paint->color.rgba) [rgba addObject:@(channel)];
      paintData[@"color"]=@{@"none":@(paint->color.none),@"rgba":rgba};
    }
    NSDictionary *result = @{
      @"read": @YES, @"primitive": @YES, @"bounds": @YES,
      @"paint": paintData
    };
    NSData *output = [NSJSONSerialization dataWithJSONObject:result options:0 error:nil];
    if (!output) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(output.bytes), output.length); std::cout << '\n';
  }}
  return 0;
}`

type Paint = { kind: string; matrix: number[]; geometry: number[]; stops: { offset: number; rgba: number[] }[]; color?: { none: boolean; rgba: number[] }; samples?: number[][] }
type Vector = { name: string; svg: string; expected: Paint | null; paint?: string; samples?: number[] }
const identity = [1, 0, 0, 1, 0, 0], zeros = [0, 0, 0, 0, 0]
const stops = [{ offset: 0, rgba: [1, 0, 0, 1] }, { offset: 1, rgba: [0, 0, 1, 1] }]
const base: Paint = { kind: 'Linear', matrix: [40, 0, 0, 60, 10, 20], geometry: [0, 0, 1, 0, 0], stops }
const flat = (rgba?: number[]): Paint => ({ kind: rgba ? 'Solid' : 'None', matrix: identity, geometry: zeros, stops: [], color: { none: !rgba, rgba: rgba ?? [0, 0, 0, 0] } })
const redBlue = '<stop offset="0" stop-color="red"/><stop offset="1" stop-color="blue"/>'
const rectangle = '<rect x="10" y="20" width="40" height="60" fill="url(#g)"/>'
const xml = (attrs = '', content = redBlue, shape = rectangle, kind = 'linearGradient') => `<svg><defs><${kind} id="g" ${attrs}>${content}</${kind}></defs>${shape}</svg>`
const vectors: Vector[] = []
const add = (name: string, svg: string, expected: Partial<Paint> | null = {}, paint?: string): void => {
  vectors.push({ name, svg, expected: expected === null ? null : { ...base, ...expected }, ...(paint ? { paint } : {}) })
}
add('default linear gradient in object bounds', xml())
add('user space defaults use the referencing viewport', xml('gradientUnits="userSpaceOnUse"'), { matrix: identity, geometry: [0, 0, 100, 0, 0] })
add('object coordinate percentages resolve in the unit box', xml('x1="25%" y1="50%" x2="75%" y2="100%"'), { geometry: [.25, .5, .75, 1, 0] })
add('user coordinate percentages use each viewport axis', xml('gradientUnits="userSpaceOnUse" x1="25%" y1="50%" x2="75%" y2="100%"'), { matrix: identity, geometry: [25, 25, 75, 50, 0] })
add('gradient transform follows the bounding-box transform', xml('gradientTransform="translate(1 2) scale(2 3)"'), { matrix: [80, 0, 0, 180, 50, 140] })
add('user-space gradient transform has no object mapping', xml('gradientUnits="userSpaceOnUse" gradientTransform="translate(5 6) scale(2)"'), { matrix: [2, 0, 0, 2, 5, 6], geometry: [0, 0, 100, 0, 0] })
add('radial default circle becomes an ellipse in object bounds', xml('', redBlue, rectangle, 'radialGradient'), { kind: 'Radial', geometry: [.5, .5, .5, .5, .5] })
add('radial user-space percentages use normalized diagonal radius', xml('gradientUnits="userSpaceOnUse" cx="50%" cy="25%" r="10%"', redBlue, rectangle, 'radialGradient'), { kind: 'Radial', matrix: identity, geometry: [50, 12.5, 50, 12.5, Math.hypot(100, 50) / Math.sqrt(2) * .1] })
add('empty gradient has no paint', xml('', ''), flat())
add('one stop is a solid color', xml('', '<stop offset=".7" stop-color="blue"/>'), flat([0, 0, 1, 1]))
add('degenerate linear vector uses the last stop', xml('x1="0" y1="0" x2="0" y2="0"'), flat([0, 0, 1, 1]))
add('fully overlapping zero-radius radial circles paint nothing', xml('r="0"', redBlue, rectangle, 'radialGradient'), flat())
add('one stop does not fill a zero-radius radial gradient', xml('r="0"', '<stop stop-color="red"/>', rectangle, 'radialGradient'), flat())
add('one stop does not fill a singular gradient transform', xml('gradientTransform="scale(0)"', '<stop stop-color="red"/>'), flat())
add('singular gradient transform paints nothing', xml('gradientTransform="scale(0)"'), flat())
add('stop offsets are nondecreasing and equal offsets remain ordered', xml('', '<stop offset=".8" stop-color="red"/><stop offset=".2" stop-color="blue"/>'), { stops: [{ offset: .8, rgba: [1, 0, 0, 1] }, { offset: .8, rgba: [0, 0, 1, 1] }] })
add('Host stop clamping preserves canonical endpoints', xml('', '<stop offset="-20%" stop-color="red"/><stop offset="200%" stop-color="blue"/>'))
add('stop opacity and color alpha combine with fill opacity', xml('', '<stop offset="0" stop-color="#ff000080" stop-opacity=".5"/><stop offset="1" stop-color="blue"/>', '<rect x="10" y="20" width="40" height="60" fill="url(#g)" fill-opacity=".5"/>'), { stops: [{ offset: 0, rgba: [1, 0, 0, 128 / 255 * .25] }, { offset: 1, rgba: [0, 0, 1, .5] }] })
add('transparent stop is transparent black', xml('', '<stop stop-color="transparent"/><stop offset="1" stop-color="red"/>'), { stops: [{ offset: 0, rgba: [0, 0, 0, 0] }, { offset: 1, rgba: [1, 0, 0, 1] }] })
add('stop currentColor follows the original definition ancestry', '<svg color="red"><defs color="blue"><linearGradient id="g"><stop stop-color="currentColor"/><stop offset="1" stop-color="currentColor"/></linearGradient></defs>' + rectangle + '</svg>', { stops: [{ offset: 0, rgba: [0, 0, 1, 1] }, { offset: 1, rgba: [0, 0, 1, 1] }] })
add('stop color is not inherited without an explicit request', xml('stop-color="red"', '<stop/><stop offset="1" stop-color="inherit"/>'), { stops: [{ offset: 0, rgba: [0, 0, 0, 1] }, { offset: 1, rgba: [1, 0, 0, 1] }] })
add('stop opacity defaults independently of the gradient', xml('stop-opacity=".2"', '<stop stop-color="red"/><stop offset="1" stop-color="blue" stop-opacity="inherit"/>'), { stops: [{ offset: 0, rgba: [1, 0, 0, 1] }, { offset: 1, rgba: [0, 0, 1, .2] }] })
add('gradient em lengths use definition fonts', '<svg><defs font-size="20"><linearGradient id="g" font-size="2em" gradientUnits="userSpaceOnUse" x2="1em">' + redBlue + '</linearGradient></defs>' + rectangle + '</svg>', { matrix: identity, geometry: [0, 0, 40, 0, 0] })
add('stroke paint uses its separate opacity', xml('', redBlue, '<rect x="10" y="20" width="40" height="60" stroke="url(#g)" stroke-opacity=".25"/>'), { stops: [{ offset: 0, rgba: [1, 0, 0, .25] }, { offset: 1, rgba: [0, 0, 1, .25] }] }, 'stroke')
add('missing paint reference uses literal fallback', '<svg><rect fill="url(#missing) red" width="4" height="5"/></svg>', flat([1, 0, 0, 1]))
add('missing paint reference uses currentColor fallback', '<svg color="blue"><rect fill="url(#missing) currentColor" width="4" height="5"/></svg>', flat([0, 0, 1, 1]))
add('missing paint reference without fallback has no paint', '<svg><rect fill="url(#missing)" width="4" height="5"/></svg>', flat())
add('existing empty gradient does not select fallback', xml('', '', '<rect width="4" height="5" fill="url(#g) red"/>'), flat())
add('solid currentColor remains a solid paint', '<svg color="red"><rect fill="currentColor" width="4" height="5"/></svg>', flat([1, 0, 0, 1]))
add('none remains absent paint', '<svg><rect fill="none" width="4" height="5"/></svg>', flat())
add('zero object-bounds dimension disables that gradient', xml('', redBlue, '<line x2="10" stroke="url(#g)"/>'), flat(), 'stroke')
add('user-space gradient works with a zero geometry axis', xml('gradientUnits="userSpaceOnUse"', redBlue, '<line x2="10" stroke="url(#g)"/>'), { matrix: identity, geometry: [0, 0, 100, 0, 0] }, 'stroke')
add('curve bounds use actual extrema instead of control points', xml('', redBlue, '<path d="M0 0C0 100 100 100 100 0" fill="url(#g)"/>'), { matrix: [100, 0, 0, 75, 0, 0] })
add('mapped gradient coordinates above the bound are rejected', xml('x2="1000000000"'), null)
add('composed gradient transform overflow is rejected', xml('gradientTransform="scale(1000000000)"'), null)
add('font-relative gradient coordinate overflow is rejected', xml('font-size="1000000000" x2="2em" gradientUnits="userSpaceOnUse"'), null)
add('gradient ex coordinates await actual font metrics', xml('x2="1ex"'), null)
vectors.push({ name: 'RGB and opacity interpolate without premultiplication', svg: xml('', '<stop stop-color="transparent"/><stop offset="1" stop-color="red"/>'), samples: [.5], expected: { ...base, stops: [{ offset: 0, rgba: [0, 0, 0, 0] }, { offset: 1, rgba: [1, 0, 0, 1] }], samples: [[.5, 0, 0, .5]] } })
vectors.push({ name: 'linear samples interpolate and pad both ends', svg: xml(), samples: [-1, 0, .25, .5, 1, 2], expected: { ...base, samples: [[1, 0, 0, 1], [1, 0, 0, 1], [.75, 0, .25, 1], [.5, 0, .5, 1], [0, 0, 1, 1], [0, 0, 1, 1]] } })
vectors.push({ name: 'coincident stops select the later color at the discontinuity', svg: xml('', '<stop offset=".8" stop-color="red"/><stop offset=".2" stop-color="blue"/>'), samples: [.79, .8, 1], expected: { ...base, stops: [{ offset: .8, rgba: [1, 0, 0, 1] }, { offset: .8, rgba: [0, 0, 1, 1] }], samples: [[1, 0, 0, 1], [0, 0, 1, 1], [0, 0, 1, 1]] } })
vectors.push({ name: 'equal initial stop offsets choose the last at zero', svg: xml('', '<stop stop-color="red"/><stop stop-color="blue"/><stop offset="1" stop-color="white"/>'), samples: [-.1, 0, .5, 1], expected: { ...base, stops: [{ offset: 0, rgba: [1, 0, 0, 1] }, { offset: 0, rgba: [0, 0, 1, 1] }, { offset: 1, rgba: [1, 1, 1, 1] }], samples: [[1, 0, 0, 1], [0, 0, 1, 1], [.5, .5, 1, 1], [1, 1, 1, 1]] } })
vectors.push({ name: 'stop locations inside the vector pad up to each end', svg: xml('', '<stop offset=".2" stop-color="red"/><stop offset=".8" stop-color="blue"/>'), samples: [.1, .5, .9], expected: { ...base, stops: [{ offset: .2, rgba: [1, 0, 0, 1] }, { offset: .8, rgba: [0, 0, 1, 1] }], samples: [[1, 0, 0, 1], [.5, 0, .5, 1], [0, 0, 1, 1]] } })

function dataClose(actual: unknown, expected: unknown, label: string): void {
  if (typeof expected === 'number') { assert.ok(typeof actual === 'number' && Number.isFinite(actual) && Math.abs(actual - expected) < 1e-10, `${label}: ${actual} != ${expected}`); return }
  if (Array.isArray(expected)) { assert.ok(Array.isArray(actual), label); assert.equal(actual.length, expected.length, label); expected.forEach((value, index) => dataClose(actual[index], value, `${label}[${index}]`)); return }
  if (expected && typeof expected === 'object') {
    assert.ok(actual && typeof actual === 'object', label); assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort(), label)
    for (const [key, value] of Object.entries(expected)) dataClose((actual as Record<string, unknown>)[key], value, `${label}.${key}`)
  } else assert.equal(actual, expected, label)
}

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG gradient fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG gradient fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG linear gradients resolve normalized paint and object-bounds mapping', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-gradient-'))
  const root = `${temporary}.noindex`; renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), clangxx = join(dirname(clang), 'clang++')
    const modules = join(root, 'modules'), source = join(root, 'gradient.mm'), binary = join(root, 'gradient')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(clangxx, ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')

    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const input = vectors.map(vector => JSON.stringify({ model: userRaycastSVGModel(`data:image/svg+xml;base64,${Buffer.from(vector.svg).toString('base64')}`), paint: vector.paint, samples: vector.samples })).join('\n') + '\n'
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation native reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line)) as {
      read: boolean; primitive: boolean; bounds: boolean; paint: { kind: string; matrix: number[]; geometry: number[]; stops: { offset: number; rgba: number[] }[] } | null
    }[]
    assert.equal(actual.length, vectors.length)
    vectors.forEach((vector, index) => {
      assert.equal(actual[index]!.read, true, `${vector.name}: model admitted`)
      assert.equal(actual[index]!.primitive, true, `${vector.name}: primitive resolved`)
      assert.equal(actual[index]!.bounds, true, `${vector.name}: bounds resolved`)
      dataClose(actual[index]!.paint, vector.expected, vector.name)
    })
    t.diagnostic(`${vectors.length} Host-model gradient data vectors through Foundation and geometry helpers; no CoreGraphics, AppKit, font, image, or drawing APIs`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
