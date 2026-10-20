import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { crc32, deflateSync } from 'node:zlib'
// @ts-expect-error Existing first-party compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error Existing first-party cleanup owns the detached child process group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

import { createUserRaycastMenuArtwork } from '../src/user-raycast-menu-artwork.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'
import { menuGIF, menuJPEG, menuWebP } from './fixtures/user-raycast-menu-rasters.ts'
import { userRaycastMenuImageData } from '../src/user-raycast-menu-image-data.ts'
const nativeSource = String.raw`#include "user-raycast-menu-artwork.h"
#include <iostream>
#include <string>
int main() {
  std::string line;
  while (std::getline(std::cin, line)) { @autoreleasepool {
    NSData *data = [NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *input = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    NSUInteger bytes = [input[@"bytes"] unsignedIntegerValue], pixels = [input[@"pixels"] unsignedIntegerValue];
    bool accepted = UserRaycastMenuArtwork::validate(input[@"artwork"], &bytes, &pixels);
    std::cout << '[' << (accepted ? "true" : "false") << ',' << bytes << ',' << pixels << "]\n";
  }}
}`
function vectors() {
  const svg = (xml: string) => 'data:image/svg+xml;base64,' + Buffer.from(xml).toString('base64')
  const source = svg('<svg><rect width="2" height="3"/></svg>')
  const artwork = createUserRaycastMenuArtwork()({ iconLight: source, iconDark: source, iconFallbackLight: source, iconFallbackDark: source })!
  const bytes = artwork.light.length + artwork.dark.length + artwork.fallbackLight.length + artwork.fallbackDark.length
  type Vector = { name: string; input: { artwork: unknown; bytes: number; pixels: number }; expected: [boolean, number, number] }
  const result: Vector[] = [{ name: 'Host SVG descriptor is admitted', input: { artwork, bytes: 0, pixels: 0 }, expected: [true, bytes, 4096] }]
  const accepted = (name: string, value: unknown, addedBytes: number, addedPixels: number, previousBytes = 0, previousPixels = 0) => result.push({ name, input: { artwork: value, bytes: previousBytes, pixels: previousPixels }, expected: [true, previousBytes + addedBytes, previousPixels + addedPixels] })
  const rejected = (name: string, value: unknown, previousBytes = 19, previousPixels = 23) => result.push({ name, input: { artwork: value, bytes: previousBytes, pixels: previousPixels }, expected: [false, previousBytes, previousPixels] })
  const bom = createUserRaycastMenuArtwork()({ iconLight: svg('<svg><text>&#xFEFF;A</text></svg>') })!
  assert.ok(bom.light)
  accepted('leading BOM text survives the production SVG artwork wire', bom, bom.light.length, 1024)
  for (const text of ['&#xFEFF;', '&#xFEFF;&#xFEFF;A', 'A&#xFEFF;B', 'A&#xFEFF;', '&#xFEFF;🙂', '\\ufeffA']) {
    const value = createUserRaycastMenuArtwork()({ iconLight: svg(`<svg><text>${text}</text></svg>`) })!
    accepted('BOM and literal text admission ' + text, value, value.light.length, 1024)
  }
  const nestedBOM = createUserRaycastMenuArtwork()({ iconLight: svg('<svg><text>&#xFEFF;A<tspan>&#xFEFF;B</tspan>C</text></svg>') })!
  accepted('each source chunk retains its own leading mark', nestedBOM, nestedBOM.light.length, 1024)
  const allBOM = createUserRaycastMenuArtwork()({ iconLight: svg('<svg><text>&#xFEFF;A</text></svg>'), iconDark: svg('<svg><text>&#xFEFF;A</text></svg>'), iconFallbackLight: svg('<svg><text>&#xFEFF;A</text></svg>'), iconFallbackDark: svg('<svg><text>&#xFEFF;A</text></svg>') })!
  accepted('all four appearances restore character units', allBOM, allBOM.light.length * 4, 4096)
  const typed = JSON.parse(Buffer.from(bom.light.split(',')[1]!, 'base64').toString('utf8'))
  const malformed = (name: string, edit: (model: any) => void) => {
    const model = structuredClone(typed); edit(model)
    rejected(name, { ...bom, light: 'data:application/vnd.tockteam.svg+json;base64,' + Buffer.from(JSON.stringify(model)).toString('base64') })
  }
  for (const units of [[], [65], [0xfeff,true], [0xfeff,-1], [0xfeff,65536], [0xfeff,1.5], [0xfeff,'65'], [0xfeff,0xd800], [0xfeff,0xdc00], [0xfeff,0xd800,65], [0xfeff,0], [0xfeff,128], 'bad']) {
    malformed('malformed typed text ' + JSON.stringify(units), model => { model.nodes[1].children[0].utf16 = units })
  }
  malformed('unknown text marker field', model => { model.nodes[1].children[0].raw = 'x' })
  malformed('missing text marker units', model => { model.nodes[1].children[0] = {} })
  malformed('typed text outside a text node', model => { model.nodes[1].kind = 'rect' })
  malformed('typed text in legacy version one', model => { model.version = 1 })
  malformed('typed text in unknown version three', model => { model.version = 3 })
  malformed('version two needs an actual marker', model => { model.nodes[1].children = ['A']; model.work.text = 1 })
  malformed('restored text still recounts original UTF8 work', model => { model.work.text = 1 })
  const prefixBOM = '\ufeff'.repeat(8000)
  const baseBOM = createUserRaycastMenuArtwork()({ iconLight: svg(`<svg><text>${prefixBOM}</text></svg>`) })!.light
  const gap = 65536 - Buffer.from(baseBOM.split(',')[1]!, 'base64').length
  const tabs = gap % 3 === 0 ? 3 : gap % 3 === 1 ? 2 : 1, padding = (gap - tabs * 2) / 3
  assert.ok(Number.isInteger(padding) && padding >= 0)
  const exactText = prefixBOM + 'A'.repeat(padding) + '\t'.repeat(tabs)
  const exactBOM = createUserRaycastMenuArtwork()({ iconLight: svg(`<svg><text>${exactText}</text></svg>`) })!
  assert.equal(Buffer.from(exactBOM.light.split(',')[1]!, 'base64').length,65536)
  accepted('typed text at exact decoded wire cap', exactBOM, exactBOM.light.length, 1024)
  accepted('null artwork', null, 0, 0, 19, 23)
  const empty = createUserRaycastMenuArtwork()({ iconLight: svg('<svg><script/></svg>') })!
  accepted('empty optional artwork', empty, 0, 0)
  const mixed = createUserRaycastMenuArtwork()({ iconLight: source, iconDark: fileIconPNG, iconFallbackLight: menuGIF, iconFallbackDark: menuWebP, iconTintLight: '#ff000088', iconTintDark: '#11223344', iconMask: 'circle', iconRenderingLight: 'template' })!
  accepted('mixed SVG PNG GIF WebP and outer policy', mixed, mixed.light.length + mixed.dark.length + mixed.fallbackLight.length + mixed.fallbackDark.length,
    1024 + [fileIconPNG, menuGIF, menuWebP].reduce((sum, s) => sum + userRaycastMenuImageData(s)!.pixels, 0))
  const jpeg = createUserRaycastMenuArtwork()({ iconLight: menuJPEG, iconDark: fileIconPNG })!
  accepted('JPEG and PNG retain default raster metadata behavior', jpeg, jpeg.light.length + jpeg.dark.length, userRaycastMenuImageData(menuJPEG)!.pixels + 4096)
  const chunk = (name: string, payload: Buffer) => {
    const bytes = Buffer.alloc(payload.length + 12); bytes.writeUInt32BE(payload.length); bytes.write(name, 4); payload.copy(bytes, 8)
    bytes.writeUInt32BE(crc32(bytes.subarray(4, bytes.length - 4)), bytes.length - 4); return bytes
  }
  const dimensions = Buffer.alloc(13); dimensions.writeUInt32BE(257); dimensions.writeUInt32BE(1, 4); dimensions[8] = 8; dimensions[9] = 6
  const widePNG = 'data:image/png;base64,' + Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', dimensions), chunk('IDAT', deflateSync(Buffer.alloc(257 * 4 + 1))), chunk('IEND', Buffer.alloc(0))]).toString('base64')
  rejected('outer raster retains its 256-pixel axis limit', { ...empty, light: widePNG })
  const embedded = createUserRaycastMenuArtwork()({ iconLight: svg(`<svg><image href="${widePNG}" width="1" height="1"/></svg>`) })!
  assert.ok(embedded.light)
  accepted('the same 257-pixel source is admitted inside SVG work limits', embedded, embedded.light.length, 1024 + 257)
  const long = createUserRaycastMenuArtwork()({ iconLight: svg('<svg><text>' + 'A'.repeat(50000) + '</text></svg>') })!
  assert.ok(long.light.length > 65536)
  accepted('long bounded SVG encoding', long, long.light.length, 1024)
  accepted('exact cumulative byte limit', artwork, bytes, 4096, 256 * 1024 - bytes, 0)
  accepted('exact cumulative pixel limit', artwork, bytes, 4096, 0, 1024 * 1024 - 4096)
  rejected('one byte over cumulative limit', artwork, 256 * 1024 - bytes + 1, 0)
  rejected('one pixel over cumulative limit', artwork, 0, 1024 * 1024 - 4096 + 1)
  rejected('already exhausted bytes with null artwork', null, 256 * 1024 + 1, 0)
  rejected('already exhausted pixels with null artwork', null, 0, 1024 * 1024 + 1)
  for (const key of Object.keys(artwork)) { const value = { ...artwork } as Record<string, unknown>; delete value[key]; rejected(`missing ${key}`, value) }
  rejected('unknown artwork field', { ...artwork, raw: source })
  for (const value of [false, [], '', { light: source }]) rejected('wrong descriptor shape ' + JSON.stringify(value), value)
  for (const key of ['light', 'dark', 'fallbackLight', 'fallbackDark']) for (const value of [false, null, source, artwork.light + '=', 'data:application/vnd.tockteam.svg+json;base64,e30=', artwork.light.replace('application/vnd.tockteam.svg+json', 'image/svg+xml')]) rejected(`bad ${key}: ${String(value).slice(0, 50)}`, { ...artwork, [key]: value })
  for (const key of ['templateLight', 'templateDark', 'fallbackTemplateLight', 'fallbackTemplateDark']) rejected(`nonboolean ${key}`, { ...artwork, [key]: 1 })
  for (const key of ['orientationLight', 'orientationDark', 'fallbackOrientationLight', 'fallbackOrientationDark']) for (const value of [true, 0, 9, 1.5]) rejected(`bad ${key}: ${value}`, { ...artwork, [key]: value })
  for (const key of ['tintLight', 'tintDark']) for (const value of ['currentColor', '#FFFFFFFF', '#fff', false]) rejected(`bad ${key}: ${value}`, { ...artwork, [key]: value })
  for (const mask of ['script', false, null]) rejected(`bad mask ${mask}`, { ...artwork, mask })
  accepted('other mask and orientation policy', { ...artwork, mask: 'roundedRectangle', orientationLight: 8 }, bytes, 4096)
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

test('the native menu artwork gate accepts Host SVG descriptors independently of optional drawing', { skip: process.platform !== 'darwin', timeout: 120000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-menu-artwork-native-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root), pids: number[] = []
  try {
    const [clang, sdk] = userRaycastMacToolchain(), source = join(root, 'artwork.mm'), binary = join(root, 'artwork')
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
    corpus.forEach((v, index) => assert.deepEqual(actual[index], v.expected, v.name))
    t.diagnostic(`${corpus.length} Foundation menu artwork admission vectors; no font query, image decode or drawing`)
  } finally {
    const after = lstatSync(root); assert.equal(after.dev, identity.dev); assert.equal(after.ino, identity.ino); assert.ok(after.isDirectory() && !after.isSymbolicLink())
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} removed after identity check; compiler/reader ${pids.join(', ')} and their groups retired solely by run`)
  }
})
