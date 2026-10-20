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
#include "user-raycast-menu-svg-font-catalog.h"
#include <cstdint>
#include <iostream>
#include <optional>
#include <string>
#include <utility>
#include <vector>

static std::vector<uint8_t> unhex(NSString *hex) {
  std::vector<uint8_t> out; out.reserve(hex.length / 2);
  for (NSUInteger i=0; i+1<hex.length; i+=2) {
    unsigned value=0; NSScanner *scanner=[NSScanner scannerWithString:[hex substringWithRange:NSMakeRange(i,2)]];
    if (![scanner scanHexInt:&value]) return {};
    out.push_back(uint8_t(value));
  }
  return out;
}
static NSString *strictString(NSString *hex) {
  auto bytes=unhex(hex); NSData *data=[NSData dataWithBytes:bytes.data() length:bytes.size()];
  return [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
}
static NSString *unitsString(NSArray *source) {
  std::vector<unichar> units;
  for (NSNumber *value in source) units.push_back(value.unsignedShortValue);
  return [[NSString alloc] initWithCharacters:units.data() length:units.size()];
}
static std::string rawString(NSString *hex) {
  auto bytes=unhex(hex); std::string out;
  if (!bytes.empty()) out.assign(reinterpret_cast<const char *>(bytes.data()),bytes.size());
  return out;
}

int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    std::vector<UserRaycastMenuSVGFontCatalog::Member> members;
    for (NSDictionary *source in row[@"members"]) {
      UserRaycastMenuSVGFontCatalog::Member member;
      member.canonical=source[@"canonicalHex"] ? strictString(source[@"canonicalHex"]) : unitsString(source[@"canonicalUnits"]);
      for (NSDictionary *sourceName in source[@"names"]) {
        UserRaycastMenuSVGFontName::Name name;
        name.id=[sourceName[@"id"] unsignedIntValue];
        name.key=rawString(sourceName[@"keyHex"]);
        member.names.push_back(std::move(name));
      }
      members.push_back(std::move(member));
    }
    size_t work=[row[@"work"] unsignedLongLongValue];
    NSString *requested=row[@"requestHex"] ? strictString(row[@"requestHex"]) : unitsString(row[@"requestUnits"]);
    auto result=UserRaycastMenuSVGFontCatalog::match(requested,members,work);
    NSMutableArray *indices=[NSMutableArray array];
    if (result) for (size_t index:*result) [indices addObject:@(index)];
    NSDictionary *output=@{
      @"name":row[@"name"] ?: NSNull.null,
      @"matched":@(result.has_value()),
      @"indices":result ? indices : (id)NSNull.null,
      @"work":@(work)
    };
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Name = Readonly<{ id: number; key: string }>
type Member = Readonly<{ canonical: string; names?: readonly Name[] }>
type Expected = Readonly<{ indices: readonly number[] | null; work: number }>
type Vector = Readonly<{ name: string; request: string; members: readonly Member[]; work: number; expected: Expected }>
type Observation = Readonly<{ name: string; matched: boolean; indices: readonly number[] | null; work: number }>

const rawHexPrefix = '\u0000hex:'
const hex = (value: string): string => value.startsWith(rawHexPrefix) ? value.slice(rawHexPrefix.length) : Buffer.from(value, 'utf8').toString('hex')
const keyBytes = (value: string): string => `${rawHexPrefix}${value}`
const member = (canonical: string, names: readonly Name[] = []): Member => ({ canonical, names })
const name = (id: number, key: string): Name => ({ id, key })
const ok = (title: string, request: string, members: readonly Member[], indices: readonly number[] = [], work = 0, cost = members.length + members.reduce((sum, item) => sum + (item.names?.length ?? 0), 0)): Vector => ({
  name: title, request, members, work, expected: { indices, work: work + cost },
})
const rejected = (title: string, request: string, members: readonly Member[], work = 0, cost = 0): Vector => ({
  name: title, request, members, work, expected: { indices: null, work: work + cost },
})
const badUtf8 = keyBytes('c080')

const vectors: readonly Vector[] = [
  ok('Empty catalog returns a valid miss without cost', 'Absent', []),
  ok('Empty request is allowed and misses an ordinary catalog', '', [member('Alpha')]),
  ok('Exact canonical match wins and returns every duplicate canonical group index', 'ALPHA', [member('Alpha'), member('Beta'), member('alpha')], [0, 2]),
  ok('Exact canonical match has priority over an alias collision', 'ALPHA', [member('Alpha', [name(1, 'alpha')]), member('Other', [name(1, 'alpha')])], [0]),
  ok('Canonical lookup uses the shared case-folded family key', 'STRASSE', [member('Straße'), member('Other')], [0]),
  ok('Canonical whitespace remains literal', '  A  B  ', [member('  a  b  '), member('a b')], [0]),
  ok('Canonical byte-order mark remains part of the key', '\uFEFFFont', [member('\uFEFFFont'), member('Font')], [0]),
  ok('Canonically composed and decomposed family names remain distinct', 'Å', [member('A\u030A'), member('Å')], [1]),
  ok('Full-width letters remain distinct from ASCII letters', 'Ａ', [member('A'), member('Ａ')], [1]),
  ok('Distinct legacy name IDs remain separate canonical kinds on a miss', 'alias', [member('First', [name(1, 'first')]), member('Second', [name(16, 'second')]), member('Third', [name(21, 'third')])]),
  ok('One ID-one alias resolves to the entire canonical group in catalog order', 'family', [member('Family', [name(1, 'family')]), member('Family', [name(1, 'family')]), member('Other')], [0, 1]),
  ok('An eligible localized alias resolves faces without a localized entry', 'localized', [member('Family', [name(1, 'family'), name(1, 'localized')]), member('Family'), member('Other')], [0, 1]),
  ok('Every alias kind must have its own canonical anchor on that member', 'localized', [member('Family', [name(1, 'family'), name(16, 'family'), name(16, 'localized')]), member('Family', [name(21, 'family')])], [0, 1]),
  rejected('A sibling member cannot lend its canonical anchor to an ineligible legacy name', 'subfamily', [member('Family', [name(1, 'family')]), member('Family', [name(1, 'subfamily'), name(16, 'family')])], 0, 5),
  rejected('Same alias on two eligible canonical groups is ambiguous', 'shared', [member('One', [name(1, 'one'), name(1, 'shared')]), member('Two', [name(16, 'two'), name(16, 'shared')])], 0, 6),
  rejected('Query matching a declared but ineligible name is unavailable', 'localized', [member('Family', [name(1, 'different'), name(16, 'localized')])], 0, 3),
  ok('Query absent from every canonical and declared name is an ordinary miss', 'missing', [member('Family', [name(1, 'family')])]),
  ok('Unique eligible alias resolves despite an ineligible declaration elsewhere', 'shared', [member('Family', [name(1, 'family'), name(1, 'shared')]), member('Other', [name(1, 'other'), name(16, 'shared')])], [0]),
  ok('Aliases are scoped to each supported legacy name ID', 'shared', [member('Family', [name(1, 'family'), name(16, 'shared')]), member('Other', [name(1, 'other'), name(1, 'shared')])], [1]),
  ok('Duplicate names within a member do not duplicate its group index', 'alias', [member('Family', [name(1, 'family'), name(1, 'alias'), name(1, 'alias')])], [0]),
  rejected('Unsupported-only declared names are unavailable', 'unsupported', [member('Family', [name(2, 'unsupported'), name(4, 'unsupported')])]),
  rejected('An unsupported name ID invalidates the supplied metadata atomically', 'alias', [member('Family', [name(2, 'family'), name(1, 'alias')])]),
  ok('Zero-name members remain in exact canonical group results', 'family', [member('Family', [name(1, 'family')]), member('Family'), member('Family', [name(21, 'family')])], [0, 1, 2]),
  rejected('Invalid UTF-8 request is unavailable and leaves work unchanged', badUtf8, [member('Family')]),
  rejected('Invalid UTF-8 canonical is unavailable and leaves work unchanged', 'family', [{ canonical: keyBytes('c080'), names: [name(1, 'family')] }]),
  rejected('Empty canonical is malformed even when the request is empty', '', [member('')]),
  rejected('Canonical C0 control is malformed', 'family', [member('Fa\u0001mily')]),
  rejected('Canonical C1 control is malformed', 'family', [member('Fa\u0085mily')]),
  rejected('Alias key invalid UTF-8 is malformed', 'alias', [member('Family', [{ id: 1, key: badUtf8 }])]),
  rejected('Alias key C0 control is malformed', 'alias', [member('Family', [name(1, 'bad\u0000alias')])]),
  rejected('Alias key C1 control is malformed', 'alias', [member('Family', [name(1, 'bad\u009falias')])]),
  rejected('Empty declared name key is malformed', 'alias', [member('Family', [name(1, '')])]),
  rejected('Declared alias key above 1024 UTF-8 bytes is malformed', 'alias', [member('Family', [name(1, 'a'.repeat(1025))])]),
  rejected('Canonical above the family-key byte limit is malformed', 'family', [member('a'.repeat(1025))]),
  rejected('Name ID outside the three supported IDs is malformed', 'alias', [member('Family', [name(0, 'alias')])]),
  ok('BOM and composed bytes are preserved in alias equality', '\uFEFFÅ', [member('Family', [name(1, 'family'), name(1, '\uFEFFå')])], [0]),
  ok('Decomposed alias does not normalize to a composed request', 'Å', [member('Family', [name(1, 'family'), name(1, 'a\u030A')])], []),
  ok('A valid no-hit catalog is charged even at the work ceiling', 'missing', [member('Family')], [], 8191),
  rejected('Budget overflow rejects atomically after a valid catalog preflight', 'family', [member('Family', [name(1, 'family')])], 8191),
  rejected('Already over-limit work rejects atomically for an empty catalog', '', [], 8193),
  ok('Catalog cost exactly reaches the shared budget', 'missing', Array.from({ length: 4096 }, () => member('x')), [], 4096, 4096),
  rejected('Catalog with 4097 members is rejected before charging', 'x', Array.from({ length: 4097 }, () => member('x'))),
  rejected('Member with 513 names is rejected before charging', 'x', [member('x', Array.from({ length: 513 }, () => name(1, 'x')))]),
  rejected('Cost above the shared budget rejects without partial charging', 'missing', [member('x', Array.from({ length: 8192 }, () => name(1, 'x')))], 9),
  rejected('Exact canonical group above 256 indices is unavailable', 'x', Array.from({ length: 257 }, () => member('x')), 0, 257),
  rejected('Alias-selected canonical group above 256 indices is unavailable', 'alias', Array.from({ length: 257 }, () => member('x', [name(1, 'x'), name(1, 'alias')])), 0, 771),
  ok('Exact canonical result at the 256-index limit is accepted', 'x', Array.from({ length: 256 }, () => member('x')), Array.from({ length: 256 }, (_, index) => index)),
  ok('A canonical miss reports the full catalog and name cost', 'missing', [member('A', [name(1, 'a'), name(16, 'aa')]), member('B', [name(21, 'b')])], [], 27),
  ok('Whitespace and BOM family semantics do not trim spaces', ' ', [member(' '), member('\uFEFF')], [0]),
  ok('The member and name costs together may exactly reach 8192', 'missing', Array.from({ length: 16 }, () => member('x', Array.from({ length: 511 }, () => name(1, 'x'))))),
  rejected('Individually valid member sizes cannot exceed the combined allowance', 'missing', Array.from({ length: 17 }, () => member('x', Array.from({ length: 511 }, () => name(1, 'x'))))),
  rejected('A safe-integer counter above the allowance remains unchanged', 'x', [], Number.MAX_SAFE_INTEGER),
  rejected('An exact prefix match cannot publish before a malformed canonical tail', 'family', [member('Family'), member('')], 27),
  rejected('An eligible prefix alias cannot publish before a malformed name tail', 'alias', [member('Family', [name(1, 'family'), name(1, 'alias')]), member('Other', [name(4, 'other')])], 7),
  ok('A raw canonical name of exactly 256 bytes is admitted', 'a'.repeat(256), [member('A'.repeat(256))], [0]),
  rejected('A raw canonical name of 257 bytes is rejected atomically', 'x', [member('A'.repeat(257))], 5),
  ok('A name key at the 1024-byte output limit is valid metadata', 'missing', [member('Family', [name(1, 'α'.repeat(512))])]),
  ok('Full case folding can match an expanded localized key', '\u0390'.repeat(128), [member('Family', [name(16, 'family'), name(16, '\u03b9\u0308\u0301'.repeat(128))])], [0]),
  ok('Canonical priority survives two otherwise ambiguous eligible alias groups', 'Shared', [member('One', [name(1, 'one'), name(1, 'shared')]), member('Two', [name(16, 'two'), name(16, 'shared')]), member('Shared')], [2]),
  ok('The same alias in different naming kinds of one group is unambiguous', 'alias', [member('Family', [name(1, 'family'), name(1, 'alias')]), member('Family', [name(21, 'family'), name(21, 'alias')])], [0, 1]),
  ok('A WWS-only localized alias can select its canonical family', 'localized', [member('Family', [name(21, 'family'), name(21, 'localized')])], [0]),
  ok('A request without a BOM cannot select a BOM-prefixed canonical name', 'Font', [member('\uFEFFFont'), member('Font')], [1]),
  rejected('A BOM cannot hide a control in a supplied name key', 'missing', [member('Family', [name(1, '\uFEFFbad\u0085')])], 12),
  ok('Supplementary Unicode case folding selects a canonical family', '𐐨', [member('𐐀'), member('Other')], [0]),
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Font-catalog fixture output exceeded its limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Font-catalog fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG font catalog matches canonical and eligible localized names without font APIs', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  // Construct UTF-16 units explicitly so the fixture decoder cannot interpret
  // a leading U+FEFF as an external byte-order mark. Raw hex tests bad UTF-8.
  const stringInput = (field: string, value: string): Readonly<Record<string, string | readonly number[]>> => value.startsWith(rawHexPrefix) ? { [`${field}Hex`]: hex(value) } : { [`${field}Units`]: Array.from({ length: value.length }, (_, index) => value.charCodeAt(index)) }
  const input = `${vectors.map(vector => JSON.stringify({ name: vector.name, ...stringInput('request', vector.request), members: vector.members.map(item => ({ ...stringInput('canonical', item.canonical), names: (item.names ?? []).map(entry => ({ id: entry.id, keyHex: hex(entry.key) })) })), work: vector.work })).join('\n')}\n`
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-font-catalog-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'font-catalog.mm'), binary = join(root, 'font-catalog')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 30_000, 3 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation SVG catalog matcher failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length)
    const failures: unknown[] = []
    vectors.forEach((vector, index) => {
      try {
        const row = actual[index]!, expected = vector.expected.indices
        assert.equal(row.name, vector.name)
        assert.equal(row.matched, expected !== null, `${vector.name}: optional match status`)
        assert.deepEqual(row.indices, expected, `${vector.name}: ordered original catalog indices`)
        assert.equal(row.work, vector.expected.work, `${vector.name}: atomic full-catalog work`)
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} SVG font-catalog vectors failed`)
    t.diagnostic(`${vectors.length} synthetic catalog vectors; Foundation string validation only, with no AppKit, CoreText, font lookup, file read, shaping, drawing, or module use`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
