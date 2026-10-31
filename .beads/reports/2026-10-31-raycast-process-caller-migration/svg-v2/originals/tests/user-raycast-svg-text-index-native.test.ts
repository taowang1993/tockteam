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
#include "user-raycast-menu-svg-text-index.h"
#include <cstdint>
#include <functional>
#include <iostream>
#include <optional>
#include <string>
#include <vector>
using namespace UserRaycastMenuSVGTextIndex;
static NSArray *tuple(const Character& item) {
  return @[@(item.scalar),@(item.offset),@(item.length)];
}
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    std::vector<std::uint16_t> units;
    for (NSNumber *value in row[@"units"]) units.push_back(std::uint16_t(value.unsignedIntValue));
    if (row[@"repeat"]) {
      const size_t count=size_t([row[@"repeat"] unsignedLongLongValue]);
      const std::vector<std::uint16_t> pattern=units;
      units.clear();
      if (!pattern.empty() && count<=65537) {
        units.reserve(count);
        for (size_t index=0; index<count; index++) units.push_back(pattern[index%pattern.size()]);
      }
    }
    const size_t inputSize=row[@"size"] ? size_t([row[@"size"] unsignedLongLongValue]) : units.size();
    const bool forceNull=[row[@"forceNull"] boolValue];
    const std::uint16_t *input=forceNull ? nullptr : units.data();
    size_t work=row[@"initialWork"] ? size_t([row[@"initialWork"] unsignedLongLongValue]) : 0;
    const size_t initial=work;
    const size_t budget=row[@"budget"] ? size_t([row[@"budget"] unsignedLongLongValue]) : 65537;
    bool failed=false;
    NSMutableArray *calls=[NSMutableArray array];
    std::function<bool(size_t)> reserve;
    if (![row[@"noReserve"] boolValue]) {
      reserve=[&](size_t amount) {
        if (failed) return false;
        if (calls.count>=2) { failed=true; return false; }
        [calls addObject:@(amount)];
        if (calls.count>1 || work>budget || amount>budget-work) { failed=true; return false; }
        work+=amount;
        return true;
      };
    }
    auto result=characters(input,inputSize,reserve);
    NSMutableArray *items=[NSMutableArray array], *prefix=[NSMutableArray array], *suffix=[NSMutableArray array];
    std::uint64_t scalarSum=0, offsetSum=0, lengthSum=0;
    if (result) {
      for (size_t index=0; index<result->size(); index++) {
        const Character& item=(*result)[index];
        scalarSum+=item.scalar; offsetSum+=item.offset; lengthSum+=item.length;
        if (index<4) [prefix addObject:tuple(item)];
        if (index+4>=result->size()) [suffix addObject:tuple(item)];
        if ([row[@"includeCharacters"] boolValue]) [items addObject:tuple(item)];
      }
    }
    id null=NSNull.null;
    NSDictionary *output=@{
      @"name":row[@"name"] ?: null,
      @"matched":@(result.has_value()),
      @"count":result ? @(result->size()) : null,
      @"characters":result && [row[@"includeCharacters"] boolValue] ? items : null,
      @"prefix":result ? prefix : null,
      @"suffix":result ? suffix : null,
      @"scalarSum":result ? @(scalarSum) : null,
      @"offsetSum":result ? @(offsetSum) : null,
      @"lengthSum":result ? @(lengthSum) : null,
      @"work":@(work),
      @"calls":calls,
      @"initialWork":@(initial)
    };
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Tuple = readonly [scalar: number, offset: number, length: number]
type Expected = Readonly<{
  matched: boolean
  count: number | null
  work: number
  calls: readonly number[]
  characters?: readonly Tuple[]
  prefix?: readonly Tuple[]
  suffix?: readonly Tuple[]
  scalarSum?: number
  offsetSum?: number
  lengthSum?: number
}>
type Vector = Readonly<{
  name: string
  units: readonly number[]
  size?: number
  repeat?: number
  forceNull?: boolean
  noReserve?: boolean
  initialWork?: number
  budget?: number
  expected: Expected
}>
type Observation = Readonly<{
  name: string
  matched: boolean
  count: number | null
  work: number
  calls: readonly number[]
  characters: readonly Tuple[] | null
  prefix: readonly Tuple[] | null
  suffix: readonly Tuple[] | null
  scalarSum: number | null
  offsetSum: number | null
  lengthSum: number | null
  initialWork: number
}>

const UNIT_LIMIT = 65_536
const RESERVATION_LIMIT = UNIT_LIMIT + 1
const u16 = (text: string): number[] => Array.from({ length: text.length }, (_, index) => text.charCodeAt(index))
const ok = (name: string, units: readonly number[], characters: readonly Tuple[], options: Omit<Vector, 'name' | 'units' | 'expected' | 'repeat'> = {}): Vector => {
  const size = options.size ?? units.length
  const initialWork = options.initialWork ?? 0
  const cost = 1 + size
  return {
    name, units, ...options,
    expected: {
      matched: true,
      count: characters.length,
      work: initialWork + cost,
      calls: [cost],
      characters,
    },
  }
}
const bad = (name: string, units: readonly number[], options: Omit<Vector, 'name' | 'units' | 'expected'> = {}, expectedWork = 0, calls: readonly number[] = []): Vector => ({
  name, units, ...options,
  expected: { matched: false, count: null, work: expectedWork, calls },
})
const repeatExpected = (name: string, pattern: readonly number[], repeat: number, count: number, scalar: number, tupleLength: number, scalarSum: number, offsetSum: number): Vector => ({
  name, units: pattern, repeat,
  expected: {
    matched: true, count, work: 1 + repeat, calls: [1 + repeat],
    prefix: tupleLength === 1
      ? Array.from({ length: 4 }, (_, index) => [scalar, index, 1] as const)
      : Array.from({ length: 4 }, (_, index) => [scalar, index * 2, 2] as const),
    suffix: tupleLength === 1
      ? Array.from({ length: 4 }, (_, index) => [scalar, repeat - 4 + index, 1] as const)
      : Array.from({ length: 4 }, (_, index) => [scalar, repeat - 8 + index * 2, 2] as const),
    scalarSum, offsetSum, lengthSum: repeat,
  },
})

const vectors: readonly Vector[] = [
  ok('Single ASCII unit maps to its BMP scalar', u16('A'), [[0x41, 0, 1]]),
  ok('Multiple BMP units preserve original offsets', u16('ABC'), [[0x41, 0, 1], [0x42, 1, 1], [0x43, 2, 1]]),
  ok('Embedded NUL remains a character', [0x41, 0, 0x42], [[0x41, 0, 1], [0, 1, 1], [0x42, 2, 1]]),
  ok('C0 and C1 controls are preserved for the later strict model', [0x01, 0x7f, 0x80, 0x9f], [[0x01, 0, 1], [0x7f, 1, 1], [0x80, 2, 1], [0x9f, 3, 1]]),
  ok('A nonnull pointer with zero units yields an empty vector', [0x41], [], { size: 0 }),
  ok('A null pointer is valid only for empty input', [], [], { forceNull: true }),
  bad('Null pointer with a nonempty count is rejected before reservation', [0x41], { forceNull: true }, 0, []),
  bad('Missing reservation callback is rejected before unit processing', u16('A'), { noReserve: true }, 0, []),
  bad('Missing reservation callback is required even for empty text', [], { noReserve: true }, 0, []),
  bad('Denied reservation leaves prior work unchanged', u16('A'), { initialWork: 10, budget: 11 }, 10, [2]),
  ok('Reservation cost is one plus unit count at exact budget', u16('A'), [[0x41, 0, 1]], { budget: 2 }),
  ok('Existing work can leave exactly the required reservation', u16('AB'), [[0x41, 0, 1], [0x42, 1, 1]], { initialWork: 65_534, budget: RESERVATION_LIMIT }),
  bad('One unit below the needed budget rejects atomically', u16('AB'), { initialWork: 65_534, budget: 65_536 }, 65_534, [3]),
  ok('One supplementary scalar combines a valid surrogate pair', [0xd83d, 0xde00], [[0x1f600, 0, 2]]),
  ok('The lowest supplementary scalar is decoded from its surrogate pair', [0xd800, 0xdc00], [[0x10000, 0, 2]]),
  ok('The highest Unicode scalar is decoded from its surrogate pair', [0xdbff, 0xdfff], [[0x10ffff, 0, 2]]),
  ok('Two supplementary pairs retain UTF16 start offsets', [0xd83d, 0xde00, 0xd83d, 0xde03], [[0x1f600, 0, 2], [0x1f603, 2, 2]]),
  ok('A BMP unit after a pair retains its original UTF16 offset', [0xd83d, 0xde00, 0x41], [[0x1f600, 0, 2], [0x41, 2, 1]]),
  ok('A BMP unit before a pair retains its original UTF16 offset', [0x41, 0xd83d, 0xde00], [[0x41, 0, 1], [0x1f600, 1, 2]]),
  bad('Isolated high surrogate at end is rejected after full charge', [0xd800], {}, 2, [2]),
  bad('Isolated low surrogate is rejected after full charge', [0xdc00], {}, 2, [2]),
  bad('Reversed low then high surrogate pair is rejected after full charge', [0xdc00, 0xd800], {}, 3, [3]),
  bad('High surrogate followed by BMP unit is rejected after full charge', [0xd800, 0x41], {}, 3, [3]),
  bad('High surrogate followed by another high surrogate is rejected', [0xd800, 0xd801, 0xdc00], {}, 4, [4]),
  bad('A pair truncated to its high surrogate is rejected after the visible span is charged', [0xd83d, 0xde00], { size: 1 }, 2, [2]),
  bad('A low-surrogate prefix is rejected after charging only visible UTF16 units', [0xdc00, 0xd83d], { size: 1 }, 2, [2]),
  ok('Combining mark remains separate from its base character', u16('e\u0301'), [[0x65, 0, 1], [0x301, 1, 1]]),
  ok('Composed and decomposed sequences remain distinct scalars', u16('é'), [[0xe9, 0, 1]]),
  ok('Byte order mark remains an ordinary BMP scalar', [0xfeff], [[0xfeff, 0, 1]]),
  ok('Noncharacters are preserved without Unicode filtering', [0xfffe, 0xffff, 0xfdd0], [[0xfffe, 0, 1], [0xffff, 1, 1], [0xfdd0, 2, 1]]),
  ok('Emoji ZWJ sequence preserves every scalar and unit offset', [0xd83d, 0xdc69, 0x200d, 0xd83d, 0xdcbb], [[0x1f469, 0, 2], [0x200d, 2, 1], [0x1f4bb, 3, 2]]),
  ok('Variation selectors remain separate from the preceding emoji', [0x2764, 0xfe0f], [[0x2764, 0, 1], [0xfe0f, 1, 1]]),
  ok('Supplementary variation selector keeps its two-unit span', [0xdb40, 0xdd00], [[0xe0100, 0, 2]]),
  ok('Regional indicators are two scalars rather than one grapheme', [0xd83c, 0xddfa, 0xd83c, 0xddf8], [[0x1f1fa, 0, 2], [0x1f1f8, 2, 2]]),
  ok('A noncharacter supplementary scalar remains unchanged', [0xdbff, 0xdffe], [[0x10fffe, 0, 2]]),
  ok('Surrogate-adjacent BMP boundaries are literal scalars', [0xd7ff, 0xe000], [[0xd7ff, 0, 1], [0xe000, 1, 1]]),
  bad('Budget exactly at initial work denies the empty-input base cost', [], { forceNull: true, initialWork: RESERVATION_LIMIT, budget: RESERVATION_LIMIT }, RESERVATION_LIMIT, [1]),
  repeatExpected('Exactly 65536 BMP units are accepted within the reservation limit', [0x41], UNIT_LIMIT, UNIT_LIMIT, 0x41, 1, 0x41 * UNIT_LIMIT, (UNIT_LIMIT * (UNIT_LIMIT - 1)) / 2),
  repeatExpected('Exactly 65536 UTF16 units of pairs decode to 32768 scalars', [0xd83d, 0xde00], UNIT_LIMIT, UNIT_LIMIT / 2, 0x1f600, 2, 0x1f600 * (UNIT_LIMIT / 2), 32_767 * 32_768),
  bad('65537 units exceed the input cap before reservation', [0x41], { repeat: UNIT_LIMIT + 1 }, 0, []),
  bad('Over-cap null input is rejected before callback even with no bytes', [], { forceNull: true, repeat: UNIT_LIMIT + 1 }, 0, []),
  ok('A visible prefix ignores extra supplied units beyond size', [0x41, 0xdc00], [[0x41, 0, 1]], { size: 1 }),
  bad('Malformed visible tail fails after reserving the complete declared span', [0x41, 0xdc00, 0x42], { size: 2 }, 3, [3]),
  ok('Spaces tabs and line endings remain unchanged before filtering', [0x20, 0x09, 0x0d, 0x0a], [[0x20, 0, 1], [0x09, 1, 1], [0x0d, 2, 1], [0x0a, 3, 1]]),
  ok('Exact maximum reservation succeeds with prior work accounted once', [0x41], [[0x41, 0, 1]], { initialWork: 65_535, budget: RESERVATION_LIMIT }),
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Text-index fixture output exceeded its limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Text-index fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG text index decodes UTF16 scalar offsets with one atomic reservation', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const input = `${vectors.map(item => JSON.stringify({ name: item.name, units: item.units, ...(item.repeat === undefined ? {} : { repeat: item.repeat }), size: item.size ?? item.repeat ?? item.units.length, forceNull: item.forceNull ?? false, noReserve: item.noReserve ?? false, initialWork: item.initialWork ?? 0, budget: item.budget ?? RESERVATION_LIMIT, includeCharacters: item.expected.characters !== undefined })).join('\n')}\n`
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-text-index-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'text-index.mm'), binary = join(root, 'text-index')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 30_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation-only UTF16 reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length)
    const failures: unknown[] = []
    vectors.forEach((item, index) => {
      try {
        const row = actual[index]!, expected = item.expected
        assert.equal(row.name, item.name)
        assert.equal(row.matched, expected.matched, `${item.name}: optional result`)
        assert.equal(row.count, expected.count, `${item.name}: scalar count`)
        assert.deepEqual(row.calls, expected.calls, `${item.name}: reservation callback count/cost`)
        assert.equal(row.work, expected.work, `${item.name}: atomic retained work`)
        if (expected.characters !== undefined) {
          assert.deepEqual(row.characters, expected.characters, `${item.name}: exact scalar/UTF16 tuples`)
        } else if (expected.matched) {
          assert.deepEqual(row.prefix, expected.prefix, `${item.name}: prefix tuples`)
          assert.deepEqual(row.suffix, expected.suffix, `${item.name}: suffix tuples`)
          assert.equal(row.scalarSum, expected.scalarSum, `${item.name}: all scalar values contribute`)
          assert.equal(row.offsetSum, expected.offsetSum, `${item.name}: all source offsets contribute`)
          assert.equal(row.lengthSum, expected.lengthSum, `${item.name}: all source spans contribute`)
        } else {
          assert.equal(row.characters, null)
          assert.equal(row.prefix, null)
          assert.equal(row.suffix, null)
          assert.equal(row.scalarSum, null)
          assert.equal(row.offsetSum, null)
          assert.equal(row.lengthSum, null)
        }
      } catch (cause) { failures.push(new Error(item.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} UTF16 text-index vectors failed`)
    t.diagnostic(`${vectors.length} synthetic UTF16 vectors; scalar values and original unit offsets only, without normalization, font APIs, shaping, drawing, or module use`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
