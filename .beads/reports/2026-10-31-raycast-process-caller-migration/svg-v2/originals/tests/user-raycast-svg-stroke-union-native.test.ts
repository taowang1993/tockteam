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
#include "user-raycast-menu-svg-stroke-union.h"
#include <iostream>
#include <limits>
#include <string>
using namespace UserRaycastMenuSVGStrokeUnion;
static NSString *sizeString(size_t value) {
  const std::string text=std::to_string(value);
  return [NSString stringWithUTF8String:text.c_str()];
}
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    Outline outline;
    if ([row[@"initialValid"] respondsToSelector:@selector(boolValue)] && ![row[@"initialValid"] boolValue]) outline.valid=false;
    NSMutableArray *calls=[NSMutableArray array], *observed=[NSMutableArray array];
    size_t work=[row[@"initialWork"] unsignedIntegerValue];
    const size_t budget=[row[@"budget"] unsignedIntegerValue];
    const NSInteger denyAt=[row[@"denyAt"] respondsToSelector:@selector(integerValue)] ? [row[@"denyAt"] integerValue] : -1;
    bool failed=false;
    auto reserve=[&](size_t amount) {
      if (failed || calls.count>=128) { failed=true; return false; }
      const NSInteger index=(NSInteger)calls.count;
      [calls addObject:sizeString(amount)];
      if (index==denyAt || work>budget || amount>budget-work) { failed=true; return false; }
      work+=amount; return true;
    };
    if ([row[@"beforeElementsMax"] boolValue]) outline.elements=std::numeric_limits<size_t>::max();
    if ([row[@"beforeWindingNearMax"] boolValue]) outline.winding=std::numeric_limits<size_t>::max()-1;
    for (NSNumber *entry in row[@"degrees"]) {
      const bool accepted=outline.observe([entry unsignedIntValue],reserve);
      [observed addObject:@(accepted)];
    }
    if ([row[@"seedElementsMax"] boolValue]) outline.elements=std::numeric_limits<size_t>::max();
    if ([row[@"seedElementsLimit"] boolValue]) outline.elements=32768;
    if ([row[@"seedWindingMax"] boolValue]) outline.winding=std::numeric_limits<size_t>::max();
    if ([row[@"seedWindingNearMax"] boolValue]) outline.winding=std::numeric_limits<size_t>::max()-1;
    const size_t capCount=[row[@"capCountMax"] boolValue] ? std::numeric_limits<size_t>::max() : [row[@"capCount"] unsignedIntegerValue];
    const unsigned cap=[row[@"cap"] unsignedIntValue];
    auto plan=row[@"supplementCommands"] ? prepareCommands(outline,[row[@"supplementCommands"] unsignedIntegerValue],reserve) : prepare(outline,capCount,cap,reserve);
    id planValue=plan ? (id)@[sizeString(plan->copies),sizeString(plan->commands)] : (id)NSNull.null;
    NSDictionary *output=@{@"observed":observed,@"valid":@(outline.valid),
      @"elements":sizeString(outline.elements),@"winding":sizeString(outline.winding),
      @"plan":planValue,@"work":sizeString(work),@"calls":calls};
    NSData *bytes=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!bytes) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(bytes.bytes),bytes.length); std::cout << '\n';
  }}
  return 0;
}`

type Expected = Readonly<{
  observed: boolean[]; valid: boolean; elements: string; winding: string
  plan: string[] | null; work: string; calls: string[]
}>
type Vector = Readonly<{
  name: string; degrees?: number[]; capCount: number; cap: number; budget?: number
  initialWork?: number; denyAt?: number; initialValid?: boolean
  beforeElementsMax?: boolean; beforeWindingNearMax?: boolean
  seedElementsMax?: boolean; seedElementsLimit?: boolean
  seedWindingMax?: boolean; seedWindingNearMax?: boolean; capCountMax?: boolean
  supplementCommands?: number
  expected: Expected
}>
type Observation = Expected
const vectors: readonly Vector[] = [
  {
    name: 'round cap and triangle commands share one exact union plan',
    degrees: [1,3], capCount: 0, cap: 0, supplementCommands: 10, budget: 54,
    expected: {observed:[true,true],valid:true,elements:'2',winding:'4',plan:['5','52'],work:'54',calls:['1','1','52']},
  },
  {
    name: 'mixed supplement plan refuses one less remaining unit',
    degrees: [1,3], capCount: 0, cap: 0, supplementCommands: 10, budget: 53,
    expected: {observed:[true,true],valid:true,elements:'2',winding:'4',plan:null,work:'2',calls:['1','1','52']},
  },
  {
    name: 'zero supplement commands bypass an invalid unused outline',
    capCount: 0, cap: 99, supplementCommands: 0, initialValid: false, budget: 0,
    expected: {observed:[],valid:false,elements:'0',winding:'0',plan:['0','0'],work:'0',calls:[]},
  },
  {
    name: 'empty base admits exactly the supplement ceiling',
    capCount: 0, cap: 0, supplementCommands: 32768, budget: 32768,
    expected: {observed:[],valid:true,elements:'0',winding:'0',plan:['1','32768'],work:'32768',calls:['32768']},
  },
  {
    name: 'supplement commands above the ceiling reject before multiplication',
    capCount: 0, cap: 0, supplementCommands: 32769, budget: 100000,
    expected: {observed:[],valid:true,elements:'0',winding:'0',plan:null,work:'0',calls:[]},
  },
  {
    name: 'Move Line Close Quadratic and Cubic charge one item with degree winding',
    degrees: [1,1,1,2,3], capCount: 0, cap: 1, budget: 5,
    expected: { observed: [true,true,true,true,true], valid: true, elements: '5', winding: '8', plan: ['0','0'], work: '5', calls: ['1','1','1','1','1'] },
  },
  {
    name: 'round contour copy uses winding plus one and charges exact command work',
    degrees: [1,3], capCount: 2, cap: 1, budget: 66,
    expected: { observed: [true,true], valid: true, elements: '2', winding: '4', plan: ['5','62'], work: '64', calls: ['1','1','62'] },
  },
  {
    name: 'square contours cost ten units each across all copies',
    degrees: [1,2], capCount: 2, cap: 2, budget: 85,
    expected: { observed: [true,true], valid: true, elements: '2', winding: '3', plan: ['4','82'], work: '84', calls: ['1','1','82'] },
  },
  {
    name: 'exact shared reservation boundary admits a round two-cap plan',
    degrees: [1], capCount: 2, cap: 1, budget: 26,
    expected: { observed: [true], valid: true, elements: '1', winding: '1', plan: ['2','25'], work: '26', calls: ['1','25'] },
  },
  {
    name: 'one-less shared budget refuses only the plan reservation',
    degrees: [1], capCount: 2, cap: 1, budget: 25,
    expected: { observed: [true], valid: true, elements: '1', winding: '1', plan: null, work: '1', calls: ['1','25'] },
  },
  {
    name: 'invalid degree latches invalidity before later elements can charge',
    degrees: [1,0,3], capCount: 1, cap: 1, budget: 100,
    expected: { observed: [true,false,false], valid: false, elements: '1', winding: '1', plan: null, work: '1', calls: ['1'] },
  },
  {
    name: 'failed observation reservation latches and rejects all following degrees',
    degrees: [1,3,2], capCount: 1, cap: 1, budget: 1,
    expected: { observed: [true,false,false], valid: false, elements: '1', winding: '1', plan: null, work: '1', calls: ['1','1'] },
  },
  {
    name: 'explicit reservation denial during observation is retained and sticky',
    degrees: [1,1,1], capCount: 1, cap: 1, budget: 100, denyAt: 0,
    expected: { observed: [false,false,false], valid: false, elements: '0', winding: '0', plan: null, work: '0', calls: ['1'] },
  },
  {
    name: 'zero caps return an empty plan without charging after normal outline observation',
    degrees: [1,3], capCount: 0, cap: 99, budget: 2,
    expected: { observed: [true,true], valid: true, elements: '2', winding: '4', plan: ['0','0'], work: '2', calls: ['1','1'] },
  },
  {
    name: 'zero caps bypass an already-invalid outline without a reservation',
    capCount: 0, cap: 99, budget: 0, initialValid: false,
    expected: { observed: [], valid: false, elements: '0', winding: '0', plan: ['0','0'], work: '0', calls: [] },
  },
  {
    name: 'positive cap count requires a valid outline before reserving',
    capCount: 1, cap: 1, budget: 10, initialValid: false,
    expected: { observed: [], valid: false, elements: '0', winding: '0', plan: null, work: '0', calls: [] },
  },
  {
    name: 'unsupported cap kind refuses without additional work',
    degrees: [1,2], capCount: 1, cap: 3, budget: 2,
    expected: { observed: [true,true], valid: true, elements: '2', winding: '3', plan: null, work: '2', calls: ['1','1'] },
  },
  {
    name: 'overlapping caps still reserve distinct contours and copies',
    degrees: [1,2], capCount: 3, cap: 1, budget: 77,
    expected: { observed: [true,true], valid: true, elements: '2', winding: '3', plan: ['4','74'], work: '76', calls: ['1','1','74'] },
  },
  {
    name: 'prepare denial retains observation work but not denied outline plan work',
    degrees: [1], capCount: 2, cap: 2, budget: 1, denyAt: 1,
    expected: { observed: [true], valid: true, elements: '1', winding: '1', plan: null, work: '1', calls: ['1','41'] },
  },
  {
    name: 'copy count overflow from maximum winding is rejected atomically',
    capCount: 1, cap: 1, budget: 100, seedWindingMax: true,
    expected: { observed: [], valid: true, elements: '0', winding: '18446744073709551615', plan: null, work: '0', calls: [] },
  },
  {
    name: 'element addition overflow is rejected without a plan reservation',
    capCount: 1, cap: 1, budget: 100, seedElementsMax: true,
    expected: { observed: [], valid: true, elements: '18446744073709551615', winding: '0', plan: null, work: '0', calls: [] },
  },
  {
    name: 'cap multiplication overflow from near-maximum copies is rejected',
    capCount: 2, cap: 1, budget: 100, seedWindingNearMax: true,
    expected: { observed: [], valid: true, elements: '0', winding: '18446744073709551614', plan: null, work: '0', calls: [] },
  },
  {
    name: 'commands above the helper ceiling fail before reserving',
    capCount: 1, cap: 1, budget: 100, seedElementsLimit: true,
    expected: { observed: [], valid: true, elements: '32768', winding: '0', plan: null, work: '0', calls: [] },
  },
  {
    name: 'winding copy count increases the finite contour command total',
    degrees: [3,3], capCount: 1, cap: 1, budget: 50,
    expected: { observed: [true,true], valid: true, elements: '2', winding: '6', plan: ['7','44'], work: '46', calls: ['1','1','44'] },
  },
  {
    name: 'invalid high degree rejects without a callback reservation',
    degrees: [4,1], capCount: 1, cap: 1, budget: 100,
    expected: { observed: [false,false], valid: false, elements: '0', winding: '0', plan: null, work: '0', calls: [] },
  },
  {
    name: 'observation cannot overflow an existing element counter',
    degrees: [1,2], capCount: 1, cap: 1, budget: 100, beforeElementsMax: true,
    expected: { observed: [false,false], valid: false, elements: '18446744073709551615', winding: '0', plan: null, work: '0', calls: [] },
  },
  {
    name: 'observation cannot overflow the winding bound',
    degrees: [3,1], capCount: 1, cap: 1, budget: 100, beforeWindingNearMax: true,
    expected: { observed: [false,false], valid: false, elements: '0', winding: '18446744073709551614', plan: null, work: '0', calls: [] },
  },
  {
    name: 'maximum cap count refuses before a multiplication or reservation',
    capCount: 0, capCountMax: true, cap: 1, budget: 100,
    expected: { observed: [], valid: true, elements: '0', winding: '0', plan: null, work: '0', calls: [] },
  },
  {
    name: 'an empty native outline needs only one round cap copy',
    capCount: 1, cap: 1, budget: 6,
    expected: { observed: [], valid: true, elements: '0', winding: '0', plan: ['1','6'], work: '6', calls: ['6'] },
  },
  {
    name: 'an empty native outline needs only one square cap copy',
    capCount: 1, cap: 2, budget: 10,
    expected: { observed: [], valid: true, elements: '0', winding: '0', plan: ['1','10'], work: '10', calls: ['10'] },
  },
  {
    name: 'five quadrilateral contours reserve all three overlapping cap copies',
    degrees: Array(25).fill(1), capCount: 3, cap: 2, budget: 830,
    expected: { observed: Array(25).fill(true), valid: true, elements: '25', winding: '25', plan: ['26','805'], work: '830', calls: [...Array(25).fill('1'), '805'] },
  },
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG stroke-union fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG stroke-union fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG stroke-union accounting is overflow-safe and bounded', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-stroke-union-'))
  const root = `${temporary}.noindex`; renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), clangxx = join(dirname(clang), 'clang++')
    const modules = join(root, 'modules'), source = join(root, 'stroke-union.mm'), binary = join(root, 'stroke-union')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(clangxx, ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')

    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const input = vectors.map(vector => `${JSON.stringify({
      degrees: vector.degrees ?? [], capCount: vector.capCount, cap: vector.cap,
      budget: vector.budget ?? 100_000, initialWork: vector.initialWork ?? 0,
      ...(vector.denyAt === undefined ? {} : { denyAt: vector.denyAt }),
      ...(vector.initialValid === undefined ? {} : { initialValid: vector.initialValid }),
      ...(vector.beforeElementsMax ? { beforeElementsMax: true } : {}),
      ...(vector.beforeWindingNearMax ? { beforeWindingNearMax: true } : {}),
      ...(vector.seedElementsMax ? { seedElementsMax: true } : {}),
      ...(vector.seedElementsLimit ? { seedElementsLimit: true } : {}),
      ...(vector.seedWindingMax ? { seedWindingMax: true } : {}),
      ...(vector.seedWindingNearMax ? { seedWindingNearMax: true } : {}),
      ...(vector.capCountMax ? { capCountMax: true } : {}),
      ...(vector.supplementCommands===undefined ? {} : {supplementCommands:vector.supplementCommands}),
    })}\n`).join('')
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation native reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line)) as Observation[]
    assert.equal(actual.length, vectors.length)
    const failures: Error[] = []
    vectors.forEach((vector, index) => { try {
      assert.deepEqual(actual[index], vector.expected, vector.name)
    } catch (cause) { failures.push(Error(vector.name, { cause })) } })

    // A finite witness bound models the winding-dominance use of independent
    // cap contours: copies=bound+1 prevents any input winding from cancelling
    // at least one positive or negative cap contribution.
    const bound = Number(actual[0]!.winding), copies = Number(actual[0]!.plan![0])
    assert.equal(bound, 4); assert.equal(copies, 5)
    for (let winding = -bound; winding <= bound; winding++) for (let overlap = 0; overlap <= 4; overlap++) for (const sign of [-1, 1] as const) {
      const unionNonzero: boolean = winding + overlap * copies * sign !== 0
      const expectedNonzero: boolean = winding !== 0 || overlap > 0
      try { assert.equal(unionNonzero, expectedNonzero, `winding=${winding}, overlap=${overlap}, sign=${sign}`) }
      catch (cause) { failures.push(Error(`winding witness ${winding}/${overlap}/${sign}`, { cause })) }
    }
    if (failures.length) throw new AggregateError(failures, failures.length + ' SVG stroke-union vector failures')
    t.diagnostic(`${vectors.length} Foundation JSON vectors exercised bounded outline accounting; ${9 * 5 * 2} finite winding-dominance witnesses checked algebraically without rasterization or drawing`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
