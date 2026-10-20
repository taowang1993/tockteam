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
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    if ([row[@"operation"] isEqual:@"weight"]) {
      id sourceValue=row[@"value"];
      double value=sourceValue ? [sourceValue doubleValue] : 0.0;
      if ([sourceValue isKindOfClass:NSString.class]) {
        if ([sourceValue isEqual:@"NaN"]) value=std::numeric_limits<double>::quiet_NaN();
        else if ([sourceValue isEqual:@"Infinity"]) value=std::numeric_limits<double>::infinity();
        else if ([sourceValue isEqual:@"-Infinity"]) value=-std::numeric_limits<double>::infinity();
      }
      WeightConvention convention;
      if ([row[@"convention"] isEqual:@"OpenType"]) convention=WeightConvention::OpenType;
      else if ([row[@"convention"] isEqual:@"AppleLegacy"]) convention=WeightConvention::AppleLegacy;
      else convention=static_cast<WeightConvention>(99);
      auto result=UserRaycastMenuSVGFontFace::declaredWeight(value,convention);
      NSDictionary *output=@{@"name":row[@"name"] ?: NSNull.null,@"operation":@"weight",@"matched":@(result.has_value()),@"weight":result ? @(*result) : (id)NSNull.null};
      NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
      if (!encoded) { std::cout << "null\n"; continue; }
      std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
      continue;
    }
    NSArray *source=row[@"bytes"];
    std::vector<uint8_t> bytes; bytes.reserve(source.count);
    for (NSNumber *value in source) bytes.push_back(uint8_t(value.unsignedCharValue));
    const uint8_t *input=[row[@"forceNull"] boolValue] ? nullptr : bytes.data();
    auto result=UserRaycastMenuSVGFontFace::os2(input,bytes.size());
    NSDictionary *output=@{
      @"name":row[@"name"] ?: NSNull.null,
      @"matched":@(result.has_value()),
      @"weight":result ? @(result->weight) : NSNull.null,
      @"width":result ? @(result->width) : NSNull.null,
      @"italic":result ? @(result->italic) : NSNull.null,
      @"oblique":result ? @(result->oblique) : NSNull.null
    };
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Traits = Readonly<{ weight: number; width: number; italic: boolean; oblique: boolean }>
type Expected = Readonly<{ traits: Traits | null }>
type Vector = Readonly<{ name: string; bytes: readonly number[]; forceNull?: boolean; expected: Expected }>
type Observation = Readonly<{ name: string; matched: boolean; weight: number | null; width: number | null; italic: boolean | null; oblique: boolean | null }>
type ScalarVector = Readonly<{ name: string; value: number | 'NaN' | 'Infinity' | '-Infinity'; convention: 'OpenType' | 'AppleLegacy' | 'Invalid'; expected: number | null }>
type ScalarObservation = Readonly<{ name: string; operation: 'weight'; matched: boolean; weight: number | null }>

const minimumLength = [68, 86, 96, 96, 96, 100] as const
const widthPercent = [50, 62.5, 75, 87.5, 100, 112.5, 125, 150, 200] as const
const be16 = (bytes: number[], offset: number, value: number): void => {
  bytes[offset] = (value >>> 8) & 0xff
  bytes[offset + 1] = value & 0xff
}
const fakeOS2 = (version: number, size: number = minimumLength[version] ?? 100, weight = 400, widthClass = 5, selection = 0): number[] => {
  const bytes = Array.from({ length: size }, () => 0)
  if (size >= 2) be16(bytes, 0, version)
  if (size >= 8) { be16(bytes, 4, weight); be16(bytes, 6, widthClass) }
  if (size >= 64) be16(bytes, 62, selection)
  return bytes
}
const good = (name: string, bytes: readonly number[], traits: Traits): Vector => ({ name, bytes, expected: { traits } })
const bad = (name: string, bytes: readonly number[], forceNull = false): Vector => ({ name, bytes, ...(forceNull ? { forceNull: true } : {}), expected: { traits: null } })
const traits = (weight: number, widthClass = 5, selection = 0): Traits => ({ weight, width: widthPercent[widthClass - 1]!, italic: (selection & 1) !== 0, oblique: false })

const appleLegacyWeights = [100, 200, 300, 350, 400, 600, 700, 800, 900] as const
const scalarVectors: readonly ScalarVector[] = [
  ...Array.from({ length: 9 }, (_, index) => ({ name: `OpenType weight ${index + 1} stays unchanged`, value: index + 1, convention: 'OpenType' as const, expected: index + 1 })),
  ...[10, 400, 999, 1000].map(value => ({ name: `OpenType weight ${value} stays unchanged`, value, convention: 'OpenType' as const, expected: value })),
  ...appleLegacyWeights.map((expected, index) => ({ name: `Apple legacy weight ${index + 1} maps to ${expected}`, value: index + 1, convention: 'AppleLegacy' as const, expected })),
  { name: 'OpenType zero is rejected', value: 0, convention: 'OpenType', expected: null },
  { name: 'OpenType negative weight is rejected', value: -1, convention: 'OpenType', expected: null },
  { name: 'OpenType weight above one thousand is rejected', value: 1001, convention: 'OpenType', expected: null },
  { name: 'OpenType fractional weight is rejected', value: 400.5, convention: 'OpenType', expected: null },
  { name: 'OpenType NaN is rejected', value: 'NaN', convention: 'OpenType', expected: null },
  { name: 'OpenType positive infinity is rejected', value: 'Infinity', convention: 'OpenType', expected: null },
  { name: 'OpenType negative infinity is rejected', value: '-Infinity', convention: 'OpenType', expected: null },
  { name: 'Apple legacy zero is rejected', value: 0, convention: 'AppleLegacy', expected: null },
  { name: 'Apple legacy weight above nine is rejected', value: 10, convention: 'AppleLegacy', expected: null },
  { name: 'Apple legacy fractional weight is rejected', value: 5.5, convention: 'AppleLegacy', expected: null },
  { name: 'Apple legacy NaN is rejected', value: 'NaN', convention: 'AppleLegacy', expected: null },
  { name: 'Apple legacy positive infinity is rejected', value: 'Infinity', convention: 'AppleLegacy', expected: null },
  { name: 'Apple legacy negative infinity is rejected', value: '-Infinity', convention: 'AppleLegacy', expected: null },
  { name: 'Apple legacy negative weight is rejected', value: -1, convention: 'AppleLegacy', expected: null },
  { name: 'A fractional endpoint immediately above one stays invalid', value: 1.0000000000000002, convention: 'OpenType', expected: null },
  { name: 'A fractional endpoint immediately below one thousand stays invalid', value: 999.9999999999999, convention: 'OpenType', expected: null },
  { name: 'Invalid convention is rejected for a legacy-looking value', value: 5, convention: 'Invalid', expected: null },
  { name: 'Invalid convention is rejected for an OpenType-looking value', value: 400, convention: 'Invalid', expected: null },
]

const vectors: readonly Vector[] = [
  ...minimumLength.map((length, version) => good(`version ${version} accepts its documented minimum layout`, fakeOS2(version, length, 400 + version, 5), traits(400 + version))),
  bad('unknown version is rejected', fakeOS2(6, 100)),
  ...minimumLength.map((length, version) => bad(`version ${version} rejects a one-byte-short layout`, fakeOS2(version, length - 1, 500, 7, 1))),
  bad('zero-byte header is rejected', []),
  bad('one-byte header is rejected', [0]),
  bad('zero OS/2 weight is rejected', fakeOS2(5, 100, 0, 5)),
  good('minimum OS/2 weight one is accepted', fakeOS2(5, 100, 1, 5), traits(1)),
  good('maximum OS/2 weight one thousand is accepted', fakeOS2(5, 100, 1000, 5), traits(1000)),
  bad('OS/2 weight above one thousand is rejected', fakeOS2(5, 100, 1001, 5)),
  ...widthPercent.map((width, index) => good(`width class ${index + 1} maps to ${width} percent`, fakeOS2(5, 100, 400, index + 1), { weight: 400, width, italic: false, oblique: false })),
  bad('width class zero is rejected', fakeOS2(5, 100, 400, 0)),
  bad('width class ten is rejected', fakeOS2(5, 100, 400, 10)),
  good('italic selection bit is recognized in version zero', fakeOS2(0, 78, 400, 5, 1), traits(400, 5, 1)),
  good('oblique selection bit is recognized in version four', fakeOS2(4, 96, 400, 5, 1 << 9), { weight: 400, width: 100, italic: false, oblique: true }),
  good('italic and oblique selection bits can both be present', fakeOS2(5, 100, 400, 5, (1 << 0) | (1 << 9)), { weight: 400, width: 100, italic: true, oblique: true }),
  good('version three ignores its reserved oblique selection bit', fakeOS2(3, 96, 400, 5, 1 << 9), traits(400)),
  good('version four ignores unrelated reserved selection bits', fakeOS2(4, 96, 400, 5, (1 << 8) | (1 << 10) | (1 << 15)), traits(400)),
  good('version five ignores unrelated selection bits', fakeOS2(5, 100, 400, 5, (1 << 1) | (1 << 8) | (1 << 15)), traits(400)),
  good('extra bytes after a supported layout are allowed', fakeOS2(2, 128, 525, 8, 1), { weight: 525, width: 150, italic: true, oblique: false }),
  good('maximum table size is accepted', fakeOS2(5, 65_536, 700, 9, 1), { weight: 700, width: 200, italic: true, oblique: false }),
  bad('table one byte above the maximum size is rejected', fakeOS2(5, 65_537, 400, 5)),
  bad('null table pointer with a nonzero size is rejected', fakeOS2(5, 100, 400, 5), true),
  good('legacy Apple version zero accepts the fields through its 68-byte layout', fakeOS2(0, 68, 400, 7, (1 << 0) | (1 << 9)), { weight: 400, width: 125, italic: true, oblique: false }),
  good('version zero accepts padding after the legacy fields without reading newer fields', fakeOS2(0, 69, 401, 3, 1), { weight: 401, width: 75, italic: true, oblique: false }),
  good('legacy table weights remain declared data for later platform normalization', fakeOS2(0, 68, 5, 5), traits(5)),
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Font-table fixture output exceeded its limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Font-table fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG font table metadata accepts supported OS/2 layouts without font APIs', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const input = `${[...vectors.map(vector => JSON.stringify({ name: vector.name, bytes: vector.bytes, forceNull: vector.forceNull ?? false })), ...scalarVectors.map(vector => JSON.stringify({ name: vector.name, operation: 'weight', value: vector.value, convention: vector.convention }))].join('\n')}\n`
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-font-table-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'font-table.mm'), binary = join(root, 'font-table')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 30_000, 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation font-table reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation | ScalarObservation)
    assert.equal(actual.length, vectors.length + scalarVectors.length)
    const failures: unknown[] = []
    vectors.forEach((vector, index) => {
      try {
        const row = actual[index]
        assert.ok(row && 'width' in row, `${vector.name}: byte-table observation`)
        const expected = vector.expected.traits
        assert.equal(row.name, vector.name)
        assert.equal(row.matched, expected !== null, `${vector.name}: parse result`)
        assert.equal(row.weight, expected?.weight ?? null, `${vector.name}: weight`)
        assert.equal(row.width, expected?.width ?? null, `${vector.name}: width`)
        assert.equal(row.italic, expected?.italic ?? null, `${vector.name}: italic bit`)
        assert.equal(row.oblique, expected?.oblique ?? null, `${vector.name}: oblique bit`)
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    scalarVectors.forEach((vector, offset) => {
      const index = vectors.length + offset
      try {
        const row = actual[index]
        assert.ok(row && 'operation' in row, `${vector.name}: scalar observation`)
        assert.equal(row.name, vector.name)
        assert.equal(row.operation, 'weight')
        assert.equal(row.matched, vector.expected !== null, `${vector.name}: scalar result`)
        assert.equal(row.weight, vector.expected, `${vector.name}: declared weight`)
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} OS/2 metadata vectors failed`)
    t.diagnostic(`${vectors.length} synthetic byte-table vectors and ${scalarVectors.length} scalar weight-convention vectors through the Foundation-only helper; no native font lookup, shaping, or drawing APIs`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
