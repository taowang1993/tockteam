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
#include "user-raycast-menu-svg-stroke-arcs.h"
#include <iostream>
#include <limits>
#include <string>
#include <vector>
using namespace UserRaycastMenuSVGStrokeArcs;
using ArcPoint=UserRaycastMenuSVGStrokeClip::Point;
static double number(id value) {
  if ([value isEqual:@"nan"]) return std::numeric_limits<double>::quiet_NaN();
  if ([value isEqual:@"inf"]) return std::numeric_limits<double>::infinity();
  if ([value isEqual:@"-inf"]) return -std::numeric_limits<double>::infinity();
  return [value respondsToSelector:@selector(doubleValue)] ? [value doubleValue] : std::numeric_limits<double>::quiet_NaN();
}
static ArcPoint point(NSArray *value) { return {number(value[0]),number(value[1])}; }
static Endpoint endpoint(NSDictionary *value) { return {point(value[@"tangent"]),number(value[@"bend"])}; }
static NSDictionary *edgeObject(const UserRaycastMenuSVGStrokeClip::Edge& value) {
  NSMutableArray *points=[NSMutableArray arrayWithCapacity:3];
  for (const UserRaycastMenuSVGStrokeClip::Hom& p:value.points) [points addObject:@[@(p[0]),@(p[1]),@(p[2])]];
  return @{@"points":points,@"curved":@(value.curved),@"source":@(value.source)};
}
static NSDictionary *joinObject(const Join& value) {
  NSMutableArray *edges=[NSMutableArray arrayWithCapacity:value.contour.count];
  for (size_t i=0;i<value.contour.count;i++) [edges addObject:edgeObject(value.contour.edges[i])];
  NSMutableArray *radii=[NSMutableArray arrayWithCapacity:value.radii.size()];
  for (double radius:value.radii) [radii addObject:@(radius)];
  return @{@"count":@(value.contour.count),@"edges":edges,@"radii":radii};
}
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    NSDictionary *batch=[row[@"batch"] isKindOfClass:NSDictionary.class] ? row[@"batch"] : nil;
    size_t remaining=batch ? [batch[@"capacity"] unsignedIntegerValue] : 0;
    size_t attempts=batch ? [batch[@"attempts"] unsignedIntegerValue] : 1;
    if (!attempts || attempts>8) { std::cout << "null\n"; continue; }
    NSMutableArray *admissions=[NSMutableArray arrayWithCapacity:attempts],*outcomes=[NSMutableArray arrayWithCapacity:attempts];
    size_t calls=0,reserved=0;
    bool accepted=false,deny=[row[@"denyReserve"] boolValue];
    auto reserve=[&](size_t amount) {
      calls++; reserved=amount; accepted=!deny && (!batch || amount<=remaining);
      if (accepted && batch) remaining-=amount;
      return accepted;
    };
    std::optional<Join> result;
    for (size_t i=0;i<attempts;++i) {
      result=joined(point(row[@"at"]),endpoint(row[@"incoming"]),endpoint(row[@"outgoing"]),number(row[@"width"]),number(row[@"limit"]),reserve);
      [admissions addObject:@(accepted)]; [outcomes addObject:@(result.has_value())];
    }
    id shape=NSNull.null;
    if (result) shape=joinObject(*result);
    NSDictionary *output=@{@"name":row[@"name"] ?: NSNull.null,@"shape":shape,@"reserveCalls":@(calls),@"reserved":@(reserved),@"accepted":@(accepted),@"admissions":admissions,@"outcomes":outcomes,@"remaining":@(remaining)};
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Point = readonly [number, number]
type InputPoint = readonly [number | string, number | string]
type Hom = readonly [number, number, number]
type EndpointInput = Readonly<{ tangent: InputPoint; bend: number | string }>
type EdgeExpected = Readonly<{ source: number; curved: boolean; points?: readonly [Hom, Hom, Hom] }>
type JoinExpected = null | Readonly<{
  sources?: readonly number[]
  curves?: readonly boolean[]
  edges?: readonly EdgeExpected[]
  vertices?: readonly Point[]
  plane?: Readonly<{ normal: Point; distance: number }>
  radii: readonly [number, number, number, number]
}>
type Vector = Readonly<{
  name: string
  at: InputPoint
  incoming: EndpointInput
  outgoing: EndpointInput
  width: number | string
  limit: number | string
  denyReserve?: boolean
  batch?: Readonly<{ capacity: number; attempts: number; outcomes: readonly boolean[]; remaining: number }>
  expected: JoinExpected
}>
type ObservedEdge = Readonly<{ points: readonly Hom[]; curved: boolean; source: number }>
type Observation = Readonly<{
  name: string
  shape: null | { count: number; edges: readonly ObservedEdge[]; radii: readonly number[] }
  reserveCalls: number
  reserved: number
  accepted: boolean
  admissions: readonly boolean[]
  outcomes: readonly boolean[]
  remaining: number
}>
type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>

const ep = (tangent: InputPoint, bend: number | string = 0): EndpointInput => ({ tangent, bend })
const edge = (source: number, curved: boolean, points?: readonly [Hom, Hom, Hom]): EdgeExpected => ({ source, curved, ...(points ? { points } : {}) })
const expected = (radii: readonly [number, number, number, number], options: Omit<Exclude<JoinExpected, null>, 'radii'> = {}): JoinExpected => ({ radii, ...options })
const c = Math.SQRT1_2, bevelInset = Math.SQRT2 - 1
// Independent circle geometry: weight is cos(half-angle), and the weighted middle control
// follows from the circle center and the two known arc endpoints.
const circularArcControls = (center: Point, start: Point, end: Point): readonly [Hom, Hom, Hom] => {
  const a: Point = [start[0] - center[0], start[1] - center[1]], b: Point = [end[0] - center[0], end[1] - center[1]]
  const radius = Math.hypot(a[0], a[1]), weight = Math.sqrt((1 + (a[0] * b[0] + a[1] * b[1]) / (radius * radius)) / 2)
  const middle: Hom = [weight * center[0] + (start[0] + end[0] - 2 * center[0]) / (2 * weight), weight * center[1] + (start[1] + end[1] - 2 * center[1]) / (2 * weight), weight]
  return [[start[0], start[1], 1], middle, [end[0], end[1], 1]]
}
// Expected
// intersections below come from the separate supplied reference probe and its known
// circle centers, not the production implicit-circle or clipping-root calculation.
const referenceClipVectors: readonly Vector[] = [
  {
    name: 'symmetric intersecting arcs are clipped by the one-unit reference arc',
    at: [0, 0], incoming: ep([1, 0], 0.5), outgoing: ep([0, 1], 0.5), width: 2, limit: 1,
    expected: expected([0, 3, 3, 0], {
      plane: { normal: [Math.SQRT1_2, -Math.SQRT1_2], distance: 1 },
      sources: [3, 2, -1, 1, 0], curves: [false, true, false, true, false],
      vertices: [
        [0, 0], [1, 0],
        [0.9663869079363128, -0.44782665443678216],
        [0.4478266544367817, -0.9663869079363128], [0, -1],
      ],
      edges: [
        edge(3, false),
        edge(2, true, circularArcControls([-2, 0], [1, 0], [0.9663869079363128, -0.44782665443678216])),
        edge(-1, false),
        edge(1, true, circularArcControls([0, 2], [0.4478266544367817, -0.9663869079363128], [0, -1])),
        edge(0, false),
      ],
    }),
  },
  {
    name: 'asymmetric reference arc keeps both clipped source arcs',
    at: [0, 0], incoming: ep([1, 0], 0.25), outgoing: ep([0, 1], 0.5), width: 2, limit: 1,
    expected: expected([0, 5, 3, 0], {
      plane: { normal: [0.6594041757458742, -0.7517886225588309], distance: 0.9992878976403008 },
      sources: [3, 2, -1, 1, 0], curves: [false, true, false, true, false],
      vertices: [
        [0, 0], [1, 0],
        [0.9602074923836019, -0.4870026714875273],
        [0.3929712117822648, -0.9845334412270104], [0, -1],
      ],
      edges: [
        edge(3, false),
        edge(2, true, circularArcControls([-2, 0], [1, 0], [0.9602074923836019, -0.4870026714875273])),
        edge(-1, false),
        edge(1, true, circularArcControls([0, 4], [0.3929712117822648, -0.9845334412270104], [0, -1])),
        edge(0, false),
      ],
    }),
  },
  {
    name: 'strict reference clip removes the outside bevel while retaining the opposite source line',
    at: [0, 0], incoming: ep([1, 0], -1 / 2.001), outgoing: ep([Math.cos(0.7), Math.sin(0.7)], 1 / 1.001), width: 2, limit: 1,
    expected: expected([0, 1.001, 2.001, 0], {
      plane: { normal: [0.12125464770771094, -0.9926214335834578], distance: 0.9913247206159873 },
      sources: [3, 2, -1, 0], curves: [false, true, false, false],
      vertices: [
        [0, 0], [Math.sin(0.7), -Math.cos(0.7)],
        [0.3815583162389503, -0.9520840165507339], [0, -0.9986936480277389],
      ],
      edges: [
        edge(3, false),
        edge(2, true, circularArcControls(
          [-Math.sin(0.7) / (1 / 1.001), Math.cos(0.7) / (1 / 1.001)],
          [Math.sin(0.7), -Math.cos(0.7)],
          [0.3815583162389503, -0.9520840165507339],
        )),
        edge(-1, false),
        edge(0, false),
      ],
    }),
  },
]


// Candidate fragment for tests/user-raycast-svg-arcs-native.test.ts.
// Arc intersections are specified from the supplied adjusted-circle geometry; rational
// controls use known centers/endpoints rather than the production intersection solver.
const adjustmentVectors: readonly Vector[] = [
  {
    name: 'adjusted enclosing radius below two keeps arcs instead of repeating round fallback', at: [0, 0], incoming: ep([1, 0], 0.9), outgoing: ep([-1, 0], -0.9), width: 2, limit: 100,
    expected: expected([0, 29 / 18, 11 / 18, 0], { sources: [3, 2, 1, 0], curves: [false, true, true, false], vertices: [[0, 0], [0, 1], [0, 20 / 9], [0, -1]], edges: [edge(3, false), edge(2, true, [[0, 1, 1], [11 / 18, 0, 0], [0, 20 / 9, 1]]), edge(1, true, [[0, 20 / 9, 1], [29 / 18, 0, 0], [0, -1, 1]]), edge(0, false)] }),
  },
  {
    name: 'reflected and scaled external adjustment retains clockwise complete corner', at: [10, 20], incoming: ep([1, 0], 0.5), outgoing: ep([0, -1], 0.5), width: 4, limit: 100,
    expected: expected([0, 2 + 2 * Math.SQRT2, 2 + 2 * Math.SQRT2, 0], { sources: [0, 1, 2, 3], curves: [false, true, true, false], vertices: [[10, 20], [10, 22], [12 + Math.SQRT2, 22 + Math.SQRT2], [12, 20]] }),
  },
  { name: 'near-reversal adjustment with unrepresentable squared angle rejects', at: [0, 0], incoming: ep([1, 0], -0.5), outgoing: ep([-1, 1e-200], -0.5), width: 2, limit: 4, expected: null },
  { name: 'nested radius difference lost at extreme relative scale rejects', at: [0, 0], incoming: ep([1, 0], 1e-300), outgoing: ep([-1, 0], -1e-300), width: 2, limit: 4, expected: null },
  {
    name: 'nested adjustment supports an outgoing enclosing circle', at: [0, 0], incoming: ep([1, 0], -0.5), outgoing: ep([-1, 0], 0.5), width: 2, limit: 100,
    expected: expected([0, 1.5, 2.5, 0], { sources: [3, 2, 1, 0], curves: [false, true, true, false], vertices: [[0, 0], [0, 1], [0, -4], [0, -1]], edges: [edge(3, false), edge(2, true, [[0, 1, 1], [2.5, 0, 0], [0, -4, 1]]), edge(1, true, [[0, -4, 1], [1.5, 0, 0], [0, -1, 1]]), edge(0, false)] }),
  },
  {
    name: 'incoming circle adjusts to the straight outgoing side', at: [0, 0], incoming: ep([1, 0], -0.5), outgoing: ep([-0.5, Math.sqrt(3) / 2]), width: 2, limit: 100,
    expected: expected([0, 3, 0, 0], { sources: [3, 2, 1, 0], curves: [false, false, true, false], vertices: [[0, 0], [Math.sqrt(3) / 2, 0.5], [3 * Math.sqrt(3) / 2, -2.5], [0, -1]], edges: [edge(3, false), edge(2, false), edge(1, true, circularArcControls([0, -4], [3 * Math.sqrt(3) / 2, -2.5], [0, -1])), edge(0, false)] }),
  },
  {
    name: 'unequal external radii use the cancellation-safe positive adjustment root', at: [0, 0], incoming: ep([1, 0], -0.25), outgoing: ep([0, 1], -0.5), width: 2, limit: 100,
    expected: expected([0, 2 + Math.sqrt(3), Math.sqrt(3), 0], { sources: [3, 2, 1, 0], curves: [false, true, true, false], vertices: [[0, 0], [1, 0], [(1 + Math.sqrt(3)) * (2 + Math.sqrt(3)) / (2 + 2 * Math.sqrt(3)), -(3 + Math.sqrt(3)) * Math.sqrt(3) / (2 + 2 * Math.sqrt(3))], [0, -1]] }),
  },
  {
    name: 'wide turn with external gap uses the other stable adjustment root', at: [0, 0], incoming: ep([1, 0], -0.5), outgoing: ep([-0.5, Math.sqrt(3) / 2], -0.5), width: 2, limit: 100,
    expected: expected([0, 3 + 2 * Math.sqrt(3), 3 + 2 * Math.sqrt(3), 0], { sources: [3, 2, 1, 0], curves: [false, true, true, false], vertices: [[0, 0], [Math.sqrt(3) / 2, 0.5], [1.5 + Math.sqrt(3), -1 - Math.sqrt(3) / 2], [0, -1]] }),
  },
  {
    name: 'nonconcentric nested contact agrees with independent circle-distance bisection', at: [0, 0], incoming: ep([1, 0], 0.5), outgoing: ep([Math.cos(5 * Math.PI / 6), Math.sin(5 * Math.PI / 6)], -0.5), width: 2, limit: 100,
    expected: expected([0, 2.6293737815122915, 1.3706262184877085, 0], { sources: [3, 2, 1, 0], curves: [false, true, true, false], vertices: [[0, 0], [Math.sin(5 * Math.PI / 6), -Math.cos(5 * Math.PI / 6)], [2.475977951321552, 2.5143255697322924], [0, -1]], edges: [edge(3, false), edge(2, true, circularArcControls([1.185313109243854, 2.0530225280877947], [Math.sin(5 * Math.PI / 6), -Math.cos(5 * Math.PI / 6)], [2.475977951321552, 2.5143255697322924])), edge(1, true, circularArcControls([0, 1.6293737815122915], [2.475977951321552, 2.5143255697322924], [0, -1])), edge(0, false)] }),
  },
  {
    name: 'adjusted concentric contact is then clipped at the reference arc limit', at: [0, 0], incoming: ep([1, 0], 0.5), outgoing: ep([-1, 0], -0.5), width: 2, limit: 1,
    expected: expected([0, 2.5, 1.5, 0], { sources: [3, 2, -1, 1, 0], curves: [false, true, false, true, false], plane: { normal: [Math.cos(0.5), Math.sin(0.5)], distance: 2 * Math.sin(0.5) }, vertices: [[0, 0], [0, 1], [0.49952821996064506, 1.0856197267131624], [1.4034090996502437, -0.5689231254492981], [0, -1]], edges: [edge(3, false), edge(2, true, circularArcControls([0, 2.5], [0, 1], [0.49952821996064506, 1.0856197267131624])), edge(-1, false), edge(1, true, circularArcControls([0, 1.5], [1.4034090996502437, -0.5689231254492981], [0, -1])), edge(0, false)] }),
  },
  {
    name: 'tiny negative curvature at exact reversal still uses the bounded rectangle', at: [0, 0], incoming: ep([1, 0], -1e-300), outgoing: ep([-1, 0], -1e-300), width: 2, limit: 2,
    expected: expected([0, 0, 0, 0], { curves: [false, false, false, false], vertices: [[0, -1], [0, 1], [2, 1], [2, -1]] }),
  },
  {
    name: 'tiny negative curvature against a reversed straight side uses the bounded rectangle', at: [0, 0], incoming: ep([1, 0]), outgoing: ep([-1, 0], -1e-300), width: 2, limit: 2,
    expected: expected([0, 0, 0, 0], { curves: [false, false, false, false], vertices: [[0, -1], [0, 1], [2, 1], [2, -1]] }),
  },
  {
    name: 'exact reversal adjustment joins two semicircles at the finite contact point',
    at: [0, 0], incoming: ep([1, 0], 0.5), outgoing: ep([-1, 0], -0.5), width: 2, limit: 100,
    expected: expected([0, 2.5, 1.5, 0], {
      sources: [3, 2, 1, 0], curves: [false, true, true, false],
      vertices: [[0, 0], [0, 1], [0, 4], [0, -1]],
      edges: [
        edge(3, false, [[0, 0, 1], [0, 0.5, 1], [0, 1, 1]]),
        // The semicircle is represented explicitly: w=0 makes the ordinary
        // finite-center middle-control formula divide by zero.
        edge(2, true, [[0, 1, 1], [1.5, 0, 0], [0, 4, 1]]),
        edge(1, true, [[0, 4, 1], [2.5, 0, 0], [0, -1, 1]]),
        edge(0, false, [[0, -1, 1], [0, -0.5, 1], [0, 0, 1]]),
      ],
    }),
  },
  {
    name: 'two negative-curvature circles adjust across the external gap',
    at: [0, 0], incoming: ep([1, 0], -0.5), outgoing: ep([0, 1], -0.5), width: 2, limit: 100,
    expected: expected([0, 1 + Math.SQRT2, 1 + Math.SQRT2, 0], {
      sources: [3, 2, 1, 0], curves: [false, true, true, false],
      vertices: [
        [0, 0], [1, 0],
        [(2 + Math.SQRT2) / 2, -(2 + Math.SQRT2) / 2], [0, -1],
      ],
      edges: [
        edge(3, false),
        edge(2, true, circularArcControls([2 + Math.SQRT2, 0], [1, 0], [(2 + Math.SQRT2) / 2, -(2 + Math.SQRT2) / 2])),
        edge(1, true, circularArcControls([0, -2 - Math.SQRT2], [(2 + Math.SQRT2) / 2, -(2 + Math.SQRT2) / 2], [0, -1])),
        edge(0, false),
      ],
    }),
  },
  {
    name: 'exact reversal of equal negative curvature uses the finite-limit rectangle policy',
    at: [0, 0], incoming: ep([1, 0], -0.5), outgoing: ep([-1, 0], -0.5), width: 2, limit: 2,
    expected: expected([0, 0, 0, 0], {
      curves: [false, false, false, false],
      vertices: [[0, -1], [0, 1], [2, 1], [2, -1]],
    }),
  },
  {
    name: 'line-circle external gap adjustment reaches the prescribed tangent contact',
    at: [0, 0], incoming: ep([1, 0]), outgoing: ep([-0.5, Math.sqrt(3) / 2], -0.5), width: 2, limit: 100,
    expected: expected([0, 0, 3, 0], {
      sources: [3, 2, 1, 0], curves: [false, true, false, false],
      vertices: [[0, 0], [Math.sqrt(3) / 2, 0.5], [2 * Math.sqrt(3), -1], [0, -1]],
      edges: [
        edge(3, false),
        edge(2, true, circularArcControls([2 * Math.sqrt(3), 2], [Math.sqrt(3) / 2, 0.5], [2 * Math.sqrt(3), -1])),
        edge(1, false),
        edge(0, false),
      ],
    }),
  },
]

const vectors: readonly Vector[] = [
  { name: 'round corner touching the positive x bound remains valid', at: [5e8, 0], incoming: ep([1, 0], 1), outgoing: ep([-1, 0]), width: 1e9, limit: 4, expected: expected([0, 5e8, 0, 0], { sources: [2, 1, 0], curves: [false, true, false], vertices: [[5e8, 0], [5e8, 5e8], [5e8, -5e8]] }) },
  { name: 'round corner touching the negative x bound remains valid', at: [-5e8, 0], incoming: ep([-1, 0], 1), outgoing: ep([1, 0]), width: 1e9, limit: 4, expected: expected([0, 5e8, 0, 0], { sources: [2, 1, 0], curves: [false, true, false], vertices: [[-5e8, 0], [-5e8, -5e8], [-5e8, 5e8]] }) },
  { name: 'round corner touching the positive y bound remains valid', at: [0, 5e8], incoming: ep([0, 1], 1), outgoing: ep([0, -1]), width: 1e9, limit: 4, expected: expected([0, 5e8, 0, 0], { sources: [2, 1, 0], curves: [false, true, false], vertices: [[0, 5e8], [-5e8, 5e8], [5e8, 5e8]] }) },
  { name: 'round corner touching the negative y bound remains valid', at: [0, -5e8], incoming: ep([0, -1], 1), outgoing: ep([0, 1]), width: 1e9, limit: 4, expected: expected([0, 5e8, 0, 0], { sources: [2, 1, 0], curves: [false, true, false], vertices: [[0, -5e8], [5e8, -5e8], [-5e8, -5e8]] }) },
  { name: 'rotated round corner exceeds the bounds away from its parameter midpoint', at: [6e8, 6e8], incoming: ep([3, 4], 1), outgoing: ep([-3, -4]), width: 1e9, limit: 4, expected: null },
  { name: 'rotated round corner can touch two bounds away from its parameter midpoint', at: [5e8, 5e8], incoming: ep([3, 4], 1), outgoing: ep([-3, -4]), width: 1e9, limit: 4, expected: expected([0, 5e8, 0, 0], { sources: [2, 1, 0], curves: [false, true, false], vertices: [[5e8, 5e8], [1e8, 8e8], [9e8, 2e8]] }) },
  { name: 'round corner exceeding the positive x bound by one unit rejects', at: [5e8 + 1, 0], incoming: ep([1, 0], 1), outgoing: ep([-1, 0]), width: 1e9, limit: 4, expected: null },
  { name: 'round corner exceeding the positive x curve bound rejects despite bounded homogeneous controls', at: [7.5e8, 0], incoming: ep([1, 0], 1), outgoing: ep([-1, 0]), width: 1e9, limit: 4, expected: null },
  { name: 'round corner exceeding the negative x curve bound rejects despite bounded homogeneous controls', at: [-7.5e8, 0], incoming: ep([-1, 0], 1), outgoing: ep([1, 0]), width: 1e9, limit: 4, expected: null },
  { name: 'round corner exceeding the positive y curve bound rejects despite bounded homogeneous controls', at: [0, 7.5e8], incoming: ep([0, 1], 1), outgoing: ep([0, -1]), width: 1e9, limit: 4, expected: null },
  { name: 'round corner exceeding the negative y curve bound rejects despite bounded homogeneous controls', at: [0, -7.5e8], incoming: ep([0, -1], 1), outgoing: ep([0, 1]), width: 1e9, limit: 4, expected: null },
  {
    name: 'shared reserve budget rejects the second corner without replenishing unused credit', at: [0, 0], incoming: ep([1, 0], 0.5), outgoing: ep([-1, 0], -0.5), width: 2, limit: 100,
    batch: { capacity: 55, attempts: 2, outcomes: [true, false], remaining: 27 }, expected: null,
  },
  {
    name: 'shared reserve budget remains exhausted on the third corner', at: [0, 0], incoming: ep([1, 0], 0.5), outgoing: ep([-1, 0], -0.5), width: 2, limit: 100,
    batch: { capacity: 56, attempts: 3, outcomes: [true, true, false], remaining: 0 }, expected: null,
  },
  {
    name: 'shared reserve budget admits two complete corners at exact capacity', at: [0, 0], incoming: ep([1, 0], 0.5), outgoing: ep([-1, 0], -0.5), width: 2, limit: 100,
    batch: { capacity: 56, attempts: 2, outcomes: [true, true], remaining: 0 },
    expected: expected([0, 2.5, 1.5, 0], { sources: [3, 2, 1, 0], curves: [false, true, true, false], vertices: [[0, 0], [0, 1], [0, 4], [0, -1]], edges: [edge(3, false), edge(2, true, [[0, 1, 1], [1.5, 0, 0], [0, 4, 1]]), edge(1, true, [[0, 4, 1], [2.5, 0, 0], [0, -1, 1]]), edge(0, false)] }),
  },
  ...adjustmentVectors,
  ...referenceClipVectors,
  {
    name: 'exact-reversal curved corner clips on the forward reference line', at: [0, 0], incoming: ep([1, 0], 0.5), outgoing: ep([-1, 0], 0.5), width: 2, limit: 1,
    expected: expected([0, 3, 3, 0], { sources: [3, 2, -1, 1, 0], curves: [false, true, false, true, false], plane: { normal: [1, 0], distance: 1 }, vertices: [[0, 0], [0, 1], [1, Math.sqrt(8) - 2], [1, 2 - Math.sqrt(8)], [0, -1]] }),
  },
  {
    name: 'rotated translated and scaled asymmetric reference cut keeps physical radii', at: [10, 20], incoming: ep([0, 3], 0.25), outgoing: ep([-7, 0], 0.5), width: 4, limit: 1,
    expected: expected([0, 10, 6, 0], { sources: [3, 2, -1, 1, 0], curves: [false, true, false, true, false], vertices: [[10, 20], [10, 22], [10 + 2 * 0.4870026714875273, 20 + 2 * 0.9602074923836019], [10 + 2 * 0.9845334412270104, 20 + 2 * 0.3929712117822648], [12, 20]] }),
  },
  {
    name: 'reflected strict cut removes the bevel after translation and scaling', at: [10, 20], incoming: ep([1, 0], 1 / 2.001), outgoing: ep([Math.cos(0.7), -Math.sin(0.7)], -1 / 1.001), width: 4, limit: 1,
    expected: expected([0, 2.002, 4.002, 0], { sources: [0, -1, 2, 3], curves: [false, false, true, false], vertices: [[10, 20], [10, 20 + 2 * 0.9986936480277389], [10 + 2 * 0.3815583162389503, 20 + 2 * 0.9520840165507339], [10 + 2 * Math.sin(0.7), 20 + 2 * Math.cos(0.7)]] }),
  },
  {
    name: 'left-turn miter produces clockwise full corner', at: [0, 0], incoming: ep([1, 0]), outgoing: ep([0, 1]), width: 2, limit: 4,
    expected: expected([0, 0, 0, 0], { sources: [3, 2, 1, 0], curves: [false, false, false, false], vertices: [[0, 0], [1, 0], [1, -1], [0, -1]] }),
  },
  {
    name: 'low miter limit clips to a five-edge bevel', at: [0, 0], incoming: ep([1, 0]), outgoing: ep([0, 1]), width: 2, limit: 1,
    expected: expected([0, 0, 0, 0], { sources: [3, 2, -1, 1, 0], curves: [false, false, false, false, false], vertices: [[0, 0], [1, 0], [1, 1 - Math.SQRT2], [bevelInset, -1], [0, -1]] }),
  },
  {
    name: 'same forward tangents produce an empty join even with saturated bends', at: [0, 0], incoming: ep([1, 0], 1), outgoing: ep([1, 0], -1), width: 2, limit: 4,
    expected: expected([0, 0, 0, 0], { sources: [], curves: [], vertices: [] }),
  },
  {
    name: 'exact reversal forms a clockwise forward rectangle', at: [0, 0], incoming: ep([1, 0]), outgoing: ep([-1, 0]), width: 2, limit: 1,
    expected: expected([0, 0, 0, 0], { curves: [false, false, false, false], vertices: [[0, -1], [0, 1], [1, 1], [1, -1]] }),
  },
  {
    name: 'saturated bend falls back to a quarter-circle round join', at: [0, 0], incoming: ep([1, 0], 1), outgoing: ep([0, 1]), width: 2, limit: 4,
    expected: expected([0, 1, 0, 0], { sources: [2, 1, 0], curves: [false, true, false], edges: [edge(2, false, [[0, 0, 1], [0.5, 0, 1], [1, 0, 1]]), edge(1, true, [[1, 0, 1], [c, -c, c], [0, -1, 1]]), edge(0, false, [[0, -1, 1], [0, -0.5, 1], [0, 0, 1]])] }),
  },
  {
    name: 'exact reversal falls back to a forward round half-disc', at: [0, 0], incoming: ep([1, 0], 1), outgoing: ep([-1, 0]), width: 2, limit: 4,
    expected: expected([0, 1, 0, 0], { sources: [2, 1, 0], curves: [false, true, false], edges: [edge(2, false, [[0, 0, 1], [0, 0.5, 1], [0, 1, 1]]), edge(1, true, [[0, 1, 1], [1, 0, 0], [0, -1, 1]]), edge(0, false, [[0, -1, 1], [0, -0.5, 1], [0, 0, 1]])] }),
  },
  {
    name: 'reflected right turn keeps clockwise round arc orientation', at: [0, 0], incoming: ep([1, 0]), outgoing: ep([0, -1], -1), width: 2, limit: 4,
    expected: expected([0, 1, 0, 0], { sources: [0, 1, 2], curves: [false, true, false], edges: [edge(0, false, [[0, 0, 1], [0, 0.5, 1], [0, 1, 1]]), edge(1, true, [[0, 1, 1], [c, c, c], [1, 0, 1]]), edge(2, false, [[1, 0, 1], [0.5, 0, 1], [0, 0, 1]])] }),
  },
  {
    name: 'translated and scaled miter uses physical width', at: [10, 20], incoming: ep([1, 0]), outgoing: ep([0, 1]), width: 4, limit: 4,
    expected: expected([0, 0, 0, 0], { sources: [3, 2, 1, 0], curves: [false, false, false, false], vertices: [[10, 20], [12, 20], [12, 18], [10, 18]] }),
  },
  {
    name: 'non-unit input tangents are normalized before computing miter geometry', at: [0, 0], incoming: ep([3, 4]), outgoing: ep([-4, 3]), width: 2, limit: 4,
    expected: expected([0, 0, 0, 0], { sources: [3, 2, 1, 0], curves: [false, false, false, false], vertices: [[0, 0], [0.6, 0.8], [1.4, 0.2], [0.8, -0.6]] }),
  },
  {
    name: 'intersecting radius-three corner arcs on both sides', at: [0, 0], incoming: ep([1, 0], 0.5), outgoing: ep([0, 1], 0.5), width: 2, limit: 100,
    expected: expected([0, 3, 3, 0], { sources: [3, 2, 1, 0], curves: [false, true, true, false], vertices: [[0, 0], [1, 0], [Math.sqrt(3.5) - 1, 1 - Math.sqrt(3.5)], [0, -1]], edges: [edge(3, false), edge(2, true, circularArcControls([-2, 0], [1, 0], [Math.sqrt(3.5) - 1, 1 - Math.sqrt(3.5)])), edge(1, true, circularArcControls([0, 2], [Math.sqrt(3.5) - 1, 1 - Math.sqrt(3.5)], [0, -1])), edge(0, false)] }),
  },
  {
    name: 'intersecting radius-three outgoing arc with a straight incoming side', at: [0, 0], incoming: ep([1, 0]), outgoing: ep([0, 1], 0.5), width: 2, limit: 100,
    expected: expected([0, 0, 3, 0], { sources: [3, 2, 1, 0], curves: [false, true, false, false], vertices: [[0, 0], [1, 0], [Math.SQRT2 * 2 - 2, -1], [0, -1]], edges: [edge(3, false), edge(2, true, circularArcControls([-2, 0], [1, 0], [Math.SQRT2 * 2 - 2, -1])), edge(1, false), edge(0, false)] }),
  },
  {
    name: 'intersecting radius-three incoming arc with a straight outgoing side', at: [0, 0], incoming: ep([1, 0], 0.5), outgoing: ep([0, 1]), width: 2, limit: 100,
    expected: expected([0, 3, 0, 0], { sources: [3, 2, 1, 0], curves: [false, false, true, false], vertices: [[0, 0], [1, 0], [1, 2 - Math.SQRT2 * 2], [0, -1]], edges: [edge(3, false), edge(2, false), edge(1, true, circularArcControls([0, 2], [1, 2 - Math.SQRT2 * 2], [0, -1])), edge(0, false)] }),
  },
  {
    name: 'intersecting outgoing arc may turn locally counterclockwise within clockwise outline', at: [0, 0], incoming: ep([1, 0]), outgoing: ep([0, 1], -0.5), width: 2, limit: 100,
    expected: expected([0, 0, 1, 0], { sources: [3, 2, 1, 0], curves: [false, true, false, false], vertices: [[0, 0], [1, 0], [2, -1], [0, -1]], edges: [edge(3, false), edge(2, true, circularArcControls([2, 0], [1, 0], [2, -1])), edge(1, false), edge(0, false)] }),
  },
  { name: 'zero width rejects', at: [0, 0], incoming: ep([1, 0]), outgoing: ep([0, 1]), width: 0, limit: 4, expected: null },
  { name: 'negative width rejects', at: [0, 0], incoming: ep([1, 0]), outgoing: ep([0, 1]), width: -1, limit: 4, expected: null },
  { name: 'non-finite width rejects', at: [0, 0], incoming: ep([1, 0]), outgoing: ep([0, 1]), width: 'nan', limit: 4, expected: null },
  { name: 'width above bound rejects', at: [0, 0], incoming: ep([1, 0]), outgoing: ep([0, 1]), width: 1e9 + 1, limit: 4, expected: null },
  { name: 'miter limit below one rejects', at: [0, 0], incoming: ep([1, 0]), outgoing: ep([0, 1]), width: 2, limit: 0.999999, expected: null },
  { name: 'non-finite miter limit rejects', at: [0, 0], incoming: ep([1, 0]), outgoing: ep([0, 1]), width: 2, limit: 'inf', expected: null },
  { name: 'miter limit above bound rejects', at: [0, 0], incoming: ep([1, 0]), outgoing: ep([0, 1]), width: 2, limit: 1e9 + 1, expected: null },
  { name: 'zero tangent rejects', at: [0, 0], incoming: ep([0, 0]), outgoing: ep([0, 1]), width: 2, limit: 4, expected: null },
  { name: 'non-finite tangent rejects', at: [0, 0], incoming: ep(['inf', 0]), outgoing: ep([0, 1]), width: 2, limit: 4, expected: null },
  { name: 'non-finite bend rejects', at: [0, 0], incoming: ep([1, 0], 'nan'), outgoing: ep([0, 1]), width: 2, limit: 4, expected: null },
  { name: 'bend outside the endpoint saturation range rejects', at: [0, 0], incoming: ep([1, 0], 1.0001), outgoing: ep([0, 1]), width: 2, limit: 4, expected: null },
  { name: 'negative bend outside the endpoint saturation range rejects', at: [0, 0], incoming: ep([1, 0], -1.0001), outgoing: ep([0, 1]), width: 2, limit: 4, expected: null },
  { name: 'non-finite corner coordinate rejects', at: ['inf', 0], incoming: ep([1, 0]), outgoing: ep([0, 1]), width: 2, limit: 4, expected: null },
  { name: 'corner coordinate above bound rejects', at: [1e9 + 1, 0], incoming: ep([1, 0]), outgoing: ep([0, 1]), width: 2, limit: 4, expected: null },
  { name: 'reserve denial rejects before producing join geometry', at: [0, 0], incoming: ep([1, 0]), outgoing: ep([0, 1]), width: 2, limit: 4, denyReserve: true, expected: null },
  { name: 'tiny nonzero outgoing direction must not become an empty straight join', at: [0, 0], incoming: ep([1e9, 0]), outgoing: ep([1e9, 2e-315]), width: 1e9, limit: 4, expected: null },
  { name: 'unrepresentable incoming direction is rejected before corner construction', at: [0, 0], incoming: ep([1e9, 2e-315]), outgoing: ep([0, 1]), width: 2, limit: 4, expected: null },
]

async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG stroke-arcs fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG stroke-arcs fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

function assertClose(actual: unknown, expectedValue: number, scale: number, label: string): void {
  assert.ok(typeof actual === 'number' && Number.isFinite(actual), `${label} is finite`)
  const tolerance = Math.max(Number.MIN_VALUE * 8, Math.abs(expectedValue) * 1e-12, scale * 1e-12)
  assert.ok(Math.abs(actual - expectedValue) <= tolerance, `${label}: ${actual} differs from ${expectedValue} by more than ${tolerance}`)
}

test('supplied SVG stroke arc joins construct complete corners and preserve reference cuts', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-stroke-arcs-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'arcs.mm'), binary = join(root, 'arcs')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const input = `${vectors.map(vector => JSON.stringify(vector, (_key, value: unknown) => typeof value === 'number' && !Number.isFinite(value) ? Number.isNaN(value) ? 'nan' : 'inf' : value)).join('\n')}\n`
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation arcs reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length)
    const failures: Error[] = []
    vectors.forEach((vector, index) => {
      try {
        const row = actual[index]!, want = vector.expected
        assert.equal(row.name, vector.name)
        assert.equal(row.reserveCalls, vector.batch?.attempts ?? 1, `${vector.name}: reserve callback count`)
        assert.equal(row.reserved, 28, `${vector.name}: reserved capacity`)
        assert.equal(row.accepted, vector.batch ? vector.batch.outcomes.at(-1) : !vector.denyReserve, `${vector.name}: reservation outcome`)
        if (vector.batch) {
          assert.deepEqual(row.admissions, vector.batch.outcomes, `${vector.name}: shared admission sequence`)
          assert.deepEqual(row.outcomes, vector.batch.outcomes, `${vector.name}: returned geometry sequence`)
          assert.equal(row.remaining, vector.batch.remaining, `${vector.name}: remaining shared credit`)
        }
        if (want === null) { assert.equal(row.shape, null); return }
        assert.ok(row.shape && Array.isArray(row.shape.edges), `${vector.name}: join result exists`)
        assert.equal(row.shape.count, want.sources?.length ?? want.curves?.length ?? want.edges?.length ?? want.vertices?.length ?? row.shape.count)
        if (want.sources) assert.deepEqual(row.shape.edges.map(item => item.source), want.sources, `${vector.name}: source provenance`)
        if (want.curves) assert.deepEqual(row.shape.edges.map(item => item.curved), want.curves, `${vector.name}: curve flags`)
        want.radii.forEach((radius, source) => assertClose(row.shape!.radii[source], radius, Math.max(1, Math.abs(radius)), `${vector.name}: source ${source} radius`))
        row.shape.edges.forEach((item, index) => {
          assert.deepEqual(item.points[2], row.shape!.edges[(index + 1) % row.shape!.count]!.points[0], `${vector.name}: connected closure`)
          assert.equal(item.points[0]![2], 1)
          assert.equal(item.points[2]![2], 1)
          assert.ok(item.points[1]![2] >= 0 && item.points[1]![2] <= 1, `${vector.name}: minor-arc weight`)
          if (want.plane) for (const t of [0, 0.125, 0.25, 0.5, 0.75, 0.875, 1]) {
            const u = 1 - t, hom = [0, 1, 2].map(axis => u * u * item.points[0]![axis]! + 2 * u * t * item.points[1]![axis]! + t * t * item.points[2]![axis]!)
            const projection = (want.plane.normal[0] * hom[0]! + want.plane.normal[1] * hom[1]!) / hom[2]!
            assert.ok(projection <= want.plane.distance + 1e-12, `${vector.name}: retained sample lies inside independent reference cut`)
          }
        })
        if (want.edges) {
          assert.equal(row.shape.edges.length, want.edges.length)
          want.edges.forEach((edgeWant, edgeIndex) => {
            const edgeGot = row.shape!.edges[edgeIndex]!
            assert.equal(edgeGot.source, edgeWant.source)
            assert.equal(edgeGot.curved, edgeWant.curved)
            if (edgeWant.points) edgeGot.points.forEach((point, pointIndex) => point.forEach((value, axis) => assertClose(value, edgeWant.points![pointIndex]![axis]!, 1, `${vector.name}: edge ${edgeIndex} control ${pointIndex} coordinate ${axis}`)))
          })
        }
        const vertices = row.shape.edges.map(item => [item.points[0]![0], item.points[0]![1]] as const)
        if (want.vertices) {
          assert.equal(vertices.length, want.vertices.length)
          for (const expectedVertex of want.vertices) {
            const tolerance = Math.max(1e-10, 16 * Number.EPSILON * Math.max(Math.abs(expectedVertex[0]), Math.abs(expectedVertex[1]), Number(vector.width)))
            assert.ok(vertices.some(vertex => Math.hypot(vertex[0] - expectedVertex[0], vertex[1] - expectedVertex[1]) <= tolerance), `${vector.name}: polygon contains (${expectedVertex[0]}, ${expectedVertex[1]})`)
          }
        }
        if (vertices.length >= 3) {
          const halfWidth = Number(vector.width) / 2
          const cross = (a: Point, b: Point): number => a[0] * b[1] - a[1] * b[0]
          const local = (p: Hom): Point => [(p[0] - Number(vector.at[0])) / halfWidth, (p[1] - Number(vector.at[1])) / halfWidth]
          const twiceArea = row.shape.edges.reduce((sum, item) => {
            const start = local(item.points[0]!), end = local(item.points[2]!)
            let contribution = cross(start, end)
            if (item.curved) {
              const w = item.points[1]![2], middle: Point = [
                (item.points[0]![0] + 2 * item.points[1]![0] + item.points[2]![0]) / (2 + 2 * w),
                (item.points[0]![1] + 2 * item.points[1]![1] + item.points[2]![1]) / (2 + 2 * w),
              ]
              const normalizedMiddle: Point = [(middle[0] - Number(vector.at[0])) / halfWidth, (middle[1] - Number(vector.at[1])) / halfWidth]
              const orientation = Math.sign(cross([normalizedMiddle[0] - start[0], normalizedMiddle[1] - start[1]], [end[0] - start[0], end[1] - start[1]]))
              const sweep = orientation * 2 * Math.acos(Math.min(1, Math.max(0, w))), radius = row.shape!.radii[item.source]! / halfWidth
              contribution += radius * radius * (sweep - Math.sin(sweep))
            }
            return sum + contribution
          }, 0)
          assert.ok(twiceArea < 0, `${vector.name}: outline winding is clockwise`)
        }
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} supplied stroke-arcs vectors failed`)
    t.diagnostic(`${vectors.length} supplied complete-corner join vectors, including reference-arc cuts; no rendering, font, image, or graphics API calls`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
