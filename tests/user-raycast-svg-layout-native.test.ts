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

type Input = Readonly<{ name: string; model: unknown; index?: number; matrix?: number[]; width?: number; height?: number; em?: number; instanced?: boolean; overrideSize?: { width?: number; height?: number } }>
type Expected = Readonly<{ matrix?: number[]; clip?: readonly [number, number, number, number, readonly number[]] | null; width?: number; height?: number; viewportNode?: boolean; instance?: boolean; empty?: boolean; target?: number; instanceSize?: [number | null, number | null] }>
const fixtureSource = String.raw`#include "user-raycast-menu-svg-layout.h"
#include <iostream>
#include <string>
using UserRaycastMenuSVGGeometry::Matrix;
NSArray *matrixArray(const Matrix& matrix) { NSMutableArray *a=[NSMutableArray array]; for (double n:matrix) [a addObject:@(n)]; return a; }
int main() { std::string line; while (std::getline(std::cin,line)) { @autoreleasepool {
  NSData *data=[NSData dataWithBytes:line.data() length:line.size()]; NSDictionary *input=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
  NSData *modelData=[NSJSONSerialization dataWithJSONObject:input[@"model"] options:0 error:nil]; auto model=UserRaycastMenuSVG::read(modelData);
  if (!model) { std::cout << "{\"admitted\":false}\n"; continue; }
  NSArray *nodes=model->value[@"nodes"]; Matrix matrix{1,0,0,1,0,0}; NSArray *given=input[@"matrix"];
  if (given) for (NSUInteger i=0;i<6;i++) matrix[i]=[given[i] doubleValue];
  NSDictionary *size=input[@"overrideSize"]; UserRaycastMenuSVGLayout::InstanceSize overrideSize;
  if (size[@"width"] && size[@"width"]!=NSNull.null) overrideSize.width=[size[@"width"] doubleValue];
  if (size[@"height"] && size[@"height"]!=NSNull.null) overrideSize.height=[size[@"height"] doubleValue];
  auto frame=UserRaycastMenuSVGLayout::resolve(nodes,[input[@"index"] unsignedIntegerValue],matrix,[input[@"width"] doubleValue],[input[@"height"] doubleValue],[input[@"em"] doubleValue],[input[@"instanced"] boolValue],overrideSize);
  if (!frame) { std::cout << "{\"admitted\":true,\"frame\":null}\n"; continue; }
  id clip=NSNull.null; if (frame->clip) clip=@[@(frame->clip->box.x),@(frame->clip->box.y),@(frame->clip->box.width),@(frame->clip->box.height),matrixArray(frame->clip->matrix)];
  id w=frame->instanceSize.width ? @(*frame->instanceSize.width) : NSNull.null, h=frame->instanceSize.height ? @(*frame->instanceSize.height) : NSNull.null;
  NSDictionary *result=@{@"admitted":@YES,@"frame":@{@"matrix":matrixArray(frame->matrix),@"clip":clip,@"width":@(frame->width),@"height":@(frame->height),@"viewportNode":@(frame->viewportNode),@"instance":@(frame->instance),@"empty":@(frame->empty),@"target":@(frame->target),@"instanceSize":@[w,h]}};
  NSData *out=[NSJSONSerialization dataWithJSONObject:result options:NSJSONWritingFragmentsAllowed error:nil]; std::cout.write(static_cast<const char *>(out.bytes),out.length); std::cout << '\n';
}} return 0; }`

const svg = (source: string): unknown => userRaycastSVGModel(`data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}`)
const editModel = (source: string, edit: (model: any) => void): unknown => { const model = JSON.parse(JSON.stringify(svg(source))); edit(model); return model }
const cases: readonly (Input & { expected: Expected | null })[] = [
  { name: 'root viewBox uses intrinsic aspect and fits 32px viewport', model: svg('<svg viewBox="0 0 24 12"><rect width="1" height="1"/></svg>'), width: 32, height: 32, em: 16, expected: { matrix: [4 / 3, 0, 0, 4 / 3, 0, 8], width: 24, height: 12, viewportNode: true, clip: [0, 0, 24, 12, [4 / 3, 0, 0, 4 / 3, 0, 8]], empty: false } },
  { name: 'root viewBox width derives intrinsic height', model: svg('<svg width="48" viewBox="5 7 24 12"/>'), width: 32, height: 32, em: 16, expected: { width: 24, height: 12, matrix: [4 / 3, 0, 0, 4 / 3, -20 / 3, -4 / 3], viewportNode: true } },
  { name: 'nested viewBox none preserves percentage viewport basis and clip', model: svg('<svg width="100" height="80"><svg x="10%" y="25%" width="50%" height="25%" viewBox="10 20 40 20" preserveAspectRatio="none"/></svg>'), index: 1, width: 100, height: 80, em: 16, expected: { matrix: [1.25, 0, 0, 1, -2.5, 0], width: 40, height: 20, viewportNode: true, clip: [0, 0, 50, 20, [1, 0, 0, 1, 10, 20]] } },
  { name: 'nested slice aligns viewBox inside clip', model: svg('<svg width="100" height="80"><svg x="4" y="6" width="20" height="20" viewBox="10 20 40 20" preserveAspectRatio="xMaxYMin slice"/></svg>'), index: 1, width: 100, height: 80, em: 16, expected: { matrix: [1, 0, 0, 1, -26, -14], width: 40, height: 20, viewportNode: true, clip: [0, 0, 20, 20, [1, 0, 0, 1, 4, 6]] } },
  { name: 'use position follows its own transform', model: svg('<svg width="100" height="80"><defs><rect id="target" width="2" height="3"/></defs><use transform="translate(2 3)" x="10" y="20" href="#target"/></svg>'), index: 3, width: 100, height: 80, em: 16, expected: { matrix: [1, 0, 0, 1, 12, 23], width: 100, height: 80, instance: true, target: 2 } },
  { name: 'symbol use carries explicit instance dimensions', model: svg('<svg width="100" height="80"><symbol id="target" viewBox="0 0 10 5"/><use href="#target" width="30%" height="25%"/></svg>'), index: 2, width: 100, height: 80, em: 16, expected: { width: 100, height: 80, instance: true, target: 1, instanceSize: [30, 20] } },
  { name: 'instanced symbol applies the caller size override and keeps its viewBox basis', model: svg('<svg><symbol viewBox="0 0 10 5"/></svg>'), index: 1, width: 100, height: 80, em: 16, instanced: true, overrideSize: { width: 30, height: 20 }, expected: { matrix: [3, 0, 0, 3, 0, 2.5], width: 10, height: 5, viewportNode: true, clip: [0, 0, 30, 20, [1, 0, 0, 1, 0, 0]], empty: false } },
  { name: 'ordinary shape ignores use dimensions', model: svg('<svg width="100" height="80"><rect id="target" width="2" height="3"/><use href="#target" width="30" height="20"/></svg>'), index: 2, width: 100, height: 80, em: 16, expected: { instance: true, target: 1, instanceSize: [null, null] } },
  { name: 'missing use target is an early empty frame', model: svg('<svg width="100" height="80"><use href="#missing" x="2" y="3" width="4"/></svg>'), index: 1, width: 100, height: 80, em: 16, expected: { empty: true, instance: true, target: -1 } },
  { name: 'zero viewport is an empty frame', model: editModel('<svg width="1" height="80"/>', model => { model.nodes[0].lengths.width[0][0] = 0 }), width: 32, height: 32, em: 16, expected: { empty: true, viewportNode: true, width: 0, height: 80 } },
  { name: 'singular matrix is an empty frame', model: svg('<svg width="100" height="80"><rect/></svg>'), index: 1, width: 100, height: 80, em: 16, matrix: [1, 2, 2, 4, 0, 0], expected: { empty: true, instance: false } },
  { name: 'derived root aspect overflow is rejected', model: editModel('<svg viewBox="0 0 24 12"/>', model => { model.nodes[0].lengths = { width: [[4096, 'px']] }; model.nodes[0].viewBox[2] = 0.0000001 }), width: 32, height: 32, em: 16, expected: null },
  { name: 'nested viewport translation overflow is rejected', model: svg('<svg width="100" height="80"><svg x="2" width="10" height="10"/></svg>'), index: 1, width: 100, height: 80, em: 16, matrix: [1, 0, 0, 1, 1e9, 0], expected: null },
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
function assertExpected(actual: unknown, expected: unknown, label: string): void {
  if (typeof expected === 'number') {
    assert.equal(typeof actual, 'number', `${label}: numeric value`)
    assert.ok(Number.isFinite(actual) && Math.abs((actual as number) - expected) <= 1e-9, `${label}: ${String(actual)} is within tolerance of ${expected}`)
  } else if (Array.isArray(expected)) {
    assert.ok(Array.isArray(actual), `${label}: array value`)
    assert.equal((actual as unknown[]).length, expected.length, `${label}: array length`)
    expected.forEach((value, index) => assertExpected((actual as unknown[])[index], value, `${label}[${index}]`))
  } else assert.deepEqual(actual, expected, label)
}
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => { bytes += value.length; if (bytes > outputLimit) { reject(Error('Native SVG layout fixture exceeded its output limit')); return } parts.push(value) }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject); child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try { assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid); child.stdin?.on('error', () => {}); child.stdin?.end(input); return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG layout fixture timed out')), timeoutMs) })]) }
  finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG layout resolves admitted node frames', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const input = cases.map(({ name: _name, expected: _expected, ...value }) => JSON.stringify(value)).join('\n') + '\n'
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-layout-'))
  const root = `${temporary}.noindex`; renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), clangxx = join(dirname(clang), 'clang++')
    const modules = join(root, 'modules'), source = join(root, 'layout.mm'), binary = join(root, 'layout')
    mkdirSync(modules); writeFileSync(source, fixtureSource)
    const compiler = spawn(clangxx, ['-std=c++17', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only host-architecture compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation native reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const observations = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line)) as Array<{ admitted: boolean; frame: Record<string, unknown> | null }>
    assert.equal(observations.length, cases.length)
    cases.forEach((vector, index) => {
      const actual = observations[index]!
      assert.equal(actual.admitted, true, `${vector.name}: Foundation admits the Host-normalized model`)
      if (vector.expected === null) assert.equal(actual.frame, null, vector.name)
      else {
        assert.ok(actual.frame, `${vector.name}: layout frame exists`)
        for (const [key, expected] of Object.entries(vector.expected)) assertExpected(actual.frame[key], expected, `${vector.name}: ${key}`)
      }
    })
    t.diagnostic(`${cases.length} Host-model vectors through strict Foundation admission and a data-only frame observer; host architecture only, no CoreGraphics, AppKit, font, image, or drawing APIs`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
