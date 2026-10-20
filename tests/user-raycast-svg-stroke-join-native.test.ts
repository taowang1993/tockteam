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
#include "user-raycast-menu-svg-stroke-join.h"
#include <iostream>
#include <limits>
#include <string>
using namespace UserRaycastMenuSVGStrokeJoin;
using JoinPoint=UserRaycastMenuSVGStrokeJoin::Point;
double number(id value) {
  if ([value isEqual:@"nan"]) return std::numeric_limits<double>::quiet_NaN();
  if ([value isEqual:@"inf"]) return std::numeric_limits<double>::infinity();
  return [value respondsToSelector:@selector(doubleValue)] ? [value doubleValue] : std::numeric_limits<double>::quiet_NaN();
}
JoinPoint point(NSArray *value) { return {number(value[0]),number(value[1])}; }
NSArray *polygon(const Polygon& value) {
  NSMutableArray *points=[NSMutableArray array];
  for (size_t i=0;i<value.count;++i) [points addObject:@[@(value.points[i][0]),@(value.points[i][1])]];
  return points;
}
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    NSMutableArray *polygons=[NSMutableArray array],*calls=[NSMutableArray array],*observed=[NSMutableArray array];
    id shape=NSNull.null; size_t work=0;
    if ([row[@"kind"] isEqual:@"direct"]) {
      auto result=clipped(point(row[@"at"]),point(row[@"u"]),point(row[@"v"]),number(row[@"width"]),number(row[@"limit"]));
      if (result) { shape=polygon(*result); if (result->count) [polygons addObject:shape]; }
    } else {
      Stream stream(number(row[@"width"]),number(row[@"limit"]));
      size_t budget=row[@"budget"] ? [row[@"budget"] unsignedIntegerValue] : 32768;
      NSInteger denyAt=row[@"denyAt"] ? [row[@"denyAt"] integerValue] : -1;
      NSInteger failAt=row[@"failEmitAt"] ? [row[@"failEmitAt"] integerValue] : -1,attempts=0;
      auto reserve=[&](size_t count) {
        NSInteger index=calls.count; [calls addObject:@(count)];
        if (index==denyAt || work>budget || count>budget-work) return false;
        work+=count; return true;
      };
      auto emit=[&](const Polygon& value) {
        if (attempts++==failAt) return false;
        [polygons addObject:polygon(value)]; return true;
      };
      for (NSArray *command in row[@"commands"]) {
        bool ok=false;
        if (stream.valid && reserve(1)) {
          JoinPoint points[3]{}; size_t count=(command.count-1)/2;
          if (count<=3) {
            for (size_t i=0;i<count;++i) points[i]={number(command[1+i*2]),number(command[2+i*2])};
            ok=stream.accept(static_cast<Command>([command[0] unsignedIntegerValue]),points,count,reserve,emit);
          }
        }
        if (!ok) stream.valid=false;
        [observed addObject:@(ok)];
      }
      if (stream.valid) shape=polygons;
    }
    NSDictionary *output=@{@"shape":shape,@"observed":observed,@"calls":calls,@"work":@(work),@"emitted":@(polygons.count)};
    NSData *bytes=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!bytes) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(bytes.bytes),bytes.length); std::cout << '\n';
  }}
  return 0;
}`

type Point = readonly [number, number]
type Polygon = readonly Point[]
type DirectInput = Readonly<{ kind: 'direct'; at: Point; u: Point; v: Point; width: number; limit: number }>
type StreamInput = Readonly<{ kind: 'stream'; commands: readonly (readonly number[])[]; width: number; limit: number; budget?: number; denyAt?: number; failEmitAt?: number }>
type Vector = Readonly<{
  name: string
  input: DirectInput | StreamInput
  // Direct vectors compare every point. Stream vectors compare either the
  // emitted polygons or the number of joins when their vertex math is not the
  // focus of the case.
  accounting?: { observed: boolean[]; calls: number[]; work: number; emitted: number }
  expected: Polygon | null | readonly Polygon[] | Readonly<{ polygonCount: number }> | Readonly<{ pointCount: number; finite: boolean }>
}>

const p = (x: number, y: number): Point => [x, y]
const direct = (name: string, at: Point, u: Point, v: Point, width = 2, limit = 4, expected: Polygon | null | Readonly<{ pointCount: number; finite: boolean }> = []): Vector => ({ name, input: { kind: 'direct', at, u, v, width, limit }, expected })
const stream = (name: string, commands: readonly (readonly number[])[], expected: Polygon | readonly Polygon[] | Readonly<{ polygonCount: number }>, width = 2, limit = 4): Vector => ({ name, input: { kind: 'stream', commands, width, limit }, expected })
const squareCorners = [
  [p(3,0),p(3,-1),p(2,-1)], [p(2,3),p(3,3),p(3,2)],
  [p(-1,2),p(-1,3),p(0,3)], [p(0,-1),p(-1,-1),p(-1,0)],
] as const

const vectors: readonly Vector[] = [
  direct('left quarter turn produces a clockwise miter supplement', p(10, 0), p(1, 0), p(0, 1), 2, 4, [p(11, 0), p(11, -1), p(10, -1)]),
  direct('limit one clips a quarter turn at the bisector plane', p(10, 0), p(1, 0), p(0, 1), 2, 1, [p(11, 0), p(11, 1 - Math.SQRT2), p(9 + Math.SQRT2, -1), p(10, -1)]),
  direct('right quarter turn mirrors the exterior side', p(10, 0), p(1, 0), p(0, -1), 2, 4, [p(10, 1), p(11, 1), p(11, 0)]),
  direct('exact reversal returns a clipped forward rectangle', p(10, 0), p(1, 0), p(-1, 0), 2, 4, [p(10, 1), p(14, 1), p(14, -1), p(10, -1)]),
  direct('same tangent returns no join geometry', p(5, 8), p(3, 4), p(6, 8), 2, 4, []),
  direct('same tangent at a negative scale also returns no geometry', p(-5, 8), p(-3, -4), p(-6, -8), 7, 1, []),
  direct('direction magnitudes do not change the normalized quarter-turn polygon', p(10, 0), p(25, 0), p(0, 0.125), 2, 4, [p(11, 0), p(11, -1), p(10, -1)]),
  direct('translation moves every clipped vertex by the same offset', p(-4, 7), p(1, 0), p(0, 1), 2, 4, [p(-3, 7), p(-3, 6), p(-4, 6)]),
  direct('doubling width doubles every offset from the join', p(10, 0), p(1, 0), p(0, 1), 4, 4, [p(12, 0), p(12, -2), p(10, -2)]),
  direct('limit at the quarter-turn miter ratio keeps the full miter supplement', p(10, 0), p(1, 0), p(0, 1), 2, Math.SQRT2, [p(11, 0), p(11, -1), p(10, -1)]),
  direct('limit above the quarter-turn miter ratio also keeps the full miter supplement', p(10, 0), p(1, 0), p(0, 1), 2, 1.5, [p(11, 0), p(11, -1), p(10, -1)]),
  direct('very small positive width remains finite', p(0, 0), p(1, 0), p(0, 1), 1e-8, 4, [p(5e-9, 0), p(5e-9, -5e-9), p(0, -5e-9)]),
  direct('large direction components are normalized before join math', p(0, 0), p(1e9, 0), p(0, 1e9), 2, 4, [p(1, 0), p(1, -1), p(0, -1)]),
  direct('near reversal clips to a finite quadrilateral instead of an unbounded miter', p(0, 0), p(1, 0), p(-1, 1e-6), 2, 4, { pointCount: 4, finite: true }),
  direct('limit below one is invalid', p(0, 0), p(1, 0), p(0, 1), 2, 0.999, null),
  direct('zero width is invalid', p(0, 0), p(1, 0), p(0, 1), 0, 4, null),
  direct('negative width is invalid', p(0, 0), p(1, 0), p(0, 1), -2, 4, null),
  direct('width above its bound is invalid', p(0, 0), p(1, 0), p(0, 1), 1e9 + 1, 4, null),
  direct('miter limit above its bound is invalid', p(0, 0), p(1, 0), p(0, 1), 2, 1e9 + 1, null),
  direct('zero incoming direction is invalid', p(0, 0), p(0, 0), p(0, 1), 2, 4, null),
  direct('zero outgoing direction is invalid', p(0, 0), p(1, 0), p(0, 0), 2, 4, null),
  direct('non-finite incoming direction is invalid', p(0, 0), p(Number.NaN, 0), p(0, 1), 2, 4, null),
  direct('non-finite join coordinate is invalid', p(Number.POSITIVE_INFINITY, 0), p(1, 0), p(0, 1), 2, 4, null),
  direct('coordinate outside the accepted bound is invalid', p(1e9 + 1, 0), p(1, 0), p(0, 1), 2, 4, null),
  direct('finite input whose mapped corner overflows the bound is invalid', p(999_999_999.5, 0), p(1, 0), p(0, 1), 2, 4, null),
  stream('two lines emit one join and no cap geometry', [[0, 0, 0], [1, 1, 0], [1, 1, 1]], [[p(2, 0), p(2, -1), p(1, -1)]]),
  stream('a straight line sequence emits no joins', [[0, 0, 0], [1, 1, 0], [1, 2, 0], [1, 3, 0]], []),
  stream('move ends the prior subpath without joining across it', [[0, 0, 0], [1, 1, 0], [0, 1, 0], [1, 1, 1]], []),
  stream('quadratic with zero start derivative uses its first noncoincident control', [[0, 0, 0], [1, 1, 0], [2, 1, 0, 1, 1]], [[p(2, 0), p(2, -1), p(1, -1)]]),
  stream('cubic with zero endpoint derivative uses the nearest noncoincident reverse control', [[0, 0, 0], [1, 1, 0], [3, 1, 0, 1, 1, 1, 1], [1, 0, 1]], [[p(2,0),p(2,-1),p(1,-1)],[p(1,2),p(2,2),p(2,1)]]),
  stream('close contributes the closing edge and all four square corners', [[0, 0, 0], [1, 2, 0], [1, 2, 2], [1, 0, 2], [4]], squareCorners),
  stream('repeated close does not add another join', [[0, 0, 0], [1, 2, 0], [1, 2, 2], [1, 0, 2], [4], [4]], squareCorners),
  stream('post-close line starts a new subpath', [[0, 0, 0], [1, 2, 0], [1, 2, 2], [1, 0, 2], [4], [1, 4, 0]], squareCorners),
  stream('open endpoint has no synthetic cap polygon', [[0, 0, 0], [1, 2, 0], [1, 2, 2]], { polygonCount: 1 }),
  stream('coincident line segment is skipped when finding the next tangent', [[0, 0, 0], [1, 1, 0], [1, 1, 0], [1, 1, 1]], [[p(2, 0), p(2, -1), p(1, -1)]]),
  stream('close without drawable edges adds no corner join', [[0, 0, 0], [4]], []),
  direct('clipped right turn reflects the plane intersections',p(10,0),p(1,0),p(0,-1),2,1,[p(10,1),p(9+Math.SQRT2,1),p(11,Math.SQRT2-1),p(11,0)]),
  direct('rotated reversal keeps the same deliberate limiting policy',p(3,4),p(0,1),p(0,-1),2,2,[p(2,4),p(2,6),p(4,6),p(4,4)]),
  direct('oblique unit tangents rotate the miter supplement',p(0,0),p(3,4),p(-4,3),2,4,[p(.6,.8),p(1.4,.2),p(.8,-.6)]),
]


const corner = [[0,0,0],[1,1,0],[1,1,1]] as const
const faults: readonly Vector[] = [
  {name:'exact shared work admits the stored triangle',input:{kind:'stream',commands:corner,width:2,limit:4,budget:7},expected:[[p(2,0),p(2,-1),p(1,-1)]],accounting:{observed:[true,true,true],calls:[1,1,1,4],work:7,emitted:1}},
  {name:'one-less budget refuses before polygon storage and latches',input:{kind:'stream',commands:[...corner,[1,0,1]],width:2,limit:4,budget:6},expected:null,accounting:{observed:[true,true,false,false],calls:[1,1,1,4],work:3,emitted:0}},
  {name:'input exhaustion stops before later stream payload work',input:{kind:'stream',commands:corner,width:2,limit:4,budget:1},expected:null,accounting:{observed:[true,false,false],calls:[1,1],work:1,emitted:0}},
  {name:'explicit supplement reservation denial prevents storage',input:{kind:'stream',commands:corner,width:2,limit:4,denyAt:3},expected:null,accounting:{observed:[true,true,false],calls:[1,1,1,4],work:3,emitted:0}},
  {name:'failed emitter retains spent work and latches',input:{kind:'stream',commands:[...corner,[1,0,1]],width:2,limit:4,failEmitAt:0},expected:null,accounting:{observed:[true,true,false,false],calls:[1,1,1,4],work:7,emitted:0}},
  {name:'drawing without a move fails closed',input:{kind:'stream',commands:[[1,1,0],[1,1,1]],width:2,limit:4},expected:null,accounting:{observed:[false,false],calls:[1],work:1,emitted:0}},
  {name:'wrong command arity latches before reading absent points',input:{kind:'stream',commands:[[0,0,0],[2,1,1],[1,1,1]],width:2,limit:4},expected:null,accounting:{observed:[true,false,false],calls:[1,1],work:2,emitted:0}},
  {name:'unknown command latches without a later recovery',input:{kind:'stream',commands:[[0,0,0],[99],[1,1,1]],width:2,limit:4},expected:null,accounting:{observed:[true,false,false],calls:[1,1],work:2,emitted:0}},
  {name:'out-of-bound input point stops the stream',input:{kind:'stream',commands:[[0,0,0],[1,1000000001,0],[1,1,1]],width:2,limit:4},expected:null,accounting:{observed:[true,false,false],calls:[1,1],work:2,emitted:0}},
  {name:'bounded input whose corner escapes the limit rejects before storage',input:{kind:'stream',commands:[[0,999999998,0],[1,999999999.5,0],[1,999999999.5,1]],width:2,limit:4},expected:null,accounting:{observed:[true,true,false],calls:[1,1,1],work:3,emitted:0}},
  {name:'failure after an earlier stored polygon still latches without recovery',input:{kind:'stream',commands:[...corner,[1,0,1],[1,0,0]],width:2,limit:4,failEmitAt:1},expected:null,accounting:{observed:[true,true,true,false,false],calls:[1,1,1,4,1,4],work:12,emitted:1}},
]
const corpus: readonly Vector[] = [...vectors,...faults]
type Observation = {shape: unknown;observed:boolean[];calls:number[];work:number;emitted:number}
function dataClose(actual: unknown, expected: unknown): void {
  if (typeof expected==='number') { assert.ok(typeof actual==='number' && Number.isFinite(actual) && Math.abs(actual-expected)<1e-10, String(actual)+' != '+expected); return }
  if (Array.isArray(expected)) { assert.ok(Array.isArray(actual)); assert.equal(actual.length,expected.length); expected.forEach((v,i)=>dataClose(actual[i],v)); return }
  assert.deepEqual(actual,expected)
}
function clockwise(value: unknown): void {
  assert.ok(Array.isArray(value)); if (!value.length) return
  assert.ok(value.length===3 || value.length===4)
  const points=value as number[][]
  for (const point of points) { assert.equal(point.length,2); for (const v of point) assert.ok(Number.isFinite(v) && Math.abs(v)<=1e9) }
  let area=0
  for (let i=1;i+1<points.length;i++) area+=(points[i]![0]!-points[0]![0]!)*(points[i+1]![1]!-points[0]![1]!)-(points[i]![1]!-points[0]![1]!)*(points[i+1]![0]!-points[0]![0]!)
  assert.ok(area<0,'every nonempty stored supplement is clockwise')
}
type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG stroke-join fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG stroke-join fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}


test('clipped SVG corners retain their geometry and bounded stream ownership', {skip:process.platform!=='darwin',timeout:120_000}, async t=>{
  const temporary=mkdtempSync(join(tmpdir(),'tockteam-raycast-svg-stroke-join-'))
  const root=temporary+'.noindex';renameSync(temporary,root);chmodSync(root,0o700)
  const identity=lstatSync(root),compilerPids:number[]=[],readerPids:number[]=[]
  try {
    const [clang,sdk]=userRaycastMacToolchain(),modules=join(root,'modules'),source=join(root,'join.mm'),binary=join(root,'join')
    mkdirSync(modules);writeFileSync(source,nativeSource)
    const compiler=spawn(join(dirname(clang),'clang++'),['-arch','arm64','-arch','x86_64','-std=c++17','-mmacosx-version-min=12.0','-fobjc-arc','-Wall','-Wextra','-Werror','-isysroot',sdk,'-I'+fileURLToPath(new URL('../src/',import.meta.url)),'-framework','Foundation',source,'-o',binary],{shell:false,detached:true,stdio:['ignore','pipe','pipe'],env:{...process.env,TMPDIR:root,CLANG_MODULE_CACHE_PATH:modules}})
    const built=await runOwned(compiler,'',60_000,1024*1024,pid=>compilerPids.push(pid))
    assert.equal(built.code,0,built.stdout+built.stderr);assert.equal(built.stderr,'')
    const input=corpus.map(v=>JSON.stringify(v.input,(_key,value:unknown)=>typeof value==='number'&&!Number.isFinite(value) ? Number.isNaN(value)?'nan':'inf' : value)).join('\n')+'\n'
    const reader=spawn(binary,[],{shell:false,detached:true,stdio:['pipe','pipe','pipe']})
    const result=await runOwned(reader,input,15_000,2*1024*1024,pid=>readerPids.push(pid))
    assert.equal(result.code,0,result.stderr);assert.equal(result.stderr,'')
    const actual=result.stdout.trimEnd().split('\n').map(line=>JSON.parse(line)) as Observation[]
    assert.equal(actual.length,corpus.length)
    const failures:Error[]=[]
    corpus.forEach((v,i)=>{try {
      const row=actual[i]!,expected=v.expected
      if (expected && !Array.isArray(expected) && 'polygonCount' in expected) { assert.ok(Array.isArray(row.shape));assert.equal(row.shape.length,expected.polygonCount) }
      else if (expected && !Array.isArray(expected) && 'pointCount' in expected) { assert.ok(Array.isArray(row.shape));assert.equal(row.shape.length,expected.pointCount) }
      else dataClose(row.shape,expected)
      if (row.shape!==null) {
        assert.ok(Array.isArray(row.shape))
        if (v.input.kind==='direct') clockwise(row.shape)
        else row.shape.forEach(clockwise)
      }
      if (v.accounting) { const {shape:_shape,...accounting}=row;assert.deepEqual(accounting,v.accounting) }
    } catch(cause) {failures.push(Error(v.name,{cause}))}})
    if(failures.length)throw new AggregateError(failures,failures.length+' SVG clipped-join vector failures')
    t.diagnostic(corpus.length+' supplied geometry/stream vectors through the production helper and Foundation JSON; no CoreGraphics, native paths, font/image queries, drawing or pixels')
  } finally {
    const after=lstatSync(root);assert.equal(after.dev,identity.dev);assert.equal(after.ino,identity.ino);assert.ok(after.isDirectory()&&!after.isSymbolicLink())
    rmSync(root,{recursive:true});assert.equal(existsSync(root),false)
    t.diagnostic('private .noindex root '+root+' (dev='+identity.dev+', ino='+identity.ino+') identity-checked then removed; compiler groups ['+compilerPids.join(', ')+'] and reader groups ['+readerPids.join(', ')+'] retired by runOwned')
  }
})
