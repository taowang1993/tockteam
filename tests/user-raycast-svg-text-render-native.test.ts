// Opt-in first-party macOS SVG text rendering through the native Host path.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import type { ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { userRaycastSVGModel } from '../src/user-raycast-svg-model.ts'
// @ts-expect-error First-party macOS compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
import { spawnOwnedChild as spawn, stopOwnedChild, hasOwnedChildRetired } from '../src/user-raycast-process.ts'

const nativeSource = String.raw`#import <Foundation/Foundation.h>
#import <AppKit/AppKit.h>
#import <CoreGraphics/CoreGraphics.h>
#import <CoreText/CoreText.h>
#include "user-raycast-menu-svg-geometry.h"
static bool glyphArgumentsBounded=true;
static size_t nativeGlyphDraws=0;
static void checkedGlyphDraw(CTFontRef font,const CGGlyph *glyphs,const CGPoint *positions,size_t count,CGContextRef context) {
  for (size_t i=0;i<count;++i) if (!UserRaycastMenuSVGGeometry::bounded(positions[i].x) || !UserRaycastMenuSVGGeometry::bounded(positions[i].y)) {
    glyphArgumentsBounded=false; return;
  }
  ++nativeGlyphDraws;
  CTFontDrawGlyphs(font,glyphs,positions,count,context);
}
// Inject a COLRv1 metadata override at the public font-table seam. The
// native font remains the first-party v0 fixture: this checks refusal before
// drawing, independent of whether this macOS version can render COLRv1.
static bool useV1Override=false;
static size_t colorTableOverrides=0;
static CFDataRef checkedCopyTable(CTFontRef font,CTFontTableTag tag,CTFontTableOptions options) {
  CFDataRef original=CTFontCopyTable(font,tag,options);
  if (!original || tag!=CTFontTableTag(0x434f4c52) || !useV1Override) return original;
  CFRelease(original); ++colorTableOverrides;
  // Legacy base 1 uses layers 2+3. Its v1 BaseGlyphList instead selects a
  // PaintGlyph(3) followed by PaintSolid(foreground), so their bounds differ.
  const UInt8 bytes[]={
    0x00,0x01,0x00,0x01,0x00,0x00,0x00,0x22,0x00,0x00,0x00,0x28,0x00,0x02,0x00,0x00,
    0x00,0x30,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,
    0x00,0x00,0x00,0x01,0x00,0x00,0x00,0x02,0x00,0x02,0x00,0x00,0x00,0x03,0xff,0xff,
    0x00,0x00,0x00,0x01,0x00,0x01,0x00,0x00,0x00,0x0a,0x0a,0x00,0x00,0x06,0x00,0x03,
    0x02,0xff,0xff,0x40,0x00
  };
  return CFDataCreate(nullptr,bytes,sizeof(bytes));
}
#define CTFontCopyTable checkedCopyTable
#define CTFontDrawGlyphs checkedGlyphDraw
#include "user-raycast-menu-svg-draw.h"
#undef CTFontDrawGlyphs
#undef CTFontCopyTable
#include <cmath>
#include <cstdint>
#include <cstring>
#include <iostream>
#include <string>
#include <vector>
using namespace UserRaycastMenuSVGDraw;
static bool drawBaselineReference(NSString *mode, double size, CGContextRef context) {
  if (!mode || !context || (size!=12 && size!=18)) return false;
  Owned<CTFontRef> font(CTFontCreateWithName(CFSTR("Helvetica"),size,nullptr));
  if (!font.value) return false;
  CFStringRef baselineClass=nullptr;
  if ([mode isEqual:@"ideographic-centered"]) baselineClass=kCTBaselineClassIdeographicCentered;
  else if ([mode isEqual:@"ideographic-low"]) baselineClass=kCTBaselineClassIdeographicLow;
  else if ([mode isEqual:@"hanging"]) baselineClass=kCTBaselineClassHanging;
  else if ([mode isEqual:@"math"]) baselineClass=kCTBaselineClassMath;
  else if (![mode isEqual:@"roman"] && ![mode isEqual:@"x-height-half"]
    && ![mode isEqual:@"ascent"] && ![mode isEqual:@"negative-descent"]) return false;
  NSMutableAttributedString *text=[[NSMutableAttributedString alloc] initWithString:@"A"
    attributes:@{(__bridge NSString *)kCTFontAttributeName:(__bridge id)font.value}];
  if (baselineClass) {
    NSString *key=(__bridge NSString *)baselineClass;
    [text addAttribute:(__bridge NSString *)kCTBaselineClassAttributeName value:key range:NSMakeRange(0,1)];
    [text addAttribute:(__bridge NSString *)kCTBaselineReferenceInfoAttributeName value:@{key:@0} range:NSMakeRange(0,1)];
  }
  Owned<CTLineRef> line(CTLineCreateWithAttributedString((__bridge CFAttributedStringRef)text));
  if (!line.value || CTLineGetGlyphCount(line.value)!=1) return false;
  CFArrayRef runs=CTLineGetGlyphRuns(line.value);
  if (!runs || CFArrayGetCount(runs)!=1) return false;
  auto run=static_cast<CTRunRef>(CFArrayGetValueAtIndex(runs,0));
  if (CTRunGetGlyphCount(run)!=1 || CTRunGetStringRange(run).location!=0 || CTRunGetStringRange(run).length!=1) return false;
  CGGlyph glyph=0; CGPoint position=CGPointZero; CFIndex stringIndex=-1;
  CTRunGetGlyphs(run,CFRangeMake(0,1),&glyph); CTRunGetPositions(run,CFRangeMake(0,1),&position);
  CTRunGetStringIndices(run,CFRangeMake(0,1),&stringIndex);
  NSDictionary *attributes=(__bridge NSDictionary *)CTRunGetAttributes(run);
  CTFontRef actual=(__bridge CTFontRef)attributes[(__bridge NSString *)kCTFontAttributeName];
  if (!actual || CFGetTypeID(actual)!=CTFontGetTypeID() || stringIndex!=0
    || !CGAffineTransformIsIdentity(CTRunGetTextMatrix(run)) || !std::isfinite(position.x) || !std::isfinite(position.y)) return false;
  double metricOffset=0;
  if ([mode isEqual:@"x-height-half"]) metricOffset=CTFontGetXHeight(actual)*.5;
  else if ([mode isEqual:@"ascent"]) metricOffset=CTFontGetAscent(actual);
  else if ([mode isEqual:@"negative-descent"]) metricOffset=-CTFontGetDescent(actual);
  if (!std::isfinite(metricOffset)) return false;
  Owned<CGPathRef> path(CTFontCreatePathForGlyph(actual,glyph,nullptr));
  if (!path.value) return false;
  CGContextSaveGState(context);
  CGContextTranslateCTM(context,2+position.x,16+position.y-metricOffset);
  CGContextSetRGBFillColor(context,0,0,0,1);
  CGContextAddPath(context,path.value); CGContextFillPath(context);
  CGContextRestoreGState(context);
  return true;
}
static NSDictionary *rectJSON(CGRect value) {
  if (CGRectIsNull(value)) return @{ @"isNull":@YES };
  if (CGRectIsInfinite(value)) return @{ @"isInfinite":@YES };
  if (!std::isfinite(value.origin.x) || !std::isfinite(value.origin.y) || !std::isfinite(value.size.width) || !std::isfinite(value.size.height)) return @{ @"nonfinite":@YES };
  return @{ @"x":@(value.origin.x), @"y":@(value.origin.y), @"width":@(value.size.width), @"height":@(value.size.height) };
}
static bool drawColorReference(NSString *mode, CGContextRef context, NSMutableArray *metadata) {
  if (!mode || ![@[@"emoji-fill",@"emoji-middle",@"emoji-end",@"probe-blue"] containsObject:mode] || !context || !metadata) return false;
  const bool probe=[mode isEqual:@"probe-blue"];
  Owned<CTFontRef> requested(CTFontCreateWithName(probe ? CFSTR("TockSVGColorProbe-Regular") : CFSTR("Helvetica"),20,nullptr));
  if (!requested.value || CFGetTypeID(requested.value)!=CTFontGetTypeID()) return false;
  NSAttributedString *text=[[NSAttributedString alloc] initWithString:(probe ? @"\ue000" : @"😀")
    attributes:@{(__bridge NSString *)kCTFontAttributeName:(__bridge id)requested.value}];
  Owned<CTLineRef> line(CTLineCreateWithAttributedString((__bridge CFAttributedStringRef)text));
  if (!line.value) return false;
  const double advance=CTLineGetTypographicBounds(line.value,nullptr,nullptr,nullptr);
  if (!UserRaycastMenuSVGGeometry::bounded(advance) || advance<0) return false;
  CFArrayRef runs=CTLineGetGlyphRuns(line.value);
  if (!runs || CFArrayGetCount(runs)<1 || CFArrayGetCount(runs)>8) return false;
  const CFIndex runCount=CFArrayGetCount(runs);
  size_t totalGlyphs=0;
  bool valid=true;
  const CGAffineTransform oldTextMatrix=CGContextGetTextMatrix(context);
  const CGPoint oldTextPosition=CGContextGetTextPosition(context);
  CGContextSaveGState(context);
  CGContextSetTextMatrix(context,CGAffineTransformIdentity);
  CGContextSetTextDrawingMode(context,kCGTextFill);
  CGContextSetRGBFillColor(context,probe ? 0 : 1,0,probe ? 1 : 0,1);
  for (CFIndex runIndex=0; runIndex<runCount; ++runIndex) {
    auto run=static_cast<CTRunRef>(CFArrayGetValueAtIndex(runs,runIndex));
    const CFIndex count=CTRunGetGlyphCount(run);
    if (count<1 || count>16 || totalGlyphs+static_cast<size_t>(count)>16) { valid=false; break; }
    totalGlyphs+=static_cast<size_t>(count);
    std::vector<CGGlyph> glyphs(static_cast<size_t>(count));
    std::vector<CGPoint> linePositions(static_cast<size_t>(count));
    std::vector<CFIndex> stringIndices(static_cast<size_t>(count));
    std::vector<CGRect> glyphBounds(static_cast<size_t>(count));
    CTRunGetGlyphs(run,CFRangeMake(0,count),glyphs.data());
    CTRunGetPositions(run,CFRangeMake(0,count),linePositions.data());
    CTRunGetStringIndices(run,CFRangeMake(0,count),stringIndices.data());
    NSDictionary *attributes=(__bridge NSDictionary *)CTRunGetAttributes(run);
    CTFontRef actual=(__bridge CTFontRef)attributes[(__bridge NSString *)kCTFontAttributeName];
    if (!actual || CFGetTypeID(actual)!=CTFontGetTypeID() || !std::isfinite(CTFontGetSize(actual))) { valid=false; break; }
    Owned<CFStringRef> fontName(CTFontCopyPostScriptName(actual));
    if (!fontName.value) { valid=false; break; }
    CTFontGetBoundingRectsForGlyphs(actual,kCTFontOrientationDefault,glyphs.data(),glyphBounds.data(),static_cast<size_t>(count));
    std::vector<CGPoint> drawPositions(static_cast<size_t>(count));
    NSMutableArray *glyphIDs=[NSMutableArray arrayWithCapacity:static_cast<NSUInteger>(count)];
    NSMutableArray *indices=[NSMutableArray arrayWithCapacity:static_cast<NSUInteger>(count)];
    NSMutableArray *positions=[NSMutableArray arrayWithCapacity:static_cast<NSUInteger>(count)];
    NSMutableArray *bounds=[NSMutableArray arrayWithCapacity:static_cast<NSUInteger>(count)];
    NSMutableArray *paths=[NSMutableArray arrayWithCapacity:static_cast<NSUInteger>(count)];
    NSMutableArray *pathInk=[NSMutableArray arrayWithCapacity:static_cast<NSUInteger>(count)];
    for (CFIndex i=0; i<count; ++i) {
      const CGPoint p=linePositions[static_cast<size_t>(i)];
      if (!std::isfinite(p.x) || !std::isfinite(p.y) || stringIndices[static_cast<size_t>(i)]<0
        || stringIndices[static_cast<size_t>(i)]>=static_cast<CFIndex>(text.length)) { valid=false; break; }
      const double left=[mode isEqual:@"emoji-end"] ? 24-advance : 2;
      const double baseline=[mode isEqual:@"emoji-middle"] ? CTFontGetXHeight(actual)*.5 : 0;
      if (!UserRaycastMenuSVGGeometry::bounded(left) || !UserRaycastMenuSVGGeometry::bounded(baseline)) { valid=false; break; }
      const CGPoint draw=CGPointMake(left+p.x,8+p.y-baseline);
      drawPositions[static_cast<size_t>(i)]=draw;
      [glyphIDs addObject:@(glyphs[static_cast<size_t>(i)])];
      [indices addObject:@(stringIndices[static_cast<size_t>(i)])];
      [positions addObject:@{@"lineX":@(p.x),@"lineY":@(p.y),@"drawX":@(draw.x),@"drawY":@(draw.y)}];
      [bounds addObject:rectJSON(glyphBounds[static_cast<size_t>(i)])];
      Owned<CGPathRef> path(CTFontCreatePathForGlyph(actual,glyphs[static_cast<size_t>(i)],nullptr));
      [paths addObject:@(path.value!=nullptr)];
      [pathInk addObject:@(path.value && !CGPathIsEmpty(path.value))];
    }
    if (!valid) break;
    CGContextSetTextMatrix(context,CGAffineTransformIdentity);
    CGContextSetTextPosition(context,0,0);
    const CGRect imageBounds=CTRunGetImageBounds(run,context,CFRangeMake(0,count));
    [metadata addObject:@{
      @"actualFontTypeVerified":@YES,
      @"actualFontName":(__bridge NSString *)fontName.value,
      @"actualFontSize":@(CTFontGetSize(actual)),
      @"glyphIDs":glyphIDs,
      @"stringIndices":indices,
      @"positions":positions,
      @"glyphBounds":bounds,
      @"runImageBounds":rectJSON(imageBounds),
      @"ordinaryPathExists":paths, @"ordinaryPathHasInk":pathInk,
      @"colorFont":@((CTFontGetSymbolicTraits(actual)&kCTFontTraitColorGlyphs)!=0)
    }];
    CGContextSetTextMatrix(context,CGAffineTransformIdentity);
    CGContextSetTextPosition(context,0,0);
    checkedGlyphDraw(actual,glyphs.data(),drawPositions.data(),static_cast<size_t>(count),context);
  }
  CGContextRestoreGState(context);
  CGContextSetTextMatrix(context,oldTextMatrix);
  CGContextSetTextPosition(context,oldTextPosition.x,oldTextPosition.y);
  return valid && totalGlyphs>0 && [metadata count]==static_cast<NSUInteger>(runCount);
}
struct ProcessFont {
  CFURLRef url;
  bool active=false;
  bool open() {
    Owned<CFErrorRef> error(nullptr);
    active=CTFontManagerRegisterFontsForURL(url,kCTFontManagerScopeProcess,&error.value); return active;
  }
  bool close() {
    if (!active) return true;
    active=false; Owned<CFErrorRef> error(nullptr);
    return CTFontManagerUnregisterFontsForURL(url,kCTFontManagerScopeProcess,&error.value);
  }
  ~ProcessFont() { close(); }
};
int main(int argc,const char *argv[]) {
  if (argc!=3 || std::strcmp(argv[1],"--fixed-first-party-text-render") || std::strlen(argv[2])>4096) return 2;
  Owned<CFURLRef> url(CFURLCreateFromFileSystemRepresentation(nullptr,reinterpret_cast<const UInt8 *>(argv[2]),std::strlen(argv[2]),false));
  if (!url.value) return 3;
  ProcessFont fixture{url.value}; if (!fixture.open()) return 4;
  Owned<CTFontRef> probe(CTFontCreateWithName(CFSTR("TockSVGColorProbe-Regular"),20,nullptr));
  Owned<CFStringRef> name(probe.value ? CTFontCopyPostScriptName(probe.value) : nullptr);
  UniChar character=0xe000; CGGlyph glyph=0;
  const bool syntheticFontVerified=probe.value && name.value && CFEqual(name.value,CFSTR("TockSVGColorProbe-Regular"))
    && CTFontGetGlyphCount(probe.value)==5 && (CTFontGetSymbolicTraits(probe.value)&kCTFontTraitColorGlyphs)
    && CTFontGetGlyphsForCharacters(probe.value,&character,&glyph,1) && glyph==1;
  if (!syntheticFontVerified) return 5;
  Owned<CFStringRef> probeFamily(CTFontCopyFamilyName(probe.value));
  UserRaycastMenuSVGFontNative::Context probeContext;
  size_t probeWork=0;
  auto probeFaces=probeContext.lookup(@{@"kind":@"family",@"name":@"TockSVGColorProbe"},[&](size_t amount) {
    if (amount>8192-probeWork) return false; probeWork+=amount; return true;
  });
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    glyphArgumentsBounded=true; nativeGlyphDraws=0;
    NSData *wire=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *input=[NSJSONSerialization JSONObjectWithData:wire options:0 error:nil];
    useV1Override=[input[@"syntheticTableFault"] isEqual:@"v1-override"]; colorTableOverrides=0;
    NSData *modelBytes=[NSJSONSerialization dataWithJSONObject:input[@"model"] options:0 error:nil];
    auto model=UserRaycastMenuSVG::read(modelBytes);
    bool walked=false, referenceDrawn=false, nativeColorDrawn=false; size_t alphaPixels=0; NSMutableData *pixels=nil;
    NSMutableArray *nativeColorRuns=[NSMutableArray array];
    NSMutableArray *characters=[NSMutableArray array];
    Owned<CGColorSpaceRef> color(CGColorSpaceCreateWithName(kCGColorSpaceSRGB));
    Owned<CGContextRef> context(color.value ? CGBitmapContextCreate(nullptr,32,32,8,128,color.value,kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Big) : nullptr);
    if (context.value) {
      CGContextClearRect(context.value,CGRectMake(0,0,32,32));
      NSString *reference=input[@"nativeBaselineReference"];
      if (reference) referenceDrawn=drawBaselineReference(reference,[input[@"nativeBaselineSize"] doubleValue],context.value);
      NSString *colorReference=input[@"nativeColorReference"];
      if (colorReference) { nativeColorDrawn=drawColorReference(colorReference,context.value,nativeColorRuns); referenceDrawn=nativeColorDrawn; }
      else if (!reference && model) {
        Sink sink{context.value,color.value};
        auto fonts=UserRaycastMenuSVGTextNative::services();
        auto native=fonts.text;
        fonts.text=[&](NSString *text,const std::vector<UserRaycastMenuSVGTextOutline::Run>& runs,const UserRaycastMenuSVGFont::Reserve& reserve) {
          auto shaped=native(text,runs,reserve);
          if (shaped) { NSMutableArray *indices=[NSMutableArray array]; for (const auto& glyph:shaped->glyphs) [indices addObject:@(glyph.character)]; [characters addObject:indices]; }
          return shaped;
        };
        walked=UserRaycastMenuSVGWalk::walk(*model,sink,fonts.metrics,fonts.text);
      }
      CGContextFlush(context.value);
      const auto *bytes=static_cast<const uint8_t *>(CGBitmapContextGetData(context.value));
      if (bytes && CGBitmapContextGetBytesPerRow(context.value)==128) {
        pixels=[NSMutableData dataWithBytes:bytes length:32*32*4];
        for (size_t i=3;i<32*32*4;i+=4) if (bytes[i]) ++alphaPixels;
      }
    }
    NSDictionary *output=@{
      @"name":input[@"name"] ?: @"", @"read":@(model.has_value()), @"walked":@(walked), @"referenceDrawn":@(referenceDrawn), @"nativeColorDrawn":@(nativeColorDrawn), @"nativeColorRuns":nativeColorRuns, @"width":@32, @"height":@32,
      @"stride":@128, @"alphaPixels":@(alphaPixels),
      @"glyphArgumentsBounded":@(glyphArgumentsBounded), @"nativeGlyphDraws":@(nativeGlyphDraws),
      @"syntheticFontVerified":@(syntheticFontVerified), @"colorTableOverrides":@(colorTableOverrides),
      @"syntheticFontFamily":probeFamily.value ? (__bridge id)probeFamily.value : NSNull.null,
      @"syntheticFontLookup":probeFaces ? @(probeFaces->size()) : @(-1),
      @"pixels":pixels ? [pixels base64EncodedStringWithOptions:0] : @"", @"characters":characters
    };
    NSData *result=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!result) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(result.bytes),result.length); std::cout << '\n';
  }}
  return fixture.close() ? 0 : 6;
}`

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
type BaselineReference = 'roman' | 'x-height-half' | 'ascent' | 'negative-descent' | 'ideographic-centered' | 'ideographic-low' | 'hanging' | 'math'
type GlyphRect = Readonly<{ x: number; y: number; width: number; height: number }> | Readonly<{ isNull: true }> | Readonly<{ isInfinite: true }> | Readonly<{ nonfinite: true }>
type NativeColorRun = Readonly<{ actualFontTypeVerified: boolean; actualFontName: string; actualFontSize: number; glyphIDs: readonly number[]; stringIndices: readonly number[]; positions: readonly Readonly<{ lineX: number; lineY: number; drawX: number; drawY: number }>[]; glyphBounds: readonly GlyphRect[]; runImageBounds: GlyphRect; ordinaryPathExists: readonly boolean[]; ordinaryPathHasInk: readonly boolean[]; colorFont: boolean }>
type Observation = Readonly<{ name: string; read: boolean; walked: boolean; referenceDrawn: boolean; nativeColorDrawn: boolean; nativeColorRuns: readonly NativeColorRun[]; glyphArgumentsBounded: boolean; nativeGlyphDraws: number; syntheticFontVerified: boolean; colorTableOverrides: number; width: number; height: number; stride: number; alphaPixels: number; pixels: string; characters: readonly (readonly number[])[] }>
type Vector = Readonly<{ name: string; svg: string; read?: boolean; walked: boolean; sameAs?: string; sameAlphaAs?: string; differentFrom?: readonly string[]; empty?: boolean; nativeBaselineReference?: BaselineReference; nativeBaselineSize?: 12 | 18; nativeColorReference?: 'emoji-fill' | 'emoji-middle' | 'emoji-end' | 'probe-blue'; luminanceOf?: string; rotatedOf?: string; paintChannels?: readonly ('red' | 'blue')[]; intrinsicColor?: boolean; syntheticFont?: boolean; syntheticTableFault?: 'v1-override'; characters?: readonly (readonly number[])[]; tolerance?: number; cropAt?: number; corrupt?: 'child-index' | 'oversized' }>
const fixedSVG = '<svg><text x="2" y="24" font-family="sans-serif" font-size="20">A</text></svg>'
const baselineModes = [
  { mode: 'auto', reference: 'roman' }, { mode: 'middle', reference: 'x-height-half' },
  { mode: 'central', reference: 'ideographic-centered' }, { mode: 'ideographic', reference: 'ideographic-low' },
  { mode: 'hanging', reference: 'hanging' }, { mode: 'mathematical', reference: 'math' },
  { mode: 'text-before-edge', reference: 'ascent' }, { mode: 'text-after-edge', reference: 'negative-descent' },
] as const
const baselineVectors: Vector[] = []
for (const { mode, reference } of baselineModes) {
  const referenceName = `CoreText ${reference} Baseline Reference at 12px`
  baselineVectors.push({ name: referenceName, svg: `<svg><text x="2" y="16" font-family="Helvetica" font-size="12">A</text></svg>`, walked: false, nativeBaselineReference: reference, nativeBaselineSize: 12 })
  baselineVectors.push({ name: `SVG ${mode} Baseline Matches Its CoreText Reference at 12px`, svg: `<svg><text x="2" y="16" font-family="Helvetica" font-size="12" dominant-baseline="${mode}">A</text></svg>`, walked: true, sameAs: referenceName, tolerance: 1 })
}
const standalone18Modes = [
  { mode: 'middle', reference: 'x-height-half' }, { mode: 'alphabetic', reference: 'roman' }, { mode: 'central', reference: 'ideographic-centered' },
] as const
for (const { mode, reference } of standalone18Modes) {
  const referenceName = `CoreText ${reference} Baseline Reference at 18px`
  const svgName = `Standalone 18px ${mode} Baseline Matches Its CoreText Reference`
  baselineVectors.push({ name: referenceName, svg: `<svg/>`, walked: false, nativeBaselineReference: reference, nativeBaselineSize: 18 })
  baselineVectors.push({ name: svgName, svg: `<svg><text x="2" y="16" font-family="Helvetica" font-size="18" dominant-baseline="${mode}">A</text></svg>`, walked: true, sameAs: referenceName, tolerance: 1 })
}
const mixedBaselineCases = [
  { name: 'absent', attribute: '', effective: 'middle' }, { name: 'auto', attribute: ' dominant-baseline="auto"', effective: 'middle' },
  { name: 'no-change', attribute: ' dominant-baseline="no-change"', effective: 'middle' }, { name: 'reset-size', attribute: ' dominant-baseline="reset-size"', effective: 'middle' },
  { name: 'alphabetic', attribute: ' dominant-baseline="alphabetic"', effective: 'alphabetic' }, { name: 'use-script', attribute: ' dominant-baseline="use-script"', effective: 'alphabetic' },
  { name: 'central', attribute: ' dominant-baseline="central"', effective: 'central' },
] as const
for (const item of mixedBaselineCases) {
  const independentName = `Independent 12px Middle Parent and 18px ${item.effective} Child for ${item.name}`
  const common = `font-family="Helvetica"`
  const childText = item.name === 'use-script' ? '漢' : 'A'
  baselineVectors.push({ name: independentName,
    svg: `<svg><text x="2" y="16" ${common} font-size="12" dominant-baseline="middle">A</text><text x="16" y="16" ${common} font-size="18" dominant-baseline="${item.effective}">${childText}</text></svg>`, walked: true })
  baselineVectors.push({ name: `18px ${item.name} Tspan Inherits or Resolves Under 12px Middle Parent`,
    svg: `<svg><text x="2" y="16" ${common} font-size="12" dominant-baseline="middle">A<tspan x="16" font-size="18"${item.attribute}>${childText}</tspan></text></svg>`, walked: true, sameAs: independentName, tolerance: 1 })
}
const centralClipDefinition = '<defs><clipPath id="central-half" clipPathUnits="objectBoundingBox"><rect x=".25" y="0" width=".5" height="1"/></clipPath></defs>'
baselineVectors.push({ name: 'central baseline parent object-box clip matches the equivalent text clip',
  svg: `<svg>${centralClipDefinition}<g clip-path="url(#central-half)"><text x="2" y="16" font-family="Helvetica" font-size="12" dominant-baseline="central">A</text></g></svg>`,
  walked: true, sameAs: 'central baseline text-level object-box clip', tolerance: 1 })
baselineVectors.push({ name: 'central baseline text-level object-box clip',
  svg: `<svg>${centralClipDefinition}<text x="2" y="16" font-family="Helvetica" font-size="12" dominant-baseline="central" clip-path="url(#central-half)">A</text></svg>`, walked: true })
const directionVectors: Vector[] = [
  { name: 'leading retained LRM consumes its slot before red and blue glyphs', svg: '<svg><text x="2 16" y="24" font-family="sans-serif" font-size="12" fill="red">\u200eA<tspan fill="blue">B</tspan></text></svg>', walked: true, sameAs: 'red and blue glyph reference after the retained LRM slot', tolerance: 1, paintChannels: ['red', 'blue'] },
  { name: 'red and blue glyph reference after the retained LRM slot', svg: '<svg><text x="16" y="24" font-family="sans-serif" font-size="12" fill="red">A<tspan fill="blue">B</tspan></text></svg>', walked: true },
  { name: 'RLI and PDI styled Hebrew span matches plain mixed-direction text', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="12" fill="red">A<tspan fill="blue">\u2067אב\u2069</tspan>B</text></svg>', walked: true, sameAs: 'plain mixed-direction text reference without isolates', tolerance: 1, paintChannels: ['red', 'blue'] },
  { name: 'plain mixed-direction text reference without isolates', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="12" fill="red">A<tspan fill="blue">אב</tspan>B</text></svg>', walked: true },
  { name: 'direction-control glyph reference', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="12" fill="red">A</text></svg>', walked: true },
  { name: 'leading LRM keeps the root anchor ahead of an end-anchored Tspan', svg: '<svg><text x="2" y="24" text-anchor="start" font-family="monospace" font-size="16">\u200e<tspan text-anchor="end">A</tspan>B</text></svg>', walked: true, sameAs: 'plain AB at root start', characters: [[1, 2]] },
  { name: 'positioned RLI does not carry its isolation into the next chunk', svg: '<svg><text x="2 4 8" y="24" font-family="sans-serif" font-size="12">A\u2067אב\u2069B</text></svg>', walked: true, sameAs: 'independent chunk after a positioned RLI', tolerance: 1 },
  { name: 'independent chunk after a positioned RLI', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="12">A</text><text x="8" y="24" font-family="sans-serif" font-size="12">אבB</text></svg>', walked: true },
  { name: 'neighboring isolates preserve the visible Tspan middle baseline', svg: '<svg><text x="2" y="20" font-family="sans-serif" font-size="12" fill="red">\u2067<tspan font-size="18" dominant-baseline="middle">A</tspan>\u2069</text></svg>', walked: true, sameAs: 'isolated middle-baseline glyph reference', characters: [[1]] },
  { name: 'isolated middle-baseline glyph reference', svg: '<svg><text x="2" y="20" font-family="sans-serif" font-size="18" dominant-baseline="middle" fill="red">A</text></svg>', walked: true },
]
const directionControls = ['\u061c', '\u200e', '\u200f', '\u202a', '\u202b', '\u202c', '\u202d', '\u202e', '\u2066', '\u2067', '\u2068', '\u2069']
for (const control of directionControls) directionVectors.push({
  name: `foreign U+${control.codePointAt(0)!.toString(16)} spans do not paint or own the visible glyph`,
  svg: `<svg><text x="2" y="24" font-family="sans-serif" font-size="12"><tspan fill="blue">${control}</tspan><tspan fill="red">A</tspan><tspan fill="blue">${control}</tspan></text></svg>`,
  walked: true, sameAs: 'direction-control glyph reference', characters: [[1]],
})
directionVectors.push({
  name: 'independently positioned direction controls have no ink before the final glyph',
  svg: `<svg><text x="${Array(13).fill(2).join(' ')}" y="24" font-family="sans-serif" font-size="12" fill="red">${directionControls.join('')}A</text></svg>`,
  walked: true, sameAs: 'direction-control glyph reference', characters: [...directionControls.map(() => []), [0]],
})
// Fixed Chromium references keep soft hyphens in logical positions and shaping.
// Relative dx/dy frames remain outside this admitted model.
const softHyphenVectors: readonly Vector[] = [
  {"name":"soft hyphen: plain-ab","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text></svg>","walked":true,"differentFrom":["soft hyphen: soft-hyphen-only"]},
  {"name":"soft hyphen: ab-with-soft-hyphen","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A\u00adB</text></svg>","walked":true,"sameAs":"soft hyphen: plain-ab","characters":[[0,2]]},
  {"name":"soft hyphen: soft-hyphen-only","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">\u00ad</text></svg>","walked":true,"empty":true,"characters":[[]]},
  {"name":"soft hyphen: soft-hyphen-leading","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">\u00adAB</text></svg>","walked":true,"sameAs":"soft hyphen: plain-ab","characters":[[1,2]]},
  {"name":"soft hyphen: soft-hyphen-trailing","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB\u00ad</text></svg>","walked":true,"sameAs":"soft hyphen: plain-ab","characters":[[0,1]]},
  {"name":"soft hyphen: soft-hyphen-explicit-x-2-16-24","svg":"<svg><text x=\"2 16 24\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A\u00adB</text></svg>","walked":true,"sameAs":"soft hyphen: plain-x-2-24","differentFrom":["soft hyphen: plain-x-2-16"],"characters":[[0],[],[0]]},
  {"name":"soft hyphen: plain-x-2-24","svg":"<svg><text x=\"2 24\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text></svg>","walked":true},
  {"name":"soft hyphen: plain-x-2-16","svg":"<svg><text x=\"2 16\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text></svg>","walked":true},
  {"name":"soft hyphen: soft-hyphen-blue-tspan","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A<tspan fill=\"blue\">\u00ad</tspan>B</text></svg>","walked":true,"sameAs":"soft hyphen: plain-ab","differentFrom":["soft hyphen: plain-ab-red-blue-red-spans"],"characters":[[0,2]]},
  {"name":"soft hyphen: plain-ab-red-blue-red-spans","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A<tspan fill=\"blue\">B</tspan></text></svg>","walked":true},
  {"name":"soft hyphen: soft-hyphen-end-anchor-x28","svg":"<svg><text x=\"28\" y=\"24\" text-anchor=\"end\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A\u00adB</text></svg>","walked":true,"sameAs":"soft hyphen: plain-end-anchor-x28"},
  {"name":"soft hyphen: plain-end-anchor-x28","svg":"<svg><text x=\"28\" y=\"24\" text-anchor=\"end\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text></svg>","walked":true},
  {"name":"soft hyphen: leading-soft-hyphen-end-tspan-root-start-x28","svg":"<svg><text x=\"28\" y=\"24\" text-anchor=\"start\" font-family=\"monospace\" font-size=\"12\" fill=\"red\"><tspan text-anchor=\"end\">\u00ad</tspan>AB</text></svg>","walked":true,"sameAs":"soft hyphen: plain-end-control-x28","differentFrom":["soft hyphen: plain-start-control-x28"],"characters":[[1,2]]},
  {"name":"soft hyphen: plain-end-control-x28","svg":"<svg><text x=\"28\" y=\"24\" text-anchor=\"end\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text></svg>","walked":true},
  {"name":"soft hyphen: plain-start-control-x28","svg":"<svg><text x=\"28\" y=\"24\" text-anchor=\"start\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">AB</text></svg>","walked":true},
  {"name":"soft hyphen: soft-hyphen-positioned-tspan","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A<tspan x=\"16\">\u00ad</tspan>B</text></svg>","walked":true,"sameAs":"soft hyphen: plain-positioned-tspan-b","characters":[[0],[1]]},
  {"name":"soft hyphen: plain-positioned-tspan-b","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A<tspan x=\"16\">B</tspan></text></svg>","walked":true},
  {"name":"soft hyphen: lrm-soft-hyphen-b","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A\u200e\u00adB</text></svg>","walked":true,"sameAs":"soft hyphen: lrm-b"},
  {"name":"soft hyphen: lrm-b","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A\u200eB</text></svg>","walked":true},
  {"name":"soft hyphen: serif-fi","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"serif\" font-size=\"20\" fill=\"red\">fi</text></svg>","walked":true},
  {"name":"soft hyphen: serif-f-soft-hyphen-i","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"serif\" font-size=\"20\" fill=\"red\">f\u00adi</text></svg>","walked":true},
  {"name":"soft hyphen: soft-hyphen-between-spaces","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A \u00ad B</text></svg>","walked":true,"sameAs":"soft hyphen: plain-two-space-width","differentFrom":["soft hyphen: plain-one-space"]},
  {"name":"soft hyphen: plain-one-space","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A B</text></svg>","walked":true},
  {"name":"soft hyphen: plain-two-space-width","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"monospace\" font-size=\"12\" fill=\"red\">A \u00a0B</text></svg>","walked":true},
  {"name":"soft hyphens around a color emoji do not own or paint its glyph","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"Helvetica\" font-size=\"20\" fill=\"red\"><tspan fill=\"blue\">\u00ad</tspan>😀<tspan fill=\"blue\">\u00ad</tspan></text></svg>","walked":true,"sameAs":"CoreText Helvetica20 red-fill emoji reference","tolerance":1,"intrinsicColor":true,"characters":[[1]]},
]
const vectorSpecs: readonly Vector[] = [
  { name: 'CoreText Helvetica20 red-fill emoji reference', svg: '<svg/>', walked: false, nativeColorReference: 'emoji-fill', intrinsicColor: true },
  { name: 'color emoji retains intrinsic ink instead of the red SVG fill', svg: '<svg><text x="2" y="24" font-family="Helvetica" font-size="20" fill="red">😀</text></svg>', walked: true, sameAs: 'CoreText Helvetica20 red-fill emoji reference', tolerance: 1, intrinsicColor: true, characters: [[0]] },
  { name: 'blue fill retains the CoreText emoji palette', svg: '<svg><text x="2" y="24" font-family="Helvetica" font-size="20" fill="blue">😀</text></svg>', walked: true, sameAs: 'CoreText Helvetica20 red-fill emoji reference', tolerance: 1, intrinsicColor: true, characters: [[0]] },
  { name: 'none fill leaves the color emoji frame empty', svg: '<svg><text x="2" y="24" font-family="Helvetica" font-size="20" fill="none">😀</text></svg>', walked: true, empty: true, characters: [[0]] },
  { name: 'transparent fill leaves the color emoji frame empty', svg: '<svg><text x="2" y="24" font-family="Helvetica" font-size="20" fill="rgba(255,0,0,0)">😀</text></svg>', walked: true, empty: true, characters: [[0]] },
  { name: 'fill opacity matches root text opacity for color emoji', svg: '<svg><text x="2" y="24" font-family="Helvetica" font-size="20" fill="red" fill-opacity=".5">😀</text></svg>', walked: true, sameAs: 'root text opacity for color emoji', tolerance: 1, intrinsicColor: true },
  { name: 'root text opacity for color emoji', svg: '<svg><text x="2" y="24" font-family="Helvetica" font-size="20" fill="red" opacity=".5">😀</text></svg>', walked: true, intrinsicColor: true },
  { name: 'stroke-only color emoji retains the CoreText palette', svg: '<svg><text x="2" y="24" font-family="Helvetica" font-size="20" fill="none" stroke="blue" stroke-width="1">😀</text></svg>', walked: true, sameAs: 'CoreText Helvetica20 red-fill emoji reference', tolerance: 1, intrinsicColor: true },
  { name: 'fill and stroke color emoji match two overlapping red-fill emoji texts', svg: '<svg><text x="2" y="24" font-family="Helvetica" font-size="20" fill="red" stroke="blue" stroke-width="1">😀</text></svg>', walked: true, sameAs: 'two overlapping red-fill emoji texts reference', tolerance: 1, intrinsicColor: true },
  { name: 'two overlapping red-fill emoji texts reference', svg: '<svg><text x="2" y="24" font-family="Helvetica" font-size="20" fill="red">😀</text><text x="2" y="24" font-family="Helvetica" font-size="20" fill="red">😀</text></svg>', walked: true, intrinsicColor: true },
  { name: 'user-space red-blue gradient retains the CoreText emoji palette', svg: '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="32" y2="0"><stop offset="0" stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><text x="2" y="24" font-family="Helvetica" font-size="20" fill="url(#g)">😀</text></svg>', walked: true, sameAs: 'CoreText Helvetica20 red-fill emoji reference', tolerance: 1, intrinsicColor: true },
  { name: 'text clip by the left sixteen pixels matches a clipped group', svg: '<svg><defs><clipPath id="left"><rect x="0" y="0" width="16" height="32"/></clipPath></defs><text x="2" y="24" font-family="Helvetica" font-size="20" fill="red" clip-path="url(#left)">😀</text></svg>', walked: true, sameAs: 'group clip by the left sixteen pixels', intrinsicColor: true },
  { name: 'group clip by the left sixteen pixels', svg: '<svg><defs><clipPath id="left"><rect x="0" y="0" width="16" height="32"/></clipPath></defs><g clip-path="url(#left)"><text x="2" y="24" font-family="Helvetica" font-size="20" fill="red">😀</text></g></svg>', walked: true, intrinsicColor: true },
  { name: 'emoji clip path clips a red rectangle with paint-independent alpha', svg: '<svg><defs><clipPath id="emoji"><text x="2" y="24" font-family="Helvetica" font-size="20" fill="none">😀</text></clipPath></defs><rect x="0" y="0" width="32" height="32" fill="red" clip-path="url(#emoji)"/></svg>', walked: true, sameAlphaAs: 'CoreText Helvetica20 red-fill emoji reference', paintChannels: ['red'] },
  { name: 'full red rectangle reference for emoji masks', svg: '<svg><rect x="0" y="0" width="32" height="32" fill="red"/></svg>', walked: true, paintChannels: ['red'] },
  { name: 'luminance mask with emoji text yields visible red coverage', svg: '<svg><defs><mask id="emoji" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32"><text x="2" y="24" font-family="Helvetica" font-size="20" fill="white">😀</text></mask></defs><rect x="0" y="0" width="32" height="32" fill="red" mask="url(#emoji)"/></svg>', walked: true, differentFrom: ['full red rectangle reference for emoji masks', 'emoji clip path clips a red rectangle with paint-independent alpha'], luminanceOf: 'CoreText Helvetica20 red-fill emoji reference', paintChannels: ['red'] },
  { name: 'gradient stop alpha leaves intrinsic emoji colors at the source fill opacity', svg: '<svg><defs><linearGradient id="g"><stop offset="0" stop-color="red" stop-opacity=".2"/><stop offset="1" stop-color="blue" stop-opacity=".8"/></linearGradient></defs><text x="2" y="24" font-family="Helvetica" font-size="20" fill="url(#g)" fill-opacity=".5">😀</text></svg>', walked: true, sameAs: 'root text opacity for color emoji', tolerance: 1, intrinsicColor: true },
  { name: 'one-stop gradient retains source opacity on the intrinsic emoji palette', svg: '<svg><defs><linearGradient id="g"><stop offset="0" stop-color="blue" stop-opacity=".2"/></linearGradient></defs><text x="2" y="24" font-family="Helvetica" font-size="20" fill="url(#g)" fill-opacity=".5">😀</text></svg>', walked: true, sameAs: 'root text opacity for color emoji', tolerance: 1, intrinsicColor: true },
  { name: 'zero-opacity gradient leaves the color emoji frame empty', svg: '<svg><defs><linearGradient id="g"><stop offset="0" stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><text x="2" y="24" font-family="Helvetica" font-size="20" fill="url(#g)" fill-opacity="0">😀</text></svg>', walked: true, empty: true },
  { name: 'clockwise quarter turn rotates actual emoji pixels', svg: '<svg><text transform="matrix(0 1 -1 0 32 0)" x="2" y="24" font-family="Helvetica" font-size="20" fill="red">😀</text></svg>', walked: true, rotatedOf: 'CoreText Helvetica20 red-fill emoji reference', intrinsicColor: true },
  { name: 'CoreText x-height-half emoji reference', svg: '<svg/>', walked: false, nativeColorReference: 'emoji-middle', intrinsicColor: true },
  { name: 'middle baseline color emoji matches its actual fallback-font metric', svg: '<svg><text x="2" y="24" font-family="Helvetica" font-size="20" fill="red" dominant-baseline="middle">😀</text></svg>', walked: true, sameAs: 'CoreText x-height-half emoji reference', tolerance: 1, intrinsicColor: true },
  { name: 'CoreText advance-anchored emoji reference', svg: '<svg/>', walked: false, nativeColorReference: 'emoji-end', intrinsicColor: true },
  { name: 'end-anchored color emoji matches its direct CoreText advance', svg: '<svg><text x="24" y="24" text-anchor="end" font-family="Helvetica" font-size="20" fill="red">😀</text></svg>', walked: true, sameAs: 'CoreText advance-anchored emoji reference', tolerance: 1, intrinsicColor: true },
  { name: 'color Tspan opacity uses one native layer', svg: '<svg><text x="2" y="24" font-family="Helvetica" font-size="20" fill="red"><tspan opacity=".5">😀</tspan></text></svg>', walked: true, sameAs: 'root text opacity for color emoji', tolerance: 1, intrinsicColor: true },
  {"name":"equal vector fill colors retain one translucent union across palette opacity metadata","svg":"<svg><defs><linearGradient id=\"g\"><stop offset=\"0\" stop-color=\"red\" stop-opacity=\".5\"/></linearGradient></defs><text x=\"8\" y=\"24\" font-family=\"Helvetica\" font-size=\"16\" letter-spacing=\"-8\" fill=\"red\" fill-opacity=\".5\">A<tspan fill=\"url(#g)\" fill-opacity=\"1\">A</tspan></text></svg>","walked":true,"sameAs":"plain equal-alpha vector fill union reference","tolerance":1},
  {"name":"plain equal-alpha vector fill union reference","svg":"<svg><text x=\"8\" y=\"24\" font-family=\"Helvetica\" font-size=\"16\" letter-spacing=\"-8\" fill=\"red\" fill-opacity=\".5\">AA</text></svg>","walked":true},
  {"name":"CoreText synthetic COLR blue foreground reference","svg":"<svg/>","walked":false,"nativeColorReference":"probe-blue","sameAs":"two-color rectangle font reference","tolerance":1,"syntheticFont":true},
  {"name":"COLRv1 override refuses legacy bounds before native painting","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"TockSVGColorProbe\" font-size=\"20\" fill=\"blue\"></text></svg>","walked":false,"syntheticTableFault":"v1-override","empty":true},
  {"name":"COLR foreground uses solid SVG blue beside its red palette","svg":"<svg><text x=\"2\" y=\"24\" font-family=\"TockSVGColorProbe\" font-size=\"20\" fill=\"blue\" ></text></svg>","walked":true,"sameAs":"two-color rectangle font reference","tolerance":1,"syntheticFont":true},
  {"name":"two-color rectangle font reference","svg":"<svg><rect x=\"2\" y=\"8\" width=\"8\" height=\"16\" fill=\"red\" fill-opacity=\"1\"/><rect x=\"12\" y=\"8\" width=\"8\" height=\"16\" fill=\"blue\" fill-opacity=\"1\"/></svg>","walked":true},
  {"name":"COLR foreground uses the SVG gradient beside its red palette","svg":"<svg><defs><linearGradient id=\"probe\" gradientUnits=\"userSpaceOnUse\" x1=\"0\" y1=\"0\" x2=\"32\" y2=\"0\"><stop offset=\"0\" stop-color=\"blue\"/><stop offset=\"1\" stop-color=\"lime\"/></linearGradient></defs><text x=\"2\" y=\"24\" font-family=\"TockSVGColorProbe\" font-size=\"20\" fill=\"url(#probe)\" ></text></svg>","walked":true,"sameAs":"gradient rectangle font reference","tolerance":1,"syntheticFont":true},
  {"name":"gradient rectangle font reference","svg":"<svg><defs><linearGradient id=\"probe\" gradientUnits=\"userSpaceOnUse\" x1=\"0\" y1=\"0\" x2=\"32\" y2=\"0\"><stop offset=\"0\" stop-color=\"blue\"/><stop offset=\"1\" stop-color=\"lime\"/></linearGradient></defs><rect x=\"2\" y=\"8\" width=\"8\" height=\"16\" fill=\"red\" fill-opacity=\"1\"/><rect x=\"12\" y=\"8\" width=\"8\" height=\"16\" fill=\"url(#probe)\" fill-opacity=\"1\"/></svg>","walked":true},
  {"name":"COLR foreground stop opacity and palette fill opacity each apply once","svg":"<svg><defs><linearGradient id=\"probe\" gradientUnits=\"userSpaceOnUse\" x1=\"0\" y1=\"0\" x2=\"32\" y2=\"0\"><stop offset=\"0\" stop-color=\"blue\" stop-opacity=\".25\"/><stop offset=\"1\" stop-color=\"lime\" stop-opacity=\".75\"/></linearGradient></defs><text x=\"2\" y=\"24\" font-family=\"TockSVGColorProbe\" font-size=\"20\" fill=\"url(#probe)\" fill-opacity=\".5\"></text></svg>","walked":true,"sameAs":"half-opacity gradient rectangle font reference","tolerance":1,"syntheticFont":true},
  {"name":"half-opacity gradient rectangle font reference","svg":"<svg><defs><linearGradient id=\"probe\" gradientUnits=\"userSpaceOnUse\" x1=\"0\" y1=\"0\" x2=\"32\" y2=\"0\"><stop offset=\"0\" stop-color=\"blue\" stop-opacity=\".25\"/><stop offset=\"1\" stop-color=\"lime\" stop-opacity=\".75\"/></linearGradient></defs><rect x=\"2\" y=\"8\" width=\"8\" height=\"16\" fill=\"red\" fill-opacity=\"0.5\"/><rect x=\"12\" y=\"8\" width=\"8\" height=\"16\" fill=\"url(#probe)\" fill-opacity=\"0.5\"/></svg>","walked":true},
  {"name":"collapsed COLR gradient preserves separate palette and foreground opacity","svg":"<svg><defs><linearGradient id=\"probe\"><stop offset=\"0\" stop-color=\"blue\" stop-opacity=\".25\"/></linearGradient></defs><text x=\"2\" y=\"24\" font-family=\"TockSVGColorProbe\" font-size=\"20\" fill=\"url(#probe)\" fill-opacity=\".5\"></text></svg>","walked":true,"sameAs":"collapsed gradient rectangle font reference","tolerance":1,"syntheticFont":true},
  {"name":"collapsed gradient rectangle font reference","svg":"<svg><rect x=\"2\" y=\"8\" width=\"8\" height=\"16\" fill=\"red\" fill-opacity=\".5\"/><rect x=\"12\" y=\"8\" width=\"8\" height=\"16\" fill=\"blue\" fill-opacity=\".125\"/></svg>","walked":true},
  {"name":"scaled COLR gradient stays aligned with its SVG paint","svg":"<svg><defs><linearGradient id=\"probe\" gradientUnits=\"userSpaceOnUse\" x1=\"0\" y1=\"0\" x2=\"32\" y2=\"0\"><stop offset=\"0\" stop-color=\"blue\"/><stop offset=\"1\" stop-color=\"lime\"/></linearGradient></defs><g transform=\"matrix(.5 0 0 .5 4 6)\"><text x=\"2\" y=\"24\" font-family=\"TockSVGColorProbe\" font-size=\"20\" fill=\"url(#probe)\" ></text></g></svg>","walked":true,"sameAs":"scaled gradient rectangle font reference","tolerance":1,"syntheticFont":true},
  {"name":"scaled gradient rectangle font reference","svg":"<svg><defs><linearGradient id=\"probe\" gradientUnits=\"userSpaceOnUse\" x1=\"0\" y1=\"0\" x2=\"32\" y2=\"0\"><stop offset=\"0\" stop-color=\"blue\"/><stop offset=\"1\" stop-color=\"lime\"/></linearGradient></defs><g transform=\"matrix(.5 0 0 .5 4 6)\"><rect x=\"2\" y=\"8\" width=\"8\" height=\"16\" fill=\"red\" fill-opacity=\"1\"/><rect x=\"12\" y=\"8\" width=\"8\" height=\"16\" fill=\"url(#probe)\" fill-opacity=\"1\"/></g></svg>","walked":true},
  {"name":"rotated COLR gradient stays aligned with its SVG paint","svg":"<svg><defs><linearGradient id=\"probe\" gradientUnits=\"userSpaceOnUse\" x1=\"0\" y1=\"0\" x2=\"32\" y2=\"0\"><stop offset=\"0\" stop-color=\"blue\"/><stop offset=\"1\" stop-color=\"lime\"/></linearGradient></defs><g transform=\"matrix(0 1 -1 0 32 0)\"><text x=\"2\" y=\"24\" font-family=\"TockSVGColorProbe\" font-size=\"20\" fill=\"url(#probe)\" ></text></g></svg>","walked":true,"sameAs":"rotated gradient rectangle font reference","tolerance":1,"syntheticFont":true},
  {"name":"rotated gradient rectangle font reference","svg":"<svg><defs><linearGradient id=\"probe\" gradientUnits=\"userSpaceOnUse\" x1=\"0\" y1=\"0\" x2=\"32\" y2=\"0\"><stop offset=\"0\" stop-color=\"blue\"/><stop offset=\"1\" stop-color=\"lime\"/></linearGradient></defs><g transform=\"matrix(0 1 -1 0 32 0)\"><rect x=\"2\" y=\"8\" width=\"8\" height=\"16\" fill=\"red\" fill-opacity=\"1\"/><rect x=\"12\" y=\"8\" width=\"8\" height=\"16\" fill=\"url(#probe)\" fill-opacity=\"1\"/></g></svg>","walked":true},
  { name: 'system sans-serif color emoji paints through its own fallback font', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20" fill="red">😀</text></svg>', walked: true, intrinsicColor: true, characters: [[0]] },
  { name: 'near-singular color transform keeps native glyph arguments bounded', svg: '<svg><rect width="2" height="2" fill="red"/><text transform="matrix(1e-300 0 0 1 1000000 0)" x="2" y="24" font-family="Helvetica" font-size="20">😀</text></svg>', walked: true, sameAs: 'unaffected geometry after the offscreen tiny glyph' },
  { name: 'unaffected geometry after the offscreen tiny glyph', svg: '<svg><rect width="2" height="2" fill="red"/></svg>', walked: true },
  { name: 'mixed vector and color glyphs retain logical source ownership', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="12" fill="red">A<tspan fill="blue">😀</tspan>B</text></svg>', walked: true, intrinsicColor: true, characters: [[0, 1, 3]], paintChannels: ['red'] },
  { name: 'equivalent Tspan strokes retain one translucent union', svg: '<svg><text x="8" y="24" font-family="sans-serif" font-size="16" letter-spacing="-8" fill="none" stroke="red" stroke-width="2" stroke-opacity=".5">A<tspan stroke="#ff0000">A</tspan></text></svg>', walked: true, sameAs: 'plain text provides the same translucent stroke union', tolerance: 1 },
  { name: 'plain text provides the same translucent stroke union', svg: '<svg><text x="8" y="24" font-family="sans-serif" font-size="16" letter-spacing="-8" fill="none" stroke="red" stroke-width="2" stroke-opacity=".5">AA</text></svg>', walked: true },
  { name: 'Tspan dash cap and non-scaling metrics match separate text', svg: '<svg><g transform="scale(.75)" font-family="sans-serif" font-size="16" fill="none" stroke="red" stroke-width="1" stroke-dasharray="2 1"><text x="2" y="24">A<tspan x="16" stroke="blue" stroke-width="2" stroke-dasharray="3 1" stroke-linecap="round" vector-effect="non-scaling-stroke">B</tspan></text></g></svg>', walked: true, sameAs: 'separate text supplies the same dash cap and non-scaling metrics', tolerance: 1 },
  { name: 'separate text supplies the same dash cap and non-scaling metrics', svg: '<svg><g transform="scale(.75)" font-family="sans-serif" font-size="16" fill="none" stroke="red" stroke-width="1" stroke-dasharray="2 1"><text x="2" y="24">A</text><text x="16" y="24" stroke="blue" stroke-width="2" stroke-dasharray="3 1" stroke-linecap="round" vector-effect="non-scaling-stroke">B</text></g></svg>', walked: true },
  { name: 'uniform positioned chunks complete their strokes in order', svg: '<svg><text x="2 5" y="24" font-family="sans-serif" font-size="20" fill="red" stroke="black" stroke-width="2">AB</text></svg>', walked: true, sameAs: 'separate uniform chunks complete their strokes in order', tolerance: 1 },
  { name: 'separate uniform chunks complete their strokes in order', svg: '<svg><g font-family="sans-serif" font-size="20" fill="red" stroke="black" stroke-width="2"><text x="2" y="24">A</text><text x="5" y="24">B</text></g></svg>', walked: true },
  { name: 'Tspan gradient fill matches separate text in user space', svg: '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x2="32"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><text x="2" y="24" font-family="sans-serif" font-size="16">A<tspan x="16" fill="url(#g)">B</tspan></text></svg>', walked: true, sameAs: 'separate text uses the same user-space fill gradient', tolerance: 1 },
  { name: 'separate text uses the same user-space fill gradient', svg: '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x2="32"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><g font-family="sans-serif" font-size="16"><text x="2" y="24">A</text><text x="16" y="24" fill="url(#g)">B</text></g></svg>', walked: true },
  { name: 'Tspan gradient stroke matches separate text in user space', svg: '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x2="32"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><text x="2" y="24" font-family="sans-serif" font-size="16" fill="none" stroke="black" stroke-width="1">A<tspan x="16" stroke="url(#g)" stroke-width="2">B</tspan></text></svg>', walked: true, sameAs: 'separate text uses the same user-space stroke gradient', tolerance: 1 },
  { name: 'separate text uses the same user-space stroke gradient', svg: '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x2="32"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><g font-family="sans-serif" font-size="16" fill="none"><text x="2" y="24" stroke="black" stroke-width="1">A</text><text x="16" y="24" stroke="url(#g)" stroke-width="2">B</text></g></svg>', walked: true },
  { name: 'different Tspan strokes match independently painted text', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="16" fill="none" stroke="currentColor" color="red" stroke-width="1">A<tspan x="16" color="blue" stroke-width="2">B</tspan></text></svg>', walked: true, sameAs: 'independent text stroke widths and colors', tolerance: 1, paintChannels: ['red', 'blue'] },
  { name: 'independent text stroke widths and colors', svg: '<svg><g font-family="sans-serif" font-size="16" fill="none"><text x="2" y="24" stroke="red" stroke-width="1">A</text><text x="16" y="24" stroke="blue" stroke-width="2">B</text></g></svg>', walked: true },
  { name: 'plain AV fill at the middle anchor', svg: '<svg><text x="16" y="24" text-anchor="middle" font-family="sans-serif" font-size="20" fill="red">AV</text></svg>', walked: true },
  { name: 'uniform AV fill at the middle anchor', svg: '<svg><text x="16" y="24" text-anchor="middle" font-family="sans-serif" font-size="20" fill="red">A<tspan>V</tspan></text></svg>', walked: true, sameAlphaAs: 'plain AV fill at the middle anchor', paintChannels: ['red'] },
  { name: 'solid Tspan fill preserves the centered AV silhouette', svg: '<svg><text x="16" y="24" text-anchor="middle" font-family="sans-serif" font-size="20" fill="red">A<tspan fill="blue">V</tspan></text></svg>', walked: true, sameAlphaAs: 'uniform AV fill at the middle anchor', paintChannels: ['red', 'blue'] },
  { name: 'Tspan currentColor preserves the centered AV silhouette', svg: '<svg><text x="16" y="24" text-anchor="middle" font-family="sans-serif" font-size="20" fill="currentColor" color="red">A<tspan color="blue">V</tspan></text></svg>', walked: true, sameAlphaAs: 'uniform AV fill at the middle anchor', paintChannels: ['red', 'blue'] },
  { name: 'ligature stays within a DOM text node', svg: '<svg><text x="2" y="24" font-family="Hoefler Text, serif" font-size="20">fi</text></svg>', walked: true, characters: [[0]] },
  { name: 'ligature cannot cross a differently painted text node', svg: '<svg><text x="2" y="24" font-family="Hoefler Text, serif" font-size="20" fill="red">f<tspan fill="blue">i</tspan></text></svg>', walked: true, characters: [[0, 1]], paintChannels: ['red', 'blue'] },
  { name: 'colored positioned chunks complete their strokes in order', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20" fill="red" stroke="black" stroke-width="2">A<tspan x="5" fill="blue">B</tspan></text></svg>', walked: true, sameAs: 'separate colored chunks have the same stroke order', tolerance: 1 },
  { name: 'separate colored chunks have the same stroke order', svg: '<svg><g font-family="sans-serif" font-size="20" stroke="black" stroke-width="2"><text x="2" y="24" fill="red">A</text><text x="5" y="24" fill="blue">B</text></g></svg>', walked: true },
  { name: 'root opacity covers colored spans once', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20" fill="red" opacity=".5">A<tspan fill="blue">B</tspan></text></svg>', walked: true, sameAs: 'group opacity covers the same colored spans' },
  { name: 'group opacity covers the same colored spans', svg: '<svg><g opacity=".5"><text x="2" y="24" font-family="sans-serif" font-size="20" fill="red">A<tspan fill="blue">B</tspan></text></g></svg>', walked: true },
  { name: 'outer Tspan opacity composites overlapping positioned glyphs once', svg: '<svg><text font-family="sans-serif" font-size="16"><tspan opacity=".5"><tspan x="2" y="24" fill="red">A</tspan><tspan x="5" y="24" fill="blue">B</tspan></tspan></text></svg>', walked: true, sameAs: 'separate text glyphs share group opacity' },
  { name: 'separate text glyphs share group opacity', svg: '<svg><g opacity=".5"><text x="2" y="24" font-family="sans-serif" font-size="16" fill="red">A</text><text x="5" y="24" font-family="sans-serif" font-size="16" fill="blue">B</text></g></svg>', walked: true },
  { name: 'nested Tspan opacity scopes composite overlapping chunks', svg: '<svg><text font-family="sans-serif" font-size="16"><tspan opacity=".5"><tspan x="2" y="24" fill="red">A</tspan><tspan opacity=".5"><tspan x="5" y="24" fill="blue">B</tspan></tspan></tspan></text></svg>', walked: true, sameAs: 'nested groups composite the same overlapping chunks' },
  { name: 'nested groups composite the same overlapping chunks', svg: '<svg><g opacity=".5"><text x="2" y="24" font-family="sans-serif" font-size="16" fill="red">A</text><g opacity=".5"><text x="5" y="24" font-family="sans-serif" font-size="16" fill="blue">B</text></g></g></svg>', walked: true },
  { name: 'one chunk paints complete spans around an atomic opacity scope', svg: '<svg><text x="6" y="24" font-family="monospace" font-size="16" letter-spacing="-9" fill="red" stroke="cyan" stroke-width="2">A<tspan fill="blue" stroke="black" opacity=".5">B</tspan>C</text></svg>', walked: true, sameAs: 'independent text layers preserve the atomic span order', tolerance: 1 },
  { name: 'independent text layers preserve the atomic span order', svg: '<svg><g font-family="monospace" font-size="16" letter-spacing="-9" stroke-width="2" fill="none" stroke="none"><text x="6" y="24" fill="red" stroke="cyan">A<tspan fill="none" stroke="none">BC</tspan></text><g opacity=".5"><text x="6" y="24">A<tspan fill="blue" stroke="black">B</tspan>C</text></g><text x="6" y="24">AB<tspan fill="red" stroke="cyan">C</tspan></text></g></svg>', walked: true },
  { name: 'Tspan object-bounds clip uses the complete text bounds', svg: '<svg><defs><clipPath id="right" clipPathUnits="objectBoundingBox"><rect x=".6" y="0" width=".3" height="1"/></clipPath></defs><text x="2" y="24" font-family="sans-serif" font-size="16" fill="red">A<tspan x="16" fill="blue" clip-path="url(#right)">B</tspan></text></svg>', walked: true, sameAs: 'reference splits visible glyph from whole-bounds clipped text' },
  { name: 'reference splits visible glyph from whole-bounds clipped text', svg: '<svg><defs><clipPath id="right" clipPathUnits="objectBoundingBox"><rect x=".6" y="0" width=".3" height="1"/></clipPath></defs><text x="2" y="24" font-family="sans-serif" font-size="16" fill="red">A</text><text x="2" y="24" font-family="sans-serif" font-size="16" fill="none" clip-path="url(#right)">A<tspan x="16" fill="blue">B</tspan></text></svg>', walked: true },
  { name: 'Tspan object-bounds mask uses the complete text bounds', svg: '<svg><defs><mask id="right" maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox" x="0" y="0" width="1" height="1"><rect x=".6" y="0" width=".3" height="1" fill="white"/></mask></defs><text x="2" y="24" font-family="sans-serif" font-size="16" fill="red">A<tspan x="16" fill="blue" mask="url(#right)">B</tspan></text></svg>', walked: true, sameAs: 'reference splits visible glyph from whole-bounds masked text' },
  { name: 'reference splits visible glyph from whole-bounds masked text', svg: '<svg><defs><mask id="right" maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox" x="0" y="0" width="1" height="1"><rect x=".6" y="0" width=".3" height="1" fill="white"/></mask></defs><text x="2" y="24" font-family="sans-serif" font-size="16" fill="red">A</text><text x="2" y="24" font-family="sans-serif" font-size="16" fill="none" mask="url(#right)">A<tspan x="16" fill="blue">B</tspan></text></svg>', walked: true },
  { name: 'single visible ASCII glyph', svg: fixedSVG, walked: true },
  { name: 'leading and trailing XML spaces collapse and trim to the same glyph', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20">  A  </text></svg>', walked: true, sameAs: 'single visible ASCII glyph' },
  { name: 'inherited family and size match direct text style', svg: '<svg><g font-family="sans-serif" font-size="20"><text x="2" y="24">A</text></g></svg>', walked: true, sameAs: 'single visible ASCII glyph' },
  { name: 'direct family and size match inherited text style', svg: fixedSVG, walked: true, sameAs: 'inherited family and size match direct text style' },
  { name: 'referenced text plus use translation matches inline x position', svg: '<svg><defs><text id="glyph" x="2" y="24" font-family="sans-serif" font-size="20">A</text></defs><use href="#glyph" x="4"/></svg>', walked: true, sameAs: 'inline translated glyph' },
  { name: 'inline translated glyph', svg: '<svg><text x="6" y="24" font-family="sans-serif" font-size="20">A</text></svg>', walked: true },
  { name: 'later Tspan end anchor does not change the root-start chunk anchor', svg: '<svg><text x="2" y="24" text-anchor="start" font-family="monospace" font-size="16">A<tspan text-anchor="end">B</tspan></text></svg>', walked: true, sameAs: 'plain AB at root start', tolerance: 1 },
  { name: 'plain AB at root start', svg: '<svg><text x="2" y="24" text-anchor="start" font-family="monospace" font-size="16">AB</text></svg>', walked: true },
  { name: 'first Tspan end anchor chooses the root chunk anchor', svg: '<svg><text x="24" y="24" font-family="monospace" font-size="16"><tspan text-anchor="end">A</tspan>B</text></svg>', walked: true, sameAs: 'plain AB at root end', tolerance: 1 },
  { name: 'plain AB at root end', svg: '<svg><text x="24" y="24" text-anchor="end" font-family="monospace" font-size="16">AB</text></svg>', walked: true },
  { name: 'positioned Tspan end anchor matches separate positioned chunks', svg: '<svg><text x="2" y="24" text-anchor="start" font-family="monospace" font-size="16">A<tspan x="24" text-anchor="end">B</tspan></text></svg>', walked: true, sameAs: 'separate start and end anchored glyphs', tolerance: 1 },
  { name: 'separate start and end anchored glyphs', svg: '<svg><text x="2" y="24" text-anchor="start" font-family="monospace" font-size="16">A</text><text x="24" y="24" text-anchor="end" font-family="monospace" font-size="16">B</text></svg>', walked: true },
  { name: 'automatic baseline alias matches alphabetic', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20" dominant-baseline="auto">A</text></svg>', walked: true, sameAs: 'single visible ASCII glyph' },
  { name: 'alphabetic baseline alias', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20" dominant-baseline="alphabetic">A</text></svg>', walked: true, sameAs: 'automatic baseline alias matches alphabetic' },
  { name: 'two explicit position-list entries match separate text elements', svg: '<svg><text x="2 16" y="24 24" font-family="sans-serif" font-size="20">AB</text></svg>', walked: true, sameAs: 'two separately positioned glyphs', tolerance: 1 },
  { name: 'two separately positioned glyphs', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20">A</text><text x="16" y="24" font-family="sans-serif" font-size="20">B</text></svg>', walked: true },
  { name: 'percentage text coordinates match pixel coordinates', svg: '<svg><text x="6.25%" y="75%" font-family="sans-serif" font-size="20">A</text></svg>', walked: true, sameAs: 'single visible ASCII glyph' },
  { name: 'em text coordinates match pixel coordinates', svg: '<svg><text x=".1em" y="1.2em" font-family="sans-serif" font-size="20">A</text></svg>', walked: true, sameAs: 'single visible ASCII glyph' },
  { name: 'missing named family falls back to generic sans-serif', svg: '<svg><text x="2" y="24" font-family="TockTeamMissingTextFixture, sans-serif" font-size="20">A</text></svg>', walked: true, sameAs: 'single visible ASCII glyph' },
  { name: 'mixed-script text with a ligature candidate paints', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20">office AéΩ</text></svg>', walked: true },
  { name: 'letter-spaced text used as a clip matches its white glyph fill', svg: '<svg><defs><clipPath id="lettered"><text x="2" y="24" font-family="sans-serif" font-size="20" letter-spacing="2px">AA</text></clipPath></defs><rect width="32" height="32" fill="white" clip-path="url(#lettered)"/></svg>', walked: true, sameAs: 'letter-spaced white text fill' },
  { name: 'letter-spaced white text fill', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20" letter-spacing="2px" fill="white">AA</text></svg>', walked: true },
  { name: 'left clip produces the corresponding cropped glyph frame', svg: '<svg><defs><clipPath id="left"><rect x="0" y="0" width="12" height="32"/></clipPath></defs><text clip-path="url(#left)" x="2" y="24" font-family="sans-serif" font-size="20">A</text></svg>', walked: true, cropAt: 12 },
  { name: 'left mask produces the corresponding cropped glyph frame', svg: '<svg><defs><mask id="left" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="0" y="0" width="12" height="32"><rect x="0" y="0" width="12" height="32" fill="white"/></mask></defs><text mask="url(#left)" x="2" y="24" font-family="sans-serif" font-size="20">A</text></svg>', walked: true, cropAt: 12 },
  { name: 'styled Tspan paints', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20">A<tspan fill="red">B</tspan></text></svg>', walked: true },
  { name: 'middle baseline paints its visible glyph', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20" dominant-baseline="middle">A</text></svg>', walked: true },
  { name: 'uniform Tspan retains the plain glyph frame', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20"><tspan>A</tspan></text></svg>', walked: true, sameAs: 'single visible ASCII glyph' },
  { name: 'Tspan translation does not transform its glyph', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20"><tspan transform="translate(4 2)">A</tspan></text></svg>', walked: true, sameAs: 'single visible ASCII glyph' },
  { name: 'singular Tspan transform does not hide its glyph', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20"><tspan transform="scale(0)">A</tspan></text></svg>', walked: true, sameAs: 'single visible ASCII glyph' },
  { name: 'nested Tspan transforms do not establish glyph coordinate systems', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20"><tspan transform="translate(4 2)"><tspan transform="scale(0)">A</tspan></tspan></text></svg>', walked: true, sameAs: 'single visible ASCII glyph' },
  { name: 'Tspan opacity still applies when its transform is inapplicable', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20"><tspan transform="translate(4 2)" opacity=".5">A</tspan></text></svg>', walked: true, sameAs: 'direct root opacity' },
  { name: 'Text translation still transforms its complete glyph frame', svg: '<svg><text transform="translate(4 2)" x="2" y="24" font-family="sans-serif" font-size="20">A</text></svg>', walked: true, sameAs: 'equivalent translated Text coordinates' },
  { name: 'equivalent translated Text coordinates', svg: '<svg><text x="6" y="26" font-family="sans-serif" font-size="20">A</text></svg>', walked: true },
  { name: 'Tspan font relative to the same parent font retains the frame', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20"><tspan font-size="1em">A</tspan></text></svg>', walked: true, sameAs: 'single visible ASCII glyph' },
  { name: 'Tspan font size change matches separate text runs', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="12">A<tspan x="16" font-size="20">B</tspan></text></svg>', walked: true, sameAs: 'separate text runs match Tspan font size change', tolerance: 1 },
  { name: 'separate text runs match Tspan font size change', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="12">A</text><text x="16" y="24" font-family="sans-serif" font-size="20">B</text></svg>', walked: true },
  { name: 'Tspan font weight change matches separate text runs', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20">A<tspan x="16" font-weight="700">B</tspan></text></svg>', walked: true, sameAs: 'separate text runs match Tspan font weight change', tolerance: 1 },
  { name: 'separate text runs match Tspan font weight change', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20">A</text><text x="16" y="24" font-family="sans-serif" font-size="20" font-weight="700">B</text></svg>', walked: true },
  { name: 'Tspan font family change matches separate text runs', svg: '<svg><text x="2" y="24" font-family="serif" font-size="12">A<tspan x="16" font-family="monospace">B</tspan></text></svg>', walked: true, sameAs: 'separate text runs match Tspan font family change', tolerance: 1 },
  { name: 'separate text runs match Tspan font family change', svg: '<svg><text x="2" y="24" font-family="serif" font-size="12">A</text><text x="16" y="24" font-family="monospace" font-size="12">B</text></svg>', walked: true },
  { name: 'Tspan letter spacing change matches separate text runs', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="12">A<tspan x="12" letter-spacing="2px">BC</tspan></text></svg>', walked: true, sameAs: 'separate text runs match Tspan letter spacing change', tolerance: 1 },
  { name: 'separate text runs match Tspan letter spacing change', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="12">A</text><text x="12" y="24" font-family="sans-serif" font-size="12" letter-spacing="2px">BC</text></svg>', walked: true },
  { name: 'natural mixed font spans shape together without explicit positions', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="10">A<tspan font-size="16" font-weight="700">B</tspan><tspan font-family="monospace" letter-spacing="1px">CD</tspan></text></svg>', walked: true },
  { name: 'Tspan x-height coordinate uses its declaring font context', svg: '<svg><text y="24" font-family="sans-serif" font-size="20"><tspan x="1ex">A</tspan></text></svg>', walked: true, sameAs: 'direct x-height coordinate' },
  { name: 'direct x-height coordinate', svg: '<svg><text x="1ex" y="24" font-family="sans-serif" font-size="20">A</text></svg>', walked: true },
  { name: 'Tspan x coordinate overrides its inherited list slot', svg: '<svg><text x="2 10" y="24" font-family="sans-serif" font-size="20">A<tspan x="16">B</tspan></text></svg>', walked: true, sameAs: 'two explicit position-list entries match separate text elements' },
  { name: 'uniform Tspan whitespace collapses over the whole text subtree', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="12"> A<tspan>  </tspan><tspan>B </tspan></text></svg>', walked: true, sameAs: 'direct spaced text' },
  { name: 'direct spaced text', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="12">A B</text></svg>', walked: true },
  { name: 'uniform Tspan uses root opacity once', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20" opacity=".5"><tspan>A</tspan></text></svg>', walked: true, sameAs: 'direct root opacity' },
  { name: 'direct root opacity', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="20" opacity=".5">A</text></svg>', walked: true },
  { name: 'uniform stroke across mixed font Tspans matches separate text', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="12" fill="none" stroke="black" stroke-width="2">A<tspan x="16" font-family="monospace" font-size="20" font-weight="700">B</tspan></text></svg>', walked: true, sameAs: 'separate text retains the same mixed font stroke', tolerance: 1 },
  { name: 'separate text retains the same mixed font stroke', svg: '<svg><text x="2" y="24" font-family="sans-serif" font-size="12" fill="none" stroke="black" stroke-width="2">A</text><text x="16" y="24" font-family="monospace" font-size="20" font-weight="700" fill="none" stroke="black" stroke-width="2">B</text></svg>', walked: true },
  { name: 'out-of-range child reference fails strict model admission', svg: fixedSVG, read: false, walked: false, corrupt: 'child-index' },
  { name: 'oversized text model fails strict model admission', svg: fixedSVG, read: false, walked: false, corrupt: 'oversized' },
  ...baselineVectors,
  ...directionVectors,
  ...softHyphenVectors,
]
const vectors = vectorSpecs.map(vector => {
  const model = userRaycastSVGModel(`data:image/svg+xml;base64,${Buffer.from(vector.svg).toString('base64')}`)
  assert.ok(model, vector.name + ': fixed SVG normalizes to a bounded model')
  let wireModel: unknown = model
  if (vector.corrupt) {
    const copy = JSON.parse(JSON.stringify(model)) as { nodes: Array<{ kind: string; children: unknown[] }> }
    const textNode = copy.nodes.find(node => node.kind === 'text')
    assert.ok(textNode, vector.name + ': normalized model has its text node')
    if (vector.corrupt === 'child-index') textNode.children[0] = 9999
    else textNode.children[0] = 'A'.repeat(65537)
    wireModel = copy
  }
  return { ...vector, model: wireModel }
})

async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG text-render fixture exceeded its output bound')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG text-render fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

const mode = process.env.TOCKTEAM_RAYCAST_TEXT_RENDER_MODE
test('first-party SVG text produces native pixels through the Host walker', { skip: process.platform !== 'darwin' || (mode !== 'compile' && mode !== 'run'), timeout: 120_000 }, async t => {
  assert.ok(vectors.length >= 12 && vectors.length <= 224, 'fixed text corpus remains bounded and representative')
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-text-render-'))
  const root = `${temporary}.noindex`
  const temporaryIdentity = lstatSync(temporary)
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), modules = join(root, 'modules'), compilerPids: number[] = [], readerPids: number[] = []
  const ownedChildren: ChildProcess[] = []
  let workFailed = false
  try {
    const [clang, sdk] = userRaycastMacToolchain(), source = join(root, 'text-render.mm'), binary = join(root, 'text-render')
    // First-party COLRv0 font: red left rectangle and 0xFFFF foreground right
    // rectangle. No copied font data; registration lasts only in this reader.
    const fontBytes = readFileSync(new URL('./fixtures/user-raycast-svg-color-font.ttf', import.meta.url)), fontPath = join(root, 'synthetic-color.ttf')
    assert.equal(fontBytes.length, 916)
    assert.equal(createHash('sha256').update(fontBytes).digest('hex'), 'e18582c60d19ef58f1d577163c00e3b46e04d8d2a736d61ba017feb8d8f3face')
    writeFileSync(fontPath, fontBytes, { flag: 'wx', mode: 0o600 })
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), [
      '-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc',
      '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`,
      '-framework', 'Foundation', '-framework', 'CoreGraphics', '-framework', 'AppKit', '-framework', 'CoreText', source, '-o', binary,
    ], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: { PATH: '/usr/bin:/bin:/usr/sbin:/sbin', ...(process.env.HOME ? { HOME: process.env.HOME } : {}), TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    ownedChildren.push(compiler)
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `universal macOS 12 native fixture compilation failed: ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const binaryBytes = readFileSync(binary)
    assert.equal(binaryBytes.readUInt32BE(0), 0xcafebabe, 'compiler output is a universal Mach-O binary')
    assert.equal(binaryBytes.readUInt32BE(4), 2, 'compiler output contains exactly two architecture slices')
    assert.deepEqual([binaryBytes.readUInt32BE(8), binaryBytes.readUInt32BE(28)].sort(), [0x01000007, 0x0100000c], 'arm64 and x86_64 slices are present')
    t.diagnostic('compiled fixture provenance: ' + JSON.stringify({
      bytes: binaryBytes.length, sha256: createHash('sha256').update(binaryBytes).digest('hex'),
      architectures: ['arm64', 'x86_64'], minimumOS: '12.0', mode,
    }))
    if (mode === 'compile') { t.diagnostic('compile-only mode; native rendering was not run'); return }

    assert.equal(mode, 'run', 'TOCKTEAM_RAYCAST_TEXT_RENDER_MODE selects the native run')
    const input = vectors.map(({ name, model, nativeBaselineReference, nativeBaselineSize, nativeColorReference, syntheticTableFault }) => JSON.stringify({ name, model, nativeBaselineReference, nativeBaselineSize, nativeColorReference, syntheticTableFault })).join('\n') + '\n'
    assert.ok(Buffer.byteLength(input) < 512 * 1024, 'fixed model corpus input is bounded')
    const reader = spawn(binary, ['--fixed-first-party-text-render', fontPath], {
      shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'],
      env: { PATH: '/usr/bin:/bin:/usr/sbin:/sbin', ...(process.env.HOME ? { HOME: process.env.HOME } : {}), TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    ownedChildren.push(reader)
    const result = await runOwned(reader, input, 60_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `native first-party text render failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const lines = result.stdout.trimEnd().split('\n')
    assert.equal(lines.length, vectors.length, 'native fixture emits one bounded observation per fixed case')
    const actual = lines.map(line => JSON.parse(line) as Observation)
    t.diagnostic('native Host-walk observations: ' + JSON.stringify(actual))
    const byName = new Map(actual.map(row => [row.name, row]))
    assert.equal(byName.size, vectors.length, 'every observation name is unique')
    const directFont = byName.get('CoreText synthetic COLR blue foreground reference'), rectangles = byName.get('two-color rectangle font reference')
    assert.ok(directFont && rectangles, 'independent color-font and rectangle references exist before checking the Host')
    assert.equal(directFont.referenceDrawn, true); assert.equal(directFont.syntheticFontVerified, true)
    assert.deepEqual(Buffer.from(directFont.pixels, 'base64'), Buffer.from(rectangles.pixels, 'base64'), 'direct CoreText COLR foreground and intrinsic palette match their independent rectangle reference before checking the Host')
    const pixelsByName = new Map<string, Buffer>()
    for (const vector of vectors) {
      const row = byName.get(vector.name)
      assert.ok(row, vector.name + ': native observation exists')
      assert.equal(row.read, vector.read ?? true, vector.name + ': strict native reader admission')
      assert.equal(row.walked, vector.walked, vector.name + ': Host walker result')
      const isReference = vector.nativeBaselineReference !== undefined || vector.nativeColorReference !== undefined
      assert.equal(row.referenceDrawn, isReference, vector.name + ': direct CoreText reference is kept separate from the Host walker')
      assert.equal(row.glyphArgumentsBounded, true, vector.name + ': actual CoreText boundary receives only bounded glyph positions')
      assert.equal(row.nativeColorDrawn, vector.nativeColorReference !== undefined, vector.name + ': color-glyph reference path is reported separately')
      if (vector.nativeColorReference) {
        assert.ok(row.nativeColorRuns.length > 0 && row.nativeColorRuns.length <= 8, vector.name + ': actual CoreText run count is bounded')
        assert.ok(row.nativeColorRuns.reduce((total, run) => total + run.glyphIDs.length, 0) <= 16, vector.name + ': actual CoreText glyph count is bounded')
        for (const run of row.nativeColorRuns) {
          assert.equal(run.actualFontTypeVerified, true, vector.name + ': actual run font has CTFont type')
          assert.ok(run.actualFontName.length > 0 && Number.isFinite(run.actualFontSize), vector.name + ': actual font name and size are recorded')
          assert.equal(run.glyphIDs.length, run.stringIndices.length); assert.equal(run.glyphIDs.length, run.positions.length)
          assert.equal(run.glyphIDs.length, run.glyphBounds.length); assert.equal(run.glyphIDs.length, run.ordinaryPathExists.length)
        }
      }
      if (vector.syntheticTableFault) {
        assert.equal(row.syntheticFontVerified, true)
        assert.ok(row.colorTableOverrides > 0, vector.name + ': changed metadata reaches the actual native font adapter')
        assert.equal(row.nativeGlyphDraws, 0, vector.name + ': ambiguous color bounds refuse before any native glyph draw')
      }
      if (vector.syntheticFont) {
        assert.equal(row.syntheticFontVerified, true, vector.name + ': exact first-party COLR foreground font is loaded in this process')
        assert.ok(row.nativeGlyphDraws > 0, vector.name + ': actual native glyph drawing is used')
      }
      if (vector.characters) assert.deepEqual(row.characters, vector.characters, vector.name + ': actual CoreText glyph ownership')
      assert.equal(row.width, 32); assert.equal(row.height, 32); assert.equal(row.stride, 128)
      const pixels = Buffer.from(row.pixels, 'base64')
      assert.equal(pixels.length, 32 * 32 * 4, vector.name + ': private context returns exactly 32x32 RGBA')
      if (vector.intrinsicColor) assert.ok(pixels.some((value, i) => i % 4 === 1 && value > 0 && pixels[i + 2]! > 0), vector.name + ': intrinsic emoji adds green ink absent from the red and blue SVG paints')
      let observedAlpha = 0
      for (let offset = 3; offset < pixels.length; offset += 4) if (pixels[offset] !== 0) observedAlpha++
      assert.equal(observedAlpha, row.alphaPixels, vector.name + ': reported coverage matches the returned pixel buffer')
      if (vector.empty) { assert.equal(row.alphaPixels, 0, vector.name + ': declared empty frame has no covered pixels'); assert.ok(pixels.every(value => value === 0), vector.name + ': empty frame has zero RGBA') }
      else if (vector.walked || isReference) assert.ok(row.alphaPixels > 0, vector.name + ': visible SVG or direct CoreText reference paints nontransparent pixels')
      else { assert.equal(row.alphaPixels, 0); assert.ok(pixels.every((value, offset) => offset % 4 === 3 ? value === 0 : true), vector.name + ': rejected text leaves the fresh context transparent') }
      pixelsByName.set(vector.name, pixels)
    }
    for (const vector of vectors) if (vector.sameAs) {
      const actualPixels = pixelsByName.get(vector.name)!, referencePixels = pixelsByName.get(vector.sameAs)
      assert.ok(referencePixels, vector.name + ': comparison frame exists')
      if (vector.tolerance) {
        // Quartz rounds a batched outline fill and separate glyph fills by
        // one alpha unit on this fixture. Exact placement is checked with the
        // independent synthetic geometry test; allow only that per-byte step.
        for (let i=0;i<actualPixels.length;++i) assert.ok(Math.abs(actualPixels[i]! - referencePixels[i]!)<=vector.tolerance,
          `${vector.name}: byte ${i} remains within ${vector.tolerance} rounding unit`)
        assert.equal(byName.get(vector.name)!.alphaPixels,byName.get(vector.sameAs)!.alphaPixels)
      } else assert.deepEqual(actualPixels, referencePixels, `${vector.name}: equivalent SVG inputs produce identical full pixel frames`)
    }
    for (const vector of vectors) if (vector.sameAlphaAs) {
      const pixels = pixelsByName.get(vector.name)!, reference = pixelsByName.get(vector.sameAlphaAs)
      assert.ok(reference, vector.name + ': full-chunk alpha reference exists')
      for (let i = 3; i < pixels.length; i += 4) assert.ok(Math.abs(pixels[i]! - reference[i]!) <= 1, vector.name + ': alpha outline remains within one rounding unit')
    }
    for (const vector of vectors) if (vector.luminanceOf) {
      const pixels = pixelsByName.get(vector.name)!, reference = pixelsByName.get(vector.luminanceOf)
      assert.ok(reference, vector.name + ': direct color reference exists')
      for (let i = 0; i < pixels.length; i += 4) {
        const coverage = Math.round(.2126 * reference[i]! + .7152 * reference[i + 1]! + .0722 * reference[i + 2]!)
        assert.ok(Math.abs(pixels[i + 3]! - coverage) <= 1, vector.name + ': sRGB palette luminance times alpha matches at pixel ' + i / 4)
        assert.equal(pixels[i], pixels[i + 3], vector.name + ': red mask target remains premultiplied')
        assert.equal(pixels[i + 1], 0); assert.equal(pixels[i + 2], 0)
      }
    }
    for (const vector of vectors) if (vector.rotatedOf) {
      const pixels = pixelsByName.get(vector.name)!, reference = pixelsByName.get(vector.rotatedOf)
      assert.ok(reference, vector.name + ': direct color reference exists')
      // Bitmap rows run top to bottom, as do SVG coordinates.
      for (let y = 0; y < 32; ++y) for (let x = 0; x < 32; ++x) {
        const source = 4 * (y * 32 + x), target = 4 * (x * 32 + 31 - y)
        assert.deepEqual(pixels.subarray(target, target + 4), reference.subarray(source, source + 4), vector.name + ': exact quarter-turn pixel ' + x + ',' + y)
      }
    }
    for (const vector of vectors) for (const referenceName of vector.differentFrom ?? []) {
      const pixels = pixelsByName.get(vector.name)!, reference = pixelsByName.get(referenceName)
      assert.ok(reference, vector.name + ': distinct reference frame exists')
      assert.notDeepEqual(pixels, reference, vector.name + ': exploratory mask or paint frame differs from ' + referenceName)
    }
    for (const vector of vectors) for (const color of vector.paintChannels ?? []) {
      const pixels = pixelsByName.get(vector.name)!, channel = color === 'red' ? 0 : 2
      assert.ok(pixels.some((value, i) => i % 4 === channel && value > 0 && pixels[i - channel + 3]! > 0 && pixels[i - channel + (color === 'red' ? 2 : 0)] === 0), vector.name + ': ' + color + ' paint appears')
    }
    const baseline = pixelsByName.get('single visible ASCII glyph')!
    for (const vector of vectors) if (vector.cropAt !== undefined) {
      const cropped = pixelsByName.get(vector.name)!, edge = vector.cropAt
      let retained = 0, removed = 0
      for (let y = 0; y < 32; ++y) for (let x = 0; x < 32; ++x) {
        const offset = (y * 32 + x) * 4
        if (x < edge - 1) {
          assert.deepEqual(cropped.subarray(offset, offset + 4), baseline.subarray(offset, offset + 4), `${vector.name}: unaffected interior pixel ${x},${y}`)
          if (cropped[offset + 3]) retained++
        } else if (x > edge + 1) {
          assert.equal(cropped[offset + 3], 0, `${vector.name}: outside pixel ${x},${y}`)
          if (baseline[offset + 3]) removed++
        }
      }
      assert.ok(retained > 0, vector.name + ': clipped region retains glyph coverage')
      assert.ok(removed > 0, vector.name + ': crop removes glyph coverage present in the un-clipped reference')
    }
    const baselineReferenceCases=vectors.filter(vector => vector.nativeBaselineReference!==undefined).length
    const colorReferenceCases=vectors.filter(vector => vector.nativeColorReference!==undefined).length
    const hostCases=vectors.length-baselineReferenceCases-colorReferenceCases
    assert.equal(baselineReferenceCases,11,'existing direct CoreText A baseline references remain distinct')
    assert.equal(colorReferenceCases,4,'three emoji references and one first-party COLR reference are selected')
    t.diagnostic(`selected opt-in run completed: ${hostCases} fixed SVG cases through strict reader, Walk::walk and fresh TextNative services; ${baselineReferenceCases} direct CoreText A baseline references and ${colorReferenceCases} bounded color-glyph reference; no Draw::render call`)
  } catch (error) { workFailed = true; throw error } finally {
    const retired = ownedChildren.every(child => hasOwnedChildRetired(child, { group: true }))
    if (!retired) {
      t.diagnostic(`retained private root ${root}: owned process-group retirement remains unproved`)
      if (!workFailed) throw Error('Native fixture retirement remains unproved; private root retained')
    } else {
      const after = lstatSync(root)
      assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
      assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
      assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
      assert.equal(after.uid, identity.uid); assert.equal(after.uid, process.getuid?.())
      assert.equal(after.mode, identity.mode); assert.equal(after.mode & 0o777, 0o700)
      assert.equal(realpathSync(root), root)
      rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
      assert.ok(temporaryIdentity.isDirectory() && !temporaryIdentity.isSymbolicLink())
      t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
    }
  }
})
