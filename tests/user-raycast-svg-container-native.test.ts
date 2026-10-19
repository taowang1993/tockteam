import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { userRaycastSVGModel } from '../src/user-raycast-svg-model.ts'
import { menuJPEG } from './fixtures/user-raycast-menu-rasters.ts'
// @ts-expect-error First-party macOS compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error First-party cleanup owns the exact detached child and its process group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const nativeSource = String.raw`#include "user-raycast-menu-svg-walk.h"
#include "user-raycast-menu-svg-container.h"
#include <iostream>
#include <string>
int main() {
  std::string line;
  while (std::getline(std::cin, line)) { @autoreleasepool {
    NSData *input = [NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row = [NSJSONSerialization JSONObjectWithData:input options:0 error:nil];
    NSData *data = [NSJSONSerialization dataWithJSONObject:row[@"model"] options:0 error:nil];
    auto model = UserRaycastMenuSVG::read(data);
    if (!model) { std::cout << "{\"read\":false}\n"; continue; }
    UserRaycastMenuSVGGradient::Resources resources(*model);
    UserRaycastMenuSVGImage::Resources images(*model);
    UserRaycastMenuSVGWalk::Budget budget;
    if (row[@"budget"][@"nodes"]) budget.nodes=[row[@"budget"][@"nodes"] unsignedIntegerValue];
    if (row[@"budget"][@"commands"]) budget.commands=[row[@"budget"][@"commands"] unsignedIntegerValue];
    if (row[@"resourcesWork"]) resources.work=[row[@"resourcesWork"] unsignedIntegerValue];
    UserRaycastMenuSVGContainer::Collector<UserRaycastMenuSVGWalk::Budget> collector{model->value[@"nodes"],budget,resources,images};
    NSUInteger index=[row[@"index"] unsignedIntegerValue];
    std::optional<UserRaycastMenuSVGBounds::Bounds> bounds;
    if ([row[@"content"] boolValue]) {
      NSDictionary *node=model->value[@"nodes"][index];
      auto style=UserRaycastMenuSVGStyle::compute(UserRaycastMenuSVGStyle::cascade(node[@"style"] ?: @{},UserRaycastMenuSVGStyle::initial()),16,0,400,0);
      auto frame=style ? UserRaycastMenuSVGLayout::resolve(model->value[@"nodes"],index,{1,0,0,1,0,0},100,50,[(*style)[@"font-size"][0] doubleValue],false,{},UserRaycastMenuSVGPrimitives::Purpose::Geometry) : std::nullopt;
      if (frame) bounds=collector.content(index,*style,*frame);
    } else bounds=collector.subtree(index,UserRaycastMenuSVGStyle::initial(),{1,0,0,1,0,0},100,50);
    if (row[@"paintImageIndex"]) (void)images.resolve([row[@"paintImageIndex"] unsignedIntegerValue],100,50,16,0);
    id result=NSNull.null;
    if (bounds) { const auto& b=bounds->box; result=@{@"empty":@(bounds->empty),@"box":@[@(b.x),@(b.y),@(b.width),@(b.height)]}; }
    NSData *output=[NSJSONSerialization dataWithJSONObject:@{@"read":@YES,@"bounds":result,@"nodes":@(budget.nodes),@"commands":@(budget.commands),@"reads":@(images.reads)} options:0 error:nil];
    std::cout.write(static_cast<const char *>(output.bytes),output.length); std::cout << '\n';
  }}
}
`

type ExpectedBounds = Readonly<{ empty: boolean; box: readonly number[] }> | null
type Vector = Readonly<{ name: string; svg: string; index?: number; expected: ExpectedBounds; content?: boolean; budget?: { nodes?: number; commands?: number }; resourcesWork?: number; paintImageIndex?: number; counters?: { nodes?: number; commands?: number; reads?: number } }>
const vectors: Vector[] = [
  { name: 'group unions positioned children without adding the origin', svg: '<svg><g><rect x="10" y="20" width="4" height="5"/><rect x="40" y="30" width="5" height="15"/></g></svg>', expected: { empty: false, box: [10, 20, 35, 25] } },
  { name: 'affine cubic bounds remain tight inside a group', svg: '<svg><g><path d="M0 0C0 100 100 100 100 0" transform="matrix(1 0 1 1 0 0)"/></g></svg>', expected: { empty: false, box: [0, 0, 100 * Math.sqrt(2), 75] } },
  { name: 'paint opacity and effects do not change object geometry', svg: '<svg><g opacity="0" fill="none" clip-path="url(#missing)" mask="url(#missing)"><rect x="10" y="20" width="4" height="5"/></g></svg>', expected: { empty: false, box: [10, 20, 4, 5] } },
  { name: 'unused stroke ex lengths do not require a geometry font query', svg: '<svg><g stroke-width="1ex"><rect x="1" y="2" width="3" height="4"/></g></svg>', expected: { empty: false, box: [1, 2, 3, 4] } },
  { name: 'unused overflowing stroke metrics do not reject object bounds', svg: '<svg><g font-size="20" stroke-width="1000000000em"><rect x="1" y="2" width="3" height="4"/></g></svg>', expected: { empty: false, box: [1, 2, 3, 4] } },
  { name: 'geometry still computes inherited font-relative lengths', svg: '<svg><g font-size="20"><rect font-size=".5em" x="1em" y="2em" width="2em" height="1em"/></g></svg>', expected: { empty: false, box: [10, 20, 20, 10] } },
  { name: 'unclipped nested viewport geometry retains overflow and its own percent basis', svg: '<svg><g><svg x="10" y="20" width="40" height="20" viewBox="0 0 10 10"><rect x="-50%" y="-50%" width="200%" height="200%"/></svg></g></svg>', expected: { empty: false, box: [10, 10, 40, 40] } },
  { name: 'use and source transforms apply the use offset exactly once', svg: '<svg><g><defs><rect id="r" x="1" y="2" width="3" height="4" transform="translate(2 3)"/></defs><use href="#r" x="5" y="6" transform="scale(2)"/></g></svg>', expected: { empty: false, box: [16, 22, 6, 8] } },
  { name: 'copies resolve font-relative geometry independently', svg: '<svg><g><defs><rect id="r" width="1em" height="1em"/></defs><use href="#r" x="10" font-size="4"/><use href="#r" x="40" font-size="20"/></g></svg>', expected: { empty: false, box: [10, 0, 50, 20] } },
  { name: 'symbol instance dimensions map its viewBox before union', svg: '<svg><g><symbol id="s" viewBox="10 20 10 5"><rect x="10" y="20" width="100%" height="100%"/></symbol><use href="#s" x="4" y="6" width="30" height="20"/></g></svg>', expected: { empty: false, box: [4, 8.5, 30, 15] } },
  { name: 'direct zero-width leaf retains positioned line geometry', svg: '<svg><rect x="10" y="20" width="0" height="4"/></svg>', expected: { empty: false, box: [10, 20, 0, 4] } },
  { name: 'render-disabled zero-size shapes do not extend an ancestor union', svg: '<svg><g><rect x="100" y="100" width="0" height="4"/><circle cx="200" cy="200" r="0"/><ellipse cx="300" cy="300" rx="0" ry="4"/><rect x="1" y="2" width="3" height="4"/></g></svg>', expected: { empty: false, box: [1, 2, 3, 4] } },
  { name: 'a zero-length line still contributes its point to an ancestor', svg: '<svg><g><line x1="20" y1="30" x2="20" y2="30"/><rect x="1" y="2" width="3" height="4"/></g></svg>', expected: { empty: false, box: [1, 2, 19, 28] } },
  { name: 'singular transform retains analytical collapsed geometry', svg: '<svg><g transform="matrix(1 0 2 0 0 4)"><circle cx="3" cy="4" r="2"/></g></svg>', expected: { empty: false, box: [11 - Math.sqrt(20), 4, 2 * Math.sqrt(20), 0] } },
  { name: 'an unresolved use contributes its positioned anchor', svg: '<svg><g><use href="#missing" x="10" y="20"/><rect x="30" y="40" width="5" height="6"/></g></svg>', expected: { empty: false, box: [10, 20, 25, 26] } },
  { name: 'image bounds use the requested box before aspect fitting', svg: `<svg><g><image x="2" y="3" width="20" height="10" href="${menuJPEG}"/></g></svg>`, expected: { empty: false, box: [2, 3, 20, 10] } },
  { name: 'missing image with definite geometry retains its requested box', svg: '<svg><g><image x="2" y="3" width="20" height="10"/></g></svg>', expected: { empty: false, box: [2, 3, 20, 10] } },
  { name: 'direct zero-width image retains its requested line', svg: `<svg><image x="7" y="8" width="0" height="10" href="${menuJPEG}"/></svg>`, expected: { empty: false, box: [7, 8, 0, 10] } },
  { name: 'render-disabled zero-width image does not extend its ancestor', svg: `<svg><g><image x="100" y="200" width="0" height="10" href="${menuJPEG}"/><rect x="1" y="2" width="3" height="4"/></g></svg>`, expected: { empty: false, box: [1, 2, 3, 4] } },
  { name: 'missing image with an automatic dimension remains unsupported', svg: '<svg><g><image x="2" y="3" width="20"/></g></svg>', expected: null },
  { name: 'geometry ex lengths still require the deferred font query', svg: '<svg><g><rect width="1ex" height="2"/></g></svg>', expected: null },
  { name: 'unreferenced symbols and definitions do not contribute', svg: '<svg><g><defs><rect width="100" height="100"/></defs><symbol><rect width="200" height="200"/></symbol><rect x="1" y="2" width="3" height="4"/></g></svg>', expected: { empty: false, box: [1, 2, 3, 4] } },
  { name: 'expanded copies share the existing cumulative command budget', svg: '<svg><g><defs><g id="r">' + '<rect width="1" height="1"/>'.repeat(32) + '</g></defs>' + '<use href="#r"/>'.repeat(128) + '</g></svg>', expected: null },
  { name: 'unsupported text does not invent geometry', svg: '<svg><g><text>Pending</text></g></svg>', expected: null },
  { name: 'group content bounds exclude the group own transform', svg: '<svg><g transform="translate(100 200) scale(3)"><rect x="10" y="20" width="4" height="5"/></g></svg>', content: true, expected: { empty: false, box: [10, 20, 4, 5] } },
  { name: 'use content bounds exclude the outer use translation and transform', svg: '<svg><defs><rect id="r" x="1" y="2" width="3" height="4" transform="translate(2 3)"/></defs><use href="#r" x="5" y="6" transform="scale(2)"/></svg>', index: 3, content: true, expected: { empty: false, box: [3, 5, 3, 4] } },
  { name: 'svg content bounds use established viewBox user coordinates', svg: '<svg><svg x="10" y="20" width="40" height="20" viewBox="10 20 10 10" transform="scale(2)"><rect x="10" y="20" width="50%" height="50%"/></svg></svg>', content: true, expected: { empty: false, box: [10, 20, 5, 5] } },
  { name: 'root content bounds exclude output fitting', svg: '<svg viewBox="0 0 200 100"><rect x="150" y="75" width="10" height="10"/></svg>', index: 0, content: true, expected: { empty: false, box: [150, 75, 10, 10] } },
  { name: 'zero-size instance viewports do not extend the union', svg: '<svg><g><symbol id="s" viewBox="0 0 10 10"><rect width="100" height="100"/></symbol><use href="#s" width="0" height="20"/><rect x="1" y="2" width="3" height="4"/></g></svg>', expected: { empty: false, box: [1, 2, 3, 4] } },
  { name: 'empty transformed containers do not add the origin or an anchor', svg: '<svg><g><g transform="translate(100 200)"/><rect x="1" y="2" width="3" height="4"/></g></svg>', expected: { empty: false, box: [1, 2, 3, 4] } },
  { name: 'geometry and later image placement share one source metadata read', svg: `<svg><g><image x="2" y="3" width="20" height="10" href="${menuJPEG}"/></g></svg>`, paintImageIndex: 2, counters: { reads: 1 }, expected: { empty: false, box: [2, 3, 20, 10] } },
  { name: 'reused image boxes resolve font sizes while sharing metadata', svg: `<svg><g><defs><image id="i" href="${menuJPEG}" width="1em"/></defs><use href="#i" font-size="10"/><use href="#i" x="30" font-size="20"/></g></svg>`, counters: { reads: 1 }, expected: { empty: false, box: [0, 0, 50, 20] } },
  { name: 'exhausted command budget refuses before analytical work', svg: '<svg><g><rect width="1" height="1"/></g></svg>', budget: { commands: 32760 }, counters: { commands: 32760 }, expected: null },
  { name: 'extra geometry visits share the existing node budget', svg: '<svg><g><rect width="1" height="1"/></g></svg>', budget: { nodes: 8191 }, counters: { nodes: 8192 }, expected: null },
  { name: 'resource work and geometry visits share the node work ceiling', svg: '<svg><g><rect width="1" height="1"/></g></svg>', resourcesWork: 8192, counters: { nodes: 0 }, expected: null },
]

function closeNumber(actual: unknown, expected: number, label: string): void {
  assert.ok(typeof actual === 'number' && Number.isFinite(actual) && Math.abs(actual - expected) < 1e-9, `${label}: ${actual} != ${expected}`)
}

function assertBounds(actual: unknown, expected: ExpectedBounds, label: string): void {
  if (expected === null) { assert.equal(actual, null, `${label}: rejects unbounded derived geometry`); return }
  assert.ok(actual && typeof actual === 'object', `${label}: returns bounds`)
  const result = actual as { empty: boolean; box: unknown }
  assert.equal(result.empty, expected.empty, `${label}: empty state`)
  const box = result.box
  assert.ok(Array.isArray(box), `${label}: returns a box`)
  assert.equal(box.length, 4, `${label}: box has four values`)
  expected.box.forEach((value, index) => closeNumber(box[index], value, `${label}.box[${index}]`))
}

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG bounds fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID'); onProcess(child.pid)
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG bounds fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG container bounds collect geometry in the requested coordinate space', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  // Prepare every Host input before launching a compiler or reader. Admission
  // failures must not leave a child waiting on an input pipe without custody.
  const models = vectors.map(vector => userRaycastSVGModel(`data:image/svg+xml;base64,${Buffer.from(vector.svg).toString('base64')}`))
  const input = models.map((model, index) => { const { name: _name, expected: _expected, svg: _svg, counters: _counters, ...options } = vectors[index]!; return `${JSON.stringify({model, ...options, index: options.index ?? 1})}\n` }).join('')
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-container-'))
  const root = `${temporary}.noindex`; renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), clangxx = join(dirname(clang), 'clang++')
    const modules = join(root, 'modules'), source = join(root, 'container.mm'), binary = join(root, 'container')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(clangxx, [ '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation-only host compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')

    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 15_000, 2 * 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation native reader failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line)) as { read: boolean; bounds: unknown; nodes: number; commands: number; reads: number }[]
    assert.equal(actual.length, vectors.length)
    vectors.forEach((vector, index) => {
      assert.equal(actual[index]!.read, true, `${vector.name}: Foundation validates the Host-closed SVG model`)
      assertBounds(actual[index]!.bounds, vector.expected, vector.name)
      for (const [key, expected] of Object.entries(vector.counters ?? {})) assert.equal(actual[index]![key as 'nodes' | 'commands' | 'reads'], expected, `${vector.name}: ${key}`)
      assert.ok(actual[index]!.nodes<=8192 && actual[index]!.commands<=32768, `${vector.name}: bounded cumulative work`)
    })
    t.diagnostic(`${vectors.length} Host SVG vectors passed through Foundation schema validation before pure container bounds resolution; no CoreGraphics, AppKit, font, image, or drawing APIs`)
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
