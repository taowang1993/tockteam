import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { userRaycastSVGModel } from '../src/user-raycast-svg-model.ts'
// @ts-expect-error First-party compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error First-party cleanup owns the exact detached child/group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const nativeSource = String.raw`#include "user-raycast-menu-svg-mask.h"
#include <iostream>
#include <string>
using namespace UserRaycastMenuSVGMask;
NSArray *matrixArray(const Matrix& m) { NSMutableArray *a=[NSMutableArray array]; for (double v:m) [a addObject:@(v)]; return a; }
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:row[@"model"] options:0 error:nil];
    auto model=UserRaycastMenuSVG::read(encoded);
    if (!model) { std::cout << "{\"read\":false}\n"; continue; }
    UserRaycastMenuSVGGradient::Resources resources(*model);
    if (row[@"work"]) resources.work=[row[@"work"] unsignedIntegerValue];
    NSArray *nodes=model->value[@"nodes"], *b=row[@"box"];
    double width=[row[@"viewport"][0] doubleValue],height=[row[@"viewport"][1] doubleValue];
    std::optional<UserRaycastMenuSVGGradient::Scope> scope;
    if (row[@"scopeRoot"]) {
      NSUInteger root=[row[@"scopeRoot"] unsignedIntegerValue];
      NSDictionary *computed=resources.styleAt(root);
      if (row[@"parentFont"]) {
        double font=[row[@"parentFont"] doubleValue];
        NSMutableDictionary *parent=UserRaycastMenuSVGStyle::initial().mutableCopy;parent[@"font-size"]=@[@(font),@"px"];
        auto cloned=UserRaycastMenuSVGStyle::compute(UserRaycastMenuSVGStyle::cascade(nodes[root][@"style"] ?: @{},parent),font,0,400,0);
        computed=cloned ? *cloned : nil;
      }
      if (!computed) { std::cout << "{\"read\":true,\"region\":null,\"coverage\":[]}\n"; continue; }
      scope.emplace(UserRaycastMenuSVGGradient::Scope{root,computed,nullptr});
    }
    auto region=resolve(resources,[nodes lastObject][@"style"][@"mask"],Box{[b[0] doubleValue],[b[1] doubleValue],[b[2] doubleValue],[b[3] doubleValue]},width,height,scope ? &*scope : nullptr);
    id result=NSNull.null;
    if (region) {
      id area=NSNull.null;
      if (region->area) {
        const auto& a=region->area->box;
        area=@{@"box":@[@(a.x),@(a.y),@(a.width),@(a.height)],@"matrix":matrixArray(region->area->matrix)};
      }
      result=@{@"kind":region->kind==Kind::None ? @"None" : region->kind==Kind::Empty ? @"Empty" : @"Resource",
        @"index":@(region->index),@"content":matrixArray(region->content),@"area":area,@"width":@(region->width),@"height":@(region->height),
        @"fontSize":region->style ? region->style[@"font-size"][0] : NSNull.null,@"opacity":region->style ? region->style[@"opacity"] : NSNull.null,
        @"scopeRoot":region->scope ? @(region->scope->root) : NSNull.null};
    }
    NSMutableArray *coverage=[NSMutableArray array];
    for (NSArray *sample in row[@"samples"]) {
      auto value=luminance({[sample[0] unsignedCharValue],[sample[1] unsignedCharValue],[sample[2] unsignedCharValue],[sample[3] unsignedCharValue]});
      [coverage addObject:value ? @(*value) : NSNull.null];
    }
    NSData *output=[NSJSONSerialization dataWithJSONObject:@{@"read":@YES,@"region":result,@"coverage":coverage} options:0 error:nil];
    std::cout.write(static_cast<const char *>(output.bytes),output.length);std::cout << '\n';
  }}
}`
type Region = { kind: string; index: number; content: number[]; area: { box: number[]; matrix: number[] } | null; width: number; height: number; fontSize: number | null; opacity: number | null; scopeRoot: number | null }
type Vector = { name: string; svg: string; box?: number[]; viewport?: number[]; work?: number; scopeRoot?: number; parentFont?: number; expected: Region | null; samples?: number[][]; coverage?: (number | null)[] }
const identity = [1, 0, 0, 1, 0, 0]
const base = (kind: string): Region => ({ kind, index: 0, content: identity, area: null, width: 0, height: 0, fontSize: null, opacity: null, scopeRoot: null })
const resource = (area: Region['area'] = null, content = identity, extra: Partial<Region> = {}): Region => ({ kind: 'Resource', index: 2, content, area, width: 100, height: 50, fontSize: 16, opacity: 1, scopeRoot: null, ...extra })
const svg = (mask: string, shape = '<rect width="30" height="40" mask="url(#m)"/>') => `<svg><defs>${mask}</defs>${shape}</svg>`
const vectors: Vector[] = [
  { name: 'a default mask has independent user-space content and no explicit crop', svg: svg('<mask id="m"><rect width="10" height="10"/></mask>'), expected: resource() },
  { name: 'none leaves content unmasked', svg: svg('<mask id="m"/>', '<rect mask="none"/>'), expected: base('None') },
  { name: 'a missing mask is transparent black', svg: '<svg><rect mask="url(#missing)"/></svg>', expected: base('Empty') },
  { name: 'one explicit region attribute supplies other region defaults in bbox units', svg: svg('<mask id="m" x="0"/>'), expected: resource({ box: [0, -.1, 1.2, 1.2], matrix: [30, 0, 0, 40, 10, 20] }) },
  { name: 'explicit bbox percentages and numeric fractions share the object box', svg: svg('<mask id="m" x="25%" y=".5" width="50%" height="1"/>'), expected: resource({ box: [.25, .5, .5, 1], matrix: [30, 0, 0, 40, 10, 20] }) },
  { name: 'user-space region percentages use the caller viewport', svg: svg('<mask id="m" maskUnits="userSpaceOnUse" width="50%"/>'), expected: resource({ box: [-10, -5, 50, 60], matrix: identity }) },
  { name: 'content bbox mapping does not change a user-space region', svg: svg('<mask id="m" maskUnits="userSpaceOnUse" maskContentUnits="objectBoundingBox" x="1" y="2" width="3" height="4"/>'), expected: resource({ box: [1, 2, 3, 4], matrix: identity }, [30, 0, 0, 40, 10, 20]) },
  { name: 'bbox region mapping does not change user-space content', svg: svg('<mask id="m" maskContentUnits="userSpaceOnUse" width="1"/>'), expected: resource({ box: [-.1, -.1, 1, 1.2], matrix: [30, 0, 0, 40, 10, 20] }) },
  { name: 'zero region width creates empty coverage', svg: svg('<mask id="m" width="0"/>'), expected: base('Empty') },
  { name: 'zero region height creates empty coverage', svg: svg('<mask id="m" height="0"/>'), expected: base('Empty') },
  { name: 'zero object width ignores a bbox mask effect', svg: svg('<mask id="m" width="1"/>'), box: [10, 20, 0, 40], expected: base('None') },
  { name: 'zero object height ignores bbox content units', svg: svg('<mask id="m" maskUnits="userSpaceOnUse" maskContentUnits="objectBoundingBox"/>'), box: [10, 20, 30, 0], expected: base('None') },
  { name: 'user-space region and content do not need object extents', svg: svg('<mask id="m" maskUnits="userSpaceOnUse" width="1"/>'), box: [10, 20, 0, 0], expected: resource({ box: [-10, -5, 1, 60], matrix: identity }) },
  { name: 'mask roots are not transformable elements', svg: svg('<mask id="m" transform="translate(500 600) scale(0)"/>'), expected: resource() },
  { name: 'definition font sizes resolve em region lengths', svg: svg('<mask id="m" maskUnits="userSpaceOnUse" font-size="20" x="1em" y="2em" width="3em" height="4em"/>'), expected: resource({ box: [20, 40, 60, 80], matrix: identity }, identity, { fontSize: 20 }) },
  { name: 'definition opacity is preserved for explicit inheritance by children', svg: svg('<mask id="m" opacity=".25"/>'), expected: resource(null, identity, { opacity: .25 }) },
  { name: 'definition styles inherit from their own ancestors', svg: '<svg font-size="5"><defs font-size="20"><mask id="m" maskUnits="userSpaceOnUse" width="1em"/></defs><rect font-size="8" mask="url(#m)"/></svg>', expected: resource({ box: [-10, -5, 20, 60], matrix: identity }, identity, { fontSize: 20 }) },
  { name: 'font-dependent mask geometry remains deferred', svg: svg('<mask id="m" width="1ex"/>'), expected: null },
  { name: 'font-dependent inherited paint remains deferred', svg: svg('<mask id="m" stroke-width="1ex"/>'), expected: null },
  { name: 'resource work exhaustion refuses before mask metadata', svg: svg('<mask id="m"/>'), work: 8192, expected: null },
  { name: 'negative input bbox width is refused', svg: svg('<mask id="m"/>'), box: [10, 20, -1, 40], expected: null },
  { name: 'input bbox endpoint overflow is refused', svg: svg('<mask id="m"/>'), box: [999999999, 20, 2, 40], expected: null },
  { name: 'mapped region endpoint overflow is refused', svg: svg('<mask id="m" x="1000000000" width="1"/>'), expected: null },
  { name: 'zero caller viewport is refused', svg: svg('<mask id="m"/>'), viewport: [0, 50], expected: null },
  { name: 'excessive caller viewport is refused', svg: svg('<mask id="m"/>'), viewport: [4096, 4096], expected: null },
  { name: 'synthetic premultiplied sRGB values become luminance coverage', svg: '<svg><rect mask="none"/></svg>', expected: base('None'), samples: [[0, 0, 0, 0], [0, 0, 0, 255], [255, 255, 255, 255], [255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255], [128, 128, 128, 128], [128, 0, 0, 128], [10, 20, 30, 40], [1, 0, 0, 0], [100, 0, 0, 99]], coverage: [0, 0, 255, 54, 182, 18, 128, 27, 19, null, null] },
]
const copyDefinition = '<svg font-size="4"><defs><g font-size="2em"><mask id="m" maskUnits="userSpaceOnUse" width="1em"/></g></defs><rect mask="url(#m)"/></svg>'
vectors.push({ name: 'original mask uses its source ancestry', svg: copyDefinition, expected: resource({ box: [-10, -5, 8, 60], matrix: identity }, identity, { index: 3, fontSize: 8 }) })
vectors.push({ name: 'internal mask uses the computed copy font', svg: copyDefinition, scopeRoot: 2, parentFont: 5, expected: resource({ box: [-10, -5, 10, 60], matrix: identity }, identity, { index: 3, fontSize: 10, scopeRoot: 2 }) })
vectors.push({ name: 'external mask leaves the supplied copy scope', svg: '<svg font-size="4"><defs><mask id="m" maskUnits="userSpaceOnUse" width="1em" font-size="2em"/><g font-size="5"/></defs><rect mask="url(#m)"/></svg>', scopeRoot: 3, parentFont: 10, expected: resource({ box: [-10, -5, 8, 60], matrix: identity }, identity, { fontSize: 8 }) })
function close(actual: unknown, expected: unknown): void {
  if (typeof expected === 'number') { assert.ok(typeof actual === 'number' && Math.abs(actual - expected) < 1e-10, `${actual} != ${expected}`); return }
  if (Array.isArray(expected)) { assert.ok(Array.isArray(actual)); assert.equal(actual.length, expected.length); expected.forEach((v, i) => close(actual[i], v)); return }
  if (expected && typeof expected === 'object') { assert.ok(actual && typeof actual === 'object'); assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort()); for (const [k, v] of Object.entries(expected)) close((actual as Record<string, unknown>)[k], v) }
  else assert.equal(actual, expected)
}
type Completed = { code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => { bytes += value.length; if (bytes > outputLimit) { reject(Error('Mask fixture output exceeded its limit')); return }; parts.push(value) }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid); onProcess(child.pid); child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Mask fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}
test('native SVG mask resource geometry and luminance resolve from admitted data', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const input = vectors.map(vector => {
    try { return JSON.stringify({ model: userRaycastSVGModel(`data:image/svg+xml;base64,${Buffer.from(vector.svg).toString('base64')}`), box: vector.box ?? [10, 20, 30, 40], viewport: vector.viewport ?? [100, 50], work: vector.work, scopeRoot: vector.scopeRoot, parentFont: vector.parentFont, samples: vector.samples ?? [] }) }
    catch (cause) { throw new Error(`Host model failed before fixture spawn: ${vector.name}`, { cause }) }
  }).join('\n') + '\n'
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-mask-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'mask.mm'), binary = join(root, 'mask')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], { shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules } })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`); assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 15_000, 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation reader failed (${result.signal ?? result.code}): ${result.stderr}`); assert.equal(result.stderr, '')
    const rows = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line)), failures: unknown[] = []
    assert.equal(rows.length, vectors.length)
    vectors.forEach((v, i) => { try { assert.equal(rows[i].read, true); close(rows[i].region, v.expected); close(rows[i].coverage, v.coverage ?? []) } catch (cause) { failures.push(new Error(v.name, { cause })) } })
    if (failures.length) throw new AggregateError(failures, `${failures.length} mask data failures`)
    t.diagnostic(`${vectors.length} Host-model mask metadata vectors plus 11 synthetic RGBA arrays; no CoreGraphics, AppKit, font/image query, native pixel or drawing API`)
  } finally {
    const after = lstatSync(root); assert.equal(after.dev, identity.dev); assert.equal(after.ino, identity.ino); assert.ok(after.isDirectory() && !after.isSymbolicLink())
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
