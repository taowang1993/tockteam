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
#include "user-raycast-menu-svg-stroke-clip.h"
#include <iostream>
#include <limits>
#include <algorithm>
#include <optional>
#include <string>
#include <vector>
using namespace UserRaycastMenuSVGStrokeClip;
using ClipPoint=UserRaycastMenuSVGStrokeClip::Point;
static double number(id value) {
  if ([value isEqual:@"nan"]) return std::numeric_limits<double>::quiet_NaN();
  if ([value isEqual:@"inf"]) return std::numeric_limits<double>::infinity();
  if ([value isEqual:@"-inf"]) return -std::numeric_limits<double>::infinity();
  return [value respondsToSelector:@selector(doubleValue)] ? [value doubleValue] : std::numeric_limits<double>::quiet_NaN();
}
static ClipPoint point(NSArray *value) { return {number(value[0]),number(value[1])}; }
static NSDictionary *edgeObject(const Edge& value) {
  NSMutableArray *points=[NSMutableArray arrayWithCapacity:3];
  for (const Hom& p:value.points) [points addObject:@[@(p[0]),@(p[1]),@(p[2])]];
  return @{@"points":points,@"curved":@(value.curved),@"source":@(value.source)};
}
static NSDictionary *contourObject(const Contour& value) {
  NSMutableArray *edges=[NSMutableArray arrayWithCapacity:value.count];
  for (size_t i=0;i<value.count;i++) [edges addObject:edgeObject(value.edges[i])];
  return @{@"count":@(value.count),@"edges":edges};
}
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    id shape=NSNull.null;
    NSDictionary *output=nil;
    if ([row[@"kind"] isEqual:@"clip"]) {
      Corner corner{};
      NSArray *rawEdges=row[@"edges"] ?: @[];
      size_t inputCount=std::min((size_t)rawEdges.count,corner.edges.size());
      bool constructorsValid=rawEdges.count<=corner.edges.size();
      for (size_t i=0;i<inputCount;i++) {
        NSArray *raw=rawEdges[i];
        auto item=edge(point(raw[0]),point(raw[1]),number(raw[2]));
        if (!item) { constructorsValid=false; break; }
        corner.edges[i]=*item;
      }
      if ([row[@"fault"] isEqual:@"badStartWeight"] && inputCount>0) corner.edges[0].points[0][2]=0.5;
      if ([row[@"fault"] isEqual:@"badMiddleWeight"] && inputCount>0) corner.edges[0].points[1][2]=1.5;
      if ([row[@"fault"] isEqual:@"negativeMiddleWeight"] && inputCount>0) corner.edges[0].points[1][2]=-0.5;
      if ([row[@"fault"] isEqual:@"badEndWeight"] && inputCount>0) corner.edges[0].points[2][2]=0;
      if ([row[@"fault"] isEqual:@"lineMismatch"] && inputCount>0) corner.edges[0].points[1][0]+=0.125;
      if ([row[@"fault"] isEqual:@"nonFiniteControl"] && inputCount>0) corner.edges[0].points[1][0]=std::numeric_limits<double>::quiet_NaN();
      if ([row[@"fault"] isEqual:@"disconnected"] && inputCount>1) corner.edges[1].points[0][0]+=0.25;
      corner.count=row[@"countOverride"] ? [row[@"countOverride"] unsignedLongLongValue] : inputCount;
      Plane plane{point(row[@"normal"]),number(row[@"distance"])};
      size_t calls=0, reserved=0;
      bool accepted=false, deny=[row[@"denyReserve"] boolValue];
      auto reserve=[&](size_t amount) { calls++; reserved=amount; accepted=!deny; return accepted; };
      std::optional<Contour> clippedContour;
      if (constructorsValid) clippedContour=clipped(corner,plane,reserve);
      if (clippedContour) shape=contourObject(*clippedContour);
      output=@{@"name":row[@"name"] ?: NSNull.null,@"shape":shape,@"reserveCalls":@(calls),@"reserved":@(reserved),@"accepted":@(accepted)};
    } else {
      ClipPoint start=point(row[@"start"]), end=point(row[@"end"]);
      auto result=edge(start,end,number(row[@"sweep"]));
      if (result) shape=edgeObject(*result);
      output=@{@"name":row[@"name"] ?: NSNull.null,@"shape":shape};
    }
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Point = readonly [number, number]
type InputPoint = readonly [number | string, number | string]
type Hom = readonly [number, number, number]
type EdgeExpected = Readonly<{ points: readonly [Hom, Hom, Hom]; curved: boolean; source: -1 }> | null
type Vector = Readonly<{ name: string; start: InputPoint; end: InputPoint; sweep: number | string; expected: EdgeExpected }>
type ClipEdgeInput = readonly [InputPoint, InputPoint, number | string]
type ClipEdgeExpected = Readonly<{ source: number; curved: boolean; points: readonly [Hom, Hom, Hom] }>
type ClipVector = Readonly<{
  kind: 'clip'
  name: string
  edges: readonly ClipEdgeInput[]
  normal: InputPoint
  distance: number | string
  countOverride?: number
  denyReserve?: boolean
  fault?: 'badStartWeight' | 'badMiddleWeight' | 'negativeMiddleWeight' | 'badEndWeight' | 'lineMismatch' | 'nonFiniteControl' | 'disconnected'
  oracleProbes?: readonly Point[]
  expected: null | Readonly<{ sources: readonly number[]; edges?: readonly ClipEdgeExpected[]; curves?: readonly boolean[]; reserveCalls: number; reserved: number; accepted: boolean }>
}>

const edgeExpected = (points: readonly [Hom, Hom, Hom], curved: boolean): EdgeExpected => ({ points, curved, source: -1 })
const v = (name: string, start: InputPoint, end: InputPoint, sweep: number | string, points: readonly [Hom, Hom, Hom], curved = true): Vector => ({ name, start, end, sweep, expected: edgeExpected(points, curved) })
const bad = (name: string, start: InputPoint, end: InputPoint, sweep: number | string): Vector => ({ name, start, end, sweep, expected: null })
const c = Math.SQRT1_2
const vectors: readonly Vector[] = [
  v('zero sweep constructs a straight homogeneous edge', [0, 0], [4, 2], 0, [[0, 0, 1], [2, 1, 1], [4, 2, 1]], false),
  v('positive quarter circle uses rational middle control', [1, 0], [0, 1], Math.PI / 2, [[1, 0, 1], [c, c, c], [0, 1, 1]]),
  v('negative quarter circle reverses the middle control side', [1, 0], [0, -1], -Math.PI / 2, [[1, 0, 1], [c, -c, c], [0, -1, 1]]),
  v('same quarter-circle endpoints with negative sweep put the middle control at the origin', [1, 0], [0, 1], -Math.PI / 2, [[1, 0, 1], [0, 0, c], [0, 1, 1]]),
  v('quarter circle with swapped endpoints preserves its own sweep', [0, 1], [1, 0], -Math.PI / 2, [[0, 1, 1], [c, c, c], [1, 0, 1]]),
  v('positive exact semicircle forces zero middle weight', [1, 0], [-1, 0], Math.PI, [[1, 0, 1], [0, 1, 0], [-1, 0, 1]]),
  v('negative exact semicircle has opposite middle control', [1, 0], [-1, 0], -Math.PI, [[1, 0, 1], [0, -1, 0], [-1, 0, 1]]),
  v('reversed quarter arc', [0, 1], [1, 0], Math.PI / 2, [[0, 1, 1], [0, 0, c], [1, 0, 1]]),
  v('reflected quarter arc', [1, 0], [0, -1], Math.PI / 2, [[1, 0, 1], [0, 0, c], [0, -1, 1]]),
  v('translated quarter arc', [10, 20], [9, 21], Math.PI / 2, [[10, 20, 1], [7.0710678118654755, 14.8492424049175, c], [9, 21, 1]]),
  v('scaled quarter arc doubles all control coordinates', [2, 0], [0, 2], Math.PI / 2, [[2, 0, 1], [2 * c, 2 * c, c], [0, 2, 1]]),
  v('minor arc with a general positive sweep', [2, 1], [-1, 3], 0.8, [[2, 1, 1], [0.8499488393100931, 2.426249501468746, 0.9210609940028851], [-1, 3, 1]]),
  v('minor arc with a general negative sweep', [-2, 1], [1, -3], -0.8, [[-2, 1, 1], [0.3183061876158585, -0.33693348053990935, 0.9210609940028851], [1, -3, 1]]),
  v('degenerate point with line sweep is a straight edge', [3, -4], [3, -4], 0, [[3, -4, 1], [3, -4, 1], [3, -4, 1]], false),
  v('tiny endpoint scale remains representable', [0, 0], [1e-300, 2e-300], Math.PI / 2, [[0, 0, 1], [1.0606601717798214e-300, 3.5355339059327377e-301, c], [1e-300, 2e-300, 1]]),
  v('large finite nearby endpoints use bounded local midpoint arithmetic', [1e308, 0], [1e308, 1e308], 0.5, [[1e308, 0, 1], [1.0926144013379062e308, 4.8445621085532235e307, 0.9689124217106447], [1e308, 1e308, 1]]),
  bad('sweep above positive minor arc bound rejects', [1, 0], [0, 1], Math.PI + 1e-12),
  bad('sweep below negative minor arc bound rejects', [1, 0], [0, 1], -Math.PI - 1e-12),
  bad('NaN sweep rejects', [1, 0], [0, 1], 'nan'),
  bad('infinite sweep rejects', [1, 0], [0, 1], 'inf'),
  bad('NaN start coordinate rejects', ['nan', 0], [0, 1], Math.PI / 2),
  bad('infinite end coordinate rejects', [1, 0], [0, 'inf'], Math.PI / 2),
  bad('nonzero sweep with coincident endpoints rejects', [2, 3], [2, 3], 0.25),
  bad('coincident zero endpoint with nonzero sweep rejects', [0, 0], [0, 0], -Math.PI / 2),
  bad('huge finite endpoints whose computed control is not representable reject', [1.7e308, 1.7e308], [1.7e308, -1.7e308], -0.3),
]
const upper = [[0, 1, 1], [-c, c, c], [-1, 0, 1]] as const
const lower = [[-1, 0, 1], [-c, -c, c], [0, -1, 1]] as const
const circle = [[[1, 0], [-1, 0], Math.PI], [[-1, 0], [1, 0], Math.PI]] as const
const arcEdge = (source: number, points: readonly [Hom, Hom, Hom]): ClipEdgeExpected => ({ source, curved: true, points })
const lineEdge = (source: number, points: readonly [Hom, Hom, Hom]): ClipEdgeExpected => ({ source, curved: false, points })
const clipExpected = (edges: readonly ClipEdgeExpected[], accepted = true) => ({ sources: edges.map(item => item.source), edges, reserveCalls: 1, reserved: 24, accepted })
const emptyClip = (accepted = true) => ({ sources: [] as number[], edges: [] as ClipEdgeExpected[], reserveCalls: 1, reserved: 24, accepted })
const s75 = Math.sqrt(0.75)
const clipVectors: readonly ClipVector[] = [
  {
    kind: 'clip', name: 'full circular contour clipped to its left half-plane',
    edges: circle,
    normal: [1, 0], distance: 0,
    expected: clipExpected([arcEdge(0, upper), arcEdge(1, lower), lineEdge(-1, [[0, -1, 1], [0, 0, 1], [0, 1, 1]])]),
  },
  { kind: 'clip', name: 'plane outside the full circle retains both original arcs', edges: circle, normal: [1, 0], distance: 2, expected: clipExpected([arcEdge(0, [[1, 0, 1], [0, 1, 0], [-1, 0, 1]]), arcEdge(1, [[-1, 0, 1], [0, -1, 0], [1, 0, 1]])]) },
  { kind: 'clip', name: 'plane beyond the circle returns a valid empty contour', edges: circle, normal: [1, 0], distance: -2, expected: emptyClip() },
  { kind: 'clip', name: 'tangent plane at the far circle point has no filled area', edges: circle, normal: [1, 0], distance: -1, expected: emptyClip() },
  { kind: 'clip', name: 'tangent plane at the near circle point keeps the full contour', edges: circle, normal: [1, 0], distance: 1, expected: clipExpected([arcEdge(0, [[1, 0, 1], [0, 1, 0], [-1, 0, 1]]), arcEdge(1, [[-1, 0, 1], [0, -1, 0], [1, 0, 1]])]) },
  { kind: 'clip', name: 'horizontal cut retains lower semicircle and closes its diameter', edges: circle, normal: [0, 1], distance: 0, expected: clipExpected([arcEdge(1, [[-1, 0, 1], [0, -1, 0], [1, 0, 1]]), lineEdge(-1, [[1, 0, 1], [0, 0, 1], [-1, 0, 1]])]) },
  { kind: 'clip', name: 'off-center cut retains two large arcs and a closing chord', edges: circle, normal: [1, 0], distance: 0.5, expected: clipExpected([arcEdge(0, [[0.5, s75, 1], [-0.5, s75, 0.5], [-1, 0, 1]]), arcEdge(1, [[-1, 0, 1], [-0.5, -s75, 0.5], [0.5, -s75, 1]]), lineEdge(-1, [[0.5, -s75, 1], [0.5, 0, 1], [0.5, s75, 1]])]) },
  { kind: 'clip', name: 'narrow left cap keeps two short arc pieces', edges: circle, normal: [1, 0], distance: -0.5, expected: clipExpected([arcEdge(0, [[-0.5, s75, 1], [-s75, 0.5, s75], [-1, 0, 1]]), arcEdge(1, [[-1, 0, 1], [-s75, -0.5, s75], [-0.5, -s75, 1]]), lineEdge(-1, [[-0.5, -s75, 1], [-0.5, 0, 1], [-0.5, s75, 1]])]) },
  { kind: 'clip', name: 'reversed full circle clipping preserves clockwise source order', edges: [[[1, 0], [-1, 0], -Math.PI], [[-1, 0], [1, 0], -Math.PI]], normal: [1, 0], distance: 0, expected: { sources: [0, 1, -1], curves: [true, true, false], reserveCalls: 1, reserved: 24, accepted: true } },
  { kind: 'clip', name: 'reflected full circle retains the reflected clockwise contour', edges: [[[-1, 0], [1, 0], -Math.PI], [[1, 0], [-1, 0], -Math.PI]], normal: [1, 0], distance: 0, expected: { sources: [0, -1, 1], curves: [true, false, true], reserveCalls: 1, reserved: 24, accepted: true } },
  { kind: 'clip', name: 'translated and scaled circle is clipped around its own center', edges: [[[6, 3], [2, 3], Math.PI], [[2, 3], [6, 3], Math.PI]], normal: [1, 0], distance: 4, expected: { sources: [0, 1, -1], curves: [true, true, false], reserveCalls: 1, reserved: 24, accepted: true } },
  { kind: 'clip', name: 'oblique plane normal clips the circular contour', edges: circle, normal: [1, 1], distance: 0, expected: { sources: [0, 1, -1], curves: [true, true, false], reserveCalls: 1, reserved: 24, accepted: true } },
  { kind: 'clip', name: 'square clipped through opposite sides retains three sides and one connector', edges: [[[1, 1], [-1, 1], 0], [[-1, 1], [-1, -1], 0], [[-1, -1], [1, -1], 0], [[1, -1], [1, 1], 0]], normal: [1, 0], distance: 0, expected: { sources: [0, 1, 2, -1], curves: [false, false, false, false], reserveCalls: 1, reserved: 24, accepted: true } },
  { kind: 'clip', name: 'coincident square edge on the clip plane remains a single boundary', edges: [[[1, 1], [-1, 1], 0], [[-1, 1], [-1, -1], 0], [[-1, -1], [1, -1], 0], [[1, -1], [1, 1], 0]], normal: [0, 1], distance: 1, expected: { sources: [0, 1, 2, 3], curves: [false, false, false, false], reserveCalls: 1, reserved: 24, accepted: true } },
  { kind: 'clip', name: 'clip line through shared square vertices retains the inside path once', edges: [[[1, 1], [-1, 1], 0], [[-1, 1], [-1, -1], 0], [[-1, -1], [1, -1], 0], [[1, -1], [1, 1], 0]], normal: [1, 1], distance: 0, expected: { sources: [1, 2, -1], curves: [false, false, false], reserveCalls: 1, reserved: 24, accepted: true } },
  { kind: 'clip', name: 'out-of-range contour count rejects after capacity reservation', edges: circle, normal: [1, 0], distance: 0, countOverride: 5, expected: null },
  { kind: 'clip', name: 'empty contour is valid and remains empty', edges: [], normal: [1, 0], distance: 0, expected: emptyClip() },
  { kind: 'clip', name: 'more than two curved input edges rejects', edges: [[[1, 0], [0, 1], Math.PI / 2], [[0, 1], [-1, 0], Math.PI / 2], [[-1, 0], [0, -1], Math.PI / 2], [[0, -1], [1, 0], 0]], normal: [1, 0], distance: 0, expected: null },
  { kind: 'clip', name: 'disconnected supplied edges reject after reservation', edges: circle, normal: [1, 0], distance: 0, fault: 'disconnected', expected: null },
  { kind: 'clip', name: 'non-unit endpoint weight is rejected after reservation', edges: circle, normal: [1, 0], distance: 0, fault: 'badStartWeight', expected: null },
  { kind: 'clip', name: 'middle control weight outside the rational range is rejected', edges: circle, normal: [1, 0], distance: 0, fault: 'badMiddleWeight', expected: null },
  { kind: 'clip', name: 'non-finite supplied control is rejected after reservation', edges: circle, normal: [1, 0], distance: 0, fault: 'nonFiniteControl', expected: null },
  { kind: 'clip', name: 'reserve denial fails before contour validation', edges: circle, normal: [1, 0], distance: 0, denyReserve: true, expected: { sources: [], curves: [], reserveCalls: 1, reserved: 24, accepted: false } },
  { kind: 'clip', name: 'zero plane normal is rejected after reservation', edges: circle, normal: [0, 0], distance: 0, expected: null },
  { kind: 'clip', name: 'non-finite plane distance is rejected after reservation', edges: circle, normal: [1, 0], distance: 'nan', expected: null },
  { kind: 'clip', name: 'non-finite plane normal is rejected after reservation', edges: circle, normal: ['nan', 0], distance: 0, expected: null },
  { kind: 'clip', name: 'two-disconnected-interval crescent joins only its retained components', edges: [[[0, 0], [0, -1], 0], [[0, -1], [0, 4], Math.PI], [[0, 4], [0, 1], -Math.PI], [[0, 1], [0, 0], 0]], normal: [1, 0], distance: 0.5, oracleProbes: [[0.25, 0], [0.25, 3.985], [0.25, 2], [0.75, 3.98]], expected: { sources: [0, 1, -1, 1, 2, -1, 2, 3], curves: [false, true, false, true, true, false, true, false], reserveCalls: 1, reserved: 24, accepted: true } },
  { kind: 'clip', name: 'interior tangent keeps both adjacent arc intervals without adding area', edges: circle, normal: [0, 1], distance: 1, expected: { sources: [0, 0, 1], curves: [true, true, true], reserveCalls: 1, reserved: 24, accepted: true } },
  { kind: 'clip', name: 'interior exterior-side tangency returns no filled contour', edges: circle, normal: [0, 1], distance: -1, expected: emptyClip() },
  { kind: 'clip', name: 'a boundary-only clipped crescent has zero winding', edges: [[[0, 0], [0, -1], 0], [[0, -1], [0, 4], Math.PI], [[0, 4], [0, 1], -Math.PI], [[0, 1], [0, 0], 0]], normal: [1, 0], distance: 0, expected: { sources: [0, -1, 3], curves: [false, false, false], reserveCalls: 1, reserved: 24, accepted: true } },
  { kind: 'clip', name: 'a constant line contour adds no edges or area', edges: [[[2, 3], [2, 3], 0]], normal: [1, 0], distance: 4, expected: emptyClip() },
  { kind: 'clip', name: 'large normal products avoid raw multiplication overflow', edges: [[[2, 0], [-2, 0], Math.PI], [[-2, 0], [2, 0], Math.PI]], normal: [1e308, 0], distance: 1e308, expected: { sources: [0, 1, -1], curves: [true, true, false], reserveCalls: 1, reserved: 24, accepted: true } },
  { kind: 'clip', name: 'tiny plane coefficients avoid raw discriminant underflow', edges: circle, normal: [1e-300, 0], distance: 0.5e-300, expected: { sources: [0, 1, -1], curves: [true, true, false], reserveCalls: 1, reserved: 24, accepted: true } },
  { kind: 'clip', name: 'detected near-tangent discriminant fails closed', edges: circle, normal: [1, 0], distance: -1 + 2 ** -48, expected: null },
  { kind: 'clip', name: 'unrepresentable relative coefficient range fails closed', edges: [[[0, 1], [0, -1], Math.PI], [[0, -1], [0, 1], Math.PI]], normal: [1e-300, 0], distance: 1e300, expected: null },
  { kind: 'clip', name: 'negative middle weight is rejected', edges: circle, normal: [1, 0], distance: 0, fault: 'negativeMiddleWeight', expected: null },
  { kind: 'clip', name: 'zero end weight is rejected', edges: circle, normal: [1, 0], distance: 0, fault: 'badEndWeight', expected: null },
  { kind: 'clip', name: 'a line tag cannot hide a non-linear control', edges: [[[0, 0], [1, 0], 0], [[1, 0], [0, 0], 0]], normal: [1, 0], distance: 0, fault: 'lineMismatch', expected: null },
]

type ObservedEdge = Readonly<{ points: readonly Hom[]; curved: boolean; source: number }>
type Observation = Readonly<{
  name: string
  shape: null | { points?: readonly Hom[]; curved?: boolean; source?: number; count?: number; edges?: readonly ObservedEdge[] }
  reserveCalls?: number
  reserved?: number
  accepted?: boolean
}>
type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>

async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG stroke-clip fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG stroke-clip fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

function assertClose(actual: unknown, expected: number, label: string, scale: number, strictZero = false): void {
  assert.ok(typeof actual === 'number' && Number.isFinite(actual), `${label} is finite`)
  if (expected === 0 && strictZero) { assert.equal(actual, 0, label); return }
  const tolerance = Math.max(Number.MIN_VALUE * 8, Math.abs(expected) * 1e-12, scale * 1e-12)
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} differs from ${expected} by more than ${tolerance}`)
}

type OracleSegment =
  | Readonly<{ kind: 'line'; start: Point; end: Point }>
  | Readonly<{ kind: 'arc'; start: Point; end: Point; cx: number; cy: number; radius: number; sweep: number; startAngle: number }>
const tau = 2 * Math.PI
const wrapAngle = (angle: number): number => ((angle % tau) + tau) % tau

function circleArc(input: ClipEdgeInput): OracleSegment {
  const [rawStart, rawEnd, rawSweep] = input
  assert.ok(typeof rawStart[0] === 'number' && typeof rawStart[1] === 'number' && typeof rawEnd[0] === 'number' && typeof rawEnd[1] === 'number' && typeof rawSweep === 'number')
  const start: Point = [rawStart[0] as number, rawStart[1] as number], end: Point = [rawEnd[0] as number, rawEnd[1] as number]
  if (rawSweep === 0) return { kind: 'line', start, end }
  const dx = end[0] - start[0], dy = end[1] - start[1]
  const midpointX = start[0] / 2 + end[0] / 2, midpointY = start[1] / 2 + end[1] / 2
  const offset = Math.abs(rawSweep) === Math.PI ? 0 : 1 / (2 * Math.tan(rawSweep / 2))
  const cx = midpointX - dy * offset, cy = midpointY + dx * offset
  return { kind: 'arc', start, end, cx, cy, radius: Math.hypot(start[0] - cx, start[1] - cy), sweep: rawSweep, startAngle: Math.atan2(start[1] - cy, start[0] - cx) }
}

function arcContainsAngle(startAngle: number, sweep: number, angle: number): boolean {
  const progress = sweep > 0 ? wrapAngle(angle - startAngle) : wrapAngle(startAngle - angle)
  return progress > 1e-10 && progress <= Math.abs(sweep) + 1e-10
}

function arcWinding(arc: Extract<OracleSegment, { kind: 'arc' }>, px: number, py: number): number {
  const value = (py - arc.cy) / arc.radius
  if (value < -1 || value > 1) return 0
  const first = Math.asin(Math.max(-1, Math.min(1, value)))
  const candidates = [first, Math.PI - first]
  let winding = 0
  for (let index = 0; index < candidates.length; index++) {
    const angle = wrapAngle(candidates[index]!)
    if (index === 1 && Math.abs(wrapAngle(angle - candidates[0]!)) < 1e-10) continue
    if (!arcContainsAngle(arc.startAngle, arc.sweep, angle)) continue
    const cosine = Math.cos(angle)
    if (Math.abs(cosine) < 1e-10 || arc.cx + arc.radius * cosine <= px) continue
    winding += Math.sign(arc.sweep * cosine)
  }
  return winding
}

function lineWinding(start: Point, end: Point, px: number, py: number): number {
  const upward = start[1] <= py && end[1] > py
  const downward = start[1] > py && end[1] <= py
  if (!upward && !downward) return 0
  const x = start[0] + (py - start[1]) * (end[0] - start[0]) / (end[1] - start[1])
  return x > px ? (upward ? 1 : -1) : 0
}

function winding(segments: readonly OracleSegment[], x: number, y: number): number {
  return segments.reduce((sum, segment) => sum + (segment.kind === 'line' ? lineWinding(segment.start, segment.end, x, y) : arcWinding(segment, x, y)), 0)
}

function onLine(point: Point, start: Point, end: Point, epsilon: number): boolean {
  const dx = end[0] - start[0], dy = end[1] - start[1], length2 = dx * dx + dy * dy
  if (length2 === 0) return Math.hypot(point[0] - start[0], point[1] - start[1]) <= epsilon
  const t = Math.max(0, Math.min(1, ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / length2))
  return Math.hypot(point[0] - (start[0] + t * dx), point[1] - (start[1] + t * dy)) <= epsilon
}

function nearOriginalBoundary(segments: readonly OracleSegment[], point: Point, epsilon: number): boolean {
  return segments.some(segment => segment.kind === 'line'
    ? onLine(point, segment.start, segment.end, epsilon)
    : Math.abs(Math.hypot(point[0] - segment.cx, point[1] - segment.cy) - segment.radius) <= epsilon && arcContainsAngle(segment.startAngle, segment.sweep, Math.atan2(point[1] - segment.cy, point[0] - segment.cx)))
}

function outputArc(edge: ObservedEdge, source: Extract<OracleSegment, { kind: 'arc' }>): OracleSegment {
  const start: Point = [edge.points[0]![0], edge.points[0]![1]], end: Point = [edge.points[2]![0], edge.points[2]![1]]
  const startAngle = Math.atan2(start[1] - source.cy, start[0] - source.cx), endAngle = Math.atan2(end[1] - source.cy, end[0] - source.cx)
  const sweep = source.sweep > 0 ? wrapAngle(endAngle - startAngle) : -wrapAngle(startAngle - endAngle)
  return { kind: 'arc', start, end, cx: source.cx, cy: source.cy, radius: source.radius, sweep, startAngle }
}

function outputSegments(row: Observation, inputs: readonly OracleSegment[]): OracleSegment[] {
  assert.ok(row.shape && Array.isArray(row.shape.edges))
  return row.shape.edges.map(edge => {
    const start: Point = [edge.points[0]![0], edge.points[0]![1]], end: Point = [edge.points[2]![0], edge.points[2]![1]]
    if (edge.source >= 0 && inputs[edge.source]?.kind === 'arc') return outputArc(edge, inputs[edge.source] as Extract<OracleSegment, { kind: 'arc' }>)
    return { kind: 'line', start, end }
  })
}

function assertCircleControls(edge: ObservedEdge, arc: Extract<OracleSegment, { kind: 'arc' }>, label: string): void {
  for (const t of [0.173, 0.371, 0.629, 0.827]) {
    const u = 1 - t, controls = edge.points
    const denominator = u * u * controls[0]![2] + 2 * u * t * controls[1]![2] + t * t * controls[2]![2]
    const x = (u * u * controls[0]![0] + 2 * u * t * controls[1]![0] + t * t * controls[2]![0]) / denominator
    const y = (u * u * controls[0]![1] + 2 * u * t * controls[1]![1] + t * t * controls[2]![1]) / denominator
    const radialError = Math.abs(Math.hypot(x - arc.cx, y - arc.cy) - arc.radius)
    assert.ok(radialError <= Math.max(1, arc.radius) * 1e-8, `${label}: sampled point leaves its source circle by ${radialError}`)
  }
}

function assertIndependentClipOracle(row: Observation, vector: ClipVector): void {
  assert.ok(row.shape && Array.isArray(row.shape.edges))
  const original = vector.edges.map(circleArc), output = outputSegments(row, original)
  if (original.length === 0) return
  if (vector.name === 'two-disconnected-interval crescent joins only its retained components') {
    const witnesses = [[0.25, 0], [0.25, 3.985], [0.25, 2], [0.75, 0]] as const
    assert.deepEqual(witnesses.map(([x, y]) => winding(original, x, y)), [1, 1, 0, 1])
    assert.deepEqual(witnesses.map(([x, y]) => winding(output, x, y)), [1, 1, 0, 0])
  }
  for (const [index, segment] of output.entries()) {
    const source = row.shape.edges[index]!.source
    if (source >= 0 && original[source]?.kind === 'arc') assertCircleControls(row.shape.edges[index]!, original[source] as Extract<OracleSegment, { kind: 'arc' }>, `${vector.name}: output edge ${index}`)
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  const include = (x: number, y: number): void => { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y) }
  original.forEach(segment => {
    if (segment.kind === 'line') { include(...segment.start); include(...segment.end) }
    else { include(segment.cx - segment.radius, segment.cy - segment.radius); include(segment.cx + segment.radius, segment.cy + segment.radius) }
  })
  const span = Math.max(maxX - minX, maxY - minY, 1), epsilon = span * 1e-8
  const probes: Point[] = [...(vector.oracleProbes ?? [])]
  for (let ix = 0; ix < 13; ix++) for (let iy = 0; iy < 13; iy++) {
    const px = minX - span * 0.07 + (maxX - minX + span * 0.14) * ((ix + 0.371) / 13)
    const py = minY - span * 0.07 + (maxY - minY + span * 0.14) * ((iy + 0.619) / 13)
    probes.push([px, py])
  }
  const planeScale = Math.max(Math.abs(Number(vector.normal[0])), Math.abs(Number(vector.normal[1])), Math.abs(Number(vector.distance)))
  const nx = Number(vector.normal[0]) / planeScale, ny = Number(vector.normal[1]) / planeScale, distance = Number(vector.distance) / planeScale
  for (const [px, py] of probes) {
    const point: Point = [px, py]
    const signedPlane = nx * px + ny * py - distance
    if (Math.abs(signedPlane) <= epsilon * Math.max(1, Math.hypot(nx, ny)) || nearOriginalBoundary(original, point, epsilon)) continue
    const actualWinding = winding(output, px, py), expectedWinding = signedPlane < 0 ? winding(original, px, py) : 0
    assert.equal(actualWinding, expectedWinding, `${vector.name}: independent winding at (${px}, ${py})`)
  }
}

test('supplied SVG corner curves preserve clipped winding and reject invalid geometry', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-stroke-clip-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'clip.mm'), binary = join(root, 'clip')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const input = `${vectors.map(vector => JSON.stringify({ kind: 'edge', name: vector.name, start: vector.start, end: vector.end, sweep: vector.sweep })).concat(clipVectors.map(vector => JSON.stringify(vector))).join('\n')}\n`
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation clip reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length + clipVectors.length)
    const constructorFailures: Error[] = [], clipFailures: Error[] = []
    vectors.forEach((vector, index) => {
      try {
        const row = actual[index]!, expected = vector.expected
        assert.equal(row.name, vector.name)
        if (expected === null) { assert.equal(row.shape, null); return }
        assert.ok(row.shape && Array.isArray(row.shape.points), `${vector.name}: edge result exists`)
        assert.equal(row.shape.curved, expected.curved, `${vector.name}: curved status`)
        assert.equal(row.shape.source, expected.source, `${vector.name}: constructor source marker`)
        assert.equal(row.shape.points.length, 3, `${vector.name}: three homogeneous controls`)
        const coordinateScale = Math.max(...vector.start.map(value => Math.abs(typeof value === 'string' ? 0 : value)), ...vector.end.map(value => Math.abs(typeof value === 'string' ? 0 : value)), Number.MIN_VALUE)
        row.shape.points.forEach((point: Hom, pointIndex: number) => {
          assert.equal(point.length, 3, `${vector.name}: control ${pointIndex} is homogeneous`)
          point.forEach((value: number, axis: number) => {
            const strictZero = axis === 2 && pointIndex === 1 && Math.abs(Number(vector.sweep)) === Math.PI
            assertClose(value, expected.points[pointIndex]![axis]!, `${vector.name}: control ${pointIndex} coordinate ${axis}`, axis === 2 ? 1 : coordinateScale, strictZero)
          })
        })
      } catch (cause) { constructorFailures.push(new Error(vector.name, { cause })) }
    })
    clipVectors.forEach((vector, clipIndex) => {
      const index = vectors.length + clipIndex
      try {
        const row = actual[index]!, expected = vector.expected
        assert.equal(row.name, vector.name)
        assert.equal(row.reserveCalls, expected?.reserveCalls ?? 1, `${vector.name}: reserve called exactly once`)
        assert.equal(row.reserved, expected?.reserved ?? 24, `${vector.name}: full contour capacity requested`)
        assert.equal(row.accepted, expected?.accepted ?? true, `${vector.name}: reserve outcome`)
        if (expected === null || !expected.accepted) { assert.equal(row.shape, null); return }
        assert.ok(row.shape && Array.isArray(row.shape.edges), `${vector.name}: clipped contour exists`)
        assert.equal(row.shape.count, expected.sources.length, `${vector.name}: contour edge count`)
        assert.deepEqual(row.shape.edges.map(item => item.source), expected.sources, `${vector.name}: retained input and inserted-edge provenance`)
        if (expected.edges) assert.deepEqual(expected.edges.map(item => item.source), expected.sources)
        if (expected.curves) assert.deepEqual(row.shape.edges.map(item => item.curved), expected.curves)
        row.shape.edges.forEach((item: ObservedEdge, itemIndex: number) => {
          assert.equal(item.points.length, 3, `${vector.name}: three controls per edge`)
          item.points.forEach(point => assert.equal(point.length, 3, `${vector.name}: homogeneous control dimension`))
          if (expected.edges) {
            assert.equal(item.source, expected.edges[itemIndex]!.source)
            assert.equal(item.curved, expected.edges[itemIndex]!.curved)
            item.points.forEach((point: Hom, pointIndex: number) => point.forEach((value: number, axis: number) => {
              const expectedValue = expected.edges![itemIndex]!.points[pointIndex]![axis]!
              assertClose(value, expectedValue, `${vector.name}: edge ${itemIndex} control ${pointIndex} coordinate ${axis}`, 1)
            }))
          }
        })
        if (expected.accepted) assertIndependentClipOracle(row, vector)
      } catch (cause) { clipFailures.push(new Error(vector.name, { cause })) }
    })
    if (constructorFailures.length || clipFailures.length) throw new AggregateError([...constructorFailures, ...clipFailures], `${constructorFailures.length} of ${vectors.length} constructor vectors and ${clipFailures.length} of ${clipVectors.length} clip vectors failed`)
    t.diagnostic(`${vectors.length} constructor vectors and ${clipVectors.length} clip vectors with independent circle/line winding checks; no rendering, font, image, or graphics API calls`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
