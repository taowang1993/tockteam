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
#include <iostream>
#include <limits>
#include <string>
#include <vector>
using namespace UserRaycastMenuSVGFontFace;
static double number(id value) {
  if ([value isKindOfClass:NSString.class]) {
    if ([value isEqual:@"nan"]) return std::numeric_limits<double>::quiet_NaN();
    if ([value isEqual:@"infinity"]) return std::numeric_limits<double>::infinity();
    if ([value isEqual:@"-infinity"]) return -std::numeric_limits<double>::infinity();
  }
  return [value doubleValue];
}
static Range rangeFrom(id value) {
  NSArray *bounds=(NSArray *)value;
  return Range{number(bounds[0]),number(bounds[1])};
}
static std::optional<Range> optionalRange(id value) {
  if (!value || value==NSNull.null) return std::nullopt;
  return rangeFrom(value);
}
static id optionalNumber(const std::optional<double>& value) {
  return value ? @(*value) : (id)NSNull.null;
}
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    std::vector<StyledFace> faces; NSArray *source=row[@"faces"];
    for (NSDictionary *item in source) {
      faces.push_back(StyledFace{rangeFrom(item[@"weight"]),rangeFrom(item[@"width"]),
        optionalRange(item[@"angle"]),optionalRange(item[@"italic"])});
    }
    double requested=number(row[@"requested"]);
    size_t work=[row[@"work"] unsignedLongLongValue];
    auto result=UserRaycastMenuSVGFontFace::normalStyled(faces,requested,work);
    NSDictionary *output=@{
      @"name":row[@"name"] ?: NSNull.null,
      @"matched":@(result.has_value()),
      @"index":result ? @(result->index) : NSNull.null,
      @"weight":result ? @(result->weight) : NSNull.null,
      @"width":result ? @(result->width) : NSNull.null,
      @"angle":result ? optionalNumber(result->angle) : (id)NSNull.null,
      @"italic":result ? optionalNumber(result->italic) : (id)NSNull.null,
      @"work":@(work)
    };
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Numeric = number | 'nan' | 'infinity' | '-infinity'
type Range = readonly [Numeric, Numeric]
type Face = Readonly<{ weight: Range; width: Range; angle: Range | null; italic: Range | null }>
type Selected = Readonly<{ index: number; weight: number; width: number; angle: number | null; italic: number | null }>
type Expected = Readonly<{ selected: Selected | null; work: number }>
type Vector = Readonly<{ name: string; faces: readonly Face[]; requested: Numeric; work: number; expected: Expected }>
type Observation = Readonly<{ name: string; matched: boolean; index: number | null; weight: number | null; width: number | null; angle: number | null; italic: number | null; work: number }>

const face = (weight: Range = [400, 400], width: Range = [100, 100], angle: Range | null = [0, 0], italic: Range | null = null): Face => ({ weight, width, angle, italic })
const selected = (index: number, weight: number, width: number, angle: number | null, italic: number | null): Selected => ({ index, weight, width, angle, italic })
const good = (name: string, faces: readonly Face[], requested: Numeric, result: Selected, survivors = faces.length, work = 0): Vector => ({ name, faces, requested, work, expected: { selected: result, work: work + faces.length + survivors } })
const bad = (name: string, faces: readonly Face[], requested: Numeric, work = 0): Vector => ({ name, faces, requested, work, expected: { selected: null, work } })

const vectors: readonly Vector[] = [
  good('normal angle form returns exactly its angle coordinate', [face()], 400, selected(0, 400, 100, 0, null)),
  good('italic-only face returns exactly its italic coordinate', [face([400, 400], [100, 100], null, [0, 1])], 400, selected(0, 400, 100, null, 0)),
  good('fractional italic range clamps zero to its lower endpoint', [face([400, 400], [100, 100], null, [0.25, 0.875])], 400, selected(0, 400, 100, null, 0.25)),
  good('fractional italic range containing zero applies exact zero', [face([400, 400], [100, 100], null, [-0, 0.75])], 400, selected(0, 400, 100, null, 0)),
  good('italic range starting at one preserves that applied coordinate', [face([400, 400], [100, 100], null, [1, 1])], 400, selected(0, 400, 100, null, 1)),
  good('positive angle form beats a co-supplied italic form', [face([400, 400], [100, 100], [3, 12], [0, 1])], 400, selected(0, 400, 100, 3, null)),
  good('positive ninety-degree angle form precedes italic zero form', [face([400, 400], [100, 100], [90, 90]), face([400, 400], [100, 100], null, [0, 0])], 400, selected(0, 400, 100, 90, null), 1),
  good('zero angle form beats italic zero when both are supplied', [face([400, 400], [100, 100], [0, 0], [0, 1])], 400, selected(0, 400, 100, 0, null)),
  good('italic form beats a negative angle when both are supplied', [face([400, 400], [100, 100], [-9, -2], [0, 1])], 400, selected(0, 400, 100, null, 0)),
  good('italic zero form precedes a negative one-degree angle form', [face([400, 400], [100, 100], null, [0, 0]), face([400, 400], [100, 100], [-1, -1])], 400, selected(0, 400, 100, null, 0), 1),
  good('negative angle is selected when it is the only supplied style form', [face([400, 400], [100, 100], [-9, -2], null)], 400, selected(0, 400, 100, -2, null)),
  good('angle range spanning zero applies zero', [face([400, 400], [100, 100], [-8, 12], null)], 400, selected(0, 400, 100, 0, null)),
  good('positive angle ranges choose the lower endpoint nearest zero', [face([400, 400], [100, 100], [2.125, 8.75], null)], 400, selected(0, 400, 100, 2.125, null)),
  good('negative angle ranges choose the upper endpoint nearest zero', [face([400, 400], [100, 100], [-8.75, -2.125], null)], 400, selected(0, 400, 100, -2.125, null)),
  good('angle zero is preferred over positive angle when comparing faces', [face([400, 400], [100, 100], [0, 0]), face([400, 400], [100, 100], [1, 9])], 400, selected(0, 400, 100, 0, null), 1),
  good('positive angles sort ascending before italic-only forms', [face([400, 400], [100, 100], null, [0, 1]), face([400, 400], [100, 100], [4, 9])], 400, selected(1, 400, 100, 4, null), 1),
  good('positive angle nearer zero wins between angle ranges', [face([400, 400], [100, 100], [6, 10]), face([400, 400], [100, 100], [1.5, 4])], 400, selected(1, 400, 100, 1.5, null), 1),
  good('italic-only form wins before negative angle-only form', [face([400, 400], [100, 100], [-5, -1]), face([400, 400], [100, 100], null, [0.4, 1])], 400, selected(1, 400, 100, null, 0.4), 1),
  good('negative angle nearer zero wins among negative angle forms', [face([400, 400], [100, 100], [-12, -7]), face([400, 400], [100, 100], [-3.5, -1])], 400, selected(1, 400, 100, -1, null), 1),
  good('normal width and style selection happens before weight', [face([900, 900], [100, 100], [0, 0]), face([400, 400], [100, 100], null, [0, 1])], 400, selected(0, 900, 100, 0, null), 1),
  good('normal width wins over a closer italic candidate', [face([700, 700], [100, 100], [0, 0]), face([400, 400], [90, 99], null, [0, 1])], 400, selected(0, 700, 100, 0, null), 1),
  good('exact width wins before the style preference tiers', [face([400, 400], [95, 99], [0, 0]), face([400, 400], [100, 100], null, [0, 1])], 400, selected(1, 400, 100, null, 0), 1),
  good('best below-normal width is greatest endpoint before style', [face([400, 400], [80, 90], [0, 0]), face([400, 400], [95, 99], null, [0, 1]), face([400, 400], [101, 110], [0, 0])], 400, selected(1, 400, 99, null, 0), 1),
  good('above-normal width is considered only without any narrower width', [face([400, 400], [101, 105], [0, 0]), face([400, 400], [110, 120], [0, 0])], 400, selected(0, 400, 101, 0, null), 1),
  good('selected width range applies exact normal width', [face([400, 400], [90, 120], [0, 0])], 400, selected(0, 400, 100, 0, null)),
  good('weight search runs only across width and style survivors', [face([500, 560], [100, 100], [0, 0]), face([400, 400], [100, 100], null, [0, 1]), face([400, 400], [98, 99], [0, 0])], 540, selected(0, 540, 100, 0, null), 1),
  good('fractional applied weight is preserved after style filtering', [face([425.125, 430.875], [100, 100], [0, 0])], 428.375, selected(0, 428.375, 100, 0, null)),
  good('fractional width and applied angle retain exact values', [face([400, 400], [99.75, 100.25], [2.375, 8.5])], 400, selected(0, 400, 100, 2.375, null)),
  good('equal complete coordinates and weights retain original order', [face([450, 470], [90, 110], [0, 0]), face([440, 455], [90, 110], [0, 0])], 455, selected(0, 455, 100, 0, null), 2),
  good('best original index is retained after width and style filtering', [face([400, 400], [90, 99], null, [0, 1]), face([400, 400], [101, 110], [0, 0]), face([400, 400], [100, 100], null, [0, 1])], 400, selected(2, 400, 100, null, 0), 1),
  good('endpoint weight is selected without losing style identity', [face([500, 700], [100, 100], null, [0.2, 0.8])], 450, selected(0, 500, 100, null, 0.2)),
  good('256 valid faces are admitted and stable first candidate wins', Array.from({ length: 256 }, (_, index) => face([400, 400], [100, 100], index === 0 ? [0, 0] : null, index === 0 ? null : [0, 1])), 400, selected(0, 400, 100, 0, null), 1),
  bad('empty face set is rejected without work', [], 400),
  bad('257 faces exceed the candidate cap without work', Array.from({ length: 257 }, () => face()), 400),
  bad('requested weight below one is rejected unchanged', [face()], 0),
  bad('requested weight above one thousand is rejected unchanged', [face()], 1000.01),
  bad('NaN requested weight is rejected unchanged', [face()], 'nan'),
  bad('infinite requested weight is rejected unchanged', [face()], 'infinity'),
  bad('a face with no supplied style form is invalid', [face([400, 400], [100, 100], null, null)], 400),
  bad('reversed angle range is invalid', [face([400, 400], [100, 100], [1, -1])], 400),
  bad('NaN angle endpoint is invalid', [face([400, 400], [100, 100], ['nan', 1])], 400),
  bad('infinite angle endpoint is invalid', [face([400, 400], [100, 100], [0, 'infinity'])], 400),
  bad('angle below negative ninety is invalid', [face([400, 400], [100, 100], [-90.01, -90])], 400),
  bad('angle above positive ninety is invalid', [face([400, 400], [100, 100], [90, 90.01])], 400),
  bad('reversed italic range is invalid', [face([400, 400], [100, 100], null, [0.8, 0.2])], 400),
  bad('NaN italic endpoint is invalid', [face([400, 400], [100, 100], null, ['nan', 1])], 400),
  bad('infinite italic endpoint is invalid', [face([400, 400], [100, 100], null, [0, 'infinity'])], 400),
  bad('italic below zero is invalid', [face([400, 400], [100, 100], null, [-0.01, 1])], 400),
  bad('italic above one is invalid', [face([400, 400], [100, 100], null, [0, 1.01])], 400),
  bad('invalid weight in a tail face rejects before matching', [face(), face([400, 1001], [100, 100], [0, 0])], 400),
  bad('invalid width in a tail face rejects before filtering', [face(), face([400, 400], [0, 100], [0, 0])], 400),
  bad('reversed weight metadata is rejected', [face([500, 400])], 400),
  bad('NaN weight endpoint is rejected', [face(['nan', 500])], 400),
  bad('reversed width metadata is rejected', [face([400, 400], [101, 99])], 400),
  bad('infinite width endpoint is rejected', [face([400, 400], [100, 'infinity'])], 400),
  bad('weight range below one is rejected', [face([0, 400])], 400),
  bad('weight range above one thousand is rejected', [face([400, 1001])], 400),
  bad('zero width is rejected', [face([400, 400], [0, 100])], 400),
  bad('width above the canonical bound is rejected', [face([400, 400], [100, 1e9 + 1])], 400),
  bad('preexisting work above cap is rejected unchanged', [face()], 400, 8193),
  bad('work allowance must cover input validation before filtering', [face()], 400, 8192),
  good('two input faces and one surviving weight candidate fit exactly', [face(), face([400, 400], [50, 50])], 400, selected(0, 400, 100, 0, null), 1, 8189),
  bad('filtered candidate work that exceeds the cap remains atomic', [face(), face([400, 400], [50, 50])], 400, 8190),
  good('two tied candidates charge both filtering and weight stages', [face(), face()], 400, selected(0, 400, 100, 0, null), 2, 8188),
  bad('insufficient tied-candidate work leaves incoming count unchanged', [face(), face()], 400, 8189),
  good('last work units admit a single input and survivor', [face()], 400, selected(0, 400, 100, 0, null), 1, 8190),
  good('canonical negative ninety angle endpoint is accepted', [face([400, 400], [100, 100], [-90, -90])], 400, selected(0, 400, 100, -90, null)),
  good('canonical positive ninety angle endpoint is accepted', [face([400, 400], [100, 100], [90, 90])], 400, selected(0, 400, 100, 90, null)),
  good('tiny distinct italic coordinates retain their order', [face([400, 400], [100, 100], null, [2e-300, 1]), face([400, 400], [100, 100], null, [1e-300, 1])], 400, selected(1, 400, 100, null, 1e-300), 1),
  good('tiny negative angles choose the coordinate closest to zero', [face([400, 400], [100, 100], [-2e-300, -2e-300]), face([400, 400], [100, 100], [-1e-300, -1e-300])], 400, selected(1, 400, 100, -1e-300, null), 1),
  good('tiny below-normal widths retain their directional order', [face([400, 400], [1e-300, 1e-300]), face([400, 400], [2e-300, 2e-300])], 400, selected(1, 400, 2e-300, 0, null), 1),
  bad('an invalid unused italic form preserves incoming work', [face([400, 400], [100, 100], [0, 0], ['nan', 1])], 400, 123),
  bad('an invalid unused angle form preserves incoming work', [face([400, 400], [100, 100], [-91, -1], [0, 1])], 400, 123),
  good('a dual-form candidate participates in a tied angle weight search', [face([700, 700], [100, 100], [5, 8], [0, 1]), face([400, 400], [100, 100], [5, 10])], 400, selected(1, 400, 100, 5, null), 2),
  bad('a very large incoming counter cannot wrap the allowance', [face()], 400, Number.MAX_SAFE_INTEGER),
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Font-style fixture output exceeded its limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Font-style fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG font style matching selects one canonical form without font APIs', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const input = `${vectors.map(vector => JSON.stringify({ name: vector.name, faces: vector.faces, requested: vector.requested, work: vector.work })).join('\n')}\n`
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-font-style-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'font-style.mm'), binary = join(root, 'font-style')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 30_000, 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation font-style reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length)
    const failures: unknown[] = []
    vectors.forEach((vector, index) => {
      try {
        const row = actual[index]!
        const expected = vector.expected.selected
        assert.equal(row.name, vector.name)
        assert.equal(row.matched, expected !== null, `${vector.name}: match state`)
        assert.equal(row.index, expected?.index ?? null, `${vector.name}: original face index`)
        assert.equal(row.weight, expected?.weight ?? null, `${vector.name}: applied weight`)
        assert.equal(row.width, expected?.width ?? null, `${vector.name}: applied width`)
        assert.equal(row.angle, expected?.angle ?? null, `${vector.name}: selected angle`)
        assert.equal(row.italic, expected?.italic ?? null, `${vector.name}: selected italic coordinate`)
        if (expected) assert.notEqual(row.angle === null, row.italic === null, `${vector.name}: exactly one selected style coordinate`)
        else assert.equal(row.angle, null, `${vector.name}: rejected result has no angle`)
        assert.equal(row.work, vector.expected.work, `${vector.name}: atomic work charge`)
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} styled-face vectors failed`)
    t.diagnostic(`${vectors.length} synthetic styled-face vectors; normal width/style/weight selection only, with no native font lookup or drawing APIs`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
