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
#include <cstdlib>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <string>
using namespace UserRaycastMenuSVGPrimitives;
NSString *kindName(Kind kind) {
  switch (kind) {
    case Kind::Empty: return @"Empty";
    case Kind::Path: return @"Path";
    case Kind::Rectangle: return @"Rectangle";
    case Kind::Ellipse: return @"Ellipse";
    case Kind::Line: return @"Line";
  }
  return @"Unknown";
}
int main() {
  std::string line;
  while (std::getline(std::cin, line)) { @autoreleasepool {
    std::istringstream row(line);
    std::string widthText, heightText, emText, exText, purposeText, json;
    if (!(row >> widthText >> heightText >> emText >> exText >> purposeText)) { std::cout << "null\n"; continue; }
    std::getline(row, json);
    if (!json.empty() && json[0] == '\t') json.erase(0, 1);
    double width = std::strtod(widthText.c_str(), nullptr), height = std::strtod(heightText.c_str(), nullptr);
    double em = std::strtod(emText.c_str(), nullptr), ex = std::strtod(exText.c_str(), nullptr);
    Purpose purpose = purposeText == "geometry" ? Purpose::Geometry : Purpose::Paint;
    NSData *data = [NSData dataWithBytes:json.data() length:json.size()];
    auto model = UserRaycastMenuSVG::read(data);
    if (!model) { std::cout << "null\n"; continue; }
    NSMutableArray *output = [NSMutableArray array];
    for (NSDictionary *node in model->value[@"nodes"]) {
      auto primitive = resolve(node, width, height, em, ex, purpose);
      if (!primitive) { [output addObject:NSNull.null]; continue; }
      NSMutableArray *values = [NSMutableArray arrayWithCapacity:6];
      for (double value : primitive->values) [values addObject:@(value)];
      id path = primitive->path ?: NSNull.null;
      id boundsValue = NSNull.null;
      if (purpose == Purpose::Geometry) {
        UserRaycastMenuSVGGeometry::Matrix matrix{1, 0, 0, 1, 0, 0};
        NSArray *transform = [node[@"transform"] isKindOfClass:NSArray.class] ? node[@"transform"] : nil;
        if (transform.count == matrix.size()) for (NSUInteger i = 0; i < transform.count; i++) matrix[i] = [transform[i] doubleValue];
        auto bounds = UserRaycastMenuSVGBounds::resolve(*primitive, matrix);
        if (bounds) {
          const auto& box = bounds->box;
          boundsValue = @{@"empty": @(bounds->empty), @"box": @[@(box.x), @(box.y), @(box.width), @(box.height)]};
        }
      }
      [output addObject:@{@"kind": kindName(primitive->kind), @"values": values, @"path": path,
        @"pathIdentity": @(primitive->kind == Kind::Path && primitive->path == node[@"path"]), @"bounds": boundsValue}];
    }
    NSData *result = [NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!result) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(result.bytes), result.length); std::cout << '\n';
  }}
  return 0;
}`

type Metrics = Readonly<{ width: number; height: number; em: number; ex: number }>
type Expected = Readonly<{ kind: 'Empty' | 'Path' | 'Rectangle' | 'Ellipse' | 'Line'; values?: readonly number[]; path?: unknown; pathIdentity?: boolean; bounds?: Readonly<{ empty: boolean; box: readonly number[] }> }> | null
type Vector = Readonly<{ name: string; svg: string; expected: Expected; metrics?: Metrics; geometry?: boolean }>
const viewport: Metrics = { width: 200, height: 100, em: 10, ex: 5 }
const vectors: readonly Vector[] = [
  { name: 'rectangle percentage radii copy before clamp', svg: '<svg><rect x="10%" y="20%" width="50%" height="40%" rx="50%"/></svg>', expected: { kind: 'Rectangle', values: [20, 20, 100, 40, 50, 20] } },
  { name: 'rectangle resolves separate percentage radii against its dimensions', svg: '<svg><rect x="4" y="5" width="80" height="40" rx="25%" ry="10%"/></svg>', expected: { kind: 'Rectangle', values: [4, 5, 80, 40, 20, 4] } },
  { name: 'rectangle copies an absolute radius before clamping', svg: '<svg><rect width="30" height="20" rx="18"/></svg>', expected: { kind: 'Rectangle', values: [0, 0, 30, 20, 15, 10] } },
  { name: 'rectangle ry-only percentage copies before independent clamping', svg: '<svg><rect width="30" height="20" ry="80%"/></svg>', expected: { kind: 'Rectangle', values: [0, 0, 30, 20, 15, 10] } },
  { name: 'rectangle without corner radii stays square', svg: '<svg><rect x="2" y="3" width="10" height="8"/></svg>', expected: { kind: 'Rectangle', values: [2, 3, 10, 8, 0, 0] } },
  { name: 'zero width rectangle is empty', svg: '<svg><rect width="0" height="8" rx="3"/></svg>', expected: { kind: 'Empty' } },
  { name: 'rectangle endpoint overflow is rejected', svg: '<svg><rect x="1000000000" width="1" height="1"/></svg>', expected: null },
  { name: 'resolved length overflow is rejected', svg: '<svg><rect width="2em" height="1"/></svg>', expected: null, metrics: { ...viewport, em: 1e9 } },
  { name: 'circle percentage radius uses normalized viewport diagonal', svg: '<svg><circle cx="50%" cy="25%" r="10%"/></svg>', expected: { kind: 'Ellipse', values: [100, 25, Math.sqrt((200 ** 2 + 100 ** 2) / 2) * .1, Math.sqrt((200 ** 2 + 100 ** 2) / 2) * .1, 0, 0] } },
  { name: 'zero radius circle is empty', svg: '<svg><circle cx="5" cy="6" r="0"/></svg>', expected: { kind: 'Empty' } },
  { name: 'circle extrema overflow is rejected', svg: '<svg><circle cx="1000000000" cy="0" r="1"/></svg>', expected: null },
  { name: 'ellipse extrema overflow is rejected', svg: '<svg><ellipse cx="1000000000" rx="1" ry="1"/></svg>', expected: null },
  { name: 'ellipse percentages use their viewport axes', svg: '<svg><ellipse cx="50%" cy="50%" rx="10%" ry="20%"/></svg>', expected: { kind: 'Ellipse', values: [100, 50, 20, 20, 0, 0] } },
  { name: 'ellipse copies a missing radius after resolving it', svg: '<svg><ellipse rx="4px"/></svg>', expected: { kind: 'Ellipse', values: [0, 0, 4, 4, 0, 0] } },
  { name: 'ellipse with one zero radius is empty', svg: '<svg><ellipse rx="0" ry="4"/></svg>', expected: { kind: 'Empty' } },
  { name: 'ellipse with both radii absent is empty', svg: '<svg><ellipse cx="3" cy="4"/></svg>', expected: { kind: 'Empty' } },
  { name: 'identical line endpoints preserve a line primitive', svg: '<svg><line x1="25%" y1="50%" x2="25%" y2="50%"/></svg>', expected: { kind: 'Line', values: [50, 50, 50, 50, 0, 0] } },
  { name: 'line length units use explicit font metrics', svg: '<svg><line x1="2em" y1="3ex" x2="4" y2="5"/></svg>', expected: { kind: 'Line', values: [20, 15, 4, 5, 0, 0] } },
  { name: 'nonempty path retains its normalized array', svg: '<svg><path d="M1 2L3 4"/></svg>', expected: { kind: 'Path' } },
  { name: 'empty path has no draw commands', svg: '<svg><path d=""/></svg>', expected: { kind: 'Empty' } },
  { name: 'polyline maps to its validated normalized path', svg: '<svg><polyline points="1,2 3,4"/></svg>', expected: { kind: 'Path' } },
  { name: 'empty polygon has no draw commands', svg: '<svg><polygon points=""/></svg>', expected: { kind: 'Empty' } },
  { name: 'nonprimitive node is not a shape', svg: '<svg><g/></svg>', expected: null },
  { name: 'invalid viewport width is rejected', svg: '<svg><rect width="2" height="2"/></svg>', expected: null, metrics: { ...viewport, width: 4097 } },
  { name: 'viewport area above eight MiB is rejected', svg: '<svg><rect width="2" height="2"/></svg>', expected: null, metrics: { ...viewport, width: 4096, height: 2049 } },
  { name: 'negative font metrics are rejected', svg: '<svg><line x1="1em" x2="2"/></svg>', expected: null, metrics: { ...viewport, em: -1 } },
  { name: 'nonfinite font metrics are rejected', svg: '<svg><line x1="1ex" x2="2"/></svg>', expected: null, metrics: { ...viewport, ex: Number.NaN } },
  { name: 'pixel lengths do not need font metrics', svg: '<svg><line x1="1px" x2="2px"/></svg>', expected: null, metrics: { ...viewport, em: Number.POSITIVE_INFINITY } },
  { name: 'geometry purpose retains a positioned zero-width rectangle', svg: '<svg><rect x="10" y="20" width="0" height="4"/></svg>', expected: { kind: 'Rectangle', values: [10, 20, 0, 4, 0, 0], bounds: { empty: false, box: [10, 20, 0, 4] } }, geometry: true },
  { name: 'geometry purpose retains a positioned zero-height rectangle', svg: '<svg><rect x="3" y="7" width="5" height="0"/></svg>', expected: { kind: 'Rectangle', values: [3, 7, 5, 0, 0, 0], bounds: { empty: false, box: [3, 7, 5, 0] } }, geometry: true },
  { name: 'geometry purpose retains a rectangle with both dimensions zero', svg: '<svg><rect x="-2" y="9" width="0" height="0"/></svg>', expected: { kind: 'Rectangle', values: [-2, 9, 0, 0, 0, 0], bounds: { empty: false, box: [-2, 9, 0, 0] } }, geometry: true },
  { name: 'zero-width rectangle radius resolves then clamps to zero', svg: '<svg><rect x="10" y="20" width="0" height="8" rx="3"/></svg>', expected: { kind: 'Rectangle', values: [10, 20, 0, 8, 0, 3], bounds: { empty: false, box: [10, 20, 0, 8] } }, geometry: true },
  { name: 'zero-width rectangle affine bounds include its transformed edge', svg: '<svg><rect x="10" y="20" width="0" height="4" transform="matrix(1 0 2 1 0 0)"/></svg>', expected: { kind: 'Rectangle', values: [10, 20, 0, 4, 0, 0], bounds: { empty: false, box: [50, 20, 8, 4] } }, geometry: true },
  { name: 'zero-radius positioned circle retains center geometry', svg: '<svg><circle cx="5" cy="6" r="0"/></svg>', expected: { kind: 'Ellipse', values: [5, 6, 0, 0, 0, 0], bounds: { empty: false, box: [5, 6, 0, 0] } }, geometry: true },
  { name: 'circle with missing radius retains its center as geometry', svg: '<svg><circle cx="5" cy="6"/></svg>', expected: { kind: 'Ellipse', values: [5, 6, 0, 0, 0, 0], bounds: { empty: false, box: [5, 6, 0, 0] } }, geometry: true },
  { name: 'ellipse keeps its positive vertical axis when horizontal radius is zero', svg: '<svg><ellipse cx="3" cy="4" rx="0" ry="4" transform="matrix(1 0 2 1 0 0)"/></svg>', expected: { kind: 'Ellipse', values: [3, 4, 0, 4, 0, 0], bounds: { empty: false, box: [3, 0, 16, 8] } }, geometry: true },
  { name: 'ellipse keeps its positive horizontal axis when vertical radius is zero', svg: '<svg><ellipse cx="3" cy="4" rx="4" ry="0"/></svg>', expected: { kind: 'Ellipse', values: [3, 4, 4, 0, 0, 0], bounds: { empty: false, box: [-1, 4, 8, 0] } }, geometry: true },
  { name: 'ellipse with both radii absent retains its positioned center', svg: '<svg><ellipse cx="3" cy="4"/></svg>', expected: { kind: 'Ellipse', values: [3, 4, 0, 0, 0, 0], bounds: { empty: false, box: [3, 4, 0, 0] } }, geometry: true },
  { name: 'ellipse copies a zero missing radius', svg: '<svg><ellipse cx="3" cy="4" ry="0"/></svg>', expected: { kind: 'Ellipse', values: [3, 4, 0, 0, 0, 0], bounds: { empty: false, box: [3, 4, 0, 0] } }, geometry: true },
  { name: 'ellipse copies a positive missing radius', svg: '<svg><ellipse cx="3" cy="4" ry="2"/></svg>', expected: { kind: 'Ellipse', values: [3, 4, 2, 2, 0, 0], bounds: { empty: false, box: [1, 2, 4, 4] } }, geometry: true },
  { name: 'zero-axis geometry resolves percentages and font units', svg: '<svg><rect x="10%" y="2em" width="0%" height="4ex"/></svg>', expected: { kind: 'Rectangle', values: [20, 20, 0, 20, 0, 0], bounds: { empty: false, box: [20, 20, 0, 20] } }, geometry: true },
  { name: 'geometry endpoint overflow remains rejected', svg: '<svg><rect x="999999999" width="2" height="1"/></svg>', expected: null, geometry: true },
  { name: 'invalid supplied metrics remain rejected for geometry', svg: '<svg><rect x="10" y="20" width="0" height="4"/></svg>', expected: null, geometry: true, metrics: { ...viewport, ex: Number.NaN } },
  { name: 'geometry path retains the validated path array and exact bounds', svg: '<svg><path d="M1 2L3 4"/></svg>', expected: { kind: 'Path', path: [[0, 1, 2], [1, 3, 4]], pathIdentity: true, bounds: { empty: false, box: [1, 2, 2, 2] } }, geometry: true },
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG primitive fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG primitive fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

const closeValues = (actual: unknown, expected: readonly number[], label: string): void => {
  assert.ok(Array.isArray(actual), `${label} returns values`)
  assert.equal(actual.length, 6, `${label} has six geometry values`)
  actual.forEach((value: unknown, index: number) => assert.ok(typeof value === 'number' && Math.abs(value - expected[index]!) < 1e-11, `${label}[${index}]`))
}

test('native SVG primitive resolver matches the validated host geometry model', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-primitives-'))
  const root = `${temporary}.noindex`; renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  let compiler: ChildProcess | undefined, reader: ChildProcess | undefined
  try {
    const [clang, sdk] = userRaycastMacToolchain(), clangxx = join(dirname(clang), 'clang++')
    const modules = join(root, 'modules'), source = join(root, 'primitives.mm'), binary = join(root, 'primitives')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    compiler = spawn(clangxx, ['-std=c++17', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `metadata-only C++ compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')

    const models = vectors.map(vector => {
      try { return { vector, model: userRaycastSVGModel(`data:image/svg+xml;base64,${Buffer.from(vector.svg).toString('base64')}`) } }
      catch (error) { throw new Error(`Host SVG model failed for ${vector.name}`, { cause: error }) }
    })
    const input = models.map(({ vector, model }) => {
      const metrics = vector.metrics ?? viewport
      const fmt = (value: number): string => Number.isNaN(value) ? 'nan' : value === Number.POSITIVE_INFINITY ? 'inf' : value === Number.NEGATIVE_INFINITY ? '-inf' : String(value)
      return `${fmt(metrics.width)} ${fmt(metrics.height)} ${fmt(metrics.em)} ${fmt(metrics.ex)} ${vector.geometry ? 'geometry' : 'paint'}\t${JSON.stringify(model)}\n`
    }).join('')
    reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `validated native primitive reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual: unknown[][] = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line))
    assert.equal(actual.length, vectors.length, 'native reader returns one vector for every host-validated SVG')
    models.forEach(({ vector, model }, vectorIndex) => {
      const results = actual[vectorIndex]!
      assert.equal(results.length, model.nodes.length, `${vector.name}: native resolver sees all schema-approved nodes`)
      const shapeIndex = model.nodes.length - 1, value = results[shapeIndex]
      if (vector.expected === null) {
        assert.equal(value, null, `${vector.name}: invalid bounds or nonprimitive node is rejected`)
        return
      }
      const expected = vector.expected
      assert.ok(value && typeof value === 'object', `${vector.name}: returns a primitive`)
      const primitive = value as { kind: string; values: unknown; path: unknown; pathIdentity: boolean; bounds: unknown }
      assert.equal(primitive.kind, expected.kind, `${vector.name}: kind`)
      closeValues(primitive.values, expected.values ?? [0, 0, 0, 0, 0, 0], vector.name)
      if (expected.kind === 'Path') {
        assert.deepEqual(primitive.path, model.nodes[shapeIndex]!.path, `${vector.name}: typed normalized path is retained`)
        assert.equal(primitive.pathIdentity, true, `${vector.name}: resolver returns the validated NSArray itself`)
      } else {
        assert.equal(primitive.path, null, `${vector.name}: nonpath primitive has no path array`)
        assert.equal(primitive.pathIdentity, false)
      }
      if (expected.bounds) {
        assert.deepEqual(primitive.bounds, { empty: expected.bounds.empty, box: expected.bounds.box }, `${vector.name}: analytical geometry bounds`)
      }
    })
    assert.ok(actual.every(results => results[0] === null), 'the SVG container itself is not a primitive')
    t.diagnostic(`${vectors.length} host-model vectors passed through Foundation native schema validation before geometry resolution; no CoreGraphics, AppKit, font, image decoding, or draw APIs`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
