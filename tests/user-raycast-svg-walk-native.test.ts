import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { userRaycastSVGModel } from '../src/user-raycast-svg-model.ts'
import { menuJPEG } from './fixtures/user-raycast-menu-rasters.ts'
import { userRaycastSVGStrokeVectors } from './fixtures/user-raycast-svg-stroke-vectors.ts'
// @ts-expect-error First-party macOS compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error First-party cleanup owns the exact detached child and its process group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const nativeSource = String.raw`#include "user-raycast-menu-svg-walk.h"
#include <iostream>
#include <string>
using namespace UserRaycastMenuSVGWalk;
using UserRaycastMenuSVGGeometry::Matrix;
using UserRaycastMenuSVGPaint::Solid;
using UserRaycastMenuSVGPaint::Stroke;
using UserRaycastMenuSVGGradient::Paint;
using UserRaycastMenuSVGPrimitives::Primitive;
NSString *kindName(UserRaycastMenuSVGPrimitives::Kind kind) {
  switch (kind) {
    case UserRaycastMenuSVGPrimitives::Kind::Empty: return @"Empty";
    case UserRaycastMenuSVGPrimitives::Kind::Path: return @"Path";
    case UserRaycastMenuSVGPrimitives::Kind::Rectangle: return @"Rectangle";
    case UserRaycastMenuSVGPrimitives::Kind::Ellipse: return @"Ellipse";
    case UserRaycastMenuSVGPrimitives::Kind::Line: return @"Line";
  }
  return @"Unknown";
}
NSArray *matrixArray(const Matrix& matrix) {
  NSMutableArray *result = [NSMutableArray arrayWithCapacity:6];
  for (double value : matrix) [result addObject:@(value)];
  return result;
}
NSArray *valuesArray(const std::array<double, 6>& values) {
  NSMutableArray *result = [NSMutableArray arrayWithCapacity:6];
  for (double value : values) [result addObject:@(value)];
  return result;
}
NSDictionary *solidObject(const Solid& solid) {
  NSMutableArray *rgba = [NSMutableArray arrayWithCapacity:4];
  for (double value : solid.rgba) [rgba addObject:@(value)];
  return @{ @"none": @(solid.none), @"rgba": rgba };
}
NSDictionary *paintObject(const Paint& paint) {
  using UserRaycastMenuSVGGradient::Kind;
  if (paint.kind==Kind::None || paint.kind==Kind::Solid) return solidObject(paint.color);
  NSMutableArray *geometry=[NSMutableArray array], *stops=[NSMutableArray array];
  for (double v:paint.geometry) [geometry addObject:@(v)];
  for (const auto& stop:paint.stops) {
    NSMutableArray *rgba=[NSMutableArray array]; for (double v:stop.rgba) [rgba addObject:@(v)];
    [stops addObject:@{@"offset":@(stop.offset),@"rgba":rgba}];
  }
  return @{@"kind":paint.kind==Kind::Linear ? @"Linear" : @"Radial",@"matrix":matrixArray(paint.matrix),@"geometry":geometry,@"stops":stops};
}
struct ClipControls {
  NSInteger failIntersect=-1,failPush=-1,failShape=-1;
  NSUInteger intersects=0,pushes=0,shapes=0;
};
struct ClipObserver {
  NSMutableArray *events;
  size_t level=0;
  ClipControls *control;
  bool push(const std::optional<Clip>&, double) {
    if (NSInteger(control->pushes++)==control->failPush) return false;
    [events addObject:@{@"op":@"save",@"level":@(level)}]; return true;
  }
  void pop(bool) { [events addObject:@{@"op":@"restore",@"level":@(level)}]; }
  bool empty() { [events addObject:@{@"op":@"empty",@"level":@(level)}]; return true; }
  bool silhouette(const Primitive& primitive, const Matrix& matrix, bool evenodd) {
    [events addObject:@{@"op":@"shape",@"level":@(level),@"kind":kindName(primitive.kind),
      @"values":valuesArray(primitive.values),@"matrix":matrixArray(matrix),@"evenodd":@(evenodd)}];
    return NSInteger(control->shapes++)!=control->failShape;
  }
  template<class Draw> bool intersect(Draw draw) {
    if (NSInteger(control->intersects++)==control->failIntersect) return false;
    [events addObject:@{@"op":@"begin",@"level":@(level)}];
    ClipObserver child{events,level+1,control}; bool ok=draw(child);
    [events addObject:@{@"op":@"end",@"level":@(level)}]; return ok;
  }
};
struct Observer {
  NSInteger failPush = -1; bool failPaint = false, failImage = false, failMaskPaint=false, failTargetPaint=false, failComposite=false; NSUInteger attempts = 0;
  bool metricEnabled=false, failMetric=false, ignoreReservationFailure=false, retainReservation=false, probeReservation=false, probePreviousReservation=false;
  double metricFactor=.25; std::optional<double> metricValue;
  NSArray *reservationCounts=@[];
  NSMutableArray *fontRequests=[NSMutableArray array];
  NSMutableArray *reservationResults=[NSMutableArray array], *reservationAfter=[NSMutableArray array], *reservationPrevious=[NSMutableArray array];
  std::vector<UserRaycastMenuSVGFont::Reserve> retainedReservations;
  NSMutableArray *pushes = [NSMutableArray array];
  NSMutableArray *pops = [NSMutableArray array];
  NSMutableArray *paints = [NSMutableArray array];
  NSMutableArray *images = [NSMutableArray array];
  NSMutableArray *clips = [NSMutableArray array];
  NSMutableSet *sources = [NSMutableSet set];
  ClipControls control;
  NSMutableArray *events=[NSMutableArray array];
  NSMutableArray *timeline=[NSMutableArray array];
  NSString *role=@"root";
  UserRaycastMenuSVGFont::Provider metricProvider() {
    if (!metricEnabled) return {};
    return [this](const UserRaycastMenuSVGFont::Request& request, const UserRaycastMenuSVGFont::Reserve& reserve) -> std::optional<double> {
      NSMutableArray *family=[NSMutableArray arrayWithCapacity:request.family.count];
      for (id name in request.family) [family addObject:name];
      [fontRequests addObject:@{@"family":family,@"size":@(request.size),@"weight":@(request.weight)}];
      if (probePreviousReservation && !retainedReservations.empty()) {
        auto& previous=retainedReservations.back();
        [reservationPrevious addObject:@(previous(0))];
        [reservationPrevious addObject:@(previous(1))];
      }
      if (retainReservation) retainedReservations.push_back(reserve);
      for (NSNumber *count in reservationCounts) {
        bool accepted=reserve([count unsignedLongLongValue]);
        [reservationResults addObject:@(accepted)];
        if (!accepted && !ignoreReservationFailure) return {};
      }
      if (failMetric) return {};
      return metricValue.value_or(request.size*metricFactor);
    };
  }
  void probeRetainedReservation() {
    if (!probeReservation) return;
    for (auto& retained:retainedReservations) {
      [reservationAfter addObject:@(retained(0))];
      [reservationAfter addObject:@(retained(1))];
    }
  }
  template<class Mask, class Target> bool masked(Mask mask, Target target) {
    [events addObject:@{@"op":@"mask-begin",@"role":role}];
    NSString *parentRole=role; role=[parentRole stringByAppendingString:@"/mask"];
    [timeline addObject:@{@"op":@"mask-begin",@"role":parentRole}];
    bool ok=mask(*this); role=parentRole;
    [events addObject:@{@"op":@"mask-end",@"role":role}]; [timeline addObject:@{@"op":@"mask-end",@"role":role,@"ok":@(ok)}]; if (!ok) return false;
    [events addObject:@{@"op":@"target-begin",@"role":role}];
    [timeline addObject:@{@"op":@"target-begin",@"role":role}]; role=[parentRole stringByAppendingString:@"/target"];
    ok=target(*this); role=parentRole;
    [events addObject:@{@"op":@"target-end",@"role":role}]; [timeline addObject:@{@"op":@"target-end",@"role":role,@"ok":@(ok)}]; if (!ok) return false;
    ok=!failComposite; [events addObject:@{@"op":@"composite",@"role":role}];
    [timeline addObject:@{@"op":@"composite",@"role":role,@"ok":@(ok)}]; return ok;
  }
  bool push(const std::optional<Clip>& clip, double opacity) {
    if (NSInteger(attempts++)==failPush) return false;
    id box = NSNull.null, matrix = NSNull.null;
    if (clip) {
      box = @{ @"x": @(clip->box.x), @"y": @(clip->box.y), @"width": @(clip->box.width), @"height": @(clip->box.height) };
      matrix = matrixArray(clip->matrix);
    }
    [pushes addObject:@{ @"clip": box, @"matrix": matrix, @"opacity": @(opacity) }];
    [timeline addObject:@{@"op":@"push",@"role":role,@"index":@(pushes.count-1)}];
    return true;
  }
  void pop(bool layer) { [pops addObject:@(layer)]; [timeline addObject:@{@"op":@"pop",@"role":role,@"index":@(pops.count-1),@"layer":@(layer)}]; }
  bool empty() { [clips addObject:@{@"op":@"empty",@"level":@0}]; [timeline addObject:@{@"op":@"empty",@"role":role}]; return true; }
  template<class Draw> bool intersect(Draw draw) {
    if (NSInteger(control.intersects++)==control.failIntersect) return false;
    [clips addObject:@{@"op":@"begin",@"level":@0}];
    [timeline addObject:@{@"op":@"clip-begin",@"role":role}];
    ClipObserver child{clips,1,&control}; bool ok=draw(child);
    [clips addObject:@{@"op":@"end",@"level":@0}];
    [timeline addObject:@{@"op":@"clip-end",@"role":role}]; return ok;
  }
  bool image(const UserRaycastMenuSVGImage::Placement& placement, const Matrix& matrix, NSString *) {
    const auto& b=placement.box; const auto& r=*placement.raster;
    [sources addObject:[NSValue valueWithPointer:placement.raster.get()]];
    [images addObject:@{@"box":@[@(b.x),@(b.y),@(b.width),@(b.height)],@"mapping":matrixArray(placement.matrix),
      @"matrix":matrixArray(matrix),@"width":@(r.width),@"height":@(r.height),@"frames":@(r.frames),
      @"bytes":@(r.bytes.size()),@"orientation":@(placement.orientation)}];
    [timeline addObject:@{@"op":@"image",@"role":role,@"index":@(images.count-1)}];
    return !failPaint && !failImage && !( [role hasSuffix:@"/mask"] ? failMaskPaint : [role hasSuffix:@"/target"] ? failTargetPaint : NO );
  }
  bool paint(const Primitive& primitive, const Matrix& matrix, const Paint& fill, const Paint& stroke,
             const Stroke& metrics, bool evenodd) {
    NSMutableArray *dashes = [NSMutableArray arrayWithCapacity:metrics.dashes.size()];
    for (double value : metrics.dashes) [dashes addObject:@(value)];
    [events addObject:@{@"op":@"paint",@"role":role,@"index":@(paints.count)}];
    [timeline addObject:@{@"op":@"paint",@"role":role,@"index":@(paints.count)}];
    NSMutableDictionary *painted=[@{
      @"kind": kindName(primitive.kind), @"values": valuesArray(primitive.values), @"matrix": matrixArray(matrix),
      @"fill": paintObject(fill), @"stroke": paintObject(stroke), @"strokeWidth": @(metrics.width),
      @"dashes": dashes, @"evenodd": @(evenodd)
    } mutableCopy];
    if (metrics.capDot) painted[@"capDot"]=@[@(metrics.capDot->x),@(metrics.capDot->y),@(metrics.capDot->width),@(metrics.capDot->height)];
    if (metrics.nonScaling || metrics.pointStroke) {
      [painted addEntriesFromDictionary:@{@"nonScaling":@(metrics.nonScaling),@"strokePath":matrixArray(metrics.space.path),
        @"strokeOutput":matrixArray(metrics.space.output),@"dashPhase":@(metrics.phase),@"cap":@(metrics.cap),@"pointStroke":@(metrics.pointStroke)}];
    }
    [paints addObject:painted];
    return !failPaint && !( [role hasSuffix:@"/mask"] ? failMaskPaint : [role hasSuffix:@"/target"] ? failTargetPaint : NO );
  }
};
int main() {
  std::string line;
  while (std::getline(std::cin, line)) { @autoreleasepool {
    NSData *input = [NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row = [NSJSONSerialization JSONObjectWithData:input options:0 error:nil];
    NSData *modelData = [NSJSONSerialization dataWithJSONObject:row[@"model"] options:0 error:nil];
    auto model = UserRaycastMenuSVG::read(modelData);
    if (!model) { std::cout << "{\"read\":false}\n"; continue; }
    Observer observer;
    if (row[@"failPush"]) observer.failPush=[row[@"failPush"] integerValue];
    observer.failPaint=[row[@"failPaint"] boolValue];
    observer.failImage=[row[@"failImage"] boolValue];
    observer.failMaskPaint=[row[@"failMaskPaint"] boolValue];
    observer.failTargetPaint=[row[@"failTargetPaint"] boolValue];
    observer.failComposite=[row[@"failComposite"] boolValue];
    if (row[@"metric"]) {
      NSDictionary *metric=row[@"metric"]; observer.metricEnabled=true;
      if (metric[@"factor"]) observer.metricFactor=[metric[@"factor"] doubleValue];
      if (metric[@"value"]) observer.metricValue=[metric[@"value"] doubleValue];
      observer.failMetric=[metric[@"fail"] boolValue];
      observer.reservationCounts=metric[@"reservations"] ?: @[];
      observer.ignoreReservationFailure=[metric[@"ignoreReservationFailure"] boolValue];
      observer.retainReservation=[metric[@"retainReservation"] boolValue];
      observer.probeReservation=[metric[@"probeReservation"] boolValue];
      observer.probePreviousReservation=[metric[@"probePreviousReservation"] boolValue];
    }
    for (NSString *key in @[@"failClip",@"failMaskPush",@"failMaskShape"]) if (row[key]) {
      NSInteger failure=[row[key] integerValue];
      if ([key isEqual:@"failClip"]) observer.control.failIntersect=failure;
      else if ([key isEqual:@"failMaskPush"]) observer.control.failPush=failure;
      else observer.control.failShape=failure;
    }
    bool walked; id budgetData=NSNull.null;
    if (row[@"budget"]) {
      NSDictionary *seed=row[@"budget"];
      UserRaycastMenuSVGGradient::Resources resources(*model,observer.metricProvider());
      UserRaycastMenuSVGImage::Resources images(*model);
      if (seed[@"resourceWork"]) resources.work=[seed[@"resourceWork"] unsignedIntegerValue];
      if (seed[@"styles"]) resources.styles=[seed[@"styles"] unsignedIntegerValue];
      Budget budget;
      resources.workLimit=[&budget] { return budget.nodes<=8192 ? 8192-budget.nodes : 0; };
      std::array<bool,512> active{};
      Walker<Observer> walker{model->value[@"nodes"],observer,resources,images,budget,active};
      if (seed[@"nodes"]) walker.budget.nodes=[seed[@"nodes"] unsignedIntegerValue];
      if (seed[@"commands"]) walker.budget.commands=[seed[@"commands"] unsignedIntegerValue];
      if (seed[@"offscreen"]) walker.budget.offscreen=[seed[@"offscreen"] unsignedIntegerValue];
      if (seed[@"pixels"]) walker.budget.pixels=[seed[@"pixels"] unsignedIntegerValue];
      if (seed[@"fontWork"]) resources.fonts.work=[seed[@"fontWork"] unsignedIntegerValue];
      walked=walker.visit(0,UserRaycastMenuSVGStyle::initial(),Matrix{1,0,0,-1,0,32},32,32,[seed[@"depth"] unsignedIntegerValue]);
      if ([row[@"probeWhileAlive"] boolValue]) observer.probeRetainedReservation();
      NSMutableDictionary *budgetResult=[@{@"nodes":@(walker.budget.nodes),@"commands":@(walker.budget.commands),@"offscreen":@(walker.budget.offscreen),
        @"pixels":@(walker.budget.pixels),@"resourceWork":@(resources.work)} mutableCopy];
      if (observer.metricEnabled || seed[@"fontWork"]) budgetResult[@"fontWork"]=@(resources.fonts.work);
      budgetData=budgetResult;
    } else walked=walk(*model,observer,observer.metricProvider());
    if (![row[@"probeWhileAlive"] boolValue]) observer.probeRetainedReservation();
    NSMutableDictionary *result = [@{
      @"read": @YES, @"walked": @(walked), @"pushes": observer.pushes,
      @"events":observer.events, @"timeline":observer.timeline, @"pops": observer.pops, @"paints": observer.paints, @"images": observer.images, @"clips":observer.clips, @"sourceCount":@(observer.sources.count),
      @"balanced": @(observer.pushes.count == observer.pops.count),@"budget":budgetData
    } mutableCopy];
    if (observer.metricEnabled) result[@"fontRequests"]=observer.fontRequests;
    if (observer.metricEnabled && (observer.reservationCounts.count || observer.retainReservation || observer.probeReservation)) {
      result[@"reservationResults"]=observer.reservationResults;
      if (observer.probeReservation) result[@"reservationAfter"]=observer.reservationAfter;
      if (observer.probePreviousReservation) result[@"reservationPrevious"]=observer.reservationPrevious;
    }
    NSData *output = [NSJSONSerialization dataWithJSONObject:result options:0 error:nil];
    if (!output) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(output.bytes), output.length); std::cout << '\n';
  }}
  return 0;
}`

type Color = { none?: boolean; rgba?: number[]; kind?: string; matrix?: number[]; geometry?: number[]; stops?: { offset: number; rgba: number[] }[] }
type Paint = { kind: string; values: number[]; matrix: number[]; fill: Color; stroke: Color; strokeWidth: number; dashes: number[]; evenodd: boolean; nonScaling?: boolean; strokePath?: number[]; strokeOutput?: number[]; dashPhase?: number }
type ClipEvent = { op: string; level: number; kind?: string; values?: number[]; matrix?: number[]; evenodd?: boolean }
type Seed = { nodes?: number; commands?: number; offscreen?: number; pixels?: number; resourceWork?: number; fontWork?: number; styles?: number; depth?: number }
type Observation = { events: { op: string; role: string; index?: number }[]; timeline: { op: string; role: string; index?: number; ok?: boolean; layer?: boolean }[]; read: boolean; walked: boolean; balanced: boolean; pushes: { clip: unknown; matrix: unknown; opacity: number }[]; pops: boolean[]; paints: Paint[]; clips: ClipEvent[]; budget: (Seed & { fontWork?: number }) | null; sourceCount: number; images: { box: number[]; mapping: number[]; matrix: number[]; width: number; height: number; frames: number; bytes: number; orientation: number }[]; fontRequests?: { family: { kind: string; name: string }[]; size: number; weight: number }[]; reservationResults?: boolean[]; reservationAfter?: boolean[]; reservationPrevious?: boolean[] }
type Vector = { name: string; svg: string; walked?: boolean; paintCount?: number; check?: (actual: Observation) => void; failPush?: number; failPaint?: boolean; failImage?: boolean; failMaskPaint?: boolean; failTargetPaint?: boolean; failComposite?: boolean; failClip?: number; failMaskPush?: number; failMaskShape?: number; budget?: Seed; probeWhileAlive?: boolean; metric?: { factor?: number; value?: number; fail?: boolean; reservations?: number[]; ignoreReservationFailure?: boolean; retainReservation?: boolean; probeReservation?: boolean; probePreviousReservation?: boolean } }
function dataClose(actual: unknown, expected: unknown): void {
  if (typeof expected === 'number') { assert.ok(typeof actual === 'number' && Number.isFinite(actual) && Math.abs(actual - expected) < 1e-10, `${actual} != ${expected}`); return }
  if (Array.isArray(expected)) { assert.ok(Array.isArray(actual)); assert.equal(actual.length, expected.length); expected.forEach((value, index) => dataClose(actual[index], value)); return }
  if (expected && typeof expected === 'object') {
    assert.ok(actual && typeof actual === 'object'); assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort())
    for (const [key, value] of Object.entries(expected)) dataClose((actual as Record<string, unknown>)[key], value)
  } else assert.equal(actual, expected)
}
const rectangle = '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="8" height="4" fill="red"/></svg>'
const vectors: Vector[] = [{ name: 'red rectangle in its output viewport', svg: rectangle, paintCount: 1, check(actual) {
  dataClose(actual.pushes[0], { clip: { x: 0, y: 0, width: 16, height: 16 }, matrix: [2, 0, 0, -2, 0, 32], opacity: 1 })
  dataClose(actual.paints[0], { kind: 'Rectangle', values: [2, 3, 8, 4, 0, 0], matrix: [2, 0, 0, -2, 0, 32], fill: { none: false, rgba: [1, 0, 0, 1] }, stroke: { none: true, rgba: [0, 0, 0, 0] }, strokeWidth: 1, dashes: [], evenodd: false })
} }]
const add = (name: string, svg: string, check?: Vector['check'], options: Partial<Vector> = {}): void => { vectors.push({ name, svg, ...(check ? { check } : {}), ...options }) }
const requestedFont = (actual: Observation, size: number, weight = 400, family = { kind: 'generic', name: 'serif' }): void => {
  assert.ok(actual.fontRequests?.some(request => request.size === size && request.weight === weight && request.family.some(entry => entry.kind === family.kind && entry.name === family.name)), `missing ${family.name} ${size}px/${weight} request: ${JSON.stringify(actual.fontRequests)}`)
}
const noFontRequests = (actual: Observation): void => assert.deepEqual(actual.fontRequests ?? [], [])
const matrix = (expected: number[]) => (actual: Observation): void => {
  const values = actual.paints[0]!.matrix
  assert.equal(values.length, expected.length)
  values.forEach((value, index) => assert.ok(Number.isFinite(value) && Math.abs(value - expected[index]!) < 1e-10, `matrix[${index}]: ${value}`))
}
add('intrinsic aspect is centered', '<svg viewBox="0 0 200 100"><rect width="100%" height="100%"/></svg>', actual => {
  matrix([.16, 0, 0, -.16, 0, 24])(actual); dataClose(actual.paints[0]!.values, [0, 0, 200, 100, 0, 0])
})
add('explicit viewport retains meet clipping', '<svg width="20" height="10" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>', actual => {
  matrix([1.6, 0, 0, -1.6, 8, 24])(actual)
  dataClose(actual.pushes[0], { clip: { x: 0, y: 0, width: 20, height: 10 }, matrix: [1.6, 0, 0, -1.6, 0, 24], opacity: 1 })
})
add('aspect none maps both axes', '<svg width="20" height="10" viewBox="0 0 10 10" preserveAspectRatio="none"><rect width="10" height="10"/></svg>', matrix([3.2, 0, 0, -1.6, 0, 24]))
add('slice maps outside retained viewport clip', '<svg width="20" height="10" viewBox="0 0 10 10" preserveAspectRatio="xMidYMid slice"><rect width="10" height="10"/></svg>', matrix([3.2, 0, 0, -3.2, 0, 32]))
add('viewBox origin translates child user coordinates', '<svg viewBox="10 20 10 10"><rect x="10" y="20" width="10" height="10"/></svg>', matrix([3.2, 0, 0, -3.2, -32, 96]))
add('nested viewport keeps its own clip and percentage basis', '<svg viewBox="0 0 32 32"><svg x="8" y="4" width="16" height="8" viewBox="0 0 8 8"><rect x="50%" y="50%" width="50%" height="50%"/></svg></svg>', actual => {
  matrix([1, 0, 0, -1, 12, 28])(actual); dataClose(actual.paints[0]!.values, [4, 4, 4, 4, 0, 0])
  dataClose(actual.pushes[1], { clip: { x: 0, y: 0, width: 16, height: 8 }, matrix: [1, 0, 0, -1, 8, 28], opacity: 1 })
})
add('group transforms compose in SVG order', '<svg viewBox="0 0 32 32"><g transform="translate(4 5) scale(2)"><rect width="2" height="3"/></g></svg>', matrix([2, 0, 0, -2, 4, 27]))
add('computed inherited lengths retain their parent font size', '<svg><g font-size="20" stroke-width="2em" color="red" fill="currentColor"><rect font-size="10" color="blue" width="1em" height="2em"/></g></svg>', actual => {
  dataClose(actual.paints[0]!.values, [0, 0, 10, 20, 0, 0]); assert.equal(actual.paints[0]!.strokeWidth, 40); dataClose(actual.paints[0]!.fill.rgba, [0, 0, 1, 1])
})
add('x-height resolves primitive position and dimensions', '<svg viewBox="0 0 100 100"><rect x="1ex" y="2ex" width="3ex" height="4ex"/></svg>', actual => {
  dataClose(actual.paints[0]!.values, [4, 8, 12, 16, 0, 0]); requestedFont(actual, 16)
}, { metric: {} })
add('x-height resolves ellipse centers and radii', '<svg><ellipse cx="2ex" cy="3ex" rx="4ex" ry="5ex"/></svg>', actual => {
  dataClose(actual.paints[0]!.values, [8, 12, 16, 20, 0, 0]); requestedFont(actual, 16)
}, { metric: {} })
add('x-height supplies stroke width and dash metrics', '<svg><line x2="10" stroke="red" stroke-width="2ex" stroke-dasharray="1ex 2ex" stroke-dashoffset="3ex"/></svg>', actual => {
  assert.equal(actual.paints[0]!.strokeWidth, 8); dataClose(actual.paints[0]!.dashes, [4, 8]); requestedFont(actual, 16)
}, { metric: {} })
add('x-height letter spacing shares the current font request', '<svg><g font-size="20" letter-spacing="2ex"><rect width="1ex" height="2"/></g></svg>', actual => {
  dataClose(actual.paints[0]!.values, [0, 0, 5, 2, 0, 0]); requestedFont(actual, 20)
}, { metric: {} })
add('parent font size x-height and child current font x-height are distinct', '<svg><g font-size="2ex"><rect width="1ex" height="2"/></g></svg>', actual => {
  dataClose(actual.paints[0]!.values, [0, 0, 2, 2, 0, 0]); requestedFont(actual, 16); requestedFont(actual, 8)
}, { metric: {} })
add('inherited computed ex stroke stays fixed across child font changes', '<svg><g font-size="20" stroke-width="2ex"><rect font-size="10" width="1ex" height="2" stroke="red"/></g></svg>', actual => {
  dataClose(actual.paints[0]!.values, [0, 0, 2.5, 2, 0, 0]); assert.equal(actual.paints[0]!.strokeWidth, 10); requestedFont(actual, 20); requestedFont(actual, 10)
}, { metric: {} })
add('explicit font family and weight reach the synthetic query', '<svg><g font-family="Example Sans" font-size="24" font-weight="700"><rect width="1ex" height="1"/></g></svg>', actual => {
  dataClose(actual.paints[0]!.values, [0, 0, 6, 1, 0, 0]); requestedFont(actual, 24, 700, { kind: 'family', name: 'Example Sans' })
}, { metric: {} })
add('nested SVG ex offsets preserve percentage child lengths', '<svg viewBox="0 0 100 100"><svg x="2ex" y="1ex" width="80" height="40" viewBox="0 0 10 10"><rect x="50%" y="25%" width="50%" height="50%"/></svg></svg>', actual => {
  dataClose(actual.paints[0]!.values, [5, 2.5, 5, 5, 0, 0]); requestedFont(actual, 16)
}, { metric: {} })
add('use x y and dimensions resolve ex before target geometry', '<svg><defs><symbol id="r"><rect width="50%" height="50%"/></symbol></defs><use href="#r" x="2ex" y="3ex" width="8ex" height="4ex"/></svg>', actual => {
  dataClose(actual.paints[0]!.values, [0, 0, 16, 8, 0, 0]); dataClose(actual.paints[0]!.matrix.slice(4), [8, 20]); requestedFont(actual, 16)
}, { metric: {} })
add('symbol percentage basis follows its ex-sized instance viewport', '<svg><symbol id="s" viewBox="0 0 10 10"><rect x="50%" y="25%" width="50%" height="50%"/></symbol><use href="#s" width="8ex" height="4ex"/></svg>', actual => {
  dataClose(actual.paints[0]!.values, [5, 2.5, 5, 5, 0, 0]); requestedFont(actual, 16)
}, { metric: {} })
add('zero ex primitive length succeeds without a query provider', '<svg><rect x="0ex" y="0ex" width="2" height="4"/></svg>', actual => {
  dataClose(actual.paints[0]!.values, [0, 0, 2, 4, 0, 0]); noFontRequests(actual)
})
add('zero ex stroke and dash lengths stay determinate without a provider', '<svg><line x2="10" stroke="red" stroke-width="0ex" stroke-dasharray="0ex 1"/></svg>', actual => {
  assert.equal(actual.paints[0]!.strokeWidth, 0); dataClose(actual.paints[0]!.dashes, [0, 1]); noFontRequests(actual)
})
add('zero ex geometry succeeds even when font query work is exhausted', '<svg><rect x="0ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.paints[0]!.values, [0, 0, 2, 2, 0, 0]); noFontRequests(actual); assert.equal(actual.budget!.fontWork, 8192)
}, { budget: { fontWork: 8192 } })
add('user-space gradient coordinates use the definition font metric', '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="1ex" y1="2ex" x2="5ex" y2="6ex"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><rect width="10" height="10" fill="url(#g)"/></svg>', actual => {
  dataClose(actual.paints[0]!.fill.geometry, [4, 8, 20, 24, 0]); requestedFont(actual, 16)
}, { metric: {} })
add('copied gradient coordinates inherit the instance font identity', '<svg><defs><g id="icon"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="1ex" x2="3ex"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><rect width="4" height="4" fill="url(#g)"/></g></defs><use href="#icon" font-family="Example Sans" font-size="20" font-weight="700"/></svg>', actual => {
  dataClose(actual.paints[0]!.fill.geometry, [5, 0, 15, 0, 0]); requestedFont(actual, 20, 700, { kind: 'family', name: 'Example Sans' })
}, { metric: {} })
add('explicit mask region and content resolve x-height lengths', '<svg><defs><mask id="m" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="-1ex" y="-2ex" width="10ex" height="8ex"><rect x="1ex" y="2ex" width="2ex" height="1ex"/></mask></defs><rect width="10" height="10" mask="url(#m)"/></svg>', actual => {
  const maskPush = actual.timeline.find(e => e.op === 'push' && e.role === 'root/mask')!
  dataClose(actual.pushes[maskPush.index!]!.clip, { x: -4, y: -8, width: 40, height: 32 })
  const maskPaint = actual.timeline.find(e => e.op === 'paint' && e.role === 'root/mask')!
  dataClose(actual.paints[maskPaint.index!]!.values, [4, 8, 8, 4, 0, 0]); requestedFont(actual, 16)
}, { paintCount: 2, metric: {} })
add('mask object-box content resolves ex geometry through the target box', '<svg viewBox="0 0 32 32"><defs><mask id="m" maskContentUnits="objectBoundingBox"><rect x="1ex" y="1ex" width="2ex" height="2ex"/></mask></defs><rect x="4" y="6" width="8" height="4" mask="url(#m)"/></svg>', actual => {
  const maskPaint = actual.paints[0]!
  dataClose(maskPaint.values, [4, 4, 8, 8, 0, 0]); dataClose(maskPaint.matrix, [8, 0, 0, -4, 4, 26]); requestedFont(actual, 16)
}, { paintCount: 2, metric: {} })
add('copied mask explicit crop uses the instance font context', '<svg><defs><g id="icon"><defs><mask id="m" maskUnits="userSpaceOnUse" x="1ex" y="2ex" width="4ex" height="3ex"><rect width="1" height="1"/></mask></defs><rect width="4" height="4" mask="url(#m)"/></g></defs><use href="#icon" font-size="20"/></svg>', actual => {
  const maskPush = actual.timeline.find(e => e.op === 'push' && e.role === 'root/mask')!
  dataClose(actual.pushes[maskPush.index!]!.clip, { x: 5, y: 10, width: 20, height: 15 }); requestedFont(actual, 20)
}, { paintCount: 2, metric: {} })
add('copied mask coverage inherits its copied font family and weight', '<svg><defs><g id="icon"><defs><mask id="m"><rect x="1ex" width="2ex" height="2"/></mask></defs><rect width="4" height="4" mask="url(#m)"/></g></defs><use href="#icon" font-family="Example Sans" font-size="20" font-weight="700"/></svg>', actual => {
  dataClose(actual.paints[0]!.values, [5, 0, 10, 2, 0, 0]); requestedFont(actual, 20, 700, { kind: 'family', name: 'Example Sans' })
}, { paintCount: 2, metric: {} })
add('clip-path root silhouette resolves ex coordinates', '<svg><defs><clipPath id="c"><rect x="1ex" y="2ex" width="3ex" height="4ex"/></clipPath></defs><rect width="20" height="20" clip-path="url(#c)"/></svg>', actual => {
  const silhouette = actual.clips.find(event => event.op === 'shape')!
  dataClose(silhouette.values, [4, 8, 12, 16, 0, 0]); requestedFont(actual, 16)
}, { paintCount: 1, metric: {} })
add('clip child x-height uses its current font', '<svg><defs><clipPath id="c"><rect font-size="20" x="1ex" width="2ex" height="2"/></clipPath></defs><rect width="20" height="20" clip-path="url(#c)"/></svg>', actual => {
  const silhouette = actual.clips.find(event => event.op === 'shape')!
  dataClose(silhouette.values, [5, 0, 10, 2, 0, 0]); requestedFont(actual, 20)
}, { paintCount: 1, metric: {} })
add('clip definition copied with a group keeps the copy font identity', '<svg><defs><g id="icon"><defs><clipPath id="c"><rect x="1ex" width="2ex" height="2"/></clipPath></defs><rect width="4" height="4" clip-path="url(#c)"/></g></defs><use href="#icon" font-family="Example Sans" font-size="20" font-weight="700"/></svg>', actual => {
  const silhouette = actual.clips.find(event => event.op === 'shape')!
  dataClose(silhouette.values, [5, 0, 10, 2, 0, 0]); requestedFont(actual, 20, 700, { kind: 'family', name: 'Example Sans' })
}, { paintCount: 1, metric: {} })
add('object-box clip bounds include x-height descendants and images', `<svg viewBox="0 0 32 32"><defs><clipPath id="c" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath></defs><g clip-path="url(#c)"><rect x="1ex" y="1ex" width="2ex" height="2ex"/><image x="5ex" width="2ex" height="2ex" href="${menuJPEG}"/></g></svg>`, actual => {
  const silhouette = actual.clips.find(event => event.op === 'shape')!
  dataClose(silhouette.matrix, [24, 0, 0, -12, 4, 32]); dataClose(actual.images[0]!.box, [20, 0, 8, 8]); requestedFont(actual, 16)
}, { paintCount: 1, metric: {} })
add('image placement resolves x-height position and dimensions', `<svg><image x="1ex" y="2ex" width="3ex" height="4ex" href="${menuJPEG}"/></svg>`, actual => {
  dataClose(actual.images[0]!.box, [4, 8, 12, 16]); requestedFont(actual, 16)
}, { paintCount: 0, metric: {} })
add('reused image placement uses each copy font size', `<svg><defs><image id="p" width="1ex" height="2ex" href="${menuJPEG}"/></defs><use href="#p" font-size="20"/><use href="#p" font-size="40" x="8"/></svg>`, actual => {
  dataClose(actual.images.map(image => image.box), [[0, 0, 5, 10], [0, 0, 10, 20]]); requestedFont(actual, 20); requestedFont(actual, 40)
}, { paintCount: 0, metric: {} })
add('failed metric callback rejects nonzero ex geometry', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  assert.ok((actual.fontRequests?.length ?? 0) > 0); requestedFont(actual, 16)
}, { walked: false, metric: { fail: true } })
add('depth cap rejects ex work before invoking the metric callback', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  noFontRequests(actual); assert.equal(actual.budget!.nodes, 0)
}, { walked: false, metric: {}, budget: { depth: 65 } })
add('node cap rejects ex work before invoking the metric callback', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  noFontRequests(actual); assert.ok(actual.budget!.nodes! <= 8192)
}, { walked: false, metric: {}, budget: { nodes: 8192 } })
add('resource work allowance rejects before an ex query', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  noFontRequests(actual); assert.ok(actual.budget!.resourceWork! <= 8192)
}, { walked: false, metric: {}, budget: { resourceWork: 8192 } })
add('font query allowance rejects before invoking another callback', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  noFontRequests(actual); assert.equal(actual.budget!.fontWork, 8192)
}, { walked: false, metric: {}, budget: { fontWork: 8192 } })
add('shared resource and node budget rejects before the font callback', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  noFontRequests(actual); assert.ok(actual.budget!.resourceWork! + actual.budget!.nodes! <= 8192)
}, { walked: false, metric: {}, budget: { resourceWork: 8190 } })
add('clip geometry ignores ex stroke and spacing without querying fonts', '<svg><defs><clipPath id="c" stroke-width="1ex" letter-spacing="1ex"><rect width="1" height="1" stroke-width="2ex" stroke-dashoffset="1ex" stroke-dasharray="1ex 2ex" letter-spacing="3ex"/></clipPath></defs><rect width="4" height="4" clip-path="url(#c)"/></svg>', actual => {
  assert.equal(actual.clips.filter(event => event.op === 'shape').length, 1); noFontRequests(actual)
}, { paintCount: 1, metric: {} })
add('gradient font context belongs to its definition and its cached metric is reused', '<svg><defs font-size="20"><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="1ex" x2="3ex"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><rect font-size="48" width="4" height="4" fill="url(#g)" stroke="url(#g)"/></svg>', actual => {
  dataClose(actual.paints[0]!.fill.geometry, [5, 0, 15, 0, 0]); dataClose(actual.paints[0]!.stroke.geometry, [5, 0, 15, 0, 0]); requestedFont(actual, 20); assert.equal(actual.fontRequests!.length, 1)
}, { metric: {} })
add('mask crop and child metrics belong to the definition font', '<svg><defs font-size="12"><mask id="m" maskUnits="userSpaceOnUse" x="1ex" width="4ex"><rect width="2ex" height="1"/></mask></defs><rect font-size="40" width="4" height="4" mask="url(#m)"/></svg>', actual => {
  const pushed = actual.timeline.find(event => event.op === 'push' && event.role === 'root/mask')!
  dataClose(actual.pushes[pushed.index!]!.clip, { x: 3, y: -3.2, width: 12, height: 38.4 }); dataClose(actual.paints[0]!.values, [0, 0, 6, 1, 0, 0]); requestedFont(actual, 12); assert.equal(actual.fontRequests!.length, 1)
}, { paintCount: 2, metric: {} })
add('clip child font-size ex uses the definition parent before current geometry ex', '<svg><defs font-size="12"><clipPath id="c"><rect font-size="2ex" width="2ex" height="1"/></clipPath></defs><rect font-size="40" width="4" height="4" clip-path="url(#c)"/></svg>', actual => {
  dataClose(actual.clips.find(event => event.op === 'shape')!.values, [0, 0, 3, 1, 0, 0]); requestedFont(actual, 12); requestedFont(actual, 6); assert.equal(actual.fontRequests!.length, 2)
}, { metric: {} })
add('known parent measurement reaches a child with the same requested font', '<svg><g font-size="20" letter-spacing="1ex"><rect width="1ex" height="1"/></g></svg>', actual => {
  dataClose(actual.paints[0]!.values, [0, 0, 5, 1, 0, 0]); assert.equal(actual.fontRequests!.length, 1)
}, { metric: {} })
add('last shared work unit can supply one font measurement', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.paints[0]!.values, [4, 0, 2, 2, 0, 0]); assert.equal(actual.fontRequests!.length, 1); assert.equal(actual.budget!.nodes! + actual.budget!.resourceWork!, 8192)
}, { metric: {}, budget: { resourceWork: 8189 } })
add('last query unit succeeds and the next request is rejected before callback', '<svg><rect x="1ex" width="2" height="2"/><rect x="2ex" width="2" height="2"/></svg>', actual => {
  assert.equal(actual.fontRequests!.length, 1); assert.equal(actual.budget!.fontWork, 8192); assert.equal(actual.paints.length, 1)
}, { walked: false, metric: {}, budget: { fontWork: 8191 } })
add('synthetic metric provider can reserve shared resource work before returning a measurement', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.paints[0]!.values, [4, 0, 2, 2, 0, 0]); dataClose(actual.reservationResults, [true])
  assert.equal(actual.budget!.resourceWork, 4); assert.equal(actual.budget!.nodes, 2)
  assert.ok(actual.budget!.resourceWork! + actual.budget!.nodes! <= 8192)
}, { metric: { reservations: [3] }, budget: {} })
add('reservation that exactly fits the shared budget is charged before paint', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.reservationResults, [true]); assert.equal(actual.paints.length, 1)
  assert.equal(actual.budget!.resourceWork, 8190); assert.equal(actual.budget!.nodes, 2)
}, { metric: { reservations: [3] }, budget: { resourceWork: 8186 } })
add('reservation exceeding the shared budget rejects before paint without charging it', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.reservationResults, [false]); assert.equal(actual.paints.length, 0)
  assert.equal(actual.budget!.resourceWork, 8187); assert.equal(actual.budget!.nodes, 2)
}, { walked: false, metric: { reservations: [4] }, budget: { resourceWork: 8186 } })
add('failed second reservation leaves only earlier accepted work charged', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.reservationResults, [true, false]); assert.equal(actual.paints.length, 0)
  assert.equal(actual.budget!.resourceWork, 8189); assert.equal(actual.budget!.nodes, 2)
}, { walked: false, metric: { reservations: [2, 2] }, budget: { resourceWork: 8186 } })
add('provider stops attempting reservations at the first failure unless configured to ignore it', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.reservationResults, [true, false]); assert.equal(actual.paints.length, 0)
  assert.equal(actual.budget!.resourceWork, 8189)
}, { walked: false, metric: { reservations: [2, 2, 0, 1] }, budget: { resourceWork: 8186 } })
add('ignored reservation failure remains sticky for later reservations and the whole walk', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.reservationResults, [true, false, false, false]); assert.equal(actual.paints.length, 0)
  assert.equal(actual.budget!.resourceWork, 8189); assert.equal(actual.budget!.nodes, 2)
}, { walked: false, metric: { reservations: [2, 2, 0, 1], ignoreReservationFailure: true }, budget: { resourceWork: 8186 } })
add('zero reservation succeeds at the exact shared work limit', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.reservationResults, [true]); assert.equal(actual.paints.length, 1)
  assert.equal(actual.budget!.resourceWork, 8190); assert.equal(actual.budget!.nodes, 2)
}, { metric: { reservations: [0] }, budget: { resourceWork: 8189 } })
add('failed positive reservation after zero makes later zero reservation fail too', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.reservationResults, [true, false, false]); assert.equal(actual.paints.length, 0)
  assert.equal(actual.budget!.resourceWork, 8190); assert.equal(actual.budget!.nodes, 2)
}, { walked: false, metric: { reservations: [0, 1, 0], ignoreReservationFailure: true }, budget: { resourceWork: 8189 } })
add('oversized reservation is rejected without charging its requested work', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.reservationResults, [false]); assert.equal(actual.paints.length, 0); assert.equal(actual.budget!.resourceWork, 1)
}, { walked: false, metric: { reservations: [Number.MAX_SAFE_INTEGER], ignoreReservationFailure: true }, budget: {} })
add('metric callback failure preserves reservations accepted before it returns nil', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.reservationResults, [true]); assert.equal(actual.paints.length, 0); assert.equal(actual.budget!.resourceWork, 3)
}, { walked: false, metric: { reservations: [2], fail: true }, budget: {} })
add('cached parent metric is reused without repeating its reservation', '<svg><g font-size="20" letter-spacing="1ex"><rect width="1ex" height="1"/></g></svg>', actual => {
  assert.equal(actual.fontRequests!.length, 1); dataClose(actual.reservationResults, [true]); assert.equal(actual.paints.length, 1)
}, { metric: { reservations: [2] }, budget: {} })
add('distinct font sizes get independent resource reservations', '<svg><g font-size="20"><rect width="1ex" height="1"/></g><g font-size="40"><rect width="1ex" height="1"/></g></svg>', actual => {
  requestedFont(actual, 20); requestedFont(actual, 40); assert.equal(actual.fontRequests!.length, 2)
  dataClose(actual.reservationResults, [true, true, true, true]); assert.equal(actual.paints.length, 2)
  assert.ok(actual.budget!.resourceWork! + actual.budget!.nodes! <= 8192)
}, { metric: { reservations: [2, 2] }, budget: {} })
add('retained reservation copies expire while resources are still alive', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.reservationAfter, [false, false]); assert.equal(actual.budget!.resourceWork, 1)
}, { metric: { retainReservation: true, probeReservation: true }, probeWhileAlive: true, budget: {} })
add('retained reservation copies expire after resources are destroyed', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.reservationAfter, [false, false]); assert.equal(actual.budget, null)
}, { metric: { retainReservation: true, probeReservation: true } })
add('a previous query lease stays expired while a later lease is active', '<svg><rect font-size="20" x="1ex" width="2" height="2"/><rect font-size="40" x="1ex" width="2" height="2"/></svg>', actual => {
  assert.equal(actual.fontRequests!.length, 2); dataClose(actual.reservationPrevious, [false, false])
  dataClose(actual.reservationResults, [true, true]); dataClose(actual.reservationAfter, [false, false, false, false])
  assert.equal(actual.budget!.resourceWork, 6); assert.equal(actual.budget!.nodes, 3)
}, { metric: { reservations: [2], retainReservation: true, probeReservation: true, probePreviousReservation: true }, budget: {} })
add('a failed metric query retires its copied reservation', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.reservationResults, [true]); dataClose(actual.reservationAfter, [false, false])
  assert.equal(actual.budget!.resourceWork, 3)
}, { walked: false, metric: { reservations: [2], fail: true, retainReservation: true, probeReservation: true }, budget: {} })
add('an invalid measurement keeps already reserved work charged', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.reservationResults, [true]); assert.equal(actual.budget!.resourceWork, 3); assert.equal(actual.paints.length, 0)
}, { walked: false, metric: { reservations: [2], value: -1 }, budget: {} })
add('ordinary walk entry shares metadata reservations without a seeded budget', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.reservationResults, [true]); dataClose(actual.paints[0]!.values, [4, 0, 2, 2, 0, 0]); assert.equal(actual.budget, null)
}, { metric: { reservations: [3] } })
add('cached contexts retire the one reservation without creating another lease', '<svg><g font-size="20" letter-spacing="1ex"><rect width="1ex" height="1"/></g></svg>', actual => {
  assert.equal(actual.fontRequests!.length, 1); dataClose(actual.reservationResults, [true]); dataClose(actual.reservationAfter, [false, false])
  assert.equal(actual.budget!.resourceWork, 3)
}, { metric: { reservations: [2], retainReservation: true, probeReservation: true }, probeWhileAlive: true, budget: {} })
add('a failed ignored reservation retires before the resources leave scope', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  dataClose(actual.reservationResults, [false]); dataClose(actual.reservationAfter, [false, false]); assert.equal(actual.budget!.resourceWork, 1)
}, { walked: false, metric: { reservations: [Number.MAX_SAFE_INTEGER], ignoreReservationFailure: true, retainReservation: true, probeReservation: true }, probeWhileAlive: true, budget: {} })
add('negative provider measurement rejects the optional artwork', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  assert.equal(actual.fontRequests!.length, 1); assert.equal(actual.paints.length, 0)
}, { walked: false, metric: { value: -1 } })
add('oversized provider measurement rejects the optional artwork', '<svg><rect x="1ex" width="2" height="2"/></svg>', actual => {
  assert.equal(actual.fontRequests!.length, 1); assert.equal(actual.paints.length, 0)
}, { walked: false, metric: { value: 1e10 } })
add('group opacity wraps both children and explicit opacity inheritance', '<svg><g opacity=".5"><rect width="2" height="2" fill="red" fill-opacity=".25"/><rect width="3" height="3" opacity="inherit"/></g></svg>', actual => {
  dataClose(actual.pushes.map(v => v.opacity), [1, .5, 1, .5]); dataClose(actual.pops, [false, true, true, false]); dataClose(actual.paints[0]!.fill.rgba, [1, 0, 0, .25])
}, { paintCount: 2 })
add('solid stroke metrics and evenodd fill reach the sink', '<svg viewBox="0 0 100 100"><path d="M0 0L10 0L0 10Z" fill-rule="evenodd" stroke="red" stroke-width="2%" stroke-dasharray="1 2 3"/></svg>', actual => {
  assert.equal(actual.paints[0]!.kind, 'Path'); assert.equal(actual.paints[0]!.evenodd, true); assert.equal(actual.paints[0]!.strokeWidth, 2); dataClose(actual.paints[0]!.dashes, [1, 2, 3, 1, 2, 3]); dataClose(actual.paints[0]!.stroke.rgba, [1, 0, 0, 1])
})
add('unused resources never paint', '<svg><defs><linearGradient id="g"><stop/></linearGradient><text>unused</text></defs><title>Title</title><desc>Description</desc><rect width="1" height="1"/></svg>', undefined, { paintCount: 1 })
add('empty SVG is a valid transparent image', '<svg/>', undefined, { paintCount: 0 })
add('zero shape is empty', '<svg><rect width="0" height="4"/></svg>', undefined, { paintCount: 0 })
add('singular transform never reaches native CTM', '<svg><g transform="scale(0)"><rect width="1" height="1"/></g></svg>', undefined, { paintCount: 0 })
add('one zero corner radius retains square-corner geometry data', '<svg><rect width="10" height="10" rx="0" ry="4"/></svg>', actual => dataClose(actual.paints[0]!.values, [0, 0, 10, 10, 0, 4]))
add('circle and ellipse resolve into native ellipse primitives', '<svg viewBox="0 0 100 100"><circle cx="50%" cy="50%" r="10%"/><ellipse cx="1" cy="2" rx="3" ry="4"/></svg>', actual => {
  dataClose(actual.paints.map(v => v.values), [[50, 50, 10, 10, 0, 0], [1, 2, 3, 4, 0, 0]])
}, { paintCount: 2 })
add('local instance inherits its caller color and position', '<svg viewBox="0 0 32 32"><defs><g fill="blue"><rect id="r" width="4" height="4"/></g></defs><use href="#r" x="5" y="6" fill="red"/></svg>', actual => {
  matrix([1, 0, 0, -1, 5, 26])(actual); dataClose(actual.paints[0]!.values, [0, 0, 4, 4, 0, 0]); dataClose(actual.paints[0]!.fill.rgba, [1, 0, 0, 1])
}, { paintCount: 1 })
add('symbol instance owns its overridden viewport and viewBox clip', '<svg viewBox="0 0 32 32"><symbol id="s" viewBox="0 0 10 10"><rect width="100%" height="100%"/></symbol><use href="#s" x="4" y="8" width="20" height="10"/></svg>', actual => {
  matrix([1, 0, 0, -1, 9, 24])(actual); dataClose(actual.paints[0]!.values, [0, 0, 10, 10, 0, 0])
  dataClose(actual.pushes[2], { clip: { x: 0, y: 0, width: 20, height: 10 }, matrix: [1, 0, 0, -1, 4, 24], opacity: 1 })
}, { paintCount: 1 })
add('definition styles override inherited instance paint', '<svg><defs><g id="r" fill="blue"><rect width="4" height="4"/></g></defs><use href="#r" fill="red"/></svg>', actual => dataClose(actual.paints[0]!.fill.rgba, [0, 0, 1, 1]), { paintCount: 1 })
add('two instances keep independent inherited colors', '<svg><defs><rect id="r" width="4" height="4"/></defs><use href="#r" fill="red"/><use href="#r" fill="blue" x="8"/></svg>', actual => {
  dataClose(actual.paints.map(v => v.fill.rgba), [[1, 0, 0, 1], [0, 0, 1, 1]]); dataClose(actual.paints[1]!.matrix, [1, 0, 0, -1, 8, 32])
}, { paintCount: 2 })
add('instance and target transforms compose around x/y translation', '<svg><defs><rect id="r" width="4" height="4" transform="translate(2 3)"/></defs><use href="#r" x="5" y="6" transform="scale(2)"/></svg>', matrix([2, 0, 0, -2, 14, 14]), { paintCount: 1 })
add('nested use instances inherit through each instance', '<svg><defs><rect id="r" width="4" height="4"/><use id="u" href="#r" x="2" fill="blue"/></defs><use href="#u" x="5" y="6" fill="red"/></svg>', actual => {
  matrix([1, 0, 0, -1, 7, 26])(actual); dataClose(actual.paints[0]!.fill.rgba, [0, 0, 1, 1])
}, { paintCount: 1 })
add('missing local reference is empty', '<svg><use href="#missing"/></svg>', undefined, { paintCount: 0 })
add('unreferenced symbol remains invisible', '<svg><symbol id="s"><rect width="4" height="4"/></symbol></svg>', undefined, { paintCount: 0 })
add('use dimensions do not resize an ordinary shape', '<svg><defs><rect id="r" width="4" height="4"/></defs><use href="#r" width="0" height="0"/></svg>', actual => dataClose(actual.paints[0]!.values, [0, 0, 4, 4, 0, 0]), { paintCount: 1 })
add('symbol defaults to the instance parent viewport', '<svg viewBox="0 0 32 32"><symbol id="s" viewBox="0 0 8 8"><rect width="100%" height="100%"/></symbol><use href="#s"/></svg>', actual => {
  matrix([4, 0, 0, -4, 0, 32])(actual); dataClose(actual.paints[0]!.values, [0, 0, 8, 8, 0, 0])
}, { paintCount: 1 })
add('symbol intrinsic dimensions apply without overrides', '<svg><symbol id="s" width="20" height="10" viewBox="0 0 10 10"><rect width="10" height="10"/></symbol><use href="#s"/></svg>', matrix([1, 0, 0, -1, 5, 32]), { paintCount: 1 })
add('symbol percentage overrides use the caller viewport', '<svg viewBox="0 0 32 32"><symbol id="s" viewBox="0 0 8 8"><rect width="100%" height="100%"/></symbol><use href="#s" x="25%" y="50%" width="50%" height="25%"/></svg>', matrix([1, 0, 0, -1, 12, 16]), { paintCount: 1 })
add('font-relative viewport override uses the caller font', '<svg><symbol id="s" font-size="40" viewBox="0 0 10 10"><rect width="10" height="10"/></symbol><use href="#s" font-size="10" width="2em" height="1em"/></svg>', actual => {
  matrix([1, 0, 0, -1, 5, 32])(actual); dataClose(actual.pushes[2]!.clip, { x: 0, y: 0, width: 20, height: 10 })
}, { paintCount: 1 })
add('single dimension override preserves the other target dimension', '<svg><symbol id="s" width="30" height="10" viewBox="0 0 10 10"><rect width="10" height="10"/></symbol><use href="#s" width="20"/></svg>', matrix([1, 0, 0, -1, 5, 32]), { paintCount: 1 })
add('zero instance viewport paints nothing', '<svg><symbol id="s" viewBox="0 0 10 10"><rect width="10" height="10"/></symbol><use href="#s" width="0" height="10"/></svg>', undefined, { paintCount: 0 })
add('referenced svg uses its own position and overridden dimensions', '<svg><defs><svg id="s" x="2" y="3" width="30" height="30" viewBox="0 0 10 10"><rect width="10" height="10"/></svg></defs><use href="#s" x="4" y="5" width="20" height="10"/></svg>', matrix([1, 0, 0, -1, 11, 24]), { paintCount: 1 })
add('symbol slice retains an instance-specific clip', '<svg><symbol id="s" viewBox="0 0 10 10" preserveAspectRatio="xMidYMid slice"><rect width="10" height="10"/></symbol><use href="#s" width="20" height="10"/></svg>', actual => {
  matrix([2, 0, 0, -2, 0, 37])(actual); dataClose(actual.pushes[2]!.clip, { x: 0, y: 0, width: 20, height: 10 })
}, { paintCount: 1 })
add('each instance group opacity wraps its clone', '<svg><defs><rect id="r" width="4" height="4"/></defs><use href="#r" opacity=".5"/><use href="#r" opacity=".25"/></svg>', actual => {
  dataClose(actual.pushes.map(v => v.opacity), [1, .5, 1, .25, 1]); dataClose(actual.pops, [false, true, false, true, false])
}, { paintCount: 2 })
add('nested uninstanced symbols are not made visible by a parent instance', '<svg><defs><g id="r"><symbol><rect width="1" height="1"/></symbol><rect width="4" height="4"/></g></defs><use href="#r"/></svg>', undefined, { paintCount: 1 })
add('unsupported visible content inside an instance omits the whole image', '<svg><defs><g id="r"><rect width="4" height="4"/><text>pending</text></g></defs><use href="#r"/></svg>', undefined, { walked: false, paintCount: 1 })
add('instance translation overflow is rejected before native work', '<svg><defs><rect id="r" width="4" height="4"/></defs><use href="#r" x="1000000000"/></svg>', undefined, { walked: false, paintCount: 0 })
add('derived instance viewport overflow is rejected before native work', '<svg><symbol id="s"><rect width="1" height="1"/></symbol><use href="#s" width="1000000000%"/></svg>', undefined, { walked: false, paintCount: 0 })
add('derived primitive command work is charged across repeated instances', '<svg><defs><g id="r">' + '<rect width="1" height="1"/>'.repeat(32) + '</g></defs>' + '<use href="#r"/>'.repeat(128) + '</svg>', undefined, { walked: false, paintCount: 3276 })
const gradientStops = '<stop stop-color="red"/><stop offset="1" stop-color="blue"/>'
add('linear object-bounds gradient reaches the drawing sink', `<svg><defs><linearGradient id="g">${gradientStops}</linearGradient></defs><rect x="2" y="3" width="8" height="4" fill="url(#g)"/></svg>`, actual => {
  dataClose(actual.paints[0]!.fill, { kind: 'Linear', matrix: [8, 0, 0, 4, 2, 3], geometry: [0, 0, 1, 0, 0], stops: [{ offset: 0, rgba: [1, 0, 0, 1] }, { offset: 1, rgba: [0, 0, 1, 1] }] })
}, { paintCount: 1 })
const currentStops = '<stop stop-color="currentColor"/><stop offset="1" stop-color="currentColor"/>'
const instanceGradient = `<defs><g id="icon"><defs><linearGradient id="g">${currentStops}</linearGradient></defs><rect width="4" height="5" fill="url(#g)"/></g></defs>`
add('gradient definitions within a reused group inherit each copy color', `<svg>${instanceGradient}<use href="#icon" color="red"/><use href="#icon" color="blue"/></svg>`, actual => {
  dataClose(actual.paints.map(p => p.fill.stops?.map(s => s.rgba)), [[[1, 0, 0, 1], [1, 0, 0, 1]], [[0, 0, 1, 1], [0, 0, 1, 1]]])
}, { paintCount: 2 })
add('a gradient outside a reused group keeps its original ancestry', `<svg color="blue"><defs><linearGradient id="g">${currentStops}</linearGradient><g id="icon"><rect width="4" height="5" fill="url(#g)"/></g></defs><use href="#icon" color="red"/></svg>`, actual => {
  dataClose(actual.paints[0]!.fill.stops?.map(s => s.rgba), [[0, 0, 1, 1], [0, 0, 1, 1]])
}, { paintCount: 1 })
add('inherited paint retains the tree where the reference was specified', `<svg color="blue"><defs><g id="icon"><defs><linearGradient id="g">${currentStops}</linearGradient></defs><rect width="4" height="5"/></g></defs><use href="#icon" color="red" fill="url(#g)"/></svg>`, actual => {
  dataClose(actual.paints[0]!.fill.stops?.map(s => s.rgba), [[0, 0, 1, 1], [0, 0, 1, 1]])
}, { paintCount: 1 })
add('tiny dash expansion is rejected before the drawing sink', '<svg><line x2="10" stroke="red" stroke-dasharray="1e-12 1e-12"/></svg>', undefined, { walked: false, paintCount: 0 })
add('dash expansion is charged cumulatively across reused shapes', '<svg><defs><g id="d">' + '<line x2="10" stroke="red" stroke-dasharray="1 1"/>'.repeat(16) + '</g></defs>' + '<use href="#d"/>'.repeat(64) + '</svg>', undefined, { walked: false, paintCount: 606 })
add('missing stroke paint does not expand an unused dash pattern', '<svg><line x2="10" stroke-dasharray="1e-12 1e-12"/></svg>', undefined, { paintCount: 1 })
add('radial stroke keeps its own opacity and user-space coordinates', `<svg viewBox="0 0 100 50"><defs><radialGradient id="g" gradientUnits="userSpaceOnUse">${gradientStops}</radialGradient></defs><line x2="10" fill="none" stroke="url(#g)" stroke-opacity=".5" stroke-dasharray="2 3"/></svg>`, actual => {
  dataClose(actual.paints[0]!.stroke, { kind: 'Radial', matrix: [1, 0, 0, 1, 0, 0], geometry: [50, 25, 50, 25, Math.hypot(100, 50) / Math.sqrt(2) / 2], stops: [{ offset: 0, rgba: [1, 0, 0, .5] }, { offset: 1, rgba: [0, 0, 1, .5] }] })
}, { paintCount: 1 })
add('one-stop gradient uses the ordinary solid drawing path', '<svg><defs><linearGradient id="g"><stop stop-color="red"/></linearGradient></defs><rect width="4" height="5" fill="url(#g)"/></svg>', actual => dataClose(actual.paints[0]!.fill, { none: false, rgba: [1, 0, 0, 1] }), { paintCount: 1 })
add('singular gradient and overlapping radial circles have absent paint', `<svg><defs><linearGradient id="a" gradientTransform="scale(0)">${gradientStops}</linearGradient><radialGradient id="b" r="0">${gradientStops}</radialGradient></defs><rect width="4" height="5" fill="url(#a)" stroke="url(#b)"/></svg>`, actual => {
  dataClose(actual.paints[0]!.fill, { none: true, rgba: [0, 0, 0, 0] }); dataClose(actual.paints[0]!.stroke, { none: true, rgba: [0, 0, 0, 0] })
}, { paintCount: 1 })
add('combined shape and gradient projection overflow omits the image', `<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x2="1000000">${gradientStops}</linearGradient></defs><rect width="1" height="1" transform="scale(1000000)" fill="url(#g)"/></svg>`, undefined, { walked: false, paintCount: 0 })
add('nested reference searches the surrounding copy before the original', `<svg color="blue"><defs><g id="icon"><defs><linearGradient id="g">${currentStops}</linearGradient></defs><use href="#leaf"/></g><rect id="leaf" width="4" height="5" fill="url(#g)"/></defs><use href="#icon" color="red"/></svg>`, actual => {
  dataClose(actual.paints[0]!.fill.stops?.map(s => s.rgba), [[1, 0, 0, 1], [1, 0, 0, 1]])
}, { paintCount: 1 })
add('an inherited nested reference stays in its declaring outer copy', `<svg color="blue"><defs><g id="icon"><defs><linearGradient id="g">${currentStops}</linearGradient></defs><use href="#leaf" fill="url(#g)"/></g><g id="leaf" color="green"><rect width="4" height="5" fill="inherit"/></g></defs><use href="#icon" color="red"/></svg>`, actual => {
  dataClose(actual.paints[0]!.fill.stops?.map(s => s.rgba), [[1, 0, 0, 1], [1, 0, 0, 1]])
}, { paintCount: 1 })
add('embedded raster image reaches the drawing sink', `<svg><image x="2" y="3" width="20" height="10" preserveAspectRatio="none" href="${menuJPEG}"/></svg>`, actual => {
  assert.equal(actual.images.length, 1); const image = actual.images[0]!
  dataClose(image.box, [2, 3, 20, 10]); dataClose(image.mapping, [10, 0, 0, -5, 2, 13]); dataClose(image.matrix, [1, 0, 0, -1, 0, 32])
  assert.equal(image.width, 2); assert.equal(image.height, 2); assert.equal(image.frames, 1); assert.equal(image.orientation, 1); assert.ok(image.bytes > 0)
}, { paintCount: 0 })
add('reused image copies share raster bytes and retain independent placement', `<svg><defs><image id="p" width="1em" href="${menuJPEG}"/></defs><use href="#p" font-size="10"/><use href="#p" font-size="20" x="12"/></svg>`, actual => {
  assert.equal(actual.images.length, 2); assert.equal(actual.sourceCount, 1)
  dataClose(actual.images.map(image => image.box), [[0, 0, 10, 10], [0, 0, 20, 20]])
  dataClose(actual.images.map(image => image.matrix), [[1, 0, 0, -1, 0, 32], [1, 0, 0, -1, 12, 32]])
}, { paintCount: 0 })
add('image group opacity surrounds the image sink call', `<svg><g opacity=".5"><image href="${menuJPEG}"/></g></svg>`, actual => {
  assert.equal(actual.images.length, 1); dataClose(actual.pushes.map(push => push.opacity), [1, .5, 1]); dataClose(actual.pops, [false, true, false])
}, { paintCount: 0 })
add('image paint and stroke declarations do not expand shape resources', `<svg><defs><linearGradient id="g"><stop stop-color="red"/></linearGradient></defs><image href="${menuJPEG}" fill="url(#g)" stroke="red" stroke-linejoin="arcs" stroke-dasharray="1e-12 1e-12"/></svg>`, actual => assert.equal(actual.images.length, 1), { paintCount: 0 })
add('zero and missing images make no sink call', `<svg><image width="0" href="${menuJPEG}"/><image/></svg>`, actual => {
  assert.equal(actual.images.length, 0); assert.equal(actual.sourceCount, 0)
}, { paintCount: 0 })
add('later image sink refusal discards the whole optional scene', `<svg><rect width="1" height="1"/><image href="${menuJPEG}"/></svg>`, actual => {
  assert.equal(actual.images.length, 1)
}, { paintCount: 1, walked: false, failImage: true })
add('image sink refusal restores all entered opacity scopes', `<svg><g opacity=".5"><image href="${menuJPEG}"/></g></svg>`, actual => {
  assert.equal(actual.images.length, 1); dataClose(actual.pops, [false, true, false])
}, { paintCount: 0, walked: false, failPaint: true })
add('transformed image extent is checked before its sink call', `<svg><image width="2" height="2" transform="scale(1000000000)" href="${menuJPEG}"/></svg>`, actual => assert.equal(actual.images.length, 0), { paintCount: 0, walked: false })
add('clip reference draws its definition silhouette before the affected shape', '<svg viewBox="0 0 32 32"><defs><clipPath id="c"><rect x="1" y="2" width="3" height="4"/></clipPath></defs><rect width="10" height="10" clip-path="url(#c)"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'save', level: 1 },
    { op: 'shape', level: 1, kind: 'Rectangle', values: [1, 2, 3, 4, 0, 0], matrix: [1, 0, 0, -1, 0, 32], evenodd: false },
    { op: 'restore', level: 1 }, { op: 'end', level: 0 }])
}, { paintCount: 1 })
add('same-level clip silhouettes union as siblings', '<svg viewBox="0 0 32 32"><defs><clipPath id="c"><rect x="1" y="2" width="3" height="4"/><circle cx="10" cy="11" r="2"/></clipPath></defs><rect width="20" height="20" clip-path="url(#c)"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'save', level: 1 },
    { op: 'shape', level: 1, kind: 'Rectangle', values: [1, 2, 3, 4, 0, 0], matrix: [1, 0, 0, -1, 0, 32], evenodd: false },
    { op: 'restore', level: 1 }, { op: 'save', level: 1 },
    { op: 'shape', level: 1, kind: 'Ellipse', values: [10, 11, 2, 2, 0, 0], matrix: [1, 0, 0, -1, 0, 32], evenodd: false },
    { op: 'restore', level: 1 }, { op: 'end', level: 0 }])
}, { paintCount: 1 })
add('resource clip intersects its whole union before its child silhouettes', '<svg viewBox="0 0 32 32"><defs><clipPath id="inner"><circle cx="5" cy="5" r="2"/></clipPath><clipPath id="outer" clip-path="url(#inner)"><rect x="1" y="2" width="3" height="4"/><rect x="8" y="9" width="2" height="2"/></clipPath></defs><rect width="20" height="20" clip-path="url(#outer)"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'begin', level: 1 }, { op: 'save', level: 2 },
    { op: 'shape', level: 2, kind: 'Ellipse', values: [5, 5, 2, 2, 0, 0], matrix: [1, 0, 0, -1, 0, 32], evenodd: false },
    { op: 'restore', level: 2 }, { op: 'end', level: 1 }, { op: 'save', level: 1 },
    { op: 'shape', level: 1, kind: 'Rectangle', values: [1, 2, 3, 4, 0, 0], matrix: [1, 0, 0, -1, 0, 32], evenodd: false },
    { op: 'restore', level: 1 }, { op: 'save', level: 1 },
    { op: 'shape', level: 1, kind: 'Rectangle', values: [8, 9, 2, 2, 0, 0], matrix: [1, 0, 0, -1, 0, 32], evenodd: false },
    { op: 'restore', level: 1 }, { op: 'end', level: 0 }])
}, { paintCount: 1 })
add('child clip is scoped before its sibling silhouette', '<svg viewBox="0 0 32 32"><defs><clipPath id="inner"><circle cx="2" cy="2" r="1"/></clipPath><clipPath id="outer"><rect width="4" height="4" clip-path="url(#inner)"/><rect x="8" width="3" height="3"/></clipPath></defs><rect width="20" height="20" clip-path="url(#outer)"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'save', level: 1 }, { op: 'begin', level: 1 },
    { op: 'save', level: 2 }, { op: 'shape', level: 2, kind: 'Ellipse', values: [2, 2, 1, 1, 0, 0], matrix: [1, 0, 0, -1, 0, 32], evenodd: false },
    { op: 'restore', level: 2 }, { op: 'end', level: 1 },
    { op: 'shape', level: 1, kind: 'Rectangle', values: [0, 0, 4, 4, 0, 0], matrix: [1, 0, 0, -1, 0, 32], evenodd: false },
    { op: 'restore', level: 1 }, { op: 'save', level: 1 },
    { op: 'shape', level: 1, kind: 'Rectangle', values: [8, 0, 3, 3, 0, 0], matrix: [1, 0, 0, -1, 0, 32], evenodd: false },
    { op: 'restore', level: 1 }, { op: 'end', level: 0 }])
}, { paintCount: 1 })
add('object bounding box mapping composes with clip transform once', '<svg viewBox="0 0 32 32"><defs><clipPath id="c" clipPathUnits="objectBoundingBox" transform="translate(.1 .2)"><rect width="1" height="1"/></clipPath></defs><rect x="2" y="3" width="4" height="5" clip-path="url(#c)"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'save', level: 1 },
    { op: 'shape', level: 1, kind: 'Rectangle', values: [0, 0, 1, 1, 0, 0], matrix: [4, 0, 0, -5, 2.4, 28], evenodd: false },
    { op: 'restore', level: 1 }, { op: 'end', level: 0 }])
}, { paintCount: 1 })
add('group object bounds include transformed descendants', '<svg viewBox="0 0 32 32"><defs><clipPath id="c" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath></defs><g clip-path="url(#c)"><rect x="0" y="0" width="2" height="3" transform="translate(3 4)"/><rect x="10" y="2" width="1" height="2"/></g></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'save', level: 1 },
    { op: 'shape', level: 1, kind: 'Rectangle', values: [0, 0, 1, 1, 0, 0], matrix: [8, 0, 0, -5, 3, 30], evenodd: false },
    { op: 'restore', level: 1 }, { op: 'end', level: 0 }])
}, { paintCount: 2 })
add('use x and y are applied once when measuring an object box', '<svg viewBox="0 0 32 32"><defs><rect id="r" width="4" height="2"/><clipPath id="c" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath></defs><use href="#r" x="2" y="3" clip-path="url(#c)"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'save', level: 1 },
    { op: 'shape', level: 1, kind: 'Rectangle', values: [0, 0, 1, 1, 0, 0], matrix: [4, 0, 0, -2, 2, 29], evenodd: false },
    { op: 'restore', level: 1 }, { op: 'end', level: 0 }])
}, { paintCount: 1 })
add('clip percentages use the nearest nested SVG viewport', '<svg viewBox="0 0 32 32"><defs><clipPath id="c"><rect x="50%" y="25%" width="25%" height="25%"/></clipPath></defs><svg x="8" y="4" width="16" height="8" viewBox="0 0 8 8" clip-path="url(#c)"><rect width="8" height="8"/></svg></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'save', level: 1 },
    { op: 'shape', level: 1, kind: 'Rectangle', values: [4, 2, 2, 2, 0, 0], matrix: [1, 0, 0, -1, 12, 28], evenodd: false },
    { op: 'restore', level: 1 }, { op: 'end', level: 0 }])
}, { paintCount: 1 })
add('clip definition clip-rule controls silhouettes independently of the referrer', '<svg viewBox="0 0 32 32"><defs><clipPath id="c" clip-rule="evenodd"><rect width="4" height="4"/></clipPath></defs><rect width="8" height="8" fill-rule="evenodd" clip-rule="nonzero" clip-path="url(#c)"/></svg>', actual => {
  assert.equal(actual.clips.find(event => event.op === 'shape')!.evenodd, true)
}, { paintCount: 1 })
add('clip geometry ignores paint, opacity, and stroke font metrics', '<svg viewBox="0 0 32 32"><defs><clipPath id="c" fill="none" stroke="none" opacity="0" stroke-width="1ex"><rect x="2" y="3" width="4" height="5" fill="none" stroke="none" opacity="0" stroke-width="1ex"/></clipPath></defs><rect width="8" height="8" clip-path="url(#c)"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'save', level: 1 },
    { op: 'shape', level: 1, kind: 'Rectangle', values: [2, 3, 4, 5, 0, 0], matrix: [1, 0, 0, -1, 0, 32], evenodd: false },
    { op: 'restore', level: 1 }, { op: 'end', level: 0 }])
}, { paintCount: 1 })
add('missing clip reference has no effect', '<svg><rect width="4" height="4" clip-path="url(#absent)"/></svg>', actual => assert.equal(actual.clips.length, 0), { paintCount: 1 })
add('empty clip resource intersects empty coverage', '<svg><defs><clipPath id="c"/></defs><rect width="4" height="4" clip-path="url(#c)"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'end', level: 0 }])
}, { paintCount: 1 })
add('singular clip transform emits empty coverage', '<svg><defs><clipPath id="c" transform="scale(0)"><rect width="4" height="4"/></clipPath></defs><rect width="4" height="4" clip-path="url(#c)"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'empty', level: 0 }])
}, { paintCount: 1 })
// Text is valid clip content. A singular transform makes any glyph geometry
// empty without requesting the deferred font renderer, like ordinary artwork.
add('singular clip transform makes valid text content empty without font rendering', '<svg><defs><clipPath id="c" transform="scale(0)"><text>empty</text></clipPath></defs><rect width="4" height="4" clip-path="url(#c)"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'empty', level: 0 }])
}, { paintCount: 1 })
add('singular text child contributes no clip silhouette without font rendering', '<svg><defs><clipPath id="c"><text transform="scale(0)">empty</text></clipPath></defs><rect width="4" height="4" clip-path="url(#c)"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'end', level: 0 }])
}, { paintCount: 1 })
add('singular ordinary text follows the same empty-geometry policy', '<svg><text transform="scale(0)">empty</text></svg>', actual => assert.equal(actual.clips.length, 0), { paintCount: 0 })
add('clip direct use targets a basic shape and keeps definition clip-rule', '<svg viewBox="0 0 32 32"><defs><rect id="r" width="2" height="2"/><clipPath id="c" clip-rule="evenodd"><use href="#r" x="3" y="4"/></clipPath></defs><rect width="8" height="8" clip-rule="nonzero" clip-path="url(#c)"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'save', level: 1 }, { op: 'save', level: 1 },
    { op: 'shape', level: 1, kind: 'Rectangle', values: [0, 0, 2, 2, 0, 0], matrix: [1, 0, 0, -1, 3, 28], evenodd: true },
    { op: 'restore', level: 1 }, { op: 'restore', level: 1 }, { op: 'end', level: 0 }])
}, { paintCount: 1 })
add('missing use inside a clip contributes no silhouette', '<svg><defs><clipPath id="c"><use href="#absent"/></clipPath></defs><rect width="4" height="4" clip-path="url(#c)"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'end', level: 0 }])
}, { paintCount: 1 })
add('indirect use through a group invalidates the clip without partial shapes', '<svg><defs><g id="g"><rect width="2" height="2"/></g><clipPath id="c"><rect x="8" width="2" height="2"/><use href="#g"/></clipPath></defs><rect width="4" height="4" clip-path="url(#c)"/></svg>', actual => assert.equal(actual.clips.length, 0), { paintCount: 1 })
add('indirect use through another use invalidates the clip without partial shapes', '<svg><defs><rect id="r" width="2" height="2"/><use id="u" href="#r"/><clipPath id="c"><rect x="8" width="2" height="2"/><use href="#u"/></clipPath></defs><rect width="4" height="4" clip-path="url(#c)"/></svg>', actual => assert.equal(actual.clips.length, 0), { paintCount: 1 })
for (const [name, invalidChild] of [
  ['group', '<g><rect width="1" height="1"/></g>'],
  ['SVG viewport', '<svg width="1" height="1"><rect width="1" height="1"/></svg>'],
  ['image', `<image width="1" height="1" href="${menuJPEG}"/>`],
] as const) add(`clip ${name} child invalidates the resource before silhouettes`, `<svg><defs><clipPath id="c"><rect width="2" height="2"/>${invalidChild}</clipPath></defs><rect width="4" height="4" clip-path="url(#c)"/></svg>`, actual => assert.equal(actual.clips.length, 0), { paintCount: 1 })
add('zero-height object bounding box ignores its clip effect', '<svg><defs><clipPath id="c" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath></defs><line x2="10" clip-path="url(#c)"/></svg>', actual => assert.equal(actual.clips.length, 0), { paintCount: 1 })
add('unsupported text in a clip fails the optional image', '<svg><defs><clipPath id="c"><text>clip</text></clipPath></defs><rect width="4" height="4" clip-path="url(#c)"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'end', level: 0 }])
}, { walked: false, paintCount: 0 })
add('ex geometry in a clip fails the optional image', '<svg><defs><clipPath id="c"><rect width="1ex" height="2"/></clipPath></defs><rect width="4" height="4" clip-path="url(#c)"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'end', level: 0 }])
}, { walked: false, paintCount: 0 })
add('clip references in a copied group keep their source scope', '<svg viewBox="0 0 32 32"><defs><g id="icon"><defs><clipPath id="local"><circle cx="2" cy="3" r="1"/></clipPath></defs><rect width="8" height="8" clip-path="url(#local)"/></g></defs><use href="#icon" x="5" y="6"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'save', level: 1 },
    { op: 'shape', level: 1, kind: 'Ellipse', values: [2, 3, 1, 1, 0, 0], matrix: [1, 0, 0, -1, 5, 26], evenodd: false },
    { op: 'restore', level: 1 }, { op: 'end', level: 0 }])
}, { paintCount: 1 })
add('invalid scaled-zero clip containing use of a group is ignored, not empty', '<svg><defs><g id="g"><rect width="2" height="2"/></g><clipPath id="c" transform="scale(0)"><use href="#g"/></clipPath></defs><rect width="4" height="4" clip-path="url(#c)"/></svg>', actual => assert.equal(actual.clips.length, 0), { paintCount: 1 })
add('user-space group clip does not measure an opacity-hidden text child', '<svg><defs><clipPath id="c"><circle cx="2" cy="3" r="1"/></clipPath></defs><g clip-path="url(#c)"><text opacity="0">hidden</text><rect width="4" height="4"/></g></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'save', level: 1 },
    { op: 'shape', level: 1, kind: 'Ellipse', values: [2, 3, 1, 1, 0, 0], matrix: [1, 0, 0, -1, 0, 32], evenodd: false },
    { op: 'restore', level: 1 }, { op: 'end', level: 0 }])
}, { paintCount: 1 })
add('nested object box excludes a render-disabled zero-width clip child', '<svg viewBox="0 0 32 32"><defs><clipPath id="inner" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath><clipPath id="outer" clip-path="url(#inner)"><rect x="2" y="3" width="4" height="5"/><rect x="100" y="100" width="0" height="20"/></clipPath></defs><rect width="20" height="20" clip-path="url(#outer)"/></svg>', actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'begin', level: 1 }, { op: 'save', level: 2 },
    { op: 'shape', level: 2, kind: 'Rectangle', values: [0, 0, 1, 1, 0, 0], matrix: [4, 0, 0, -5, 2, 29], evenodd: false },
    { op: 'restore', level: 2 }, { op: 'end', level: 1 }, { op: 'save', level: 1 },
    { op: 'shape', level: 1, kind: 'Rectangle', values: [2, 3, 4, 5, 0, 0], matrix: [1, 0, 0, -1, 0, 32], evenodd: false },
    { op: 'restore', level: 1 }, { op: 'end', level: 0 }])
}, { paintCount: 1 })
add('internal clip definitions use their copied font and rule context', '<svg viewBox="0 0 32 32" font-size="4"><defs><g id="icon" font-size="2em"><defs><clipPath id="local"><rect width="1em" height="1em"/></clipPath></defs><rect width="20" height="20" clip-path="url(#local)"/></g></defs><use href="#icon" font-size="5" clip-rule="evenodd" x="3" y="4"/></svg>', actual => {
  dataClose(actual.clips.filter(event => event.op === 'shape'), [{ op: 'shape', level: 1, kind: 'Rectangle', values: [0, 0, 10, 10, 0, 0], matrix: [1, 0, 0, -1, 3, 28], evenodd: true }])
}, { paintCount: 1 })
add('inherited caller clip references retain their original definition context across a copy', '<svg viewBox="0 0 32 32" font-size="4"><defs><g id="icon" font-size="2em" clip-path="inherit"><defs><clipPath id="local"><rect width="1em" height="1em"/></clipPath></defs><rect width="20" height="20"/></g></defs><g font-size="5" clip-rule="evenodd" clip-path="url(#local)"><use href="#icon" clip-path="inherit"/></g></svg>', actual => {
  const shapes = actual.clips.filter(event => event.op === 'shape')
  assert.equal(shapes.length, 3)
  for (const shape of shapes) dataClose(shape, { op: 'shape', level: 1, kind: 'Rectangle', values: [0, 0, 8, 8, 0, 0], matrix: [1, 0, 0, -1, 0, 32], evenodd: false })
}, { paintCount: 1 })
const clipRectangle = '<svg><defs><clipPath id="c"><rect width="4" height="4"/></clipPath></defs><rect width="8" height="8" clip-path="url(#c)"/></svg>'
add('clip surface refusal restores the main drawing scope', clipRectangle, actual => assert.equal(actual.clips.length, 0), { walked: false, paintCount: 0, failClip: 0 })
add('clip scope refusal releases its surface without a restore for an unentered scope', clipRectangle, actual => {
  dataClose(actual.clips, [{ op: 'begin', level: 0 }, { op: 'end', level: 0 }])
}, { walked: false, paintCount: 0, failMaskPush: 0 })
add('clip silhouette refusal restores its entered scope and releases its surface', clipRectangle, actual => {
  dataClose(actual.clips.map(event => event.op), ['begin', 'save', 'shape', 'restore', 'end'])
}, { walked: false, paintCount: 0, failMaskShape: 0 })
add('nested clip surface refusal restores the outer child scope', '<svg><defs><clipPath id="inner"><rect width="2" height="2"/></clipPath><clipPath id="outer"><rect width="4" height="4" clip-path="url(#inner)"/></clipPath></defs><rect width="8" height="8" clip-path="url(#outer)"/></svg>', actual => {
  dataClose(actual.clips.map(event => event.op), ['begin', 'save', 'restore', 'end'])
}, { walked: false, paintCount: 0, failClip: 1 })
add('clip control points are bounded before native path creation', '<svg><defs><clipPath id="c"><path d="M0 0 C2 0 0 2 0 0" transform="scale(1000000000)"/></clipPath></defs><rect width="8" height="8" clip-path="url(#c)"/></svg>', actual => {
  dataClose(actual.clips.map(event => event.op), ['begin', 'end'])
}, { walked: false, paintCount: 0 })
for (const [name, budget] of [
  ['commands', { commands: 32758 }], ['combined nodes', { nodes: 8189 }], ['clip reference ancestry', { nodes: 8186 }],
  ['resource work', { resourceWork: 8190 }], ['offscreen surfaces', { offscreen: 128 }],
  ['offscreen pixels', { pixels: 1024 * 1024 }], ['computed styles', { styles: 8192 }], ['depth', { depth: 63 }],
] as const) add(`clip drawing shares the cumulative ${name} limit`, clipRectangle, actual => {
  assert.ok(actual.budget)
  assert.ok(actual.budget.nodes! + actual.budget.resourceWork! <= 8192)
  assert.ok(actual.budget.commands! <= 32768)
  assert.ok(actual.budget.offscreen! <= 128)
  assert.ok(actual.budget.pixels! <= 1024 * 1024)
}, { walked: false, paintCount: 0, budget })
for (const [name, content] of [
  ['visible text', '<text>pending</text>'],
  ['font metric query', '<rect width="1ex" height="2"/>'], ['special join', '<rect width="1" height="1" stroke="red" stroke-linejoin="arcs"/>'],
  ['transformed endpoint overflow', '<rect width="2" height="2" transform="scale(1000000000)"/>'],
  ['multiple capped point subpaths', '<path d="M2 2L2 2M3 3L3 3" stroke="red" stroke-linecap="round"/>'],
  ['commands after a closed point subpath', '<path d="M2 2ZL2 2" stroke="red" stroke-linecap="square"/>'],
  ['stroke outline overflow', '<rect width="2" height="2" stroke="red" stroke-width="1000000000"/>'],
] as const) add(`${name} omits the entire optional image`, `<svg>${content}</svg>`, undefined, { walked: false, paintCount: 0 })
add('later unsupported content discards previously emitted artwork', '<svg><rect width="2" height="2"/><text>pending</text></svg>', undefined, { walked: false, paintCount: 1 })
add('zero opacity subtree needs no text drawing', '<svg><g opacity="0"><text>invisible</text></g></svg>', undefined, { paintCount: 0 })
add('derived intrinsic dimension overflow is rejected', '<svg width="4096%" viewBox="0 0 1 4"><rect width="1" height="1"/></svg>', undefined, { walked: false, paintCount: 0 })
add('root sink allocation refusal leaves no scope', rectangle, undefined, { walked: false, paintCount: 0, failPush: 0 })
add('child sink allocation refusal restores root scope', rectangle, actual => dataClose(actual.pops, [false]), { walked: false, paintCount: 0, failPush: 1 })
add('sink paint refusal restores every entered scope', rectangle, actual => dataClose(actual.pops, [false, false]), { walked: false, paintCount: 1, failPaint: true })

const maskedGroup='<svg><defs><mask id="m"><rect width="8" height="8" fill="white"/></mask></defs><g mask="url(#m)"><rect width="4" height="4" fill="red"/><rect x="2" width="4" height="4" fill="blue"/></g></svg>'
add('luminance mask paints its coverage then composites the whole target group once',maskedGroup,actual=>{
  dataClose(actual.events.map(e=>[e.op,e.role]),[['mask-begin','root'],['paint','root/mask'],['mask-end','root'],['target-begin','root'],['paint','root/target'],['paint','root/target'],['target-end','root'],['composite','root']])
  dataClose(actual.paints.map(p=>p.fill.rgba),[[1,1,1,1],[1,0,0,1],[0,0,1,1]])
},{paintCount:3})
add('missing mask is transparent without a target surface','<svg><rect width="4" height="4" mask="url(#absent)"/></svg>',actual=>assert.equal(actual.events.length,0),{paintCount:0})
add('mask and target scopes run in order on the shared sink', '<svg><defs><mask id="m"><rect width="8" height="8" fill="white"/></mask></defs><g mask="url(#m)" opacity=".5"><rect width="4" height="4"/><rect x="5" width="4" height="4"/></g></svg>', actual => {
  dataClose(actual.timeline.filter(e => ['mask-begin','mask-end','target-begin','target-end','composite'].includes(e.op)).map(e => [e.op,e.role]),
    [['mask-begin','root'],['mask-end','root'],['target-begin','root'],['target-end','root'],['composite','root']])
  dataClose(actual.timeline.filter(e=>e.op==='push'&&e.role==='root').map(e=>actual.pushes[e.index!]!.opacity),[1,.5])
  assert.ok(actual.timeline.filter(e=>e.op==='push'&&e.role!=='root').every(e=>actual.pushes[e.index!]!.opacity===1))
  assert.equal(actual.paints.filter(p => p.kind === 'Rectangle').length, 3)
  assert.equal(actual.paints.length, 3)
  assert.equal(actual.timeline.filter(e => e.op === 'push').length, actual.timeline.filter(e => e.op === 'pop').length)
}, { paintCount: 3 })
add('explicit object-box mask crop expands the target bounds', '<svg viewBox="0 0 32 32"><defs><mask id="m" width="120%" maskContentUnits="objectBoundingBox"><rect width="1" height="1"/></mask></defs><rect x="2" y="3" width="8" height="4" mask="url(#m)"/></svg>', actual => {
  const maskPush = actual.timeline.find(e => e.op === 'push' && e.role === 'root/mask')!
  dataClose(actual.pushes[maskPush.index!], { clip: { x: -.1, y: -.1, width: 1.2, height: 1.2 }, matrix: [8,0,0,-4,2,29], opacity: 1 })
  const maskPaintIndex = actual.timeline.find(e => e.op === 'paint' && e.role === 'root/mask')!.index!
  const maskPaint = actual.paints[maskPaintIndex]!
  dataClose(maskPaint.matrix, [8,0,0,-4,2,29])
}, { paintCount: 2 })
add('user-space mask crop and children keep caller coordinates', '<svg viewBox="0 0 32 32"><defs><mask id="m" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="4" y="5" width="7" height="9"><rect x="50%" y="25%" width="25%" height="25%"/></mask></defs><rect x="2" y="3" width="8" height="4" mask="url(#m)"/></svg>', actual => {
  const maskPush = actual.timeline.find(e => e.op === 'push' && e.role === 'root/mask')!
  dataClose(actual.pushes[maskPush.index!], { clip: { x: 4, y: 5, width: 7, height: 9 }, matrix: [1,0,0,-1,0,32], opacity: 1 })
  const maskPaintIndex = actual.timeline.find(e => e.op === 'paint' && e.role === 'root/mask')!.index!
  dataClose(actual.paints[maskPaintIndex]!.values, [16,8,8,8,0,0])
}, { paintCount: 2 })
add('mask content object-box coordinates compose through the target box', '<svg viewBox="0 0 32 32"><defs><mask id="m" maskContentUnits="objectBoundingBox"><rect x=".25" y=".5" width=".5" height=".25"/></mask></defs><rect x="4" y="6" width="8" height="4" mask="url(#m)"/></svg>', actual => {
  const maskPaint = actual.paints[0]!
  dataClose(maskPaint.values, [.25,.5,.5,.25,0,0]); dataClose(maskPaint.matrix, [8,0,0,-4,4,26])
}, { paintCount: 2 })
add('partial explicit mask region defaults missing sides to the standard expansion', '<svg viewBox="0 0 32 32"><defs><mask id="m" maskUnits="userSpaceOnUse" x="3"><rect width="1" height="1"/></mask></defs><rect width="4" height="4" mask="url(#m)"/></svg>', actual => {
  const maskPush = actual.timeline.find(e => e.op === 'push' && e.role === 'root/mask')!
  dataClose(actual.pushes[maskPush.index!]!.clip, { x: 3, y: -3.2, width: 38.4, height: 38.4 })
}, { paintCount: 2 })
add('mask without explicit crop uses no mask-root clip', '<svg><defs><mask id="m"><rect width="1" height="1"/></mask></defs><rect width="2" height="2" mask="url(#m)"/></svg>', actual => {
  const maskPush = actual.timeline.find(e => e.op === 'push' && e.role === 'root/mask')!
  assert.equal(actual.pushes[maskPush.index!]!.clip, null)
}, { paintCount: 2 })
add('mask root transform does not move mask content', '<svg><defs><mask id="m" transform="translate(9 11)" maskContentUnits="userSpaceOnUse"><rect x="2" y="3" width="4" height="5"/></mask></defs><rect width="8" height="8" mask="url(#m)"/></svg>', actual => {
  dataClose(actual.paints[0]!.matrix, [1,0,0,-1,0,32]); dataClose(actual.paints[0]!.values, [2,3,4,5,0,0])
}, { paintCount: 2 })
add('mask root opacity is ignored while child opacity inheritance remains explicit', '<svg><defs><mask id="m" opacity=".25"><rect width="2" height="2" opacity="inherit"/></mask></defs><rect width="4" height="4" mask="url(#m)"/></svg>', actual => {
  const maskPush = actual.timeline.find(e => e.op === 'push' && e.role === 'root/mask')!
  const childPush = actual.timeline.find(e => e.op === 'push' && e.role === 'root/mask' && e.index !== maskPush.index)!
  dataClose(actual.pushes[maskPush.index!]!.opacity, 1); dataClose(actual.pushes[childPush.index!]!.opacity, .25)
}, { paintCount: 2 })
add('empty mask resource still opens the mask and target passes', '<svg><defs><mask id="m"/></defs><rect width="4" height="4" mask="url(#m)"/></svg>', actual => {
  dataClose(actual.timeline.filter(e => ['mask-begin','empty','mask-end','target-begin','target-end','composite'].includes(e.op)).map(e => e.op), ['mask-begin','mask-end','target-begin','target-end','composite'])
  assert.equal(actual.paints.length, 1); assert.equal(actual.events.some(e => e.role === 'root/target'), true)
}, { paintCount: 1 })
add('mask none leaves the ordinary drawing path untouched', '<svg><rect width="4" height="4" mask="none"/></svg>', actual => {
  assert.equal(actual.timeline.some(e => e.op.startsWith('mask-') || e.op === 'composite'), false)
}, { paintCount: 1 })
add('missing mask records empty coverage and skips target painting', '<svg><rect width="4" height="4" mask="url(#absent)"/></svg>', actual => {
  assert.equal(actual.timeline.some(e => e.op === 'empty'), true)
  assert.equal(actual.timeline.some(e => e.op === 'target-begin' || e.op === 'composite'), false)
}, { paintCount: 0 })
add('zero explicit mask crop creates no mask or target surface', '<svg><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="0" height="4"><rect width="2" height="2"/></mask></defs><rect width="4" height="4" mask="url(#m)"/></svg>', actual => {
  assert.equal(actual.timeline.some(e => e.op === 'mask-begin' || e.op === 'target-begin' || e.op === 'composite'), false)
  assert.equal(actual.timeline.filter(e => e.op === 'push').length, actual.timeline.filter(e => e.op === 'pop').length)
}, { paintCount: 0 })
add('mask definition outside a copied group retains its original color ancestry', '<svg color="blue"><defs><mask id="m"><rect width="1" height="1" fill="currentColor"/></mask><g id="icon"><rect width="4" height="4" mask="url(#m)"/></g></defs><use href="#icon" color="red"/></svg>', actual => {
  dataClose(actual.paints[0]!.fill.rgba, [0,0,1,1]); dataClose(actual.paints[1]!.fill.rgba, [0,0,0,1])
}, { paintCount: 2 })
add('mask definition inside a copied group inherits each instance color', '<svg><defs><g id="icon"><defs><mask id="m"><rect width="1" height="1" fill="currentColor"/></mask></defs><rect width="4" height="4" mask="url(#m)"/></g></defs><use href="#icon" color="red"/><use href="#icon" color="blue" x="8"/></svg>', actual => {
  dataClose(actual.paints.filter((_,i) => i === 0 || i === 2).map(p => p.fill.rgba), [[1,0,0,1],[0,0,1,1]])
}, { paintCount: 4 })
add('mask root clip-path scopes its own coverage', '<svg><defs><clipPath id="c"><rect width="3" height="3"/></clipPath><mask id="m" clip-path="url(#c)"><rect width="4" height="4"/></mask></defs><rect width="8" height="8" mask="url(#m)"/></svg>', actual => {
  assert.ok(actual.clips.some(e => e.op === 'shape' && e.values?.[2] === 3)); assert.equal(actual.timeline.filter(e => e.op === 'push').length, actual.timeline.filter(e => e.op === 'pop').length)
}, { paintCount: 2 })
add('clip inside mask content is applied before its coverage paint', '<svg><defs><clipPath id="c"><rect width="2" height="2"/></clipPath><mask id="m"><rect width="4" height="4" clip-path="url(#c)"/></mask></defs><rect width="8" height="8" mask="url(#m)"/></svg>', actual => {
  assert.equal(actual.clips.filter(e => e.op === 'shape').length, 1)
  const clipEnd = actual.timeline.findIndex(e => e.op === 'clip-end' && e.role === 'root/mask')
  const maskPaint = actual.timeline.findIndex(e => e.op === 'paint' && e.role === 'root/mask')
  assert.ok(clipEnd >= 0 && clipEnd < maskPaint)
}, { paintCount: 2 })
add('nested mask resources retain nested callback order', '<svg><defs><mask id="inner"><rect width="2" height="2" fill="white"/></mask><mask id="outer"><rect width="3" height="3" mask="url(#inner)"/></mask></defs><rect width="8" height="8" mask="url(#outer)"/></svg>', actual => {
  dataClose(actual.timeline.filter(e => ['mask-begin','target-begin','composite'].includes(e.op)).map(e => [e.op,e.role]), [
    ['mask-begin','root'],['mask-begin','root/mask'],['target-begin','root/mask'],['composite','root/mask'],['target-begin','root'],['composite','root']])
}, { paintCount: 3 })
add('mask child gradient uses the same gradient metadata as target paint', `<svg><defs><linearGradient id="g">${gradientStops}</linearGradient><mask id="m"><rect width="2" height="2" fill="url(#g)"/></mask></defs><rect width="4" height="4" fill="url(#g)" mask="url(#m)"/></svg>`, actual => {
  dataClose(actual.paints.map(p => p.fill.kind), ['Linear','Linear']); dataClose(actual.paints.map(p => p.fill.stops?.map(s => s.rgba)), [[[1,0,0,1],[0,0,1,1]],[[1,0,0,1],[0,0,1,1]]])
}, { paintCount: 2 })
add('mask and target image copies share embedded raster metadata', `<svg><defs><image id="p" width="2" height="2" href="${menuJPEG}"/><mask id="m"><use href="#p"/></mask></defs><use href="#p" x="3" mask="url(#m)"/></svg>`, actual => {
  assert.equal(actual.images.length, 2); assert.equal(actual.sourceCount, 1)
  dataClose(actual.images.map(i => [i.width,i.height,i.frames,i.orientation]), [[2,2,1,1],[2,2,1,1]])
}, { paintCount: 0 })
add('mask paint failure restores mask scopes before returning', '<svg><defs><mask id="m"><rect width="2" height="2"/></mask></defs><g opacity=".5"><rect width="4" height="4" mask="url(#m)"/></g></svg>', actual => {
  assert.equal(actual.walked, false); assert.equal(actual.timeline.filter(e => e.op === 'push').length, actual.timeline.filter(e => e.op === 'pop').length)
  assert.equal(actual.timeline.some(e => e.op === 'target-begin'), false)
}, { paintCount: 1, walked: false, failMaskPaint: true })
add('target paint failure restores target and outer scopes', '<svg><defs><mask id="m"><rect width="2" height="2"/></mask></defs><g opacity=".5"><rect width="4" height="4" mask="url(#m)"/></g></svg>', actual => {
  assert.equal(actual.walked, false); assert.equal(actual.timeline.filter(e => e.op === 'push').length, actual.timeline.filter(e => e.op === 'pop').length)
  assert.equal(actual.timeline.some(e => e.op === 'target-end' && !e.ok), true)
}, { paintCount: 2, walked: false, failTargetPaint: true })
add('composite refusal releases both mask and target scopes', '<svg><defs><mask id="m"><rect width="2" height="2"/></mask></defs><g opacity=".5"><rect width="4" height="4" mask="url(#m)"/></g></svg>', actual => {
  assert.equal(actual.walked, false); assert.equal(actual.timeline.filter(e => e.op === 'push').length, actual.timeline.filter(e => e.op === 'pop').length)
  assert.equal(actual.timeline.some(e => e.op === 'composite' && !e.ok), true)
}, { paintCount: 2, walked: false, failComposite: true })
for (const [name, budget] of [
  ['three mask surfaces share the offscreen limit', { offscreen: 126 }],
  ['three mask surfaces share the pixel limit', { pixels: 1024 * 1024 - 2500 }],
  ['mask content shares cumulative node work', { nodes: 8190 }],
  ['mask resources share cumulative resource work', { resourceWork: 8190 }],
  ['mask and target share command work', { commands: 32758 }],
] as const) add(name, '<svg><defs><mask id="m"><rect width="4" height="4"/></mask></defs><rect width="8" height="8" mask="url(#m)"/></svg>', actual => {
  assert.equal(actual.walked, false); assert.ok(actual.budget); assert.ok(actual.budget.offscreen! <= 128); assert.ok(actual.budget.pixels! <= 1024 * 1024); assert.ok(actual.budget.commands! <= 32768)
}, { walked: false, budget })

for(const attributes of ['', 'maskUnits="userSpaceOnUse" maskContentUnits="objectBoundingBox"']) add('zero-axis object units ignore the mask '+attributes, '<svg><defs><mask id="m" '+attributes+'><rect width="1" height="1"/></mask></defs><line x2="10" mask="url(#m)"/></svg>',actual=>assert.equal(actual.events.filter(e=>e.op==='mask-begin').length,0),{paintCount:1})
add('mask root nested mask applies to its isolated coverage group','<svg><defs><mask id="inner"><rect width="2" height="2" fill="white"/></mask><mask id="outer" mask="url(#inner)"><rect width="4" height="4"/><rect x="2" width="4" height="4"/></mask></defs><rect width="8" height="8" mask="url(#outer)"/></svg>',actual=>{
  dataClose(actual.events.filter(e=>e.op==='composite').map(e=>e.role),['root/mask','root'])
  dataClose(actual.events.filter(e=>e.op==='paint').map(e=>e.role),['root/mask/mask','root/mask/target','root/mask/target','root/target'])
},{paintCount:4})
add('target clip is established before one mask composite','<svg><defs><clipPath id="c"><rect width="3" height="3"/></clipPath><mask id="m"><rect width="4" height="4"/></mask></defs><rect width="8" height="8" clip-path="url(#c)" mask="url(#m)"/></svg>',actual=>{
  const clip=actual.timeline.findIndex(e=>e.op==='clip-end'&&e.role==='root'),mask=actual.timeline.findIndex(e=>e.op==='mask-begin')
  assert.ok(clip>=0&&mask>clip); assert.equal(actual.events.filter(e=>e.op==='composite').length,1)
},{paintCount:2})
add('container mask uses transformed child bounds without its own transform twice','<svg viewBox="0 0 32 32"><defs><mask id="m" maskContentUnits="objectBoundingBox"><rect width="1" height="1"/></mask></defs><g mask="url(#m)"><rect width="2" height="3" transform="translate(3 4)"/><rect x="10" y="2" width="1" height="2"/></g></svg>',actual=>dataClose(actual.paints[0]!.matrix,[8,0,0,-5,3,30]),{paintCount:3})
add('use mask maps its object box after x and y exactly once','<svg viewBox="0 0 32 32"><defs><rect id="r" width="4" height="2"/><mask id="m" maskContentUnits="objectBoundingBox"><rect width="1" height="1"/></mask></defs><use href="#r" x="2" y="3" mask="url(#m)"/></svg>',actual=>dataClose(actual.paints[0]!.matrix,[4,0,0,-2,2,29]),{paintCount:2})
add('mask root zero opacity does not suppress ordinary child paint','<svg><defs><mask id="m" opacity="0"><rect width="2" height="2" fill="white"/></mask></defs><rect width="4" height="4" mask="url(#m)"/></svg>',actual=>{
  assert.ok(actual.timeline.filter(e=>e.op==='push'&&e.role==='root/mask').every(e=>actual.pushes[e.index!]!.opacity===1))
},{paintCount:2})
add('mask surface root scope refusal does not restore an unentered scope',maskedGroup,actual=>{
  dataClose(actual.events.map(e=>e.op),['mask-begin','mask-end']); assert.equal(actual.pushes.length,2)
},{walked:false,paintCount:0,failPush:2})
add('target child scope refusal releases completed mask and outer scope',maskedGroup,actual=>{
  dataClose(actual.events.map(e=>e.op),['mask-begin','paint','mask-end','target-begin','target-end']); assert.equal(actual.pushes.length,4)
},{walked:false,paintCount:1,failPush:4})
add('visible text within a mask remains a deferred optional-image failure','<svg><defs><mask id="m"><text>pending</text></mask></defs><rect width="4" height="4" mask="url(#m)"/></svg>',actual=>assert.equal(actual.events.some(e=>e.op==='target-begin'),false),{walked:false,paintCount:0})
add('zero explicit mask crop skips deferred text inside its resource','<svg><defs><mask id="m" width="0"><text>empty</text></mask></defs><rect width="4" height="4" mask="url(#m)"/></svg>',actual=>assert.equal(actual.events.length,0),{paintCount:0})
add('mask charges every actual fixed surface cumulatively','<svg><defs><mask id="m"><rect width="2" height="2"/></mask></defs><rect width="4" height="4" mask="url(#m)"/></svg>',actual=>{
  assert.equal(actual.budget!.offscreen,3); assert.equal(actual.budget!.pixels,4096)
},{paintCount:2,budget:{}})

vectors.push(...userRaycastSVGStrokeVectors(dataClose))

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG walk fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG walk fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG walker maps validated artwork and restores scopes on omission', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const input = vectors.map(vector => {
    try { return JSON.stringify({ model: userRaycastSVGModel(`data:image/svg+xml;base64,${Buffer.from(vector.svg).toString('base64')}`), failPush: vector.failPush, failPaint: vector.failPaint, failImage: vector.failImage, failMaskPaint: vector.failMaskPaint, failTargetPaint: vector.failTargetPaint, failComposite: vector.failComposite, failClip: vector.failClip, failMaskPush: vector.failMaskPush, failMaskShape: vector.failMaskShape, budget: vector.budget, metric: vector.metric, probeWhileAlive: vector.probeWhileAlive }) }
    catch (error) { throw new Error(`Host-model setup failed for ${vector.name}`, { cause: error }) }
  }).join('\n') + '\n'
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-walk-'))
  const root = `${temporary}.noindex`; renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), clangxx = join(dirname(clang), 'clang++')
    const modules = join(root, 'modules'), source = join(root, 'walk.mm'), binary = join(root, 'walk')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(clangxx, ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')

    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation native reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const observations = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line))
    assert.equal(observations.length, vectors.length)
    const failures: unknown[] = []
    vectors.forEach((vector, index) => { try {
      const actual = observations[index] as Observation
      assert.equal(actual.read, true, `${vector.name}: Foundation validates the Host-closed model`)
      assert.equal(actual.walked, vector.walked ?? true, `${vector.name}: walk outcome`)
      assert.equal(actual.balanced, true, `${vector.name}: all entered scopes are restored`)
      assert.equal(actual.clips.filter(event => event.op === 'save').length, actual.clips.filter(event => event.op === 'restore').length, `${vector.name}: clip scopes are restored`)
      assert.equal(actual.clips.filter(event => event.op === 'begin').length, actual.clips.filter(event => event.op === 'end').length, `${vector.name}: clip surfaces are released`)
      if (vector.paintCount !== undefined) assert.equal(actual.paints.length, vector.paintCount, vector.name)
      vector.check?.(actual)
    } catch (error) { failures.push(new Error(vector.name, { cause: error })) } })
    if (failures.length) throw new AggregateError(failures, `${failures.length} SVG walk vector failures`)
    t.diagnostic(`${vectors.length} Host-model vectors through Foundation and a data-only Sink; no CoreGraphics, AppKit, font, image, or drawing APIs`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
