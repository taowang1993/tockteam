// Complete Foundation-only fixture candidate for tests/user-raycast-svg-stroke-cap-native.test.ts.
// It exercises supplied cap geometry and public command plans only; no drawing or graphics APIs.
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
#include <string>
using namespace UserRaycastMenuSVGStrokeStream;
using CapPoint=UserRaycastMenuSVGStrokeStream::Point;
using UserRaycastMenuSVGStrokeEmit::Plan;
static double number(id value) {
  if ([value isEqual:@"nan"]) return std::numeric_limits<double>::quiet_NaN();
  if ([value isEqual:@"inf"]) return std::numeric_limits<double>::infinity();
  if ([value isEqual:@"-inf"]) return -std::numeric_limits<double>::infinity();
  if ([value isEqual:@"min"]) return std::numeric_limits<double>::denorm_min();
  return [value respondsToSelector:@selector(doubleValue)] ? [value doubleValue] : std::numeric_limits<double>::quiet_NaN();
}
static CapPoint point(NSArray *value) { return {number(value[0]),number(value[1])}; }
static NSString *kindName(UserRaycastMenuSVGStrokeEmit::Kind kind) {
  switch (kind) { case UserRaycastMenuSVGStrokeEmit::Kind::Move: return @"Move"; case UserRaycastMenuSVGStrokeEmit::Kind::Line: return @"Line"; case UserRaycastMenuSVGStrokeEmit::Kind::Arc: return @"Arc"; case UserRaycastMenuSVGStrokeEmit::Kind::Close: return @"Close"; }
  return @"?";
}
static NSDictionary *planObject(const Plan& plan) {
  NSMutableArray *commands=[NSMutableArray arrayWithCapacity:plan.count];
  for (size_t i=0;i<plan.count;i++) {
    const auto& c=plan.commands[i];
    [commands addObject:@{@"kind":kindName(c.kind),@"end":@[@(c.end[0]),@(c.end[1])],@"tangent":@[@(c.tangent[0]),@(c.tangent[1])],@"radius":@(c.radius)}];
  }
  return @{@"count":@(plan.count),@"commands":commands};
}
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    CapPoint at=point(row[@"at"]), outward=point(row[@"outward"]);
    double width=number(row[@"width"]); int rawType=[row[@"type"] intValue]; bool isPoint=[row[@"point"] boolValue];
    bool batched=row[@"attempts"]!=nil; size_t attempts=batched ? [row[@"attempts"] unsignedIntegerValue] : 1;
    size_t remaining=batched ? [row[@"capacity"] unsignedIntegerValue] : 0;
    NSUInteger denyAt=[row[@"denyAt"] unsignedIntegerValue];
    NSMutableArray *amounts=[NSMutableArray array], *admissions=[NSMutableArray array], *plans=[NSMutableArray array];
    auto reserve=[&](size_t amount) {
      [amounts addObject:@(amount)]; bool allowed=(denyAt==0 || amounts.count!=denyAt);
      if (batched) { if (amount>remaining) allowed=false; if (allowed) remaining-=amount; }
      [admissions addObject:@(allowed)]; return allowed;
    };
    std::optional<Plan> result;
    for (size_t i=0;i<attempts && i<8;i++) {
      result=cap(at,outward,width,rawType,isPoint,reserve);
      [plans addObject:result ? planObject(*result) : NSNull.null];
    }
    id shape=plans.count ? plans.lastObject : NSNull.null;
    NSMutableDictionary *output=[NSMutableDictionary dictionaryWithDictionary:@{@"name":row[@"name"] ?: NSNull.null,@"shape":shape,@"plans":plans,@"reserveAmounts":amounts,@"reserveResults":admissions}];
    if (batched) output[@"remaining"]=@(remaining);
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Point = readonly [number, number]
type InputPoint = readonly [number | string, number | string]
type CommandExpected = Readonly<{ kind: 'Move' | 'Line' | 'Arc' | 'Close'; end?: Point; tangent?: Point; radius?: number }>
type ExpectedPlan = readonly CommandExpected[] | null
type Vector = Readonly<{
  name: string
  at: InputPoint
  outward: InputPoint
  width: number | string
  type: number
  point: boolean
  denyAt?: number
  attempts?: number
  capacity?: number
  expectedReserveAmounts: readonly number[]
  expectedReserveResults: readonly boolean[]
  expectedPlan: ExpectedPlan
  expectedPlans?: readonly ExpectedPlan[]
  expectedRemaining?: number
  scale?: number
}>
type ObservedCommand = Readonly<{ kind: string; end: Point; tangent: Point; radius: number }>
type ObservedPlan = Readonly<{ count: number; commands: readonly ObservedCommand[] }>
type Observation = Readonly<{
  name: string
  shape: ObservedPlan | null
  plans: readonly (ObservedPlan | null)[]
  reserveAmounts: readonly number[]
  reserveResults: readonly boolean[]
  remaining?: number
}>
type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
const cmd = (kind: CommandExpected['kind'], end: Point = [0, 0], tangent: Point = [0, 0], radius = 0): CommandExpected => ({ kind, end, tangent, radius })
const plus = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]]
const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]]
const scalePoint = (a: Point, k: number): Point => [a[0] * k, a[1] * k]
const normalized = (v: Point): Point => { const length = Math.hypot(v[0], v[1]); return [v[0] / length, v[1] / length] }
const line = (kind: 'Line', end: Point): CommandExpected => cmd(kind, end)
function terminalRoundPlan(at: Point, outward: Point, h: number): readonly CommandExpected[] {
  const d = normalized(outward), n: Point = [-d[1], d[0]], start = plus(at, scalePoint(n, h)), end = minus(at, scalePoint(n, h)), mid = plus(at, scalePoint(d, h))
  const tangent1 = plus(at, scalePoint(plus(n, d), h)), tangent2 = plus(at, scalePoint(minus(d, n), h))
  return [cmd('Move', start), cmd('Arc', mid, tangent1, h), line('Line', mid), cmd('Arc', end, tangent2, h), line('Line', end), line('Line', start), cmd('Close')]
}
function terminalSquarePlan(at: Point, outward: Point, h: number): readonly CommandExpected[] {
  const d = scalePoint(normalized(outward), h), n: Point = [-d[1], d[0]], start = plus(at, n), end = minus(at, n)
  return [cmd('Move', start), line('Line', plus(start, d)), line('Line', plus(end, d)), line('Line', end), line('Line', start), cmd('Close')]
}
function pointRoundPlan(at: Point, h: number): readonly CommandExpected[] {
  const p = (x: number, y: number): Point => plus(at, [x * h, y * h])
  return [cmd('Move', p(1, 0)), cmd('Arc', p(0, -1), p(1, -1), h), line('Line', p(0, -1)), cmd('Arc', p(-1, 0), p(-1, -1), h), line('Line', p(-1, 0)), cmd('Arc', p(0, 1), p(-1, 1), h), line('Line', p(0, 1)), cmd('Arc', p(1, 0), p(1, 1), h), line('Line', p(1, 0)), cmd('Close')]
}
function pointSquarePlan(at: Point, h: number): readonly CommandExpected[] {
  const p = (x: number, y: number): Point => plus(at, [x * h, y * h])
  return [cmd('Move', p(-1, -1)), line('Line', p(-1, 1)), line('Line', p(1, 1)), line('Line', p(1, -1)), line('Line', p(-1, -1)), cmd('Close')]
}
const terminalButt: readonly CommandExpected[] = []
const axisDirections: readonly Point[] = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const rotateCapRow = (name: string, type: number, outward: Point): Vector => ({
  name, at: [0, 0], outward, width: 2, type, point: false,
  expectedReserveAmounts: type === 0 ? [4, 0, 0] : type === 1 ? [4, 2, 7] : [4, 4, 6],
  expectedReserveResults: type === 0 ? [true, true, true] : [true, true, true],
  expectedPlan: type === 0 ? terminalButt : type === 1 ? terminalRoundPlan([0, 0], outward, 1) : terminalSquarePlan([0, 0], outward, 1),
})
const terminalAxisVectors: readonly Vector[] = [
  ...axisDirections.map((direction, i) => rotateCapRow(`terminal round cap direction ${i}`, 1, direction)),
  ...axisDirections.map((direction, i) => rotateCapRow(`terminal square cap direction ${i}`, 2, direction)),
  ...axisDirections.map((direction, i) => rotateCapRow(`terminal butt cap direction ${i}`, 0, direction)),
]
const translatedCenter: Point = [10, 20], diagonalDirection: Point = [3, 4]
const translatedRound = terminalRoundPlan(translatedCenter, diagonalDirection, 2)
const translatedSquare = terminalSquarePlan(translatedCenter, diagonalDirection, 2)
const tiny = 1e-300
const boundaryRound = terminalRoundPlan([5e8, 0], [1, 0], 5e8)
const pointRound = pointRoundPlan([0, 0], 1)
const pointSquare = pointSquarePlan([0, 0], 1)
const vectors: readonly Vector[] = [
  // The first row is the parent-requested vertical RED/GREEN slice.
  rotateCapRow('terminal round cap extends along positive X', 1, [1, 0]),
  { name: 'translated round point cap ignores an unrelated nonzero direction', at: translatedCenter, outward: diagonalDirection, width: 4, type: 1, point: true, expectedReserveAmounts: [4, 2, 10], expectedReserveResults: [true, true, true], expectedPlan: pointRoundPlan(translatedCenter, 2) },
  { name: 'translated square point cap keeps its axis alignment', at: translatedCenter, outward: diagonalDirection, width: 4, type: 2, point: true, expectedReserveAmounts: [4, 4, 6], expectedReserveResults: [true, true, true], expectedPlan: pointSquarePlan(translatedCenter, 2) },
  { name: 'direction normalization cannot silently drop a nonzero component', at: [0, 0], outward: ['min', 1e9], width: 2, type: 1, point: false, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  ...terminalAxisVectors.filter(row => row.name !== 'terminal round cap direction 0'),
  { name: 'zero-length butt point has no commands', at: [0, 0], outward: [0, 0], width: 2, type: 0, point: true, expectedReserveAmounts: [4, 0, 0], expectedReserveResults: [true, true, true], expectedPlan: [] },
  { name: 'zero-length round point cap ignores a finite zero direction', at: [0, 0], outward: [0, 0], width: 2, type: 1, point: true, expectedReserveAmounts: [4, 2, 10], expectedReserveResults: [true, true, true], expectedPlan: pointRound },
  { name: 'zero-length square point cap ignores a finite zero direction', at: [0, 0], outward: [0, 0], width: 2, type: 2, point: true, expectedReserveAmounts: [4, 4, 6], expectedReserveResults: [true, true, true], expectedPlan: pointSquare },
  { name: 'translated radius-two round cap uses normalized 3-4 direction', at: translatedCenter, outward: diagonalDirection, width: 4, type: 1, point: false, expectedReserveAmounts: [4, 2, 7], expectedReserveResults: [true, true, true], expectedPlan: translatedRound },
  { name: 'translated radius-two square cap uses normalized 3-4 direction', at: translatedCenter, outward: diagonalDirection, width: 4, type: 2, point: false, expectedReserveAmounts: [4, 4, 6], expectedReserveResults: [true, true, true], expectedPlan: translatedSquare },
  { name: 'tiny positive round cap keeps representable coordinates', at: [0, 0], outward: [1, 0], width: 2e-300, type: 1, point: false, expectedReserveAmounts: [4, 2, 7], expectedReserveResults: [true, true, true], expectedPlan: terminalRoundPlan([0, 0], [1, 0], tiny), scale: tiny },
  { name: 'tiny positive point round cap keeps representable coordinates', at: [0, 0], outward: [1, 0], width: 2e-300, type: 1, point: true, expectedReserveAmounts: [4, 2, 10], expectedReserveResults: [true, true, true], expectedPlan: pointRoundPlan([0, 0], tiny), scale: tiny },
  { name: 'tiny positive terminal square cap keeps representable coordinates', at: [0, 0], outward: [1, 0], width: 2e-300, type: 2, point: false, expectedReserveAmounts: [4, 4, 6], expectedReserveResults: [true, true, true], expectedPlan: terminalSquarePlan([0, 0], [1, 0], tiny), scale: tiny },
  { name: 'tiny positive point square cap keeps representable coordinates', at: [0, 0], outward: [1, 0], width: 2e-300, type: 2, point: true, expectedReserveAmounts: [4, 4, 6], expectedReserveResults: [true, true, true], expectedPlan: pointSquarePlan([0, 0], tiny), scale: tiny },
  { name: 'boundary terminal round cap reaches but does not exceed coordinate limit', at: [5e8, 0], outward: [1, 0], width: 1e9, type: 1, point: false, expectedReserveAmounts: [4, 2, 7], expectedReserveResults: [true, true, true], expectedPlan: boundaryRound, scale: 1e9 },
  { name: 'terminal round cap overshoots coordinate bound', at: [7.5e8, 0], outward: [1, 0], width: 1e9, type: 1, point: false, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'point round cap overshoots coordinate bound', at: [0, 7.5e8], outward: [1, 0], width: 1e9, type: 1, point: true, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'terminal square cap overshoots coordinate bound', at: [1e9, 0], outward: [1, 0], width: 2, type: 2, point: false, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'out-of-bounds point rejects after input reservation', at: [1_000_000_001, 0], outward: [1, 0], width: 2, type: 1, point: true, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'invalid cap enum rejects after input reservation', at: [0, 0], outward: [1, 0], width: 2, type: 3, point: false, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'negative cap enum rejects after input reservation', at: [0, 0], outward: [1, 0], width: 2, type: -1, point: false, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'non-finite point coordinate rejects after input reservation', at: ['nan', 0], outward: [1, 0], width: 2, type: 1, point: false, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'infinite point coordinate rejects after input reservation', at: ['inf', 0], outward: [1, 0], width: 2, type: 1, point: false, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'non-finite direction rejects even for a point cap', at: [0, 0], outward: ['inf', 0], width: 2, type: 1, point: true, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'NaN direction rejects after input reservation', at: [0, 0], outward: ['nan', 1], width: 2, type: 1, point: false, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'zero terminal direction rejects', at: [0, 0], outward: [0, 0], width: 2, type: 1, point: false, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'zero width rejects after input reservation', at: [0, 0], outward: [1, 0], width: 0, type: 1, point: false, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'negative width rejects after input reservation', at: [0, 0], outward: [1, 0], width: -2, type: 1, point: false, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'NaN width rejects after input reservation', at: [0, 0], outward: [1, 0], width: 'nan', type: 1, point: false, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'infinite width rejects after input reservation', at: [0, 0], outward: [1, 0], width: 'inf', type: 1, point: false, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'width above bound rejects after input reservation', at: [0, 0], outward: [1, 0], width: 1_000_000_001, type: 1, point: false, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'underflowed halfwidth rejects after input reservation', at: [0, 0], outward: [1, 0], width: 'min', type: 1, point: false, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  { name: 'round cap with unresolved headroom rejects without geometric overshoot', at: [9e8, 0], outward: [1, 0], width: 2e-12, type: 1, point: false, expectedReserveAmounts: [4], expectedReserveResults: [true], expectedPlan: null },
  ...([1, 2, 3] as const).map(denyAt => ({
    name: `round cap reserve denial at phase ${denyAt}`, at: [0, 0] as Point, outward: [1, 0] as Point, width: 2, type: 1, point: false,
    denyAt, expectedReserveAmounts: [4, 2, 7].slice(0, denyAt), expectedReserveResults: Array.from({ length: denyAt }, (_v, i) => i + 1 !== denyAt), expectedPlan: null,
  })),
  ...([
    { capacity: 26, expectedReserveResults: [true, true, true, true, true, true], expectedPlans: [terminalRoundPlan([0, 0], [1, 0], 1), terminalRoundPlan([0, 0], [1, 0], 1)], expectedRemaining: 0 },
    { capacity: 25, expectedReserveResults: [true, true, true, true, true, false], expectedPlans: [terminalRoundPlan([0, 0], [1, 0], 1), null], expectedRemaining: 6 },
    { capacity: 13, expectedReserveResults: [true, true, true, false], expectedPlans: [terminalRoundPlan([0, 0], [1, 0], 1), null], expectedRemaining: 0 },
  ] as const).map(batch => ({
    name: `round cap repeated budget capacity ${batch.capacity}`, at: [0, 0] as Point, outward: [1, 0] as Point, width: 2, type: 1, point: false,
    attempts: 2, capacity: batch.capacity, expectedReserveAmounts: batch.capacity === 26 ? [4, 2, 7, 4, 2, 7] : batch.capacity === 25 ? [4, 2, 7, 4, 2, 7] : [4, 2, 7, 4],
    expectedReserveResults: batch.expectedReserveResults, expectedPlan: batch.expectedPlans[batch.expectedPlans.length - 1]!, expectedPlans: batch.expectedPlans, expectedRemaining: batch.expectedRemaining,
  })),
]

function assertClose(actual: unknown, expected: number, scale: number, label: string): void {
  assert.ok(typeof actual === 'number' && Number.isFinite(actual), `${label} is finite`)
  const tolerance = Math.max(Number.MIN_VALUE * 8, Math.abs(expected) * 1e-12, Math.abs(scale) * 1e-12)
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} differs from ${expected} by more than ${tolerance}`)
}
function assertPlan(actual: ObservedPlan | null, expected: ExpectedPlan, scale: number, label: string): void {
  if (expected === null) { assert.equal(actual, null, `${label}: rejected plan`); return }
  assert.ok(actual, `${label}: plan exists`)
  assert.equal(actual.count, expected.length, `${label}: command count`)
  assert.equal(actual.commands.length, expected.length, `${label}: serialized command count`)
  let current: Point | null = null
  for (let i = 0; i < expected.length; i++) {
    const want: CommandExpected = expected[i]!, got: ObservedCommand = actual.commands[i]!
    assert.equal(got.kind, want.kind, `${label}: command ${i} kind`)
    const end = want.end ?? [0, 0], tangent = want.tangent ?? [0, 0]
    assertClose(got.end[0], end[0], scale, `${label}: command ${i} end x`); assertClose(got.end[1], end[1], scale, `${label}: command ${i} end y`)
    assertClose(got.tangent[0], tangent[0], scale, `${label}: command ${i} tangent x`); assertClose(got.tangent[1], tangent[1], scale, `${label}: command ${i} tangent y`)
    assertClose(got.radius, want.radius ?? 0, scale, `${label}: command ${i} radius`)
    if (got.kind === 'Move') current = got.end
    else if (got.kind === 'Arc') {
      assert.ok(current, `${label}: arc ${i} has a start`)
      const tangentDelta = minus(got.tangent, current!), endDelta = minus(got.end, current!)
      const magnitude = Math.max(Math.abs(tangentDelta[0]), Math.abs(tangentDelta[1]), Math.abs(endDelta[0]), Math.abs(endDelta[1]))
      assert.ok(magnitude > 0 && Number.isFinite(magnitude), `${label}: arc ${i} has finite extent`)
      const tx = tangentDelta[0] / magnitude, ty = tangentDelta[1] / magnitude, ex = endDelta[0] / magnitude, ey = endDelta[1] / magnitude
      assert.ok(tx * ey - ty * ex < 0, `${label}: arc ${i} turns clockwise`)
      current = got.end
    } else if (got.kind === 'Line') current = got.end
  }
  const straightVertices = actual.commands.filter(command => command.kind === 'Move' || command.kind === 'Line').map(command => command.end)
  if (straightVertices.length >= 4 && actual.commands.every(command => command.kind === 'Move' || command.kind === 'Line' || command.kind === 'Close')) {
    const origin = straightVertices[0]!, deltas = straightVertices.map(point => minus(point, origin))
    const magnitude = Math.max(...deltas.flatMap(point => [Math.abs(point[0]), Math.abs(point[1])]))
    assert.ok(magnitude > 0 && Number.isFinite(magnitude), `${label}: square outline has finite extent`)
    const open = deltas.map(point => scalePoint(point, 1 / magnitude))
    const twiceArea = open.reduce((sum, p, i) => { const q = open[(i + 1) % open.length]!; return sum + p[0] * q[1] - p[1] * q[0] }, 0)
    assert.ok(twiceArea < 0, `${label}: square outline is clockwise`)
  }
}
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => { bytes += value.length; if (bytes > outputLimit) { reject(Error('Native SVG stroke-cap fixture exceeded its output limit')); return } parts.push(value) }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG stroke-cap fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('supplied SVG stroke cap vectors produce bounded public command plans', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-stroke-cap-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'cap.mm'), binary = join(root, 'cap')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`); assert.equal(built.stderr, '')
    const input = `${vectors.map(vector => JSON.stringify(vector)).join('\n')}\n`
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation cap reader failed (${result.signal ?? result.code}): ${result.stderr}`); assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length)
    const failures: Error[] = []
    vectors.forEach((vector, index) => {
      try {
        const row = actual[index]!, expectedPlans = vector.expectedPlans ?? [vector.expectedPlan]
        assert.equal(row.name, vector.name)
        assert.deepEqual(row.reserveAmounts, vector.expectedReserveAmounts)
        assert.deepEqual(row.reserveResults, vector.expectedReserveResults)
        assert.equal(row.plans.length, expectedPlans.length)
        expectedPlans.forEach((plan, planIndex) => assertPlan(row.plans[planIndex]!, plan, vector.scale ?? Math.max(1, Number(vector.width)), `${vector.name}: plan ${planIndex}`))
        assertPlan(row.shape, vector.expectedPlan, vector.scale ?? Math.max(1, Number(vector.width)), `${vector.name}: final shape`)
        if (vector.expectedRemaining !== undefined) assert.equal(row.remaining, vector.expectedRemaining)
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} supplied SVG cap vectors failed`)
    t.diagnostic(`${vectors.length} supplied cap geometry and budget vectors; ${vectors.reduce((sum, row) => sum + (row.attempts ?? 1), 0)} public cap calls; no rendering or graphics API calls`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal'); assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
