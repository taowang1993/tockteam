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
#include "user-raycast-menu-svg-text-space.h"
#include <cstdint>
#include <functional>
#include <iostream>
#include <optional>
#include <string>
#include <vector>
using namespace UserRaycastMenuSVGTextSpace;
static NSArray *tuple(const Token& token) { return @[@(token.scalar),@(bool(token.kept))]; }
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    std::vector<std::uint32_t> scalars;
    for (NSNumber *value in row[@"scalars"]) scalars.push_back(std::uint32_t(value.unsignedLongLongValue));
    if (row[@"repeat"]) {
      const size_t count=size_t([row[@"repeat"] unsignedLongLongValue]);
      const std::vector<std::uint32_t> pattern=scalars;
      scalars.clear();
      if (!pattern.empty() && count<=65537) {
        scalars.reserve(count);
        for (size_t index=0; index<count; index++) scalars.push_back(pattern[index%pattern.size()]);
      }
    }
    const size_t inputSize=row[@"size"] ? size_t([row[@"size"] unsignedLongLongValue]) : scalars.size();
    const bool forceNull=[row[@"forceNull"] boolValue];
    const std::uint32_t *input=forceNull ? nullptr : scalars.data();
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
    auto result=collapse(input,inputSize,reserve);
    NSMutableArray *tokens=[NSMutableArray array], *prefix=[NSMutableArray array], *suffix=[NSMutableArray array];
    std::uint64_t scalarSum=0, keptIndexSum=0;
    size_t keptCount=0;
    if (result) {
      for (size_t index=0; index<result->size(); index++) {
        const Token& token=(*result)[index];
        scalarSum+=token.scalar;
        if (token.kept) { keptCount++; keptIndexSum+=index; }
        if (index<4) [prefix addObject:tuple(token)];
        if (index+4>=result->size()) [suffix addObject:tuple(token)];
        if ([row[@"includeTokens"] boolValue]) [tokens addObject:tuple(token)];
      }
    }
    id null=NSNull.null;
    NSDictionary *output=@{
      @"name":row[@"name"] ?: null,
      @"matched":@(result.has_value()),
      @"count":result ? @(result->size()) : null,
      @"tokens":result && [row[@"includeTokens"] boolValue] ? tokens : null,
      @"prefix":result ? prefix : null,
      @"suffix":result ? suffix : null,
      @"scalarSum":result ? @(scalarSum) : null,
      @"keptCount":result ? @(keptCount) : null,
      @"keptIndexSum":result ? @(keptIndexSum) : null,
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

type TokenTuple = readonly [scalar: number, kept: boolean]
type Expected = Readonly<{
  matched: boolean
  count: number | null
  work: number
  calls: readonly number[]
  tokens?: readonly TokenTuple[]
  prefix?: readonly TokenTuple[]
  suffix?: readonly TokenTuple[]
  scalarSum?: number
  keptCount?: number
  keptIndexSum?: number
}>
type Vector = Readonly<{
  name: string
  scalars: readonly number[]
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
  tokens: readonly TokenTuple[] | null
  prefix: readonly TokenTuple[] | null
  suffix: readonly TokenTuple[] | null
  scalarSum: number | null
  keptCount: number | null
  keptIndexSum: number | null
  initialWork: number
}>

const SCALAR_LIMIT = 65_536
const WORK_LIMIT = SCALAR_LIMIT + 1
const WS = 0x20
const u = (text: string): number[] => Array.from(text, scalar => scalar.codePointAt(0)!)
const ok = (name: string, scalars: readonly number[], tokens: readonly TokenTuple[], options: Omit<Vector, 'name' | 'scalars' | 'expected' | 'repeat'> = {}): Vector => {
  const size = options.size ?? scalars.length
  const initialWork = options.initialWork ?? 0
  const cost = 1 + size
  return { name, scalars, ...options, expected: { matched: true, count: tokens.length, work: initialWork + cost, calls: [cost], tokens } }
}
const bad = (name: string, scalars: readonly number[], options: Omit<Vector, 'name' | 'scalars' | 'expected'> = {}, work = 0, calls: readonly number[] = []): Vector => ({
  name, scalars, ...options, expected: { matched: false, count: null, work, calls },
})
const repeated = (name: string, scalars: readonly number[], repeat: number, tokens: readonly TokenTuple[], summary: { scalarSum: number; keptCount: number; keptIndexSum: number }): Vector => ({
  name, scalars, repeat,
  expected: {
    matched: true,
    count: repeat,
    work: WORK_LIMIT,
    calls: [WORK_LIMIT],
    prefix: tokens.slice(0, 4),
    suffix: tokens.slice(-4),
    ...summary,
  },
})
const bidiControls = [0x061c, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069] as const
const vectors: readonly Vector[] = [
  ok('Empty nonnull text returns no tokens and pays base work', [0x41], [], { size: 0 }),
  ok('Null empty text is valid and reserves its base unit', [], [], { forceNull: true }),
  bad('Null nonempty input rejects before reservation', [0x41], { forceNull: true }, 0, []),
  bad('Missing reservation callback rejects even empty input', [], { noReserve: true }, 0, []),
  bad('Input above 65536 scalars rejects before callback', [0x41], { repeat: SCALAR_LIMIT + 1 }, 0, []),
  bad('Null pointer with over-cap count rejects without callback', [0x41], { repeat: SCALAR_LIMIT + 1, forceNull: true }, 0, []),
  bad('Denied reservation retains prior work without partial output', [0x41, 0x20], { initialWork: 100, budget: 102 }, 100, [3]),
  ok('Reservation is exactly one plus scalar count', u('abc'), [[0x61, true], [0x62, true], [0x63, true]], { budget: 4 }),
  bad('A one-unit-short budget denies the complete reservation', [0x20], { initialWork: WORK_LIMIT - 1, budget: WORK_LIMIT }, WORK_LIMIT - 1, [2]),
  ok('Three spaces retain three source slots with the first kept', [0x20, 0x20, 0x20], [[WS, true], [WS, false], [WS, false]]),
  ok('Trailing whitespace collapses but is not trimmed in Phase I', [0x41, 0x20, 0x09], [[0x41, true], [WS, true], [WS, false]]),
  ok('Leading whitespace collapses but is not trimmed in Phase I', [0x09, 0x20, 0x41], [[WS, true], [WS, false], [0x41, true]]),
  ok('TAB and CR preserve the first run source position', [0x09, 0x0d, 0x09], [[WS, true], [WS, false], [WS, false]]),
  ok('CRLF keeps the line-feed source slot and discards CR', [0x0d, 0x0a], [[WS, false], [WS, true]]),
  ok('LF replaces preceding whitespace without erasing source slots', [0x20, 0x09, 0x0a, 0x0d], [[WS, false], [WS, false], [WS, true], [WS, false]]),
  ok('The first LF stays selected across later LF and spaces', [0x20, 0x0a, 0x20, 0x0a], [[WS, false], [WS, true], [WS, false], [WS, false]]),
  ok('LF overrides preceding CR and TAB', [0x0d, 0x09, 0x0a], [[WS, false], [WS, false], [WS, true]]),
  ok('Leading bidi control remains before the first kept space', [0x200e, 0x20, 0x09], [[0x200e, true], [WS, true], [WS, false]]),
  ok('Bidi control between spaces does not split the run', [0x20, 0x200f, 0x09], [[WS, true], [0x200f, true], [WS, false]]),
  ok('Bidi control before LF retains its original source slot', [0x20, 0x202a, 0x0a], [[WS, false], [0x202a, true], [WS, true]]),
  ok('Bidi control after LF does not restart a space run', [0x0a, 0x202c, 0x20], [[WS, true], [0x202c, true], [WS, false]]),
  ok('All twelve bidi controls stay literal and kept', [...bidiControls], bidiControls.map(scalar => [scalar, true] as const)),
  ok('Every bidi control is transparent to an LF override', [0x20, ...bidiControls, 0x0a, 0x09], [[WS, false], ...bidiControls.map(scalar => [scalar, true] as const), [WS, true], [WS, false]]),
  ok('Non-bidi range neighbors terminate runs', [0x061b, 0x20, 0x061c, 0x09, 0x2010, 0x20, 0x2066, 0x09, 0x206a, 0x20], [[0x061b, true], [WS, true], [0x061c, true], [WS, false], [0x2010, true], [WS, true], [0x2066, true], [WS, false], [0x206a, true], [WS, true]]),
  ok('ZWJ is not a transparent bidi control', [0x20, 0x200d, 0x09], [[WS, true], [0x200d, true], [WS, true]]),
  ok('A letter terminates a run even before bidi controls', [0x20, 0x41, 0x200e, 0x09], [[WS, true], [0x41, true], [0x200e, true], [WS, true]]),
  ok('Word neighbors retain every collapsed source position', u('a \t b'), [[0x61, true], [WS, true], [WS, false], [WS, false], [0x62, true]]),
  ok('CJK neighbors use the explicit line-feed-to-space policy', [0x4e2d, 0x0a, 0x6587], [[0x4e2d, true], [WS, true], [0x6587, true]]),
  ok('NBSP remains literal and terminates whitespace runs', [0x20, 0x00a0, 0x09], [[WS, true], [0x00a0, true], [WS, true]]),
  ok('EM SPACE remains literal outside the four-scalar set', [0x2003, 0x20], [[0x2003, true], [WS, true]]),
  ok('NEL and Unicode line separators remain literal', [0x0085, 0x2028, 0x2029], [[0x0085, true], [0x2028, true], [0x2029, true]]),
  ok('Soft hyphen remains literal for later addressability rules', [0x00ad, 0x20, 0x00ad], [[0x00ad, true], [WS, true], [0x00ad, true]]),
  ok('Emoji ZWJ sequence remains unchanged', [0x1f469, 0x200d, 0x1f4bb], [[0x1f469, true], [0x200d, true], [0x1f4bb, true]]),
  ok('NUL and noncharacters remain literal scalars', [0, 0xfffe, 0xffff, 0xfdd0], [[0, true], [0xfffe, true], [0xffff, true], [0xfdd0, true]]),
  bad('Surrogate scalar rejects after full reservation', [0x41, 0xd800], {}, 3, [3]),
  bad('Scalar above U+10FFFF rejects after full reservation', [0x41, 0x110000], {}, 3, [3]),
  bad('Maximum uint32 rejects without truncation', [0xffffffff], {}, 2, [2]),
  bad('Malformed final scalar retains the complete charge', [0x20, 0x0a, 0x110000], {}, 4, [4]),
  ok('Shorter supplied span ignores a malformed tail', [0x41, 0xd800], [[0x41, true]], { size: 1 }),
  repeated('Maximum alternating input keeps all independent runs', [0x20, 0x41], SCALAR_LIMIT, [[WS, true], [0x41, true], [WS, true], [0x41, true], [WS, true], [0x41, true], [WS, true], [0x41, true]], { scalarSum: 0x20 * 32_768 + 0x41 * 32_768, keptCount: SCALAR_LIMIT, keptIndexSum: 2_147_450_880 }),
  repeated('Maximum all-space run keeps only source index zero', [0x20], SCALAR_LIMIT, [[WS, true], [WS, false], [WS, false], [WS, false], [WS, false], [WS, false], [WS, false], [WS, false]], { scalarSum: WS * SCALAR_LIMIT, keptCount: 1, keptIndexSum: 0 }),
  ok('Null empty input accepts the exact base budget', [], [], { forceNull: true, budget: 1 }),
  bad('Initial work at limit denies empty base reservation', [], { forceNull: true, initialWork: WORK_LIMIT, budget: WORK_LIMIT }, WORK_LIMIT, [1]),
  ok('Other bidi-range boundaries remain ordinary characters', [0x20, 0x2029, 0x09, 0x20, 0x202f, 0x09, 0x20, 0x2065, 0x09], [[WS, true], [0x2029, true], [WS, true], [WS, false], [0x202f, true], [WS, true], [WS, false], [0x2065, true], [WS, true]]),
  repeated('Maximum LF run keeps the first LF source slot', [0x0a], SCALAR_LIMIT, [[WS, true], [WS, false], [WS, false], [WS, false], [WS, false], [WS, false], [WS, false], [WS, false]], { scalarSum: WS * SCALAR_LIMIT, keptCount: 1, keptIndexSum: 0 }),
  bad('Low-surrogate scalar also rejects after full reservation', [0xdfff], {}, 2, [2]),
  ok('Surrogate-adjacent and maximum valid scalars stay literal', [0xd7ff, 0xe000, 0x10ffff], [[0xd7ff, true], [0xe000, true], [0x10ffff, true]]),
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Text-space fixture output exceeded its limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Text-space fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG text-space Phase I preserves scalar slots while collapsing normal whitespace', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const input = `${vectors.map(item => JSON.stringify({ name: item.name, scalars: item.scalars, ...(item.repeat === undefined ? {} : { repeat: item.repeat }), size: item.size ?? item.repeat ?? item.scalars.length, forceNull: item.forceNull ?? false, noReserve: item.noReserve ?? false, initialWork: item.initialWork ?? 0, budget: item.budget ?? WORK_LIMIT, includeTokens: item.expected.tokens !== undefined })).join('\n')}\n`
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-text-space-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'text-space.mm'), binary = join(root, 'text-space')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 30_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation-only text-space reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length)
    const failures: unknown[] = []
    vectors.forEach((item, index) => {
      try {
        const row = actual[index]!, expected = item.expected
        assert.equal(row.name, item.name)
        assert.equal(row.matched, expected.matched, `${item.name}: optional result`)
        assert.equal(row.count, expected.count, `${item.name}: output token count`)
        assert.deepEqual(row.calls, expected.calls, `${item.name}: one full-span reservation`)
        assert.equal(row.work, expected.work, `${item.name}: retained work after success or rejection`)
        if (expected.tokens !== undefined) assert.deepEqual(row.tokens, expected.tokens, `${item.name}: complete scalar/kept sequence`)
        else if (expected.matched) {
          assert.deepEqual(row.prefix, expected.prefix, `${item.name}: output prefix`)
          assert.deepEqual(row.suffix, expected.suffix, `${item.name}: output suffix`)
          assert.equal(row.scalarSum, expected.scalarSum, `${item.name}: all output scalars contribute`)
          assert.equal(row.keptCount, expected.keptCount, `${item.name}: all kept markers contribute`)
          assert.equal(row.keptIndexSum, expected.keptIndexSum, `${item.name}: kept output positions contribute`)
        } else {
          assert.equal(row.tokens, null)
          assert.equal(row.prefix, null)
          assert.equal(row.suffix, null)
          assert.equal(row.scalarSum, null)
          assert.equal(row.keptCount, null)
          assert.equal(row.keptIndexSum, null)
        }
      } catch (cause) { failures.push(new Error(item.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} text-space vectors failed`)
    t.diagnostic(`${vectors.length} synthetic scalar-vector cases; strict four-scalar whitespace policy only, with no font APIs, shaping, drawing, module use, or browser-parity claim`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
