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
    std::vector<Face> faces; NSArray *source=row[@"faces"];
    for (NSDictionary *item in source) {
      NSArray *weight=item[@"weight"], *width=item[@"width"], *angle=item[@"angle"];
      faces.push_back(Face{{number(weight[0]),number(weight[1])},{number(width[0]),number(width[1])},
        static_cast<UserRaycastMenuSVGFontFace::Style>([item[@"style"] integerValue]),{number(angle[0]),number(angle[1])}});
    }
    double requested=number(row[@"requested"]);
    size_t work=[row[@"work"] unsignedLongLongValue];
    auto result=UserRaycastMenuSVGFontFace::normal(faces,requested,work);
    NSDictionary *output=@{
      @"name":row[@"name"] ?: NSNull.null,
      @"matched":@(result.has_value()),
      @"index":result ? @(result->index) : NSNull.null,
      @"weight":result ? @(result->weight) : NSNull.null,
      @"width":result ? @(result->width) : NSNull.null,
      @"angle":result ? @(result->angle) : NSNull.null,
      @"italic":result ? @(result->italic) : NSNull.null,
      @"work":@(work)
    };
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Numeric = number | 'nan' | 'infinity' | '-infinity'
type Style = 0 | 1 | 2 | 3
type Face = Readonly<{ weight: readonly [Numeric, Numeric]; width: readonly [Numeric, Numeric]; style: Style; angle: readonly [Numeric, Numeric] }>
type Selected = Readonly<{ index: number; weight: number; width: number; angle: number; italic: boolean }>
type Expected = Readonly<{ selected: Selected | null; work: number }>
type Vector = Readonly<{ name: string; faces: readonly Face[]; requested: Numeric; work: number; expected: Expected }>
type Observation = Readonly<{ name: string; matched: boolean; index: number | null; weight: number | null; width: number | null; angle: number | null; italic: boolean | null; work: number }>

const face = (weight: readonly [Numeric, Numeric] = [400, 400], width: readonly [Numeric, Numeric] = [100, 100], style: Style = 0, angle: readonly [Numeric, Numeric] = [0, 0]): Face => ({ weight, width, style, angle })
const match = (name: string, faces: readonly Face[], requested: Numeric, selected: Selected, filtered: number = faces.length, work = 0): Vector => ({ name, faces, requested, work, expected: { selected, work: work + faces.length + filtered } })
const reject = (name: string, faces: readonly Face[], requested: Numeric, work = 0): Vector => ({ name, faces, requested, work, expected: { selected: null, work } })
const selected = (index: number, weight: number, width: number, angle: number, italic = false): Selected => ({ index, weight, width, angle, italic })

const vectors: readonly Vector[] = [
  match('normal style exact static face', [face([400, 400])], 400, selected(0, 400, 100, 0)),
  match('width ranges containing 100 are filtered before style and weight', [face([500, 500], [100, 120], 2), face([400, 400], [90, 99]), face([400, 400], [101, 110])], 400, selected(0, 500, 100, 0, true), 1),
  match('below-normal width picks the range with the greatest endpoint', [face([400, 400], [80, 90]), face([400, 400], [95, 99]), face([400, 400], [101, 110])], 400, selected(1, 400, 99, 0), 1),
  match('equal best width and style candidates retain stable caller order', [face([400, 400], [95, 99]), face([400, 400], [90, 99])], 400, selected(0, 400, 99, 0), 2),
  match('above-normal width is used only when no narrower width exists', [face([400, 400], [101, 105]), face([400, 400], [110, 120])], 400, selected(0, 400, 101, 0), 1),
  match('exact width wins before preferred normal style at a narrower width', [face([400, 400], [95, 99], 0), face([400, 400], [100, 100], 2)], 400, selected(1, 400, 100, 0, true), 1),
  match('normal style wins before a closer italic weight', [face([900, 900], [100, 100], 0), face([400, 400], [100, 100], 2)], 400, selected(0, 900, 100, 0), 1),
  match('normal and zero-angle oblique share the normal preference tier', [face([500, 500], [100, 100], 1, [-10, 0]), face([400, 400], [100, 100], 0)], 400, selected(1, 400, 100, 0)),
  match('positive oblique precedes italic and negative oblique', [face([400, 400], [100, 100], 2), face([400, 400], [100, 100], 1, [5, 20]), face([400, 400], [100, 100], 1, [-10, -1])], 400, selected(1, 400, 100, 5), 1),
  match('positive oblique chooses its nearest angle to zero', [face([400, 400], [100, 100], 1, [9, 15]), face([400, 400], [100, 100], 1, [2, 8])], 400, selected(1, 400, 100, 2), 1),
  match('italic precedes negative oblique when no positive oblique exists', [face([400, 400], [100, 100], 1, [-15, -3]), face([400, 400], [100, 100], 2)], 400, selected(1, 400, 100, 0, true), 1),
  match('negative oblique chooses its closest angle to zero', [face([400, 400], [100, 100], 1, [-20, -8]), face([400, 400], [100, 100], 1, [-5, -1])], 400, selected(1, 400, 100, -1), 1),
  match('oblique range spanning zero applies zero angle', [face([400, 400], [100, 100], 1, [-12, 8])], 400, selected(0, 400, 100, 0)),
  match('italic result is flagged and uses canonical zero angle', [face([400, 400], [100, 100], 2, [0, 0])], 400, selected(0, 400, 100, 0, true)),
  match('weight matching runs after width and style selection', [face([600, 700], [100, 100], 0), face([400, 400], [90, 99], 0)], 450, selected(0, 600, 100, 0), 1),
  match('fractional requested weight is preserved through all match stages', [face([425.5, 430.5])], 428.25, selected(0, 428.25, 100, 0)),
  match('equal final weight matches retain original face order', [face([450, 470]), face([440, 455])], 455, selected(0, 455, 100, 0), 2),
  match('a width range containing 100 applies exactly the requested normal width', [face([400, 400], [90, 120])], 400, selected(0, 400, 100, 0)),
  match('oblique range inside the positive region applies its lower endpoint', [face([400, 400], [100, 100], 1, [3, 11])], 400, selected(0, 400, 100, 3)),
  match('unique width and style winner charges input plus one filtered candidate', [face([400, 400], [100, 100], 0), face([400, 400], [95, 99], 0)], 400, selected(0, 400, 100, 0), 1),
  match('filtered winner preserves original input index', [face([400, 400], [90, 99], 2), face([400, 400], [101, 110], 2), face([400, 400], [100, 100], 0)], 400, selected(2, 400, 100, 0), 1),
  match('256 canonical faces remain within the candidate cap', Array.from({ length: 256 }, () => face()), 400, selected(0, 400, 100, 0), 256),
  reject('requested weight below one is invalid without work', [face()], 0),
  reject('requested weight above 1000 is invalid without work', [face()], 1000.1),
  reject('NaN requested weight is invalid without work', [face()], 'nan'),
  reject('infinite requested weight is invalid without work', [face()], 'infinity'),
  reject('reversed weight range invalidates the candidate set', [face([500, 400])], 400),
  reject('weight range below the supported bounds is invalid', [face([0, 400])], 400),
  reject('zero width is invalid because widths must be positive', [face([400, 400], [0, 100])], 400),
  reject('invalid style tag is rejected before matching', [face([400, 400], [100, 100], 3)], 400),
  reject('normal style requires its canonical zero angle range', [face([400, 400], [100, 100], 0, [-1, 0])], 400),
  reject('italic style requires its canonical zero angle range', [face([400, 400], [100, 100], 2, [0, 1])], 400),
  reject('oblique angle outside the canonical range is rejected', [face([400, 400], [100, 100], 1, [0, 91])], 400),
  reject('invalid metadata in a tail face rejects before exact early match', [face([400, 400]), face(['nan', 500], [1e9 + 1, 1e9 + 1])], 400),
  reject('infinite weight range endpoint invalidates the candidate set', [face([400, 'infinity'])], 400),
  reject('empty candidate list has no match and charges no work', [], 400),
  reject('257 candidates exceed the count cap without charging work', Array.from({ length: 257 }, () => face()), 400),
  reject('preexisting work above the cap is rejected unchanged', [face()], 400, 8193),
  reject('insufficient remaining work for tied candidates is rejected unchanged', [face(), face()], 400, 8190),
  match('last work units admit one face and one filtered candidate', [face()], 400, selected(0, 400, 100, 0), 1, 8190),
  reject('NaN width invalidates an otherwise valid trailing face', [face(), face([400, 400], ['nan', 100])], 400),
  reject('infinite width is rejected independently of font weight', [face([400, 400], [100, 'infinity'])], 400),
  reject('reversed width range is rejected', [face([400, 400], [101, 99])], 400),
  reject('oversized width is rejected independently of font weight', [face([400, 400], [1e9 + 1, 1e9 + 1])], 400),
  reject('NaN oblique angle is rejected', [face([400, 400], [100, 100], 1, ['nan', 1])], 400),
  reject('infinite oblique angle is rejected', [face([400, 400], [100, 100], 1, [0, 'infinity'])], 400),
  reject('reversed oblique angle range is rejected', [face([400, 400], [100, 100], 1, [1, -1])], 400),
  reject('oversized weight invalidates even a width-filtered face', [face(), face([1001, 1001], [50, 50])], 400),
  match('distinct fractional narrow widths keep their direct ordering', [face([400, 400], [1, 1]), face([400, 400], [1 + Number.EPSILON, 1 + Number.EPSILON])], 400, selected(1, 400, 1 + Number.EPSILON, 0), 1),
  match('last work allowance covers all faces and only the surviving weight candidate', [face(), face([400, 400], [50, 50])], 400, selected(0, 400, 100, 0), 1, 8189),
  match('upper canonical width boundary remains valid', [face([400, 400], [1e9, 1e9])], 400, selected(0, 400, 1e9, 0)),
  match('upper canonical oblique angle boundary remains valid', [face([400, 400], [100, 100], 1, [90, 90])], 400, selected(0, 400, 100, 90)),
  match('lower canonical oblique angle boundary remains valid', [face([400, 400], [100, 100], 1, [-90, -90])], 400, selected(0, 400, 100, -90)),
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Font-match fixture output exceeded its limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Font-match fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG font face matching selects canonical normal-style metadata without font APIs', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const input = `${vectors.map(vector => JSON.stringify({ name: vector.name, faces: vector.faces, requested: vector.requested, work: vector.work })).join('\n')}\n`
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-font-match-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'font-match.mm'), binary = join(root, 'font-match')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation font-match reader failed (${result.signal ?? result.code}): ${result.stderr}`)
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
        assert.equal(row.angle, expected?.angle ?? null, `${vector.name}: applied angle`)
        assert.equal(row.italic, expected?.italic ?? null, `${vector.name}: italic flag`)
        assert.equal(row.work, vector.expected.work, `${vector.name}: atomic work charge`)
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} font-face matching vectors failed`)
    t.diagnostic(`${vectors.length} synthetic per-family metadata vectors; canonical width/style/weight selection only, with no native font lookup or drawing APIs`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
