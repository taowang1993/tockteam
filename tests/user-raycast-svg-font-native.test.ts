import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { userRaycastSVGModel } from '../src/user-raycast-svg-model.ts'
// @ts-expect-error First-party compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error First-party cleanup owns the exact detached child/group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const nativeSource = String.raw`#include "user-raycast-menu-svg-font.h"
#include "user-raycast-menu-svg.h"
#include <cmath>
#include <iostream>
#include <limits>
#include <string>
using namespace UserRaycastMenuSVGFont;
static id jsonValue(const std::optional<double>& value) { return value ? @(*value) : NSNull.null; }
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *data=[NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    NSData *encoded=[NSJSONSerialization dataWithJSONObject:row[@"model"] options:0 error:nil];
    auto model=UserRaycastMenuSVG::read(encoded);
    if (!model) { std::cout << "{\"read\":false}\n"; continue; }
    NSArray *nodes=model->value[@"nodes"], *chain=row[@"chain"], *responses=row[@"responses"];
    NSMutableArray *requests=[NSMutableArray array]; NSUInteger responseIndex=0;
    Resolver resolver;
    resolver.work=[row[@"work"] unsignedIntegerValue];
    resolver.query=[&](const Request& request)->std::optional<double> {
      NSMutableArray *family=[NSMutableArray arrayWithCapacity:request.family.count];
      for (id member in request.family) [family addObject:member];
      [requests addObject:@{@"family":family,@"size":@(request.size),@"weight":@(request.weight)}];
      if (responses) {
        if (responseIndex >= responses.count) { responseIndex++; return {}; }
        id value=responses[responseIndex++];
        if (value == NSNull.null) return {};
        if ([value isKindOfClass:NSString.class]) {
          if ([value isEqual:@"nan"]) return std::numeric_limits<double>::quiet_NaN();
          if ([value isEqual:@"infinity"]) return std::numeric_limits<double>::infinity();
        }
        return [value doubleValue];
      }
      return request.size/2;
    };
    Context context{UserRaycastMenuSVGStyle::initial(),{}};
    if (row[@"seedEx"] && row[@"seedEx"] != NSNull.null) context.ex=[row[@"seedEx"] doubleValue];
    if ([row[@"seedEx"] isKindOfClass:NSString.class]) {
      if ([row[@"seedEx"] isEqual:@"nan"]) context.ex=std::numeric_limits<double>::quiet_NaN();
      if ([row[@"seedEx"] isEqual:@"infinity"]) context.ex=std::numeric_limits<double>::infinity();
    }
    if (row[@"seedEm"] || row[@"seedWeight"]) {
      NSMutableDictionary *seed=context.style.mutableCopy;
      if (row[@"seedEm"]) seed[@"font-size"]=@[@([row[@"seedEm"] doubleValue]),@"px"];
      if (row[@"seedWeight"]) seed[@"font-weight"]=@([row[@"seedWeight"] doubleValue]);
      context.style=seed.copy;
    }
    bool ok=true; NSUInteger failedAt=NSNotFound;
    for (NSUInteger i=0;i<chain.count;i++) {
      NSUInteger index=[chain[i] unsignedIntegerValue];
      auto next=resolver.resolve(nodes[index],context);
      if (!next) { ok=false; failedAt=i; break; }
      context=*next;
    }
    NSMutableDictionary *output=[@{@"read":@YES,@"ok":@(ok),@"requests":requests,@"work":@(resolver.work),@"ex":ok?jsonValue(context.ex):NSNull.null} mutableCopy];
    if (ok) {
      NSMutableDictionary *style=[NSMutableDictionary dictionary];
      for (NSString *key in @[@"font-family",@"font-size",@"font-weight",@"stroke-width",@"stroke-dasharray",@"stroke-dashoffset",@"letter-spacing"])
        style[key]=context.style[key] ?: NSNull.null;
      output[@"style"]=style;
    } else output[@"at"]=@(failedAt);
    NSData *result=[NSJSONSerialization dataWithJSONObject:output options:0 error:nil];
    if (!result) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(result.bytes),result.length);std::cout << '\n';
  }}
}`

type Request = Readonly<{ family: unknown[]; size: number; weight: number }>
type Output = Readonly<{ read: true; ok: boolean; requests: Request[]; work: number; ex: number | null; at?: number; style?: Record<string, unknown> }>
type Vector = Readonly<{
  name: string
  svg: string
  responses?: readonly (number | null | 'nan' | 'infinity')[]
  seedEx?: number | null | 'nan' | 'infinity'
  seedEm?: number
  seedWeight?: number
  work?: number
  expected: Omit<Output, 'read'>
}>

const serif = [{ kind: 'generic', name: 'serif' }]
const family = (name: string) => [{ kind: 'family', name }]
const request = (familyValue: unknown[], size: number, weight: number): Request => ({ family: familyValue, size, weight })
const computed = (partial: Record<string, unknown> = {}) => ({
  'font-family': serif, 'font-size': [16, 'px'], 'font-weight': 400, 'stroke-width': [1, 'px'],
  'stroke-dasharray': [], 'stroke-dashoffset': [0, 'px'], 'letter-spacing': 'normal', ...partial,
})
const vectors: Vector[] = [
  { name: 'ordinary computed style does not ask for an ex metric', svg: '<svg font-size="20"><g stroke-width="2em"><rect/></g></svg>', expected: { ok: true, requests: [], work: 0, ex: null, style: computed({ 'font-size': [20, 'px'], 'stroke-width': [40, 'px'] }) } },
  { name: 'em-only geometry remains independent of font measurement', svg: '<svg><g><rect width="2em" stroke-width="3em"/></g></svg>', expected: { ok: true, requests: [], work: 0, ex: null, style: computed({ 'stroke-width': [48, 'px'] }) } },
  { name: 'geometry ex asks once for the current font', svg: '<svg><g><rect width="1ex"/></g></svg>', expected: { ok: true, requests: [request(serif, 16, 400)], work: 1, ex: 8, style: computed() } },
  { name: 'font-size ex measures the parent font and reuses the same current font metric', svg: '<svg><g font-size="2ex"><rect/></g></svg>', expected: { ok: true, requests: [request(serif, 16, 400)], work: 1, ex: 8, style: computed() } },
  { name: 'font-size ex asks for parent before querying a changed current family', svg: '<svg><g font-size="2ex" font-family="Example"><rect width="1ex"/></g></svg>', responses: [6, 7], expected: { ok: true, requests: [request(serif, 16, 400), request(family('Example'), 12, 400)], work: 2, ex: 7, style: computed({ 'font-family': family('Example'), 'font-size': [12, 'px'] }) } },
  { name: 'font-size ex asks for current weight after computing bold', svg: '<svg><g font-size="2ex" font-weight="bold"><rect width="1ex"/></g></svg>', responses: [8, 5], expected: { ok: true, requests: [request(serif, 16, 400), request(serif, 16, 700)], work: 2, ex: 5, style: computed({ 'font-weight': 700 }) } },
  { name: 'measured parent and current ex are reused by an unchanged child font', svg: '<svg><g font-size="2ex" font-family="Example" stroke-width="1ex"><rect width="1ex"/></g></svg>', responses: [8, 7], expected: { ok: true, requests: [request(serif, 16, 400), request(family('Example'), 16, 400)], work: 2, ex: 7, style: computed({ 'font-family': family('Example'), 'stroke-width': [7, 'px'] }) } },
  { name: 'known parent ex is reused when family size and weight match', svg: '<svg><g><rect width="1ex"/></g></svg>', seedEx: 5, expected: { ok: true, requests: [], work: 0, ex: 5, style: computed() } },
  { name: 'known parent ex is discarded when the child changes family', svg: '<svg><g font-family="Example"><rect width="1ex"/></g></svg>', seedEx: 5, responses: [3], expected: { ok: true, requests: [request(family('Example'), 16, 400)], work: 1, ex: 3, style: computed({ 'font-family': family('Example') }) } },
  { name: 'known parent ex is discarded when the child changes size', svg: '<svg><g font-size="20"><rect width="1ex"/></g></svg>', seedEx: 5, responses: [4], expected: { ok: true, requests: [request(serif, 20, 400)], work: 1, ex: 4, style: computed({ 'font-size': [20, 'px'] }) } },
  { name: 'known parent ex is discarded when the child changes weight', svg: '<svg><g font-weight="bold"><rect width="1ex"/></g></svg>', seedEx: 5, responses: [4], expected: { ok: true, requests: [request(serif, 16, 700)], work: 1, ex: 4, style: computed({ 'font-weight': 700 }) } },
  { name: 'family request preserves the ordered fallback list', svg: '<svg><g font-family="First, Second, sans-serif"><rect width="1ex"/></g></svg>', responses: [9], expected: { ok: true, requests: [request([...family('First'), ...family('Second'), { kind: 'generic', name: 'sans-serif' }], 16, 400)], work: 1, ex: 9, style: computed({ 'font-family': [...family('First'), ...family('Second'), { kind: 'generic', name: 'sans-serif' }] }) } },
  { name: 'font percentage uses parent em and leaves ex unknown', svg: '<svg><g font-size="125%"><rect/></g></svg>', expected: { ok: true, requests: [], work: 0, ex: null, style: computed({ 'font-size': [20, 'px'] }) } },
  { name: 'smaller keyword uses the parent em without a font query', svg: '<svg><g font-size="smaller"><rect/></g></svg>', expected: { ok: true, requests: [], work: 0, ex: null, style: computed({ 'font-size': [16 / 1.2, 'px'] }) } },
  { name: 'larger keyword uses the parent em without a font query', svg: '<svg><g font-size="larger"><rect/></g></svg>', expected: { ok: true, requests: [], work: 0, ex: null, style: computed({ 'font-size': [19.2, 'px'] }) } },
  { name: 'relative bolder weight is sent to the current font request', svg: '<svg><g font-weight="bolder"><rect width="1ex"/></g></svg>', responses: [6], expected: { ok: true, requests: [request(serif, 16, 700)], work: 1, ex: 6, style: computed({ 'font-weight': 700 }) } },
  { name: 'relative lighter weight is computed before current font measurement', svg: '<svg><g font-weight="700"><rect font-weight="lighter" width="1ex"/></g></svg>', responses: [6], expected: { ok: true, requests: [request(serif, 16, 400)], work: 1, ex: 6, style: computed({ 'font-weight': 400 }) } },
  { name: 'inherited computed em length stays px after child font changes', svg: '<svg><g font-size="2em" stroke-width="2em"><rect font-size="larger"/></g></svg>', expected: { ok: true, requests: [], work: 0, ex: null, style: computed({ 'font-size': [38.4, 'px'], 'stroke-width': [64, 'px'] }) } },
  { name: 'zero font gives known zero ex without a provider call', svg: '<svg><g font-size="0"><rect letter-spacing="2ex" width="1ex"/></g></svg>', expected: { ok: true, requests: [], work: 0, ex: 0, style: computed({ 'font-size': [0, 'px'], 'letter-spacing': [0, 'px'] }) } },
  { name: 'one current font query resolves dash and spacing ex lengths', svg: '<svg><g><rect stroke-dasharray="1ex 2ex" stroke-dashoffset="-3ex" letter-spacing=".5ex"/></g></svg>', responses: [4], expected: { ok: true, requests: [request(serif, 16, 400)], work: 1, ex: 4, style: computed({ 'stroke-dasharray': [[4, 'px'], [8, 'px']], 'stroke-dashoffset': [-12, 'px'], 'letter-spacing': [2, 'px'] }) } },
  { name: 'finite large ex is accepted up to the explicit bound', svg: '<svg><g><rect width="1ex"/></g></svg>', responses: [1e9], expected: { ok: true, requests: [request(serif, 16, 400)], work: 1, ex: 1e9, style: computed() } },
  { name: 'negative ex measurement rejects the required query', svg: '<svg><g><rect width="1ex"/></g></svg>', responses: [-1], expected: { ok: false, requests: [request(serif, 16, 400)], work: 1, ex: null, at: 2 } },
  { name: 'null ex measurement rejects the required query', svg: '<svg><g><rect width="1ex"/></g></svg>', responses: [null], expected: { ok: false, requests: [request(serif, 16, 400)], work: 1, ex: null, at: 2 } },
  { name: 'NaN ex measurement rejects the required query', svg: '<svg><g><rect width="1ex"/></g></svg>', responses: ['nan'], expected: { ok: false, requests: [request(serif, 16, 400)], work: 1, ex: null, at: 2 } },
  { name: 'infinite ex measurement rejects the required query', svg: '<svg><g><rect width="1ex"/></g></svg>', responses: ['infinity'], expected: { ok: false, requests: [request(serif, 16, 400)], work: 1, ex: null, at: 2 } },
  { name: 'ex above its bound rejects the required query', svg: '<svg><g><rect width="1ex"/></g></svg>', responses: [1e9 + 1], expected: { ok: false, requests: [request(serif, 16, 400)], work: 1, ex: null, at: 2 } },
  { name: 'query work increments before a failed callback', svg: '<svg><g><rect width="1ex"/></g></svg>', responses: [null], work: 23, expected: { ok: false, requests: [request(serif, 16, 400)], work: 24, ex: null, at: 2 } },
  { name: 'last available query work unit can complete a needed measurement', svg: '<svg><g><rect width="1ex"/></g></svg>', work: 8191, responses: [8], expected: { ok: true, requests: [request(serif, 16, 400)], work: 8192, ex: 8, style: computed() } },
  { name: 'work exhaustion rejects only a needed query without calling provider', svg: '<svg><g><rect width="1ex"/></g></svg>', work: 8192, expected: { ok: false, requests: [], work: 8192, ex: null, at: 2 } },
  { name: 'style without ex succeeds at the query work limit', svg: '<svg><g font-size="20"><rect stroke-width="2em"/></g></svg>', work: 8192, expected: { ok: true, requests: [], work: 8192, ex: null, style: computed({ 'font-size': [20, 'px'], 'stroke-width': [40, 'px'] }) } },
  { name: 'negative parent em is rejected before resolving the root', svg: '<svg><g><rect/></g></svg>', seedEm: -1, expected: { ok: false, requests: [], work: 0, ex: null, at: 0 } },
  { name: 'parent em above the input bound is rejected before resolving the root', svg: '<svg><g><rect/></g></svg>', seedEm: 1e10, expected: { ok: false, requests: [], work: 0, ex: null, at: 0 } },
  { name: 'zero parent weight is rejected before resolving the root', svg: '<svg><g><rect/></g></svg>', seedWeight: 0, expected: { ok: false, requests: [], work: 0, ex: null, at: 0 } },
  { name: 'parent weight above one thousand is rejected before resolving the root', svg: '<svg><g><rect/></g></svg>', seedWeight: 1001, expected: { ok: false, requests: [], work: 0, ex: null, at: 0 } },
  { name: 'negative known parent ex is rejected before resolving the root', svg: '<svg><g><rect/></g></svg>', seedEx: -1, expected: { ok: false, requests: [], work: 0, ex: null, at: 0 } },
  { name: 'nonfinite known parent ex is rejected before resolving the root', svg: '<svg><g><rect/></g></svg>', seedEx: 'nan', expected: { ok: false, requests: [], work: 0, ex: null, at: 0 } },
  { name: 'known parent ex above its bound is rejected before resolving the root', svg: '<svg><g><rect/></g></svg>', seedEx: 1e10, expected: { ok: false, requests: [], work: 0, ex: null, at: 0 } },
  {name:'second required metric cannot exceed shared query work',svg:'<svg><g font-size="1ex"><rect width="1ex"/></g></svg>',work:8191,responses:[8,4],expected:{ok:false,requests:[request(serif,16,400)],work:8192,ex:null,at:2}},
  {name:'invalid preexisting query work is rejected before any callback',svg:'<svg><g><rect/></g></svg>',work:8193,expected:{ok:false,requests:[],work:8193,ex:null,at:0}},
  {name:'zero parent font resolves ex font sizes without a query',svg:'<svg><g font-size="2ex"><rect letter-spacing="1ex"/></g></svg>',seedEm:0,expected:{ok:true,requests:[],work:0,ex:0,style:computed({'font-size':[0,'px'],'letter-spacing':[0,'px']})}},
  {name:'computed inherited ex length stays px after changing child font',svg:'<svg><g stroke-width="2ex"><rect font-size="2em"/></g></svg>',responses:[5],expected:{ok:true,requests:[request(serif,16,400)],work:1,ex:null,style:computed({'font-size':[32,'px'],'stroke-width':[10,'px']})}},
  {name:'quoted generic name is a distinct family request',svg: '<svg><g font-family="&quot;serif&quot;"><rect width="1ex"/></g></svg>',seedEx:5,expected:{ok:true,requests:[request(family('serif'),16,400)],work:1,ex:8,style:computed({'font-family':family('serif')})}},
  {name:'zero supplied metric remains known and is reused',svg:'<svg><g stroke-width="1ex"><rect width="1ex"/></g></svg>',responses:[0],expected:{ok:true,requests:[request(serif,16,400)],work:1,ex:0,style:computed({'stroke-width':[0,'px']})}},
  {name:'zero ex font size needs no parent metric at the work limit',svg:'<svg><g font-size="0ex"><rect width="1ex"/></g></svg>',work:8192,responses:[],expected:{ok:true,requests:[],work:8192,ex:0,style:computed({'font-size':[0,'px']})}},
  {name:'zero ex geometry needs no current font metric',svg:'<svg><g><rect x="-0ex" width="4" height="2"/></g></svg>',work:8192,responses:[],expected:{ok:true,requests:[],work:8192,ex:null,style:computed()}},
  {name:'zero ex stroke needs no current font metric',svg:'<svg><g><rect width="4" height="2" stroke-width="0ex"/></g></svg>',work:8192,responses:[],expected:{ok:true,requests:[],work:8192,ex:null,style:computed({'stroke-width':[0,'px']})}},
  {name:'zero ex dash length retains a nonzero px sibling without metric lookup',svg:'<svg><g><rect stroke-dasharray="0ex 2px"/></g></svg>',work:8192,responses:[],expected:{ok:true,requests:[],work:8192,ex:null,style:computed({'stroke-dasharray':[[0,'px'],[2,'px']]})}},
  {name:'zero ex dash offset needs no metric lookup',svg:'<svg><g><rect stroke-dashoffset="0ex"/></g></svg>',work:8192,responses:[],expected:{ok:true,requests:[],work:8192,ex:null,style:computed()}},
  {name:'zero ex letter spacing needs no metric lookup',svg:'<svg><g><text letter-spacing="0ex">x</text></g></svg>',work:8192,responses:[],expected:{ok:true,requests:[],work:8192,ex:null,style:computed({'letter-spacing':[0,'px']})}},
  {name:'nonzero ex beside zero ex still requires exactly one current metric',svg:'<svg><g><rect stroke-dasharray="0ex 1ex"/></g></svg>',work:8191,responses:[4],expected:{ok:true,requests:[request(serif,16,400)],work:8192,ex:4,style:computed({'stroke-dasharray':[[0,'px'],[4,'px']]})}},
]

function modelAndChain(svg: string): { model: unknown; chain: number[] } {
  const model = userRaycastSVGModel(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`)
  const parents = new Map<number, number>()
  model.nodes.forEach((node, index) => node.children.forEach(child => { if (typeof child === 'number') parents.set(child, index) }))
  const target = model.nodes.length - 1
  const chain = [target]
  let current = target
  while (parents.has(current)) { current = parents.get(current)!; chain.unshift(current) }
  return { model, chain }
}

function dataClose(actual: unknown, expected: unknown, path = 'value'): void {
  if (typeof expected === 'number') {
    assert.ok(typeof actual === 'number' && Number.isFinite(actual) && Math.abs(actual - expected) < 1e-10, `${path}: ${String(actual)} != ${expected}`)
  } else if (Array.isArray(expected)) {
    assert.ok(Array.isArray(actual), `${path}: expected array`); assert.equal(actual.length, expected.length, `${path}: array length`)
    expected.forEach((value, index) => dataClose(actual[index], value, `${path}[${index}]`))
  } else if (expected && typeof expected === 'object') {
    assert.ok(actual && typeof actual === 'object', `${path}: expected object`)
    for (const [key, value] of Object.entries(expected)) dataClose((actual as Record<string, unknown>)[key], value, `${path}.${key}`)
  } else assert.equal(actual, expected, path)
}

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => { bytes += value.length; if (bytes > outputLimit) { reject(Error('Font fixture output exceeded its limit')); return }; parts.push(value) }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid); onProcess(child.pid); child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Font fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG font metrics resolve from synthetic vectors without font APIs', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  // Prepare every public Host model before any compiler or reader process exists.
  const rows = vectors.map(vector => {
    try { return { vector, ...modelAndChain(vector.svg) } }
    catch (cause) { throw new Error(`Host model failed before fixture spawn: ${vector.name}`, { cause }) }
  })
  const input = rows.map(({ vector, model, chain }) => JSON.stringify({ model, chain, responses: vector.responses, seedEx: vector.seedEx, seedEm: vector.seedEm, seedWeight: vector.seedWeight, work: vector.work })).join('\n') + '\n'
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-font-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), compilerPids: number[] = [], readerPids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), modules = join(root, 'modules'), source = join(root, 'font.mm'), binary = join(root, 'font')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], { shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules } })
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024, pid => compilerPids.push(pid))
    assert.equal(built.code, 0, `Foundation compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`); assert.equal(built.stderr, '')
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await runOwned(reader, input, 15_000, 1024 * 1024, pid => readerPids.push(pid))
    assert.equal(result.code, 0, `Foundation reader failed (${result.signal ?? result.code}): ${result.stderr}`); assert.equal(result.stderr, '')
    const actual = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line) as Output), failures: unknown[] = []
    assert.equal(actual.length, rows.length)
    rows.forEach(({ vector }, index) => {
      try {
        const row = actual[index]!
        assert.equal(row.read, true)
        dataClose(row, { read: true, ...vector.expected }, vector.name)
      } catch (cause) { failures.push(new Error(vector.name, { cause })) }
    })
    if (failures.length) throw new AggregateError(failures, `${failures.length} font resolver vector failures`)
    t.diagnostic(`${vectors.length} strict Host-model font vectors; synthetic callback only, with no native font lookup or drawing API`)
  } finally {
    const after = lstatSync(root); assert.equal(after.dev, identity.dev); assert.equal(after.ino, identity.ino); assert.ok(after.isDirectory() && !after.isSymbolicLink())
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} identity-checked then removed; compiler groups [${compilerPids.join(', ')}] and reader groups [${readerPids.join(', ')}] retired by runOwned`)
  }
})
