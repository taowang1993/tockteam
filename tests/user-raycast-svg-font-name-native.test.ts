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
#include "user-raycast-menu-svg-font-name.h"
#include <cstdint>
#include <iostream>
#include <string>
#include <vector>

int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    NSArray *source=row[@"bytes"];
    std::vector<uint8_t> bytes; bytes.reserve(source.count);
    for (NSNumber *value in source) bytes.push_back(uint8_t(value.unsignedCharValue));
    const uint8_t *input=[row[@"forceNull"] boolValue] ? nullptr : bytes.data();
    size_t work=[row[@"work"] unsignedLongLongValue];
    auto result=UserRaycastMenuSVGFontName::read(input,bytes.size(),work);
    NSMutableArray *names=[NSMutableArray array];
    if (result) for (const auto& name:*result) {
      // Keep the bytes observable without a second string decoder treating
      // a leading U+FEFF as an external UTF-8 byte-order mark.
      NSMutableString *hex=[NSMutableString stringWithCapacity:name.key.size()*2];
      for (unsigned char byte:name.key) [hex appendFormat:@"%02x",unsigned(byte)];
      [names addObject:@{@"id":@(name.id),@"keyHex":hex}];
    }
    NSDictionary *output=@{
      @"name":row[@"name"] ?: NSNull.null,
      @"matched":@(result.has_value()),
      @"names":result ? names : (id)NSNull.null,
      @"work":@(work)
    };
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Named = Readonly<{ id: number; key: string }>
type Expected = Readonly<{ names: readonly Named[] | null; work: number }>
type Record = Readonly<{ platform: number; encoding: number; language: number; id: number; bytes: readonly number[]; offset?: number }>
type Tag = Readonly<{ bytes: readonly number[]; offset?: number }>
type Vector = Readonly<{ name: string; bytes: readonly number[]; work: number; expected: Expected; forceNull?: boolean }>
type Observation = Readonly<{ name: string; matched: boolean; names: readonly Readonly<{ id: number; keyHex: string }>[] | null; work: number }>
type Build = Readonly<{ format?: number; tags?: readonly Tag[]; count?: number; tagCount?: number; storageOffset?: number; size?: number }>

const be16 = (bytes: number[], offset: number, value: number): void => {
  if (offset >= 0 && offset + 1 < bytes.length) {
    bytes[offset] = (value >>> 8) & 0xff
    bytes[offset + 1] = value & 0xff
  }
}
const utf16be = (text: string): number[] => {
  const bytes: number[] = []
  for (let index = 0; index < text.length; index++) {
    const unit = text.charCodeAt(index); bytes.push((unit >>> 8) & 0xff, unit & 0xff)
  }
  return bytes
}
const unicode = (text: string, options: Partial<Omit<Record, 'bytes'>> = {}): Record => ({ platform: 3, encoding: 1, language: 0x0409, id: 1, ...options, bytes: utf16be(text) })
const raw = (bytes: readonly number[], options: Partial<Omit<Record, 'bytes'>> = {}): Record => ({ platform: 3, encoding: 1, language: 0x0409, id: 1, ...options, bytes })

function table(records: readonly Record[], build: Build = {}): number[] {
  const format = build.format ?? 0
  const count = build.count ?? records.length
  const tags = build.tags ?? []
  const tagCount = format === 1 ? (build.tagCount ?? tags.length) : 0
  const metadataEnd = 6 + count * 12 + (format === 1 ? 2 + tagCount * 4 : 0)
  const storageOffset = build.storageOffset ?? metadataEnd
  let next = 0
  const locatedRecords = records.slice(0, count).map(record => {
    const offset = record.offset ?? next
    next = Math.max(next, offset + record.bytes.length)
    return { ...record, offset }
  })
  const locatedTags = tags.slice(0, tagCount).map(tag => {
    const offset = tag.offset ?? next
    next = Math.max(next, offset + tag.bytes.length)
    return { ...tag, offset }
  })
  const size = build.size ?? Math.max(6, metadataEnd, storageOffset + next)
  const bytes = Array.from({ length: size }, () => 0)
  be16(bytes, 0, format); be16(bytes, 2, count); be16(bytes, 4, storageOffset)
  for (let index = 0; index < locatedRecords.length; index++) {
    const record = locatedRecords[index]!, offset = 6 + index * 12
    be16(bytes, offset, record.platform); be16(bytes, offset + 2, record.encoding)
    be16(bytes, offset + 4, record.language); be16(bytes, offset + 6, record.id)
    be16(bytes, offset + 8, record.bytes.length); be16(bytes, offset + 10, record.offset)
    for (let byte = 0; byte < record.bytes.length; byte++) {
      const target = storageOffset + record.offset + byte
      if (target >= 0 && target < bytes.length) bytes[target] = record.bytes[byte]!
    }
  }
  if (format === 1) {
    const tagCountOffset = 6 + count * 12
    be16(bytes, tagCountOffset, tagCount)
    for (let index = 0; index < locatedTags.length; index++) {
      const tag = locatedTags[index]!, offset = tagCountOffset + 2 + index * 4
      be16(bytes, offset, tag.bytes.length); be16(bytes, offset + 2, tag.offset)
      for (let byte = 0; byte < tag.bytes.length; byte++) {
        const target = storageOffset + tag.offset + byte
        if (target >= 0 && target < bytes.length) bytes[target] = tag.bytes[byte]!
      }
    }
  }
  return bytes
}

const good = (name: string, records: readonly Record[], names: readonly Named[], build: Build = {}, work = 0, forceNull = false): Vector => {
  const bytes = table(records, build), tagCount = (build.format ?? 0) === 1 ? (build.tagCount ?? build.tags?.length ?? 0) : 0
  return { name, bytes, work, ...(forceNull ? { forceNull: true } : {}), expected: { names, work: work + records.length + tagCount } }
}
const goodTable = (name: string, bytes: readonly number[], names: readonly Named[], work = 0): Vector => ({ name, bytes, work, expected: { names, work } })
const bad = (name: string, records: readonly Record[], build: Build = {}, work = 0, forceNull = false): Vector => ({
  name, bytes: table(records, build), work, ...(forceNull ? { forceNull: true } : {}), expected: { names: null, work },
})
const badTable = (name: string, bytes: readonly number[], work = 0): Vector => ({ name, bytes, work, expected: { names: null, work } })
const tag = (bytes: readonly number[], offset?: number): Tag => ({ bytes, ...(offset === undefined ? {} : { offset }) })
const largeOverlappingName = Array.from({ length: 59_000 }, (_, index) => index % 2 ? 0x41 : 0)
const invalidIgnoredTail = table([unicode('Prefix'), raw([], { platform: 99, id: 4 })])
be16(invalidIgnoredTail, 6 + 12 + 8, 65_535)
be16(invalidIgnoredTail, 6 + 12 + 10, 65_535)

const vectors: readonly Vector[] = [
  good('one Windows Unicode family name decodes and folds to a literal key', [unicode('Example Sans')], [{ id: 1, key: 'example sans' }]),
  good('name IDs one sixteen and twenty-one remain distinct and ordered', [unicode('Body', { id: 1 }), unicode('Display', { id: 16 }), unicode('Legacy', { id: 21 })], [
    { id: 1, key: 'body' }, { id: 16, key: 'display' }, { id: 21, key: 'legacy' },
  ]),
  ...Array.from({ length: 5 }, (_, encoding) => good(`Unicode platform encoding ${encoding} decodes UTF-16BE`, [unicode('AÜ', { platform: 0, encoding })], [{ id: 1, key: 'aü' }])),
  ...[0, 1, 10].map(encoding => good(`Windows Unicode encoding ${encoding} decodes UTF-16BE`, [unicode('Serif', { encoding })], [{ id: 1, key: 'serif' }])),
  good('Mac Roman English name decodes an accent byte', [raw([0x8e, 0x6e, 0x67, 0x6c, 0x69, 0x73, 0x68], { platform: 1, encoding: 0, language: 0 })], [{ id: 1, key: 'énglish' }]),
  good('sharp s full case folding expands the family key', [unicode('Straße')], [{ id: 1, key: 'strasse' }]),
  good('canonical composition remains distinct after key folding', [unicode('Å'), unicode('A\u030A', { id: 16 })], [{ id: 1, key: 'å' }, { id: 16, key: 'a\u030A' }]),
  good('UTF-16 byte order mark is preserved in the returned key', [unicode('\uFEFFFont')], [{ id: 1, key: '\uFEFFfont' }]),
  good('case folding may expand an admitted 256-byte Unicode name', [unicode('\u0390'.repeat(128))], [{ id: 1, key: '\u03b9\u0308\u0301'.repeat(128) }]),
  good('different language records are preserved in source order', [unicode('English', { language: 0x0409 }), unicode('日本語', { language: 0x0411 })], [{ id: 1, key: 'english' }, { id: 1, key: '日本語' }]),
  good('language-tag reference resolves in format one', [unicode('Tagged', { language: 0x8000 })], [{ id: 1, key: 'tagged' }], { format: 1, tags: [tag(utf16be('en-US'))] }),
  good('all low language IDs are accepted without locale preference', [unicode('Neutral', { language: 0x7fff }), unicode('Other', { id: 16, language: 0x1234 })], [{ id: 1, key: 'neutral' }, { id: 16, key: 'other' }]),
  good('format one accepts each in-range language-tag index', [unicode('First', { language: 0x8000 }), unicode('Second', { language: 0x8001 })], [{ id: 1, key: 'first' }, { id: 1, key: 'second' }], { format: 1, tags: [tag(utf16be('en')), tag(utf16be('fr'))] }),
  good('duplicate ID and folded key retain only the first record', [unicode('Example'), unicode('EXAMPLE'), unicode('Other', { id: 16 })], [{ id: 1, key: 'example' }, { id: 16, key: 'other' }]),
  good('duplicate folded keys with different naming IDs remain separate', [unicode('Example', { id: 1 }), unicode('EXAMPLE', { id: 16 })], [{ id: 1, key: 'example' }, { id: 16, key: 'example' }]),
  good('unsupported name IDs are ignored after span validation', [unicode('Family'), unicode('Full Name', { id: 4 }), unicode('PostScript', { id: 6 }), unicode('Subfamily', { id: 2 }), unicode('Unknown', { id: 99 })], [{ id: 1, key: 'family' }]),
  good('unsupported platform and encoding pairs are skipped', [unicode('Ignored', { platform: 0, encoding: 5 }), unicode('Shown', { platform: 3, encoding: 10 })], [{ id: 1, key: 'shown' }]),
  good('unsupported Unicode platform encoding six is skipped', [unicode('Ignored', { platform: 0, encoding: 6 })], []),
  good('unsupported Mac Roman encoding is skipped', [unicode('Ignored', { platform: 1, encoding: 1, language: 0 })], []),
  good('non-English Mac Roman language is skipped in this bounded mapping', [raw([0x8e], { platform: 1, encoding: 0, language: 17 })], []),
  good('Mac Roman tag-language record is skipped', [raw([0x8e], { platform: 1, encoding: 0, language: 0x8000 })], [], { format: 1, tags: [tag(utf16be('tr'))] }),
  good('format zero high language ID is skipped only for its record', [unicode('Ignored', { language: 0x8000 }), unicode('Kept', { id: 16, language: 0x7fff })], [{ id: 16, key: 'kept' }]),
  good('format one out-of-range language tag reference skips its record', [unicode('Ignored', { language: 0x8001 }), unicode('Kept', { id: 16, language: 0x8000 })], [{ id: 16, key: 'kept' }], { format: 1, tags: [tag(utf16be('en'))] }),
  good('malformed UTF-16 tag bytes are span-checked but not decoded', [unicode('Name', { language: 0x8000 })], [{ id: 1, key: 'name' }], { format: 1, tags: [tag([0xd8, 0x00])] }),
  good('name records may be unsorted and their string spans may overlap', [unicode('BC', { offset: 2 }), unicode('AB', { id: 16, offset: 0 })], [{ id: 1, key: 'bc' }, { id: 16, key: 'ab' }]),
  good('unused gaps and trailing storage padding are accepted', [unicode('Gap', { offset: 5 })], [{ id: 1, key: 'gap' }], { size: 64 }),
  good('zero-length ignored string at storage end is valid', [raw([], { id: 4, offset: 0 })], []),
  good('table with no records remains valid at maximum size', [], [], { size: 65_536 }),
  good('512 records are accepted and charged even when all IDs are ignored', Array.from({ length: 512 }, () => raw([], { id: 2 })), [], {}),
  good('128 format one language tags are accepted and charged', [], [], { format: 1, tags: Array.from({ length: 128 }, (_, index) => tag(utf16be(`x-${index}`))) }),
  good('a valid table charges records and language tags atomically', [unicode('Name')], [{ id: 1, key: 'name' }], { format: 1, tags: [tag(utf16be('en'))] }),
  goodTable('empty table at exhausted work succeeds without charging', table([], { format: 0 }), [], 8192),
  badTable('valid empty table rejects an already over-limit work count', table([], { format: 0 }), 8193),
  bad('minimum six-byte table header is required', [], { size: 5 }),
  bad('null bytes with nonzero size are rejected', [], { size: 6 }, 7, true),
  bad('unsupported table format is rejected atomically', [], { format: 2 }, 9),
  bad('declared record count above 512 is rejected', [], { count: 513 }, 11),
  bad('declared format one language-tag count above 128 is rejected', [], { format: 1, tagCount: 129 }, 12),
  bad('truncated name record metadata is rejected', [], { count: 1, size: 17 }, 13),
  bad('truncated format one tag metadata is rejected', [], { format: 1, tagCount: 1, storageOffset: 11, size: 11 }, 14),
  bad('string storage cannot begin before complete record metadata', [raw([], { id: 4 })], { storageOffset: 6 }, 15),
  bad('format one string storage cannot overlap the language-tag records', [], { format: 1, tags: [tag([])], storageOffset: 8 }, 16),
  bad('name string span outside storage rejects the whole table', [unicode('Name', { offset: 40 })], { size: 20 }, 17),
  bad('ignored name ID still requires an in-bounds string span', [raw([1, 2, 3], { id: 4, offset: 8 })], { size: 19 }, 18),
  bad('language-tag span outside storage rejects the whole table', [unicode('Name', { language: 0x8000 })], { format: 1, tags: [tag([0, 1], 20)], size: 25 }, 19),
  bad('language-tag span is checked even when no name references it', [], { format: 1, tags: [tag([0, 1], 1)], size: 13 }, 20),
  bad('storage offset beyond the table size is invalid', [], { storageOffset: 7, size: 6 }, 21),
  goodTable('table length 65536 is admitted', table([], { size: 65_536 }), [], 0),
  badTable('table length above 65536 is rejected', table([], { size: 65_537 }), 22),
  { name: 'name data gaps and spans remain within the exact upper byte boundary', bytes: table([raw([1], { id: 4, offset: 65_517 })], { size: 65_536 }), work: 0, expected: { names: [], work: 1 } },
  good('malformed UTF-16 high surrogate skips only that name record', [raw([0xd8, 0x00]), unicode('Kept', { id: 16 })], [{ id: 16, key: 'kept' }]),
  good('malformed UTF-16 low surrogate skips only that name record', [raw([0xdc, 0x00]), unicode('Kept', { id: 16 })], [{ id: 16, key: 'kept' }]),
  good('odd UTF-16 byte length skips only that name record', [raw([0, 65, 0]), unicode('Kept', { id: 16 })], [{ id: 16, key: 'kept' }]),
  good('empty decoded names are skipped', [unicode(''), unicode('Kept', { id: 16 })], [{ id: 16, key: 'kept' }]),
  good('control-containing decoded names are skipped individually', [unicode('Bad\u0001Name'), unicode('Kept', { id: 16 })], [{ id: 16, key: 'kept' }]),
  good('UTF-16 names over 256 code units are skipped before decoding', [raw(Array.from({ length: 514 }, (_, index) => index % 2 ? 0x41 : 0))], []),
  good('UTF-8 names over 256 bytes are skipped individually', [unicode('€'.repeat(86)), unicode('Kept', { id: 16 })], [{ id: 16, key: 'kept' }]),
  good('Mac Roman names over 256 bytes are skipped before decoding', [raw(Array.from({ length: 257 }, () => 0x41), { platform: 1, encoding: 0, language: 0 })], []),
  good('exactly 256 UTF-16 ASCII units are accepted', [unicode('A'.repeat(256))], [{ id: 1, key: 'a'.repeat(256) }]),
  good('exactly 256 UTF-8 bytes of multibyte characters are accepted', [unicode('é'.repeat(128))], [{ id: 1, key: 'é'.repeat(128) }]),
  good('empty decoded name does not block later valid records', [unicode(''), unicode('Later', { id: 21 })], [{ id: 21, key: 'later' }]),
  bad('insufficient cumulative work rejects without changing its counter', [unicode('Name')], {}, 8192),
  bad('cumulative work beyond the cap rejects unchanged', [], { format: 1, tags: [tag([])] }, 8192),
  good('record and language-tag work exactly reaches the limit', [unicode('Name')], [{ id: 1, key: 'name' }], { format: 1, tags: [tag(utf16be('en'))] }, 8190),
  bad('record and language-tag work one unit over the limit is atomic', [unicode('Name')], { format: 1, tags: [tag(utf16be('en'))] }, 8191),
  badTable('a safe-integer counter far above the cap is rejected unchanged', table([]), Number.MAX_SAFE_INTEGER),
  badTable('a valid prefix cannot publish aliases before an invalid ignored tail', invalidIgnoredTail, 9),
  badTable('format one requires both bytes of its language-tag count', table([], { format: 1, size: 7 }), 10),
  good('all maximum record and language-tag counts share the exact allowance', Array.from({ length: 512 }, () => raw([], { id: 4 })), [], { format: 1, tags: Array.from({ length: 128 }, () => tag([])) }, 7552),
  good('many large overlapping names are skipped within the decode bound', Array.from({ length: 512 }, () => raw(largeOverlappingName, { offset: 0 })), []),
  good('a UTF-16 string may end at the exact final table byte', [unicode('A')], [{ id: 1, key: 'a' }], { storageOffset: 65_534, size: 65_536 }),
  good('unaligned UTF-16 storage offsets remain big endian', [unicode('A', { offset: 1 })], [{ id: 1, key: 'a' }]),
  good('supplementary characters retain their complete surrogate pair', [unicode('𐐀😀')], [{ id: 1, key: '𐐨😀' }]),
  good('a leading byte-order character keeps a family distinct', [unicode('\uFEFFFont'), unicode('Font')], [{ id: 1, key: '\uFEFFfont' }, { id: 1, key: 'font' }]),
  good('family name whitespace remains literal', [unicode('  A  B  ')], [{ id: 1, key: '  a  b  ' }]),
  good('Mac Roman controls are skipped without blocking a later Unicode name', [raw([0x41, 0x7f], { platform: 1, encoding: 0, language: 0 }), unicode('Kept')], [{ id: 1, key: 'kept' }]),
  good('unknown platforms and unimplemented Windows encodings produce no aliases', [unicode('Unknown', { platform: 2 }), unicode('Unimplemented', { encoding: 2 })], []),
  good('the final allowed format one tag can name a family', [unicode('Last', { language: 0x807f })], [{ id: 1, key: 'last' }], { format: 1, tags: Array.from({ length: 128 }, () => tag([])) }),
  good('the largest out-of-range tag reference is skipped', [unicode('Unknown', { language: 0xffff })], [], { format: 1, tags: [tag([])] }),
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Font-name fixture output exceeded its limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Font-name fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG name tables produce bounded literal naming keys without font APIs', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const input = `${vectors.map(vector => JSON.stringify({ name: vector.name, bytes: vector.bytes, work: vector.work, forceNull: vector.forceNull ?? false })).join('\n')}\n`
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-font-name-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'font-name.mm'), binary = join(root, 'font-name')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 30_000, 3 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation font-name reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length)
    const failures: unknown[] = []
    vectors.forEach((vector, index) => {
      try {
        const row = actual[index]!
        const expected = vector.expected.names
        assert.equal(row.name, vector.name)
        assert.equal(row.matched, expected !== null, `${vector.name}: table structure`)
        assert.deepEqual(row.names, expected?.map(value => ({ id: value.id, keyHex: Buffer.from(value.key, 'utf8').toString('hex') })) ?? null, `${vector.name}: distinct ordered name-key bytes`)
        assert.equal(row.work, vector.expected.work, `${vector.name}: atomic record work`)
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} name-table vectors failed`)
    t.diagnostic(`${vectors.length} synthetic name-table vectors; bounded metadata decoding only, with no native font lookup or drawing APIs`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
