import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
// @ts-expect-error Existing first-party compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error Existing first-party cleanup owns the detached child process group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const nativeSource = String.raw`#include "user-raycast-menu-svg.h"
#include "user-raycast-menu-svg-style.h"
#include <iostream>
#include <limits>
#include <string>
int main() {
  std::string line;
  while (std::getline(std::cin, line)) { @autoreleasepool {
    NSData *data = [NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *input = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    if (!UserRaycastMenuSVG::style(input[@"style"], @[]) || !UserRaycastMenuSVG::style(input[@"parent"], @[])) { std::cout << "null\n"; continue; }
    double currentEx = [input[@"nonfinite"] boolValue] ? std::numeric_limits<double>::infinity() : [input[@"currentEx"] doubleValue];
    auto computed = UserRaycastMenuSVGStyle::compute(UserRaycastMenuSVGStyle::cascade(input[@"style"], input[@"parent"]),
      [input[@"parentEm"] doubleValue], [input[@"parentEx"] doubleValue], [input[@"parentWeight"] doubleValue], currentEx);
    if (!computed) { std::cout << "null\n"; continue; }
    NSData *result = [NSJSONSerialization dataWithJSONObject:*computed options:0 error:nil];
    std::cout.write(static_cast<const char *>(result.bytes), result.length); std::cout << '\n';
  }}
}`
type Vector = { name: string; style: Record<string, unknown>; parent?: Record<string, unknown>; metrics?: number[]; nonfinite?: boolean; expected: Record<string, unknown> | null }
function vectors(): Vector[] {
  const initial = { fill: '#000000ff', 'fill-opacity': 1, 'fill-rule': 'nonzero', stroke: 'none', 'stroke-opacity': 1, 'stroke-width': [1, 'px'], 'stroke-linecap': 'butt',
    'stroke-linejoin': 'miter', 'stroke-miterlimit': 4, 'stroke-dasharray': [], 'stroke-dashoffset': [0, 'px'], 'clip-path': 'none', 'clip-rule': 'nonzero', mask: 'none', opacity: 1,
    color: '#000000ff', 'stop-color': '#000000ff', 'stop-opacity': 1, 'vector-effect': 'none', 'text-anchor': 'start', 'dominant-baseline': 'auto',
    'font-family': [{ kind: 'generic', name: 'serif' }], 'font-size': [16, 'px'], 'font-weight': 400, 'letter-spacing': 'normal' }
  const parent = { fill: '#12345678', 'fill-opacity': .3, 'fill-rule': 'evenodd', stroke: '#abcdef89', 'stroke-opacity': .5, 'stroke-width': [4, 'px'], 'stroke-linecap': 'round',
    'stroke-linejoin': 'arcs', 'stroke-miterlimit': 6, 'stroke-dasharray': [[2, 'px'], [3, '%']], 'stroke-dashoffset': [-3, 'px'], 'clip-path': { ref: -1 }, 'clip-rule': 'evenodd', mask: { ref: -1 }, opacity: .4,
    color: '#ff0000ff', 'stop-color': '#0000ffff', 'stop-opacity': .2, 'vector-effect': 'non-scaling-stroke', 'text-anchor': 'end', 'dominant-baseline': 'central',
    'font-family': [{ kind: 'family', name: 'serif' }, { kind: 'generic', name: 'sans-serif' }], 'font-size': [20, 'px'], 'font-weight': 350.5, 'letter-spacing': [2, 'px'] }
  const noninherited = ['clip-path', 'mask', 'opacity', 'stop-color', 'stop-opacity', 'vector-effect']
  const result: Vector[] = [
    { name: 'parent ex sizes font before current ex sizes stroke', style: { 'font-size': [2, 'ex'], 'stroke-width': [2, 'ex'] }, metrics: [20, 5, 400, 3], expected: { 'font-size': [10, 'px'], 'stroke-width': [6, 'px'] } },
    { name: 'initial 25-property context', style: {}, expected: initial },
    { name: 'explicit context preserves all properties and family identity', style: parent, expected: parent },
    { name: 'missing properties inherit selectively', style: {}, parent, metrics: [20, 5, 350.5, 5], expected: Object.fromEntries(Object.entries(parent).map(([key, value]) => [key, noninherited.includes(key) ? initial[key as keyof typeof initial] : value])) },
    { name: 'color currentColor computes from parent but paint currentColor follows descendant color', style: { color: 'currentColor', fill: 'currentColor', 'stop-color': 'currentColor' }, parent, expected: { color: parent.color, fill: 'currentColor', 'stop-color': 'currentColor' } },
    { name: 'font em and current-font stroke and dash units', style: { 'font-size': [2, 'em'], 'stroke-width': [2, 'em'], 'stroke-dasharray': [[2, 'em'], [25, '%']], 'stroke-dashoffset': [-2, 'ex'], 'letter-spacing': [.5, 'ex'] }, metrics: [20, 5, 400, 6], expected: { 'font-size': [40, 'px'], 'stroke-width': [80, 'px'], 'stroke-dasharray': [[80, 'px'], [25, '%']], 'stroke-dashoffset': [-12, 'px'], 'letter-spacing': [3, 'px'] } },
    { name: 'computed parent lengths are not re-evaluated using the child font', style: { 'font-size': [1, 'ex'] }, parent: { 'font-size': [36, 'px'], 'stroke-width': [72, 'px'] }, metrics: [36, 9, 400, 3], expected: { 'font-size': [9, 'px'], 'stroke-width': [72, 'px'] } },
    { name: 'font percentage uses parent font size', style: { 'font-size': [50, '%'], 'stroke-width': [25, '%'] }, metrics: [20, 5, 400, 3], expected: { 'font-size': [10, 'px'], 'stroke-width': [25, '%'] } },
    { name: 'zero font metrics retain finite zero values', style: { 'font-size': [0, 'px'], 'letter-spacing': [2, 'ex'] }, metrics: [16, 8, 400, 0], expected: { 'font-size': [0, 'px'], 'letter-spacing': [0, 'px'] } },
    { name: 'overflowing computed font size', style: { 'font-size': [1e9, 'em'] }, metrics: [2, 1, 400, 1], expected: null },
    { name: 'overflowing font-relative stroke', style: { 'stroke-width': [1e9, 'ex'] }, metrics: [16, 8, 400, 2], expected: null },
    { name: 'nonfinite current metric', style: {}, nonfinite: true, expected: null },
  ]
  for (const keyword of ['inherit', 'initial', 'unset', 'revert', 'revert-layer']) result.push({ name: `all-property ${keyword}`, style: Object.fromEntries(Object.keys(initial).map(key => [key, keyword])), parent, metrics: [20, 5, 350.5, 5],
    expected: Object.fromEntries(Object.entries(initial).map(([key, value]) => [key, keyword === 'initial' || keyword !== 'inherit' && noninherited.includes(key) ? value : parent[key as keyof typeof parent]])) })
  for (const [keyword, size] of [['xx-small', 9.6], ['x-small', 12], ['small', 16 * 8 / 9], ['medium', 16], ['large', 19.2], ['x-large', 24], ['xx-large', 32], ['xxx-large', 48], ['smaller', 20 / 1.2], ['larger', 24]] as const) result.push({ name: `font size ${keyword}`, style: { 'font-size': keyword }, metrics: [20, 5, 400, 5], expected: { 'font-size': [size, 'px'] } })
  for (const [weight, bolder, lighter] of [[50, 400, 50], [100, 400, 100], [349.9, 400, 100], [350, 700, 100], [549.9, 700, 100], [550, 900, 400], [749.9, 900, 400], [750, 900, 700], [899.9, 900, 700], [900, 900, 700], [1000, 1000, 700]]) {
    for (const [keyword, value] of [['bolder', bolder], ['lighter', lighter]]) result.push({ name: `${keyword} relative to ${weight}`, style: { 'font-weight': keyword }, metrics: [16, 8, weight!, 8], expected: { 'font-weight': value } })
  }
  for (const [keyword, weight] of [['normal', 400], ['bold', 700], [350.5, 350.5]] as const) result.push({ name: `font weight ${keyword}`, style: { 'font-weight': keyword }, expected: { 'font-weight': weight } })
  for (const metrics of [[16, -1, 400, 8], [-1, 8, 400, 8], [1e10, 8, 400, 8], [16, 8, 0, 8], [16, 8, 1001, 8], [16, 8, 400, -1]]) result.push({ name: `invalid metrics ${metrics}`, style: {}, metrics, expected: null })
  return result
}

async function run(child: ChildProcess, input: string, timeout: number, pids: number[]) {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<{ code: number | null; stdout: string; stderr: string }>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => { bytes += value.length; if (bytes > 2 * 1024 * 1024) reject(Error('Native presentation fixture exceeded output limit')); else parts.push(value) }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr)); child.once('error', reject)
    child.once('close', code => resolve({ code, stdout: Buffer.concat(stdout).toString(), stderr: Buffer.concat(stderr).toString() }))
  })
  try {
    assert.ok(child.pid); pids.push(child.pid); child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native presentation fixture timed out')), timeout) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('native SVG presentation resolves inheritance and explicit font metrics without font lookup', { skip: process.platform !== 'darwin', timeout: 120000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-svg-style-native-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), pids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), source = join(root, 'style.mm'), binary = join(root, 'style')
    mkdirSync(join(root, 'modules')); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: join(root, 'modules') },
    })
    const built = await run(compiler, '', 60000, pids)
    assert.equal(built.code, 0, built.stdout + built.stderr); assert.equal(built.stderr, '')
    const corpus = vectors(), input = corpus.map(v => { const [parentEm = 16, parentEx = 8, parentWeight = 400, currentEx = 8] = v.metrics ?? []; return JSON.stringify({ style: v.style, parent: v.parent ?? {}, parentEm, parentEx, parentWeight, currentEx, nonfinite: v.nonfinite === true }) }).join('\n') + '\n'
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await run(reader, input, 15000, pids)
    assert.equal(result.code, 0, result.stderr); assert.equal(result.stderr, '')
    const actual = result.stdout.trim().split('\n').map(line => JSON.parse(line))
    assert.equal(actual.length, corpus.length)
    corpus.forEach((v, index) => {
      if (v.expected === null) assert.equal(actual[index], null, v.name)
      else { assert.ok(actual[index], v.name); assert.equal(Object.keys(actual[index]).length, 25, v.name); for (const [key, value] of Object.entries(v.expected)) assert.deepEqual(actual[index][key], value, `${v.name}: ${key}`) }
    })
    t.diagnostic(`${corpus.length} Foundation presentation vectors; no font query, image decode or drawing`)
  } finally {
    for (const pid of pids) assert.throws(() => process.kill(pid, 0), error => (error as NodeJS.ErrnoException).code === 'ESRCH')
    const after = lstatSync(root); assert.equal(after.dev, identity.dev); assert.equal(after.ino, identity.ino); assert.ok(after.isDirectory() && !after.isSymbolicLink())
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} removed after identity check; compiler/reader ${pids.join(', ')} and their groups retired`)
  }
})
