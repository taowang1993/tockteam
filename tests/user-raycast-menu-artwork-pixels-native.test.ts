import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import type { ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { crc32, deflateSync } from 'node:zlib'
import { test } from 'node:test'
// @ts-expect-error The existing first-party macOS toolchain resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
import { createUserRaycastMenuArtwork, type UserRaycastMenuArtwork } from '../src/user-raycast-menu-artwork.ts'
import { hasOwnedChildRetired, spawnOwnedChild as spawn, stopOwnedChild } from '../src/user-raycast-process.ts'
import { menuGIF, menuJPEG } from './fixtures/user-raycast-menu-rasters.ts'

const reviewedProgramSHA256 = '9ab2e172177bde70fa65cf74943d78f3e76da380177174ea4d12ceb55065272b'
const mode = process.env.TOCKTEAM_RAYCAST_ARTWORK_PIXELS_MODE
// AppKit draws the logical upper half into the lower-indexed backing rows; the independent control verifies this mapping.
const samplePoints = Object.freeze({
  center: [16, 16], corner: [3, 3], west: [8, 16], east: [23, 16], lower: [16, 24], upper: [16, 8],
  outerCorner: [0, 0], wideCorner: [0, 8], tallCorner: [8, 0],
} as const)
type Pixel = readonly [number, number, number, number]
type Bounds = readonly [number, number, number, number] | null
type Frame = Readonly<{ appearance: string; sha256: string; bounds: Bounds; samples: Record<keyof typeof samplePoints, Pixel>; labelColor: Pixel }>
type Observation = Readonly<{ name: string; usedArtwork: boolean; frames: readonly [Frame, Frame, Frame] }>

const chunk = (kind: string, data: Buffer): Buffer => {
  const value = Buffer.alloc(data.length + 12)
  value.writeUInt32BE(data.length, 0); value.write(kind, 4); data.copy(value, 8)
  value.writeUInt32BE(crc32(value.subarray(4, value.length - 4)), value.length - 4)
  return value
}
function rasterPNG(width: number, height: number, pixel: (x: number, y: number) => Pixel): string {
  const raw = Buffer.alloc(height * (width * 4 + 1))
  for (let y = 0; y < height; y++) {
    const row = y * (width * 4 + 1); raw[row] = 0
    for (let x = 0; x < width; x++) {
      const offset = row + 1 + x * 4, color = pixel(x, y)
      for (let channel = 0; channel < 4; channel++) raw[offset + channel] = color[channel]!
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6
  const bytes = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
  return `data:image/png;base64,${bytes.toString('base64')}`
}
const solid = (red: number, green: number, blue: number, alpha = 255): Pixel => [red, green, blue, alpha]
const redPNG = rasterPNG(4, 4, () => solid(240, 16, 32))
const bluePNG = rasterPNG(4, 4, () => solid(24, 48, 232))
const whitePNG = rasterPNG(4, 4, () => solid(255, 255, 255))
const greenPNG = rasterPNG(4, 4, () => solid(24, 216, 48))
const privateFallbackPNG = rasterPNG(4, 4, () => solid(232, 144, 16))
const orientationPNG = rasterPNG(4, 2, x => x < 2 ? solid(240, 16, 32) : solid(24, 48, 232))
const svgPNG = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4" viewBox="0 0 4 4"><rect width="4" height="4" fill="#18d830"/></svg>').toString('base64')}`

function hostArtwork(props: Record<string, unknown>): UserRaycastMenuArtwork {
  const value = createUserRaycastMenuArtwork()(props)
  assert.ok(value, 'fixture must produce the existing Host artwork descriptor')
  return value
}

function vectors() {
  const orientationOne = hostArtwork({ iconLight: orientationPNG })
  const orientationSix = Object.freeze({ ...orientationOne, orientationLight: 6 })
  const fitted = (iconMask: 'circle' | 'roundedRectangle') => Object.freeze({
    ...hostArtwork({ iconLight: orientationPNG, iconFallbackDark: orientationPNG, iconMask }), fallbackOrientationDark: 6,
  })
  const noSourceWithPolicy = hostArtwork({ iconMask: 'circle', iconTintLight: '#ff0000', iconTintDark: '#0000ff', iconTintAdjustContrast: false })
  const primary = hostArtwork({ iconLight: redPNG, iconDark: bluePNG })
  assert.equal(primary.light, redPNG, 'the Host retains the canonical generated red PNG bytes')
  assert.equal(primary.dark, bluePNG, 'the Host retains the canonical generated blue PNG bytes')
  return [
    { name: 'light-dark-primary', artwork: primary, fallback: privateFallbackPNG },
    { name: 'direct-red-control', artwork: noSourceWithPolicy, fallback: primary.light },
    { name: 'direct-blue-control', artwork: noSourceWithPolicy, fallback: primary.dark },
    { name: 'appkit-coordinate-control', artwork: noSourceWithPolicy, fallback: primary.light, reference: 'upper-red' },
    { name: 'dark-fallback', artwork: hostArtwork({ iconLight: redPNG, iconFallbackDark: greenPNG }), fallback: privateFallbackPNG },
    { name: 'explicit-theme-tints', artwork: hostArtwork({ iconLight: whitePNG, iconDark: whitePNG, iconTintLight: '#ff0000', iconTintDark: '#0000ff', iconTintAdjustContrast: false }), fallback: privateFallbackPNG },
    { name: 'template-dynamic-label-color', artwork: hostArtwork({ iconLight: whitePNG, iconDark: whitePNG, iconRenderingLight: 'template', iconRenderingDark: 'template' }), fallback: privateFallbackPNG },
    { name: 'circle-mask', artwork: hostArtwork({ iconLight: whitePNG, iconMask: 'circle' }), fallback: privateFallbackPNG },
    { name: 'rounded-rectangle-mask', artwork: hostArtwork({ iconLight: whitePNG, iconMask: 'roundedRectangle' }), fallback: privateFallbackPNG },
    { name: 'orientation-one', artwork: orientationOne, fallback: privateFallbackPNG },
    { name: 'orientation-six', artwork: orientationSix, fallback: privateFallbackPNG },
    { name: 'fitted-circle', artwork: fitted('circle'), fallback: privateFallbackPNG },
    { name: 'fitted-rounded', artwork: fitted('roundedRectangle'), fallback: privateFallbackPNG },
    { name: 'host-svg-rasterization', artwork: hostArtwork({ iconLight: svgPNG }), fallback: privateFallbackPNG },
    { name: 'existing-jpeg-decoder', artwork: hostArtwork({ iconLight: menuJPEG }), fallback: privateFallbackPNG },
    { name: 'existing-gif-decoder', artwork: hostArtwork({ iconLight: menuGIF }), fallback: privateFallbackPNG },
    { name: 'fallback-ignores-custom-policy', artwork: noSourceWithPolicy, fallback: privateFallbackPNG },
  ] as const
}

function sourceRange(source: string, begin: string, end: string): string {
  const count = (needle: string): number => source.split(needle).length - 1
  assert.equal(count(begin), 1, `production extraction start must be unique: ${begin}`)
  assert.equal(count(end), 1, `production extraction end must be unique: ${end}`)
  const start = source.indexOf(begin), finish = source.indexOf(end, start + begin.length)
  assert.ok(start >= 0 && finish > start, `production extraction range must be ordered: ${begin}`)
  return source.slice(start, finish)
}

const wrapper = String.raw`
static NSString *digest(const void *bytes, size_t size) {
  unsigned char result[CC_SHA256_DIGEST_LENGTH]; CC_SHA256(bytes, (CC_LONG)size, result);
  NSMutableString *hex = [NSMutableString stringWithCapacity:64];
  for (unsigned char byte : result) [hex appendFormat:@"%02x", byte];
  return hex;
}
static NSDictionary *drawSummary(NSImage *image, NSAppearance *appearance, NSArray *points) {
  NSMutableData *storage = [NSMutableData dataWithLength:32 * 32 * 4];
  CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  if (!space) return @{ @"error": @"sRGB color space unavailable" };
  CGContextRef bitmap = CGBitmapContextCreate(storage.mutableBytes, 32, 32, 8, 32 * 4, space,
    kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big);
  CGColorSpaceRelease(space);
  if (!bitmap) return @{ @"error": @"offscreen bitmap context unavailable" };
  NSGraphicsContext *graphics = [NSGraphicsContext graphicsContextWithCGContext:bitmap flipped:NO];
  if (!graphics) { CGContextRelease(bitmap); return @{ @"error": @"AppKit bitmap context unavailable" }; }
  __block NSArray *labelComponents = nil;
  [appearance performAsCurrentDrawingAppearance:^{
    [NSGraphicsContext saveGraphicsState];
    @try {
      NSGraphicsContext.currentContext = graphics;
      NSColor *label = [NSColor.labelColor colorUsingColorSpace:NSColorSpace.sRGBColorSpace];
      if (label) labelComponents = @[@(lround(label.redComponent * label.alphaComponent * 255)), @(lround(label.greenComponent * label.alphaComponent * 255)), @(lround(label.blueComponent * label.alphaComponent * 255)), @(lround(label.alphaComponent * 255))];
      [NSColor.clearColor setFill]; NSRectFillUsingOperation(NSMakeRect(0, 0, 32, 32), NSCompositingOperationCopy);
      [image drawInRect:NSMakeRect(0, 0, 32, 32) fromRect:NSZeroRect operation:NSCompositingOperationSourceOver fraction:1 respectFlipped:NO hints:nil];
    } @finally { [NSGraphicsContext restoreGraphicsState]; }
  }];
  CGContextFlush(bitmap);
  const unsigned char *pixels = static_cast<const unsigned char *>(storage.bytes);
  NSUInteger minX = 32, minY = 32, maxX = 0, maxY = 0; BOOL any = NO;
  for (NSUInteger y = 0; y < 32; y++) for (NSUInteger x = 0; x < 32; x++) {
    if (pixels[(y * 32 + x) * 4 + 3]) { any = YES; minX = MIN(minX, x); minY = MIN(minY, y); maxX = MAX(maxX, x); maxY = MAX(maxY, y); }
  }
  NSMutableDictionary *samples = [NSMutableDictionary dictionary];
  NSArray *names = @[@"center", @"corner", @"west", @"east", @"lower", @"upper", @"outerCorner", @"wideCorner", @"tallCorner"];
  for (NSUInteger index = 0; index < names.count; index++) {
    NSArray *point = points[index]; NSUInteger x = [point[0] unsignedIntegerValue], y = [point[1] unsignedIntegerValue];
    const unsigned char *pixel = pixels + (y * 32 + x) * 4;
    samples[names[index]] = @[@(pixel[0]), @(pixel[1]), @(pixel[2]), @(pixel[3])];
  }
  if (!labelComponents) { CGContextRelease(bitmap); return @{ @"error": @"appearance label color did not resolve to sRGB" }; }
  NSDictionary *result = @{
    @"appearance": appearance.name,
    @"sha256": digest(storage.bytes, storage.length),
    @"bounds": any ? @[@(minX), @(minY), @(maxX), @(maxY)] : NSNull.null,
    @"samples": samples,
    @"labelColor": labelComponents,
  };
  CGContextRelease(bitmap); return result;
}
static NSDictionary *observe(NSDictionary *input, NSArray *points) {
  NSUInteger bytes = 0, pixels = 0;
  NSDictionary *artwork = input[@"artwork"];
  if (!UserRaycastMenuArtwork::validate(artwork, &bytes, &pixels)) return @{ @"error": @"Host descriptor rejected by production validator" };
  NSString *fallbackWire = input[@"fallback"];
  NSRange comma = [fallbackWire rangeOfString:@"," options:NSBackwardsSearch];
  NSData *fallbackBytes = comma.location == NSNotFound ? nil : [[NSData alloc] initWithBase64EncodedString:[fallbackWire substringFromIndex:comma.location + 1] options:0];
  NSImage *fallback = fallbackBytes ? [[NSImage alloc] initWithData:fallbackBytes] : nil;
  if (!fallback) return @{ @"error": @"private fallback fixture did not decode" };
  if ([input[@"reference"] isEqualToString:@"upper-red"]) {
    fallback = [NSImage imageWithSize:NSMakeSize(32, 32) flipped:NO drawingHandler:^BOOL(NSRect bounds) {
      [[NSColor colorWithSRGBRed:24.0 / 255 green:48.0 / 255 blue:232.0 / 255 alpha:1] setFill]; NSRectFill(bounds);
      [[NSColor colorWithSRGBRed:240.0 / 255 green:16.0 / 255 blue:32.0 / 255 alpha:1] setFill]; NSRectFill(NSMakeRect(0, 16, 32, 16));
      return YES;
    }];
    fallback.cacheMode = NSImageCacheNever;
  }
  NSImage *custom = artworkImage(artwork, fallback), *selected = custom ?: fallback;
  NSMutableArray *frames = [NSMutableArray arrayWithCapacity:3];
  for (NSString *name in @[NSAppearanceNameAqua, NSAppearanceNameDarkAqua, NSAppearanceNameAqua]) {
    NSAppearance *appearance = [NSAppearance appearanceNamed:name];
    if (!appearance) return @{ @"error": @"named appearance unavailable" };
    NSDictionary *frame = drawSummary(selected, appearance, points);
    if (frame[@"error"]) return frame;
    [frames addObject:frame];
  }
  return @{ @"name": input[@"name"], @"usedArtwork": @(custom != nil), @"frames": frames };
}
int main() {
  std::string line; bool failed = false;
  NSArray *points = @[@[@16, @16], @[@3, @3], @[@8, @16], @[@23, @16], @[@16, @24], @[@16, @8], @[@0, @0], @[@0, @8], @[@8, @0]];
  while (std::getline(std::cin, line)) {
    @autoreleasepool {
      id result = nil;
      @try {
        if (line.size() > 512 * 1024) result = @{ @"error": @"native input record exceeds 512 KiB" };
        else {
          NSData *data = [NSData dataWithBytes:line.data() length:line.size()];
          NSDictionary *input = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
          result = [input isKindOfClass:NSDictionary.class] ? observe(input, points) : @{ @"error": @"native input must be an object" };
        }
      } @catch (NSException *exception) {
        result = @{ @"error": exception.reason ?: exception.name ?: @"Objective-C exception" };
      }
      if ([result isKindOfClass:NSDictionary.class] && result[@"error"]) failed = true;
      NSData *encoded = [NSJSONSerialization dataWithJSONObject:result options:0 error:nil];
      if (!encoded || encoded.length > 32 * 1024) { std::cerr << "bounded native summary serialization failed\n"; return 2; }
      std::cout.write(static_cast<const char *>(encoded.bytes), encoded.length); std::cout << '\n';
    }
  }
  return failed ? 1 : 0;
}
`

function nativeProgram(source: string): string {
  const textBody = sourceRange(source, 'static BOOL text(id value, NSUInteger limit, NSUInteger *total)', 'static BOOL match(NSString *value, NSString *pattern)')
  const rasterBody = sourceRange(source, 'static uint32_t word(const unsigned char *p)', 'static BOOL rows(')
  const drawingBody = sourceRange(source, 'static NSColor *artworkColor(NSString *value)', 'struct Click {')
  return [
    '#import <Foundation/Foundation.h>', '#import <AppKit/AppKit.h>', '#import <CoreGraphics/CoreGraphics.h>', '#import <CoreText/CoreText.h>',
    '#import <CommonCrypto/CommonDigest.h>', '#include <cmath>', '#include <cstring>', '#include <iostream>', '#include <string>',
    '#include "user-raycast-menu-raster.h"', '#include "user-raycast-menu-artwork.h"', '#include "user-raycast-menu-svg-draw.h"',
    '// Exact production source ranges: text, bounded raster readers, artwork color/orientation/drawing.',
    textBody, rasterBody, drawingBody, wrapper,
  ].join('\n')
}

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, children: ChildProcess[]): Promise<Completed> {
  children.push(child)
  let timer: NodeJS.Timeout | undefined, total = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (target: Buffer[]) => (value: Buffer): void => {
      total += value.byteLength
      if (total > outputLimit) { reject(Error(`native pixel fixture exceeded its ${outputLimit}-byte output limit`)); return }
      target.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'owned native tool must start with a process receipt')
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error(`native pixel process timed out after ${timeoutMs}ms`)), timeoutMs) })
    return await Promise.race([completed, timeout])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

function assertColor(actual: Pixel, expected: readonly number[], label: string): void {
  assert.equal(actual.length, 4, `${label} RGBA sample`)
  for (let index = 0; index < expected.length; index++) assert.ok(Math.abs(actual[index]! - expected[index]!) <= 2, `${label} channel ${index}: expected ${expected[index]}, got ${actual[index]}`)
}

test('native menu artwork decodes and paints bounded pixels by appearance', { skip: mode === undefined || process.platform !== 'darwin', timeout: 180_000 }, async t => {
  assert.ok(mode === 'compile' || mode === 'run', 'TOCKTEAM_RAYCAST_ARTWORK_PIXELS_MODE must be compile or run when opted in')
  const sourcePath = fileURLToPath(new URL('../src/user-raycast-menu-native.mm', import.meta.url))
  const source = readFileSync(sourcePath, 'utf8'), actualSourceSHA = createHash('sha256').update(source).digest('hex')
  const program = nativeProgram(source)
  const programSHA256 = createHash('sha256').update(program).digest('hex')
  assert.equal(programSHA256, reviewedProgramSHA256, 'the extracted artwork code and pixel fixture must match the reviewed program')
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-menu-artwork-pixels-')), root = `${temporary}.noindex`
  const children: ChildProcess[] = []
  let identity: { dev: bigint; ino: bigint; uid: bigint; mode: bigint; isDirectory: () => boolean; isSymbolicLink: () => boolean } | undefined
  try {
    assert.equal(existsSync(root), false, 'the private .noindex destination must not already exist')
    renameSync(temporary, root); chmodSync(root, 0o700)
    identity = lstatSync(root, { bigint: true })
    assert.equal(identity.uid, BigInt(process.getuid!()), 'the private root is owned by this test account')
    const assertRoot = (): void => {
      const current = lstatSync(root, { bigint: true })
      assert.equal(current.dev, identity!.dev); assert.equal(current.ino, identity!.ino); assert.equal(current.uid, identity!.uid)
      assert.ok(current.isDirectory() && !current.isSymbolicLink()); assert.equal(current.mode & 0o777n, 0o700n)
    }
    assertRoot()
    const modules = join(root, 'modules'), nativeFile = join(root, 'artwork-pixels.mm'), binary = join(root, 'artwork-pixels')
    mkdirSync(modules, { mode: 0o700 }); assertRoot()
    writeFileSync(nativeFile, program, { mode: 0o600, flag: 'wx' }); assertRoot()
    const [clang, sdk] = userRaycastMacToolchain(), clangxx = join(dirname(clang), 'clang++')
    const compiler = spawn(clangxx, [
      '-arch', 'arm64', '-arch', 'x86_64', '-mmacosx-version-min=12.0', '-std=c++17', '-fobjc-arc', '-Wall', '-Wextra', '-Werror',
      '-isysroot', sdk, '-I', fileURLToPath(new URL('../src/', import.meta.url)),
      '-framework', 'AppKit', '-framework', 'Foundation', '-framework', 'CoreGraphics', '-framework', 'CoreText', nativeFile, '-o', binary,
    ], { shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules } })
    const built = await runOwned(compiler, '', 120_000, 1024 * 1024, children)
    assert.equal(built.code, 0, `native artwork compile failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '', `native artwork compile emitted diagnostics: ${built.stderr}`)
    assertRoot()
    const binaryStat = lstatSync(binary)
    assert.ok(binaryStat.isFile() && !binaryStat.isSymbolicLink() && binaryStat.size > 0 && binaryStat.size <= 16 * 1024 * 1024, 'private compiler output stays within its 16 MiB bound')
    const binaryBytes = readFileSync(binary)
    assert.equal(binaryBytes.readUInt32BE(0), 0xcafebabe, 'compiler output is a universal Mach-O binary')
    assert.equal(binaryBytes.readUInt32BE(4), 2, 'exactly two architecture slices are present')
    assert.deepEqual([binaryBytes.readUInt32BE(8), binaryBytes.readUInt32BE(28)].sort(), [0x01000007, 0x0100000c])
    t.diagnostic('private native binary: ' + JSON.stringify({ bytes: binaryBytes.length, sha256: createHash('sha256').update(binaryBytes).digest('hex'), architectures: ['arm64', 'x86_64'], mode }))
    t.diagnostic(`production source sha256=${actualSourceSHA}; generated program sha256=${programSHA256}; exact extraction ranges text/raster/artworkImage; compiler process group retired`)
    if (mode === 'compile') return

    const fixtureVectors = vectors()
    const records = fixtureVectors.map(value => JSON.stringify({ name: value.name, artwork: value.artwork, fallback: value.fallback, reference: 'reference' in value ? value.reference : undefined }))
    assert.ok(records.every(value => Buffer.byteLength(value) <= 512 * 1024), 'each native JSON input record stays within 512 KiB')
    assert.ok(records.reduce((sum, value) => sum + Buffer.byteLength(value) + 1, 0) <= 512 * 1024, 'the complete native JSON stream stays within 512 KiB')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const completed = await runOwned(reader, records.join('\n') + '\n', 30_000, 32 * 1024, children)
    t.diagnostic('native artwork pixel observations: ' + completed.stdout.trimEnd())
    assert.equal(completed.code, 0, `native artwork reader failed (${completed.signal ?? completed.code}): ${completed.stdout}${completed.stderr}`)
    assert.equal(completed.stderr, '')
    const rows = completed.stdout.trimEnd().split('\n').map(value => JSON.parse(value) as Observation | { error: string })
    assert.equal(rows.length, fixtureVectors.length)
    for (const row of rows) assert.ok(!('error' in row), 'native reader must surface no Objective-C or pixel observation errors')
    const observed = new Map((rows as Observation[]).map(value => [value.name, value] as const))
    const frame = (name: string, index: 0 | 1 | 2): Frame => {
      const value = observed.get(name); assert.ok(value, `missing native pixel result ${name}`)
      assert.equal(value.frames.length, 3, `${name} must be drawn Light → Dark → Light`)
      assert.ok(value.frames.every(item => /^[a-f0-9]{64}$/u.test(item.sha256)), `${name} reports bounded full-frame hashes`)
      assert.equal(value.frames[0].sha256, value.frames[2].sha256, `${name} must redraw identically after appearance switches`)
      return value.frames[index]
    }
    const red = [240, 16, 32, 255], blue = [24, 48, 232, 255], green = [24, 216, 48, 255]
    assertColor(frame('direct-red-control', 0).samples.center, red, 'direct AppKit red control')
    assertColor(frame('direct-blue-control', 0).samples.center, blue, 'direct AppKit blue control')
    for (const index of [0, 1, 2] as const) {
      assertColor(frame('appkit-coordinate-control', index).samples.upper, red, 'independent AppKit logical upper half')
      assertColor(frame('appkit-coordinate-control', index).samples.lower, blue, 'independent AppKit logical lower half')
    }
    const primary = observed.get('light-dark-primary')!; assert.equal(primary.usedArtwork, true)
    assertColor(frame('light-dark-primary', 0).samples.center, red, 'light primary')
    assertColor(frame('light-dark-primary', 1).samples.center, blue, 'dark primary')
    assertColor(frame('dark-fallback', 0).samples.center, red, 'light primary before fallback')
    assertColor(frame('dark-fallback', 1).samples.center, green, 'dark fallback')
    assert.equal(observed.get('dark-fallback')!.usedArtwork, true)
    assertColor(frame('explicit-theme-tints', 0).samples.center, [255, 0, 0, 255], 'explicit light tint')
    assertColor(frame('explicit-theme-tints', 1).samples.center, [0, 0, 255, 255], 'explicit dark tint')
    for (const index of [0, 1] as const) {
      const rendered = frame('template-dynamic-label-color', index)
      assertColor(rendered.samples.center, rendered.labelColor, `dynamic label color appearance ${index}`)
    }
    assertColor(frame('circle-mask', 0).samples.center, [255, 255, 255, 255], 'circle center')
    assert.equal(frame('circle-mask', 0).samples.corner[3], 0, 'circle mask clears the off-center corner')
    assert.deepEqual(frame('circle-mask', 0).samples.outerCorner, [0, 0, 0, 0], 'circle exterior is fully clear premultiplied RGBA')
    assertColor(frame('rounded-rectangle-mask', 0).samples.center, [255, 255, 255, 255], 'rounded rectangle center')
    assert.equal(frame('rounded-rectangle-mask', 0).samples.corner[3], 255, 'rounded rectangle preserves the interior corner sample')
    assert.deepEqual(frame('rounded-rectangle-mask', 0).samples.outerCorner, [0, 0, 0, 0], 'rounded rectangle exterior is fully clear premultiplied RGBA')
    assert.deepEqual(frame('orientation-one', 0).bounds, [0, 8, 31, 23], 'orientation 1 retains the 4×2 letterbox bounds')
    assertColor(frame('orientation-one', 0).samples.west, red, 'orientation 1 west')
    assertColor(frame('orientation-one', 0).samples.east, blue, 'orientation 1 east')
    assert.deepEqual(frame('orientation-six', 0).bounds, [8, 0, 23, 31], 'orientation 6 rotates to 2×4 bounds')
    assertColor(frame('orientation-six', 0).samples.upper, red, 'orientation 6 upper color')
    assertColor(frame('orientation-six', 0).samples.lower, blue, 'orientation 6 lower color')
    for (const index of [0, 1] as const) {
      const original = frame(index === 0 ? 'orientation-one' : 'orientation-six', 0)
      const circle = frame('fitted-circle', index), rounded = frame('fitted-rounded', index)
      assert.deepEqual(circle.bounds, [8, 8, 23, 23], 'a circle stays centered on the shorter side of the fitted artwork')
      assert.deepEqual(rounded.bounds, original.bounds, 'rounded corners retain the fitted width and height')
      const corner = index === 0 ? 'wideCorner' : 'tallCorner'
      assert.equal(original.samples[corner][3], 255, 'the unmasked picture fills this corner')
      assert.ok(rounded.samples[corner][3] < 128, 'the mask must reach the visible corners of the image')
      assert.deepEqual(rounded.samples.center, original.samples.center)
    }
    assert.equal(observed.get('host-svg-rasterization')!.usedArtwork, true)
    assertColor(frame('host-svg-rasterization', 0).samples.center, green, 'Host SVG center')
    for (const name of ['existing-jpeg-decoder', 'existing-gif-decoder']) {
      assert.equal(observed.get(name)!.usedArtwork, true, `${name} must pass the real native decoder, not select fallback`)
      assert.notEqual(frame(name, 0).sha256, frame('fallback-ignores-custom-policy', 0).sha256, `${name} pixels must differ from the private fallback`)
    }
    const plain = frame('fallback-ignores-custom-policy', 0)
    assert.equal(observed.get('fallback-ignores-custom-policy')!.usedArtwork, false)
    assertColor(plain.samples.center, [232, 144, 16, 255], 'private fallback remains untinted')
    assertColor(plain.samples.corner, [232, 144, 16, 255], 'private fallback remains unmasked')
    assert.deepEqual(plain.bounds, [0, 0, 31, 31])
    assertRoot()
    t.diagnostic(`compared ${fixtureVectors.length} bounded pixel vectors from production artwork code; AppKit only, offscreen, no NSApplication/window/menu`)
  } finally {
    const cleanupErrors: unknown[] = []
    for (const child of children) {
      try {
        if (!hasOwnedChildRetired(child, { group: true })) await stopOwnedChild(child, 250, true)
        assert.equal(hasOwnedChildRetired(child, { group: true }), true, 'owned compiler/reader process group must retire')
      } catch (error) { cleanupErrors.push(error) }
    }
    let removed = false
    if (root && identity && cleanupErrors.length === 0) {
      try {
        const current = lstatSync(root, { bigint: true })
        assert.equal(current.dev, identity.dev); assert.equal(current.ino, identity.ino); assert.equal(current.uid, identity.uid)
        assert.ok(current.isDirectory() && !current.isSymbolicLink()); assert.equal(current.mode & 0o777n, 0o700n)
        rmSync(root, { recursive: true }); assert.equal(existsSync(root), false); removed = true
      } catch (error) { cleanupErrors.push(error) }
    }
    t.diagnostic(`private .noindex root ${root} ${removed ? 'removed after identity and child-retirement checks' : 'preserved because safe cleanup was not established'}; owned groups ${children.map(child => child.pid ?? 'unstarted').join(',')}`)
    if (cleanupErrors.length) throw new AggregateError(cleanupErrors, 'native artwork fixture cleanup failed; its private root was preserved')
  }
})
