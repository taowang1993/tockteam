// Foundation-only supplied-data checks for the bounded SVG stroke stream.
// Synthetic public stream inputs only; the fixture never calls a drawing API.
import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
// @ts-expect-error First-party macOS compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error First-party cleanup owns the exact detached child and its process group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const nativeSource = String.raw`#import <Foundation/Foundation.h>
#include "user-raycast-menu-svg-stroke-stream.h"
#include <iostream>
#include <limits>
#include <optional>
#include <stdexcept>
#include <string>
namespace StreamAPI = UserRaycastMenuSVGStrokeStream;
namespace Emit = UserRaycastMenuSVGStrokeEmit;
using StreamPoint = UserRaycastMenuSVGStrokeStream::Point;
using Plan = UserRaycastMenuSVGStrokeEmit::Plan;
using StrokeCommand = UserRaycastMenuSVGStrokeJoin::Command;
static double number(id value) {
  if ([value isEqual:@"nan"]) return std::numeric_limits<double>::quiet_NaN();
  if ([value isEqual:@"inf"]) return std::numeric_limits<double>::infinity();
  if ([value isEqual:@"-inf"]) return -std::numeric_limits<double>::infinity();
  if ([value isEqual:@"min"]) return std::numeric_limits<double>::denorm_min();
  return [value respondsToSelector:@selector(doubleValue)] ? [value doubleValue] : std::numeric_limits<double>::quiet_NaN();
}
static StreamPoint streamPoint(NSArray *value) { return {number(value[0]),number(value[1])}; }
static NSString *emitKindName(Emit::Kind kind) {
  switch (kind) { case Emit::Kind::Move: return @"Move"; case Emit::Kind::Line: return @"Line"; case Emit::Kind::Arc: return @"Arc"; case Emit::Kind::Close: return @"Close"; }
  return @"?";
}
static NSDictionary *planObject(const Plan& plan) {
  NSMutableArray *commands=[NSMutableArray arrayWithCapacity:plan.count];
  for (size_t i=0;i<plan.count;i++) {
    const auto& c=plan.commands[i];
    [commands addObject:@{@"kind":emitKindName(c.kind),@"end":@[@(c.end[0]),@(c.end[1])],@"tangent":@[@(c.tangent[0]),@(c.tangent[1])],@"radius":@(c.radius)}];
  }
  return @{@"count":@(plan.count),@"commands":commands};
}
static NSDictionary *stripObject(const StreamAPI::Strip& strip) {
  NSMutableArray *points=[NSMutableArray arrayWithCapacity:strip.count];
  for (size_t i=0;i<strip.count;i++) [points addObject:@[@(strip.points[i][0]),@(strip.points[i][1])]];
  return @{@"start":@[@(strip.start[0]),@(strip.start[1])],@"points":points,@"count":@(strip.count)};
}
static std::optional<StrokeCommand> strokeCommand(NSString *name) {
  if ([name isEqual:@"Move"]) return StrokeCommand::Move;
  if ([name isEqual:@"Line"]) return StrokeCommand::Line;
  if ([name isEqual:@"Quadratic"]) return StrokeCommand::Quadratic;
  if ([name isEqual:@"Cubic"]) return StrokeCommand::Cubic;
  if ([name isEqual:@"Close"]) return StrokeCommand::Close;
  return {};
}
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    StreamAPI::Stream stream(number(row[@"width"]),number(row[@"limit"]),[row[@"cap"] intValue]);
    NSUInteger capacity=row[@"capacity"] ? [row[@"capacity"] unsignedIntegerValue] : NSUIntegerMax;
    NSUInteger denyAt=[row[@"denyAt"] unsignedIntegerValue],reserveCalls=0,stripCalls=0,supplementCalls=0;
    NSMutableArray *reserveAmounts=[NSMutableArray array],*reserveResults=[NSMutableArray array],*stepResults=[NSMutableArray array];
    NSMutableArray *rawStrips=[NSMutableArray array],*rawSupplements=[NSMutableArray array],*rawOrder=[NSMutableArray array],*finishResults=[NSMutableArray array];
    auto reserve=[&](size_t amount) {
      ++reserveCalls; bool allowed=(denyAt==0 || reserveCalls!=denyAt) && amount<=capacity;
      if (allowed && capacity!=NSUIntegerMax) capacity-=amount;
      [reserveAmounts addObject:@(amount)]; [reserveResults addObject:@(allowed)];
      if (reserveCalls==[row[@"throwReserveAt"] unsignedIntegerValue]) throw std::runtime_error("supplied reserve failure");
      return allowed;
    };
    auto stripSink=[&](const StreamAPI::Strip& strip) {
      ++stripCalls;
      if (stripCalls==[row[@"throwStripAt"] unsignedIntegerValue]) throw std::runtime_error("supplied strip failure");
      NSUInteger fail=[row[@"failStripAt"] unsignedIntegerValue]; if (fail && stripCalls==fail) return false;
      [rawStrips addObject:stripObject(strip)]; [rawOrder addObject:@"Strip"]; return true;
    };
    auto supplementSink=[&](const Plan& plan) {
      ++supplementCalls;
      if (supplementCalls==[row[@"throwSupplementAt"] unsignedIntegerValue]) throw std::runtime_error("supplied supplement failure");
      NSUInteger fail=[row[@"failSupplementAt"] unsignedIntegerValue]; if (fail && supplementCalls==fail) return false;
      [rawSupplements addObject:planObject(plan)]; [rawOrder addObject:@"Supplement"]; return true;
    };
    NSArray *steps=[row[@"steps"] isKindOfClass:NSArray.class] ? row[@"steps"] : @[];
    for (NSDictionary *step in steps) {
      if (!stream.valid) break;
      if (!reserve(1)) { stream.valid=false; [stepResults addObject:@NO]; break; }
      NSString *name=[step[@"kind"] isKindOfClass:NSString.class] ? step[@"kind"] : @"";
      auto kind=strokeCommand(name);
      NSArray *rawPoints=[step[@"points"] isKindOfClass:NSArray.class] ? step[@"points"] : @[];
      std::array<StreamPoint,3> points{};
      for (size_t i=0;i<std::min((size_t)rawPoints.count,points.size());i++) points[i]=streamPoint(rawPoints[i]);
      size_t count=step[@"countOverride"] ? [step[@"countOverride"] unsignedIntegerValue] : rawPoints.count;
      const StreamPoint *pointer=([step[@"nullPoints"] boolValue] || !rawPoints.count) ? nullptr : points.data();
      bool accepted=stream.accept(kind.value_or(static_cast<StrokeCommand>(99)),pointer,count,reserve,stripSink,supplementSink);
      [stepResults addObject:@(accepted)];
      if (!accepted || !stream.valid) break;
    }
    NSUInteger finishCount=[row[@"finishTwice"] boolValue] ? 2 : 1;
    for (NSUInteger i=0;i<finishCount;i++) [finishResults addObject:@(stream.finish(reserve,supplementSink))];
    NSMutableArray *probes=[NSMutableArray array];
    if ([row[@"probeFailure"] boolValue] && !stream.valid) {
      StreamPoint extra{99,99}; auto before=reserveCalls,oldStrips=stripCalls,oldSupplements=supplementCalls;
      bool accepted=stream.accept(StrokeCommand::Line,&extra,1,reserve,stripSink,supplementSink);
      bool finished=stream.finish(reserve,supplementSink);
      [probes addObject:@{@"accept":@(accepted),@"finish":@(finished),@"extraReservations":@(reserveCalls-before),@"extraStripCalls":@(stripCalls-oldStrips),@"extraSupplementCalls":@(supplementCalls-oldSupplements)}];
    }
    if ([row[@"afterFinishProbe"] boolValue] && stream.finished) {
      StreamPoint extra{99,99}; auto before=reserveCalls,oldStrips=stripCalls,oldSupplements=supplementCalls;
      bool accepted=stream.accept(StrokeCommand::Line,&extra,1,reserve,stripSink,supplementSink);
      bool done=stream.finish(reserve,supplementSink);
      [probes addObject:@{@"accept":@(accepted),@"finish":@(done),@"extraReservations":@(reserveCalls-before),@"extraStripCalls":@(stripCalls-oldStrips),@"extraSupplementCalls":@(supplementCalls-oldSupplements)}];
    }
    id published=(stream.valid && stream.finished) ? @{@"strips":rawStrips,@"supplements":rawSupplements,@"order":rawOrder} : NSNull.null;
    NSDictionary *output=@{@"name":row[@"name"] ?: NSNull.null,@"valid":@(stream.valid),@"finished":@(stream.finished),@"stepResults":stepResults,@"finishResults":finishResults,@"reserveAmounts":reserveAmounts,@"reserveResults":reserveResults,@"rawStrips":rawStrips,@"rawSupplements":rawSupplements,@"rawOrder":rawOrder,@"published":published,@"probes":probes,@"stripCalls":@(stripCalls),@"supplementCalls":@(supplementCalls)};
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Point = readonly [number, number]
type InputPoint = readonly [number | string, number | string]
type InputStep = Readonly<{ kind: 'Move' | 'Line' | 'Quadratic' | 'Cubic' | 'Close' | string; points?: readonly InputPoint[]; countOverride?: number; nullPoints?: boolean }>
type Strip = Readonly<{ start: Point; points: readonly Point[]; count: number }>
type PlanCommand = Readonly<{ kind: 'Move' | 'Line' | 'Arc' | 'Close'; end: Point; tangent: Point; radius: number }>
type Plan = Readonly<{ count: number; commands: readonly PlanCommand[] }>
type EventSet = Readonly<{ strips: readonly Strip[]; supplements: readonly Plan[]; order?: readonly ('Strip' | 'Supplement')[] }>
type Vector = Readonly<{
  name: string; width: number | string; limit: number | string; cap: number; steps: readonly InputStep[]
  capacity?: number; denyAt?: number; failStripAt?: number; failSupplementAt?: number
  throwReserveAt?: number; throwStripAt?: number; throwSupplementAt?: number
  finishTwice?: boolean; probeFailure?: boolean; afterFinishProbe?: boolean
  expectedValid: boolean; expectedFinished: boolean; expectedStepResults: readonly boolean[]; expectedFinishResults: readonly boolean[]
  expectedReserveAmounts: readonly number[]; expectedReserveResults: readonly boolean[]; expectedEvents: EventSet | null
  expectedPrivateEvents?: EventSet
  expectedSinkAttempts?: readonly [number, number]
  expectedProbes?: readonly Readonly<Record<string, boolean | number>>[]
}>
type Observation = Readonly<{
  name: string; valid: boolean; finished: boolean; stepResults: readonly boolean[]; finishResults: readonly boolean[]
  reserveAmounts: readonly number[]; reserveResults: readonly boolean[]; rawStrips: readonly Strip[]; rawSupplements: readonly Plan[]; rawOrder: readonly ('Strip' | 'Supplement')[]
  published: EventSet | null; probes: readonly Readonly<Record<string, boolean | number>>[]
  stripCalls: number; supplementCalls: number
}>
type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
const pt = (x: number, y: number): Point => [x, y]
const pointCircle: Plan = { count: 10, commands: [
  { kind: 'Move', end: pt(1, 0), tangent: pt(0, 0), radius: 0 },
  { kind: 'Arc', end: pt(0, -1), tangent: pt(1, -1), radius: 1 }, { kind: 'Line', end: pt(0, -1), tangent: pt(0, 0), radius: 0 },
  { kind: 'Arc', end: pt(-1, 0), tangent: pt(-1, -1), radius: 1 }, { kind: 'Line', end: pt(-1, 0), tangent: pt(0, 0), radius: 0 },
  { kind: 'Arc', end: pt(0, 1), tangent: pt(-1, 1), radius: 1 }, { kind: 'Line', end: pt(0, 1), tangent: pt(0, 0), radius: 0 },
  { kind: 'Arc', end: pt(1, 0), tangent: pt(1, 1), radius: 1 }, { kind: 'Line', end: pt(1, 0), tangent: pt(0, 0), radius: 0 },
  { kind: 'Close', end: pt(0, 0), tangent: pt(0, 0), radius: 0 },
] }
const noEvents: EventSet = { strips: [], supplements: [] }
const strip = (start: Point, ...points: Point[]): Strip => ({ start, points, count: points.length })
const base = (name: string, steps: readonly InputStep[], amounts: readonly number[], valid = true): Vector => ({
  name, width: 2, limit: 4, cap: 0, steps, expectedValid: valid, expectedFinished: valid,
  expectedStepResults: steps.map(() => valid), expectedFinishResults: [valid], expectedReserveAmounts: amounts,
  expectedReserveResults: amounts.map(() => true), expectedEvents: valid ? noEvents : null,
})
// Static additions for the parent-owned stroke-stream vector table.
// These are supplied-data expectations derived from polygon and circle geometry.
const strokeStreamMiterPlan = (p: Point, b: Point, m: Point, a: Point): Plan => ({
  count: 6,
  commands: [
    { kind: 'Move', end: p, tangent: pt(0, 0), radius: 0 },
    { kind: 'Line', end: b, tangent: pt(0, 0), radius: 0 },
    { kind: 'Line', end: m, tangent: pt(0, 0), radius: 0 },
    { kind: 'Line', end: a, tangent: pt(0, 0), radius: 0 },
    { kind: 'Line', end: p, tangent: pt(0, 0), radius: 0 },
    { kind: 'Close', end: pt(0, 0), tangent: pt(0, 0), radius: 0 },
  ],
})
const strokeStreamRoundCapPlan = (at: Point, outward: Point, h: number): Plan => {
  const length = Math.hypot(outward[0], outward[1]), d = pt(outward[0] / length, outward[1] / length), n = pt(-d[1], d[0])
  const add = (a: Point, b: Point): Point => pt(a[0] + b[0], a[1] + b[1])
  const mul = (a: Point, k: number): Point => pt(a[0] * k, a[1] * k)
  const sub = (a: Point, b: Point): Point => pt(a[0] - b[0], a[1] - b[1])
  const start = add(at, mul(n, h)), end = sub(at, mul(n, h)), mid = add(at, mul(d, h))
  const t1 = add(at, mul(add(n, d), h)), t2 = add(at, mul(sub(d, n), h))
  return { count: 7, commands: [
    { kind: 'Move', end: start, tangent: pt(0, 0), radius: 0 },
    { kind: 'Arc', end: mid, tangent: t1, radius: h }, { kind: 'Line', end: mid, tangent: pt(0, 0), radius: 0 },
    { kind: 'Arc', end, tangent: t2, radius: h }, { kind: 'Line', end, tangent: pt(0, 0), radius: 0 },
    { kind: 'Line', end: start, tangent: pt(0, 0), radius: 0 },
    { kind: 'Close', end: pt(0, 0), tangent: pt(0, 0), radius: 0 },
  ] }
}
const strokeStreamOpenCorner = strokeStreamMiterPlan(pt(2, 0), pt(3, 0), pt(3, -1), pt(2, -1))
const strokeStreamClosedCorner2 = strokeStreamMiterPlan(pt(2, 2), pt(2, 3), pt(3, 3), pt(3, 2))
const strokeStreamClosedCorner3 = strokeStreamMiterPlan(pt(0, 2), pt(-1, 2), pt(-1, 3), pt(0, 3))
const strokeStreamClosedCorner4 = strokeStreamMiterPlan(pt(0, 0), pt(0, -1), pt(-1, -1), pt(-1, 0))
const strokeStreamRoundFallback: Plan = (() => {
  const r = Math.SQRT2, t = 2 * Math.tan(Math.PI / 8)
  const mid1 = pt(1 + r, 1 + r), tangent1 = pt(1 + t, 3), mid2 = pt(3, 1), tangent2 = pt(3, 1 + t)
  return { count: 8, commands: [
    { kind: 'Move', end: pt(1, 1), tangent: pt(0, 0), radius: 0 },
    { kind: 'Line', end: pt(1, 3), tangent: pt(0, 0), radius: 0 },
    { kind: 'Arc', end: mid1, tangent: tangent1, radius: 2 }, { kind: 'Line', end: mid1, tangent: pt(0, 0), radius: 0 },
    { kind: 'Arc', end: mid2, tangent: tangent2, radius: 2 }, { kind: 'Line', end: mid2, tangent: pt(0, 0), radius: 0 },
    { kind: 'Line', end: pt(1, 1), tangent: pt(0, 0), radius: 0 },
    { kind: 'Close', end: pt(0, 0), tangent: pt(0, 0), radius: 0 },
  ] }
})()
const strokeStreamCircleLineCorner: Plan = (() => {
  const alpha = Math.atan2(1, Math.sqrt(8)), c = pt(-1, 1), radius = 3
  const atAngle = (theta: number, multiplier: number): Point => pt(c[0] + multiplier * Math.cos(theta), c[1] + multiplier * Math.sin(theta))
  const middle = atAngle(alpha / 2, radius)
  const tangent1 = atAngle(3 * alpha / 4, radius / Math.cos(alpha / 4))
  const tangent2 = atAngle(alpha / 4, radius / Math.cos(alpha / 4))
  const intersection = pt(Math.sqrt(8) - 1, 2), baseline = pt(1, 2), end = pt(2, 1)
  return { count: 9, commands: [
    { kind: 'Move', end: pt(1, 1), tangent: pt(0, 0), radius: 0 },
    { kind: 'Line', end: baseline, tangent: pt(0, 0), radius: 0 },
    { kind: 'Line', end: intersection, tangent: pt(0, 0), radius: 0 },
    { kind: 'Arc', end: middle, tangent: tangent1, radius },
    { kind: 'Line', end: middle, tangent: pt(0, 0), radius: 0 },
    { kind: 'Arc', end, tangent: tangent2, radius },
    { kind: 'Line', end, tangent: pt(0, 0), radius: 0 },
    { kind: 'Line', end: pt(1, 1), tangent: pt(0, 0), radius: 0 },
    { kind: 'Close', end: pt(0, 0), tangent: pt(0, 0), radius: 0 },
  ] }
})()
const strokeStreamExtraVectors: readonly Vector[] = [
  {
    ...base('open right-angle polyline has interleaved strips and miter join', [
      { kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[2, 0]] }, { kind: 'Line', points: [[2, 2]] },
    ], [1, 1, 2, 1, 28, 4, 6, 2]),
    expectedEvents: {
      strips: [strip(pt(0, 0), pt(2, 0)), strip(pt(2, 0), pt(2, 2))],
      supplements: [strokeStreamOpenCorner],
      order: ['Strip', 'Supplement', 'Strip'],
    },
  },
  {
    ...base('open right-angle polyline adds round caps at finish', [
      { kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[2, 0]] }, { kind: 'Line', points: [[2, 2]] },
    ], [1, 1, 2, 1, 28, 4, 6, 2, 4, 2, 7, 4, 2, 7]),
    cap: 1,
    expectedEvents: {
      strips: [strip(pt(0, 0), pt(2, 0)), strip(pt(2, 0), pt(2, 2))],
      supplements: [
        strokeStreamOpenCorner,
        strokeStreamRoundCapPlan(pt(0, 0), pt(-1, 0), 1),
        strokeStreamRoundCapPlan(pt(2, 2), pt(0, 1), 1),
      ],
      order: ['Strip', 'Supplement', 'Strip', 'Supplement', 'Supplement'],
    },
  },
  {
    ...base('closed rectangle emits all four strips and corner joins', [
      { kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[2, 0]] }, { kind: 'Line', points: [[2, 2]] },
      { kind: 'Line', points: [[0, 2]] }, { kind: 'Close' },
    ], [1, 1, 2, 1, 28, 4, 6, 2, 1, 28, 4, 6, 2, 1, 28, 4, 6, 2, 28, 4, 6]),
    cap: 1,
    expectedEvents: {
      strips: [strip(pt(0, 0), pt(2, 0)), strip(pt(2, 0), pt(2, 2)), strip(pt(2, 2), pt(0, 2)), strip(pt(0, 2), pt(0, 0))],
      supplements: [strokeStreamOpenCorner, strokeStreamClosedCorner2, strokeStreamClosedCorner3, strokeStreamClosedCorner4],
      order: ['Strip', 'Supplement', 'Strip', 'Supplement', 'Strip', 'Supplement', 'Strip', 'Supplement'],
    },
  },
  {
    ...base('coincident moves flush and cap each distinct subpath', [
      { kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[2, 0]] }, { kind: 'Move', points: [[2, 0]] },
      { kind: 'Line', points: [[2, 2]] },
    ], [1, 1, 2, 1, 4, 2, 7, 4, 2, 7, 1, 2, 4, 2, 7, 4, 2, 7]),
    cap: 1,
    expectedEvents: {
      strips: [strip(pt(0, 0), pt(2, 0)), strip(pt(2, 0), pt(2, 2))],
      supplements: [
        strokeStreamRoundCapPlan(pt(0, 0), pt(-1, 0), 1), strokeStreamRoundCapPlan(pt(2, 0), pt(1, 0), 1),
        strokeStreamRoundCapPlan(pt(2, 0), pt(0, -1), 1), strokeStreamRoundCapPlan(pt(2, 2), pt(0, 1), 1),
      ],
      order: ['Strip', 'Supplement', 'Supplement', 'Strip', 'Supplement', 'Supplement'],
    },
  },
  {
    ...base('constant prefixes and suffixes do not change cap topology', [
      { kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[0, 0]] }, { kind: 'Line', points: [[2, 0]] },
      { kind: 'Line', points: [[2, 0]] }, { kind: 'Line', points: [[2, 2]] }, { kind: 'Line', points: [[2, 2]] },
    ], [1, 1, 1, 2, 1, 1, 28, 4, 6, 2, 1, 4, 2, 7, 4, 2, 7]),
    cap: 1,
    expectedEvents: {
      strips: [strip(pt(0, 0), pt(2, 0)), strip(pt(2, 0), pt(2, 2))],
      supplements: [
        strokeStreamOpenCorner,
        strokeStreamRoundCapPlan(pt(0, 0), pt(-1, 0), 1),
        strokeStreamRoundCapPlan(pt(2, 2), pt(0, 1), 1),
      ],
      order: ['Strip', 'Supplement', 'Strip', 'Supplement', 'Supplement'],
    },
  },
  {
    ...base('saturated endpoint curvature produces a round join', [
      { kind: 'Move', points: [[0, 0]] }, { kind: 'Quadratic', points: [[1, 0], [1, 1]] }, { kind: 'Line', points: [[0, 1]] },
    ], [1, 1, 2, 1, 28, 3, 8, 2]),
    width: 4,
    expectedEvents: {
      strips: [strip(pt(0, 0), pt(1, 0), pt(1, 1)), strip(pt(1, 1), pt(0, 1))],
      supplements: [strokeStreamRoundFallback],
      order: ['Strip', 'Supplement', 'Strip'],
    },
  },
  {
    ...base('variable-curvature quadratic-line join uses independently defined circle', [
      { kind: 'Move', points: [[0, 0]] }, { kind: 'Quadratic', points: [[1, 0], [1, 1]] }, { kind: 'Line', points: [[0, 1]] },
    ], [1, 1, 2, 1, 28, 4, 9, 2]),
    width: 2,
    expectedEvents: {
      strips: [strip(pt(0, 0), pt(1, 0), pt(1, 1)), strip(pt(1, 1), pt(0, 1))],
      supplements: [strokeStreamCircleLineCorner],
      order: ['Strip', 'Supplement', 'Strip'],
    },
  },
]


// Reuse independent contour oracles while checking publication and admission.
const streamCappedCorner = strokeStreamExtraVectors[1]!
const streamCappedEvents = streamCappedCorner.expectedEvents!
const streamFirstStrip: EventSet = { strips: streamCappedEvents.strips.slice(0, 1), supplements: [], order: ['Strip'] }
const streamFirstJoin: EventSet = { strips: streamFirstStrip.strips, supplements: streamCappedEvents.supplements.slice(0, 1), order: ['Strip', 'Supplement'] }
const streamBeforeCaps: EventSet = { strips: streamCappedEvents.strips, supplements: streamCappedEvents.supplements.slice(0, 1), order: ['Strip', 'Supplement', 'Strip'] }
const streamBeforeEndCap: EventSet = { strips: streamCappedEvents.strips, supplements: streamCappedEvents.supplements.slice(0, 2), order: ['Strip', 'Supplement', 'Strip', 'Supplement'] }
const streamFailedProbe = [{ accept: false, finish: false, extraReservations: 0 }]
const streamFailure = (name: string, amounts: readonly number[], steps: readonly boolean[], privateEvents: EventSet): Vector => ({
  ...streamCappedCorner, name, expectedValid: false, expectedFinished: false, expectedEvents: null,
  expectedReserveAmounts: amounts, expectedReserveResults: amounts.map(() => true), expectedStepResults: steps,
  expectedFinishResults: [false], expectedPrivateEvents: privateEvents, probeFailure: true, expectedProbes: streamFailedProbe,
})
// Every admission in one complete path is denied in turn. Prior sink output is
// deliberately observed as private and must never become published.
const streamBudgetPhases: readonly Readonly<{ steps: readonly boolean[]; events: EventSet }>[] = [
  { steps: [false], events: noEvents }, { steps: [true, false], events: noEvents }, { steps: [true, false], events: noEvents },
  { steps: [true, true, false], events: streamFirstStrip }, { steps: [true, true, false], events: streamFirstStrip },
  { steps: [true, true, false], events: streamFirstStrip }, { steps: [true, true, false], events: streamFirstStrip },
  { steps: [true, true, false], events: streamFirstJoin },
  { steps: [true, true, true], events: streamBeforeCaps }, { steps: [true, true, true], events: streamBeforeCaps },
  { steps: [true, true, true], events: streamBeforeCaps },
  { steps: [true, true, true], events: streamBeforeEndCap }, { steps: [true, true, true], events: streamBeforeEndCap },
  { steps: [true, true, true], events: streamBeforeEndCap },
]
const streamBudgetVectors: readonly Vector[] = streamBudgetPhases.map((phase, i) => {
  const amounts = streamCappedCorner.expectedReserveAmounts.slice(0, i + 1)
  return { ...streamFailure('shared admission denial ' + (i + 1), amounts, phase.steps, phase.events), denyAt: i + 1,
    expectedReserveResults: amounts.map((_, j) => j !== i) }
})
const streamCallbackVectors: readonly Vector[] = [
  ...(['false', 'throw'] as const).flatMap(mode => [
    { ...streamFailure('first strip callback ' + mode, [1, 1, 2], [true, false], noEvents),
      ...(mode === 'throw' ? { throwStripAt: 1 } : { failStripAt: 1 }), expectedSinkAttempts: [1, 0] as const },
    { ...streamFailure('join callback ' + mode, [1, 1, 2, 1, 28, 4, 6], [true, true, false], streamFirstStrip),
      ...(mode === 'throw' ? { throwSupplementAt: 1 } : { failSupplementAt: 1 }), expectedSinkAttempts: [1, 1] as const },
    { ...streamFailure('second strip callback ' + mode, [1, 1, 2, 1, 28, 4, 6, 2], [true, true, false], streamFirstJoin),
      ...(mode === 'throw' ? { throwStripAt: 2 } : { failStripAt: 2 }), expectedSinkAttempts: [2, 1] as const },
    { ...streamFailure('start cap callback ' + mode, streamCappedCorner.expectedReserveAmounts.slice(0, 11), [true, true, true], streamBeforeCaps),
      ...(mode === 'throw' ? { throwSupplementAt: 2 } : { failSupplementAt: 2 }), expectedSinkAttempts: [2, 2] as const },
    { ...streamFailure('end cap callback ' + mode, streamCappedCorner.expectedReserveAmounts, [true, true, true], streamBeforeEndCap),
      ...(mode === 'throw' ? { throwSupplementAt: 3 } : { failSupplementAt: 3 }), expectedSinkAttempts: [2, 3] as const },
  ]),
  ...[3, 5, 10].map(call => {
    const phase = streamBudgetPhases[call - 1]!
    return { ...streamFailure('derived reserve throws at ' + call, streamCappedCorner.expectedReserveAmounts.slice(0, call), phase.steps, phase.events), throwReserveAt: call }
  }),
]
const streamLineSteps: readonly InputStep[] = [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[2, 0]] }]
const streamRectangle = strokeStreamExtraVectors[2]!
const streamRectangleEvents = streamRectangle.expectedEvents!
const streamTopologyVectors: readonly Vector[] = [
  { ...base('straight continuation has no supplement callback', [...streamLineSteps, { kind: 'Line', points: [[4, 0]] }], [1, 1, 2, 1, 28, 0, 0, 2]),
    expectedEvents: { strips: [strip(pt(0, 0), pt(2, 0)), strip(pt(2, 0), pt(4, 0))], supplements: [], order: ['Strip', 'Strip'] } },
  { ...streamRectangle, name: 'repeated close does not add a point or terminal cap', steps: [...streamRectangle.steps, { kind: 'Close' }],
    expectedStepResults: [true, true, true, true, true, true], expectedReserveAmounts: [...streamRectangle.expectedReserveAmounts, 1],
    expectedReserveResults: [...streamRectangle.expectedReserveResults, true] },
  { ...streamRectangle, name: 'explicit return to start avoids a duplicate closure strip',
    steps: [...streamRectangle.steps.slice(0, -1), { kind: 'Line', points: [[0, 0]] }, { kind: 'Close' }],
    expectedStepResults: [true, true, true, true, true, true],
    expectedReserveAmounts: [1, 1, 2, 1, 28, 4, 6, 2, 1, 28, 4, 6, 2, 1, 28, 4, 6, 2, 1, 28, 4, 6],
    expectedReserveResults: Array(22).fill(true) as boolean[] },
  { ...streamRectangle, name: 'drawing after close starts a distinct open subpath', steps: [...streamRectangle.steps, { kind: 'Line', points: [[2, 0]] }],
    expectedStepResults: [true, true, true, true, true, true],
    expectedReserveAmounts: [...streamRectangle.expectedReserveAmounts, 1, 2, 4, 2, 7, 4, 2, 7],
    expectedReserveResults: Array(streamRectangle.expectedReserveAmounts.length + 8).fill(true) as boolean[],
    expectedEvents: { strips: [...streamRectangleEvents.strips, strip(pt(0, 0), pt(2, 0))],
      supplements: [...streamRectangleEvents.supplements, strokeStreamRoundCapPlan(pt(0, 0), pt(-1, 0), 1), strokeStreamRoundCapPlan(pt(2, 0), pt(1, 0), 1)],
      order: [...streamRectangleEvents.order!, 'Strip', 'Supplement', 'Supplement'] } },
  { ...base('constant quadratic and cubic form one directionless point', [{ kind: 'Move', points: [[0, 0]] },
      { kind: 'Quadratic', points: [[0, 0], [0, 0]] }, { kind: 'Cubic', points: [[0, 0], [0, 0], [0, 0]] }], [1, 1, 1, 4, 2, 10]),
    cap: 1, expectedEvents: { strips: [], supplements: [pointCircle] } },
  { ...base('supplied constant dash fragments remain separate points', [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[0, 0]] },
      { kind: 'Move', points: [[2, 0]] }, { kind: 'Line', points: [[2, 0]] }], [1, 1, 1, 4, 2, 10, 1, 4, 2, 10]),
    cap: 1, expectedEvents: { strips: [], supplements: [pointCircle, { count: 10, commands: pointCircle.commands.map(c => c.kind === 'Close' ? c :
      { ...c, end: pt(c.end[0] + 2, c.end[1]), tangent: c.kind === 'Arc' ? pt(c.tangent[0] + 2, c.tangent[1]) : c.tangent }) }] } },
  { ...base('open line uses both square terminal caps', streamLineSteps, [1, 1, 2, 4, 4, 6, 4, 4, 6]), cap: 2,
    expectedEvents: { strips: [strip(pt(0, 0), pt(2, 0))], supplements: [
      strokeStreamMiterPlan(pt(0, -1), pt(-1, -1), pt(-1, 1), pt(0, 1)),
      strokeStreamMiterPlan(pt(2, 1), pt(3, 1), pt(3, -1), pt(2, -1))] } },
  { ...base('explicit square point has no invented tangent', [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Close' }], [1, 1, 4, 4, 6]), cap: 2,
    expectedEvents: { strips: [], supplements: [strokeStreamMiterPlan(pt(-1, -1), pt(-1, 1), pt(1, 1), pt(1, -1))] } },
  { ...streamCappedCorner, name: 'terminal finish emits actual caps only once', finishTwice: true, expectedFinishResults: [true, true] },
  { ...streamCappedCorner, name: 'exact cumulative capacity admits the full capped path', capacity: 71 },
  { ...streamFailure('one short cumulative capacity discards all completed private output', streamCappedCorner.expectedReserveAmounts, [true, true, true], streamBeforeEndCap),
    capacity: 70, expectedReserveResults: streamCappedCorner.expectedReserveAmounts.map((_, i) => i !== 13) },
  { ...streamFailure('move flush callback failure rejects the new subpath', [1, 1, 2, 1, 4, 2, 7], [true, true, false], streamFirstStrip),
    steps: [...streamLineSteps, { kind: 'Move', points: [[2, 0]] }], failSupplementAt: 1, expectedSinkAttempts: [1, 1] },
  { ...streamFailure('invalid move is checked before the previous path is capped', [1, 1, 2, 1], [true, true, false], streamFirstStrip),
    steps: [...streamLineSteps, { kind: 'Move', points: [['nan', 0]] }] },
  { ...streamFailure('unknown command rejects after private output', [1, 1, 2, 1], [true, true, false], streamFirstStrip),
    steps: [...streamLineSteps, { kind: 'Unknown' }] },
  { ...streamFailure('overbound coordinate rejects before output', [1, 1], [true, false], noEvents),
    steps: [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[1e9 + 1, 0]] }] },
  { ...base('close before move is rejected', [{ kind: 'Close' }], [1], false), probeFailure: true, expectedProbes: streamFailedProbe },
  { ...base('declared point count above fixed payload is rejected', [{ kind: 'Move', points: [[0, 0]], countOverride: 4 }], [1], false), probeFailure: true, expectedProbes: streamFailedProbe },
  { ...base('non-finite width is rejected before inputs', [], [], false), width: 'nan' },
  { ...base('non-finite miter limit is rejected before inputs', [], [], false), limit: 'inf' },
  { ...base('unrepresentable halfwidth is rejected before inputs', [], [], false), width: 'min' },
  { ...base('negative cap code is rejected before inputs', [], [], false), cap: -1 },
]

const vectors: readonly Vector[] = [
  { ...base('line strip flushes on terminal finish', [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[2, 0]] }], [1, 1, 2]), expectedEvents: { strips: [strip(pt(0, 0), pt(2, 0))], supplements: [] } },
  { ...base('move only does not make a drawable strip', [{ kind: 'Move', points: [[0, 0]] }], [1]), cap: 1 },
  base('empty stream finishes without events', [], []),
  { ...base('quadratic strip preserves its two controls', [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Quadratic', points: [[1, 2], [3, 0]] }], [1, 1, 2]), expectedEvents: { strips: [strip(pt(0, 0), pt(1, 2), pt(3, 0))], supplements: [] } },
  { ...base('cubic strip preserves all three controls', [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Cubic', points: [[1, 2], [2, 2], [3, 0]] }], [1, 1, 2]), expectedEvents: { strips: [strip(pt(0, 0), pt(1, 2), pt(2, 2), pt(3, 0))], supplements: [] } },
  { ...base('constant butt segment has no drawable output', [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[0, 0]] }], [1, 1]), expectedEvents: noEvents },
  { ...base('constant round point flushes its point circle', [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[0, 0]] }], [1, 1, 4, 2, 10]), cap: 1, expectedEvents: { strips: [], supplements: [pointCircle] } },
  { ...base('explicit close after a move creates one point cap', [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Close' }], [1, 1, 4, 2, 10]), cap: 1, expectedEvents: { strips: [], supplements: [pointCircle] } },
  { ...base('repeated close keeps an empty butt stream valid', [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Close' }, { kind: 'Close' }], [1, 1, 1]), expectedEvents: noEvents },
  { ...base('line before move invalidates the stream', [{ kind: 'Line', points: [[2, 0]] }], [1], false), expectedStepResults: [false], probeFailure: true, expectedProbes: [{ accept: false, finish: false, extraReservations: 0 }] },
  { ...base('wrong line count invalidates after move', [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[2, 0]], countOverride: 2 }], [1, 1], false), expectedStepResults: [true, false], probeFailure: true, expectedProbes: [{ accept: false, finish: false, extraReservations: 0 }] },
  { ...base('null line points invalidate after move', [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[2, 0]], nullPoints: true }], [1, 1], false), expectedStepResults: [true, false], probeFailure: true, expectedProbes: [{ accept: false, finish: false, extraReservations: 0 }] },
  { ...base('non-finite line point invalidates after move', [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [['nan', 0]] }], [1, 1], false), expectedStepResults: [true, false], probeFailure: true, expectedProbes: [{ accept: false, finish: false, extraReservations: 0 }] },
  { ...base('invalid width is rejected before inputs', [], [], false), width: 0, expectedFinishResults: [false] },
  { ...base('invalid miter limit is rejected before inputs', [], [], false), limit: 0, expectedFinishResults: [false] },
  { ...base('invalid cap code is rejected before inputs', [], [], false), cap: 3, expectedFinishResults: [false] },
  { ...base('repeated finish is successful and idempotent', [{ kind: 'Move', points: [[0, 0]] }], [1]), finishTwice: true, expectedFinishResults: [true, true], cap: 1 },
  { ...base('accept after terminal finish fails without new reservation', [{ kind: 'Move', points: [[0, 0]] }], [1]), afterFinishProbe: true, expectedProbes: [{ accept: false, finish: false, extraReservations: 0 }], cap: 1, expectedEvents: null, expectedValid: false, expectedFinished: true },
  ...strokeStreamExtraVectors,
  ...streamBudgetVectors,
  ...streamCallbackVectors,
  ...streamTopologyVectors,
]

function assertPoint(actual: readonly number[], expected: Point, label: string): void {
  assert.equal(actual.length, 2, label + ': coordinate pair')
  assert.ok(Number.isFinite(actual[0]) && Number.isFinite(actual[1]), label + ': finite coordinates')
  for (let i = 0; i < 2; i++) assert.ok(Math.abs(actual[i]! - expected[i]!) <= Math.max(Number.MIN_VALUE * 8, Math.abs(expected[i]!) * 1e-11), label + ': coordinate mismatch')
}
function assertPlan(actual: Plan, expected: Plan, label: string): void {
  assert.equal(actual.count, expected.count, label + ': plan count')
  assert.equal(actual.commands.length, expected.commands.length, label + ': serialized commands')
  expected.commands.forEach((want, i) => {
    const got = actual.commands[i]!
    assert.equal(got.kind, want.kind, label + ': command kind')
    assertPoint(got.end, want.end, label + ': command end')
    assertPoint(got.tangent, want.tangent, label + ': command tangent')
    assert.ok(Math.abs(got.radius - want.radius) <= Math.max(Number.MIN_VALUE * 8, Math.abs(want.radius) * 1e-11), label + ': radius')
  })
}
function assertEvents(actual: EventSet | null, expected: EventSet | null, label: string): void {
  if (expected === null) { assert.equal(actual, null, label + ': unpublished'); return }
  assert.ok(actual, label + ': available')
  assert.deepEqual(actual.order, expected.order ?? [...expected.strips.map(() => 'Strip'), ...expected.supplements.map(() => 'Supplement')], label + ': callback order')
  assert.equal(actual.strips.length, expected.strips.length, label + ': strip count')
  expected.strips.forEach((want, i) => {
    const got = actual.strips[i]!
    assert.equal(got.count, want.count, label + ': strip point count')
    assertPoint(got.start, want.start, label + ': strip start')
    assert.equal(got.points.length, want.points.length, label + ': strip controls')
    want.points.forEach((point, j) => assertPoint(got.points[j]!, point, label + ': strip point'))
  })
  assert.equal(actual.supplements.length, expected.supplements.length, label + ': supplement count')
  expected.supplements.forEach((plan, i) => assertPlan(actual.supplements[i]!, plan, label + ': supplement'))
}
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => { bytes += value.length; if (bytes > outputLimit) { reject(Error('Native SVG stroke-stream fixture output limit exceeded')); return } parts.push(value) }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG stroke-stream fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('supplied SVG stroke-stream vectors preserve bounded supplied-data topology', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-stroke-stream-')), root = temporary + '.noindex'
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'stream.mm'), binary = join(root, 'stream')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, '-I' + fileURLToPath(new URL('../src/', import.meta.url)), '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, 'Foundation compiler failed: ' + built.stdout + built.stderr); assert.equal(built.stderr, '')
    const input = vectors.map(vector => JSON.stringify(vector)).join('\n') + '\n'
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, 'Foundation reader failed: ' + result.stderr); assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length)
    const failures: Error[] = []
    vectors.forEach((vector, index) => {
      try {
        const row = actual[index]!
        assert.equal(row.name, vector.name); assert.equal(row.valid, vector.expectedValid); assert.equal(row.finished, vector.expectedFinished)
        assert.deepEqual(row.stepResults, vector.expectedStepResults); assert.deepEqual(row.finishResults, vector.expectedFinishResults)
        assert.deepEqual(row.reserveAmounts, vector.expectedReserveAmounts); assert.deepEqual(row.reserveResults, vector.expectedReserveResults)
        assertEvents({ strips: row.rawStrips, supplements: row.rawSupplements, order: row.rawOrder }, vector.expectedPrivateEvents ?? vector.expectedEvents ?? noEvents, vector.name + ": private output")
        assertEvents(row.published, vector.expectedEvents, vector.name)
        const privateEvents = vector.expectedPrivateEvents ?? vector.expectedEvents ?? noEvents
        assert.deepEqual([row.stripCalls, row.supplementCalls], vector.expectedSinkAttempts ?? [privateEvents.strips.length, privateEvents.supplements.length], vector.name + ': callback attempts')
        assert.deepEqual(row.probes, (vector.expectedProbes ?? []).map(probe => ({ ...probe, extraStripCalls: 0, extraSupplementCalls: 0 })))
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, failures.length + ' supplied SVG stroke-stream vectors failed')
    t.diagnostic(vectors.length + ' supplied command/lifecycle/budget vectors; no graphics API calls')
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device unchanged'); assert.equal(after.ino, identity.ino, 'private root inode unchanged')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic('private .noindex root identity-checked and removed; compiler [' + compilerPids.join(',') + '] and reader [' + readerPids.join(',') + '] retired by runOwned')
  }
})

