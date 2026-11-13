// First-party fixed-path geometry checks for an explicitly opted-in macOS test.
// It constructs synthetic CGPath records and snapshots adapter output; no rendering occurs.
import assert from 'node:assert/strict'
import type { ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
// @ts-expect-error First-party macOS compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
import { spawnOwnedChild as spawn, stopOwnedChild, hasOwnedChildRetired } from '../src/user-raycast-process.ts'

const nativeSource = String.raw`#import <Foundation/Foundation.h>
#include "user-raycast-menu-svg-draw.h"
#include <algorithm>
#include <iostream>
#include <limits>
#include <string>
#include <vector>
namespace Draw = UserRaycastMenuSVGDraw;
namespace Walk = UserRaycastMenuSVGWalk;
namespace Paint = UserRaycastMenuSVGPaint;
using Matrix = UserRaycastMenuSVGGeometry::Matrix;
static double number(id value) {
  if ([value isEqual:@"nan"]) return std::numeric_limits<double>::quiet_NaN();
  if ([value isEqual:@"inf"]) return std::numeric_limits<double>::infinity();
  if ([value isEqual:@"-inf"]) return -std::numeric_limits<double>::infinity();
  return [value respondsToSelector:@selector(doubleValue)] ? [value doubleValue] : std::numeric_limits<double>::quiet_NaN();
}
static Matrix matrix(NSArray *values) {
  Matrix result{};
  for (size_t i=0;i<6;i++) result[i]=number(values[i]);
  return result;
}
static CGPoint point(NSArray *values) { return CGPoint{number(values[0]),number(values[1])}; }
static NSString *elementName(CGPathElementType type) {
  switch (type) {
    case kCGPathElementMoveToPoint: return @"Move";
    case kCGPathElementAddLineToPoint: return @"Line";
    case kCGPathElementAddQuadCurveToPoint: return @"Quadratic";
    case kCGPathElementAddCurveToPoint: return @"Cubic";
    case kCGPathElementCloseSubpath: return @"Close";
    default: return @"Unknown";
  }
}
struct Snapshot { NSMutableArray *records=[NSMutableArray array]; bool finite=true; };
static void snapshotElement(void *info,const CGPathElement *element) {
  auto& snapshot=*static_cast<Snapshot *>(info);
  if (!element || snapshot.records.count>=32768) { snapshot.finite=false; return; }
  size_t count=0;
  switch (element->type) {
    case kCGPathElementMoveToPoint: case kCGPathElementAddLineToPoint: count=1; break;
    case kCGPathElementAddQuadCurveToPoint: count=2; break;
    case kCGPathElementAddCurveToPoint: count=3; break;
    case kCGPathElementCloseSubpath: break;
    default: snapshot.finite=false; return;
  }
  NSMutableArray *points=[NSMutableArray arrayWithCapacity:count];
  for (size_t i=0;i<count;i++) {
    if (!element->points) { snapshot.finite=false; [points addObject:NSNull.null]; continue; }
    double x=element->points[i].x,y=element->points[i].y;
    if (!std::isfinite(x)||!std::isfinite(y)) {
      snapshot.finite=false; [points addObject:@[NSNull.null,NSNull.null]];
    } else [points addObject:@[@(x),@(y)]];
  }
  [snapshot.records addObject:@{@"kind":elementName(element->type),@"points":points}];
}
static id pathSnapshot(CGPathRef path,bool& finite) {
  if (!path) return NSNull.null;
  Snapshot snapshot; CGPathApply(path,&snapshot,snapshotElement); finite=snapshot.finite;
  return @{@"records":snapshot.records,@"finite":@(snapshot.finite)};
}
static CGMutablePathRef inputPath(NSArray *records) {
  CGMutablePathRef path=CGPathCreateMutable();
  if (!path) return nullptr;
  for (NSDictionary *record in records) {
    NSString *kind=record[@"kind"]; NSArray *points=record[@"points"];
    if ([kind isEqual:@"Move"] && points.count==1) { CGPoint p=point(points[0]); CGPathMoveToPoint(path,nullptr,p.x,p.y); }
    else if ([kind isEqual:@"Line"] && points.count==1) { CGPoint p=point(points[0]); CGPathAddLineToPoint(path,nullptr,p.x,p.y); }
    else if ([kind isEqual:@"Quadratic"] && points.count==2) { CGPoint p=point(points[0]),e=point(points[1]); CGPathAddQuadCurveToPoint(path,nullptr,p.x,p.y,e.x,e.y); }
    else if ([kind isEqual:@"Cubic"] && points.count==3) { CGPoint a=point(points[0]),b=point(points[1]),e=point(points[2]); CGPathAddCurveToPoint(path,nullptr,a.x,a.y,b.x,b.y,e.x,e.y); }
    else if ([kind isEqual:@"Close"]) CGPathCloseSubpath(path);
  }
  return path;
}
static NSDictionary *analyze(NSDictionary *row) {
  Paint::Stroke metrics{number(row[@"width"]),[row[@"phase"] doubleValue],number(row[@"miter"]),unsigned([row[@"cap"] unsignedIntValue]),4,{}};
  Matrix output=matrix(row[@"output"]); metrics.space.output=output;
  NSArray *rawDashes=[row[@"dashes"] isKindOfClass:NSArray.class] ? row[@"dashes"] : @[];
  for (id value in rawDashes) metrics.dashes.push_back(number(value));
  NSArray *rawDots=[row[@"capDots"] isKindOfClass:NSArray.class] ? row[@"capDots"] : @[];
  for (NSArray *raw in rawDots) metrics.capDots.push_back({number(raw[0]),number(raw[1])});
  Draw::Owned<CGMutablePathRef> source(inputPath(row[@"records"]));
  if (!source.value) return @{@"null":@YES,@"reason":@"path allocation"};
  CGPathRef effective=source.value;
  Draw::Owned<CGPathRef> dashed(nullptr);
  if (!metrics.dashes.empty()) {
    dashed.value=CGPathCreateCopyByDashingPath(source.value,nullptr,metrics.phase,metrics.dashes.data(),metrics.dashes.size());
    if (!dashed.value) return @{@"null":@YES,@"reason":@"dash copy"};
    effective=dashed.value;
  }
  Walk::Budget outputBudget; outputBudget.commands=[row[@"initialCommands"] unsignedIntegerValue];
  CGPathRef result=Draw::copyArcsOutline([row[@"nullInput"] boolValue] ? nullptr : effective,metrics,outputBudget);
  Draw::Owned<CGPathRef> ownedResult(result);
  bool resultFinite=true,inputFinite=true; id outline=pathSnapshot(result,resultFinite),input=pathSnapshot(effective,inputFinite);
  Walk::Budget collectorBudget; collectorBudget.commands=[row[@"initialCommands"] unsignedIntegerValue];
  Draw::ArcsBuilder builder{metrics,collectorBudget};
  if (builder.stream.valid) CGPathApply(effective,&builder,Draw::collectArcs);
  auto reserve=[&](size_t count) { return collectorBudget.shape(count); };
  auto supplement=[&](const auto& plan) { return builder.supplement(plan); };
  if (builder.stream.valid) {
    if (!builder.stream.finish(reserve,supplement)) builder.stream.valid=false;
  }
  if (builder.stream.valid) {
    for (const auto& center:metrics.capDots) {
      auto plan=UserRaycastMenuSVGStrokeStream::cap(center,{0,0},metrics.width,int(metrics.cap),true,reserve);
      if (!plan || !builder.supplement(*plan)) { builder.stream.valid=false; break; }
    }
  }
  Snapshot stripsSnapshot,supplementSnapshot,baseSnapshot;
  if (builder.strips.value) CGPathApply(builder.strips.value,&stripsSnapshot,snapshotElement);
  if (builder.supplements.value) CGPathApply(builder.supplements.value,&supplementSnapshot,snapshotElement);
  Draw::Owned<CGPathRef> base(nullptr);
  if (builder.stream.valid && builder.strips.value && builder.hasStrips)
    base.value=CGPathCreateCopyByStrokingPath(builder.strips.value,nullptr,metrics.width,kCGLineCapButt,kCGLineJoinBevel,metrics.miter);
  else base.value=CGPathCreateMutable();
  if (base.value) CGPathApply(base.value,&baseSnapshot,snapshotElement);
  NSMutableArray *boundaries=[NSMutableArray array];
  size_t initial=[row[@"initialCommands"] unsignedIntegerValue],cost=outputBudget.commands-initial;
  if (result && cost) for (size_t deficit=0;deficit<2;++deficit) {
    Walk::Budget boundary; boundary.commands=32768-cost+deficit;
    Draw::Owned<CGPathRef> checked(Draw::copyArcsOutline(effective,metrics,boundary));
    bool finite=true; id captured=pathSnapshot(checked.value,finite);
    [boundaries addObject:@{@"initial":@(32768-cost+deficit),@"commands":@(boundary.commands),@"outline":captured,@"finite":@(finite)}];
  }
  return @{@"name":row[@"name"] ?: NSNull.null,@"input":input,@"inputFinite":@(inputFinite),@"outline":outline,@"outlineFinite":@(resultFinite),@"outputBudgetCommands":@(outputBudget.commands),@"boundaries":boundaries,
    @"collectorValid":@(builder.stream.valid),@"collectorBudgetCommands":@(collectorBudget.commands),@"strips":stripsSnapshot.records,
    @"supplements":supplementSnapshot.records,@"supplementsFinite":@(supplementSnapshot.finite),@"stripsFinite":@(stripsSnapshot.finite),@"base":baseSnapshot.records,@"baseFinite":@(baseSnapshot.finite)};
}
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    NSDictionary *output=analyze(row);
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Record = Readonly<{ kind: 'Move' | 'Line' | 'Quadratic' | 'Cubic' | 'Close'; points?: readonly (readonly [number | string, number | string])[] }>
type Vector = Readonly<{
  name: string; records: readonly Record[]; width: number | string; miter: number | string; cap: number; nullInput?: boolean
  phase?: number; dashes?: readonly (number | string)[]; capDots?: readonly (readonly [number | string, number | string])[]
  output: readonly (number | string)[]; initialCommands?: number; expected: 'empty' | 'path' | 'null'
  stripCount?: number; supplementCount?: number; curvedSupplement?: boolean
  areaTargets?: readonly number[]
}>
type PathRecord = Readonly<{ kind: string; points: readonly (readonly (number | null)[])[] }>
type PathSnapshot = Readonly<{ records: readonly PathRecord[]; finite: boolean }> | null
type Observation = Readonly<{
  boundaries: readonly Readonly<{ initial: number; commands: number; outline: PathSnapshot; finite: boolean }>[]
  input: PathSnapshot; inputFinite: boolean; supplementsFinite: boolean; stripsFinite: boolean
  name: string; outline: PathSnapshot; outlineFinite: boolean; outputBudgetCommands: number
  collectorValid: boolean; collectorBudgetCommands: number; strips: readonly PathRecord[]
  supplements: readonly PathRecord[]; base: readonly PathRecord[]; baseFinite: boolean
}>
type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
const idMatrix = [1, 0, 0, 1, 0, 0] as const
const lineRecords: readonly Record[] = [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[8, 0]] }]
const cornerRecords: readonly Record[] = [...lineRecords, { kind: 'Line', points: [[8, 8]] }]
const curveCorner: readonly Record[] = [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Quadratic', points: [[1, 0], [1, 1]] }, { kind: 'Line', points: [[0, 1]] }]
const circleCorner: readonly Record[] = [{ kind: 'Move', points: [[-2, 1]] }, { kind: 'Quadratic', points: [[-1, 0], [0, 0]] }, { kind: 'Quadratic', points: [[0, 1], [-1, 2]] }]
const vectors: readonly Vector[] = [
  { name: 'empty input with butt cap', records: [], width: 2, miter: 4, cap: 0, output: idMatrix, expected: 'empty' },
  { name: 'horizontal open line with butt cap', records: lineRecords, width: 2, miter: 4, cap: 0, output: idMatrix, expected: 'path' },
  { name: 'move-only path', records: [{ kind: 'Move', points: [[1, 2]] }], width: 2, miter: 4, cap: 0, output: idMatrix, expected: 'empty' },
  { name: 'horizontal line with round caps', records: lineRecords, width: 2, miter: 4, cap: 1, output: idMatrix, expected: 'path', areaTargets: [-Math.PI / 2, -Math.PI / 2] },
  { name: 'horizontal line with square caps', records: lineRecords, width: 2, miter: 4, cap: 2, output: idMatrix, expected: 'path', areaTargets: [-2, -2] },
  { name: 'open right angle with round endpoint caps', records: [...lineRecords, { kind: 'Line', points: [[8, 8]] }], width: 2, miter: 4, cap: 1, output: idMatrix, expected: 'path' },
  { name: 'closed rectangle has complete corners and no end caps', records: [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[8, 0]] }, { kind: 'Line', points: [[8, 8]] }, { kind: 'Line', points: [[0, 8]] }, { kind: 'Close' }], width: 2, miter: 4, cap: 0, output: idMatrix, expected: 'path' },
  { name: 'repeated close records', records: [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[8, 0]] }, { kind: 'Close' }, { kind: 'Close' }], width: 2, miter: 4, cap: 0, output: idMatrix, expected: 'path' },
  { name: 'post-close drawing starts a separate subpath', records: [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[8, 0]] }, { kind: 'Close' }, { kind: 'Line', points: [[0, 8]] }], width: 2, miter: 4, cap: 1, output: idMatrix, expected: 'path' },
  { name: 'constant line segment', records: [{ kind: 'Move', points: [[2, 2]] }, { kind: 'Line', points: [[2, 2]] }], width: 2, miter: 4, cap: 1, output: idMatrix, expected: 'path', areaTargets: [-Math.PI] },
  { name: 'quadratic open curve', records: [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Quadratic', points: [[4, 8], [8, 0]] }], width: 2, miter: 4, cap: 1, output: idMatrix, expected: 'path' },
  { name: 'cubic open curve', records: [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Cubic', points: [[2, 8], [6, -8], [8, 0]] }], width: 2, miter: 4, cap: 2, output: idMatrix, expected: 'path' },
  { name: 'coincident moves retain independent subpaths', records: [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[4, 0]] }, { kind: 'Move', points: [[4, 0]] }, { kind: 'Line', points: [[4, 4]] }], width: 2, miter: 4, cap: 1, output: idMatrix, expected: 'path' },
  { name: 'dashed line fragments', records: lineRecords, width: 2, miter: 4, cap: 1, phase: 0, dashes: [2, 2], output: idMatrix, expected: 'path' },
  { name: 'cap dots append directionless circles', records: [], width: 2, miter: 4, cap: 1, capDots: [[3, 4]], output: idMatrix, expected: 'path' },
  { name: 'translated output rejects a stroke beyond the bounded surface', records: lineRecords, width: 2, miter: 4, cap: 0, output: [1, 0, 0, 1, 1_000_000_000, 0], expected: 'null' },
  { name: 'exhausted budget rejects before outline publication', records: lineRecords, width: 2, miter: 4, cap: 0, output: idMatrix, initialCommands: 32768, expected: 'null' },
  { name: 'one remaining command budget is captured safely', records: lineRecords, width: 2, miter: 4, cap: 0, output: idMatrix, initialCommands: 32767, expected: 'null' },
  { name: 'variable-curvature quadratic-line corner', records: curveCorner, width: 2, miter: 4, cap: 0, output: idMatrix, expected: 'path', stripCount: 2, supplementCount: 1, curvedSupplement: true },
  { name: 'saturated curvature corner uses round fallback', records: curveCorner, width: 4, miter: 4, cap: 0, output: idMatrix, expected: 'path', stripCount: 2, supplementCount: 1, curvedSupplement: true, areaTargets: [-Math.PI] },
  { name: 'reflected variable-curvature corner', records: curveCorner.map(r => ({ ...r, points: (r.points ?? []).map(p => [-Number(p[0]), Number(p[1])] as const) })), width: 2, miter: 4, cap: 0, output: idMatrix, expected: 'path', stripCount: 2, supplementCount: 1, curvedSupplement: true },
  { name: 'clipped line corner at miter limit one', records: cornerRecords, width: 2, miter: 1, cap: 0, output: idMatrix, expected: 'path', stripCount: 2, supplementCount: 1 },
  { name: 'reflected line corner', records: cornerRecords.map(r => ({ ...r, points: (r.points ?? []).map(p => [Number(p[0]), -Number(p[1])] as const) })), width: 2, miter: 4, cap: 0, output: idMatrix, expected: 'path', stripCount: 2, supplementCount: 1 },
  { name: 'constant quadratic and cubic form one round point', records: [{ kind: 'Move', points: [[2, 2]] }, { kind: 'Quadratic', points: [[2, 2], [2, 2]] }, { kind: 'Cubic', points: [[2, 2], [2, 2], [2, 2]] }], width: 2, miter: 4, cap: 1, output: idMatrix, expected: 'path', stripCount: 0, supplementCount: 1, curvedSupplement: true },
  { name: 'explicit zero close has one square point', records: [{ kind: 'Move', points: [[2, 2]] }, { kind: 'Close' }, { kind: 'Close' }], width: 2, miter: 4, cap: 2, output: idMatrix, expected: 'path', stripCount: 0, supplementCount: 1, areaTargets: [-4] },
  { name: 'empty caller dash stream has a separately handled square cap dot', records: [], width: 2, miter: 4, cap: 2, capDots: [[3, 4]], output: idMatrix, expected: 'path', stripCount: 0, supplementCount: 1 },
  { name: 'butt cap dot is inert', records: [], width: 2, miter: 4, cap: 0, capDots: [[3, 4]], output: idMatrix, expected: 'empty', stripCount: 0, supplementCount: 0 },
  { name: 'projected path keeps output mapping separate', records: cornerRecords.map(r => ({ ...r, points: (r.points ?? []).map(p => [Number(p[0]) * 2 + 3, Number(p[1]) * 3 - 4] as const) })), width: 2, miter: 4, cap: 1, output: [2, 0, 0, 2, 11, 7], expected: 'path', stripCount: 2, supplementCount: 3 },
  { name: 'dash phase splits the fixed line', records: lineRecords, width: 2, miter: 4, cap: 2, phase: 1, dashes: [3, 2], output: idMatrix, expected: 'path' },
  { name: 'null input is failure rather than an empty path', records: [], width: 2, miter: 4, cap: 0, output: idMatrix, nullInput: true, expected: 'null' },
  { name: 'invalid width is refused', records: lineRecords, width: 'nan', miter: 4, cap: 0, output: idMatrix, expected: 'null' },
  { name: 'invalid cap is refused', records: lineRecords, width: 2, miter: 4, cap: 3, output: idMatrix, expected: 'null' },
  { name: 'invalid output matrix is refused', records: lineRecords, width: 2, miter: 4, cap: 0, output: [1, 0, 0, 1, 'inf', 0], expected: 'null' },
  { name: 'native stroke control beyond raw boundary is refused', records: [{ kind: 'Move', points: [[999_999_999, 0]] }, { kind: 'Line', points: [[999_999_999, 8]] }], width: 4, miter: 4, cap: 0, output: idMatrix, expected: 'null' },
  { name: 'two quadratic osculating circles intersect', records: circleCorner, width: 2, miter: 100, cap: 0, output: idMatrix, expected: 'path', stripCount: 2, supplementCount: 1, curvedSupplement: true },
  { name: 'two curved sides clip at the reference limit', records: circleCorner, width: 2, miter: 1, cap: 0, output: idMatrix, expected: 'path', stripCount: 2, supplementCount: 1, curvedSupplement: true },
  { name: 'negative-curvature circles adjust across a gap', records: [{ kind: 'Move', points: [[-2, -1]] }, { kind: 'Quadratic', points: [[-1, 0], [0, 0]] }, { kind: 'Quadratic', points: [[0, 1], [1, 2]] }], width: 2, miter: 100, cap: 0, output: idMatrix, expected: 'path', stripCount: 2, supplementCount: 1, curvedSupplement: true },
  { name: 'reversed quadratic circles use adjusted contact', records: [{ kind: 'Move', points: [[-2, 1]] }, { kind: 'Quadratic', points: [[-1, 0], [0, 0]] }, { kind: 'Quadratic', points: [[-1, 0], [-2, 1]] }], width: 2, miter: 100, cap: 0, output: idMatrix, expected: 'path', stripCount: 2, supplementCount: 1, curvedSupplement: true },
  { name: 'same forward tangent has no corner supplement', records: [{ kind: 'Move', points: [[-2, 1]] }, { kind: 'Quadratic', points: [[-1, 0], [0, 0]] }, { kind: 'Quadratic', points: [[1, 0], [2, 1]] }], width: 2, miter: 4, cap: 0, output: idMatrix, expected: 'path', stripCount: 2, supplementCount: 0 },
  { name: 'cubic endpoint curvature drives its following corner', records: [{ kind: 'Move', points: [[-3, 2]] }, { kind: 'Cubic', points: [[-2, 1], [-1, 0], [0, 0]] }, { kind: 'Line', points: [[0, 2]] }], width: 2, miter: 4, cap: 0, output: idMatrix, expected: 'path', stripCount: 2, supplementCount: 1, curvedSupplement: true },
]
const arity = { Move: 1, Line: 1, Quadratic: 2, Cubic: 3, Close: 0 } as const
function checkedRecords(records: readonly PathRecord[], bounded: boolean): void {
  for (const record of records) {
    assert.ok(Object.hasOwn(arity, record.kind))
    assert.equal(record.points.length, arity[record.kind as keyof typeof arity])
    for (const point of record.points) {
      assert.equal(point.length, 2)
      for (const coordinate of point) {
        assert.equal(typeof coordinate, 'number'); assert.ok(Number.isFinite(coordinate))
        if (bounded) assert.ok(Math.abs(coordinate!) <= 1e9)
      }
    }
  }
}
type Point = readonly [number, number]
function point(record: PathRecord, index: number): Point {
  const p = record.points[index]!
  return [p[0]!, p[1]!]
}
function coefficients(values: readonly number[]): readonly number[] {
  const [a = 0, b = 0, c = 0, d = 0] = values
  if (values.length === 2) return [a, b - a]
  if (values.length === 3) return [a, 2 * (b - a), a - 2 * b + c]
  return [a, 3 * (b - a), 3 * (a - 2 * b + c), -a + 3 * b - 3 * c + d]
}
// Integral of x dy - y dx over each actual native polynomial curve. This
// checks orientation for these fixed outputs; it does not certify simplicity.
function contourAreas(records: readonly PathRecord[]): readonly number[] {
  const areas: number[] = []
  let start: Point | undefined, current: Point | undefined, area = 0
  function segment(points: readonly Point[]): void {
    assert.ok(start)
    const x = coefficients(points.map(p => p[0] - start![0])), y = coefficients(points.map(p => p[1] - start![1]))
    for (let i = 0; i < x.length; i++) for (let j = 1; j < x.length; j++) area += (x[i]! * y[j]! - y[i]! * x[j]!) * j / (i + j)
    current = points[points.length - 1]
  }
  for (const record of records) {
    if (record.kind === 'Move') {
      assert.equal(start, undefined, 'supplement contours must close before the next Move')
      start = current = point(record, 0); area = 0
    } else {
      assert.ok(start && current, 'contour starts with Move')
      if (record.kind === 'Close') { segment([current, start]); areas.push(area / 2); start = current = undefined }
      else segment([current, ...record.points.map((_, i) => point(record, i))])
    }
  }
  assert.equal(start, undefined, 'every supplement contour has an explicit Close')
  return areas
}
function checkObservation(row: Observation, vector: Vector): readonly number[] {
  assert.equal(row.name, vector.name)
  assert.ok(row.inputFinite && row.stripsFinite && row.supplementsFinite && row.baseFinite)
  checkedRecords(row.input!.records, false); checkedRecords(row.strips, false); checkedRecords(row.supplements, false); checkedRecords(row.base, false)
  assert.ok(row.outputBudgetCommands <= 32768 && row.collectorBudgetCommands <= 32768)
  if (vector.expected === 'null') { assert.equal(row.outline, null); return [] }
  assert.ok(row.collectorValid && row.outline && row.outlineFinite && row.outline.finite)
  checkedRecords(row.outline.records, true)
  if (vector.expected === 'empty') assert.deepEqual(row.outline.records, [])
  else assert.ok(row.outline.records.length > 0)
  for (const record of row.outline.records) for (const p of record.points) {
    const [a, b, c, d, e, f] = vector.output.map(Number)
    assert.ok(Math.abs(a! * p[0]! + c! * p[1]! + e!) <= 1e9)
    assert.ok(Math.abs(b! * p[0]! + d! * p[1]! + f!) <= 1e9)
  }
  const strips = row.strips.filter(r => r.kind === 'Move').length
  assert.equal(row.strips.length, 2 * strips, 'each strip is isolated Move plus one segment')
  row.strips.forEach((r, i) => assert.ok(i % 2 === 0 ? r.kind === 'Move' : ['Line', 'Quadratic', 'Cubic'].includes(r.kind)))
  if (vector.stripCount !== undefined) assert.equal(strips, vector.stripCount)
  const areas = contourAreas(row.supplements)
  // Every prepared quarter arc must finish at the stored endpoint, so its
  // following reconciliation Line has zero length and cannot reverse an edge.
  row.supplements.forEach((record, index) => {
    if (record.kind !== 'Cubic') return
    const next = row.supplements[index + 1]
    assert.ok(next)
    assert.equal(next.kind, 'Line', 'one cubic is emitted for one prepared quarter arc')
    assert.deepEqual(record.points[2], next.points[0], 'native cubic keeps the exact prepared endpoint')
  })
  for (const area of areas) assert.ok(area < 0, 'fixed native supplement has negative signed area: ' + area)
  if (vector.supplementCount !== undefined) assert.equal(areas.length, vector.supplementCount)
  if (vector.areaTargets) {
    assert.equal(areas.length, vector.areaTargets.length)
    areas.forEach((area, i) => assert.ok(Math.abs(area - vector.areaTargets![i]!) < 0.001, 'native polynomial area agrees with the independent shape within 0.001 square units'))
  }
  if (vector.curvedSupplement) assert.ok(row.supplements.some(r => r.kind === 'Cubic'), 'prepared arc produced an actual cubic')
  const degree = (kind: string): number => kind === 'Cubic' ? 3 : kind === 'Quadratic' ? 2 : 1
  const copies = row.supplements.length ? 1 + row.base.reduce((total, r) => total + degree(r.kind), 0) : 0
  const expected = [...row.base]
  for (let i = 0; i < copies; i++) expected.push(...row.supplements)
  assert.deepEqual(row.outline.records, expected, 'base plus B+1 copies of actual native supplements')
  const combinedCost = row.supplements.length ? 2 * expected.length : 0
  assert.equal(row.outputBudgetCommands, row.collectorBudgetCommands + row.base.length + row.supplements.length + combinedCost)
  const cost = row.outputBudgetCommands - (vector.initialCommands ?? 0)
  assert.equal(row.boundaries.length, cost ? 2 : 0)
  if (cost) {
    const [exact, short] = row.boundaries
    assert.equal(exact!.initial, 32768 - cost); assert.equal(exact!.commands, 32768); assert.ok(exact!.finite)
    assert.deepEqual(exact!.outline, row.outline, 'exact remaining work is admitted')
    assert.equal(short!.initial, 32769 - cost); assert.equal(short!.outline, null); assert.ok(short!.commands <= 32768)
  }
  return areas
}
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => { bytes += value.length; if (bytes > outputLimit) { reject(Error('Fixed SVG geometry fixture output limit exceeded')); return } parts.push(value) }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Fixed SVG geometry fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}
test('opt-in fixed CoreGraphics path geometry is captured without rendering', {
  skip: process.platform !== 'darwin' || process.env.TOCKTEAM_RAYCAST_FIXED_NATIVE_GEOMETRY !== '1',
  timeout: 120_000,
}, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-fixed-geometry-')), root = temporary + '.noindex'
  renameSync(temporary, root); chmodSync(root, 0o700)
  const rootIdentity = lstatSync(root), compilerPids: number[] = [], childPids: number[] = []
  const ownedChildren: ChildProcess[] = []
  let workFailed = false
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'geometry.mm'), binary = join(root, 'geometry')
    // Preserve HOME without inheriting dynamic-loader overrides into the private processes.
    const environment = { PATH: '/usr/bin:/bin:/usr/sbin:/sbin', ...(process.env.HOME ? { HOME: process.env.HOME } : {}), TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules }
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, '-I' + fileURLToPath(new URL('../src/', import.meta.url)), '-framework', 'Foundation', '-framework', 'AppKit', '-framework', 'CoreGraphics', '-framework', 'CoreText', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: environment,
    })
    ownedChildren.push(compiler)
    const built = await runOwned(compiler, '', 60_000, 2 * 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, 'Fixed native geometry compiler failed: ' + built.stdout + built.stderr); assert.equal(built.stderr, '')
    const binaryBytes = readFileSync(binary)
    assert.equal(binaryBytes.readUInt32BE(0), 0xcafebabe); assert.equal(binaryBytes.readUInt32BE(4), 2)
    assert.deepEqual([binaryBytes.readUInt32BE(8), binaryBytes.readUInt32BE(28)].sort(), [0x01000007, 0x0100000c])
    t.diagnostic('universal native fixture: ' + JSON.stringify({ bytes: binaryBytes.length, sha256: createHash('sha256').update(binaryBytes).digest('hex'), architectures: ['arm64', 'x86_64'], executedArchitecture: process.arch }))
    const selected = vectors
    const input = selected.map(vector => JSON.stringify(vector)).join('\n') + '\n'
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'], env: environment })
    ownedChildren.push(reader)
    const result = await runOwned(reader, input, 20_000, 4 * 1024 * 1024, pid => childPids.push(pid))
    assert.equal(result.code, 0, 'Fixed native geometry child failed: ' + result.stderr); assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, selected.length)
    t.diagnostic('captured fixed native geometry JSON: ' + JSON.stringify(actual))
    const failures: Error[] = [], summary: unknown[] = []
    actual.forEach((row, i) => {
      try { summary.push({ name: row.name, areas: checkObservation(row, selected[i]!), input: row.input?.records.length, strips: row.strips.length, supplements: row.supplements.length, base: row.base.length, output: row.outline?.records.length, commands: row.outputBudgetCommands }) }
      catch (cause) { failures.push(new Error(row.name, { cause })) }
    })
    t.diagnostic('fixed native geometry summaries: ' + JSON.stringify(summary))
    if (failures.length) throw new AggregateError(failures, failures.length + ' fixed native geometry cases failed')
    t.diagnostic(selected.length + ' fixed native path cases; finite orientation and work boundaries only; no simplicity certificate or rendering')
  } catch (error) { workFailed = true; throw error } finally {
    const retired = ownedChildren.every(child => hasOwnedChildRetired(child, { group: true }))
    if (!retired) {
      t.diagnostic('retained private root ' + root + ': owned process-group retirement remains unproved')
      if (!workFailed) throw Error('Native fixture retirement remains unproved; private root retained')
    } else {
      const after = lstatSync(root)
      assert.equal(after.dev, rootIdentity.dev, 'private root device identity unchanged'); assert.equal(after.ino, rootIdentity.ino, 'private root inode identity unchanged')
      assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
      assert.equal(after.uid, rootIdentity.uid); assert.equal(after.uid, process.getuid?.())
      assert.equal(after.mode, rootIdentity.mode); assert.equal(after.mode & 0o777, 0o700)
      assert.equal(realpathSync(root), root)
      rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
      t.diagnostic('private .noindex root identity-checked and removed; compiler [' + compilerPids.join(',') + '] and child [' + childPids.join(',') + '] positively retired')
    }
  }
})
