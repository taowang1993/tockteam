// Foundation-only supplied-record fixture candidate for the pure SVG outline counter.
// CGPathElement values below are local synthetic structs; no CGPath APIs are called.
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
#include "user-raycast-menu-svg-draw.h"
#include <algorithm>
#include <cstdint>
#include <iostream>
#include <limits>
#include <string>
using Matrix = UserRaycastMenuSVGGeometry::Matrix;
using Budget = UserRaycastMenuSVGWalk::Budget;
using Counter = UserRaycastMenuSVGDraw::OutlineCounter;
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
static bool elementType(NSString *name, CGPathElementType *out) {
  if ([name isEqual:@"Move"]) *out=kCGPathElementMoveToPoint;
  else if ([name isEqual:@"Line"]) *out=kCGPathElementAddLineToPoint;
  else if ([name isEqual:@"Quadratic"]) *out=kCGPathElementAddQuadCurveToPoint;
  else if ([name isEqual:@"Cubic"]) *out=kCGPathElementAddCurveToPoint;
  else if ([name isEqual:@"Close"]) *out=kCGPathElementCloseSubpath;
  else if ([name isEqual:@"Unknown"]) *out=static_cast<CGPathElementType>(99);
  else return false;
  return true;
}
static NSDictionary *stateObject(const Counter& counter) {
  return @{@"valid":@(counter.outline.valid),@"elements":@(counter.outline.elements),@"winding":@(counter.outline.winding),@"commands":@(counter.budget.commands)};
}
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    Budget budget;
    budget.commands=[row[@"initialBudget"] unsignedIntegerValue];
    Matrix transform=matrix(row[@"matrix"]);
    Counter counter{budget,transform};
    NSDictionary *initial=stateObject(counter);
    NSMutableArray *observations=[NSMutableArray array];
    NSArray *records=[row[@"records"] isKindOfClass:NSArray.class] ? row[@"records"] : @[];
    for (NSDictionary *record in records) {
      CGPathElement element{};
      CGPathElementType type{};
      NSString *name=[record[@"kind"] isKindOfClass:NSString.class] ? record[@"kind"] : @"";
      bool known=elementType(name,&type);
      element.type=known ? type : static_cast<CGPathElementType>(99);
      NSArray *rawPoints=[record[@"points"] isKindOfClass:NSArray.class] ? record[@"points"] : @[];
      CGPoint points[3]{};
      for (size_t i=0;i<std::min((size_t)rawPoints.count,size_t(3));i++) points[i]=point(rawPoints[i]);
      element.points=([record[@"nullPoints"] boolValue] || !rawPoints.count) ? nullptr : points;
      // These sentinels must never be inspected: only exhausted or already
      // invalid counters receive them. No mapping or native memory API runs.
      if ([record[@"unreadablePoints"] boolValue]) element.points=reinterpret_cast<CGPoint *>(uintptr_t{1});
      const CGPathElement *input=[record[@"nullElement"] boolValue] ? nullptr
        : [record[@"unreadableElement"] boolValue] ? reinterpret_cast<const CGPathElement *>(uintptr_t{1}) : &element;
      UserRaycastMenuSVGDraw::countOutline(&counter,input);
      NSDictionary *state=stateObject(counter);
      [observations addObject:@{@"kind":known ? elementName(element.type) : @"Unknown",@"nullElement":@([record[@"nullElement"] boolValue]),@"state":state}];
    }
    NSDictionary *output=@{@"name":row[@"name"] ?: NSNull.null,@"valid":@(counter.outline.valid),@"elements":@(counter.outline.elements),@"winding":@(counter.outline.winding),@"commands":@(counter.budget.commands),@"observations":observations,@"initial":initial};
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type InputPoint = readonly [number | string, number | string]
type RecordInput = Readonly<{ kind: 'Move' | 'Line' | 'Quadratic' | 'Cubic' | 'Close' | 'Unknown'; points?: readonly InputPoint[]; nullElement?: boolean; nullPoints?: boolean; unreadableElement?: boolean; unreadablePoints?: boolean }>
type State = Readonly<{ valid: boolean; elements: number; winding: number; commands: number }>
type Vector = Readonly<{ name: string; matrix: readonly (number | string)[]; initialBudget: number; records: readonly RecordInput[]; expected: readonly State[]; expectedInitial?: State }>
type Observation = Readonly<{ kind: string; nullElement: boolean; state: State }>
type Result = Readonly<{ name: string; valid: boolean; elements: number; winding: number; commands: number; observations: readonly Observation[]; initial: State }>
type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
const identity = [1, 0, 0, 1, 0, 0] as const
const state = (valid: boolean, elements: number, winding: number, commands: number): State => ({ valid, elements, winding, commands })
const allOutlineBoundsVectors: readonly Vector[] = [
  { name: 'raw overbound move pays one input unit without counting', matrix: identity, initialBudget: 0, records: [{ kind: 'Move', points: [[1_000_000_001, 0]] }], expected: [state(false, 0, 0, 1)] },
  { name: 'identity matrix accepts both coordinate boundaries', matrix: identity, initialBudget: 0, records: [{ kind: 'Move', points: [[1_000_000_000, -1_000_000_000]] }, { kind: 'Line', points: [[0, 0]] }], expected: [state(true, 1, 1, 1), state(true, 2, 2, 2)] },
  { name: 'translated matrix maps a move and line', matrix: [1, 0, 0, 1, 10, 20], initialBudget: 0, records: [{ kind: 'Move', points: [[1, 2]] }, { kind: 'Line', points: [[3, 4]] }], expected: [state(true, 1, 1, 1), state(true, 2, 2, 2)] },
  { name: 'rotated scaled matrix accepts finite mapped points', matrix: [0, 2, -2, 0, 10, 20], initialBudget: 0, records: [{ kind: 'Move', points: [[3, 4]] }, { kind: 'Line', points: [[4, 3]] }], expected: [state(true, 1, 1, 1), state(true, 2, 2, 2)] },
  { name: 'bounded raw move rejected when mapped outside artwork bounds', matrix: [2, 0, 0, 1, 0, 0], initialBudget: 0, records: [{ kind: 'Move', points: [[600_000_000, 0]] }], expected: [state(false, 0, 0, 1)] },
  { name: 'quadratic raw control is validated before counting', matrix: identity, initialBudget: 0, records: [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Quadratic', points: [[1_000_000_001, 0], [2, 2]] }], expected: [state(true, 1, 1, 1), state(false, 1, 1, 2)] },
  { name: 'cubic mapped middle control is validated before counting', matrix: [2, 0, 0, 1, 0, 0], initialBudget: 0, records: [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Cubic', points: [[1, 0], [600_000_000, 1], [2, 2]] }], expected: [state(true, 1, 1, 1), state(false, 1, 1, 2)] },
  { name: 'non-finite raw coordinate fails after its input charge', matrix: identity, initialBudget: 0, records: [{ kind: 'Move', points: [['nan', 0]] }], expected: [state(false, 0, 0, 1)] },
  { name: 'non-finite transform is rejected before any record charge', matrix: ['nan', 0, 0, 1, 0, 0], initialBudget: 0, expectedInitial: state(false, 0, 0, 0), records: [{ kind: 'Move', points: [[0, 0]] }], expected: [state(false, 0, 0, 0)] },
  { name: 'unknown element pays one charge then latches invalid', matrix: identity, initialBudget: 0, records: [{ kind: 'Unknown', points: [[0, 0]] }, { kind: 'Move', points: [[0, 0]] }], expected: [state(false, 0, 0, 1), state(false, 0, 0, 1)] },
  { name: 'null element pays one charge then latches invalid', matrix: identity, initialBudget: 0, records: [{ kind: 'Move', points: [[0, 0]], nullElement: true }, { kind: 'Move', points: [[0, 0]] }], expected: [state(false, 0, 0, 1), state(false, 0, 0, 1)] },
  { name: 'null point storage pays one charge then latches invalid', matrix: identity, initialBudget: 0, records: [{ kind: 'Move', points: [[0, 0]], nullPoints: true }], expected: [state(false, 0, 0, 1)] },
  { name: 'line before move latches invalid without winding', matrix: identity, initialBudget: 0, records: [{ kind: 'Line', points: [[1, 0]] }], expected: [state(false, 0, 0, 1)] },
  { name: 'repeated close after move is counted', matrix: identity, initialBudget: 0, records: [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Close' }, { kind: 'Close' }], expected: [state(true, 1, 1, 1), state(true, 2, 2, 2), state(true, 3, 3, 3)] },
  { name: 'one remaining budget unit accepts one record then latches', matrix: identity, initialBudget: 32767, records: [{ kind: 'Move', points: [[0, 0]] }, { kind: 'Line', points: [[1, 0]] }], expected: [state(true, 1, 1, 32768), state(false, 1, 1, 32768)] },
  { name: 'exhausted command budget rejects without charge', matrix: identity, initialBudget: 32768, records: [{ kind: 'Move', points: [[0, 0]] }], expected: [state(false, 0, 0, 32768)] },
]
const outlineMove: RecordInput = { kind: 'Move', points: [[0, 0]] }
const outlineBadControls: readonly Vector[] = (['Quadratic', 'Cubic'] as const).flatMap(kind => {
  const count = kind === 'Quadratic' ? 2 : 3
  return Array.from({ length: count }, (_, index) => ([0, 1] as const).flatMap(axis => [false, true].map((mapped): Vector => {
    const points: [number, number][] = Array.from({ length: count }, (_, i) => [i + 1, i + 1])
    points[index]![axis] = mapped ? 600_000_000 : 1_000_000_001
    return { name: kind + ' ' + (mapped ? 'mapped' : 'raw') + ' control ' + index + ' axis ' + axis + ' rejects and latches',
      matrix: mapped ? [2, 0, 0, 2, 0, 0] : identity, initialBudget: 0,
      records: [outlineMove, { kind, points }, { kind: 'Unknown', unreadableElement: true }],
      expected: [state(true, 1, 1, 1), state(false, 1, 1, 2), state(false, 1, 1, 2)] }
  }))).flat()
})
const outlineBadMatrices: readonly Vector[] = ['nan', 'inf', '-inf', 1_000_000_001, -1_000_000_001, 'nan'].map((value, i): Vector => {
  const matrix: (number | string)[] = [...identity]; matrix[i] = value
  return { name: 'invalid matrix coefficient ' + i + ' rejects before input inspection', matrix, initialBudget: 0,
    records: [{ kind: 'Unknown', unreadableElement: true }], expectedInitial: state(false, 0, 0, 0), expected: [state(false, 0, 0, 0)] }
})
const outlineExtraVectors: readonly Vector[] = [
  ...outlineBadControls, ...outlineBadMatrices,
  ...(['Quadratic', 'Cubic', 'Close'] as const).map((kind): Vector => ({ name: kind + ' before Move rejects', matrix: identity, initialBudget: 0,
    records: [{ kind, points: [[1, 1], [2, 2], [3, 3]] }], expected: [state(false, 0, 0, 1)] })),
  ...(['Line', 'Quadratic', 'Cubic'] as const).map((kind): Vector => ({ name: kind + ' rejects null point storage after a valid Move', matrix: identity, initialBudget: 0,
    records: [outlineMove, { kind, nullPoints: true }], expected: [state(true, 1, 1, 1), state(false, 1, 1, 2)] })),
  { name: 'exhaustion rejects before reading even the element type', matrix: identity, initialBudget: 32768,
    records: [{ kind: 'Unknown', unreadableElement: true }], expected: [state(false, 0, 0, 32768)] },
  { name: 'exhaustion rejects before reading curve point storage', matrix: identity, initialBudget: 32767,
    records: [outlineMove, { kind: 'Cubic', unreadablePoints: true }], expected: [state(true, 1, 1, 32768), state(false, 1, 1, 32768)] },
  { name: 'translated positive boundary accepts exactly then rejects one unit more', matrix: [1, 0, 0, 1, 10, 0], initialBudget: 0,
    records: [{ kind: 'Move', points: [[999_999_990, 0]] }, { kind: 'Line', points: [[999_999_991, 0]] }],
    expected: [state(true, 1, 1, 1), state(false, 1, 1, 2)] },
  { name: 'translated negative boundary accepts exactly then rejects one unit less', matrix: [1, 0, 0, 1, -10, 0], initialBudget: 0,
    records: [{ kind: 'Move', points: [[-999_999_990, 0]] }, { kind: 'Line', points: [[-999_999_991, 0]] }],
    expected: [state(true, 1, 1, 1), state(false, 1, 1, 2)] },
  { name: 'zero mapping preserves admission of bounded raw controls', matrix: [0, 0, 0, 0, 0, 0], initialBudget: 0,
    records: [outlineMove, { kind: 'Cubic', points: [[-1e9, 1e9], [1e9, -1e9], [0, 0]] }],
    expected: [state(true, 1, 1, 1), state(true, 2, 4, 2)] },
  { name: 'zero mapping cannot hide an overbound raw coordinate', matrix: [0, 0, 0, 0, 0, 0], initialBudget: 0,
    records: [{ kind: 'Move', points: [[1_000_000_001, 0]] }], expected: [state(false, 0, 0, 1)] },
  { name: 'mixed degrees preserve winding through Close and later drawing', matrix: identity, initialBudget: 0,
    records: [outlineMove, { kind: 'Line', points: [[1, 0]] }, { kind: 'Quadratic', points: [[1, 1], [0, 1]] },
      { kind: 'Cubic', points: [[-1, 1], [-1, 0], [0, 0]] }, { kind: 'Close' },
      { kind: 'Quadratic', points: [[1, 2], [2, 3]] }, { kind: 'Close' }],
    expected: [state(true, 1, 1, 1), state(true, 2, 2, 2), state(true, 3, 4, 3), state(true, 4, 7, 4),
      state(true, 5, 8, 5), state(true, 6, 10, 6), state(true, 7, 11, 7)] },
  ...(['inf', '-inf'] as const).flatMap(value => ([0, 1] as const).map((axis): Vector => {
    const p: [number | string, number | string] = [1, 1]; p[axis] = value
    return { name: value + ' coordinate axis ' + axis + ' rejects after Move', matrix: identity, initialBudget: 0,
      records: [outlineMove, { kind: 'Line', points: [p] }], expected: [state(true, 1, 1, 1), state(false, 1, 1, 2)] }
  })),
  { name: 'maximum bounded scale checks its exact mapped edge', matrix: [1e9, 0, 0, 1, 0, 0], initialBudget: 0,
    records: [{ kind: 'Move', points: [[1, 0]] }, { kind: 'Line', points: [[1 + Number.EPSILON, 0]] }],
    expected: [state(true, 1, 1, 1), state(false, 1, 1, 2)] },
  { name: 'empty valid counter consumes no work', matrix: identity, initialBudget: 0, records: [], expected: [] },
  { name: 'empty counter still rejects an invalid mapping', matrix: [1, 0, 0, 1, 'inf', 0], initialBudget: 0,
    records: [], expectedInitial: state(false, 0, 0, 0), expected: [] },
]
const vectors: readonly Vector[] = [...allOutlineBoundsVectors, ...outlineExtraVectors]

async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => { bytes += value.length; if (bytes > outputLimit) { reject(Error('Native SVG outline-bounds fixture output limit exceeded')); return } parts.push(value) }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG outline-bounds fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}
test('synthetic outline elements are counted through the bounded callback', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-outline-bounds-')), root = temporary + '.noindex'
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identityStat = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'outline.mm'), binary = join(root, 'outline')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, '-I' + fileURLToPath(new URL('../src/', import.meta.url)), '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const compiled = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(compiled.code, 0, 'Foundation-only compiler failed: ' + compiled.stdout + compiled.stderr); assert.equal(compiled.stderr, '')
    const input = vectors.map(vector => JSON.stringify(vector)).join('\n') + '\n'
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, 'Foundation-only reader failed: ' + result.stderr); assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Result)
    assert.equal(actual.length, vectors.length)
    const failures: Error[] = []
    vectors.forEach((vector, index) => {
      try {
        const row = actual[index]!
        assert.equal(row.name, vector.name)
        assert.deepEqual(row.initial, vector.expectedInitial ?? state(true, 0, 0, vector.initialBudget))
        assert.deepEqual(row.observations.map(item => item.state), vector.expected)
        const final = vector.expected[vector.expected.length - 1] ?? vector.expectedInitial ?? state(true, 0, 0, vector.initialBudget)
        assert.equal(row.valid, final.valid); assert.equal(row.elements, final.elements); assert.equal(row.winding, final.winding); assert.equal(row.commands, final.commands)
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, failures.length + ' supplied outline-bounds vectors failed')
    t.diagnostic(vectors.length + ' synthetic path-element cases; no CoreGraphics path or drawing calls')
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identityStat.dev, 'private root device identity unchanged'); assert.equal(after.ino, identityStat.ino, 'private root inode identity unchanged')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic('private .noindex root identity-checked and removed; compiler [' + compilerPids.join(',') + '] and reader [' + readerPids.join(',') + '] retired by runOwned')
  }
})

