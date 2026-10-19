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
#include "user-raycast-menu-svg-bounds.h"
#include <iostream>
#include <string>
using namespace UserRaycastMenuSVGPrimitives;
using namespace UserRaycastMenuSVGBounds;
int main() {
  std::string line;
  while (std::getline(std::cin, line)) { @autoreleasepool {
    NSData *data = [NSData dataWithBytes:line.data() length:line.size()];
    auto model = UserRaycastMenuSVG::read(data);
    if (!model) { std::cout << "{\"read\":false,\"bounds\":[]}\n"; continue; }
    NSMutableArray *results = [NSMutableArray array];
    for (NSDictionary *node in model->value[@"nodes"]) {
      auto primitive = UserRaycastMenuSVGPrimitives::resolve(node, 16, 16, 16, 8);
      if (!primitive) { [results addObject:NSNull.null]; continue; }
      UserRaycastMenuSVGGeometry::Matrix matrix{1,0,0,1,0,0};
      if (node[@"transform"]) for (NSUInteger i=0;i<6;++i) matrix[i]=[node[@"transform"][i] doubleValue];
      auto bounds = node[@"transform"] ? UserRaycastMenuSVGBounds::resolve(*primitive,matrix) : UserRaycastMenuSVGBounds::resolve(*primitive);
      if (!bounds) { [results addObject:NSNull.null]; continue; }
      const auto& box = bounds->box;
      [results addObject:@{ @"empty": @(bounds->empty), @"box": @[@(box.x), @(box.y), @(box.width), @(box.height)] }];
    }
    NSDictionary *result = @{ @"read": @YES, @"bounds": results };
    NSData *output = [NSJSONSerialization dataWithJSONObject:result options:0 error:nil];
    if (!output) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(output.bytes), output.length); std::cout << '\n';
  }}
  return 0;
}`

type ExpectedBounds = Readonly<{ empty: boolean; box: readonly number[] }> | null
type Vector = Readonly<{ name: string; svg: string; expected: ExpectedBounds }>
const vectors: readonly Vector[] = [
  { name: 'sheared ellipse bounds follow the curve rather than its box corners', svg: '<svg><ellipse rx="3" ry="4" transform="matrix(1 0 1 1 0 0)"/></svg>', expected: { empty: false, box: [-5, -4, 10, 8] } },
  { name: 'transformed cubic solves extrema in the resulting axes', svg: '<svg><path d="M0 0C0 100 100 100 100 0" transform="matrix(1 0 1 1 0 0)"/></svg>', expected: { empty: false, box: [0, 0, 100 * Math.sqrt(2), 75] } },
  { name: 'axis swap preserves the tight cubic maximum', svg: '<svg><path d="M0 0C0 100 100 100 100 0" transform="matrix(0 1 1 0 5 -3)"/></svg>', expected: { empty: false, box: [5, -3, 75, 100] } },
  { name: 'reflected and scaled cubic normalizes both axes', svg: '<svg><path d="M0 0C0 100 100 100 100 0" transform="matrix(-2 0 0 -3 10 20)"/></svg>', expected: { empty: false, box: [-190, -205, 200, 225] } },
  { name: 'sheared rounded rectangle excludes its missing corners', svg: '<svg><rect x="3" y="5" width="8" height="4" rx="2" ry="1" transform="matrix(1 0 1 1 0 0)"/></svg>', expected: { empty: false, box: [11 - Math.sqrt(5), 5, 6 + 2 * Math.sqrt(5), 4] } },
  { name: 'maximum rounded radii reduce to the transformed ellipse', svg: '<svg><rect width="6" height="8" rx="3" ry="4" transform="matrix(1 0 1 1 0 0)"/></svg>', expected: { empty: false, box: [2, 0, 10, 8] } },
  { name: 'one zero rounded radius retains square corners', svg: '<svg><rect width="6" height="8" rx="0" ry="2" transform="matrix(1 0 1 1 0 0)"/></svg>', expected: { empty: false, box: [0, 0, 14, 8] } },
  { name: 'rotated rounded rectangle preserves its side extrema', svg: '<svg><rect x="3" y="5" width="8" height="4" rx="2" ry="1" transform="matrix(0 1 -1 0 3 4)"/></svg>', expected: { empty: false, box: [-6, 7, 4, 8] } },
  { name: 'line transforms actual endpoints', svg: '<svg><line x1="8" y1="9" x2="2" y2="-1" transform="matrix(1 -1 2 1 3 4)"/></svg>', expected: { empty: false, box: [3, 1, 26, 4] } },
  { name: 'singular curve transform retains zero-height geometry', svg: '<svg><path d="M0 0C0 100 100 100 100 0" transform="matrix(1 0 1 0 0 4)"/></svg>', expected: { empty: false, box: [0, 4, 100 * Math.sqrt(2), 0] } },
  { name: 'collapsed line retains its transformed point', svg: '<svg><line x1="1" y1="2" x2="3" y2="4" transform="matrix(0 0 0 0 5 6)"/></svg>', expected: { empty: false, box: [5, 6, 0, 0] } },
  { name: 'empty geometry remains empty after a transform', svg: '<svg><circle r="0" transform="matrix(2 0 0 3 4 5)"/></svg>', expected: { empty: true, box: [0, 0, 0, 0] } },
  { name: 'transformed close and following curve share the transformed start', svg: '<svg><path d="M0 0L100 100ZC0 200 0 200 0 0" transform="matrix(0 1 1 0 5 6)"/></svg>', expected: { empty: false, box: [5, 6, 150, 100] } },
  { name: 'transformed coordinates above the limit are refused', svg: '<svg><rect width="2" height="2" transform="matrix(1000000000 0 0 1000000000 0 0)"/></svg>', expected: null },
  { name: 'transformed span above the limit is refused', svg: '<svg><rect width="1.5" height="1" transform="matrix(1000000000 0 0 1 -750000000 0)"/></svg>', expected: null },
  { name: 'cubic curve maximum is below control-point hull', svg: '<svg><path d="M0 0 C0 100 100 100 100 0"/></svg>', expected: { empty: false, box: [0, 0, 100, 75] } },
  { name: 'linear derivative has an interior root', svg: '<svg><path d="M0 0 C1 0 0 0 -3 0"/></svg>', expected: { empty: false, box: [-3, 0, 3.375, 0] } },
  { name: 'quadratic derivative includes both interior extrema', svg: '<svg><path d="M0 0 C2 0 -2 0 0 0"/></svg>', expected: { empty: false, box: [-1 / Math.sqrt(3), 0, 2 / Math.sqrt(3), 0] } },
  { name: 'quadratic derivative with negative discriminant is monotone', svg: '<svg><path d="M0 0 C1 0 1 0 2 0"/></svg>', expected: { empty: false, box: [0, 0, 2, 0] } },
  { name: 'repeated derivative root leaves the actual curve bounds', svg: '<svg><path d="M0 0 C.25 0 0 0 .25 0"/></svg>', expected: { empty: false, box: [0, 0, .25, 0] } },
  { name: 'closed contour and later subpath use their own starts', svg: '<svg><path d="M1 2L4 2Z M20 30L20 40"/></svg>', expected: { empty: false, box: [1, 2, 19, 38] } },
  { name: 'cubic after close begins at the contour start', svg: '<svg><path d="M0 0L100 100ZC0 200 0 200 0 0"/></svg>', expected: { empty: false, box: [0, 0, 100, 150] } },
  { name: 'lone move commands do not create geometry', svg: '<svg><path d="M8 9 M100 100"/></svg>', expected: { empty: true, box: [0, 0, 0, 0] } },
  { name: 'zero-length close segment remains nonempty geometry', svg: '<svg><path d="M4 5Z"/></svg>', expected: { empty: false, box: [4, 5, 0, 0] } },
  { name: 'rectangle bounds ignore rounded corners', svg: '<svg><rect x="3" y="5" width="8" height="4" rx="2" ry="1"/></svg>', expected: { empty: false, box: [3, 5, 8, 4] } },
  { name: 'ellipse bounds use center and radii', svg: '<svg><ellipse cx="10" cy="20" rx="3" ry="5"/></svg>', expected: { empty: false, box: [7, 15, 6, 10] } },
  { name: 'circle maps to the ellipse bounds contract', svg: '<svg><circle cx="2" cy="3" r="4"/></svg>', expected: { empty: false, box: [-2, -1, 8, 8] } },
  { name: 'polygon uses all closed straight segments', svg: '<svg><polygon points="2,3 4,9 -1,6"/></svg>', expected: { empty: false, box: [-1, 3, 5, 6] } },
  { name: 'polyline uses all open straight segments', svg: '<svg><polyline points="2,3 4,9 -1,6"/></svg>', expected: { empty: false, box: [-1, 3, 5, 6] } },
  { name: 'line bounds normalize reversed endpoints', svg: '<svg><line x1="8" y1="9" x2="2" y2="-1"/></svg>', expected: { empty: false, box: [2, -1, 6, 10] } },
  { name: 'coincident line endpoints keep nonempty geometry', svg: '<svg><line x1="4" y1="5" x2="4" y2="5"/></svg>', expected: { empty: false, box: [4, 5, 0, 0] } },
  { name: 'resolved empty primitive returns zero bounds', svg: '<svg><circle r="0"/></svg>', expected: { empty: true, box: [0, 0, 0, 0] } },
  { name: 'path extent above the coordinate limit is rejected', svg: '<svg><path d="M-1000000000 0L1000000000 0"/></svg>', expected: null },
  { name: 'ellipse diameter above the coordinate limit is rejected', svg: '<svg><ellipse rx="1000000000" ry="1"/></svg>', expected: null },
]

function closeNumber(actual: unknown, expected: number, label: string): void {
  assert.ok(typeof actual === 'number' && Number.isFinite(actual) && Math.abs(actual - expected) < 1e-9, `${label}: ${actual} != ${expected}`)
}

function assertBounds(actual: unknown, expected: ExpectedBounds, label: string): void {
  if (expected === null) { assert.equal(actual, null, `${label}: rejects unbounded derived geometry`); return }
  assert.ok(actual && typeof actual === 'object', `${label}: returns bounds`)
  const result = actual as { empty: boolean; box: unknown }
  assert.equal(result.empty, expected.empty, `${label}: empty state`)
  const box = result.box
  assert.ok(Array.isArray(box), `${label}: returns a box`)
  assert.equal(box.length, 4, `${label}: box has four values`)
  expected.box.forEach((value, index) => closeNumber(box[index], value, `${label}.box[${index}]`))
}

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG bounds fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG bounds fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG geometric bounds include actual primitive and curve extents', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-bounds-'))
  const root = `${temporary}.noindex`; renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), clangxx = join(dirname(clang), 'clang++')
    const modules = join(root, 'modules'), source = join(root, 'bounds.mm'), binary = join(root, 'bounds')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(clangxx, ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')

    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const models = vectors.map(vector => userRaycastSVGModel(`data:image/svg+xml;base64,${Buffer.from(vector.svg).toString('base64')}`))
    const input = models.map(model => `${JSON.stringify(model)}\n`).join('')
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation native reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line)) as { read: boolean; bounds: unknown[] }[]
    assert.equal(actual.length, vectors.length)
    vectors.forEach((vector, index) => {
      assert.equal(actual[index]!.read, true, `${vector.name}: Foundation validates the Host-closed SVG model`)
      assertBounds(actual[index]!.bounds[1], vector.expected, vector.name)
    })
    t.diagnostic(`${vectors.length} Host SVG vectors passed through Foundation schema validation before native bounds resolution; no CoreGraphics, AppKit, font, image, or drawing APIs`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
