import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
// @ts-expect-error First-party compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error First-party cleanup owns the exact detached child/group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const nativeSource = String.raw`#import <Foundation/Foundation.h>
#include "user-raycast-menu-svg-font-face.h"
#include <cmath>
#include <iostream>
#include <limits>
#include <string>
using namespace UserRaycastMenuSVGFontFace;
static double number(id value) {
  if ([value isKindOfClass:NSString.class]) {
    if ([value isEqual:@"nan"]) return std::numeric_limits<double>::quiet_NaN();
    if ([value isEqual:@"infinity"]) return std::numeric_limits<double>::infinity();
    if ([value isEqual:@"-infinity"]) return -std::numeric_limits<double>::infinity();
  }
  return [value doubleValue];
}
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    std::vector<Range> faces; NSArray *source=row[@"faces"];
    for (NSArray *face in source) faces.push_back(Range{number(face[0]),number(face[1])});
    double requested=number(row[@"requested"]);
    size_t work=[row[@"work"] unsignedLongLongValue];
    auto result=UserRaycastMenuSVGFontFace::weight(faces,requested,work);
    NSDictionary *output=@{
      @"name":row[@"name"] ?: NSNull.null,
      @"matched":@(result.has_value()),
      @"index":result ? @(result->index) : NSNull.null,
      @"weight":result ? @(result->weight) : NSNull.null,
      @"work":@(work)
    };
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Numeric = number | 'nan' | 'infinity' | '-infinity'
type Face = readonly [Numeric, Numeric]
type Expected = Readonly<{ index: number | null; weight: number | null; work: number }>
type Vector = Readonly<{ name: string; faces: readonly Face[]; requested: Numeric; work?: number; expected: Expected }>
type Observation = Readonly<{ name: string; matched: boolean; index: number | null; weight: number | null; work: number }>

const v = (name: string, faces: readonly Face[], requested: Numeric, index: number | null, weight: number | null, work = 0): Vector => ({ name, faces, requested, work, expected: { index, weight, work: work + (index === null ? 0 : faces.length) } })
const vectors: readonly Vector[] = [
  v('256 candidates are accepted and an early exact match charges the full list', Array.from({ length: 256 }, (_, index) => index === 0 ? [400, 400] as const : [600, 600] as const), 400, 0, 400),
  v('fractional exact face weight is preserved', [[450.25, 450.25], [451, 451]], 450.25, 0, 450.25),
  v('exact range match wins and charges every candidate', [[400, 500], [450, 460], [700, 700]], 455, 0, 455, 7),
  v('request below a face range clamps up to its minimum', [[430, 460], [470, 480]], 420, 0, 430),
  v('request above a face range clamps down to its maximum', [[530, 550], [560, 580]], 600, 1, 580),
  v('400 to 500 search takes the lowest eligible weight at or above request', [[480, 480], [460, 460], [490, 490]], 450, 1, 460),
  v('400 to 500 searches below request before weights above 500', [[399, 399], [501, 501]], 400, 0, 399),
  v('400 to 500 falls through to weights above 500', [[510, 510], [700, 700]], 500, 0, 510),
  v('500 is inclusive and exact range ties use first caller order', [[500, 510], [490, 500]], 500, 0, 500),
  v('500 searches below before weights above 500', [[501, 501], [490, 490]], 500, 1, 490),
  v('500 falls through to the first higher face when no lower face exists', [[501, 501], [510, 510]], 500, 0, 501),
  v('below 400 searches downward and prefers the greatest eligible weight', [[320, 320], [380, 380], [410, 410]], 350, 0, 320),
  v('below 400 falls upward to the smallest available weight', [[360, 360], [370, 370], [410, 410]], 350, 0, 360),
  v('fractional request below 400 checks the lower side first', [[400, 400], [399, 399]], 399.5, 1, 399),
  v('minimum requested weight clamps to the first range minimum', [[2, 10], [20, 30]], 1, 0, 2),
  v('above 500 searches upward and takes the lowest eligible weight', [[710, 710], [730, 730], [650, 650]], 700, 0, 710),
  v('above 500 falls downward to the greatest available weight', [[600, 600], [650, 650]], 700, 1, 650),
  v('above 500 preserves an exact fractional weight within a range', [[650, 750], [760, 800]], 700.5, 0, 700.5),
  v('fractional request above 500 searches upward first', [[500, 500], [501, 501]], 500.5, 1, 501),
  v('maximum requested weight is inclusive', [[990, 1000], [900, 999]], 1000, 0, 1000),
  v('equal chosen weights keep the first caller index', [[450, 470], [440, 455]], 455, 0, 455),
  v('within 400 to 500 an eligible higher range precedes a closer lower face', [[451, 460], [449, 449]], 450, 0, 451),
  v('within 400 to 500 the first higher side precedes the lower side', [[449, 449], [451, 451]], 450, 1, 451),
  v('a range crossing the requested weight clamps to an exact match', [[440, 460], [461, 470]], 450, 0, 450),
  v('request above 500 clamps to the highest lower endpoint', [[550, 600]], 605, 0, 600),
  v('below 400 a crossing range clamps to the exact request', [[340, 360], [370, 380]], 350, 0, 350),
  v('high desired weight preserves distinct tiny lower weights', [[1, 1], [1 + Number.EPSILON, 1 + Number.EPSILON]], 1000, 1, 1 + Number.EPSILON),
  v('light desired weight preserves distinct tiny lower weights', [[1, 1], [1 + Number.EPSILON, 1 + Number.EPSILON]], 399, 1, 1 + Number.EPSILON),
  v('normal desired weight preserves distinct tiny lower weights', [[1, 1], [1 + Number.EPSILON, 1 + Number.EPSILON]], 450, 1, 1 + Number.EPSILON),
  v('zero requested weight is rejected without charging work', [[400, 400]], 0, null, null),
  v('requested weight above 1000 is rejected without charging work', [[900, 1000]], 1000.1, null, null),
  v('NaN requested weight is rejected without charging work', [[400, 400]], 'nan', null, null),
  v('infinite requested weight is rejected without charging work', [[400, 400]], 'infinity', null, null),
  v('reversed face range is rejected without charging work', [[500, 400]], 400, null, null),
  v('face range outside the supported weight bounds is rejected', [[0, 400]], 400, null, null),
  v('NaN face endpoint invalidates the complete candidate list', [['nan', 500]], 400, null, null),
  v('infinite face endpoint invalidates the complete candidate list', [[400, 'infinity']], 400, null, null),
  v('invalid tail candidate rejects even an earlier exact match', [[400, 400], [600, 500]], 400, null, null),
  v('empty candidate list has no match and charges no work', [], 400, null, null),
  v('257 candidate faces exceed the count cap without charging work', Array.from({ length: 257 }, () => [400, 400] as const), 400, null, null),
  v('work already above the cap is rejected unchanged', [[400, 400]], 400, null, null, 8193),
  v('insufficient remaining work rejects unchanged', [[400, 400], [500, 500]], 400, null, null, 8191),
  v('last available work units admit the full face list', [[400, 400], [500, 500]], 400, 0, 400, 8190),
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Font-face fixture output exceeded its limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Font-face fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG font face matching follows bounded weight search without font APIs', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const input = `${vectors.map(vector => JSON.stringify({ name: vector.name, faces: vector.faces, requested: vector.requested, work: vector.work ?? 0 })).join('\n')}\n`
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-font-face-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'font-face.mm'), binary = join(root, 'font-face')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 15_000, 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation font-face reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length)
    const failures: unknown[] = []
    vectors.forEach((vector, index) => {
      try {
        const row = actual[index]!
        assert.equal(row.name, vector.name)
        assert.equal(row.matched, vector.expected.index !== null, `${vector.name}: match state`)
        assert.equal(row.index, vector.expected.index, `${vector.name}: caller face index`)
        assert.equal(row.weight, vector.expected.weight, `${vector.name}: applied weight`)
        assert.equal(row.work, vector.expected.work, `${vector.name}: charged work`)
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} font-face weight vectors failed`)
    t.diagnostic(`${vectors.length} synthetic candidate-range vectors; no native font lookup, shaping, or drawing APIs`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
