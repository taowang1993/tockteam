// Opt-in characterization of fixed CoreGraphics fill coverage. The fixture
// rasterizes only hard-coded analytic shapes into private in-memory gray masks.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
// @ts-expect-error First-party macOS compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error First-party cleanup owns the exact detached child and its process group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const nativeSource = String.raw`#import <Foundation/Foundation.h>
#include <CoreGraphics/CoreGraphics.h>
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
static NSDictionary *observe(const Case& item) {
  NSData *plain=render(item.operands,32,true,false);
  NSData *plainReference=render(item.reference,32,true,true);
  NSData *binary=render(item.operands,256,false,false);
  NSData *reference=render(item.reference,256,false,true);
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
  return @{@"name":[NSString stringWithUTF8String:item.name],@"plainAA":encoded(plain),@"referenceAA":encoded(plainReference),@"binaryBits":sourceBits,@"referenceBits":referenceBits,@"reduced":encoded(reduced)};
}
int main(int argc,char **argv) {
  if (argc!=2 || std::strcmp(argv[1],"--fixed-coverage-characterization")!=0) return 64;
  for (const auto& item:cases) @autoreleasepool {
    NSDictionary *row=observe(item); NSData *json=[NSJSONSerialization dataWithJSONObject:row options:0 error:nil];
    if (!json) return 65;
    std::cout.write((const char *)json.bytes,json.length); std::cout << '\n';
  }
  return 0;
}`

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
type NativeRow = Readonly<{ name: string; plainAA: string; referenceAA: string; binaryBits: string; referenceBits: string; reduced: string; error?: string }>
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
  try {
    identity = lstatSync(root)
    renameSync(root, `${root}.noindex`); root += '.noindex'
    chmodSync(root, 0o700)
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'coverage.mm'), binary = join(root, 'coverage')
    const environment = { PATH: '/usr/bin:/bin:/usr/sbin:/sbin', ...(process.env.HOME ? { HOME: process.env.HOME } : {}), TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules }
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, '-framework', 'Foundation', '-framework', 'CoreGraphics', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: environment,
    })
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
    const result = await runOwned(reader, '', 20_000, 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Fixed coverage reader failed: ${result.stderr}`); assert.equal(result.stderr, '')
    const rows = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as NativeRow)
    assert.equal(rows.length, 9)
    t.diagnostic('captured fixed mask coverage JSON: ' + JSON.stringify(rows))
    const summaries: unknown[] = []
    for (const row of rows) {
      assert.equal(row.error, undefined, `${row.name}: bitmap contexts allocated`)
      const plain = Buffer.from(row.plainAA, 'base64'), referenceAA = Buffer.from(row.referenceAA, 'base64'), reduced = Buffer.from(row.reduced, 'base64')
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
  } finally {
    // Without an initial identity, keep custody explicit rather than deleting
    // a directory whose ownership could not be established.
    assert.ok(identity, `Private root identity unavailable; retained at ${root}`)
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity unchanged'); assert.equal(after.ino, identity.ino, 'private root inode identity unchanged')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root identity-checked and removed; compiler [${compilerPids.join(', ')}] and reader [${readerPids.join(', ')}] retired by runOwned`)
  }
})
