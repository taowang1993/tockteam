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
#include "user-raycast-menu-svg-font-family.h"
#include <iostream>
#include <string>

static id jsonKey(const std::optional<std::string>& value) {
  if (!value) return NSNull.null;
  return [[NSString alloc] initWithBytes:value->data() length:value->size() encoding:NSUTF8StringEncoding] ?: (id)NSNull.null;
}

int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    id input=row[@"input"] ?: NSNull.null;
    if ([row[@"units"] isKindOfClass:NSArray.class]) {
      std::vector<unichar> units;
      for (NSNumber *value in row[@"units"]) units.push_back(value.unsignedShortValue);
      input=[[NSString alloc] initWithCharacters:units.data() length:units.size()];
    }
    if ([input isKindOfClass:NSString.class]) input=[input mutableCopy];
    NSString *original=[input isKindOfClass:NSString.class] ? [input copy] : nil;
    auto result=UserRaycastMenuSVGFontFamily::key(input);
    id pairValue=row[@"pair"];
    id pairEqual=NSNull.null;
    if ([pairValue isKindOfClass:NSArray.class] && [(NSArray *)pairValue count] == 2) {
      NSArray *pair=(NSArray *)pairValue;
      auto left=UserRaycastMenuSVGFontFamily::key(pair[0]);
      auto right=UserRaycastMenuSVGFontFamily::key(pair[1]);
      if (left && right) pairEqual=@(*left == *right);
    }
    NSDictionary *output=@{
      @"name":row[@"name"] ?: NSNull.null,
      @"matched":@(result.has_value()),
      @"key":jsonKey(result),
      @"inputUnchanged":@(!original || [input isEqualToString:original]),
      @"pairEqual":pairEqual
    };
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!encoded) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(encoded.bytes),encoded.length); std::cout << '\n';
  }}
  return 0;
}`

type Expected = Readonly<{ key: string | null; pairEqual?: boolean | null }>
type Vector = Readonly<{ name: string; input: unknown; units?: readonly number[]; pair?: readonly [unknown, unknown]; expected: Expected }>
type Observation = Readonly<{ name: string; matched: boolean; key: string | null; pairEqual: boolean | null; inputUnchanged: boolean }>

const good = (name: string, input: unknown, key: string, pair?: readonly [unknown, unknown], pairEqual?: boolean): Vector => ({ name, input, ...(pair ? { pair } : {}), expected: { key, ...(pair ? { pairEqual: pairEqual ?? null } : {}) } })
const bad = (name: string, input: unknown): Vector => ({ name, input, expected: { key: null } })

const vectors: readonly Vector[] = [
  good('ASCII uppercase folds to lowercase', 'Helvetica Neue', 'helvetica neue'),
  good('ASCII lowercase remains unchanged', 'serif', 'serif'),
  good('German sharp s expands to ss', 'straße', 'strasse', ['straße', 'STRASSE'], true),
  good('capital sharp s expands to ss', 'ẞ', 'ss', ['ẞ', 'SS'], true),
  good('Greek capital sigma folds to standard small sigma', 'Σ', 'σ', ['Σ', 'ς'], true),
  good('Greek final sigma folds to standard small sigma', 'ος', 'οσ', ['ος', 'οσ'], true),
  good('default Turkish capital I folds to i', 'I', 'i', ['I', 'i'], true),
  good('dotless i remains distinct from ordinary i', 'ı', 'ı', ['ı', 'i'], false),
  good('capital dotted I folds to i plus combining dot', 'İ', 'i\u0307', ['İ', 'i\u0307'], true),
  good('precomposed ring letter folds while retaining composition', 'Å', 'å', ['Å', 'A\u030A'], false),
  good('decomposed ring sequence remains decomposed', 'A\u030A', 'a\u030A', ['Å', 'A\u030A'], false),
  good('diacritics are retained during case folding', 'CAFÉ', 'café', ['CAFÉ', 'cafe'], false),
  good('fullwidth capital A folds to fullwidth small a only', 'Ａ', 'ａ', ['Ａ', 'A'], false),
  good('Latin ligature ffi performs full case folding', 'ﬃ', 'ffi', ['ﬃ', 'FFI'], true),
  good('Deseret supplementary uppercase folds to lowercase', '𐐀', '𐐨', ['𐐀', '𐐨'], true),
  good('emoji are preserved', 'Font 😀 Face', 'font 😀 face'),
  good('empty family name is accepted', '', ''),
  good('leading whitespace is preserved', ' serif', ' serif', [' serif', 'serif'], false),
  good('trailing whitespace is preserved', 'serif ', 'serif ', ['serif ', 'serif'], false),
  good('doubled internal whitespace is preserved', 'A  B', 'a  b', ['A  B', 'A B'], false),
  good('nonbreaking spaces are preserved', '\u00A0Sans\u00A0', '\u00A0sans\u00A0'),
  bad('null is not a family name', null),
  bad('number is not a family name', 42),
  bad('array is not a family name', ['sans-serif']),
  bad('C0 control at the start is rejected', '\u0001Sans'),
  bad('C0 newline control is rejected', 'Sans\nSerif'),
  bad('C1 control U+0085 is rejected', 'Sans\u0085Serif'),
  bad('C1 control U+009F is rejected', 'Sans\u009FSerif'),
  good('256 ASCII UTF-8 bytes and UTF-16 units are accepted', 'a'.repeat(256), 'a'.repeat(256)),
  bad('257 ASCII UTF-8 bytes exceed the input cap', 'a'.repeat(257)),
  good('exactly 256 UTF-8 bytes with multibyte characters are accepted', 'é'.repeat(128), 'é'.repeat(128)),
  bad('257 UTF-8 bytes with multibyte characters exceed the input cap', `${'é'.repeat(128)}a`),
  bad('256 UTF-16 units can still exceed the UTF-8 byte cap', '😀'.repeat(128)),
  bad('257 UTF-16 units are rejected', 'a'.repeat(257)),
  good('casefolded output preserves supplementary characters', '𐐀😀', '𐐨😀'),
  good('full casefold expansion is compared as literal UTF-8 bytes', 'ﬃ Straße', 'ffi strasse', ['ﬃ Straße', 'FFI STRASSE'], true),
  bad('dictionary is not a family name', { name: 'Sans' }),
  bad('boolean is not a family name', false),
  bad('NUL is rejected', 'Sans\u0000Serif'),
  bad('DEL is rejected', 'Sans\u007fSerif'),
  bad('tab is rejected rather than collapsed', 'Sans\tSerif'),
  good('Greek full folding preserves combining marks', '\u0390', '\u03b9\u0308\u0301'),
  good('folded UTF-8 may grow beyond the input byte limit', '\u0390'.repeat(128), '\u03b9\u0308\u0301'.repeat(128)),
  { name: 'unpaired high surrogate is rejected before folding', input: null, units: [0xd800], expected: { key: null } },
  { name: 'unpaired low surrogate is rejected before folding', input: null, units: [0xdc00], expected: { key: null } },
  { name: 'a valid surrogate pair remains intact', input: null, units: [0xd83d, 0xde00], expected: { key: '😀' } },
]

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Font-family fixture output exceeded its limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Font-family fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG font family keys use bounded Unicode case folding without font APIs', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const input = `${vectors.map(vector => JSON.stringify({ name: vector.name, input: vector.input, units: vector.units, pair: vector.pair ?? null })).join('\n')}\n`
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-font-family-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'font-family.mm'), binary = join(root, 'font-family')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 30_000, 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation font-family reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Observation)
    assert.equal(actual.length, vectors.length)
    const failures: unknown[] = []
    vectors.forEach((vector, index) => {
      try {
        const row = actual[index]!
        assert.equal(row.name, vector.name)
        assert.equal(row.inputUnchanged, true, `${vector.name}: caller's mutable input remains unchanged`)
        assert.equal(row.matched, vector.expected.key !== null, `${vector.name}: parse result`)
        assert.equal(row.key, vector.expected.key, `${vector.name}: literal UTF-8 key`)
        assert.equal(row.pairEqual, vector.expected.pairEqual ?? null, `${vector.name}: optional exact-key pair equality`)
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} font-family vectors failed`)
    t.diagnostic(`${vectors.length} synthetic family-name vectors; Unicode case folding and validation only, with no native font lookup or drawing APIs`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
