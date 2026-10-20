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

import { userRaycastSVGModel } from '../src/user-raycast-svg-model.ts'
const nativeSource = String.raw`#include "user-raycast-menu-svg-paint.h"
#include "user-raycast-menu-svg-style.h"
#include <iostream>
#include <string>
int main() {
  std::string line;
  while (std::getline(std::cin,line)) { @autoreleasepool {
    NSData *bytes = [NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *input = [NSJSONSerialization JSONObjectWithData:bytes options:0 error:nil];
    auto model = UserRaycastMenuSVG::read([NSJSONSerialization dataWithJSONObject:input[@"model"] options:0 error:nil]);
    if (!model) { std::cout << "null\n"; continue; }
    NSDictionary *raw = model->value[@"nodes"][1][@"style"] ?: @{};
    auto computed = UserRaycastMenuSVGStyle::compute(UserRaycastMenuSVGStyle::cascade(raw,@{}),16,8,400,[input[@"ex"] doubleValue]);
    if (!computed) { std::cout << "null\n"; continue; }
    NSDictionary *style = *computed;
    bool useStroke = [input[@"paint"] isEqual:@"stroke"];
    auto fill = UserRaycastMenuSVGPaint::solid(style[useStroke ? @"stroke" : @"fill"],style[@"color"],[style[useStroke ? @"stroke-opacity" : @"fill-opacity"] doubleValue]);
    auto stroke = UserRaycastMenuSVGPaint::stroke(style,[input[@"width"] doubleValue],[input[@"height"] doubleValue],[style[@"font-size"][0] doubleValue],[input[@"ex"] doubleValue],input[@"hasJoins"] == nil || [input[@"hasJoins"] boolValue]);
    if (!fill || !stroke) { std::cout << "null\n"; continue; }
    NSMutableArray *rgba = [NSMutableArray array], *dashes = [NSMutableArray array];
    for(double channel:fill->rgba) [rgba addObject:@(channel)];
    for(double dash:stroke->dashes) [dashes addObject:@(dash)];
    NSDictionary *result = @{@"none":@(fill->none),@"rgba":rgba,@"width":@(stroke->width),@"phase":@(stroke->phase),@"miter":@(stroke->miter),@"cap":@(stroke->cap),@"join":@(stroke->join),@"dashes":dashes,@"nonScaling":@(stroke->nonScaling)};
    NSData *data = [NSJSONSerialization dataWithJSONObject:result options:0 error:nil];
    std::cout.write(static_cast<const char *>(data.bytes),data.length); std::cout << '\n';
  }}
}`
function vectors() {
  type Output = { none: boolean; rgba: number[]; width: number; phase: number; miter: number; cap: number; join: number; dashes: number[]; nonScaling: boolean }
  type Vector = { name: string; input: { model: unknown; width: number; height: number; ex: number; paint?: string; hasJoins?: boolean }; expected: Output | null }
  const base: Output = { none: false, rgba: [0, 0, 0, 1], width: 1, phase: 0, miter: 4, cap: 0, join: 0, dashes: [], nonScaling: false }
  const result: Vector[] = []
  const add = (name: string, attrs: string, expected: Partial<Output> | null = {}, options: { width?: number; height?: number; ex?: number; paint?: string; definitions?: string; hasJoins?: boolean } = {}) => {
    const xml = `<svg><rect ${attrs}/>${options.definitions ?? ''}</svg>`
    const model = userRaycastSVGModel('data:image/svg+xml;base64,' + Buffer.from(xml).toString('base64'))
    result.push({ name, input: { model, width: options.width ?? 100, height: options.height ?? 50, ex: options.ex ?? 5, paint: options.paint ?? 'fill', ...(options.hasJoins === undefined ? {} : {hasJoins:options.hasJoins}) }, expected: expected === null ? null : { ...base, ...expected } })
  }
  add('literal alpha and inherited font metric data', 'fill="#1234" fill-opacity=".5" stroke-width="2em" font-size="20" stroke-linecap="round"', { rgba: [17 / 255, 34 / 255, 51 / 255, 68 / 255 * .5], width: 40, cap: 1 })
  add('default paint and stroke geometry', '')
  add('currentColor and independent opacity', 'color="#ff000080" fill="currentColor" fill-opacity=".5"', { rgba: [1, 0, 0, 128 / 255 * .5] })
  add('stroke paint uses its own opacity', 'color="#00ff0080" stroke="currentColor" stroke-opacity=".25"', { rgba: [0, 1, 0, 128 / 255 * .25] }, { paint: 'stroke' })
  add('none retains empty paint identity', 'fill="none"', { none: true, rgba: [0, 0, 0, 0] })
  add('transparent is still an explicit solid paint', 'fill="transparent"', { rgba: [0, 0, 0, 0] })
  add('missing reference literal fallback', 'fill="url(#missing) #1234"', { rgba: [17 / 255, 34 / 255, 51 / 255, 68 / 255] })
  add('missing reference currentColor fallback', 'fill="url(#missing) currentColor" color="blue"', { rgba: [0, 0, 1, 1] })
  add('missing reference without fallback', 'fill="url(#missing)"', { none: true, rgba: [0, 0, 0, 0] })
  add('gradient is explicitly pending', 'fill="url(#g)"', null, { definitions: '<defs><linearGradient id="g"><stop/></linearGradient></defs>' })
  for (const [cap, index] of [['butt', 0], ['round', 1], ['square', 2]] as const) add(`cap ${cap}`, `stroke-linecap="${cap}"`, { cap: index })
  for (const [join, index] of [['miter', 0], ['round', 1], ['bevel', 2]] as const) add(`join ${join}`, `stroke-linejoin="${join}"`, { join: index })
  add('clipped miter retains its distinct join policy', 'stroke-linejoin="miter-clip"', { join: 3 })
  add('curvature arcs retain their distinct join policy', 'stroke-linejoin="arcs"', { join: 4 })

  add('arcs retains a round cap and resolved dash phase', 'stroke="black" stroke-linejoin="arcs" stroke-linecap="round" stroke-width="4" stroke-dasharray="2 1" stroke-dashoffset="1"', { join: 4, cap: 1, width: 4, dashes: [2,1], phase: 1 }, { paint: 'stroke' })
  add('arcs retains a square cap with dash metrics', 'stroke="black" stroke-linejoin="arcs" stroke-linecap="square" stroke-width="3" stroke-dasharray="3 2"', { join: 4, cap: 2, width: 3, dashes: [3,2] }, { paint: 'stroke' })
  add('arcs retains the one-width miter limit', 'stroke-linejoin="arcs" stroke-miterlimit="1"', { join: 4, miter: 1 })
  add('arcs retains non-scaling stroke style', 'stroke-linejoin="arcs" vector-effect="non-scaling-stroke"', { join: 4, nonScaling: true })

  add('clipped miter retains a one-width limit', 'stroke-linejoin="miter-clip" stroke-miterlimit="1"', { join: 3, miter: 1 })
  add('clipped fixed-width dashes retain their stroke metrics', 'stroke-linejoin="miter-clip" stroke-linecap="round" stroke-width="4" stroke-dasharray="2 1" vector-effect="non-scaling-stroke"', { join: 3, cap: 1, width: 4, dashes: [2,1], nonScaling: true })
  for(const join of ['arcs','miter-clip']) {
    add(`zero-width ${join} is inert`, `stroke-linejoin="${join}" stroke-width="0"`, {width:0})
    add(`resolved zero-width ${join} is inert`, `stroke-linejoin="${join}" font-size="0" stroke-width="3em"`, {width:0})
    add(`absent junction ${join} is inert`, `stroke-linejoin="${join}"`, {}, {hasJoins:false})
    add(`inactive ${join} still rejects overflowing dash metrics`, `stroke-linejoin="${join}" stroke-width="0" stroke-dasharray="1000000000 1"`, null)
    add(`inactive ${join} still rejects invalid viewport metrics`, `stroke-linejoin="${join}" stroke-width="0"`, null, {width:0})
  }
  add('non-scaling stroke retains resolved stroke metrics', 'vector-effect="non-scaling-stroke"', { nonScaling: true })
  const diagonal = Math.hypot(100, 50) / Math.sqrt(2)
  add('percent metrics use normalized viewport diagonal', 'stroke-width="2%" stroke-dashoffset="-25%" stroke-dasharray="1ex 25%" stroke-miterlimit="6"', { width: diagonal * .02, phase: -diagonal * .25, dashes: [5, diagonal * .25], miter: 6 })
  add('odd dash list is repeated once by the Host', 'stroke-dasharray="1 2 3"', { dashes: [1, 2, 3, 1, 2, 3] })
  add('zero dash list is solid', 'stroke-dasharray="0 0"', { dashes: [] })
  add('relative zero font dash list is solid', 'font-size="0" stroke-dasharray="1em 2em" stroke-width="0"', { dashes: [], width: 0 })
  add('ex uses the supplied current font metric', 'stroke-width="3ex"', { width: 15 })
  add('dash cycle overflow is rejected', 'stroke-dasharray="1000000000 1"', null)
  add('resolved percent stroke overflow is rejected', 'stroke-width="1000000000%"', null, { width: 200, height: 100 })
  for (const [width, height, ex] of [[0, 50, 5], [-1, 50, 5], [4097, 1, 5], [4096, 4096, 5], [100, 50, -1], [100, 50, 1e10]] as const) add(`invalid viewport or font metrics ${width}/${height}/${ex}`, '', null, { width, height, ex })
  return result
}

function close(actual: unknown, expected: unknown, name: string): void {
  if (typeof expected === 'number') { assert.ok(typeof actual === 'number' && Number.isFinite(actual) && Math.abs(actual - expected) < 1e-10, `${name}: ${actual} != ${expected}`); return }
  if (Array.isArray(expected)) { assert.ok(Array.isArray(actual)); assert.equal(actual.length, expected.length, name); expected.forEach((v, i) => close(actual[i], v, `${name}[${i}]`)); return }
  if (expected && typeof expected === 'object') {
    assert.ok(actual && typeof actual === 'object'); assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort(), name)
    for (const [key, value] of Object.entries(expected)) close((actual as Record<string, unknown>)[key], value, `${name}.${key}`)
  } else assert.equal(actual, expected, name)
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

test('native SVG paint data resolves literal colors and finite stroke metrics', { skip: process.platform !== 'darwin', timeout: 120000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-svg-paint-native-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), pids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), source = join(root, 'paint.mm'), binary = join(root, 'paint')
    mkdirSync(join(root, 'modules')); writeFileSync(source, nativeSource)
    const compiler = spawn(join(dirname(clang), 'clang++'), ['-arch', 'arm64', '-arch', 'x86_64', '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, '-framework', 'Foundation', source, '-o', binary], {
      shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: join(root, 'modules') },
    })
    const built = await run(compiler, '', 60000, pids)
    assert.equal(built.code, 0, built.stdout + built.stderr); assert.equal(built.stderr, '')
    const corpus = vectors(), input = corpus.map(v => JSON.stringify(v.input)).join('\n') + '\n'
    const reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const result = await run(reader, input, 15000, pids)
    assert.equal(result.code, 0, result.stderr); assert.equal(result.stderr, '')
    const actual = result.stdout.trim().split('\n').map(line => JSON.parse(line))
    assert.equal(actual.length, corpus.length)
    corpus.forEach((v, index) => close(actual[index], v.expected, v.name))
    t.diagnostic(`${corpus.length} Foundation paint vectors; no font query, image decode or drawing`)
  } finally {
    const after = lstatSync(root); assert.equal(after.dev, identity.dev); assert.equal(after.ino, identity.ino); assert.ok(after.isDirectory() && !after.isSymbolicLink())
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} removed after identity check; compiler/reader ${pids.join(', ')} and their groups retired solely by run`)
  }
})
