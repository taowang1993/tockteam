import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { createUserRaycastMenuArtwork } from '../src/user-raycast-menu-artwork.ts'
// @ts-expect-error First-party macOS compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error First-party cleanup owns the exact detached child and its process group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const nativeSource = String.raw`#include "user-raycast-menu-svg-text-content.h"
#include "user-raycast-menu-svg-text-position.h"
#include <iostream>
#include <string>
using namespace UserRaycastMenuSVGTextPosition;
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    auto model=UserRaycastMenuSVG::readArtwork(row[@"artwork"]);
    if (!model) { std::cout << "{\"read\":false}\n"; continue; }
    size_t root=[row[@"root"] unsignedIntegerValue];
    auto content=UserRaycastMenuSVGTextContent::collect(model->value[@"nodes"],root,[](size_t){ return true; });
    // Supplied metadata mutations exercise only defensive helper bounds after
    // the original Host model has passed the production Foundation reader.
    if (content && row[@"contentUnits"]) {
      content->units.clear();
      for (NSNumber *value in row[@"contentUnits"]) content->units.push_back([value unsignedShortValue]);
    }
    if (content && row[@"contentSpans"]) {
      content->spans.clear();
      for (NSArray *span in row[@"contentSpans"])
        content->spans.push_back({[span[0] unsignedIntegerValue],[span[1] unsignedIntegerValue],[span[2] unsignedIntegerValue]});
    }
    NSMutableArray *calls=[NSMutableArray array];
    size_t work=[row[@"initialWork"] unsignedIntegerValue],budget=[row[@"budget"] unsignedIntegerValue];
    bool failed=false;
    std::function<bool(size_t)> reserve;
    if (![row[@"noReserve"] boolValue]) reserve=[&](size_t amount) {
      if (failed) return false;
      if (calls.count>=2048) { failed=true; return false; }
      [calls addObject:@(amount)];
      if (work>budget || amount>budget-work) { failed=true; return false; }
      work+=amount; return true;
    };
    NSMutableArray *mask=[NSMutableArray array];
    for (NSNumber *value in row[@"addressable"]) [mask addObject:value];
    std::vector<uint8_t> addressable; addressable.reserve(mask.count);
    for (NSNumber *value in mask) addressable.push_back([value unsignedCharValue]);
    auto result=content ? resolve(model->value[@"nodes"],*content,addressable,reserve) : std::nullopt;
    id null=NSNull.null;
    NSMutableArray *characters=[NSMutableArray array],*positions=[NSMutableArray array];
    if (result) {
      for (const auto& character:result->characters)
        [characters addObject:@[@(character.scalar),@(character.offset),@(character.length)]];
      for (const auto& position:result->positions) {
        id x=position.x ? (id)@[@(position.x->node),@(position.x->index)] : null;
        id y=position.y ? (id)@[@(position.y->node),@(position.y->index)] : null;
        [positions addObject:@[x,y]];
      }
    }
    NSDictionary *output=@{@"read":@YES,@"matched":@(result.has_value()),
      @"characters":result ? characters : null,@"coordinates":result ? positions : null,
      @"work":@(work),@"calls":calls};
    NSData *bytes=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!bytes) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(bytes.bytes),bytes.length); std::cout << '\n';
  }}
  return 0;
}`

type Coordinate = number[] | null
type Expected = { characters: number[][]; coordinates: Coordinate[][] }
type Vector = {
  name: string; svg: string; mask: number[]; expected: Expected | null
  root?: number; initialWork?: number; budget?: number; noReserve?: boolean
  work?: number; calls?: number[]
  contentUnits?: number[]; contentSpans?: number[][]
}
type Observation = {
  read: boolean; matched: boolean; characters: number[][] | null
  coordinates: Coordinate[][] | null; work: number; calls: number[]
}
const vectors: Vector[] = [
  {
    name: 'root lists stop independently without repeating values',
    svg: '<svg><text x="1 2" y="3">AB</text></svg>', mask: [1, 1],
    expected: {
      characters: [[65, 0, 1], [66, 1, 1]],
      coordinates: [[[1, 0], [1, 0]], [[1, 1], null]],
    },
  },
  {
    name: 'nested tspan positions inherit the flattened source order and local lists',
    svg: '<svg><text x="1 2 3" y="4 5 6">A<tspan x="7">B</tspan>C</text></svg>', mask: [1, 1, 1],
    expected: {
      characters: [[65, 0, 1], [66, 1, 1], [67, 2, 1]],
      coordinates: [[[1, 0], [1, 0]], [[2, 0], [1, 1]], [[1, 2], [1, 2]]],
    },
  },
]

const extraVectors: Vector[] = [
  {
    name: 'empty text with both position lists has no coordinate references',
    svg: '<svg><text x="1 2" y="3 4"/></svg>', mask: [],
    expected: { characters: [], coordinates: [] },
  },
  {
    name: 'empty text without position lists remains an empty result',
    svg: '<svg><text/></svg>', mask: [],
    expected: { characters: [], coordinates: [] },
  },
  {
    name: 'no position lists leaves every raw character unpositioned',
    svg: '<svg><text>ABC</text></svg>', mask: [1, 1, 1],
    expected: { characters: [[65,0,1],[66,1,1],[67,2,1]], coordinates: [[null,null],[null,null],[null,null]] },
  },
  {
    name: 'x-only list is indexed without inventing y positions',
    svg: '<svg><text x="1 2">AB</text></svg>', mask: [1, 1],
    expected: { characters: [[65,0,1],[66,1,1]], coordinates: [[[1,0],null],[[1,1],null]] },
  },
  {
    name: 'y-only list is indexed without inventing x positions',
    svg: '<svg><text y="3 4">AB</text></svg>', mask: [1, 1],
    expected: { characters: [[65,0,1],[66,1,1]], coordinates: [[null,[1,0]],[null,[1,1]]] },
  },
  {
    name: 'position lists longer than text only reference consumed entries',
    svg: '<svg><text x="1 2 3 4" y="5 6 7">A</text></svg>', mask: [1],
    expected: { characters: [[65,0,1]], coordinates: [[[1,0],[1,0]]] },
  },
  {
    name: 'short child x list overrides only its own source character',
    svg: '<svg><text x="1 2 3 4" y="5 6 7 8">A<tspan x="9">BC</tspan>D</text></svg>', mask: [1,1,1,1],
    expected: { characters: [[65,0,1],[66,1,1],[67,2,1],[68,3,1]], coordinates: [[[1,0],[1,0]],[[2,0],[1,1]],[[1,2],[1,2]],[[1,3],[1,3]]] },
  },
  {
    name: 'child y list overrides y while inherited parent x keeps global index',
    svg: '<svg><text x="1 2 3" y="4 5 6">A<tspan y="8">B</tspan>C</text></svg>', mask: [1,1,1],
    expected: { characters: [[65,0,1],[66,1,1],[67,2,1]], coordinates: [[[1,0],[1,0]],[[1,1],[2,0]],[[1,2],[1,2]]] },
  },
  {
    name: 'three nested levels use the nearest list owner independently per axis',
    svg: '<svg><text x="1 2 3 4 5" y="5 6 7 8 9">A<tspan x="9 11 12">B<tspan y="10">C</tspan>D</tspan>E</text></svg>', mask: [1,1,1,1,1],
    expected: { characters: [[65,0,1],[66,1,1],[67,2,1],[68,3,1],[69,4,1]], coordinates: [[[1,0],[1,0]],[[2,0],[1,1]],[[2,1],[3,0]],[[2,2],[1,3]],[[1,4],[1,4]]] },
  },
  {
    name: 'sibling local lists restart while parent lists keep the flattened cursor',
    svg: '<svg><text x="1 2 3 4" y="5 6 7 8"><tspan x="9">A</tspan><tspan x="10">B</tspan>C</text></svg>', mask: [1,1,1],
    expected: { characters: [[65,0,1],[66,1,1],[67,2,1]], coordinates: [[[2,0],[1,0]],[[3,0],[1,1]],[[1,2],[1,2]]] },
  },
  {
    name: 'empty child position lists consume no source positions',
    svg: '<svg><text x="1 2" y="3 4">A<tspan x="8" y="9"/>B</text></svg>', mask: [1,1],
    expected: { characters: [[65,0,1],[66,1,1]], coordinates: [[[1,0],[1,0]],[[1,1],[1,1]]] },
  },
  {
    name: 'dropping a leading codepoint leaves the first x/y entries for the next addressable one',
    svg: '<svg><text x="1 2 3" y="4 5 6">ABC</text></svg>', mask: [0,1,1],
    expected: { characters: [[65,0,1],[66,1,1],[67,2,1]], coordinates: [[null,null],[[1,0],[1,0]],[[1,1],[1,1]]] },
  },
  {
    name: 'dropping a middle codepoint does not advance either list cursor',
    svg: '<svg><text x="1 2 3" y="4 5 6">ABC</text></svg>', mask: [1,0,1],
    expected: { characters: [[65,0,1],[66,1,1],[67,2,1]], coordinates: [[[1,0],[1,0]],[null,null],[[1,1],[1,1]]] },
  },
  {
    name: 'dropping a trailing codepoint does not require extra list values',
    svg: '<svg><text x="1" y="2">AB</text></svg>', mask: [1,0],
    expected: { characters: [[65,0,1],[66,1,1]], coordinates: [[[1,0],[1,0]],[null,null]] },
  },
  {
    name: 'all dropped codepoints retain raw characters but no positions',
    svg: '<svg><text x="1 2" y="3 4">AB</text></svg>', mask: [0,0],
    expected: { characters: [[65,0,1],[66,1,1]], coordinates: [[null,null],[null,null]] },
  },
  {
    name: 'discarded child source does not advance its local or parent cursor',
    svg: '<svg><text x="1 2 3" y="4 5 6">A<tspan x="7 8">BC</tspan>D</text></svg>', mask: [1,0,1,1],
    expected: { characters: [[65,0,1],[66,1,1],[67,2,1],[68,3,1]], coordinates: [[[1,0],[1,0]],[null,null],[[2,0],[1,1]],[[1,2],[1,2]]] },
  },
  {
    name: 'supplementary scalar occupies one list slot and keeps two UTF16 units',
    svg: '<svg><text x="1 2" y="3 4">🙂A</text></svg>', mask: [1,1],
    expected: { characters: [[0x1f642,0,2],[65,2,1]], coordinates: [[[1,0],[1,0]],[[1,1],[1,1]]] },
  },
  {
    name: 'combining mark is a separate source scalar and list slot',
    svg: '<svg><text x="1 2" y="3 4">e&#x301;</text></svg>', mask: [1,1],
    expected: { characters: [[101,0,1],[0x301,1,1]], coordinates: [[[1,0],[1,0]],[[1,1],[1,1]]] },
  },
  {
    name: 'emoji ZWJ sequence retains three raw scalars and three list slots',
    svg: '<svg><text x="1 2 3" y="4 5 6">👩&#x200D;💻</text></svg>', mask: [1,1,1],
    expected: { characters: [[0x1f469,0,2],[0x200d,2,1],[0x1f4bb,3,2]], coordinates: [[[1,0],[1,0]],[[1,1],[1,1]],[[1,2],[1,2]]] },
  },
  {
    name: 'caller-selected leading BOM retains its source reference',
    svg: '<svg><text x="1 2" y="3 4">&#xFEFF;A</text></svg>', mask: [1,1],
    expected: { characters: [[0xfeff,0,1],[65,1,1]], coordinates: [[[1,0],[1,0]],[[1,1],[1,1]]] },
  },
  {
    name: 'ignored group and its tspan consume no raw source positions',
    svg: '<svg><text x="1 2" y="3 4">A<g><tspan>hidden</tspan></g>B</text></svg>', mask: [1,1],
    expected: { characters: [[65,0,1],[66,1,1]], coordinates: [[[1,0],[1,0]],[[1,1],[1,1]]] },
  },
  {
    name: 'use reference does not expand defs text into selected text positions',
    svg: '<svg><defs><text id="target" x="80">hidden</text></defs><text x="1 2">A<use href="#target"/>B</text></svg>', root: 3, mask: [1,1],
    expected: { characters: [[65,0,1],[66,1,1]], coordinates: [[[3,0],null],[[3,1],null]] },
  },
  {
    name: 'title and nested text subtrees do not enter selected text positions',
    svg: '<svg><text x="1 2">A<title><tspan>T</tspan></title><text>N</text>B</text></svg>', mask: [1,1],
    expected: { characters: [[65,0,1],[66,1,1]], coordinates: [[[1,0],null],[[1,1],null]] },
  },
  {
    name: 'em ex and percentage source values retain references without geometry evaluation',
    svg: '<svg><text x="1em 2ex 50%" y="3ex 4em 25%">ABC</text></svg>', mask: [1,1,1],
    expected: { characters: [[65,0,1],[66,1,1],[67,2,1]], coordinates: [[[1,0],[1,0]],[[1,1],[1,1]],[[1,2],[1,2]]] },
  },
]

vectors.push(...extraVectors)

const one = '<svg><text x="1" y="2">A</text></svg>'
const oneExpected: Expected = { characters: [[65,0,1]], coordinates: [[[1,0],[1,0]]] }
const plain = '<svg><text>A</text></svg>'
const pair = '<svg><text>🙂<tspan>B</tspan></text></svg>'
vectors.push(
  { name: 'exact positional budget succeeds', svg: one, mask: [1], expected: oneExpected, budget: 10, work: 10, calls: [2,5,1,1,1] },
  { name: 'zero budget refuses the raw index map', svg: one, mask: [1], expected: null, budget: 0, work: 0, calls: [2] },
  { name: 'rank and output reservation fails before buffer growth', svg: one, mask: [1], expected: null, budget: 2, work: 2, calls: [2,5] },
  { name: 'span reservation retains earlier raw and rank work', svg: one, mask: [1], expected: null, budget: 7, work: 7, calls: [2,5,1] },
  { name: 'x assignments reserve before writing any reference', svg: one, mask: [1], expected: null, budget: 8, work: 8, calls: [2,5,1,1] },
  { name: 'failed y reservation publishes no partial x result', svg: one, mask: [1], expected: null, budget: 9, work: 9, calls: [2,5,1,1,1] },
  { name: 'caller work remains cumulative at an exact remaining limit', svg: one, mask: [1], expected: oneExpected, initialWork: 7, budget: 17, work: 17, calls: [2,5,1,1,1] },
  { name: 'overspent caller cannot underflow the remaining budget', svg: one, mask: [1], expected: null, initialWork: 7, budget: 6, work: 7, calls: [2] },
  { name: 'missing callback refuses before raw map allocation', svg: one, mask: [1], expected: null, initialWork: 7, noReserve: true, work: 7, calls: [] },
  { name: 'descendant assignment uses the same cumulative work cap', svg: vectors[1]!.svg, mask: [1,1,1], expected: null, budget: 25, work: 25, calls: [4,13,1,3,3,1,1] },
  { name: 'short mask fails after raw scalar indexing', svg: plain, mask: [], expected: null, work: 2, calls: [2] },
  { name: 'extra mask entry fails after raw scalar indexing', svg: plain, mask: [1,1], expected: null, work: 2, calls: [2] },
  { name: 'non-boolean mask byte is rejected before rank population', svg: plain, mask: [2], expected: null, work: 7, calls: [2,5] },
  { name: 'maximum byte is not coerced to an addressable flag', svg: plain, mask: [255], expected: null, work: 7, calls: [2,5] },
  { name: 'oversized mask fails before any helper work', svg: plain, mask: Array(65_537).fill(0), expected: null, work: 0, calls: [] },
  { name: 'missing content spans fail before any helper work', svg: plain, mask: [1], contentSpans: [], expected: null, work: 0, calls: [] },
  { name: 'oversized content span roster fails before any helper work', svg: plain, mask: [1], contentSpans: Array.from({ length: 513 }, () => [1,0,1]), expected: null, work: 0, calls: [] },
  { name: 'oversized raw content is refused by the shared scalar indexer', svg: plain, mask: [], contentUnits: Array(65_537).fill(65), expected: null, work: 0, calls: [] },
  { name: 'unpaired synthetic UTF16 content refuses before coordinate buffers', svg: plain, mask: [1], contentUnits: [0xd800], expected: null, work: 2, calls: [2] },
  { name: 'span node must exist in the validated source roster', svg: plain, mask: [1], contentSpans: [[512,0,1]], expected: null, work: 8, calls: [2,5,1] },
  { name: 'first span must reference a Text node', svg: plain, mask: [1], contentSpans: [[0,0,1]], expected: null, work: 8, calls: [2,5,1] },
  { name: 'first span must cover the whole raw source', svg: plain, mask: [1], contentSpans: [[1,0,0]], expected: null, work: 8, calls: [2,5,1] },
  { name: 'span starting outside raw content is refused without indexing it', svg: plain, mask: [1], contentSpans: [[1,2,0]], expected: null, work: 8, calls: [2,5,1] },
  { name: 'span length beyond raw content is refused before addition', svg: plain, mask: [1], contentSpans: [[1,0,Number.MAX_SAFE_INTEGER]], expected: null, work: 8, calls: [2,5,1] },
  { name: 'span beginning inside a surrogate pair is refused', svg: pair, mask: [1,1], contentSpans: [[1,0,3],[2,1,2]], expected: null, work: 16, calls: [4,10,1,1] },
  { name: 'span ending inside a surrogate pair is refused', svg: pair, mask: [1,1], contentSpans: [[1,0,3],[2,0,1]], expected: null, work: 16, calls: [4,10,1,1] },
  { name: 'later spans must reference Tspan nodes', svg: pair, mask: [1,1], contentSpans: [[1,0,3],[1,0,3]], expected: null, work: 16, calls: [4,10,1,1] },
)

const longList = Array.from({ length: 256 }, (_, index) => index).join(' ')
vectors.push({
  name: 'maximum x and y lists stop after 256 addressable codepoints',
  svg: `<svg><text x="${longList}" y="${longList}">${'A'.repeat(257)}</text></svg>`, mask: Array(257).fill(1),
  expected: {
    characters: Array.from({ length: 257 }, (_, index) => [65,index,1]),
    coordinates: Array.from({ length: 257 }, (_, index) => index<256 ? [[1,index],[1,index]] : [null,null]),
  }, work: 1800, calls: [258,1029,1,256,256],
}, {
  name: 'deep large discarded source uses one rank map across all spans',
  svg: `<svg><text x="1">${'<tspan y="1">'.repeat(30)}${'A'.repeat(60_000)}${'</tspan>'.repeat(30)}</text></svg>`,
  mask: Array(60_000).fill(0),
  expected: { characters: Array.from({ length: 60_000 }, (_, index) => [65,index,1]), coordinates: Array.from({ length: 60_000 }, () => [null,null]) },
  work: 300033, calls: [60001,240001,...Array(31).fill(1)],
}, {
  name: 'maximum admitted source roster retains empty span list ownership without output',
  svg: `<svg><text>${'<tspan x="1"/>'.repeat(510)}</text></svg>`, mask: [], expected: { characters: [], coordinates: [] },
  work: 513, calls: [1,1,...Array(511).fill(1)],
})

// The production artwork reader validates and owns this SVG model. The text
// collector uses an always-accepting reservation callback; only resolve's
// callback consumes the positional budget observed by these vectors.
type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG text-position fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG text-position fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG text positioning maps addressable characters to source coordinates', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-text-position-'))
  const root = `${temporary}.noindex`; renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), clangxx = join(dirname(clang), 'clang++')
    const modules = join(root, 'modules'), source = join(root, 'text-position.mm'), binary = join(root, 'text-position')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(clangxx, ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only universal compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')

    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const models = vectors.map(vector => {
      const source = `data:image/svg+xml;base64,${Buffer.from(vector.svg).toString('base64')}`
      const artwork = createUserRaycastMenuArtwork()({ iconLight: source })!.light
      assert.ok(artwork, vector.name + ': production artwork encoding')
      return {
        artwork, addressable: vector.mask, root: vector.root ?? 1,
        initialWork: vector.initialWork ?? 0, budget: vector.budget ?? 1_000_000,
        noReserve: vector.noReserve ?? false,
        ...(vector.contentUnits && { contentUnits: vector.contentUnits }),
        ...(vector.contentSpans && { contentSpans: vector.contentSpans }),
      }
    })
    const input = models.map(model => `${JSON.stringify(model)}\n`).join('')
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation native reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line)) as Observation[]
    assert.equal(actual.length, vectors.length)
    const failures: Error[] = []
    vectors.forEach((vector, index) => { try {
      const row = actual[index]!
      assert.equal(row.read, true, `${vector.name}: Foundation validates the Host-closed SVG model`)
      assert.equal(row.matched, vector.expected !== null, vector.name + ': positioning outcome')
      assert.deepEqual(row.characters, vector.expected?.characters ?? null, vector.name + ': flattened source characters')
      assert.deepEqual(row.coordinates, vector.expected?.coordinates ?? null, vector.name + ': x/y source references')
      if (vector.work !== undefined) assert.equal(row.work, vector.work, vector.name + ': retained positional work')
      if (vector.calls) assert.deepEqual(row.calls, vector.calls, vector.name + ': positional reservations')
    } catch (cause) { failures.push(Error(vector.name, { cause })) } })
    if (failures.length) throw new AggregateError(failures, failures.length + ' SVG text-position vector failures')
    t.diagnostic(`${vectors.length} Host-derived models passed Foundation schema validation before coordinate checks, including explicit supplied-content defensive cases; collection work was separately accepted without budget charges`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
