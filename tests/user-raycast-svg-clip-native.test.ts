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
// @ts-expect-error First-party cleanup owns the detached child and its process group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const nativeSource = String.raw`#include "user-raycast-menu-svg.h"
#include "user-raycast-menu-svg-gradient.h"
#include "user-raycast-menu-svg-clip.h"
#include <iostream>
#include <string>
using namespace UserRaycastMenuSVGClip;
using UserRaycastMenuSVGGradient::Resources;
using UserRaycastMenuSVGGradient::Scope;
NSString *kindName(Kind kind) {
  switch (kind) {
    case Kind::None: return @"None";
    case Kind::Empty: return @"Empty";
    case Kind::Resource: return @"Resource";
  }
  return @"Unknown";
}
int main() {
  std::string line;
  while (std::getline(std::cin, line)) { @autoreleasepool {
    NSData *payloadData = [NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *payload = [NSJSONSerialization JSONObjectWithData:payloadData options:0 error:nil];
    NSData *modelData = payload ? [NSJSONSerialization dataWithJSONObject:payload[@"model"] options:0 error:nil] : nil;
    auto model = UserRaycastMenuSVG::read(modelData);
    if (!model) { std::cout << "{\"read\":false,\"region\":null}\n"; continue; }
    Resources resources(*model);
    if ([payload[@"workUsed"] isKindOfClass:NSNumber.class]) resources.work=[payload[@"workUsed"] unsignedIntegerValue];
    NSArray *nodes = model->value[@"nodes"];
    NSDictionary *shape = [nodes lastObject];
    if ([payload[@"referenceScope"] boolValue]) {
      Scope parent{0,UserRaycastMenuSVGStyle::initial(),nullptr};
      Scope current{nodes.count-1,UserRaycastMenuSVGStyle::initial(),&parent};
      UserRaycastMenuSVGGradient::References inherited{&parent,&parent,&parent,&parent};
      auto references=UserRaycastMenuSVGGradient::references(shape[@"style"] ?: @{},inherited,&current);
      auto name=[&](Scope *scope) -> NSString * { return scope==&parent ? @"parent" : scope==&current ? @"current" : @"none"; };
      NSDictionary *scopes=@{@"fill":name(references.fill),@"stroke":name(references.stroke),@"clip":name(references.clip),@"mask":name(references.mask)};
      NSData *output=[NSJSONSerialization dataWithJSONObject:@{@"read":@YES,@"scopes":scopes} options:0 error:nil];
      std::cout.write(static_cast<const char *>(output.bytes),output.length); std::cout << '\n'; continue;
    }
    NSArray *boxData=payload[@"box"], *viewportData=payload[@"viewport"];
    Box box=boxData ? Box{[boxData[0] doubleValue],[boxData[1] doubleValue],[boxData[2] doubleValue],[boxData[3] doubleValue]} : Box{10,20,30,40};
    double width=viewportData ? [viewportData[0] doubleValue] : 100;
    double height=viewportData ? [viewportData[1] doubleValue] : 50;
    std::optional<Scope> scope;
    if ([payload[@"scopeRoot"] isKindOfClass:NSNumber.class]) {
      NSUInteger root=[payload[@"scopeRoot"] unsignedIntegerValue];
      NSDictionary *computed=resources.styleAt(root);
      if (payload[@"scopeParentFont"]) {
        // Explicit first-party computed copy context, as supplied by a use
        // caller. This tests resource lookup without invoking a drawing sink.
        NSMutableDictionary *caller=UserRaycastMenuSVGStyle::initial().mutableCopy;
        caller[@"font-size"]=@[payload[@"scopeParentFont"],@"px"];
        caller[@"clip-rule"]=payload[@"scopeParentRule"];
        auto cascaded=UserRaycastMenuSVGStyle::cascade(nodes[root][@"style"] ?: @{},caller);
        auto cloned=UserRaycastMenuSVGStyle::compute(cascaded,[payload[@"scopeParentFont"] doubleValue],0,400,0);
        computed=cloned ? *cloned : nil;
      }
      if (!computed) { std::cout << "{\"read\":true,\"region\":null}\n"; continue; }
      scope.emplace(Scope{root,computed,nullptr,nil});
    }
    auto region = resolve(resources, shape[@"style"][@"clip-path"], box, width, height, scope ? &*scope : nullptr);
    if (!region) { std::cout << "{\"read\":true,\"region\":null}\n"; continue; }
    NSMutableArray *matrix = [NSMutableArray arrayWithCapacity:6];
    for (double value : region->matrix) [matrix addObject:@(value)];
    id fontSize=region->style[@"font-size"] ? region->style[@"font-size"][0] : NSNull.null;
    id scopeRoot=region->scope ? @(region->scope->root) : NSNull.null;
    NSMutableDictionary *regionData=[@{
      @"kind": kindName(region->kind),
      @"index": @(region->index),
      @"matrix": matrix,
      @"width": @(region->width),
      @"height": @(region->height),
      @"hasStyle": @(region->style != nil),
      @"clipRule": region->style[@"clip-rule"] ?: NSNull.null,
      @"fontSize": fontSize,
      @"scopeRoot": scopeRoot
    } mutableCopy];
    if ([payload[@"inspectPaintStyle"] boolValue] && region->kind==Kind::Resource)
      regionData[@"paintStyleAccepted"]=@(resources.styleAt(region->index,region->scope)!=nil);
    if ([payload[@"inspectClipRect"] boolValue] && region->kind==Kind::Resource) {
      NSArray *children=resources.nodes[region->index][@"children"];
      if ([children count]) {
        NSUInteger child=[children[0] unsignedIntegerValue];
        auto primitive=UserRaycastMenuSVGPrimitives::resolve(resources.nodes[child],region->width,region->height,16,8);
        if (primitive && primitive->kind==UserRaycastMenuSVGPrimitives::Kind::Rectangle) {
          NSMutableArray *values=[NSMutableArray arrayWithCapacity:6];
          for (double value : primitive->values) [values addObject:@(value)];
          regionData[@"childRect"] = values;
        }
      }
    }
    NSDictionary *result = @{@"read": @YES, @"region": regionData};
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
      if (bytes > outputLimit) { reject(Error('Native SVG clip fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG clip fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

type Region = Readonly<{
  kind: 'None' | 'Empty' | 'Resource'
  index: number
  matrix: number[]
  width: number
  height: number
  hasStyle: boolean
  clipRule: string | null
  fontSize: number | null
  scopeRoot: number | null
  childRect?: number[]
  paintStyleAccepted?: boolean
}>
type Vector = Readonly<{
  name: string
  model: ReturnType<typeof userRaycastSVGModel>
  expected: Region | null
  box?: readonly [number, number, number, number]
  viewport?: readonly [number, number]
  workUsed?: number
  scopeRoot?: number
  scopeParentFont?: number
  scopeParentRule?: string
  inspectClipRect?: boolean
  inspectPaintStyle?: boolean
  referenceScope?: boolean
  expectedScopes?: Readonly<{ fill: string; stroke: string; clip: string; mask: string }>
}>
const identity = [1, 0, 0, 1, 0, 0]
const none = (): Region => ({ kind: 'None', index: 0, matrix: identity, width: 0, height: 0, hasStyle: false, clipRule: null, fontSize: null, scopeRoot: null })
const empty = (): Region => ({ kind: 'Empty', index: 0, matrix: identity, width: 0, height: 0, hasStyle: false, clipRule: null, fontSize: null, scopeRoot: null })
const xml = (resource: string, shape = '<rect x="10" y="20" width="30" height="40" clip-rule="nonzero" font-size="8px" clip-path="url(#clip)"/>'): string => `<svg><defs>${resource}</defs>${shape}</svg>`
const makeModel = (source: string): ReturnType<typeof userRaycastSVGModel> => userRaycastSVGModel(`data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}`)
const clipReference = (model: ReturnType<typeof userRaycastSVGModel>): number => {
  const style = model.nodes.at(-1)?.style?.['clip-path']
  return style && typeof style === 'object' && 'ref' in style ? Number(style.ref) : -1
}
const resource = (index: number, matrix: number[], width = 100, height = 50, clipRule = 'nonzero', fontSize = 16, scopeRoot: number | null = null, childRect?: number[]): Region => ({
  kind: 'Resource', index, matrix, width, height, hasStyle: true, clipRule, fontSize, scopeRoot, ...(childRect ? { childRect } : {}),
})
const vectors: Vector[] = []
function add(name: string, source: string, makeExpected: (index: number) => Region | null, options: Omit<Vector, 'name' | 'model' | 'expected'> = {}): void {
  const model = makeModel(source)
  vectors.push({ name, model, expected: makeExpected(clipReference(model)), ...options })
}

add('default clipPath units use user space', xml('<clipPath id="clip"><rect width="1" height="1"/></clipPath>'), index => resource(index, identity))
add('explicit user-space units retain the viewport basis despite zero bbox width', xml('<clipPath id="clip" clipPathUnits="userSpaceOnUse"><rect width="1" height="1"/></clipPath>'), index => resource(index, identity), { box: [10, 20, 0, 40] })
add('explicit user-space transform composes without bbox scaling', xml('<clipPath id="clip" clipPathUnits="userSpaceOnUse" transform="translate(5 7) scale(2 3)"/>'), index => resource(index, [2, 0, 0, 3, 5, 7]))
add('object bounding box maps to the supplied shape box but retains viewport percentage basis', xml('<clipPath id="clip" clipPathUnits="objectBoundingBox"><rect x="0%" y="0%" width="50%" height="25%"/></clipPath>'), index => resource(index, [30, 0, 0, 40, 10, 20], 100, 50, 'nonzero', 16, null, [0, 0, 50, 12.5, 0, 0]), { inspectClipRect: true })
add('object bbox and noncommuting clip transform compose in SVG matrix order', xml('<clipPath id="clip" clipPathUnits="objectBoundingBox" transform="translate(5 7) scale(2 3)"/>'), index => resource(index, [60, 0, 0, 120, 160, 300]))
add('none reference selects the None state', xml('<clipPath id="clip"/>', '<rect clip-path="none"/>'), () => none())
add('missing URL reference normalized to minus one selects None', '<svg><rect clip-path="url(#missing)"/></svg>', () => none())
add('empty clipPath remains a Resource for its consumer', xml('<clipPath id="clip" clipPathUnits="userSpaceOnUse"/>'), index => resource(index, identity))
add('zero object bbox width ignores that clip effect', xml('<clipPath id="clip" clipPathUnits="objectBoundingBox"/>'), () => none(), { box: [10, 20, 0, 40] })
add('zero object bbox height ignores that clip effect', xml('<clipPath id="clip" clipPathUnits="objectBoundingBox"/>'), () => none(), { box: [10, 20, 30, 0] })
add('singular clip transform produces an empty region', xml('<clipPath id="clip" transform="scale(0)"/>'), () => empty())
add('bbox scale coefficient overflow is rejected', xml('<clipPath id="clip" clipPathUnits="objectBoundingBox" transform="scale(1000000000)"/>'), () => null)
add('bbox transform translation overflow is rejected', xml('<clipPath id="clip" clipPathUnits="objectBoundingBox" transform="translate(1000000000)"/>'), () => null)
add('negative bbox width is rejected', xml('<clipPath id="clip"/>'), () => null, { box: [10, 20, -1, 40] })
add('bbox endpoint overflow is rejected', xml('<clipPath id="clip"/>'), () => null, { box: [999999999, 0, 2, 1] })
add('zero viewport width is rejected', xml('<clipPath id="clip"/>'), () => null, { viewport: [0, 50] })
add('viewport above maximum side is rejected', xml('<clipPath id="clip"/>'), () => null, { viewport: [4097, 50] })
add('viewport above maximum pixel area is rejected', xml('<clipPath id="clip"/>'), () => null, { viewport: [4096, 4096] })
add('clip resource work budget exhaustion is rejected', xml('<clipPath id="clip"/>'), () => null, { workUsed: 8192 })
add('unused stroke ex does not require a clip geometry font query or poison Paint style caches', xml('<clipPath id="clip" stroke-width="1ex"><rect width="1" height="1"/></clipPath>'), index => ({ ...resource(index, identity), paintStyleAccepted: false }), { inspectPaintStyle: true })
add('unused overflowing stroke em does not reject clip definition geometry', xml('<clipPath id="clip" font-size="20px" stroke-width="1000000000em"><rect width="1" height="1"/></clipPath>'), index => ({ ...resource(index, identity, 100, 50, 'nonzero', 20), paintStyleAccepted: false }), { inspectPaintStyle: true })
add('actual clip font-size ex still requires the deferred font query', xml('<clipPath id="clip" font-size="1ex"><rect width="1em" height="1em"/></clipPath>'), () => null)

const ancestrySVG = '<svg><defs clip-rule="evenodd" font-size="20px"><clipPath id="clip" clipPathUnits="userSpaceOnUse"/></defs><rect width="30" height="40" clip-rule="nonzero" font-size="8px" clip-path="url(#clip)"/></svg>'
add('definition clip-rule and font-size come from resource ancestry, not the referencing shape', ancestrySVG, index => resource(index, identity, 100, 50, 'evenodd', 20))

const copyScopeSVG = '<svg><defs clip-rule="nonzero" font-size="12px"><clipPath id="outside" clipPathUnits="userSpaceOnUse"/><g><clipPath id="inside" clipPathUnits="userSpaceOnUse"/></g></defs><rect width="30" height="40" clip-path="url(#inside)"/></svg>'
const copyModel = makeModel(copyScopeSVG)
const copyRoot = copyModel.nodes.findIndex(node => node.kind === 'g')
const insideReference = clipReference(copyModel)
const outsideModel = makeModel(copyScopeSVG.replace('url(#inside)', 'url(#outside)'))
const outsideReference = clipReference(outsideModel)
vectors.push({
  name: 'explicit computed copy context overrides original ancestry inside its root', model: copyModel, scopeRoot: copyRoot, scopeParentFont: 24, scopeParentRule: 'evenodd',
  expected: resource(insideReference, identity, 100, 50, 'evenodd', 24, copyRoot),
})
vectors.push({
  name: 'explicit computed copy context falls back to original ancestry for an external resource', model: outsideModel, scopeRoot: copyRoot, scopeParentFont: 24, scopeParentRule: 'evenodd',
  expected: resource(outsideReference, identity, 100, 50, 'nonzero', 12),
})
const specifiedCopyModel = makeModel(copyScopeSVG.replace('<g>', '<g font-size="8px" clip-rule="initial">'))
vectors.push({
  name: 'specified root values override the explicit copy caller context', model: specifiedCopyModel, scopeRoot: copyRoot, scopeParentFont: 24, scopeParentRule: 'evenodd',
  expected: resource(clipReference(specifiedCopyModel), identity, 100, 50, 'nonzero', 8, copyRoot),
})
const geometryCopyModel = makeModel(copyScopeSVG.replace('<clipPath id="inside"', '<clipPath stroke-width="1ex" id="inside"'))
vectors.push({ name: 'geometry definition cache is separate inside a computed copy scope', model: geometryCopyModel, scopeRoot: copyRoot, scopeParentFont: 24, scopeParentRule: 'evenodd', inspectPaintStyle: true, expected: { ...resource(clipReference(geometryCopyModel), identity, 100, 50, 'evenodd', 24, copyRoot), paintStyleAccepted: false } })
for (const keyword of ['', 'inherit', 'unset', 'revert', 'revert-layer', 'initial']) {
  const attributes = keyword ? ['fill', 'stroke', 'clip-path', 'mask'].map(key => `${key}="${keyword}"`).join(' ') : ''
  const inheritedPaint = ['', 'inherit', 'unset', 'revert', 'revert-layer'].includes(keyword)
  vectors.push({ name: `reference declaration scopes for ${keyword || 'absent values'}`, model: makeModel(`<svg><rect ${attributes}/></svg>`), referenceScope: true, expected: null, expectedScopes: { fill: inheritedPaint ? 'parent' : 'current', stroke: inheritedPaint ? 'parent' : 'current', clip: keyword === 'inherit' ? 'parent' : 'current', mask: keyword === 'inherit' ? 'parent' : 'current' } })
}
vectors.push({ name: 'explicit effect references retain their declaration scope', model: makeModel('<svg><defs><clipPath id="c"/><mask id="m"/></defs><rect fill="none" stroke="none" clip-path="url(#c)" mask="url(#m)"/></svg>'), referenceScope: true, expected: null, expectedScopes: { fill: 'current', stroke: 'current', clip: 'current', mask: 'current' } })

test('native SVG clip reference resolves bounded coordinate regions and definition context', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-clip-expanded-'))
  const root = `${temporary}.noindex`; renameSync(temporary, root); chmodSync(root, 0o700)
  const identityRoot = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), clangxx = join(dirname(clang), 'clang++')
    const modules = join(root, 'modules'), source = join(root, 'clip.mm'), binary = join(root, 'clip')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(clangxx, ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')

    const input = vectors.map(vector => JSON.stringify({
      name: vector.name, model: vector.model, box: vector.box, viewport: vector.viewport,
      workUsed: vector.workUsed, scopeRoot: vector.scopeRoot, scopeParentFont: vector.scopeParentFont,
      scopeParentRule: vector.scopeParentRule, inspectClipRect: vector.inspectClipRect,
      inspectPaintStyle: vector.inspectPaintStyle,
      referenceScope: vector.referenceScope,
    })).join('\n') + '\n'
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation native reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line)) as {
      read: boolean
      region: Region | null
      scopes?: Vector['expectedScopes']
    }[]
    assert.equal(actual.length, vectors.length)
    for (let index = 0; index < vectors.length; index++) {
      const vector = vectors[index]!, observed = actual[index]!
      assert.equal(observed.read, true, `${vector.name}: strict Foundation model read`)
      if (vector.referenceScope) { assert.deepEqual(observed.scopes, vector.expectedScopes, vector.name); continue }
      if (vector.expected === null) assert.equal(observed.region, null, `${vector.name}: rejects invalid bounded input or exhausted budget`)
      else {
        assert.ok(observed.region, `${vector.name}: resolves a region`)
        assert.equal(observed.region.width, vector.expected.width, `${vector.name}: clip child percentages retain the nearest SVG viewport width basis`)
        assert.equal(observed.region.height, vector.expected.height, `${vector.name}: clip child percentages retain the nearest SVG viewport height basis`)
        assert.deepEqual(observed.region, vector.expected, vector.name)
      }
    }
    t.diagnostic(`${vectors.length} Host and explicit copy-scope clip metadata vectors; no subtree traversal or drawing API`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identityRoot.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identityRoot.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identityRoot.dev}, ino=${identityRoot.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
