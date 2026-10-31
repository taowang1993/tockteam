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
#include <cstdint>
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
static id rangeObject(const std::optional<Variation>& value) {
  return value ? @{ @"minimum":@(value->values.minimum), @"maximum":@(value->values.maximum), @"defaultValue":@(value->defaultValue) } : (id)NSNull.null;
}
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    std::vector<Axis> axes; NSArray *source=row[@"axes"];
    for (NSDictionary *item in source) {
      NSArray *values=item[@"values"];
      axes.push_back(Axis{uint32_t([item[@"tag"] unsignedLongLongValue]),
        Range{number(values[0]),number(values[1])},number(item[@"defaultValue"])});
    }
    size_t work=[row[@"work"] unsignedLongLongValue];
    auto result=UserRaycastMenuSVGFontFace::variations(axes,work);
    NSDictionary *output=@{
      @"name":row[@"name"] ?: NSNull.null,
      @"matched":@(result.has_value()),
      @"weight":result ? rangeObject(result->weight) : NSNull.null,
      @"width":result ? rangeObject(result->width) : NSNull.null,
      @"angle":result ? rangeObject(result->angle) : NSNull.null,
      @"italic":result ? rangeObject(result->italic) : NSNull.null,
      @"optical":result ? rangeObject(result->optical) : NSNull.null,
      @"work":@(work)
    };
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Axis = Readonly<{ tag: number; values: readonly [number | 'nan' | 'infinity' | '-infinity', number | 'nan' | 'infinity' | '-infinity']; defaultValue: number | 'nan' | 'infinity' | '-infinity' }>
type Variation = Readonly<{ minimum: number; maximum: number; defaultValue: number }>
type Variations = Readonly<{ weight: Variation | null; width: Variation | null; angle: Variation | null; italic: Variation | null; optical: Variation | null }>
type Expected = Readonly<{ variations: Variations | null; work: number }>
type Vector = Readonly<{ name: string; axes: readonly Axis[]; work: number; expected: Expected }>
type Observation = Readonly<{ name: string; matched: boolean; weight: Variation | null; width: Variation | null; angle: Variation | null; italic: Variation | null; optical: Variation | null; work: number }>

const tag = (value: string): number => [...value].reduce((result, character) => ((result * 256) + character.charCodeAt(0)) >>> 0, 0)
const axis = (name: string, values: Axis['values'], defaultValue: Axis['defaultValue'], encoded = tag(name)): Axis => ({ tag: encoded, values, defaultValue })
const emptyVariations: Variations = { weight: null, width: null, angle: null, italic: null, optical: null }
const variation = (minimum: number, maximum: number, defaultValue: number): Variation => ({ minimum, maximum, defaultValue })
const vars = (values: Partial<Variations> = {}): Variations => ({ ...emptyVariations, ...values })
const ok = (name: string, axes: readonly Axis[], variations: Variations = emptyVariations, work = 0): Vector => ({ name, axes, work, expected: { variations, work: work + axes.length } })
const bad = (name: string, axes: readonly Axis[], work = 0): Vector => ({ name, axes, work, expected: { variations: null, work } })

const vectors: readonly Vector[] = [
  ok('empty axis list returns empty variations without work', [], emptyVariations),
  ok('wght maps its declared range and default', [axis('wght', [100, 900], 400)], vars({ weight: variation(100, 900, 400) })),
  ok('wdth maps its declared range and default', [axis('wdth', [75, 125], 100)], vars({ width: variation(75, 125, 100) })),
  ok('slnt reverses range signs into CSS angles', [axis('slnt', [-12, 8], 3)], vars({ angle: variation(-8, 12, -3) })),
  ok('ital retains its range and default', [axis('ital', [0, 1], 0.25)], vars({ italic: variation(0, 1, 0.25) })),
  ok('opsz maps its optical range and default', [axis('opsz', [8, 72], 12)], vars({ optical: variation(8, 72, 12) })),
  ok('all five recognized axes map independently', [axis('wght', [200, 800], 500), axis('wdth', [80, 120], 100), axis('slnt', [-10, 10], 0), axis('ital', [0, 1], 0), axis('opsz', [6, 144], 14)], vars({ weight: variation(200, 800, 500), width: variation(80, 120, 100), angle: variation(-10, 10, 0), italic: variation(0, 1, 0), optical: variation(6, 144, 14) })),
  ok('italic and slant axes remain distinct when both are present', [axis('ital', [0, 1], 1), axis('slnt', [-8, 4], -2)], vars({ italic: variation(0, 1, 1), angle: variation(-4, 8, 2) })),
  ok('fractional weight endpoints and default are preserved', [axis('wght', [1.25, 999.75], 437.5)], vars({ weight: variation(1.25, 999.75, 437.5) })),
  ok('fractional width endpoints and default are preserved', [axis('wdth', [12.125, 220.875], 96.625)], vars({ width: variation(12.125, 220.875, 96.625) })),
  ok('fractional slant values are negated without rounding', [axis('slnt', [-30.5, 21.25], -4.75)], vars({ angle: variation(-21.25, 30.5, 4.75) })),
  ok('fractional italic range and default are preserved', [axis('ital', [0.125, 0.875], 0.625)], vars({ italic: variation(0.125, 0.875, 0.625) })),
  ok('fractional optical range and default are preserved', [axis('opsz', [1.125, 204.75], 13.375)], vars({ optical: variation(1.125, 204.75, 13.375) })),
  ok('valid unknown axis is charged and ignored in output', [axis('TEST', [1, 100], 50)], emptyVariations),
  ok('axis tags are case-sensitive and uppercase tags remain unknown', [axis('Wght', [1, 1000], 400)], emptyVariations),
  bad('duplicate unknown tags invalidate the full axis list', [axis('TEST', [1, 10], 5), axis('TEST', [2, 20], 10)]),
  bad('duplicate recognized tags invalidate the full axis list', [axis('wght', [1, 1000], 400), axis('wght', [1, 900], 500)]),
  bad('tag with a leading zero byte is not four printable ASCII bytes', [axis('wght', [1, 1000], 400, 0x00676874)]),
  bad('tag containing a control byte is rejected', [axis('wght', [1, 1000], 400, 0x77670074)]),
  bad('tag containing DEL is rejected', [axis('wght', [1, 1000], 400, 0x77677f74)]),
  bad('tag containing a byte above printable ASCII is rejected', [axis('wght', [1, 1000], 400, 0x77678074)]),
  bad('reversed axis range is rejected', [axis('wght', [500, 400], 450)]),
  bad('default below the declared range is rejected', [axis('wght', [100, 900], 99)]),
  bad('default above the declared range is rejected', [axis('wght', [100, 900], 901)]),
  bad('NaN range endpoint is rejected', [axis('TEST', ['nan', 10], 5)]),
  bad('infinite default is rejected', [axis('TEST', [1, 10], 'infinity')]),
  bad('axis value beyond the absolute bound is rejected', [axis('TEST', [0, 1_000_000_001], 1)]),
  bad('wght minimum below one is rejected', [axis('wght', [0.99, 900], 400)]),
  bad('wght maximum above one thousand is rejected', [axis('wght', [100, 1000.01], 400)]),
  bad('wdth zero is rejected', [axis('wdth', [0, 100], 50)]),
  bad('slnt lower bound at minus ninety is excluded', [axis('slnt', [-90, 20], 0)]),
  bad('slnt upper bound at ninety is excluded', [axis('slnt', [-20, 90], 0)]),
  bad('ital lower bound below zero is rejected', [axis('ital', [-0.01, 1], 0.5)]),
  bad('ital upper bound above one is rejected', [axis('ital', [0, 1.01], 0.5)]),
  bad('opsz zero is rejected', [axis('opsz', [0, 72], 12)]),
  bad('invalid trailing axis rejects before any work is charged', [axis('wght', [100, 900], 400), axis('opsz', [0, 72], 12)]),
  ok('maximum 32 axes are accepted and charged', Array.from({ length: 32 }, (_, index) => axis(`A${String(index).padStart(3, '0')}`, [1, 100], 50)), emptyVariations),
  bad('33 axes exceed the count limit without work', Array.from({ length: 33 }, (_, index) => axis(`A${String(index).padStart(3, '0')}`, [1, 100], 50))),
  bad('work already above the cap is rejected unchanged', [axis('wght', [100, 900], 400)], 8193),
  bad('insufficient remaining work rejects the whole axis list unchanged', [axis('wght', [100, 900], 400), axis('wdth', [50, 150], 100)], 8191),
  ok('last available work unit admits one axis', [axis('wght', [100, 900], 400)], vars({ weight: variation(100, 900, 400) }), 8191),
  ok('range endpoints can equal their default', [axis('wght', [400, 900], 400), axis('wdth', [80, 100], 100)], vars({ weight: variation(400, 900, 400), width: variation(80, 100, 100) })),
  ok('empty axis list remains valid with exhausted cumulative work', [], emptyVariations, 8192),
  ok('absolute bound of one billion is valid for an unknown axis', [axis('TEST', [-1_000_000_000, 1_000_000_000], 0)], emptyVariations),
  ok('slant values immediately inside the open bounds are accepted', [axis('slnt', [-89.999, 89.999], -89.999)], vars({ angle: variation(-89.999, 89.999, 89.999) })),
  ok('printable ASCII space and tilde tag bytes are allowed', [axis(' ~A ', [-1, 1], 0)], emptyVariations),
  bad('nonempty list cannot use an already exhausted allowance', [axis('TEST', [0, 1], 0)], 8192),
  bad('empty list rejects a counter already beyond its cap', [], 8193),
  ok('wght accepts inclusive one and one thousand endpoints', [axis('wght', [1, 1000], 1)], vars({ weight: variation(1, 1000, 1) })),
  bad('NaN default is rejected even with valid finite endpoints', [axis('TEST', [0, 1], 'nan')]),
  bad('infinite maximum is rejected', [axis('TEST', [0, 'infinity'], 0)]),
  bad('negative infinite minimum is rejected', [axis('TEST', ['-infinity', 1], 0)]),
  bad('minimum below the negative absolute bound is rejected', [axis('TEST', [-1_000_000_001, 0], 0)]),
  bad('negative width is rejected', [axis('wdth', [-1, 1], 0)]),
  bad('negative optical size is rejected', [axis('opsz', [-1, 72], 12)]),
  ok('single-value ranges remain valid metadata', [axis('wght', [400, 400], 400)], vars({ weight: variation(400, 400, 400) })),
  ok('small strictly positive widths are preserved', [axis('wdth', [2 ** -20, 100], 2 ** -20)], vars({ width: variation(2 ** -20, 100, 2 ** -20) })),
  ok('a zero-only slant range remains zero in CSS', [axis('slnt', [0, 0], 0)], vars({ angle: variation(0, 0, 0) })),
  ok('32 axes can consume exactly the remaining work', Array.from({ length: 32 }, (_, index) => axis(`A${String(index).padStart(3, '0')}`, [1, 100], 50)), emptyVariations, 8160),
  bad('a duplicate tail preserves a nonzero incoming work count', [axis('wght', [100, 900], 400), axis('TEST', [1, 10], 5), axis('TEST', [1, 10], 5)], 123),
]

function normalizeZero(value: unknown): unknown {
  if (typeof value === 'number') return value === 0 ? 0 : value
  if (Array.isArray(value)) return value.map(normalizeZero)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalizeZero(item)]))
  return value
}

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Font-axis fixture output exceeded its limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Font-axis fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG font variation axes validate canonical metadata without font APIs', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const input = `${vectors.map(vector => JSON.stringify({ name: vector.name, axes: vector.axes, work: vector.work })).join('\n')}\n`
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-font-axis-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'font-axis.mm'), binary = join(root, 'font-axis')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 30_000, 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation font-axis reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length)
    const failures: unknown[] = []
    vectors.forEach((vector, index) => {
      try {
        const row = actual[index]!
        const expected = vector.expected.variations
        assert.equal(row.name, vector.name)
        assert.equal(row.matched, expected !== null, `${vector.name}: parse result`)
        assert.deepEqual(normalizeZero({ weight: row.weight, width: row.width, angle: row.angle, italic: row.italic, optical: row.optical }), normalizeZero(expected ?? emptyVariations), `${vector.name}: normalized axes`)
        assert.equal(row.work, vector.expected.work, `${vector.name}: atomic cumulative work`)
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} variation-axis vectors failed`)
    t.diagnostic(`${vectors.length} synthetic variation-axis vectors; validation and metadata mapping only, with no native font lookup or drawing APIs`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
