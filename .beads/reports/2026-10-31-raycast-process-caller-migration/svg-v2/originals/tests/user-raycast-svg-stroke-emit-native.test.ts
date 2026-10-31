// Complete Foundation-only fixture candidate for tests/user-raycast-svg-stroke-emit-native.test.ts.
// The payload supplies bounded homogeneous contours; this fixture calls only the public
// prepare() API and never constructs, draws, or samples a native graphics path.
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
#include "user-raycast-menu-svg-stroke-emit.h"
#include <algorithm>
#include <array>
#include <iostream>
#include <limits>
#include <optional>
#include <string>
using namespace UserRaycastMenuSVGStrokeEmit;
using InputContour = UserRaycastMenuSVGStrokeClip::Contour;
static double number(id value) {
  if ([value isEqual:@"nan"]) return std::numeric_limits<double>::quiet_NaN();
  if ([value isEqual:@"inf"]) return std::numeric_limits<double>::infinity();
  if ([value isEqual:@"-inf"]) return -std::numeric_limits<double>::infinity();
  return [value respondsToSelector:@selector(doubleValue)] ? [value doubleValue] : std::numeric_limits<double>::quiet_NaN();
}
static UserRaycastMenuSVGStrokeClip::Hom hom(NSArray *value) { return {number(value[0]),number(value[1]),number(value[2])}; }
static NSString *kindName(Kind kind) {
  switch (kind) { case Kind::Move: return @"Move"; case Kind::Line: return @"Line"; case Kind::Arc: return @"Arc"; case Kind::Close: return @"Close"; }
  return @"?";
}
static NSDictionary *planObject(const Plan& plan) {
  NSMutableArray *commands=[NSMutableArray arrayWithCapacity:plan.count];
  for (size_t i=0;i<plan.count;i++) {
    const Command& c=plan.commands[i];
    NSMutableDictionary *command=[@{@"kind":kindName(c.kind),@"end":@[@(c.end[0]),@(c.end[1])],@"tangent":@[@(c.tangent[0]),@(c.tangent[1])],@"radius":@(c.radius)} mutableCopy];
    if (c.kind==Kind::Arc) command[@"controls"]=@[
      @[@(c.controls[0][0]),@(c.controls[0][1])],
      @[@(c.controls[1][0]),@(c.controls[1][1])]
    ];
    [commands addObject:command];
  }
  return @{@"count":@(plan.count),@"commands":commands};
}
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    NSArray *items=[row[@"edges"] isKindOfClass:NSArray.class] ? row[@"edges"] : @[];
    InputContour contour{};
    size_t itemCount=std::min((size_t)items.count,contour.edges.size());
    for (size_t i=0;i<itemCount;i++) {
      NSDictionary *item=items[i]; NSArray *controls=item[@"points"];
      for (size_t j=0;j<3;j++) contour.edges[i].points[j]=hom(controls[j]);
      contour.edges[i].curved=[item[@"curved"] boolValue]; contour.edges[i].source=[item[@"source"] intValue];
    }
    contour.count=row[@"countOverride"] ? [row[@"countOverride"] unsignedIntegerValue] : items.count;
    std::array<double,4> radii{}; NSArray *values=row[@"radii"];
    for (size_t i=0;i<4;i++) radii[i]=number(values[i]);
    NSMutableArray *reserveAmounts=[NSMutableArray array], *reserveResults=[NSMutableArray array];
    NSUInteger denyAt=[row[@"denyAt"] unsignedIntegerValue],remaining=row[@"available"] ? [row[@"available"] unsignedIntegerValue] : 1000000;
    auto reserve=[&](size_t amount) {
      [reserveAmounts addObject:@(amount)]; bool accepted=reserveAmounts.count!=denyAt && amount<=remaining;
      if (accepted) remaining-=amount;
      [reserveResults addObject:@(accepted)]; return accepted;
    };
    id shape=NSNull.null;
    NSMutableArray *shapeCounts=[NSMutableArray array];
    NSUInteger repeat=row[@"repeat"] ? [row[@"repeat"] unsignedIntegerValue] : 1;
    for (NSUInteger i=0;i<repeat;i++) {
      auto plan=prepare(contour,radii,reserve);
      shape=plan ? planObject(*plan) : NSNull.null;
      [shapeCounts addObject:plan ? @(plan->count) : NSNull.null];
    }
    NSDictionary *output=@{@"name":row[@"name"] ?: NSNull.null,@"shape":shape,@"shapeCounts":shapeCounts,@"remaining":@(remaining),@"reserveAmounts":reserveAmounts,@"reserveResults":reserveResults};
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Point = readonly [number, number]
type Hom = readonly [number | string, number | string, number | string]
type InputEdge = Readonly<{ points: readonly [Hom, Hom, Hom]; curved: boolean; source: number }>
type CommandExpected = Readonly<{ kind: 'Move' | 'Line' | 'Arc' | 'Close'; end?: Point; tangent?: Point; radius?: number; controls?: readonly [Point, Point] }>
type Vector = Readonly<{
  name: string
  edges: readonly InputEdge[]
  radii: readonly (number | string)[]
  countOverride?: number
  denyAt?: number
  repeat?: number
  available?: number
  expectedShapeCounts?: readonly (number | null)[]
  expectedRemaining?: number
  expectedReserveAmounts: readonly number[]
  expectedReserveResults: readonly boolean[]
  expected: null | readonly CommandExpected[]
}>
type PlannedCommand = Readonly<{ kind: string; end: Point; tangent: Point; radius: number; controls?: readonly [Point, Point] }>
type Observation = Readonly<{
  name: string
  shape: null | { count: number; commands: readonly PlannedCommand[] }
  reserveAmounts: readonly number[]
  reserveResults: readonly boolean[]
  shapeCounts: readonly (number | null)[]
  remaining: number
}>
type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
function assertClose(actual: unknown, expected: number, label: string): void {
  assert.ok(typeof actual === 'number' && Number.isFinite(actual), `${label} is finite`)
  const tolerance = Math.max(Number.MIN_VALUE * 8, Math.abs(expected) * 1e-11)
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} differs from ${expected} by more than ${tolerance}`)
}
const H = (x: number | string, y: number | string, w: number | string = 1): Hom => [x, y, w]
const L = (start: Point, end: Point, source: number): InputEdge => ({ points: [H(...start), H((start[0] + end[0]) / 2, (start[1] + end[1]) / 2), H(...end)], curved: false, source })
const C = (start: Hom, middle: Hom, end: Hom, source: number): InputEdge => ({ points: [start, middle, end], curved: true, source })
const cmd = (kind: CommandExpected['kind'], end: Point = [0, 0], tangent: Point = [0, 0], radius = 0): CommandExpected => ({ kind, end, tangent, radius })
const sq = Math.SQRT1_2, tanPi8 = Math.tan(Math.PI / 8)
const rightHalfDisc = (): readonly InputEdge[] => [
  L([0, 0], [0, 1], 2), C(H(0, 1), H(1, 0, 0), H(0, -1), 1), L([0, -1], [0, 0], 0),
]
// Additional Vector[] fragment for tests/user-raycast-svg-stroke-emit-native.test.ts.
// Assumes existing InputEdge/Vector/CommandExpected types and H/L/C/cmd helpers.
const circleHalfCommands: readonly CommandExpected[] = [
  cmd('Arc', [0, -1], [1, -1], 1), cmd('Line', [0, -1]),
  cmd('Arc', [-1, 0], [-1, -1], 1), cmd('Line', [-1, 0]),
  cmd('Arc', [0, 1], [-1, 1], 1), cmd('Line', [0, 1]),
  cmd('Arc', [1, 0], [1, 1], 1), cmd('Line', [1, 0]),
]
const circleCycleCommands = (cycles: number): readonly CommandExpected[] => [
  cmd('Move', [1, 0]), ...Array.from({ length: cycles }, () => circleHalfCommands).flat(), cmd('Close'),
]
const squareEdges = (x: number, firstSource: number): readonly InputEdge[] => [
  L([x, 0], [x, 1], firstSource), L([x, 1], [x + 1, 1], (firstSource + 1) % 4),
  L([x + 1, 1], [x + 1, 0], (firstSource + 2) % 4), L([x + 1, 0], [x, 0], (firstSource + 3) % 4),
]
const squareCommands = (startX: number, endX: number, connector = false): readonly CommandExpected[] => [
  cmd('Move', [startX, 0]), cmd('Line', [startX, 1]), cmd('Line', [startX + 1, 1]), cmd('Line', [startX + 1, 0]), cmd('Line', [startX, 0]),
  ...(connector ? [cmd('Line', [endX, 0]), cmd('Line', [endX, 1]), cmd('Line', [endX + 1, 1]), cmd('Line', [endX + 1, 0]), cmd('Line', [endX, 0]), cmd('Line', [startX, 0])] : []),
  cmd('Close'),
]
const sqrtThreeQuarter = Math.sqrt(0.75), invSqrtThree = 1 / Math.sqrt(3)
const emitExtraVectors: readonly Vector[] = [
  {
    name: 'clockwise full circle from two semicircle inputs',
    radii: [1, 1, 0, 0],
    edges: [
      C(H(1, 0), H(0, -1, 0), H(-1, 0), 0),
      C(H(-1, 0), H(0, 1, 0), H(1, 0), 1),
    ],
    expectedReserveAmounts: [2, 10], expectedReserveResults: [true, true], expected: circleCycleCommands(1),
  },
  {
    name: 'twenty-four alternating semicircles fill the exact 98-command limit',
    radii: [1, 1, 0, 0],
    edges: Array.from({ length: 12 }, () => [
      C(H(1, 0), H(0, -1, 0), H(-1, 0), 0),
      C(H(-1, 0), H(0, 1, 0), H(1, 0), 1),
    ] as const).flat(),
    expectedReserveAmounts: [24, 98], expectedReserveResults: [true, true], expected: circleCycleCommands(12),
  },
  {
    name: 'clipped off-center circular cap retains four sixty-degree arc halves',
    radii: [1, 1, 0, 0],
    edges: [
      C(H(0.5, sqrtThreeQuarter), H(-0.5, sqrtThreeQuarter, 0.5), H(-1, 0), 0),
      C(H(-1, 0), H(-0.5, -sqrtThreeQuarter, 0.5), H(0.5, -sqrtThreeQuarter), 1),
      L([0.5, -sqrtThreeQuarter], [0.5, sqrtThreeQuarter], -1),
    ],
    expectedReserveAmounts: [3, 11], expectedReserveResults: [true, true],
    expected: [
      cmd('Move', [0.5, sqrtThreeQuarter]),
      cmd('Arc', [-0.5, sqrtThreeQuarter], [0, 2 * invSqrtThree], 1), cmd('Line', [-0.5, sqrtThreeQuarter]),
      cmd('Arc', [-1, 0], [-1, invSqrtThree], 1), cmd('Line', [-1, 0]),
      cmd('Arc', [-0.5, -sqrtThreeQuarter], [-1, -invSqrtThree], 1), cmd('Line', [-0.5, -sqrtThreeQuarter]),
      cmd('Arc', [0.5, -sqrtThreeQuarter], [0, -2 * invSqrtThree], 1), cmd('Line', [0.5, -sqrtThreeQuarter]),
      cmd('Line', [0.5, sqrtThreeQuarter]), cmd('Close'),
    ],
  },
  {
    name: 'two clockwise squares connected by a retraced line remain one closed contour',
    radii: [0, 0, 0, 0], edges: [...squareEdges(0, 0), L([0, 0], [2, 0], -1), ...squareEdges(2, 0), L([2, 0], [0, 0], -1)],
    expectedReserveAmounts: [10, 12], expectedReserveResults: [true, true], expected: squareCommands(0, 2, true),
  },
  {
    name: 'unused NaN radius rejects during the input scan',
    radii: ['nan', 0, 0, 0], edges: squareEdges(0, 0), expectedReserveAmounts: [4], expectedReserveResults: [true], expected: null,
  },
  {
    name: 'unused negative radius rejects during the input scan',
    radii: [0, 0, 0, -1], edges: squareEdges(0, 0), expectedReserveAmounts: [4], expectedReserveResults: [true], expected: null,
  },
  {
    name: 'unused over-limit finite radius does not affect line-only preparation',
    radii: [0, 0, 1_000_000_001, 0], edges: squareEdges(0, 0), expectedReserveAmounts: [4, 6], expectedReserveResults: [true, true], expected: squareCommands(0, 0),
  },
  {
    name: 'negative source on a curve rejects during the input scan',
    radii: [1, 0, 0, 0], edges: [C(H(1, 0), H(0, -1, 0), H(-1, 0), -1), C(H(-1, 0), H(0, 1, 0), H(1, 0), 1)],
    expectedReserveAmounts: [2], expectedReserveResults: [true], expected: null,
  },
  {
    name: 'out-of-range source on a line rejects during the input scan',
    radii: [0, 0, 0, 0], edges: [L([0, 0], [0, 1], 4), L([0, 1], [0, 0], 0)],
    expectedReserveAmounts: [2], expectedReserveResults: [true], expected: null,
  },
]

const vectors: readonly Vector[] = [
  ...emitExtraVectors,
  ...([1e-300, 1e9] as const).map(radius => ({
    name: `resolved half-disc radius ${radius} keeps scaled endpoint and tangent data`, radii: [0, radius, 0, 0],
    edges: [L([0, 0], [0, radius], 2), C(H(0, radius), H(radius, 0, 0), H(0, -radius), 1), L([0, -radius], [0, 0], 0)],
    expectedReserveAmounts: [3, 8], expectedReserveResults: [true, true],
    expected: [cmd('Move'), cmd('Line', [0, radius]), cmd('Arc', [radius, 0], [radius, radius], radius), cmd('Line', [radius, 0]), cmd('Arc', [0, -radius], [radius, -radius], radius), cmd('Line', [0, -radius]), cmd('Line'), cmd('Close')],
  })),
  {
    name: 'a shallow circular arc whose middle weight rounds to one keeps its turn', radii: [1e8, 0, 0, 0],
    edges: [C(H(0, 0), H(1, -1e-8, 1), H(2, 0), 0), L([2, 0], [0, 0], -1)],
    expectedReserveAmounts: [2, 7], expectedReserveResults: [true, true],
    expected: [cmd('Move'), cmd('Arc', [1, -5e-9], [.5, -5e-9], 1e8), cmd('Line', [1, -5e-9]), cmd('Arc', [2, 0], [1.5, -5e-9], 1e8), cmd('Line', [2, 0]), cmd('Line'), cmd('Close')],
  },
  {
    name: 'rotated boundary-touching half-disc permits auxiliary tangents outside the curve box', radii: [0, 5e8, 0, 0],
    edges: [L([5e8, 5e8], [1e8, 8e8], 2), C(H(1e8, 8e8), H(3e8, 4e8, 0), H(9e8, 2e8), 1), L([9e8, 2e8], [5e8, 5e8], 0)],
    expectedReserveAmounts: [3, 8], expectedReserveResults: [true, true],
    expected: [cmd('Move', [5e8, 5e8]), cmd('Line', [1e8, 8e8]), cmd('Arc', [8e8, 9e8], [4e8, 12e8], 5e8), cmd('Line', [8e8, 9e8]), cmd('Arc', [9e8, 2e8], [12e8, 6e8], 5e8), cmd('Line', [9e8, 2e8]), cmd('Line', [5e8, 5e8]), cmd('Close')],
  },
  {
    name: 'a whole conic exceeding the coordinate bound rejects before plan admission', radii: [0, 5e8, 0, 0],
    edges: [L([7.5e8, 0], [7.5e8, 5e8], 2), C(H(7.5e8, 5e8), H(5e8, 0, 0), H(7.5e8, -5e8), 1), L([7.5e8, -5e8], [7.5e8, 0], 0)],
    expectedReserveAmounts: [3], expectedReserveResults: [true], expected: null,
  },
  {
    name: 'an ellipse cannot be emitted as a circular radius', radii: [0, 1, 0, 0],
    edges: [L([0, 0], [0, 1], 2), C(H(0, 1), H(2, 0, 0), H(0, -1), 1), L([0, -1], [0, 0], 0)],
    expectedReserveAmounts: [3, 8], expectedReserveResults: [true, true], expected: null,
  },
  {
    name: 'a valid conic with an inconsistent supplied radius rejects after plan admission', radii: [0, 2, 0, 0], edges: rightHalfDisc(),
    expectedReserveAmounts: [3, 8], expectedReserveResults: [true, true], expected: null,
  },
  {
    name: 'a curved flag with a collinear tangent intersection rejects after admission', radii: [0, 1, 0, 0],
    edges: [C(H(0, 0), H(1, 0), H(2, 0), 1), L([2, 0], [0, 0], -1)],
    expectedReserveAmounts: [2, 7], expectedReserveResults: [true, true], expected: null,
  },
  {
    name: 'subnormal arc features below the rounding allowance reject', radii: [0, 1e-323, 0, 0],
    edges: [L([0, 0], [0, 1e-323], 2), C(H(0, 1e-323), H(1e-323, 0, 0), H(0, -1e-323), 1), L([0, -1e-323], [0, 0], 0)],
    expectedReserveAmounts: [3, 8], expectedReserveResults: [true, true], expected: null,
  },
  {
    name: 'line midpoint rounding does not alter endpoint-only line planning', radii: [0, 0, 0, 0],
    edges: [{ points: [H(.1, .2), H(.20000000000000004, .30000000000000004), H(.3, .4)], curved: false, source: 0 }, L([.3, .4], [.1, .2], -1)],
    expectedReserveAmounts: [2, 4], expectedReserveResults: [true, true], expected: [cmd('Move', [.1, .2]), cmd('Line', [.3, .4]), cmd('Line', [.1, .2]), cmd('Close')],
  },
  {
    name: 'one cumulative budget exactly admits two complete arc plans', radii: [0, 1, 0, 0], edges: rightHalfDisc(), repeat: 2, available: 22,
    expectedReserveAmounts: [3, 8, 3, 8], expectedReserveResults: [true, true, true, true], expectedShapeCounts: [8, 8], expectedRemaining: 0,
    expected: [cmd('Move'), cmd('Line', [0, 1]), cmd('Arc', [1, 0], [1, 1], 1), cmd('Line', [1, 0]), cmd('Arc', [0, -1], [1, -1], 1), cmd('Line', [0, -1]), cmd('Line'), cmd('Close')],
  },
  {
    name: 'one-unit-short cumulative budget returns no second partial plan', radii: [0, 1, 0, 0], edges: rightHalfDisc(), repeat: 2, available: 21,
    expectedReserveAmounts: [3, 8, 3, 8], expectedReserveResults: [true, true, true, false], expectedShapeCounts: [8, null], expectedRemaining: 7, expected: null,
  },
  {
    name: 'exhausted cumulative budget denies the next input scan', radii: [0, 1, 0, 0], edges: rightHalfDisc(), repeat: 2, available: 11,
    expectedReserveAmounts: [3, 8, 3], expectedReserveResults: [true, true, false], expectedShapeCounts: [8, null], expectedRemaining: 0, expected: null,
  },
  {
    name: 'clockwise square emits move four lines close', radii: [0, 0, 0, 0],
    edges: [L([0, 0], [0, 1], 3), L([0, 1], [1, 1], 2), L([1, 1], [1, 0], 1), L([1, 0], [0, 0], 0)],
    expectedReserveAmounts: [4, 6], expectedReserveResults: [true, true],
    expected: [cmd('Move', [0, 0]), cmd('Line', [0, 1]), cmd('Line', [1, 1]), cmd('Line', [1, 0]), cmd('Line', [0, 0]), cmd('Close')],
  },
  {
    name: 'right half-disc splits its arc into two quarter arcs', radii: [0, 1, 0, 0], edges: rightHalfDisc(),
    expectedReserveAmounts: [3, 8], expectedReserveResults: [true, true],
    expected: [cmd('Move', [0, 0]), cmd('Line', [0, 1]), cmd('Arc', [1, 0], [1, 1], 1), cmd('Line', [1, 0]), cmd('Arc', [0, -1], [1, -1], 1), cmd('Line', [0, -1]), cmd('Line', [0, 0]), cmd('Close')],
  },
  {
    name: 'quarter-circle controls split into the prescribed tangent points', radii: [0, 1, 0, 0],
    edges: [L([0, 0], [1, 0], 2), C(H(1, 0), H(sq, -sq, sq), H(0, -1), 1), L([0, -1], [0, 0], 0)],
    expectedReserveAmounts: [3, 8], expectedReserveResults: [true, true],
    expected: [cmd('Move', [0, 0]), cmd('Line', [1, 0]), cmd('Arc', [sq, -sq], [1, -tanPi8], 1), cmd('Line', [sq, -sq]), cmd('Arc', [0, -1], [tanPi8, -1], 1), cmd('Line', [0, -1]), cmd('Line', [0, 0]), cmd('Close')],
  },
  {
    name: 'reflected left half-disc preserves arc order and radius', radii: [0, 1, 0, 0],
    edges: [L([0, 0], [0, -1], 2), C(H(0, -1), H(-1, 0, 0), H(0, 1), 1), L([0, 1], [0, 0], 0)],
    expectedReserveAmounts: [3, 8], expectedReserveResults: [true, true],
    expected: [cmd('Move', [0, 0]), cmd('Line', [0, -1]), cmd('Arc', [-1, 0], [-1, -1], 1), cmd('Line', [-1, 0]), cmd('Arc', [0, 1], [-1, 1], 1), cmd('Line', [0, 1]), cmd('Line', [0, 0]), cmd('Close')],
  },
  {
    name: 'translated radius-two half-disc emits physical command radius', radii: [0, 2, 0, 0],
    edges: [L([10, 20], [10, 22], 2), C(H(10, 22), H(2, 0, 0), H(10, 18), 1), L([10, 18], [10, 20], 0)],
    expectedReserveAmounts: [3, 8], expectedReserveResults: [true, true],
    expected: [cmd('Move', [10, 20]), cmd('Line', [10, 22]), cmd('Arc', [12, 20], [12, 22], 2), cmd('Line', [12, 20]), cmd('Arc', [10, 18], [12, 18], 2), cmd('Line', [10, 18]), cmd('Line', [10, 20]), cmd('Close')],
  },
  {
    name: 'empty contour reserves both zero-sized phases', radii: [0, 0, 0, 0], edges: [], expectedReserveAmounts: [0, 0], expectedReserveResults: [true, true], expected: [],
  },
  {
    name: 'count above fixed contour capacity rejects before callback', radii: [0, 0, 0, 0], edges: [], countOverride: 25, expectedReserveAmounts: [], expectedReserveResults: [], expected: null,
  },
  {
    name: 'disconnected contour rejects after input scan reservation', radii: [0, 0, 0, 0], edges: [L([0, 0], [1, 0], 0), L([2, 0], [0, 0], 1)], expectedReserveAmounts: [2], expectedReserveResults: [true], expected: null,
  },
  {
    name: 'non-finite homogeneous coordinate rejects after input scan reservation', radii: [0, 0, 0, 0], edges: [
      { points: [H(0, 0), H('inf', 0), H('inf', 0)], curved: false, source: 0 },
      { points: [H('inf', 0), H(0, 0), H(0, 0)], curved: false, source: 1 },
    ], expectedReserveAmounts: [2], expectedReserveResults: [true], expected: null,
  },
  {
    name: 'negative rational middle weight rejects before plan reservation', radii: [0, 1, 0, 0], edges: [L([0, 0], [0, 1], 2), C(H(0, 1), H(1, 0, -0.01), H(0, -1), 1), L([0, -1], [0, 0], 0)], expectedReserveAmounts: [3], expectedReserveResults: [true], expected: null,
  },
  {
    name: 'middle weight above one rejects before plan reservation', radii: [0, 1, 0, 0], edges: [L([0, 0], [0, 1], 2), C(H(0, 1), H(1, 0, 1.01), H(0, -1), 1), L([0, -1], [0, 0], 0)], expectedReserveAmounts: [3], expectedReserveResults: [true], expected: null,
  },
  {
    name: 'non-unit endpoint homogeneous weight rejects before plan reservation', radii: [0, 1, 0, 0], edges: [L([0, 0], [0, 1], 2), C(H(0, 1, 0.99), H(1, 0, 0), H(0, -1), 1), L([0, -1], [0, 0], 0)], expectedReserveAmounts: [3], expectedReserveResults: [true], expected: null,
  },
  {
    name: 'curved edge with unknown source radius rejects before plan reservation', radii: [0, 1, 0, 0], edges: [L([0, 0], [0, 1], 2), C(H(0, 1), H(1, 0, 0), H(0, -1), 4), L([0, -1], [0, 0], 0)], expectedReserveAmounts: [3], expectedReserveResults: [true], expected: null,
  },
  ...([0, -1, 'inf', 1_000_000_001] as const).map(radius => ({
    name: `invalid curve radius ${String(radius)} rejects before plan reservation`, radii: [0, radius, 0, 0] as const,
    edges: rightHalfDisc(), expectedReserveAmounts: [3], expectedReserveResults: [true], expected: null,
  })),
  {
    name: 'denial of first reserve phase stops before plan sizing', radii: [0, 0, 0, 0],
    edges: [L([0, 0], [0, 1], 3), L([0, 1], [1, 1], 2), L([1, 1], [1, 0], 1), L([1, 0], [0, 0], 0)],
    denyAt: 1, expectedReserveAmounts: [4], expectedReserveResults: [false], expected: null,
  },
  {
    name: 'denial of exact plan-size reserve stops before command storage', radii: [0, 0, 0, 0],
    edges: [L([0, 0], [0, 1], 3), L([0, 1], [1, 1], 2), L([1, 1], [1, 0], 1), L([1, 0], [0, 0], 0)],
    denyAt: 2, expectedReserveAmounts: [4, 6], expectedReserveResults: [true, false], expected: null,
  },
  {
    name: 'counterclockwise right half-disc uses positive-sweep cubic tangents', radii: [0, 1, 0, 0],
    edges: [
      L([0, 0], [0, -1], 2), C(H(0, -1), H(1, 0, 0), H(0, 1), 1), L([0, 1], [0, 0], 0),
    ],
    expectedReserveAmounts: [3, 8], expectedReserveResults: [true, true],
    expected: [
      cmd('Move', [0, 0]), cmd('Line', [0, -1]), cmd('Arc', [1, 0], [1, -1], 1), cmd('Line', [1, 0]),
      cmd('Arc', [0, 1], [1, 1], 1), cmd('Line', [0, 1]), cmd('Line', [0, 0]), cmd('Close'),
    ],
  },
]

const cubicK90 = 4 / 3 * Math.tan(Math.PI / 8)
const cubicK45 = 4 / 3 * Math.tan(Math.PI / 16)
const cubicSQ = Math.SQRT1_2
const clockwiseCircleQuarterControls: readonly [Point, Point][] = [
  [[1, -cubicK90], [cubicK90, -1]],
  [[-cubicK90, -1], [-1, -cubicK90]],
  [[-1, cubicK90], [-cubicK90, 1]],
  [[cubicK90, 1], [1, cubicK90]],
]
const endpointCubicExpectations: Readonly<Record<string, Readonly<Record<number, readonly [Point, Point]>>>> = {
  'right half-disc splits its arc into two quarter arcs': {
    2: [[cubicK90, 1], [1, cubicK90]],
    4: [[1, -cubicK90], [cubicK90, -1]],
  },
  'quarter-circle controls split into the prescribed tangent points': {
    2: [[1, -cubicK45], [cubicSQ * (1 + cubicK45), -cubicSQ * (1 - cubicK45)]],
    4: [[cubicSQ * (1 - cubicK45), -cubicSQ * (1 + cubicK45)], [cubicK45, -1]],
  },
  'reflected left half-disc preserves arc order and radius': {
    2: [[-cubicK90, -1], [-1, -cubicK90]],
    4: [[-1, cubicK90], [-cubicK90, 1]],
  },
  'translated radius-two half-disc emits physical command radius': {
    2: [[10 + 2 * cubicK90, 22], [12, 20 + 2 * cubicK90]],
    4: [[12, 20 - 2 * cubicK90], [10 + 2 * cubicK90, 18]],
  },
  'clockwise full circle from two semicircle inputs': {
    1: clockwiseCircleQuarterControls[0]!,
    3: clockwiseCircleQuarterControls[1]!,
    5: clockwiseCircleQuarterControls[2]!,
    7: clockwiseCircleQuarterControls[3]!,
  },
  'twenty-four alternating semicircles fill the exact 98-command limit': Object.fromEntries(
    Array.from({ length: 12 }, (_, cycle) => clockwiseCircleQuarterControls.map((controls, quarter) => [
      1 + 8 * cycle + 2 * quarter, controls,
    ] as const)).flat(),
  ),
  ...Object.fromEntries(([1e-300, 1e9] as const).map(radius => [
    `resolved half-disc radius ${radius} keeps scaled endpoint and tangent data`,
    {
      2: [[cubicK90 * radius, radius], [radius, cubicK90 * radius]],
      4: [[radius, -cubicK90 * radius], [cubicK90 * radius, -radius]],
    },
  ])),
  'counterclockwise right half-disc uses positive-sweep cubic tangents': {
    2: [[cubicK90, -1], [1, -cubicK90]],
    4: [[1, cubicK90], [cubicK90, 1]],
  },
}

function normalized(vector: Point, label: string): Point {
  const scale = Math.max(Math.abs(vector[0]), Math.abs(vector[1]))
  assert.ok(Number.isFinite(scale) && scale > 0, `${label} is a finite nonzero direction`)
  const x = vector[0] / scale, y = vector[1] / scale, length = Math.hypot(x, y)
  assert.ok(Number.isFinite(length) && length > 0, `${label} normalizes safely`)
  return [x / length, y / length]
}
function assertArcControls(vector: Vector, row: Observation): void {
  assert.ok(row.shape, `${vector.name}: expected a command plan`)
  const byCommand = endpointCubicExpectations[vector.name] ?? {}
  for (const [rawIndex, expectedControls] of Object.entries(byCommand)) {
    const commandIndex = Number(rawIndex), got: PlannedCommand = row.shape.commands[commandIndex]!
    assert.equal(got.kind, 'Arc', `${vector.name}: command ${commandIndex} is an Arc`)
    assert.ok(Array.isArray(got.controls) && got.controls.length === 2,
      `${vector.name}: Arc has exactly two fixed-size cubic controls`)
    for (let controlIndex = 0; controlIndex < 2; controlIndex++) {
      assertClose(got.controls[controlIndex]![0], expectedControls[controlIndex]![0], `${vector.name}: command ${commandIndex} control ${controlIndex} x`)
      assertClose(got.controls[controlIndex]![1], expectedControls[controlIndex]![1], `${vector.name}: command ${commandIndex} control ${controlIndex} y`)
    }
    const start = row.shape.commands[commandIndex - 1]!.end, end = got.end
    const firstLeg = normalized([got.controls[0][0] - start[0], got.controls[0][1] - start[1]], `${vector.name}: first cubic handle`)
    const lastLeg = normalized([end[0] - got.controls[1][0], end[1] - got.controls[1][1]], `${vector.name}: last cubic handle`)
    const startTangent = normalized([got.tangent[0] - start[0], got.tangent[1] - start[1]], `${vector.name}: start tangent`)
    const endTangent = normalized([end[0] - got.tangent[0], end[1] - got.tangent[1]], `${vector.name}: end tangent`)
    const cross = (a: Point, b: Point): number => a[0] * b[1] - a[1] * b[0]
    const dot = (a: Point, b: Point): number => a[0] * b[0] + a[1] * b[1]
    assert.ok(dot(firstLeg, startTangent) > 0, `${vector.name}: first cubic handle points along its endpoint tangent`)
    assert.ok(dot(lastLeg, endTangent) > 0, `${vector.name}: second cubic handle points along its endpoint tangent`)
    assert.ok(Math.abs(cross(firstLeg, startTangent)) <= 1e-11, `${vector.name}: first cubic handle is tangent`)
    assert.ok(Math.abs(cross(lastLeg, endTangent)) <= 1e-11, `${vector.name}: second cubic handle is tangent`)
  }
  row.shape.commands.forEach((command, commandIndex) => {
    if (command.kind === 'Arc') {
      assert.ok(Array.isArray(command.controls) && command.controls.length === 2,
        `${vector.name}: Arc ${commandIndex} has exactly two fixed-size cubic controls`)
      for (const [controlIndex, control] of command.controls.entries()) {
        assert.equal(control.length, 2, `${vector.name}: Arc ${commandIndex} control ${controlIndex} has two coordinates`)
        assert.ok(control.every(Number.isFinite), `${vector.name}: Arc ${commandIndex} control ${controlIndex} is finite`)
      }
    } else assert.equal(command.controls, undefined, `${vector.name}: non-Arc ${commandIndex} carries no cubic controls`)
  })
}

async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG stroke-emit fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG stroke-emit fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('supplied SVG stroke emit vectors validate and size public commands before planning', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-stroke-emit-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'emit.mm'), binary = join(root, 'emit')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const input = `${vectors.map(vector => JSON.stringify(vector)).join('\n')}\n`
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation emit reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length)
    const failures: Error[] = []
    vectors.forEach((vector, index) => {
      try {
        const row = actual[index]!
        assert.equal(row.name, vector.name)
        assert.deepEqual(row.reserveAmounts, vector.expectedReserveAmounts)
        assert.deepEqual(row.reserveResults, vector.expectedReserveResults)
        if (vector.expectedShapeCounts) assert.deepEqual(row.shapeCounts, vector.expectedShapeCounts)
        if (vector.expectedRemaining !== undefined) assert.equal(row.remaining, vector.expectedRemaining)
        if (vector.expected === null) { assert.equal(row.shape, null); return }
        assert.ok(row.shape)
        assert.equal(row.shape.count, vector.expected.length)
        assert.equal(row.shape.commands.length, vector.expected.length)
        vector.expected.forEach((want, commandIndex) => {
          const got = row.shape!.commands[commandIndex]!
          assert.equal(got.kind, want.kind, `${vector.name}: command ${commandIndex} kind`)
          const end = want.end ?? [0, 0], tangent = want.tangent ?? [0, 0]
          assertClose(got.end[0], end[0], `${vector.name}: command ${commandIndex} endpoint x`)
          assertClose(got.end[1], end[1], `${vector.name}: command ${commandIndex} endpoint y`)
          assertClose(got.tangent[0], tangent[0], `${vector.name}: command ${commandIndex} tangent x`)
          assertClose(got.tangent[1], tangent[1], `${vector.name}: command ${commandIndex} tangent y`)
          assertClose(got.radius, want.radius ?? 0, `${vector.name}: command ${commandIndex} radius`)
        })
        assertArcControls(vector, row)
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} supplied stroke-emit vectors failed`)
    t.diagnostic(`${vectors.length} supplied homogeneous contour/command-plan vectors; no drawing or graphics API calls`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
