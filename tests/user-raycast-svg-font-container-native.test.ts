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
#include "user-raycast-menu-svg-font-container.h"
#include <cstdint>
#include <functional>
#include <iostream>
#include <optional>
#include <string>
#include <vector>
using namespace UserRaycastMenuSVGFontContainer;
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    std::vector<uint8_t> bytes;
    for (NSNumber *value in row[@"bytes"]) bytes.push_back(uint8_t(value.unsignedCharValue));
    size_t inputSize=row[@"size"] ? size_t([row[@"size"] unsignedLongLongValue]) : bytes.size();
    if (inputSize>bytes.size()) bytes.resize(inputSize,0);
    const uint8_t *input=[row[@"forceNull"] boolValue] ? nullptr : bytes.data();
    size_t initial=row[@"initialWork"] ? size_t([row[@"initialWork"] unsignedLongLongValue]) : 0;
    size_t work=initial;
    size_t budget=row[@"budget"] ? size_t([row[@"budget"] unsignedLongLongValue]) : 8192;
    size_t callbackCap=8192+initial;
    bool failed=false;
    NSMutableArray *calls=[NSMutableArray array];
    std::function<bool(size_t)> reserve=[&](size_t amount) {
      if (failed) return false;
      if (calls.count>=callbackCap) { failed=true; return false; }
      [calls addObject:@(amount)];
      if (work>budget || amount>budget-work) { failed=true; return false; }
      work+=amount;
      return true;
    };
    if ([row[@"noReserve"] boolValue]) reserve=nullptr;
    auto result=inspect(input,inputSize,reserve);
    NSDictionary *output=@{
      @"name":row[@"name"] ?: NSNull.null,
      @"matched":@(result.has_value()),
      @"fontCount":result ? @(*result) : (id)NSNull.null,
      @"work":@(work),
      @"calls":calls
    };
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Expected = Readonly<{ matched: boolean; fontCount: number | null; work: number; calls: readonly number[] }>
type Vector = Readonly<{ name: string; bytes: readonly number[]; size?: number; forceNull?: boolean; noReserve?: boolean; initialWork?: number; budget?: number; expected: Expected }>
type Observation = Readonly<{ name: string; matched: boolean; fontCount: number | null; work: number; calls: readonly number[] }>

const LIMIT = 32 * 1024 * 1024
const be16 = (bytes: number[], offset: number, value: number): void => {
  bytes[offset] = (value >>> 8) & 0xff
  bytes[offset + 1] = value & 0xff
}
const be32 = (bytes: number[], offset: number, value: number): void => {
  bytes[offset] = (value >>> 24) & 0xff
  bytes[offset + 1] = (value >>> 16) & 0xff
  bytes[offset + 2] = (value >>> 8) & 0xff
  bytes[offset + 3] = value & 0xff
}
const tag = (text: string): number => [...text].reduce((value, char) => (value * 256 + char.charCodeAt(0)) >>> 0, 0)
type RecordSpec = Readonly<{ offset?: number; length?: number; tag?: number; checksum?: number }>
type Sfnt = Readonly<{ bytes: number[]; count: number }>
const sfnt = (count = 1, specs: readonly RecordSpec[] = [], options: { flavor?: number; directorySize?: number; truncate?: number } = {}): Sfnt => {
  const size = options.directorySize ?? 12 + count * 16
  const bytes = Array.from({ length: Math.max(0, size) }, () => 0)
  if (bytes.length >= 4) be32(bytes, 0, options.flavor ?? 0x00010000)
  if (bytes.length >= 6) be16(bytes, 4, count)
  for (let index = 0; index < Math.min(count, specs.length); index++) {
    const spec = specs[index]!
    const at = 12 + index * 16
    if (at + 16 > bytes.length) break
    be32(bytes, at, spec.tag ?? tag('data'))
    be32(bytes, at + 4, spec.checksum ?? 0)
    be32(bytes, at + 8, spec.offset ?? size)
    be32(bytes, at + 12, spec.length ?? 0)
  }
  if (options.truncate !== undefined) bytes.length = options.truncate
  return { bytes, count }
}

type FaceSpec = Readonly<{ bytes: readonly number[]; count: number }>
type TtcOptions = Readonly<{
  version?: number
  declaredCount?: number
  faceOffsets?: readonly number[]
  dsig?: readonly [number, number, number]
  appendBytes?: readonly number[]
}>
const ttc = (faces: readonly FaceSpec[], options: TtcOptions = {}): number[] => {
  const version = options.version ?? 0x00010000
  const count = options.declaredCount ?? faces.length
  const headerBytes = 12 + 4 * count + (version === 0x00020000 ? 12 : 0)
  const offsets: number[] = []
  let cursor = (headerBytes + 3) & ~3
  for (const face of faces) { offsets.push(cursor); cursor = (cursor + face.bytes.length + 3) & ~3 }
  const bytes = Array.from({ length: cursor + (options.appendBytes?.length ?? 0) }, () => 0)
  if (bytes.length >= 12) {
    be32(bytes, 0, tag('ttcf')); be32(bytes, 4, version); be32(bytes, 8, count)
  }
  for (let index = 0; index < count && 12 + 4 * (index + 1) <= bytes.length; index++) {
    be32(bytes, 12 + index * 4, options.faceOffsets?.[index] ?? offsets[index] ?? 0)
  }
  if (version === 0x00020000 && 12 + 4 * count + 12 <= bytes.length) {
    const [dsigTag, dsigLength, dsigOffset] = options.dsig ?? [0, 0, 0]
    const at = 12 + 4 * count
    be32(bytes, at, dsigTag); be32(bytes, at + 4, dsigLength); be32(bytes, at + 8, dsigOffset)
  }
  faces.forEach((face, index) => {
    const at = offsets[index]!
    for (let byte = 0; byte < face.bytes.length && at + byte < bytes.length; byte++) bytes[at + byte] = face.bytes[byte]!
  })
  if (options.appendBytes) bytes.splice(cursor, options.appendBytes.length, ...options.appendBytes)
  return bytes
}

const vector = (name: string, bytes: readonly number[], expected: Expected, options: Omit<Vector, 'name' | 'bytes' | 'expected'> = {}): Vector => ({ name, bytes, expected, ...options })
const accepted = (name: string, bytes: readonly number[], fontCount: number, calls: readonly number[], options: Omit<Vector, 'name' | 'bytes' | 'expected'> = {}): Vector => {
  const initialWork = options.initialWork ?? 0
  return vector(name, bytes, { matched: true, fontCount, calls, work: initialWork + calls.reduce((sum, cost) => sum + cost, 0) }, options)
}
const rejected = (name: string, bytes: readonly number[], calls: readonly number[] = [], work = 0, options: Omit<Vector, 'name' | 'bytes' | 'expected'> = {}): Vector =>
  vector(name, bytes, { matched: false, fontCount: null, calls, work }, options)
const tableSpecs = (count: number, make: (index: number) => RecordSpec = () => ({})): RecordSpec[] => Array.from({ length: count }, (_, index) => make(index))
const single = (count = 1, specs: readonly RecordSpec[] = [], options: { flavor?: number; directorySize?: number; truncate?: number } = {}): number[] => sfnt(count, specs, options).bytes
const face = (count = 1, specs: readonly RecordSpec[] = []): FaceSpec => sfnt(count, specs)
const v1face = face(1)
const v2face = face(1)

const vectors: readonly Vector[] = [
  accepted('SFNT 1.0 directory is accepted', single(), 1, [1, 1, 1]),
  accepted('OTTO CFF directory is accepted', single(1, [], { flavor: tag('OTTO') }), 1, [1, 1, 1]),
  accepted('true outline directory is accepted', single(1, [], { flavor: tag('true') }), 1, [1, 1, 1]),
  rejected('Unsupported SFNT flavor is rejected after the initial reservation', single(0, [], { flavor: tag('typ1') }), [1], 1),
  rejected('Null input is rejected without a callback', single(), [], 0, { forceNull: true }),
  rejected('A zero-size input is rejected before callbacks', single(), [], 0, { size: 0 }),
  rejected('An eleven-byte directory view is rejected before callbacks', single(), [], 0, { size: 11 }),
  accepted('A valid single-table SFNT padded to the 32 MiB limit is accepted', single(), 1, [1, 1, 1], { size: LIMIT }),
  rejected('Input above 32 MiB is rejected before callbacks', single(), [], 0, { size: LIMIT + 1 }),
  accepted('A one-table directory reserves one table record', single(1, [{}]), 1, [1, 1, 1]),
  accepted('All 4096 table records fit their per-font limit', single(4096, tableSpecs(4096)), 1, [1, 1, 4096]),
  rejected('A zero-table-count font directory is malformed', single(0, [], { directorySize: 12 }), [1, 1], 2),
  rejected('A 4097-table font directory is over the per-font cap', single(4097, [], { directorySize: 12 }), [1, 1], 2),
  rejected('A table directory truncated one byte before its declared end is invalid', single(1, [], { directorySize: 27 }), [1, 1], 2),
  accepted('Unknown table tags and checksums are treated as opaque record bytes', single(1, [{ tag: 0xffffffff, checksum: 0xdeadbeef }]), 1, [1, 1, 1]),
  accepted('Duplicate overlapping table spans are allowed', single(2, [{ offset: 12, length: 8 }, { offset: 16, length: 4 }]), 1, [1, 1, 2]),
  accepted('Zero-length table span may end exactly at the whole-file boundary', single(1, [{ offset: 28, length: 0 }]), 1, [1, 1, 1]),
  rejected('Zero-length table span beyond the whole-file boundary is invalid', single(1, [{ offset: 29, length: 0 }]), [1, 1, 1], 3),
  rejected('Table span extending beyond the whole file is invalid', single(1, [{ offset: 28, length: 1 }]), [1, 1, 1], 3),
  rejected('Table record offset plus length overflow is invalid', single(1, [{ offset: 0xfffffffe, length: 2 }]), [1, 1, 1], 3),
  accepted('SFNT ignores unrelated trailing bytes', [...single(), 9, 8, 7], 1, [1, 1, 1]),
  accepted('TTC version 1 with a single SFNT face is accepted', ttc([v1face]), 1, [1, 1, 1]),
  accepted('TTC version 1 preserves two face directories', ttc([v1face, face(1, [{}])]), 2, [1, 2, 2]),
  accepted('TTC version 2 permits an all-zero DSIG tuple', ttc([v2face], { version: 0x00020000 }), 1, [1, 1, 1]),
  accepted('TTC version 2 permits a bounded DSIG record', ttc([v2face], { version: 0x00020000, dsig: [tag('DSIG'), 4, 20] }), 1, [1, 1, 1]),
  accepted('TTC maximum 256 faces is accepted', ttc(Array.from({ length: 256 }, () => v1face)), 256, [1, 256, 256]),
  rejected('Unsupported TTC version is rejected after initial reservation', ttc([v1face], { version: 0x00030000 }), [1], 1),
  rejected('TTC with zero faces is invalid', ttc([], { declaredCount: 0 }), [1], 1),
  rejected('TTC with 257 faces is invalid', ttc([v1face], { declaredCount: 257 }), [1], 1),
  rejected('Truncated TTC header is rejected before face reservation', ttc([v1face]).slice(0, 15), [1], 1),
  rejected('TTC face offset outside the whole file is invalid after face cost', ttc([v1face], { faceOffsets: [0xfffffff0] }), [1, 1], 2),
  rejected('TTC face offset must be four-byte aligned', ttc([v1face], { faceOffsets: [13] }), [1, 1], 2),
  rejected('TTC face offset must point at an accepted SFNT flavor', ttc([v1face], { faceOffsets: [0] }), [1, 1], 2),
  rejected('Malformed second TTC face header retains the face reservation', ttc([v1face, { bytes: [0, 1, 0], count: 0 }]), [1, 2], 3),
  rejected('TTC version two rejects a DSIG tag without a valid span', ttc([v2face], { version: 0x00020000, dsig: [tag('DSIG'), 4, 0xfffffff0] }), [1], 1),
  rejected('TTC version two rejects a non-DSIG nonzero tuple', ttc([v2face], { version: 0x00020000, dsig: [tag('NOPE'), 4, 20] }), [1], 1),
  rejected('TTC version two rejects DSIG with zero length', ttc([v2face], { version: 0x00020000, dsig: [tag('DSIG'), 0, 20] }), [1], 1),
  rejected('TTC version two rejects partial zero DSIG fields', ttc([v2face], { version: 0x00020000, dsig: [0, 0, 20] }), [1], 1),
  accepted('TTC aggregate table cost may exactly reach 8192', ttc([face(4094, tableSpecs(4094)), face(4095, tableSpecs(4095))]), 2, [1, 2, 8189]),
  rejected('TTC aggregate cost 8193 exceeds the local cap before table reservation', ttc([face(4095, tableSpecs(4095)), face(4095, tableSpecs(4095))]), [1, 2], 3, { budget: 16384 }),
  rejected('Header reservation denial stops before reading the SFNT header', single(), [1], 0, { budget: 0 }),
  rejected('Face-count reservation denial stops before TTC offsets', ttc([v1face]), [1, 1], 1, { budget: 1 }),
  rejected('Table reservation denial stops before table records', single(2, [{}, {}]), [1, 1, 2], 2, { budget: 2 }),
  rejected('Initial work exactly at the ceiling denies the first reservation', single(), [1], 8192, { initialWork: 8192, budget: 8192 }),
  rejected('One remaining unit retains header work then denies face work', single(), [1, 1], 8192, { initialWork: 8191, budget: 8192 }),
  rejected('Invalid SFNT header retains only its successful initial work', single(0, [], { flavor: 0 }), [1], 1),
  rejected('Bad SFNT directory bounds retain header and face costs', single(1, [], { directorySize: 20 }), [1, 1], 2),
  rejected('Invalid trailing table span retains all reserved table work', single(2, [{}, { offset: 0xffffffff, length: 1 }]), [1, 1, 2], 4),
  rejected('Invalid TTC tail face retains the shared face reservation', ttc([v1face, { bytes: [0, 0, 0, 0], count: 0 }]), [1, 2], 3),
  accepted('A DSIG span may terminate exactly at end of file', ttc([v2face], { version: 0x00020000, dsig: [tag('DSIG'), 4, 52] }), 1, [1, 1, 1]),
  rejected('Missing reservation callback is rejected without reading metadata', single(), [], 0, { noReserve: true }),
  accepted('One table fits the exact remaining shared budget', single(), 1, [1, 1, 1], { initialWork: 8189 }),
  rejected('A denied last unit retains only header and face charges', single(), [1, 1, 1], 8191, { initialWork: 8189, budget: 8191 }),
  rejected('Huge table length is checked by subtraction without unsigned overflow', single(1, [{ offset: 4, length: 0xffffffff }]), [1, 1, 1], 3),
  rejected('Truncated version-two DSIG header fails before face reservation', ttc([v2face], { version: 0x00020000 }).slice(0, 27), [1], 1),
  accepted('TTC faces may share a table at a whole-file-relative offset', ttc([face(1, [{ offset: 76, length: 4 }]), face(1, [{ offset: 76, length: 4 }])], { appendBytes: [1, 2, 3, 4] }), 2, [1, 2, 2]),
  rejected('A bad final TTC table retains all shared record charges', ttc([v1face, face(1, [{ offset: 0xffffffff, length: 1 }])]), [1, 2, 2], 5),
  accepted('Record ordering and duplicate tags do not require semantic validation', single(2, [{ tag: tag('ZZZZ') }, { tag: tag('ZZZZ') }]), 1, [1, 1, 2]),
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Font-container fixture output exceeded its limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Font-container fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG font container inspection validates bounded SFNT and TTC directories without font APIs', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const input = `${vectors.map(item => JSON.stringify({ name: item.name, bytes: item.bytes, size: item.size ?? item.bytes.length, forceNull: item.forceNull ?? false, noReserve: item.noReserve ?? false, initialWork: item.initialWork ?? 0, budget: item.budget ?? 8192 })).join('\n')}\n`
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-font-container-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'font-container.mm'), binary = join(root, 'font-container')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 30_000, 3 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation-only SFNT/TTC reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length)
    const failures: unknown[] = []
    vectors.forEach((item, index) => {
      try {
        const row = actual[index]!
        assert.equal(row.name, item.name)
        assert.equal(row.matched, item.expected.matched, `${item.name}: optional result`)
        assert.equal(row.fontCount, item.expected.fontCount, `${item.name}: face count`)
        assert.deepEqual(row.calls, item.expected.calls, `${item.name}: reserve callback calls`)
        assert.equal(row.work, item.expected.work, `${item.name}: successful reservation total`)
      } catch (cause) { failures.push(new Error(item.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} font-container vectors failed`)
    t.diagnostic(`${vectors.length} synthetic SFNT/TTC vectors; bounded byte metadata only, without AppKit, CoreText, font lookup, file reads, shaping, drawing or module use`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
