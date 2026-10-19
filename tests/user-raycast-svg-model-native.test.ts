import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { userRaycastSVGModel } from '../src/user-raycast-svg-model.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'
import { menuGIF, menuJPEG, menuWebP } from './fixtures/user-raycast-menu-rasters.ts'
// @ts-expect-error Existing first-party macOS compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error Existing first-party cleanup owns the detached process group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const nativeSource = String.raw`#include "user-raycast-menu-svg.h"
#include <iostream>
#include <string>
int main() {
  std::string line;
  while (std::getline(std::cin, line)) { @autoreleasepool {
    if (line.size() > 87500) { std::cout << "null\n"; continue; }
    NSData *data = [NSData dataWithBytes:line.data() length:line.size()];
    auto model = line.rfind("data:", 0) == 0 ? UserRaycastMenuSVG::readArtwork([[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding]) : UserRaycastMenuSVG::read(data);
    if (!model) { std::cout << "null\n"; continue; }
    NSData *result = [NSJSONSerialization dataWithJSONObject:model->value[@"work"] options:0 error:nil];
    if (!result) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(result.bytes), result.length); std::cout << '\n';
  }}
  return 0;
}`
type Completed = Readonly<{ code: number | null; stdout: string; stderr: string }>
type Vector = Readonly<{ name: string; input: string; expected: unknown }>
function vectors(): Vector[] {
  const model = (xml: string) => userRaycastSVGModel(`data:image/svg+xml;base64,${Buffer.from(xml).toString('base64')}`)
  const sources = [
    '<svg viewBox="0 0 24 24"><rect width="12" height="24" fill="red"/><path d="M0 0h2"/></svg>',
    '<svg x="2" y="3" width="100%" height="100%" preserveAspectRatio="none"><g transform="rotate(20)"><circle r="1"/><ellipse rx="2" ry="3"/><line x1="1" x2="2"/><polyline points="1 2 3 4"/><polygon points="1 2 3 4"/></g><title/><desc/></svg>',
    '<svg><defs><linearGradient id="paint" gradientTransform="translate(1)"><stop offset="25%" stop-color="red"/><stop offset="1"/></linearGradient><radialGradient id="radial" gradientUnits="userSpaceOnUse"/><clipPath id="clip" clipPathUnits="objectBoundingBox"><rect width="1" height="1"/></clipPath><mask id="mask" maskContentUnits="objectBoundingBox"><circle r="1"/></mask><symbol id="part" viewBox="0 0 2 3"><path d="M0 0h1"/></symbol></defs><g opacity=".5" clip-path="url(#clip)" mask="url(#mask)"><use href="#part" fill="url(#paint)" stroke="url(#radial) currentColor"/></g></svg>',
    '<svg><text x="1 2em 30%" y="2" font-family="&quot;serif&quot;,serif" font-size="2ex" font-weight="350.5" text-anchor="middle" dominant-baseline="central">A<tspan letter-spacing=".5px" fill="blue">🙂</tspan>B</text></svg>',
    '<svg fill="currentColor" color="blue"><path d="M0 0h1" fill-opacity=".5" fill-rule="evenodd" stroke="red" stroke-opacity=".4" stroke-width="2em" stroke-linecap="square" stroke-linejoin="miter-clip" stroke-miterlimit="4" stroke-dasharray="1 2 3" stroke-dashoffset="-2%" clip-rule="evenodd" vector-effect="non-scaling-stroke" stop-opacity=".2" stop-color="currentColor"/></svg>',
    `<svg>${[fileIconPNG, menuJPEG, menuGIF, menuWebP].map(source => `<image href="${source}" width="1" height="1" preserveAspectRatio="xMaxYMin slice"/>`).join('')}</svg>`,
    '<svg><defs><g id="unused"><use href="#unused"/></g></defs><rect width="2" height="3"/></svg>',
    '<svg><defs><linearGradient id="paint"><stop/></linearGradient><mask id="mask"><rect width="1" height="1"/></mask></defs><g fill="url(#paint)"><circle r="1" mask="url(#mask)"/></g></svg>',
  ]
  const result: Vector[] = sources.map((source, index) => { const value = model(source); return { name: `admitted-${index}`, input: JSON.stringify(value), expected: value.work } })
  const properties = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-opacity', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'clip-path', 'clip-rule', 'mask', 'opacity', 'color', 'stop-color', 'stop-opacity', 'vector-effect', 'text-anchor', 'dominant-baseline', 'font-family', 'font-size', 'font-weight', 'letter-spacing']
  for (const keyword of ['inherit', 'initial', 'unset', 'revert', 'revert-layer']) {
    const value = model(`<svg><rect ${properties.map(key => `${key}="${keyword}"`).join(' ')}/></svg>`)
    result.push({ name: `global-${keyword}`, input: JSON.stringify(value), expected: value.work })
  }
  type Mutable = { version: unknown; nodes: Array<Record<string, any>>; work: Record<string, any>; [key: string]: any }
  const base = model(sources[0]!)
  const negative = (name: string, edit: (value: Mutable) => void): void => {
    const value: Mutable = JSON.parse(JSON.stringify(base)); edit(value)
    result.push({ name, input: JSON.stringify(value), expected: null })
  }
  negative('version', value => { value.version = 2 })
  negative('boolean-version', value => { value.version = true })
  negative('unknown-model-field', value => { value.source = '<svg/>' })
  negative('unknown-node-field', value => { value.nodes[1]!.source = 'raw CSS' })
  negative('unknown-kind', value => { value.nodes[1]!.kind = 'script' })
  negative('missing-node-field', value => { delete value.nodes[1]!.children })
  negative('child-out-of-range', value => { value.nodes[0]!.children = [100] })
  negative('source-cycle', value => { value.nodes[0]!.children = [0] })
  negative('source-order', value => { value.nodes[0]!.children = [2, 1] })
  negative('source-duplicate', value => { value.nodes[0]!.children = [1, 1, 2] })
  negative('orphan', value => { value.nodes.push({ kind: 'g', children: [] }) })
  negative('boolean-child', value => { value.nodes[0]!.children = [true] })
  negative('null-node', value => { value.nodes[1] = null as unknown as Record<string, any> })
  negative('string-node', value => { value.nodes[1] = 'rect' as unknown as Record<string, any> })
  negative('text-outside-text-kind', value => { value.nodes[1]!.children = ['hello'] })
  negative('unknown-length-field', value => { value.nodes[1]!.lengths.dx = [[1, 'px']] })
  negative('negative-width', value => { value.nodes[1]!.lengths.width = [[-1, 'px']] })
  negative('invalid-unit', value => { value.nodes[1]!.lengths.width = [[1, 'vw']] })
  negative('invalid-numeric', value => { value.nodes[1]!.lengths.width = [['NaN', 'px']] })
  negative('boolean-numeric', value => { value.nodes[1]!.lengths.width = [[true, 'px']] })
  negative('too-many-scalar-values', value => { value.nodes[1]!.lengths.width = [[1, 'px'], [2, 'px']] })
  negative('bad-matrix', value => { value.nodes[1]!.transform = [1, 0, 0, 1, 1e100, 0] })
  negative('bad-viewbox', value => { value.nodes[0]!.viewBox = [0, 0, 0, 24] })
  negative('bad-aspect', value => { value.nodes[0]!.aspect = [null, .5, 0] })
  negative('missing-aspect', value => { delete value.nodes[0]!.aspect })
  negative('malformed-path', value => { value.nodes[2]!.path = [[2, 1, 2, 3]] })
  negative('path-starts-with-line', value => { value.nodes[2]!.path = [[1, 1, 2]] })
  for (const [key, bad] of Object.entries({ fill: 'url(https://example.invalid)', color: 'none', opacity: 2, 'stroke-width': [-1, 'px'], 'stroke-linecap': 'banana', 'stroke-linejoin': 'banana', 'stroke-miterlimit': .5, 'stroke-dasharray': [[0, 'px'], [0, 'px']], 'stroke-dashoffset': [null, 'px'], 'clip-path': { ref: 2 }, mask: { ref: 999 }, 'vector-effect': 'banana', 'text-anchor': 'banana', 'dominant-baseline': 'banana', 'font-family': [{ kind: 'generic', name: 'url(font)' }], 'font-size': [-1, 'em'], 'font-weight': 1001, 'letter-spacing': [2, '%'], unknown: 'x' })) {
    negative(`invalid-style-${key}`, value => { value.nodes[1]!.style = { [key]: bad } })
  }
  negative('odd-dashes', value => { value.nodes[1]!.style = { 'stroke-dasharray': [[1, 'px']] } })
  negative('paint-wrong-kind', value => { value.nodes[1]!.style = { fill: { ref: 2, fallback: null } } })
  negative('work-underreported', value => { value.work.nodes-- })
  negative('work-overreported', value => { value.work.nodes++ })
  negative('work-unknown-key', value => { value.work.extra = 1 })
  negative('work-boolean', value => { value.work.nodes = true })
  negative('work-over-budget', value => { value.work.pixels = 1024 * 1024 + 1 })
  const imageBase = model(`<svg><image href="${fileIconPNG}" width="1" height="1"/></svg>`)
  for (const [name, edit] of [
    ['orientation', (image: Record<string, any>) => { image.orientation = 9 }],
    ['pixel-count', (image: Record<string, any>) => { image.pixels-- }],
    ['resource', (image: Record<string, any>) => { image.encoded = 'https://example.invalid/image.png' }],
    ['base64', (image: Record<string, any>) => { image.encoded += 'x' }],
    ['crc', (image: Record<string, any>) => { const raw = Buffer.from(image.encoded.split(',')[1], 'base64'); raw[raw.length - 5] = raw[raw.length - 5]! ^ 1; image.encoded = 'data:image/png;base64,' + raw.toString('base64') }],
  ] as const) {
    const value: Mutable = JSON.parse(JSON.stringify(imageBase)); edit(value.nodes[1]!.image)
    result.push({ name: `image-${name}`, input: JSON.stringify(value), expected: null })
  }
  const reachableCycle: Mutable = JSON.parse(JSON.stringify(model(sources[6]!)))
  reachableCycle.nodes[4] = { kind: 'use', children: [], link: 2 }
  result.push({ name: 'reachable-use-cycle', input: JSON.stringify(reachableCycle), expected: null })
  const recursiveMask: Mutable = JSON.parse(JSON.stringify(model(sources[2]!)))
  const mask = recursiveMask.nodes.findIndex(node => node.kind === 'mask'), maskChild = recursiveMask.nodes[mask]!.children[0]
  recursiveMask.nodes[maskChild]!.style = { mask: { ref: mask } }
  result.push({ name: 'reachable-mask-cycle', input: JSON.stringify(recursiveMask), expected: null })
  // No paths/text/masks: only the expanded-node bound stops this small acyclic
  // source from asking for hundreds of millions of repeated group visits.
  const expanded: Mutable = { version: 1, nodes: [{ kind: 'svg', children: [1], aspect: [.5, .5, 0] }, { kind: 'defs', children: [] }], work: { nodes: 8192, commands: 0, text: 0, offscreen: 0, pixels: 1024 } }
  let target = -1
  for (let depth = 0; depth < 28; depth++) {
    const index = expanded.nodes.length
    expanded.nodes[1]!.children.push(index)
    expanded.nodes.push({ kind: 'g', children: target < 0 ? [] : [index + 1, index + 2] })
    if (target >= 0) expanded.nodes.push({ kind: 'use', children: [], link: target }, { kind: 'use', children: [], link: target })
    target = index
  }
  expanded.nodes[0]!.children.push(expanded.nodes.length)
  expanded.nodes.push({ kind: 'use', children: [], link: target })
  result.push({ name: 'bounded-exponential-references', input: JSON.stringify(expanded), expected: null })
  result.push({ name: 'invalid-json', input: '{', expected: null }, { name: 'huge-json', input: ' '.repeat(65537), expected: null })
  const prefix = 'data:application/vnd.tockteam.svg+json;base64,', encoded = Buffer.from(JSON.stringify(base)).toString('base64')
  result.push({ name: 'private-artwork-model', input: prefix + encoded, expected: base.work })
  const sizable = model('<svg><text>' + 'A'.repeat(50000) + '</text></svg>')
  result.push({ name: 'private-artwork-long-encoded-data', input: prefix + Buffer.from(JSON.stringify(sizable)).toString('base64'), expected: sizable.work })
  for (const [name, input] of [
    ['wrong-private-mime', 'data:image/svg+xml;base64,' + encoded],
    ['private-noncanonical-base64', prefix + encoded + '='],
    ['private-base64-whitespace', prefix + encoded.slice(0, 4) + ' ' + encoded.slice(4)],
    ['private-raw-svg', prefix + Buffer.from('<svg/>').toString('base64')],
    ['private-huge-data', prefix + Buffer.alloc(65537, 32).toString('base64')],
  ]) result.push({ name: name!, input: input!, expected: null })
  return result
}
async function run(child: ChildProcess, input: string, timeoutMs: number, onProcess: (pid: number) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > 2 * 1024 * 1024) { reject(Error('Native SVG schema fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', code => resolve({ code, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid); onProcess(child.pid); child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG schema fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG data validator independently accepts the normalized drawing model and work budget', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-svg-model-native-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), pids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), source = join(root, 'schema.mm'), binary = join(root, 'schema')
    mkdirSync(join(root, 'modules')); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: join(root, 'modules') },
    })
    const built = await run(compiler, '', 60_000, pid => pids.push(pid))
    assert.equal(built.code, 0, built.stdout + built.stderr); assert.equal(built.stderr, '')
    const corpus = vectors()
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await run(reader, corpus.map(value => value.input + '\n').join(''), 15_000, pid => pids.push(pid))
    assert.equal(result.code, 0, result.stderr); assert.equal(result.stderr, '')
    const actual = result.stdout.trim().split('\n').map(value => JSON.parse(value))
    assert.equal(actual.length, corpus.length)
    corpus.forEach((vector, index) => assert.deepEqual(actual[index], vector.expected, vector.name))
    t.diagnostic(`${corpus.length} Foundation JSON and typed-data vectors; no AppKit, font lookup, image decode, or drawing`)
  } finally {
    for (const pid of pids) assert.throws(() => process.kill(pid, 0), error => (error as NodeJS.ErrnoException).code === 'ESRCH')
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev); assert.equal(after.ino, identity.ino); assert.ok(after.isDirectory() && !after.isSymbolicLink())
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} removed; compiler/reader roots ${pids.join(', ')} and their groups retired by stopOwnedChild`)
  }
})
