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
#include "user-raycast-menu-svg-style.h"
#include "user-raycast-menu-svg-paint.h"
#include "user-raycast-menu-svg-work.h"
#include <iostream>
#include <string>
using namespace UserRaycastMenuSVGPrimitives;
NSString *primitiveName(Kind kind) {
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
    NSData *data = [NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *input=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    auto model = UserRaycastMenuSVG::read([NSJSONSerialization dataWithJSONObject:input[@"model"] options:0 error:nil]);
    if (!model) { std::cout << "{\"read\":false}\n"; continue; }
    NSArray *nodes = model->value[@"nodes"];
    NSDictionary *node = [nodes lastObject];
    NSDictionary *cascaded = UserRaycastMenuSVGStyle::cascade(node[@"style"] ?: @{}, @{});
    auto style = UserRaycastMenuSVGStyle::compute(cascaded, 16, 8, 400, 8);
    if (!style) { std::cout << "{\"read\":true,\"style\":false}\n"; continue; }
    auto primitive = UserRaycastMenuSVGPrimitives::resolve(node, 100, 50, 16, 8);
    if (!primitive) { std::cout << "{\"read\":true,\"style\":true,\"primitive\":false}\n"; continue; }
    auto stroke = UserRaycastMenuSVGPaint::stroke(*style, 100, 50, 16, 8);
    if (!stroke) { std::cout << "{\"read\":true,\"style\":true,\"primitive\":true,\"stroke\":false}\n"; continue; }
    UserRaycastMenuSVGGeometry::Matrix matrix{1,0,0,1,0,0};
    if (input[@"matrix"]) for (NSUInteger i=0;i<6;++i) matrix[i]=[input[@"matrix"][i] doubleValue];
    auto commands = UserRaycastMenuSVGWork::dashCommands(*primitive, *stroke, matrix);
    auto phase = UserRaycastMenuSVGWork::dashPhase(*stroke);
    NSMutableArray *dashes = [NSMutableArray arrayWithCapacity:stroke->dashes.size()];
    for (double value : stroke->dashes) [dashes addObject:@(value)];
    NSDictionary *result = @{
      @"read": @YES, @"style": @YES, @"primitive": @YES, @"stroke": @YES,
      @"kind": primitiveName(primitive->kind),
      @"dashCount": @(stroke->dashes.size()), @"dashes": dashes,
      @"commands": commands ? @(*commands) : NSNull.null,
      @"phase": phase ? @(*phase) : NSNull.null
    };
    NSData *output = [NSJSONSerialization dataWithJSONObject:result options:0 error:nil];
    if (!output) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(output.bytes), output.length); std::cout << '\n';
  }}
  return 0;
}`

type Expected = Readonly<{ kind: string; dashes: readonly number[]; commands: number | null; phase: number | null }>
type Vector = Readonly<{ name: string; svg: string; matrix?: readonly number[]; expected: Expected }>
const vectors: readonly Vector[] = [
  { name: 'tiny dash cycle is rejected before expansion', svg: '<svg><line x2="10" stroke-dasharray="0.000000000001 0.000000000001"/></svg>', expected: { kind: 'Line', dashes: [1e-12, 1e-12], commands: null, phase: 0 } },
  { name: 'no dash array has no derived commands', svg: '<svg><line x2="10"/></svg>', expected: { kind: 'Line', dashes: [], commands: 0, phase: 0 } },
  { name: 'zero stroke width skips dash commands', svg: '<svg><line x2="10" stroke-width="0" stroke-dasharray="2 3"/></svg>', expected: { kind: 'Line', dashes: [2, 3], commands: 0, phase: 0 } },
  { name: 'odd Host dash list repeats to an even cycle', svg: '<svg><line x2="10" stroke-dasharray="1 2 3"/></svg>', expected: { kind: 'Line', dashes: [1, 2, 3, 1, 2, 3], commands: 52, phase: 0 } },
  { name: 'zero em dash values resolve to a solid line', svg: '<svg><line x2="10" font-size="0" stroke-dasharray="1em 1em"/></svg>', expected: { kind: 'Line', dashes: [], commands: 0, phase: 0 } },
  { name: 'normal line length uses one input segment', svg: '<svg><line x2="10" stroke-dasharray="2 3"/></svg>', expected: { kind: 'Line', dashes: [2, 3], commands: 28, phase: 0 } },
  { name: 'path at the exact 32768-command admission limit is accepted', svg: '<svg><path d="M0 0L2047 0L4094 0" stroke-dasharray=".5 .5"/></svg>', expected: { kind: 'Path', dashes: [.5, .5], commands: 32768, phase: 0 } },
  { name: 'path one command unit above the admission limit is rejected', svg: '<svg><path d="M0 0L2047.5 0L4095 0" stroke-dasharray=".5 .5"/></svg>', expected: { kind: 'Path', dashes: [.5, .5], commands: null, phase: 0 } },
  { name: 'each path subpath resets the dash cycle', svg: '<svg><path d="M0 0L4 0M10 0L16 0" stroke-dasharray="1 1"/></svg>', expected: { kind: 'Path', dashes: [1, 1], commands: 64, phase: 0 } },
  { name: 'close resets the current point and dash subpath before a cubic', svg: '<svg><path d="M0 0L10 0ZC10 10 0 10 0 0" stroke-dasharray="2 2"/></svg>', expected: { kind: 'Path', dashes: [2, 2], commands: 140, phase: 0 } },
  { name: 'rectangle uses conservative perimeter and ten segments', svg: '<svg><rect width="30" height="20" stroke-dasharray="5 5"/></svg>', expected: { kind: 'Rectangle', dashes: [5, 5], commands: 128, phase: 0 } },
  { name: 'ellipse uses conservative radius length and six segments', svg: '<svg><ellipse rx="3" ry="2" stroke-dasharray="2 2"/></svg>', expected: { kind: 'Ellipse', dashes: [2, 2], commands: 128, phase: 0 } },
  { name: 'positive large phase wraps by the dash cycle', svg: '<svg><line x2="10" stroke-dasharray="2 3" stroke-dashoffset="999999997"/></svg>', expected: { kind: 'Line', dashes: [2, 3], commands: 28, phase: 2 } },
  { name: 'negative large phase wraps into the positive cycle', svg: '<svg><line x2="10" stroke-dasharray="2 3" stroke-dashoffset="-999999997"/></svg>', expected: { kind: 'Line', dashes: [2, 3], commands: 28, phase: 3 } },
  { name: 'host scaling increases line dash work', svg: '<svg><line x2="10" stroke-dasharray="2 3"/></svg>', matrix: [2, 0, 0, 2, 0, 0], expected: { kind: 'Line', dashes: [2, 3], commands: 44, phase: 0 } },
  { name: 'host translation preserves line dash work without subtracting large points', svg: '<svg><line x2="10" stroke-dasharray="2 3"/></svg>', matrix: [1, 0, 0, 1, 1e9, -1e9], expected: { kind: 'Line', dashes: [2, 3], commands: 28, phase: 0 } },
  { name: 'host rotation preserves line dash work', svg: '<svg><line x2="10" stroke-dasharray="2 3"/></svg>', matrix: [0, 1, -1, 0, 0, 0], expected: { kind: 'Line', dashes: [2, 3], commands: 28, phase: 0 } },
  { name: 'host skew measures the transformed diagonal', svg: '<svg><line x2="10" y2="10" stroke-dasharray="2 3"/></svg>', matrix: [1, 0, 1, 1, 0, 0], expected: { kind: 'Line', dashes: [2, 3], commands: 52, phase: 0 } },
  { name: 'host reflection and unequal scale use positive arc length', svg: '<svg><line x2="10" stroke-dasharray="2 3"/></svg>', matrix: [-3, 0, 0, 2, 0, 0], expected: { kind: 'Line', dashes: [2, 3], commands: 60, phase: 0 } },
  { name: 'host rectangle uses both transformed edge lengths', svg: '<svg><rect width="30" height="20" stroke-dasharray="5 5"/></svg>', matrix: [2, 0, 0, 3, 0, 0], expected: { kind: 'Rectangle', dashes: [5, 5], commands: 240, phase: 0 } },
  { name: 'host ellipse has a conservative maximum stretch bound', svg: '<svg><ellipse rx="3" ry="2" stroke-dasharray="2 2"/></svg>', matrix: [2, 0, 0, 3, 0, 0], expected: { kind: 'Ellipse', dashes: [2, 2], commands: 320, phase: 0 } },
  { name: 'host cubic and closing edge share the transformed control polygon bound', svg: '<svg><path d="M0 0C2 0 2 2 0 2Z" stroke-dasharray="2 2"/></svg>', matrix: [2, 0, 0, 3, 0, 0], expected: { kind: 'Path', dashes: [2, 2], commands: 56, phase: 0 } },
  { name: 'transformed line just below the work limit is admitted', svg: '<svg><line x2="2047" stroke-dasharray=".5 .5"/></svg>', matrix: [2, 0, 0, 1, 0, 0], expected: { kind: 'Line', dashes: [.5, .5], commands: 32764, phase: 0 } },
  { name: 'transformed line above the work limit is rejected', svg: '<svg><line x2="2047.5" stroke-dasharray=".5 .5"/></svg>', matrix: [2, 0, 0, 1, 0, 0], expected: { kind: 'Line', dashes: [.5, .5], commands: null, phase: 0 } },
  { name: 'out-of-policy host matrix is rejected before expansion', svg: '<svg><line x2="10" stroke-dasharray="2 3"/></svg>', matrix: [1e10, 0, 0, 1, 0, 0], expected: { kind: 'Line', dashes: [2, 3], commands: null, phase: 0 } },
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG work fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG work fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG dash-work admission is bounded from validated geometry', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-work-'))
  const root = `${temporary}.noindex`; renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), clangxx = join(dirname(clang), 'clang++')
    const modules = join(root, 'modules'), source = join(root, 'work.mm'), binary = join(root, 'work')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(clangxx, ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')

    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const models = vectors.map(vector => ({ model: userRaycastSVGModel(`data:image/svg+xml;base64,${Buffer.from(vector.svg).toString('base64')}`), matrix: vector.matrix }))
    const input = models.map(value => `${JSON.stringify(value)}\n`).join('')
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation native reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line)) as {
      read: boolean; style: boolean; primitive: boolean; stroke: boolean; kind: string; dashCount: number; dashes: number[]; commands: number | null; phase: number | null
    }[]
    assert.equal(actual.length, vectors.length)
    for (let index = 0; index < vectors.length; index++) {
      const vector = vectors[index]!
      const observed = actual[index]!
      assert.equal(observed.read, true, `${vector.name}: Foundation validates the Host-closed SVG model`)
      assert.equal(observed.style, true, `${vector.name}: cascade and computed font metrics succeed`)
      assert.equal(observed.primitive, true, `${vector.name}: primitive geometry resolves`)
      assert.equal(observed.stroke, true, `${vector.name}: stroke resolves with explicit metrics`)
      assert.equal(observed.kind, vector.expected.kind, `${vector.name}: primitive kind`)
      assert.equal(observed.dashCount, vector.expected.dashes.length, `${vector.name}: normalized dash count`)
      assert.deepEqual(observed.dashes, vector.expected.dashes, `${vector.name}: normalized dash lengths`)
      assert.equal(observed.commands, vector.expected.commands, `${vector.name}: expansion admission result`)
      assert.equal(observed.phase, vector.expected.phase, `${vector.name}: canonical dash phase`)
    }
    t.diagnostic(`${vectors.length} Host SVG vectors passed through strict Foundation model, style, primitive, and stroke stages to the data-only work helper; no CoreGraphics, AppKit, font query, image, or draw APIs`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
