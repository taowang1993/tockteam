// Opt-in characterization of fixed CoreGraphics fill coverage. The fixture
// rasterizes only hard-coded analytic shapes into private in-memory gray masks.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import type { ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
// @ts-expect-error First-party macOS compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
import { spawnOwnedChild as spawn, stopOwnedChild, hasOwnedChildRetired } from '../src/user-raycast-process.ts'

const nativeSource = String.raw`#import <Foundation/Foundation.h>
#include <CoreGraphics/CoreGraphics.h>
#include "user-raycast-menu-svg-draw.h"
#include <array>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <initializer_list>
#include <iostream>
#include <string>
#include <vector>
using SamplePoint=std::array<double,2>;
using Poly=std::vector<SamplePoint>;
struct Case { const char *name; std::vector<Poly> operands; std::vector<Poly> reference; };
static Poly rect(double x,double y,double w,double h) { return {{x,y},{x+w,y},{x+w,y+h},{x,y+h}}; }
static Poly poly(std::initializer_list<SamplePoint> points) { return Poly(points); }
static const std::vector<Case> cases={
  {"disjoint rectangles",{rect(2,3,5,4),rect(19,20,7,5)},{rect(2,3,5,4),rect(19,20,7,5)}},
  {"overlapping rectangles with joined outline",{rect(4,4,12,12),rect(8,8,12,8)},
    {poly({{4,4},{16,4},{16,8},{20,8},{20,16},{4,16}})}},
  {"coincident rectangle repeated three times",{rect(6.25,6.375,10,10),rect(6.25,6.375,10,10),rect(6.25,6.375,10,10)},{rect(6.25,6.375,10,10)}},
  // Slanted edges have mixed-parity primitive directions after the 8x scale,
  // so no half-integer high-resolution sample center lies on a shared edge.
  {"adjacent triangles share a diagonal",{poly({{4,4},{12,4},{12,8}}),poly({{4,4},{12,8},{4,8}})},{rect(4,4,8,4)}},
  {"opposite orientation triangles are filled separately",{poly({{6,6},{14,6},{14,10}}),poly({{14,10},{14,6},{6,6}})},{poly({{6,6},{14,6},{14,10}})}},
  {"reflected disjoint triangles",{poly({{3,3},{11,4},{5,12}}),poly({{29,3},{21,4},{27,12}})},
    {poly({{3,3},{11,4},{5,12}}),poly({{29,3},{21,4},{27,12}})}},
  {"subpixel translated rectangle on the eighth-pixel grid",{rect(3.125,4.375,8.25,5.5)},{rect(3.125,4.375,8.25,5.5)}},
  {"joined rectangle tiles equal one independently drawn rectangle",{rect(4,4,8,8),rect(12,4,8,8)},{rect(4,4,16,8)}},
  {"oppositely ordered triangles form a parallelogram",{poly({{6,8},{14,7},{20,11}}),poly({{12,12},{20,11},{6,8}})},
    {poly({{6,8},{14,7},{20,11},{12,12}})}},
};
static CGMutablePathRef pathFor(const Poly& p) {
  CGMutablePathRef path=CGPathCreateMutable(); if (!path || p.size()<3) return path;
  CGPathMoveToPoint(path,nullptr,p[0][0],p[0][1]);
  for (size_t i=1;i<p.size();++i) CGPathAddLineToPoint(path,nullptr,p[i][0],p[i][1]);
  CGPathCloseSubpath(path); return path;
}
#include <stdexcept>
static size_t rawPathElements(CGPathRef path) {
  struct Count { size_t value=0; } count;
  CGPathApply(path,&count,[](void *info,const CGPathElement *) {
    ++static_cast<Count *>(info)->value;
  });
  return count.value;
}
enum class CoverageMode { AddAll, Empty, ReturnFalse, AddThenFalse, NullIgnore, AddThenNullIgnore, Throw };
static NSDictionary *coverageBoundary(const char *name,
    UserRaycastMenuSVGGeometry::Matrix matrix, size_t commandSeed,
    size_t layerSeed, size_t pixelSeed, CoverageMode mode) {
  namespace Draw=UserRaycastMenuSVGDraw;
  UserRaycastMenuSVGWalk::Budget budget;
  budget.commands=commandSeed; budget.offscreen=layerSeed; budget.pixels=pixelSeed;
  if (cases[0].operands.size()!=2) return @{ @"name":@"fixture error" };
  std::array<Draw::Owned<CGMutablePathRef>,2> paths{
    Draw::Owned<CGMutablePathRef>(pathFor(cases[0].operands[0])),
    Draw::Owned<CGMutablePathRef>(pathFor(cases[0].operands[1]))
  };
  size_t rawElements=0;
  for (const auto& path:paths) {
    if (!path.value) return @{ @"name":@"fixture error" };
    rawElements+=rawPathElements(path.value);
  }
  size_t callbackCalls=0, addCalls=0, acceptedAdds=0;
  NSMutableArray *addResults=[NSMutableArray array];
  Draw::Owned<CGImageRef> image(Draw::copyStrokeCoverage(matrix,budget,[&](auto add) {
    ++callbackCalls;
    auto submit=[&](CGPathRef path) {
      ++addCalls; bool accepted=add(path);
      [addResults addObject:@(accepted)]; acceptedAdds+=accepted;
      return accepted;
    };
    switch (mode) {
      case CoverageMode::Empty: return true;
      case CoverageMode::ReturnFalse: return false;
      case CoverageMode::AddThenFalse: submit(paths[0].value); return false;
      case CoverageMode::NullIgnore: submit(nullptr); return true;
      case CoverageMode::AddThenNullIgnore: submit(paths[0].value); submit(nullptr); return true;
      case CoverageMode::Throw: throw std::runtime_error("fixed callback failure");
      case CoverageMode::AddAll:
        for (const auto& path:paths) if (!submit(path.value)) return false;
        return true;
    }
    return false;
  }));
  bool snapshotOK=false, allBlack=false;
  size_t width=0,height=0,rowBytes=0,byteCount=0;
  if (image.value) {
    width=CGImageGetWidth(image.value); height=CGImageGetHeight(image.value);
    rowBytes=CGImageGetBytesPerRow(image.value);
    Draw::Owned<CFDataRef> bytes(CGDataProviderCopyData(CGImageGetDataProvider(image.value)));
    if (bytes.value) {
      byteCount=CFDataGetLength(bytes.value); snapshotOK=(width==32 && height==32 && rowBytes==32 && byteCount==1024);
      allBlack=snapshotOK;
      const auto *data=CFDataGetBytePtr(bytes.value);
      for (size_t i=0;snapshotOK && i<byteCount;++i) if (data[i]!=0) allBlack=false;
    }
  }
  return @{
    @"name":[NSString stringWithUTF8String:name], @"image":@(image.value!=nullptr),
    @"callbackCalls":@(callbackCalls), @"addCalls":@(addCalls), @"acceptedAdds":@(acceptedAdds),
    @"addResults":addResults, @"rawElements":@(rawElements),
    @"commands":@(budget.commands), @"layers":@(budget.offscreen), @"pixels":@(budget.pixels),
    @"snapshotOK":@(snapshotOK), @"allBlack":@(allBlack), @"width":@(width), @"height":@(height),
    @"rowBytes":@(rowBytes), @"byteCount":@(byteCount)
  };
}
static NSArray *coverageBoundaries() {
  namespace Draw=UserRaycastMenuSVGDraw;
  using Matrix=UserRaycastMenuSVGGeometry::Matrix;
  constexpr size_t commandLimit=32768, layerLimit=128, pixelLimit=1024*1024;
  constexpr size_t helperPixels=66560; // two 1024-pixel layers + 64512 scratch samples
  // Case 0 has two closed four-edge rectangles. Each path is Move + three
  // Lines + Close; the helper charges each observed element twice.
  size_t elements=0;
  for (const auto& p:cases[0].operands) {
    Draw::Owned<CGMutablePathRef> path(pathFor(p)); if (!path.value) return @[];
    elements+=rawPathElements(path.value);
  }
  const size_t commandCost=2*elements;
  return @[
    coverageBoundary("command-exact",Matrix{1,0,0,1,0,0},commandLimit-commandCost,0,1024,CoverageMode::AddAll),
    coverageBoundary("command-one-short",Matrix{1,0,0,1,0,0},commandLimit-commandCost+1,0,1024,CoverageMode::AddAll),
    coverageBoundary("layers-exact",Matrix{1,0,0,1,0,0},0,layerLimit-2,1024,CoverageMode::Empty),
    coverageBoundary("layers-one-short",Matrix{1,0,0,1,0,0},0,layerLimit-1,1024,CoverageMode::Empty),
    coverageBoundary("layers-exhausted",Matrix{1,0,0,1,0,0},0,layerLimit,1024,CoverageMode::Empty),
    coverageBoundary("pixels-exact",Matrix{1,0,0,1,0,0},0,0,pixelLimit-helperPixels,CoverageMode::Empty),
    coverageBoundary("pixels-one-short",Matrix{1,0,0,1,0,0},0,0,pixelLimit-helperPixels+1,CoverageMode::Empty),
    coverageBoundary("pixels-exhausted",Matrix{1,0,0,1,0,0},0,0,pixelLimit-1,CoverageMode::Empty),
    coverageBoundary("empty-black-image",Matrix{1,0,0,1,0,0},0,0,1024,CoverageMode::Empty),
    coverageBoundary("callback-false",Matrix{1,0,0,1,0,0},0,0,1024,CoverageMode::ReturnFalse),
    coverageBoundary("valid-then-false",Matrix{1,0,0,1,0,0},0,0,1024,CoverageMode::AddThenFalse),
    coverageBoundary("null-ignored",Matrix{1,0,0,1,0,0},0,0,1024,CoverageMode::NullIgnore),
    coverageBoundary("valid-then-null-ignored",Matrix{1,0,0,1,0,0},0,0,1024,CoverageMode::AddThenNullIgnore),
    coverageBoundary("callback-throws",Matrix{1,0,0,1,0,0},0,0,1024,CoverageMode::Throw),
    coverageBoundary("matrix-nan",Matrix{NAN,0,0,1,0,0},0,0,1024,CoverageMode::Empty),
    coverageBoundary("matrix-infinity",Matrix{INFINITY,0,0,1,0,0},0,0,1024,CoverageMode::Empty),
    coverageBoundary("scaled-matrix-out-of-range",Matrix{1e9,0,0,1,0,0},0,0,1024,CoverageMode::AddAll),
    coverageBoundary("matrix-coefficient-out-of-range",Matrix{1e308,0,0,1,0,0},0,0,1024,CoverageMode::Empty),
    coverageBoundary("mapped-translation-out-of-range",Matrix{1,0,0,1,125000000,0},0,0,1024,CoverageMode::AddAll)
  ];
}


static bool fillPolys(CGContextRef context,const std::vector<Poly>& polys,bool onePath) {
  CGContextSetGrayFillColor(context,1,1);
  if (onePath) {
    CGMutablePathRef joined=CGPathCreateMutable();
    if (!joined) return false;
    for (const auto& p:polys) {
      if (p.size()<3) continue;
      CGPathMoveToPoint(joined,nullptr,p[0][0],p[0][1]);
      for (size_t i=1;i<p.size();++i) CGPathAddLineToPoint(joined,nullptr,p[i][0],p[i][1]);
      CGPathCloseSubpath(joined);
    }
    CGContextAddPath(context,joined); CGContextFillPath(context); CGPathRelease(joined);
    return true;
  }
  for (const auto& p:polys) {
    CGMutablePathRef path=pathFor(p); if (!path) return false;
    CGContextAddPath(context,path); CGContextFillPath(context); CGPathRelease(path);
  }
  return true;
}
static NSData *render(const std::vector<Poly>& polys,size_t pixels,bool antialias,bool onePath) {
  NSMutableData *data=[NSMutableData dataWithLength:pixels*pixels];
  CGColorSpaceRef color=CGColorSpaceCreateDeviceGray();
  if (!data || !color) { if (color) CGColorSpaceRelease(color); return nil; }
  CGContextRef context=CGBitmapContextCreate(data.mutableBytes,pixels,pixels,8,pixels,color,kCGImageAlphaNone);
  CGColorSpaceRelease(color);
  if (!context) return nil;
  CGContextSetGrayFillColor(context,0,1); CGContextFillRect(context,CGRectMake(0,0,pixels,pixels));
  CGContextSetBlendMode(context,kCGBlendModeNormal);
  CGContextSetShouldAntialias(context,antialias); CGContextSetAllowsAntialiasing(context,antialias);
  CGContextScaleCTM(context,pixels==32 ? 1 : 8,pixels==32 ? 1 : 8);
  bool valid=fillPolys(context,polys,onePath); CGContextRelease(context);
  if (!valid) return nil;
  return [data copy];
}
static NSString *encoded(NSData *data) { return [data base64EncodedStringWithOptions:0]; }
static NSString *binaryBitset(NSData *data) {
  const std::uint8_t *pixels=(const std::uint8_t *)data.bytes;
  NSMutableString *hex=[NSMutableString stringWithCapacity:(data.length+7)/4];
  for (size_t offset=0;offset<data.length;offset+=8) {
    std::uint8_t bits=0;
    for (size_t bit=0;bit<8 && offset+bit<data.length;++bit) {
      std::uint8_t sample=pixels[offset+bit];
      if (sample!=0 && sample!=255) return nil;
      if (sample==255) bits|=std::uint8_t(1u<<bit);
    }
    [hex appendFormat:@"%02x",bits];
  }
  return hex;
}
static NSData *adapter(const std::vector<Poly>& polys,
    const UserRaycastMenuSVGGeometry::Matrix& output={1,0,0,1,0,0},bool oneOperand=false) {
  namespace Draw=UserRaycastMenuSVGDraw;
  UserRaycastMenuSVGWalk::Budget budget;
  Draw::Owned<CGImageRef> image(Draw::copyStrokeCoverage(output,budget,[&](auto add) {
    Draw::Owned<CGMutablePathRef> joined(oneOperand ? CGPathCreateMutable() : nullptr);
    if (oneOperand && !joined.value) return false;
    for (const auto& p:polys) {
      Draw::Owned<CGMutablePathRef> path(pathFor(p));
      if (!path.value) return false;
      if (oneOperand) CGPathAddPath(joined.value,nullptr,path.value);
      else if (!add(path.value)) return false;
    }
    return !oneOperand || add(joined.value);
  }));
  if (!image.value || CGImageGetWidth(image.value)!=32 || CGImageGetHeight(image.value)!=32
    || CGImageGetBytesPerRow(image.value)!=32 || CGImageGetBitsPerPixel(image.value)!=8
    || CGImageGetAlphaInfo(image.value)!=kCGImageAlphaNone) return nil;
  Draw::Owned<CFDataRef> bytes(CGDataProviderCopyData(CGImageGetDataProvider(image.value)));
  if (!bytes.value || CFDataGetLength(bytes.value)!=1024) return nil;
  return [NSData dataWithBytes:CFDataGetBytePtr(bytes.value) length:1024];
}
static NSDictionary *observe(const Case& item) {
  NSData *plain=render(item.operands,32,true,false);
  NSData *plainReference=render(item.reference,32,true,true);
  NSData *binary=render(item.operands,256,false,false);
  NSData *reference=render(item.reference,256,false,true);
  NSData *actual=adapter(item.operands);
  auto local=item.operands;
  // Exact dyadic inverse: scale, flip and translation still produce the
  // same approved device-space shapes, rather than adding another corpus.
  for (auto& polygon:local) for (auto& point:polygon) point={(point[0]-1)/2,(31-point[1])/2};
  NSData *mapped=adapter(local,{2,0,0,-2,1,31});
  if (!actual) return @{ @"name":[NSString stringWithUTF8String:item.name],@"error":@"native coverage helper unavailable" };
  if (!mapped) return @{ @"name":[NSString stringWithUTF8String:item.name],@"error":@"mapped native coverage helper unavailable" };
  if (!plain || !plainReference || !binary || !reference) return @{ @"name":[NSString stringWithUTF8String:item.name],@"error":@"bitmap context allocation" };
  NSString *sourceBits=binaryBitset(binary),*referenceBits=binaryBitset(reference);
  if (!sourceBits || !referenceBits) return @{ @"name":[NSString stringWithUTF8String:item.name],@"error":@"high-resolution mask is not binary" };
  NSMutableData *reduced=[NSMutableData dataWithLength:32*32];
  if (!reduced) return @{ @"name":[NSString stringWithUTF8String:item.name],@"error":@"reduction allocation" };
  const std::uint8_t *source=(const std::uint8_t *)binary.bytes; std::uint8_t *target=(std::uint8_t *)reduced.mutableBytes;
  for (size_t y=0;y<32;++y) for (size_t x=0;x<32;++x) {
    unsigned sum=0;
    for (size_t dy=0;dy<8;++dy) for (size_t dx=0;dx<8;++dx) sum+=source[(y*8+dy)*256+x*8+dx];
    target[y*32+x]=std::uint8_t((sum+32)/64);
  }
  NSMutableDictionary *row=[@{@"name":[NSString stringWithUTF8String:item.name],@"plainAA":encoded(plain),@"referenceAA":encoded(plainReference),@"binaryBits":sourceBits,@"referenceBits":referenceBits,@"reduced":encoded(reduced),@"adapter":encoded(actual),@"mappedAdapter":encoded(mapped)} mutableCopy];
  if (std::strcmp(item.name,"opposite orientation triangles are filled separately")==0) {
    NSData *together=adapter(item.operands,{1,0,0,1,0,0},true);
    if (!together) return @{ @"name":[NSString stringWithUTF8String:item.name],@"error":@"composite operand unavailable" };
    row[@"compositeCancellation"]=encoded(together);
  }
  return row;
}
int main(int argc,char **argv) {
  if (argc!=2 || std::strcmp(argv[1],"--fixed-coverage-characterization")!=0) return 64;
  @autoreleasepool {
    NSArray *boundaries=coverageBoundaries();
    for (const auto& item:cases) @autoreleasepool {
      NSMutableDictionary *row=[observe(item) mutableCopy];
      if (&item==&cases.front()) row[@"boundaries"]=boundaries;
      NSData *json=[NSJSONSerialization dataWithJSONObject:row options:0 error:nil];
      if (!json) return 65;
      std::cout.write((const char *)json.bytes,json.length); std::cout << '\n';
    }
  }
  return 0;
}`

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
type NativeRow = Readonly<{ name: string; plainAA: string; referenceAA: string; binaryBits: string; referenceBits: string; reduced: string; adapter: string; mappedAdapter: string; compositeCancellation?: string; boundaries?: Parameters<typeof assertCoverageBoundaryRows>[0]; error?: string }>
const assertCoverageBoundaryRows = (rows: Array<{
  name: string; image: boolean; callbackCalls: number; addCalls: number; acceptedAdds: number;
  addResults: boolean[]; rawElements: number; commands: number; layers: number; pixels: number;
  snapshotOK: boolean; allBlack: boolean; width: number; height: number; rowBytes: number; byteCount: number
}>): void => {
  assert.equal(rows.length, 19)
  const byName = new Map(rows.map(row => [row.name, row]))
  const get = (name: string) => { const row = byName.get(name); assert.ok(row, name); return row }
  const exact = get('command-exact')
  assert.equal(exact.rawElements, 10); assert.equal(exact.image, true); assert.equal(exact.commands, 32768)
  assert.deepEqual(exact.addResults, [true, true]); assert.equal(exact.acceptedAdds, 2); assert.equal(exact.callbackCalls, 1)
  assert.equal(exact.snapshotOK, true); assert.equal(exact.allBlack, false)
  const short = get('command-one-short')
  assert.equal(short.image, false); assert.equal(short.commands, 32764); assert.equal(short.callbackCalls, 1)
  assert.deepEqual(short.addResults, [true, false]); assert.ok(short.commands <= 32768)
  for (const [name, expectedLayers, expectedCallbacks] of [
    ['layers-exact', 128, 1], ['layers-one-short', 128, 0], ['layers-exhausted', 128, 0],
  ] as const) {
    const row = get(name); assert.equal(row.layers, expectedLayers); assert.equal(row.callbackCalls, expectedCallbacks)
    assert.equal(row.image, name === 'layers-exact'); assert.ok(row.layers <= 128); assert.ok(row.pixels <= 1024 * 1024)
  }
  for (const [name, expectedCallbacks, success] of [
    ['pixels-exact', 1, true], ['pixels-one-short', 0, false], ['pixels-exhausted', 0, false],
  ] as const) {
    const row = get(name); assert.equal(row.image, success); assert.equal(row.callbackCalls, expectedCallbacks)
    assert.ok(row.pixels <= 1024 * 1024); if (success) assert.equal(row.pixels, 1024 * 1024)
  }
  const empty = get('empty-black-image')
  assert.equal(empty.image, true); assert.equal(empty.callbackCalls, 1); assert.equal(empty.addCalls, 0)
  assert.equal(empty.snapshotOK, true); assert.equal(empty.allBlack, true)
  assert.deepEqual([empty.width, empty.height, empty.rowBytes, empty.byteCount], [32, 32, 32, 1024])
  for (const name of ['callback-false', 'valid-then-false', 'null-ignored', 'valid-then-null-ignored', 'callback-throws']) {
    const row = get(name); assert.equal(row.image, false, name)
  }
  assert.deepEqual([get('callback-false').callbackCalls, get('callback-false').addCalls], [1, 0])
  assert.deepEqual([get('valid-then-false').callbackCalls, get('valid-then-false').addCalls,
    get('valid-then-false').acceptedAdds, get('valid-then-false').addResults], [1, 1, 1, [true]])
  assert.deepEqual([get('null-ignored').callbackCalls, get('null-ignored').addCalls,
    get('null-ignored').acceptedAdds, get('null-ignored').addResults], [1, 1, 0, [false]])
  assert.deepEqual([get('valid-then-null-ignored').callbackCalls, get('valid-then-null-ignored').addCalls,
    get('valid-then-null-ignored').acceptedAdds, get('valid-then-null-ignored').addResults], [1, 2, 1, [true, false]])
  assert.deepEqual([get('callback-throws').callbackCalls, get('callback-throws').addCalls], [1, 0])
  for (const name of ['matrix-nan', 'matrix-infinity', 'scaled-matrix-out-of-range', 'matrix-coefficient-out-of-range']) {
    const row = get(name); assert.equal(row.image, false, name); assert.equal(row.callbackCalls, 0, name)
    assert.deepEqual([row.commands, row.layers, row.pixels], [0, 0, 1024], name)
  }
  const translated = get('mapped-translation-out-of-range')
  assert.equal(translated.image, false); assert.equal(translated.callbackCalls, 1)
  assert.deepEqual(translated.addResults, [false]); assert.ok(translated.commands <= 32768)
  for (const row of rows) {
    assert.ok(row.commands <= 32768, row.name); assert.ok(row.layers <= 128, row.name)
    assert.ok(row.pixels <= 1024 * 1024, row.name)
  }
}

const mode = process.env.TOCKTEAM_RAYCAST_FIXED_NATIVE_COVERAGE_MODE

async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Fixed SVG coverage fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached fixture child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Fixed SVG coverage fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('opt-in fixed first-party CoreGraphics fill coverage characterization', {
  skip: process.platform !== 'darwin' || (mode !== 'compile' && mode !== 'run'),
  timeout: 120_000,
}, async t => {
  let root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-coverage-'))
  let identity: ReturnType<typeof lstatSync> | undefined
  const compilerPids: number[] = [], readerPids: number[] = []
  const ownedChildren: ChildProcess[] = []
  let workFailed = false
  try {
    identity = lstatSync(root)
    renameSync(root, `${root}.noindex`); root += '.noindex'
    chmodSync(root, 0o700)
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'coverage.mm'), binary = join(root, 'coverage')
    const environment = { PATH: '/usr/bin:/bin:/usr/sbin:/sbin', ...(process.env.HOME ? { HOME: process.env.HOME } : {}), TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules }
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, '-I' + fileURLToPath(new URL('../src/', import.meta.url)), '-framework', 'Foundation', '-framework', 'CoreGraphics', '-framework', 'AppKit', '-framework', 'CoreText', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: environment,
    })
    ownedChildren.push(compiler)
    const built = await runOwned(compiler, '', 60_000, 2 * 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation/CoreGraphics universal compiler failed: ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const binaryBytes = readFileSync(binary)
    assert.equal(binaryBytes.readUInt32BE(0), 0xcafebabe)
    assert.equal(binaryBytes.readUInt32BE(4), 2)
    assert.deepEqual([binaryBytes.readUInt32BE(8), binaryBytes.readUInt32BE(28)].sort(), [0x01000007, 0x0100000c])
    t.diagnostic('universal coverage fixture: ' + JSON.stringify({ bytes: binaryBytes.length, sha256: createHash('sha256').update(binaryBytes).digest('hex'), architectures: ['arm64', 'x86_64'], mode }))
    if (mode === 'compile') {
      t.diagnostic('coverage characterization compile-only result: ' + JSON.stringify({ executed: false }))
      return
    }
    const reader = spawn(binary, ['--fixed-coverage-characterization'], { shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: environment })
    ownedChildren.push(reader)
    const result = await runOwned(reader, '', 20_000, 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Fixed coverage reader failed: ${result.stderr}`); assert.equal(result.stderr, '')
    const rows = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as NativeRow)
    assert.equal(rows.length, 9)
    t.diagnostic('captured fixed mask coverage JSON: ' + JSON.stringify(rows))
    assert.ok(rows[0]?.boundaries, 'fixed helper boundary rows captured')
    assertCoverageBoundaryRows(rows[0].boundaries)
    const summaries: unknown[] = []
    for (const row of rows) {
      assert.equal(row.error, undefined, `${row.name}: bitmap contexts allocated`)
      const plain = Buffer.from(row.plainAA, 'base64'), referenceAA = Buffer.from(row.referenceAA, 'base64'), reduced = Buffer.from(row.reduced, 'base64')
      assert.deepEqual(Buffer.from(row.adapter, 'base64'), reduced, `${row.name}: native helper preserves the independent binary union reduction`)
      assert.deepEqual(Buffer.from(row.mappedAdapter, 'base64'), reduced, `${row.name}: native helper composes scale, translation and reflection in device space`)
      if (row.compositeCancellation !== undefined) assert.deepEqual(Buffer.from(row.compositeCancellation, 'base64'), Buffer.alloc(1024), 'opposite contours inside one operand retain nonzero-fill cancellation')
      assert.equal(plain.length, 32 * 32); assert.equal(referenceAA.length, 32 * 32); assert.equal(reduced.length, 32 * 32)
      const decodeBitset = (hex: string): Buffer => {
        assert.match(hex, /^[0-9a-f]{16384}$/, `${row.name}: bitset has the fixed 256x256 size`)
        const packed = Buffer.from(hex, 'hex'), samples = Buffer.alloc(256 * 256)
        assert.equal(packed.length, 8192)
        for (let pixel = 0; pixel < samples.length; pixel++) samples[pixel] = (packed[pixel >> 3]! & (1 << (pixel & 7))) ? 255 : 0
        return samples
      }
      const binaryMask = decodeBitset(row.binaryBits), reference = decodeBitset(row.referenceBits)
      assert.deepEqual(binaryMask, reference, `${row.name}: separate fills equal the independent union reference`)
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        let sum = 0
        for (let dy = 0; dy < 8; dy++) for (let dx = 0; dx < 8; dx++) sum += binaryMask[(y * 8 + dy) * 256 + x * 8 + dx]!
        assert.equal(reduced[y * 32 + x], Math.round(sum / 64), `${row.name}: exact 8x8 box reduction at ${x},${y}`)
      }
      let aaDifferenceBytes = 0, plainUnionDifferenceBytes = 0
      for (let i = 0; i < plain.length; i++) {
        if (plain[i] !== reduced[i]) aaDifferenceBytes++
        if (plain[i] !== referenceAA[i]) plainUnionDifferenceBytes++
      }
      if (row.name === 'coincident rectangle repeated three times') assert.deepEqual(binaryMask, reference, 'coincident repeats do not change the high-resolution union')
      if (row.name === 'opposite orientation triangles are filled separately') assert.ok(binaryMask.some(sample => sample === 255), 'separate opposite-winding fills still cover the triangle')
      summaries.push({ name: row.name, aaDifferenceBytes, plainUnionDifferenceBytes, highResolutionPixels: binaryMask.length, reducedPixels: reduced.length })
    }
    t.diagnostic('fixed mask coverage characterization: ' + JSON.stringify(summaries))
  } catch (error) { workFailed = true; throw error } finally {
    const retired = ownedChildren.every(child => hasOwnedChildRetired(child, { group: true }))
    if (!retired) {
      t.diagnostic('retained private root ' + root + ': owned process-group retirement remains unproved')
      if (!workFailed) throw Error('Native fixture retirement remains unproved; private root retained')
    } else {
      // Without an initial identity, keep custody explicit rather than deleting
      // a directory whose ownership could not be established.
      assert.ok(identity, 'Private root identity unavailable; retained at ' + root)
      const after = lstatSync(root)
      assert.equal(after.dev, identity.dev, 'private root device identity unchanged'); assert.equal(after.ino, identity.ino, 'private root inode identity unchanged')
      assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
      assert.equal(after.uid, identity.uid); assert.equal(after.uid, process.getuid?.())
      assert.equal(after.mode, identity.mode); assert.equal(after.mode & 0o777, 0o700)
      assert.equal(realpathSync(root), root)
      rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
      t.diagnostic('private .noindex root identity-checked and removed; compiler [' + compilerPids.join(', ') + '] and reader [' + readerPids.join(', ') + '] positively retired')
    }
  }
})
