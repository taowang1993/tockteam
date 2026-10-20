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
#include "user-raycast-menu-svg-stroke-endpoint.h"
#include <iostream>
#include <limits>
#include <string>
#include <vector>
using namespace UserRaycastMenuSVGStrokeEndpoint;
using EndpointPoint=UserRaycastMenuSVGStrokeEndpoint::Point;
static double number(id value) {
  if ([value isEqual:@"nan"]) return std::numeric_limits<double>::quiet_NaN();
  if ([value isEqual:@"inf"]) return std::numeric_limits<double>::infinity();
  if ([value isEqual:@"-inf"]) return -std::numeric_limits<double>::infinity();
  if ([value isEqual:@"min"]) return std::numeric_limits<double>::denorm_min();
  return [value respondsToSelector:@selector(doubleValue)] ? [value doubleValue] : std::numeric_limits<double>::quiet_NaN();
}
static EndpointPoint point(NSArray *value) { return {number(value[0]),number(value[1])}; }
static NSDictionary *endpoint(const Endpoint& value) {
  return @{@"tangent":@[@(value.tangent[0]),@(value.tangent[1])],@"bend":@(value.bend)};
}
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    EndpointPoint start=point(row[@"start"]);
    NSArray *rawRemaining=row[@"remaining"] ?: @[];
    std::vector<EndpointPoint> remaining;
    for (NSArray *raw in rawRemaining) remaining.push_back(point(raw));
    size_t count=row[@"count"] ? [row[@"count"] unsignedLongLongValue] : remaining.size();
    const EndpointPoint *pointer=[row[@"nullPointer"] boolValue] ? nullptr : (remaining.empty() ? nullptr : remaining.data());
    auto result=endpoints(start,pointer,count,number(row[@"halfWidth"]));
    id shape=NSNull.null;
    if (result) shape=@{@"drawn":@(result->drawn),@"first":endpoint(result->first),@"last":endpoint(result->last)};
    NSDictionary *output=@{@"name":row[@"name"] ?: NSNull.null,@"shape":shape};
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Point = readonly [number, number]
type InputPoint = readonly [number | string, number | string]
type EndpointExpected = Readonly<{ tangent: Point; bend: number }>
type Expected = Readonly<{ drawn: boolean; first: EndpointExpected; last: EndpointExpected }> | null
type Vector = Readonly<{
  name: string
  start: InputPoint
  remaining: readonly InputPoint[]
  halfWidth: number | string
  count?: number
  nullPointer?: boolean
  expected: Expected
}>

const ep = (tangent: Point, bend: number): EndpointExpected => ({ tangent, bend })
const vec = (name: string, controls: readonly InputPoint[], first: EndpointExpected, last: EndpointExpected, halfWidth: number | string = 1): Vector => {
  const start = controls[0]!
  const remaining = controls.slice(1)
  const constant = controls.every(point => point[0] === start[0] && point[1] === start[1])
  if (constant) return { name, start, remaining, halfWidth, expected: { drawn: false, first: ep([0, 0], 0), last: ep([0, 0], 0) } }
  return { name, start, remaining, halfWidth, expected: { drawn: true, first, last } }
}

const m = 'min'
const tinyScale = 2 ** -700
const vectors: readonly Vector[] = [
  vec('line 3-4 direction', [[0, 0], [3, 4]], ep([0.6, 0.8], 0), ep([0.6, 0.8], 0)),
  vec('line reversed preserves forward tangent sign', [[3, 4], [0, 0]], ep([-0.6, -0.8], 0), ep([-0.6, -0.8], 0)),
  vec('quadratic quarter turn has positive curvature at both ends', [[0, 0], [1, 0], [1, 1]], ep([1, 0], 0.5), ep([0, 1], 0.5)),
  vec('quadratic reversed traversal flips curvature sign', [[1, 1], [1, 0], [0, 0]], ep([0, -1], -0.5), ep([-1, 0], -0.5)),
  vec('quadratic reflection flips curvature sign', [[0, 0], [1, 0], [1, -1]], ep([1, 0], -0.5), ep([0, -1], -0.5)),
  vec('quadratic scale two halves curvature', [[0, 0], [2, 0], [2, 2]], ep([1, 0], 0.25), ep([0, 1], 0.25)),
  vec('quadratic translated close to coordinate bound', [[999999998, 999999998], [999999999, 999999998], [999999999, 999999999]], ep([1, 0], 0.5), ep([0, 1], 0.5)),
  vec('quadratic tiny scale saturates positive bend', [[0, 0], [1e-9, 0], [1e-9, 1e-9]], ep([1, 0], 1), ep([0, 1], 1)),
  vec('quadratic repeated start control uses forward fallback and zero bend', [[0, 0], [0, 0], [1, 1]], ep([0.7071067811865475, 0.7071067811865475], 0), ep([0.7071067811865475, 0.7071067811865475], 0)),
  vec('quadratic repeated end control uses forward endpoint fallback', [[0, 0], [1, 0], [1, 0]], ep([1, 0], 0), ep([1, 0], 0)),
  vec('quadratic constant segment is undrawn', [[4, -2], [4, -2], [4, -2]], ep([0, 0], 0), ep([0, 0], 0)),
  vec('cubic quarter controls have positive curvature at both ends', [[0, 0], [1, 0], [1, 1], [0, 1]], ep([1, 0], 0.6666666666666666), ep([-1, 0], 0.6666666666666666)),
  vec('cubic endpoints can have opposite curvature signs', [[0, 0], [1, 0], [0, 1], [1, 1]], ep([1, 0], 0.6666666666666666), ep([1, 0], -0.6666666666666666)),
  vec('cubic reversed traversal flips curvature sign', [[0, 1], [1, 1], [1, 0], [0, 0]], ep([1, 0], -0.6666666666666666), ep([-1, 0], -0.6666666666666666)),
  vec('cubic reflection flips curvature sign', [[0, 0], [1, 0], [1, -1], [0, -1]], ep([1, 0], -0.6666666666666666), ep([-1, 0], -0.6666666666666666)),
  vec('cubic scale two halves curvature', [[0, 0], [2, 0], [2, 2], [0, 2]], ep([1, 0], 0.3333333333333333), ep([-1, 0], 0.3333333333333333)),
  vec('cubic translated close to coordinate bound', [[999999998, -999999998], [999999999, -999999998], [999999999, -999999997], [999999998, -999999997]], ep([1, 0], 0.6666666666666666), ep([-1, 0], 0.6666666666666666)),
  vec('cubic tiny scale saturates positive bend', [[0, 0], [1e-9, 0], [1e-9, 1e-9], [0, 1e-9]], ep([1, 0], 1), ep([-1, 0], 1)),
  vec('cubic repeated start control uses forward fallback at start', [[0, 0], [0, 0], [1, 0], [1, 1]], ep([1, 0], 0), ep([0, 1], 0.6666666666666666)),
  vec('cubic repeated end control uses forward fallback at end', [[0, 0], [1, 0], [1, 1], [1, 1]], ep([1, 0], 0.6666666666666666), ep([0, 1], 0)),
  vec('cubic repeated controls at both ends use zero-bend policy', [[0, 0], [0, 0], [1, 1], [1, 1]], ep([0.7071067811865475, 0.7071067811865475], 0), ep([0.7071067811865475, 0.7071067811865475], 0)),
  vec('cubic constant segment is undrawn', [[-3, 5], [-3, 5], [-3, 5], [-3, 5]], ep([0, 0], 0), ep([0, 0], 0)),
  vec('small positive half-width retains tiny nonzero bend', [[0, 0], [1, 0], [1, 1]], ep([1, 0], 5e-301), ep([0, 1], 5e-301), 1e-300),
  vec('large half-width saturates positive bend', [[0, 0], [1, 0], [1, 1]], ep([1, 0], 1), ep([0, 1], 1), 1e9),
  vec('large half-width saturates negative bend', [[0, 0], [1, 0], [1, -1]], ep([1, 0], -1), ep([0, -1], -1), 1e9),
  vec('subnormal positive half-width with subnormal quadratic controls has finite half bend (min token maps to binary64 denorm_min)', [[0, 0], [m, '0'], [m, m]], ep([1, 0], 0.5), ep([0, 1], 0.5), m),
  vec('subnormal line control difference still yields unit diagonal tangent', [[0, 0], [m, m]], ep([0.7071067811865475, 0.7071067811865475], 0), ep([0.7071067811865475, 0.7071067811865475], 0)),
  vec('tiny initial derivative and subnormal transverse control avoid intermediate underflow and overflow (min token maps to binary64 denorm_min)', [[0, 0], [1e-300, 0], [1e-300, m]], ep([1, 0], 0.0002470328229206233), ep([0, 1], 1), 1e-280),
  vec('constant line is undrawn', [[2, 3], [2, 3]], ep([0, 0], 0), ep([0, 0], 0)),
  vec('cubic first tangent can come from its third control', [[0, 0], [0, 0], [0, 0], [3, 4]], ep([0.6, 0.8], 0), ep([0.6, 0.8], 0)),
  vec('cubic last tangent can come from its original start', [[0, 0], [3, 4], [3, 4], [3, 4]], ep([0.6, 0.8], 0), ep([0.6, 0.8], 0)),
  vec('a nonconstant closed cubic keeps distinct forward endpoint tangents', [[0, 0], [1, 0], [0, 1], [0, 0]], ep([1, 0], 2 / 3), ep([0, -1], 2 / 3)),
  vec('the exact absolute bend threshold remains saturated', [[0, 0], [0.5, 0], [0.5, -0.5]], ep([1, 0], -1), ep([0, -1], -1)),
  vec('diagonal derivative uses its full Euclidean length', [[0, 0], [1, 1], [2, 1]], ep([Math.SQRT1_2, Math.SQRT1_2], -Math.SQRT1_2 / 4), ep([1, 0], -0.5)),
  vec('exactly collinear non-axis controls have zero bend', [[0, 0], [3, 4], [9, 12]], ep([0.6, 0.8], 0), ep([0.6, 0.8], 0)),
  vec('tiny exactly collinear controls must not acquire a saturated bend', [[0, 0], [3 * tinyScale, 4 * tinyScale], [9 * tinyScale, 12 * tinyScale]], ep([0.6, 0.8], 0), ep([0.6, 0.8], 0)),
  { name: 'zero half-width rejects', start: [0, 0], remaining: [[1, 0]], halfWidth: 0, expected: null },
  { name: 'negative half-width rejects', start: [0, 0], remaining: [[1, 0]], halfWidth: -1, expected: null },
  { name: 'NaN half-width rejects', start: [0, 0], remaining: [[1, 0]], halfWidth: 'nan', expected: null },
  { name: 'infinite half-width rejects', start: [0, 0], remaining: [[1, 0]], halfWidth: 'inf', expected: null },
  { name: 'half-width above bound rejects', start: [0, 0], remaining: [[1, 0]], halfWidth: 1e9 + 1, expected: null },
  { name: 'zero control count rejects', start: [0, 0], remaining: [], halfWidth: 1, count: 0, expected: null },
  { name: 'unsupported four-control count rejects', start: [0, 0], remaining: [[1, 0], [1, 1], [0, 1]], halfWidth: 1, count: 4, expected: null },
  { name: 'null control pointer rejects nonzero count', start: [0, 0], remaining: [[1, 0]], halfWidth: 1, count: 1, nullPointer: true, expected: null },
  { name: 'non-finite start point rejects', start: ['nan', '0'], remaining: [[1, 0]], halfWidth: 1, expected: null },
  { name: 'infinite control point rejects', start: [0, 0], remaining: [['inf', 0]], halfWidth: 1, expected: null },
  { name: 'out-of-bound control rejects', start: [0, 0], remaining: [[1e9 + 1, 0]], halfWidth: 1, expected: null },
  { name: 'nonzero line heading that underflows normalization rejects instead of losing its transverse component', start: [0, 0], remaining: [[1e9, 2e-315]], halfWidth: 1e9, expected: null },
  { name: 'tiny initial curvature cannot hide an unrepresentable final direction', start: [0, 0], remaining: [[1e-300, 0], [1e9, m]], halfWidth: 1e-280, expected: null },
  { name: 'unrepresentable first heading must not borrow a later control chord', start: [0, 0], remaining: [[1e9, 2e-315], [1e9, 1]], halfWidth: 1e9, expected: null },
  { name: 'unrepresentable last heading propagates failure after a valid first heading', start: [0, 0], remaining: [[0, 1], [0, 0], [1e9, 2e-315]], halfWidth: 1e9, expected: null },
]

type Observation = Readonly<{ name: string; shape: null | { drawn: boolean; first: EndpointExpected; last: EndpointExpected } }>
type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>

async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG stroke-endpoint fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG stroke-endpoint fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

function assertClose(actual: unknown, expected: number, label: string): void {
  assert.ok(typeof actual === 'number' && Number.isFinite(actual), `${label} is finite`)
  if (expected === 0) { assert.equal(actual, 0, label); return }
  const tolerance = Math.max(Number.MIN_VALUE * 8, Math.abs(expected) * 1e-12)
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} differs from ${expected} by more than ${tolerance}`)
}

function assertEndpoint(actual: EndpointExpected, expected: EndpointExpected, label: string): void {
  assert.ok(actual && Array.isArray(actual.tangent), `${label} tangent exists`)
  assert.equal(actual.tangent.length, 2)
  assertClose(actual.tangent[0], expected.tangent[0], `${label} tangent x`)
  assertClose(actual.tangent[1], expected.tangent[1], `${label} tangent y`)
  assertClose(actual.bend, expected.bend, `${label} bend`)
}

test('supplied SVG stroke endpoint geometry preserves forward tangents and bounded signed bend', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-stroke-endpoint-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'endpoint.mm'), binary = join(root, 'endpoint')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const input = `${vectors.map(vector => JSON.stringify({ name: vector.name, start: vector.start, remaining: vector.remaining, halfWidth: vector.halfWidth, count: vector.count, nullPointer: vector.nullPointer }, (_key, value: unknown) => typeof value === 'number' && !Number.isFinite(value) ? Number.isNaN(value) ? 'nan' : 'inf' : value)).join('\n')}\n`
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation endpoint reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length)
    const failures: Error[] = []
    vectors.forEach((vector, index) => {
      try {
        const row = actual[index]!, expected = vector.expected
        assert.equal(row.name, vector.name)
        if (expected === null) { assert.equal(row.shape, null); return }
        assert.ok(row.shape, `${vector.name}: endpoint result exists`)
        assert.equal(row.shape.drawn, expected.drawn, `${vector.name}: drawn status`)
        assertEndpoint(row.shape.first, expected.first, `${vector.name}: first`)
        assertEndpoint(row.shape.last, expected.last, `${vector.name}: last`)
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} supplied endpoint vectors failed`)
    t.diagnostic(`${vectors.length} supplied line/quadratic/cubic endpoint vectors; min tokens map explicitly to binary64 denorm_min; no rendering, font, image, or graphics API calls`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
