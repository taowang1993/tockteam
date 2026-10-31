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
#include <iostream>
#include <string>
using namespace UserRaycastMenuSVGTextContent;
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    auto model=UserRaycastMenuSVG::readArtwork(row[@"artwork"]);
    if (!model) { std::cout << "{\"read\":false}\n"; continue; }
    size_t work=[row[@"initialWork"] unsignedIntegerValue],budget=[row[@"budget"] unsignedIntegerValue];
    bool failed=false; NSMutableArray *calls=[NSMutableArray array];
    std::function<bool(size_t)> reserve;
    if (![row[@"noReserve"] boolValue]) reserve=[&](size_t amount) {
      if (failed) return false;
      if (calls.count>=2048) { failed=true; return false; }
      [calls addObject:@(amount)];
      if (work>budget || amount>budget-work) { failed=true; return false; }
      work+=amount; return true;
    };
    auto result=collect(model->value[@"nodes"],[row[@"root"] unsignedIntegerValue],reserve);
    NSMutableArray *units=[NSMutableArray array],*chunks=[NSMutableArray array],*spans=[NSMutableArray array];
    if (result) {
      for (uint16_t unit:result->units) [units addObject:@(unit)];
      for (const auto& c:result->chunks) [chunks addObject:@[@(c.node),@(c.child),@(c.offset),@(c.length)]];
      for (const auto& s:result->spans) [spans addObject:@[@(s.node),@(s.offset),@(s.length)]];
    }
    id null=NSNull.null;
    NSDictionary *output=@{@"read":@YES,@"matched":@(result.has_value()),@"units":result ? units : null,
      @"chunks":result ? chunks : null,@"spans":result ? spans : null,@"work":@(work),@"calls":calls};
    NSData *bytes=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!bytes) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(bytes.bytes),bytes.length); std::cout << '\n';
  }}
  return 0;
}`

type Expected = { units: number[]; chunks: number[][]; spans: number[][] }
type Vector = { name: string; svg: string; expected: Expected | null; work: number; root?: number; budget?: number; initialWork?: number; noReserve?: boolean; calls?: number[]; emptyStrings?: boolean }
type Observation = { read: boolean; matched: boolean; units: number[] | null; chunks: number[][] | null; spans: number[][] | null; work: number; calls: number[] }
const vectors: Vector[] = [
  {
    name: "empty root text reserves its span but emits no chunk", svg: "<svg><text/></svg>",
    expected: {"units":[],"chunks":[],"spans":[[1,0,0]]}, "root":1,"work":1
  },
  {
    name: "one direct text chunk charges node slot chunk and unit", svg: "<svg><text>A</text></svg>",
    expected: {"units":[65],"chunks":[[1,0,0,1]],"spans":[[1,0,1]]}, "root":1,"work":4
  },
  {
    name: "mixed text and tspan order matches the canonical example", svg: "<svg><text>A<tspan>B</tspan>C</text></svg>",
    expected: {"units":[65,66,67],"chunks":[[1,0,0,1],[2,0,1,1],[1,2,2,1]],"spans":[[1,0,3],[2,1,1]]}, "root":1,"work":12
  },
  {
    name: "nested tspan chunks and spans are emitted in preorder", svg: "<svg><text>A<tspan>B<tspan>C</tspan>D</tspan>E</text></svg>",
    expected: {"units":[65,66,67,68,69],"chunks":[[1,0,0,1],[2,0,1,1],[3,0,2,1],[2,2,3,1],[1,2,4,1]],"spans":[[1,0,5],[2,1,3],[3,2,1]]}, "root":1,"work":20
  },
  {
    name: "sibling empty tspans keep zero-length spans at current offsets", svg: "<svg><text><tspan/><tspan>A</tspan><tspan/></text></svg>",
    expected: {"units":[65],"chunks":[[3,0,0,1]],"spans":[[1,0,1],[2,0,0],[3,0,1],[4,1,0]]}, "root":1,"work":10
  },
  {
    name: "empty nested tspan does not add a raw chunk", svg: "<svg><text>A<tspan/>B</text></svg>",
    expected: {"units":[65,66],"chunks":[[1,0,0,1],[1,2,1,1]],"spans":[[1,0,2],[2,1,0]]}, "root":1,"work":9
  },
  {
    name: "XML entities decode into raw UTF16 units without flattening boundaries", svg: "<svg><text>A&amp;B&#x1F642;</text></svg>",
    expected: {"units":[65,38,66,55357,56898],"chunks":[[1,0,0,5]],"spans":[[1,0,5]]}, "root":1,"work":8
  },
  {
    name: "numeric tab line feed and carriage return references stay literal", svg: "<svg><text>&#x9;&#xA;&#xD;</text></svg>",
    expected: {"units":[9,10,13],"chunks":[[1,0,0,3]],"spans":[[1,0,3]]}, "root":1,"work":6
  },
  {
    name: "literal and referenced whitespace is retained exactly", svg: "<svg><text> &#x9;&#xD;\n A </text></svg>",
    expected: {"units":[32,9,13,10,32,65,32],"chunks":[[1,0,0,7]],"spans":[[1,0,7]]}, "root":1,"work":10
  },
  {
    name: "whitespace-only content remains a nonempty raw chunk", svg: "<svg><text> \t\n</text></svg>",
    expected: {"units":[32,9,10],"chunks":[[1,0,0,3]],"spans":[[1,0,3]]}, "root":1,"work":6
  },
  {
    name: "supplementary character occupies two UTF16 offsets in one chunk", svg: "<svg><text>🙂</text></svg>",
    expected: {"units":[55357,56898],"chunks":[[1,0,0,2]],"spans":[[1,0,2]]}, "root":1,"work":5
  },
  {
    name: "precomposed and decomposed text stay distinct without normalization", svg: "<svg><text>é e&#x301;</text></svg>",
    expected: {"units":[233,32,101,769],"chunks":[[1,0,0,4]],"spans":[[1,0,4]]}, "root":1,"work":7
  },
  {
    name: "emoji ZWJ sequence is preserved as five UTF16 units", svg: "<svg><text>👩&#x200D;💻</text></svg>",
    expected: {"units":[55357,56425,8205,55357,56507],"chunks":[[1,0,0,5]],"spans":[[1,0,5]]}, "root":1,"work":8
  },
  {
    name: "BOM remains the first literal code unit", svg: "<svg><text>&#xFEFF;A</text></svg>",
    expected: {"units":[65279,65],"chunks":[[1,0,0,2]],"spans":[[1,0,2]]}, "root":1,"work":5
  },
  {
    name: "position transform and style attributes do not change node identity or text", svg: "<svg><text x=\"1 2\" y=\"3\" transform=\"translate(4 5)\" font-size=\"20\">A<tspan x=\"7\" y=\"8\" transform=\"scale(2)\">B</tspan>C</text></svg>",
    expected: {"units":[65,66,67],"chunks":[[1,0,0,1],[2,0,1,1],[1,2,2,1]],"spans":[[1,0,3],[2,1,1]]}, "root":1,"work":12
  },
  {
    name: "nested text element is ignored as a child slot", svg: "<svg><text>A<text>hidden</text>B</text></svg>",
    expected: {"units":[65,66],"chunks":[[1,0,0,1],[1,2,1,1]],"spans":[[1,0,2]]}, "root":1,"work":8
  },
  {
    name: "group subtree and its nested tspan are not traversed", svg: "<svg><text>A<g><tspan>hidden</tspan></g>B</text></svg>",
    expected: {"units":[65,66],"chunks":[[1,0,0,1],[1,2,1,1]],"spans":[[1,0,2]]}, "root":1,"work":8
  },
  {
    name: "rect subtree is ignored without scanning its text child", svg: "<svg><text>A<rect><text>hidden</text></rect>B</text></svg>",
    expected: {"units":[65,66],"chunks":[[1,0,0,1],[1,2,1,1]],"spans":[[1,0,2]]}, "root":1,"work":8
  },
  {
    name: "use reference does not expand referenced text content", svg: "<svg><defs><text id=\"target\">Hidden</text></defs><text>A<use href=\"#target\"/>B</text></svg>",
    expected: {"units":[65,66],"chunks":[[3,0,0,1],[3,2,1,1]],"spans":[[3,0,2]]}, "root":3,"work":8
  },
  {
    name: "title and desc subtrees are skipped while direct siblings remain ordered", svg: "<svg><text>A<title>T<tspan>X</tspan></title>B<desc>D</desc>C</text></svg>",
    expected: {"units":[65,66,67],"chunks":[[1,0,0,1],[1,2,1,1],[1,4,2,1]],"spans":[[1,0,3]]}, "root":1,"work":12
  },
  {
    name: "explicit target selects the second sibling text node only", svg: "<svg><text>A</text><text>B</text></svg>",
    expected: {"units":[66],"chunks":[[2,0,0,1]],"spans":[[2,0,1]]}, "root":2,"work":4
  },
  {
    name: "SVG root cannot be used as the requested Text collector root", svg: "<svg><text>A</text></svg>",
    expected: null, "root":0,"work":0
  },
  {
    name: "single-character target succeeds at exact work limit", svg: "<svg><text>A</text></svg>",
    expected: {"units":[65],"chunks":[[1,0,0,1]],"spans":[[1,0,1]]}, "root":1,"budget":4,"work":4
  },
  {
    name: "one-less limit fails before copying the first string chunk", svg: "<svg><text>A</text></svg>",
    expected: null, "root":1,"budget":3,"work":2
  },
  {
    name: "mixed nested target succeeds at exact total work limit", svg: "<svg><text>A<tspan>B</tspan>C</text></svg>",
    expected: {"units":[65,66,67],"chunks":[[1,0,0,1],[2,0,1,1],[1,2,2,1]],"spans":[[1,0,3],[2,1,1]]}, "root":1,"budget":12,"work":12
  },
  {
    name: "limit before final chunk retains accepted work but publishes no partial output", svg: "<svg><text>A<tspan>B</tspan>C</text></svg>",
    expected: null, "root":1,"budget":11,"work":10
  },
]

// Parent cases cover reservation failures, source identity across chunk
// boundaries, synthetic empty strings and the strict model's large limits.
vectors.push(
  { name: 'zero remaining work refuses before the first span', svg: '<svg><text/></svg>', expected: null, work: 0, budget: 0, calls: [1] },
  { name: 'child admission fails before string inspection', svg: '<svg><text>A</text></svg>', expected: null, work: 1, budget: 1, calls: [1,1] },
  { name: 'nested span admission retains earlier string work', svg: '<svg><text>A<tspan>B</tspan>C</text></svg>', expected: null, work: 5, budget: 5, calls: [1,1,2,1,1] },
  { name: 'missing callback refuses without growth', svg: '<svg><text>A</text></svg>', expected: null, work: 5, initialWork: 5, noReserve: true, calls: [] },
  { name: 'caller work is shared at the exact remaining boundary', svg: '<svg><text>A</text></svg>', expected: { units: [65], chunks: [[1,0,0,1]], spans: [[1,0,1]] }, work: 9, initialWork: 5, budget: 9, calls: [1,1,2] },
  { name: 'already overspent caller refuses without subtraction underflow', svg: '<svg><text>A</text></svg>', expected: null, work: 7, initialWork: 7, budget: 6, calls: [1] },
  { name: 'standalone Tspan is not a Text collection root', svg: '<svg><tspan>A</tspan></svg>', expected: null, work: 0, calls: [] },
  { name: 'out-of-range root refuses before reservation', svg: '<svg><text>A</text></svg>', root: 999, expected: null, work: 0, calls: [] },
  { name: 'empty source strings retain distinct source chunks', svg: '<svg><text/></svg>', emptyStrings: true, expected: { units: [], chunks: [[1,0,0,0],[1,1,0,0]], spans: [[1,0,0]] }, work: 5, calls: [1,1,1,1,1] },
  { name: 'joined emoji preserves the style boundary around the joiner', svg: '<svg><text>👩<tspan>&#x200D;</tspan>💻</text></svg>', expected: { units: [0xd83d,0xdc69,0x200d,0xd83d,0xdcbb], chunks: [[1,0,0,2],[2,0,2,1],[1,2,3,2]], spans: [[1,0,5],[2,2,1]] }, work: 14 },
  { name: 'collapsible whitespace remains raw across source spans', svg: '<svg><text>a \n<tspan> \t</tspan> b</text></svg>', expected: { units: [97,32,10,32,9,32,98], chunks: [[1,0,0,3],[2,0,3,2],[1,2,5,2]], spans: [[1,0,7],[2,3,2]] }, work: 16 },
  { name: 'large admitted source stays bounded with exact copy reservation', svg: '<svg><text>'+'A'.repeat(60000)+'</text></svg>', expected: { units: Array(60000).fill(65), chunks: [[1,0,0,60000]], spans: [[1,0,60000]] }, work: 60003, budget: 60003, calls: [1,1,60001] },
  { name: 'maximum source-node model retains every empty span', svg: '<svg><text>'+'<tspan/>'.repeat(510)+'</text></svg>', expected: { units: [], chunks: [], spans: Array.from({length:511},(_,i)=>[i+1,0,0]) }, work: 1021, budget: 1021 },
  { name: 'deepest Host text source retains enclosing ranges', svg: '<svg><text>'+'<tspan>'.repeat(30)+'A'+'</tspan>'.repeat(30)+'</text></svg>', expected: { units: [65], chunks: [[31,0,0,1]], spans: Array.from({length:31},(_,i)=>[i+1,0,1]) }, work: 64 },
  { name: 'deepest empty Tspan structure preserves zero ranges', svg: '<svg><text>'+'<tspan>'.repeat(31)+'</tspan>'.repeat(31)+'</text></svg>', expected: { units: [], chunks: [], spans: Array.from({length:32},(_,i)=>[i+1,0,0]) }, work: 63 },
)


type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG text-content fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG text-content fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG text collection preserves raw source order and ranges', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-text-content-'))
  const root = `${temporary}.noindex`; renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), clangxx = join(dirname(clang), 'clang++')
    const modules = join(root, 'modules'), source = join(root, 'text-content.mm'), binary = join(root, 'text-content')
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
      const root = vector.root ?? 1
      let artwork = createUserRaycastMenuArtwork()({ iconLight: source })!.light
      assert.ok(artwork, vector.name + ': production artwork encoding')
      if (vector.emptyStrings) {
        const model = JSON.parse(Buffer.from(artwork.split(',')[1]!, 'base64').toString('utf8'))
        model.nodes[root].children = ['', ...model.nodes[root].children, '']
        artwork = 'data:application/vnd.tockteam.svg+json;base64,' + Buffer.from(JSON.stringify(model)).toString('base64')
      }
      return { artwork, root, budget: vector.budget ?? 131072, initialWork: vector.initialWork ?? 0, noReserve: vector.noReserve ?? false }
    })
    const input = models.map(model => `${JSON.stringify(model)}\n`).join('')
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation native reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line)) as Observation[]
    assert.equal(actual.length, vectors.length)
    const failures: Error[] = []
    vectors.forEach((vector, index) => { try {
      assert.equal(actual[index]!.read, true, `${vector.name}: Foundation validates the Host-closed SVG model`)
      const row = actual[index]!
      assert.equal(row.matched, vector.expected !== null, vector.name + ': collection outcome')
      assert.deepEqual(row.units, vector.expected?.units ?? null, vector.name + ': raw UTF16')
      assert.deepEqual(row.chunks, vector.expected?.chunks ?? null, vector.name + ': source chunks')
      assert.deepEqual(row.spans, vector.expected?.spans ?? null, vector.name + ': subtree ranges')
      assert.equal(row.work, vector.work, vector.name + ': retained cumulative work')
      if (vector.calls) assert.deepEqual(row.calls, vector.calls, vector.name + ': reservations')
    } catch (cause) { failures.push(Error(vector.name, { cause })) } })
    if (failures.length) throw new AggregateError(failures, failures.length + ' SVG text-content vector failures')
    t.diagnostic(`${vectors.length} Host-derived model vectors passed through Foundation schema validation before raw text collection; no CoreGraphics, AppKit, font, image, shaping or drawing APIs`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
