// Opt-in fixed first-party background SVG stroke pixels.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import type { ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { userRaycastSVGModel } from '../src/user-raycast-svg-model.ts'
// @ts-expect-error First-party macOS compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
import { spawnOwnedChild as spawn, stopOwnedChild, hasOwnedChildRetired } from '../src/user-raycast-process.ts'

// Independent straight-corner reference uses three rectangles. SVG arcs at
// zero curvature retains the clipped-miter corner, here below its limit.
const reuseCases = [
  { name: 'reused stroke explicitly inherits fixed width', attribute: 'inherit', fixed: true },
  { name: 'reused stroke keeps ordinary width by default', attribute: '', fixed: false },
  { name: 'reused stroke can override fixed width with none', attribute: 'none', fixed: false },
].map(({ name, attribute, fixed }) => {
  const shape = (effect: string) => `<line x1="4" y1="8" x2="12" y2="8" stroke="red" stroke-width="2"${effect ? ` vector-effect="${effect}"` : ''}/>`
  const definition=shape(attribute).replace('<line ', '<line id="shape" ')
  const svg=`<svg><defs>${definition}</defs><use href="#shape" transform="scale(2)" vector-effect="non-scaling-stroke"/></svg>`
  const direct = `<svg><g transform="scale(2)">${shape(fixed ? 'non-scaling-stroke' : 'none')}</g></svg>`
  const model = (xml: string) => userRaycastSVGModel('data:image/svg+xml;base64,' + Buffer.from(xml).toString('base64'))
  const parsed = model(svg), reference = model(direct); assert.ok(parsed && reference)
  return { name, model: parsed, reference }
})

const nativeSource = String.raw`#import <Foundation/Foundation.h>
#import <AppKit/AppKit.h>
#import <CoreGraphics/CoreGraphics.h>
#include "user-raycast-menu-svg-draw.h"
#include <array>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <iostream>
#include <string>
#include <vector>
using namespace UserRaycastMenuSVGDraw;
using Matrix=UserRaycastMenuSVGGeometry::Matrix;
using Paint=UserRaycastMenuSVGGradient::Paint;
using Primitive=UserRaycastMenuSVGPrimitives::Primitive;
using Stroke=UserRaycastMenuSVGPaint::Stroke;
using Kind=UserRaycastMenuSVGPrimitives::Kind;
static NSArray *cmd(NSUInteger op,double x=0,double y=0) { return op==3 ? @[@3] : @[@(op),@(x),@(y)]; }
static Primitive path(std::initializer_list<NSArray *> commands) {
  Primitive p; p.kind=Kind::Path; p.path=[NSArray arrayWithObjects:commands.begin() count:commands.size()]; return p;
}
static Paint solid(double r,double g,double b,double a) {
  Paint p; p.kind=UserRaycastMenuSVGGradient::Kind::Solid; p.color={false,{r,g,b,a}}; return p;
}
static Paint none() { Paint p; p.kind=UserRaycastMenuSVGGradient::Kind::None; return p; }
static Paint gradient() {
  Paint p; p.kind=UserRaycastMenuSVGGradient::Kind::Linear;
  p.geometry={0,0,32,0,0}; p.matrix={1,0,0,1,3,0};
  p.stops={{0,{1,0,0,1}},{1,{0,0,1,1}}}; return p;
}
static Stroke metrics(unsigned cap=0,bool fixed=false,const std::vector<double>& dashes={}) {
  Stroke m{4,0,4,cap,4,dashes}; m.nonScaling=fixed;
  m.space.path={1,0,0,1,0,0}; m.space.output={1,0,0,1,0,0}; return m;
}
struct Frame {
  Owned<CGColorSpaceRef> color{nullptr}; Owned<CGContextRef> context{nullptr};
  Frame()=default; Frame(const Frame&)=delete; Frame& operator=(const Frame&)=delete;
  Frame(Frame&& other):color(other.color.value),context(other.context.value) { other.color.value=nullptr; other.context.value=nullptr; }
};
static Frame surface(size_t side) {
  Frame f; f.color.value=CGColorSpaceCreateWithName(kCGColorSpaceSRGB); if(!f.color.value) return f;
  f.context.value=CGBitmapContextCreate(nullptr,side,side,8,side*4,f.color.value,kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Big);
  if(!f.context.value) return f;
  CGContextClearRect(f.context.value,CGRectMake(0,0,side,side));
  return f;
}
static NSData *snapshot(CGContextRef context,size_t side) {
  Owned<CGImageRef> image(CGBitmapContextCreateImage(context)); if(!image.value) return nil;
  Owned<CFDataRef> data(CGDataProviderCopyData(CGImageGetDataProvider(image.value)));
  if(!data.value || CFDataGetLength(data.value)!=CFIndex(side*side*4)) return nil;
  return [NSData dataWithBytes:CFDataGetBytePtr(data.value) length:side*side*4];
}
static NSData *reduce8(NSData *hi) {
  if(!hi || hi.length!=256*256) return nil;
  NSMutableData *out=[NSMutableData dataWithLength:32*32];
  const auto *src=(const uint8_t *)hi.bytes; auto *dst=(uint8_t *)out.mutableBytes;
  for(size_t y=0;y<32;++y) for(size_t x=0;x<32;++x) {
    unsigned sum=0;
    for(size_t dy=0;dy<8;++dy) for(size_t dx=0;dx<8;++dx) sum+=src[(y*8+dy)*256+x*8+dx];
    dst[y*32+x]=uint8_t((sum+32)/64);
  }
  return out;
}
static NSData *rightAngleReference() {
  Owned<CGColorSpaceRef> gray(CGColorSpaceCreateDeviceGray()); if(!gray.value) return nil;
  Owned<CGContextRef> context(CGBitmapContextCreate(nullptr,256,256,8,256,gray.value,kCGImageAlphaNone)); if(!context.value) return nil;
  CGContextSetAllowsAntialiasing(context.value,false); CGContextSetShouldAntialias(context.value,false);
  CGContextSetGrayFillColor(context.value,0,1); CGContextFillRect(context.value,CGRectMake(0,0,256,256));
  CGContextScaleCTM(context.value,8,8); CGContextSetGrayFillColor(context.value,1,1);
  // Path is M(4,8) L(16,8) L(16,22), width 4. Explicit rectangles are
  // [4,6,12,4] and [14,8,4,14]; the outside miter is [16,6,2,2].
  CGContextFillRect(context.value,CGRectMake(4,6,12,4));
  CGContextFillRect(context.value,CGRectMake(14,8,4,14));
  CGContextFillRect(context.value,CGRectMake(16,6,2,2));
  CGContextFlush(context.value);
  const auto *bytes=static_cast<const uint8_t *>(CGBitmapContextGetData(context.value));
  if(!bytes || CGBitmapContextGetBytesPerRow(context.value)!=256) return nil;
  NSData *high=[NSData dataWithBytes:bytes length:256*256]; return reduce8(high);
}
static NSData *actual(Primitive primitive,Stroke m,Paint stroke,Matrix full,
                      bool grouped=false,std::optional<UserRaycastMenuSVGWalk::Clip> clip={}) {
  auto f=surface(32); if(!f.context.value) return nil;
  Sink sink{f.context.value,f.color.value}; UserRaycastMenuSVGWalk::Budget budget;
  if(grouped && !sink.push(clip,0.5)) return nil;
  bool ok=sink.paint(primitive,full,none(),stroke,m,false,budget);
  if(grouped) sink.pop(true);
  if(!ok) return nil;
  return snapshot(f.context.value,32);
}
static NSArray *sample(NSData *rgba,std::initializer_list<std::array<size_t,2>> points) {
  NSMutableArray *out=[NSMutableArray array]; if(!rgba || rgba.length!=4096) return out;
  const auto *p=(const uint8_t *)rgba.bytes;
  // Sample in Quartz's bottom-left device basis; provider rows are top-first.
  for(auto xy:points) { size_t i=((31-xy[1])*32+xy[0])*4; [out addObject:@[@(xy[0]),@(xy[1]),@(p[i]),@(p[i+1]),@(p[i+2]),@(p[i+3])]]; }
  return out;
}
static NSDictionary *row(NSString *name,NSData *pixels,NSArray *samples,BOOL matched=NO) {
  return @{ @"name":name, @"ok":@(pixels!=nil), @"pixels":pixels ? [pixels base64EncodedStringWithOptions:0] : @"",
    @"samples":samples ?: @[], @"referenceMatched":@(matched) };
}
using Poly=std::vector<std::array<double,2>>;
static const Poly caseZero={{2,3},{7,3},{7,7},{2,7}};
static CGMutablePathRef pathFor(const Poly& p) {
  auto result=CGPathCreateMutable(); if(!result || p.empty()) return result;
  CGPathMoveToPoint(result,nullptr,p[0][0],p[0][1]);
  for(size_t i=1;i<p.size();++i) CGPathAddLineToPoint(result,nullptr,p[i][0],p[i][1]);
  CGPathCloseSubpath(result); return result;
}
#include <stdexcept>

static UserRaycastMenuSVGPaint::Stroke coverageMetrics(double width,unsigned cap,unsigned join,
    UserRaycastMenuSVGGeometry::Matrix output={1,0,0,1,0,0}) {
  UserRaycastMenuSVGPaint::Stroke value{width,0,4,cap,join,{}};
  value.space.output=output; return value;
}
static size_t observedElements(CGPathRef path) {
  struct Count { size_t n=0; } count;
  CGPathApply(path,&count,[](void *info,const CGPathElement *) { ++static_cast<Count *>(info)->n; });
  return count.n;
}
static NSData *snapshot(CGImageRef image) {
  if (!image || CGImageGetWidth(image)!=32 || CGImageGetHeight(image)!=32
    || CGImageGetBytesPerRow(image)!=32 || CGImageGetBitsPerPixel(image)!=8
    || CGImageGetAlphaInfo(image)!=kCGImageAlphaNone) return nil;
  UserRaycastMenuSVGDraw::Owned<CFDataRef> data(CGDataProviderCopyData(CGImageGetDataProvider(image)));
  if (!data.value || CFDataGetLength(data.value)!=1024) return nil;
  return [NSData dataWithBytes:CFDataGetBytePtr(data.value) length:1024];
}
static bool allZero(NSData *data) {
  if (!data || data.length!=1024) return false;
  const auto *bytes=(const uint8_t *)data.bytes;
  for (size_t i=0;i<1024;++i) if (bytes[i]!=0) return false;
  return true;
}
static NSDictionary *arcsCoverageCase(const char *name,CGPathRef input,
    UserRaycastMenuSVGPaint::Stroke metrics,size_t commandSeed=0,size_t layerSeed=0,size_t pixelSeed=1024) {
  namespace Draw=UserRaycastMenuSVGDraw;
  UserRaycastMenuSVGWalk::Budget budget;
  budget.commands=commandSeed; budget.offscreen=layerSeed; budget.pixels=pixelSeed;
  Draw::Owned<CGImageRef> image(Draw::copyArcsCoverage(input,metrics,budget));
  NSData *bytes=snapshot(image.value);
  bool nonzero=false;
  if (bytes) {
    const auto *data=(const uint8_t *)bytes.bytes;
    for (size_t i=0;i<1024;++i) nonzero=nonzero || data[i]!=0;
  }
  return @{
    @"name":[NSString stringWithUTF8String:name], @"image":@(image.value!=nullptr),
    @"snapshot":bytes ? [bytes base64EncodedStringWithOptions:0] : NSNull.null,
    @"zero":@(bytes ? allZero(bytes) : false), @"nonzero":@(nonzero),
    @"commands":@(budget.commands), @"layers":@(budget.offscreen), @"pixels":@(budget.pixels)
  };
}
static NSArray *arcsCoverageBoundaries() {
  using Matrix=UserRaycastMenuSVGGeometry::Matrix;
  namespace Draw=UserRaycastMenuSVGDraw;
  constexpr size_t commandLimit=32768,layerLimit=128,pixelLimit=1024*1024,pixelCost=66560;
  Draw::Owned<CGMutablePathRef> empty(CGPathCreateMutable()); if (!empty.value) return @[];
  auto noCaps=coverageMetrics(2,0,4);
  auto invalidWidth=coverageMetrics(0,0,4);
  auto invalidCap=coverageMetrics(2,3,4);
  auto invalidJoin=coverageMetrics(2,0,3);
  auto badMatrix=coverageMetrics(2,0,4,Matrix{1e9,0,0,1,0,0});
  auto dotted=coverageMetrics(2,1,4); dotted.capDots.push_back({16,16});
  // A round point-cap costs 16 for the two source slots/contour/plan,
  // 20 while addArcsSupplements scans its ten native elements, and 20 for
  // inspection+copy by the nonzero-fill operand callback: 56 total.
  constexpr size_t pointDotCommands=56;
  return @[
    arcsCoverageCase("null-input",nullptr,noCaps),
    arcsCoverageCase("wrong-join",empty.value,invalidJoin),
    arcsCoverageCase("invalid-width",empty.value,invalidWidth),
    arcsCoverageCase("invalid-cap",empty.value,invalidCap),
    arcsCoverageCase("invalid-matrix",empty.value,badMatrix),
    arcsCoverageCase("empty-black-snapshot",empty.value,noCaps),
    arcsCoverageCase("layers-exact",empty.value,noCaps,0,layerLimit-2,1024),
    arcsCoverageCase("layers-one-short",empty.value,noCaps,0,layerLimit-1,1024),
    arcsCoverageCase("pixels-exact",empty.value,noCaps,0,0,pixelLimit-pixelCost),
    arcsCoverageCase("pixels-one-short",empty.value,noCaps,0,0,pixelLimit-pixelCost+1),
    arcsCoverageCase("pixel-budget-exhausted",empty.value,noCaps,0,0,pixelLimit-1),
    arcsCoverageCase("dot-commands-exact",empty.value,dotted,commandLimit-pointDotCommands),
    arcsCoverageCase("dot-commands-one-short",empty.value,dotted,commandLimit-pointDotCommands+1),
    arcsCoverageCase("dot-snapshot",empty.value,dotted)
  ];
}

// Supplement splitter / winding-orientation experiment. It reuses the exact
// first Case 0 rectangle twice, reversing its second contour. The splitter
// must call add once per complete contour; the real coverage helper then ORs
// those separate nonzero fills. Baseline and repeated masks must match.
struct SupplementObservation {
  size_t calls=0; std::vector<size_t> elements,moves,closes; std::vector<double> signedAreas;
  std::array<double,2> start{},previous{}; double area=0;
};
static void measureSimpleContour(void *info,const CGPathElement *element) {
  auto& out=*static_cast<SupplementObservation *>(info);
  if (element->type==kCGPathElementMoveToPoint) {
    out.elements.push_back(1); out.signedAreas.push_back(0); out.area=0;
    out.moves.push_back(1); out.closes.push_back(0);
    out.start={element->points[0].x,element->points[0].y}; out.previous=out.start; return;
  }
  if (element->type==kCGPathElementAddLineToPoint) {
    ++out.elements.back();
    std::array<double,2> next{element->points[0].x,element->points[0].y};
    out.area+=out.previous[0]*next[1]-next[0]*out.previous[1]; out.previous=next;
  }
  if (element->type==kCGPathElementCloseSubpath) {
    ++out.elements.back(); out.area+=out.previous[0]*out.start[1]-out.start[0]*out.previous[1];
    out.closes.back()=1; out.signedAreas.back()=out.area*.5;
  }
}
static CGMutablePathRef oppositeCaseZeroContours(const Poly& source) {
  CGMutablePathRef result=CGPathCreateMutable(); if (!result || source.size()<3) return result;
  auto append=[&](bool reverse) {
    size_t first=reverse ? source.size()-1 : 0;
    CGPathMoveToPoint(result,nullptr,source[first][0],source[first][1]);
    for (size_t step=1;step<source.size();++step) {
      size_t index=reverse ? source.size()-1-step : step;
      CGPathAddLineToPoint(result,nullptr,source[index][0],source[index][1]);
    }
    CGPathCloseSubpath(result);
  };
  append(false); append(true); return result;
}
static NSDictionary *observeSplitAndUnion() {
  namespace Draw=UserRaycastMenuSVGDraw;
  Draw::Owned<CGMutablePathRef> compound(oppositeCaseZeroContours(caseZero));
  Draw::Owned<CGMutablePathRef> single(pathFor(caseZero));
  if (!compound.value || !single.value) return @{@"error":@"fixed path allocation"};
  UserRaycastMenuSVGWalk::Budget unionBudget,referenceBudget,splitBudget;
  SupplementObservation observed;
  auto observeAdd=[&](CGPathRef part) {
    ++observed.calls;
    size_t before=observed.elements.size();
    CGPathApply(part,&observed,measureSimpleContour);
    if (observed.elements.size()!=before+1) return false;
    return true;
  };
  bool splitOK=UserRaycastMenuSVGDraw::addArcsSupplements(compound.value,splitBudget,observeAdd);
  Draw::Owned<CGImageRef> unionImage(Draw::copyStrokeCoverage({1,0,0,1,0,0},unionBudget,[&](auto add) {
    return UserRaycastMenuSVGDraw::addArcsSupplements(compound.value,unionBudget,add);
  }));
  Draw::Owned<CGImageRef> referenceImage(Draw::copyStrokeCoverage({1,0,0,1,0,0},referenceBudget,[&](auto add) {
    return add(single.value);
  }));
  NSData *unionBytes=snapshot(unionImage.value),*referenceBytes=snapshot(referenceImage.value);
  NSMutableArray *elementCounts=[NSMutableArray array];
  NSMutableArray *areas=[NSMutableArray array];
  NSMutableArray *moveCounts=[NSMutableArray array],*closeCounts=[NSMutableArray array];
  for (size_t value:observed.elements) [elementCounts addObject:@(value)];
  for (double value:observed.signedAreas) [areas addObject:@(value)];
  for (size_t value:observed.moves) [moveCounts addObject:@(value)];
  for (size_t value:observed.closes) [closeCounts addObject:@(value)];
  return @{
    @"splitOK":@(splitOK), @"addCalls":@(observed.calls), @"elementCounts":elementCounts,
    @"signedAreas":areas, @"moveCounts":moveCounts, @"closeCounts":closeCounts, @"splitCommands":@(splitBudget.commands),
    @"union":unionBytes ? [unionBytes base64EncodedStringWithOptions:0] : NSNull.null,
    @"reference":referenceBytes ? [referenceBytes base64EncodedStringWithOptions:0] : NSNull.null
  };
}
enum class SplitFailure { OpenTail, NestedMove, Quadratic, AddFalse, AddThrows };
static CGMutablePathRef supplementFailurePath(SplitFailure kind,const Poly& polygon) {
  CGMutablePathRef path=CGPathCreateMutable(); if (!path || polygon.size()<3) return path;
  CGPathMoveToPoint(path,nullptr,polygon[0][0],polygon[0][1]);
  if (kind==SplitFailure::NestedMove) { CGPathAddLineToPoint(path,nullptr,polygon[1][0],polygon[1][1]); CGPathMoveToPoint(path,nullptr,polygon[2][0],polygon[2][1]); }
  if (kind==SplitFailure::Quadratic) CGPathAddQuadCurveToPoint(path,nullptr,polygon[1][0],polygon[1][1],polygon[2][0],polygon[2][1]);
  else if (kind==SplitFailure::NestedMove || kind==SplitFailure::OpenTail) CGPathAddLineToPoint(path,nullptr,polygon[1][0],polygon[1][1]);
  else for (size_t i=1;i<polygon.size();++i) CGPathAddLineToPoint(path,nullptr,polygon[i][0],polygon[i][1]);
  if (kind!=SplitFailure::OpenTail) CGPathCloseSubpath(path);
  return path;
}
static NSDictionary *observeSupplementFailure(const char *name,SplitFailure kind,const Poly& polygon) {
  namespace Draw=UserRaycastMenuSVGDraw;
  Draw::Owned<CGMutablePathRef> input(supplementFailurePath(kind,polygon));
  if (!input.value) return @{@"name":@"fixed path allocation"};
  UserRaycastMenuSVGWalk::Budget budget; size_t calls=0;
  auto add=[&](CGPathRef) -> bool {
    ++calls;
    if (kind==SplitFailure::AddThrows) throw std::runtime_error("fixed add callback failure");
    return kind!=SplitFailure::AddFalse;
  };
  bool result=Draw::addArcsSupplements(input.value,budget,add);
  return @{@"name":[NSString stringWithUTF8String:name],@"result":@(result),
    @"calls":@(calls),@"commands":@(budget.commands)};
}
static NSArray *supplementFailures() {
  const Poly& rect=caseZero;
  return @[
    observeSupplementFailure("supplement-open-tail",SplitFailure::OpenTail,rect),
    observeSupplementFailure("supplement-nested-move",SplitFailure::NestedMove,rect),
    observeSupplementFailure("supplement-quadratic",SplitFailure::Quadratic,rect),
    observeSupplementFailure("supplement-add-false",SplitFailure::AddFalse,rect),
    observeSupplementFailure("supplement-add-throws",SplitFailure::AddThrows,rect)
  ];
}

// Directly exercise ArcsBuilder.finish's one-shot cap-dot behavior. No path is
// published; the snapshot is a count and supplement-path element count only.
static NSDictionary *oneShotCapDot() {
  UserRaycastMenuSVGWalk::Budget budget;
  auto metrics=coverageMetrics(2,1,4); metrics.capDots.push_back({16,16});
  UserRaycastMenuSVGDraw::ArcsBuilder builder{metrics,budget};
  bool first=builder.finish(metrics);
  size_t firstCommands=budget.commands,firstElements=observedElements(builder.supplements.value);
  bool second=builder.finish(metrics);
  size_t secondElements=observedElements(builder.supplements.value);
  return @{
    @"first":@(first), @"second":@(second), @"commandsAfterFirst":@(firstCommands),
    @"commandsAfterSecond":@(budget.commands), @"elementsAfterFirst":@(firstElements),
    @"elementsAfterSecond":@(secondElements)
  };
}

static void linearReference(void *,const CGFloat *input,CGFloat *output) {
  output[0]=1-input[0]; output[1]=0; output[2]=input[0]; output[3]=1;
}
static NSData *fixedGradientReference() {
  auto f=surface(32); if(!f.context.value) return nil;
  const CGFloat domain[]={0,1},range[]={0,1,0,1,0,1,0,1};
  const CGFunctionCallbacks callbacks={0,linearReference,nullptr};
  Owned<CGFunctionRef> function(CGFunctionCreate(nullptr,1,domain,4,range,&callbacks));
  if(!function.value) return nil;
  // Independently mapped endpoints: output * H * G sends (0,0)->(21,28),
  // (32,0)->(-11,28). No adapter or concatenated transform is used here.
  Owned<CGShadingRef> shading(CGShadingCreateAxial(f.color.value,CGPointMake(21,28),CGPointMake(-11,28),function.value,true,true));
  if(!shading.value) return nil; CGContextDrawShading(f.context.value,shading.value);
  return snapshot(f.context.value,32);
}
int main(int argc,char **argv) {
  if(argc!=2 || std::strcmp(argv[1],"--fixed-arcs-sink-coverage")!=0) return 64;
  @autoreleasepool {
    std::vector<NSDictionary *> rows;
    auto corner=path({cmd(0,4,8),cmd(1,16,8),cmd(1,16,22)});
    auto base=metrics(); base.width=4; base.join=4;
    NSData *right=actual(corner,base,solid(0.2,0.7,0.3,1),{1,0,0,1,0,0});
    NSData *reference=rightAngleReference();
    // Compare geometry using the independently authored binary union. The
    // color channel is constant, so coverage equality is exact for interior
    // and antialiased edge samples alike.
    BOOL matched=right && reference && right.length==4096 && reference.length==1024;
    if(matched) { const auto *a=(const uint8_t *)right.bytes,*b=(const uint8_t *)reference.bytes;
      for(size_t i=0;i<1024 && matched;++i) matched=(a[4*i+3]==b[i]);
    }
    NSMutableDictionary *first=[row(@"orthogonal corner equals independent rectangle-union reference",right,
      sample(right,{{6,8},{15,8},{16,10},{10,7},{3,8}}),matched) mutableCopy];
    first[@"boundaries"]=arcsCoverageBoundaries(); first[@"split"]=observeSplitAndUnion();
    first[@"failures"]=supplementFailures(); first[@"finish"]=oneShotCapDot();
    rows.push_back(first);

    // A translucent stroke at the shared corner is painted once: a fully covered sample remains alpha 128,
    // not the ~192 result from two overlapping source-over strokes.
    auto alpha=actual(corner,base,solid(0.8,0.2,0.1,0.5),{1,0,0,1,0,0});
    rows.push_back(row(@"translucent joined overlap is painted once",alpha,sample(alpha,{{16,8},{12,8},{16,14},{3,8}})));

    // Clip and opacity are parent Sink state. The clipped joined stroke must
    // remain inside x=0..16, while a center sample receives group alpha once.
    UserRaycastMenuSVGWalk::Clip crop; crop.box={0,0,16,32}; crop.matrix={1,0,0,1,0,0};
    auto clipped=actual(corner,base,solid(1,0,0,1),{1,0,0,1,0,0},true,crop);
    rows.push_back(row(@"joined opacity and clip are applied around the single outline",clipped,
      sample(clipped,{{14,8},{15,8},{16,8},{17,8}})));

    auto multiplied=actual(corner,base,solid(1,0,0,0.5),{1,0,0,1,0,0},true,crop);
    rows.push_back(row(@"stroke and group alpha multiply once",multiplied,sample(multiplied,{{14,8},{16,8}})));
    auto mixed=base; mixed.cap=1; mixed.capDots={{16,8},{26,26}};
    auto capped=actual(corner,mixed,solid(1,0,0,0.5),{1,0,0,1,0,0});
    rows.push_back(row(@"mixed point caps share the stroke union",capped,sample(capped,{{16,8},{26,26},{29,29}})));
    {
      auto f=surface(32); Sink sink{f.context.value,f.color.value}; UserRaycastMenuSVGWalk::Budget budget;
      bool reserved=budget.layer() && budget.layer() && budget.layer();
      auto target=Primitive{}; target.kind=Kind::Rectangle; target.values={0,0,32,32,0,0};
      auto targetMetrics=base; targetMetrics.width=0;
      bool ok=reserved && f.context.value && sink.masked([&](auto& coverage) {
        return coverage.paint(corner,{1,0,0,1,0,0},none(),solid(1,1,1,1),base,false,budget);
      },[&](auto& content) {
        return content.paint(target,{1,0,0,1,0,0},solid(1,0,0,0.5),none(),targetMetrics,false,budget);
      });
      NSData *pixels=ok ? snapshot(f.context.value,32) : nil;
      rows.push_back(row(@"curved stroke supplies mask coverage",pixels,sample(pixels,{{16,8},{3,8}})));
    }

    // Fixed-width case: F=H then S (root viewport output), with reflection
    // and translation. Gradient paint has its own nonidentity translation G.
    // The asymmetric stroke guards bitmap/clip-mask orientation and fixed
    // width after vertical compression; direct device-space shading below
    // independently checks the complete gradient transform order.
    auto fixed=metrics(0,true); fixed.width=3;
    fixed.space.path={-1,0,0,0.5,24,4}; fixed.space.output={1,0,0,-1,0,32};
    Matrix fixedFull=UserRaycastMenuSVGGeometry::multiply(fixed.space.output,fixed.space.path).value();
    auto asym=path({cmd(0,4,8),cmd(1,16,8),cmd(1,16,22)});
    auto mapped=actual(asym,fixed,gradient(),fixedFull);
    NSMutableDictionary *mappedRow=[row(@"fixed-width reflected path keeps user gradient matrix",mapped,
      sample(mapped,{{8,20},{24,16},{8,28},{16,22},{16,24}})) mutableCopy];
    NSData *gradientReference=fixedGradientReference();
    mappedRow[@"gradientReference"]=gradientReference ? [gradientReference base64EncodedStringWithOptions:0] : @"";
    rows.push_back(mappedRow);

    // Exact cubic normalization of Q(11,4) from (4,20) to (18,20).
    auto q=path({cmd(0,4,20),@[@2,@(26.0/3),@(28.0/3),@(40.0/3),@(28.0/3),@18,@20],cmd(1,24,20)});
    auto cubic=path({cmd(0,3,20),@[@2,@5,@3,@9,@3,@12,@10],cmd(1,24,10)});
    auto closed=path({cmd(0,5,5),cmd(1,22,5),cmd(1,16,22),cmd(3)});
    for(auto item : std::array<std::pair<NSString *,Primitive>,3>{{
      {@"quadratic arc join stays covered",q},{@"cubic arc join stays covered",cubic},{@"closed arc contour stays covered",closed}}}) {
      auto p=actual(item.second,base,solid(0.1,0.3,0.9,1),{1,0,0,1,0,0});
      rows.push_back(row(item.first,p,sample(p,{{8,8},{12,12},{16,16},{3,3},{29,29}})));
    }
    auto dashed=metrics(0,false,{4,3}); dashed.width=3; dashed.phase=1; dashed.join=4;
    auto dash=actual(corner,dashed,solid(0.9,0.4,0.1,1),{1,0,0,1,0,0});
    rows.push_back(row(@"dashed arc corner retains selected on-run coverage",dash,sample(dash,{{5,8},{10,8},{16,10},{16,18},{25,8}})));
    auto round=metrics(1); round.join=4; round.width=4;
    auto roundPixels=actual(corner,round,solid(0.2,0.6,0.2,1),{1,0,0,1,0,0});
    rows.push_back(row(@"round-cap arc stroke retains its endpoints",roundPixels,sample(roundPixels,{{4,8},{16,22},{2,8},{16,24}})));
    auto square=metrics(2); square.join=4; square.width=4;
    auto squarePixels=actual(corner,square,solid(0.2,0.6,0.2,1),{1,0,0,1,0,0});
    rows.push_back(row(@"square-cap arc stroke retains its endpoints",squarePixels,sample(squarePixels,{{3,8},{16,23},{1,8},{16,25}})));

    NSData *fixedModels=[[NSData alloc] initWithBase64EncodedString:@"${Buffer.from(JSON.stringify(reuseCases)).toString('base64')}" options:0];
    NSArray *models=[NSJSONSerialization JSONObjectWithData:fixedModels options:0 error:nil];
    auto fromModel=[&](NSDictionary *data) -> NSData * {
      auto model=UserRaycastMenuSVG::read([NSJSONSerialization dataWithJSONObject:data options:0 error:nil]);
      if(!model) return nil; auto f=surface(32); if(!f.context.value) return nil;
      Sink sink{f.context.value,f.color.value};
      // No ex, text or image nodes: the default empty font provider is enough.
      if(!UserRaycastMenuSVGWalk::walk(*model,sink)) return nil;
      return snapshot(f.context.value,32);
    };
    for(NSDictionary *item:models) {
      NSData *pixels=fromModel(item[@"model"]),*reference=fromModel(item[@"reference"]);
      NSMutableDictionary *result=[row(item[@"name"],pixels,sample(pixels,{{12,14},{12,16},{12,19}})) mutableCopy];
      result[@"referencePixels"]=reference ? [reference base64EncodedStringWithOptions:0] : @""; rows.push_back(result);
    }

    for(NSDictionary *item:rows) { NSData *json=[NSJSONSerialization dataWithJSONObject:item options:0 error:nil]; if(!json) return 65;
      std::cout.write((const char *)json.bytes,json.length); std::cout << '\n'; }
  }
  return 0;
}`

const assertArcsCoverageBoundaries = (rows: Array<{
  name: string; image: boolean; snapshot: string | null; zero: boolean; nonzero: boolean;
  commands: number; layers: number; pixels: number
}>): void => {
  assert.equal(rows.length,14)
  const byName=new Map(rows.map(row=>[row.name,row]))
  const get=(name:string)=>{const row=byName.get(name);assert.ok(row,name);return row}
  for (const name of ['null-input','wrong-join','invalid-matrix']) {
    const row=get(name);assert.equal(row.image,false,name);assert.deepEqual([row.commands,row.layers,row.pixels],[0,0,1024],name)
  }
  for (const name of ['invalid-width','invalid-cap']) {
    const row=get(name);assert.equal(row.image,false,name);assert.deepEqual([row.commands,row.layers,row.pixels],[0,2,67584],name)
  }
  const empty=get('empty-black-snapshot')
  assert.equal(empty.image,true);assert.equal(empty.zero,true);assert.equal(empty.nonzero,false)
  assert.equal(Buffer.from(empty.snapshot ?? '', 'base64').length,1024)
  for (const [name,success,callbacksLayers] of [['layers-exact',true,128],['layers-one-short',false,128]] as const) {
    const row=get(name);assert.equal(row.image,success);assert.equal(row.layers,callbacksLayers)
    assert.ok(row.layers<=128);assert.ok(row.pixels<=1024*1024)
  }
  for (const [name,success] of [['pixels-exact',true],['pixels-one-short',false],['pixel-budget-exhausted',false]] as const) {
    const row=get(name);assert.equal(row.image,success);assert.ok(row.pixels<=1024*1024)
    if(success)assert.equal(row.pixels,1024*1024)
  }
  const exact=get('dot-commands-exact')
  assert.equal(exact.image,true);assert.equal(exact.commands,32768);assert.equal(exact.nonzero,true)
  const short=get('dot-commands-one-short')
  assert.equal(short.image,false);assert.ok(short.commands<32768)
  const dot=get('dot-snapshot')
  assert.equal(dot.image,true);assert.equal(dot.nonzero,true);assert.equal(Buffer.from(dot.snapshot ?? '', 'base64').length,1024)
  for(const row of rows){assert.ok(row.commands<=32768,row.name);assert.ok(row.layers<=128,row.name);assert.ok(row.pixels<=1024*1024,row.name)}
}
const assertSupplementUnion = (row: {
  splitOK:boolean;addCalls:number;elementCounts:number[];signedAreas:number[];moveCounts:number[];closeCounts:number[];
  splitCommands:number;union:string;reference:string
}):void => {
  assert.equal(row.splitOK,true);assert.equal(row.addCalls,2);assert.deepEqual(row.elementCounts,[5,5])
  assert.deepEqual(row.moveCounts,[1,1]);assert.deepEqual(row.closeCounts,[1,1])
  assert.ok(row.signedAreas[0]! * row.signedAreas[1]! < 0)
  assert.equal(row.splitCommands,20)
  assert.deepEqual(Buffer.from(row.union,'base64'),Buffer.from(row.reference,'base64'))
}
const assertSupplementFailures = (rows:Array<{name:string;result:boolean;calls:number;commands:number}>):void => {
  assert.equal(rows.length,5)
  for(const row of rows) assert.equal(row.result,false,row.name)
  for(const name of ['supplement-open-tail','supplement-nested-move','supplement-quadratic']) {
    const row=rows.find(item=>item.name===name);assert.ok(row,name);assert.equal(row.calls,0)
  }
  for(const name of ['supplement-add-false','supplement-add-throws']) {
    const row=rows.find(item=>item.name===name);assert.ok(row,name);assert.equal(row.calls,1)
  }
  for(const row of rows) assert.ok(row.commands<=32768,row.name)
}
const assertOneShotCapDot = (row: {
  first:boolean;second:boolean;commandsAfterFirst:number;commandsAfterSecond:number;
  elementsAfterFirst:number;elementsAfterSecond:number
}):void => {
  assert.equal(row.first,true);assert.equal(row.second,false)
  assert.equal(row.elementsAfterFirst,10);assert.equal(row.elementsAfterSecond,row.elementsAfterFirst)
  assert.equal(row.commandsAfterSecond,row.commandsAfterFirst)
  assert.ok(row.commandsAfterSecond<=32768)
}


type Controls={ boundaries:Parameters<typeof assertArcsCoverageBoundaries>[0]; split:Parameters<typeof assertSupplementUnion>[0]; failures:Parameters<typeof assertSupplementFailures>[0]; finish:Parameters<typeof assertOneShotCapDot>[0] }
type NativeRow = Readonly<{ name: string; ok: boolean; pixels: string; samples: number[][]; referenceMatched: boolean; gradientReference?: string; referencePixels?: string; boundaries?: Controls["boundaries"]; split?: Controls["split"]; failures?: Controls["failures"]; finish?: Controls["finish"] }>
type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => { bytes += value.length; if (bytes > outputLimit) reject(Error('Fixed SVG arc fixture exceeded output bound')); else parts.push(value) }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached owned child has PID'); onProcess(child.pid)
    return await Promise.race([completed,new Promise<never>((_,reject)=>{ timer=setTimeout(()=>reject(Error('Fixed SVG arc fixture timed out')),timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child,250,true) }
}
const mode=process.env.TOCKTEAM_RAYCAST_ARCS_COVERAGE_MODE

test('fixed first-party SVG arcs Sink pixel coverage', { skip: process.platform!=='darwin' || (mode!=='compile' && mode!=='run'), timeout:120_000 }, async t => {
  const temporary=mkdtempSync(join(tmpdir(),'tockteam-svg-arcs-coverage-')), root=`${temporary}.noindex`
  let identity: ReturnType<typeof lstatSync> | undefined; const pids:number[]=[]
  const ownedChildren: ChildProcess[]=[]
  let workFailed=false
  try {
    identity=lstatSync(temporary); renameSync(temporary,root); chmodSync(root,0o700)
    const [clang,sdk]=userRaycastMacToolchain(), modules=join(root,'modules'), source=join(root,'arcs.mm'), binary=join(root,'arcs')
    mkdirSync(modules); writeFileSync(source,nativeSource)
    const compiler=spawn(join(dirname(clang),'clang++'),['-arch','arm64','-arch','x86_64','-std=c++17','-mmacosx-version-min=12.0','-fobjc-arc','-Wall','-Wextra','-Werror','-isysroot',sdk,`-I${fileURLToPath(new URL('../src/',import.meta.url))}`,'-framework','Foundation','-framework','CoreGraphics','-framework','AppKit','-framework','CoreText',source,'-o',binary],{shell:false,detached:true,stdio:['ignore','pipe','pipe'],env:{PATH:'/usr/bin:/bin:/usr/sbin:/sbin',...(process.env.HOME?{HOME:process.env.HOME}:{}),TMPDIR:root,CLANG_MODULE_CACHE_PATH:modules}})
    ownedChildren.push(compiler)
    const built=await runOwned(compiler,60_000,2*1024*1024,pid=>pids.push(pid))
    assert.equal(built.code,0,`universal Foundation/CoreGraphics fixture compiler failed: ${built.stdout}${built.stderr}`); assert.equal(built.stderr,'')
    const binaryBytes=readFileSync(binary)
    assert.equal(binaryBytes.readUInt32BE(0),0xcafebabe); assert.equal(binaryBytes.readUInt32BE(4),2)
    assert.deepEqual([binaryBytes.readUInt32BE(8),binaryBytes.readUInt32BE(28)].sort(),[0x01000007,0x0100000c])
    t.diagnostic('universal arcs fixture: '+JSON.stringify({bytes:binaryBytes.length,sha256:createHash('sha256').update(binaryBytes).digest('hex'),architectures:['arm64','x86_64'],mode}))
    if(mode==='compile') { t.diagnostic('fixture compile-only; no behavioral result'); return }
    const reader=spawn(binary,['--fixed-arcs-sink-coverage'],{shell:false,detached:true,stdio:['ignore','pipe','pipe'],env:{PATH:'/usr/bin:/bin:/usr/sbin:/sbin',...(process.env.HOME?{HOME:process.env.HOME}:{}),TMPDIR:root,CLANG_MODULE_CACHE_PATH:modules}})
    ownedChildren.push(reader)
    const result=await runOwned(reader,20_000,256*1024,pid=>pids.push(pid)); assert.equal(result.code,0,result.stderr); assert.equal(result.stderr,'')
    const rows=result.stdout.trimEnd().split('\n').map(line=>JSON.parse(line) as NativeRow)
    t.diagnostic('fixed Sink pixels: '+JSON.stringify(rows))
    assert.equal(rows.length,16)
    const controls=rows[0]!; assert.ok(controls.boundaries && controls.split && controls.failures && controls.finish)
    assertArcsCoverageBoundaries(controls.boundaries); assertSupplementUnion(controls.split)
    assertSupplementFailures(controls.failures); assertOneShotCapDot(controls.finish)
    for(const row of rows) { assert.equal(row.ok,true,row.name); assert.equal(Buffer.from(row.pixels,'base64').length,4096,row.name); assert.equal(row.samples.length>0,true,row.name) }
    const reused=rows.filter(row=>row.name.startsWith('reused stroke'))
    assert.equal(reused.length,3)
    for(const row of reused) assert.deepEqual(Buffer.from(row.pixels,'base64'),Buffer.from(row.referencePixels ?? '', 'base64'),row.name+': reuse matches directly styled shape pixels')
    const byName=new Map(rows.map(row=>[row.name,row])); assert.equal(byName.get('orthogonal corner equals independent rectangle-union reference')?.referenceMatched,true)
    const pixel=(row:NativeRow,x:number,y:number): number[] => { const bytes=Buffer.from(row.pixels,'base64'); const i=((31-y)*32+x)*4; return [...bytes.subarray(i,i+4)] }
    const fixedReuse=byName.get('reused stroke explicitly inherits fixed width')!
    assert.equal(pixel(fixedReuse,12,16)[3],255); assert.equal(pixel(fixedReuse,12,14)[3],0)
    assert.equal(pixel(byName.get('reused stroke keeps ordinary width by default')!,12,14)[3],255)
    assert.equal(pixel(byName.get('reused stroke can override fixed width with none')!,12,14)[3],255)
    const translucent=byName.get('translucent joined overlap is painted once')!
    assert.equal(pixel(translucent,16,8)[3],128,'one filled union applies source alpha once at the shared corner')
    const clipped=byName.get('joined opacity and clip are applied around the single outline')!
    assert.equal(pixel(clipped,14,8)[3],128,'group opacity is applied once to the joined outline')
    assert.equal(pixel(clipped,17,8)[3],0,'parent clip excludes pixels beyond its right edge')
    assert.equal(pixel(byName.get('stroke and group alpha multiply once')!,14,8)[3],64,'stroke alpha and group alpha multiply once')
    assert.equal(pixel(byName.get('stroke and group alpha multiply once')!,16,8)[3],0)
    const mixed=byName.get('mixed point caps share the stroke union')!
    assert.equal(pixel(mixed,16,8)[3],128); assert.equal(pixel(mixed,26,26)[3],128); assert.equal(pixel(mixed,29,29)[3],0)
    const masked=byName.get('curved stroke supplies mask coverage')!
    assert.equal(pixel(masked,16,8)[3],128); assert.equal(pixel(masked,3,8)[3],0)
    const transformed=byName.get('fixed-width reflected path keeps user gradient matrix')!
    assert.ok(pixel(transformed,8,20)[3]!>240,'reflected vertical segment retains its host-space coverage')
    assert.equal(pixel(transformed,24,16)[3],0,'asymmetric vertical fixture catches a flipped mask')
    assert.equal(pixel(transformed,8,28)[3],0,'reflected stroke remains below the output edge')
    assert.equal(pixel(transformed,16,22)[3],128,'fixed width retains half coverage at the horizontal edge after vertical compression')
    const referenceGradient=Buffer.from(transformed.gradientReference ?? '', 'base64'); assert.equal(referenceGradient.length,4096)
    const transformedBytes=Buffer.from(transformed.pixels,'base64')
    let compared=0
    for(let i=0;i<4096;i+=4) if(transformedBytes[i+3]===255) {
      assert.deepEqual(transformedBytes.subarray(i,i+4),referenceGradient.subarray(i,i+4),'gradient uses output, host path, then paint matrix'); compared++
    }
    assert.ok(compared>20,'compare fully covered samples with directly mapped native shading')
    assert.notDeepEqual(pixel(transformed,8,20).slice(0,3),pixel(transformed,16,24).slice(0,3),'nonidentity user gradient matrix changes sampled color')
    const q=byName.get('quadratic arc join stays covered')!, cubic=byName.get('cubic arc join stays covered')!
    assert.equal(pixel(q,11,12)[3],255,'normalized quadratic includes its midpoint'); assert.equal(pixel(q,11,20)[3],0)
    assert.equal(pixel(cubic,7,6)[3],255,'cubic includes its midpoint'); assert.equal(pixel(cubic,18,10)[3],255)
    const closed=byName.get('closed arc contour stays covered')!
    assert.equal(pixel(closed,14,10)[3],0,'closed stroke retains its empty interior'); assert.equal(pixel(closed,13,5)[3],255)
    const dash=byName.get('dashed arc corner retains selected on-run coverage')!
    assert.equal(pixel(dash,5,8)[3],255); assert.equal(pixel(dash,8,8)[3],0); assert.equal(pixel(dash,16,10)[3],255); assert.equal(pixel(dash,16,14)[3],0)
    const round=byName.get('round-cap arc stroke retains its endpoints')!, square=byName.get('square-cap arc stroke retains its endpoints')!
    assert.equal(pixel(round,3,8)[3],255); assert.equal(pixel(round,16,23)[3],247); assert.equal(pixel(round,1,8)[3],0)
    assert.equal(pixel(square,2,6)[3],255); assert.equal(pixel(square,16,23)[3],255); assert.equal(pixel(square,1,8)[3],0)
    for(const name of ['quadratic arc join stays covered','cubic arc join stays covered','closed arc contour stays covered','dashed arc corner retains selected on-run coverage','round-cap arc stroke retains its endpoints','square-cap arc stroke retains its endpoints']) {
      const row=byName.get(name)!; const rgba=Buffer.from(row.pixels,'base64'); let covered=0
      for(let i=3;i<rgba.length;i+=4) if(rgba[i]!>0) covered++
      assert.ok(covered>0,`${name}: selected stroke has covered pixels`)
      assert.equal(pixel(row,29,29)[3],0,`${name}: outside sample remains empty`)
    }
  } catch (error) { workFailed=true; throw error } finally {
    const retired=ownedChildren.every(child=>hasOwnedChildRetired(child,{group:true}))
    if(!retired) {
      t.diagnostic('retained private root '+root+': owned process-group retirement remains unproved')
      if(!workFailed) throw Error('Native fixture retirement remains unproved; private root retained')
    } else {
      assert.ok(identity,'private root identity unavailable; retained at '+root)
      const after=lstatSync(root)
      assert.equal(after.dev,identity.dev); assert.equal(after.ino,identity.ino)
      assert.ok(after.isDirectory()&&!after.isSymbolicLink())
      assert.equal(after.uid,identity.uid); assert.equal(after.uid,process.getuid?.())
      assert.equal(after.mode,identity.mode); assert.equal(after.mode&0o777,0o700)
      assert.equal(realpathSync(root),root)
      rmSync(root,{recursive:true}); assert.equal(existsSync(root),false)
      t.diagnostic('private .noindex root identity checked and removed; owned compiler/reader child groups retired ['+pids.join(', ')+']')
    }
  }
})
