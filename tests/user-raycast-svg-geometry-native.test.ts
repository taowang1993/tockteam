import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { multiplyUserRaycastSVGMatrix, userRaycastSVGViewport } from '../src/user-raycast-svg-geometry.ts'
// @ts-expect-error First-party macOS compiler resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
// @ts-expect-error First-party cleanup owns the exact detached child and its process group.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const nativeSource = String.raw`#include "user-raycast-menu-svg-geometry.h"
#include <cmath>
#include <iomanip>
#include <iostream>
#include <limits>
#include <optional>
#include <string_view>
using namespace UserRaycastMenuSVGGeometry;
template<class T> void emit(const std::optional<T>& value) {
  if (!value) { std::cout << "null\n"; return; }
  std::cout << std::setprecision(17) << *value << '\n';
}
void emit(const std::optional<Matrix>& value) {
  if (!value) { std::cout << "null\n"; return; }
  std::cout << std::setprecision(17) << '[';
  for (size_t i = 0; i < value->size(); ++i) { if (i) std::cout << ','; std::cout << (*value)[i]; }
  std::cout << "]\n";
}
int main() {
  const Matrix identity{1, 0, 0, 1, 0, 0}, translate{1, 0, 0, 1, 4, 7}, scale{2, 0, 0, 3, 0, 0};
  emit(multiply(translate, scale));
  emit(multiply(scale, translate));
  emit(multiply(identity, Matrix{1, 2, 3, 4, 5, 6}));
  emit(multiply(Matrix{std::numeric_limits<double>::infinity(), 0, 0, 1, 0, 0}, identity));
  emit(multiply(Matrix{1e9, 0, 0, 1, 0, 0}, Matrix{2, 0, 0, 1, 0, 0}));
  emit(viewport(std::nullopt, 24, 12));
  emit(viewport(Box{10, 20, 4, 2}, 12, 12));
  emit(viewport(Box{10, 20, 4, 2}, 12, 12, 1, 0, 1));
  emit(viewport(Box{10, 20, 4, 2}, 12, 12, 0, 1, 2));
  emit(viewport(Box{10, 20, 4, 2}, 12, 12, 0, 1, 0));
  emit(viewport(Box{0, 0, 1, 1}, 4096, 2049));
  emit(viewport(Box{1e9, 0, 1, 1}, 1, 1));
  emit(viewport(Box{0, 0, 1, 1}, 1, 1, .25, .5));
  emit(length(12, "px", 0, 0, 0));
  emit(length(25, "%", 200, 0, 0));
  emit(length(-2, "em", 0, 16, 0));
  emit(length(3, "ex", 0, 0, 7));
  emit(length(1, "vw", 100, 16, 8));
  emit(length(1, "px", -1, 16, 8));
  emit(length(1e9, "em", 0, 2, 0));
  emit(length(std::numeric_limits<double>::quiet_NaN(), "px", 0, 0, 0));
}`

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>
async function runOwned(child: ChildProcess, input: string, timeoutMs: number, outputLimit: number): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined, bytes = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (parts: Buffer[]) => (value: Buffer): void => {
      bytes += value.length
      if (bytes > outputLimit) { reject(Error('Native SVG geometry fixture exceeded its output limit')); return }
      parts.push(value)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout).toString('utf8'), stderr: Buffer.concat(stderr).toString('utf8') }))
  })
  try {
    assert.ok(child.pid, 'detached native child has a PID')
    child.stdin?.on('error', () => {}); child.stdin?.end(input)
    return await Promise.race([completed, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Native SVG geometry fixture timed out')), timeoutMs) })])
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

const closeArray = (actual: unknown, expected: readonly number[], label: string): void => {
  assert.ok(Array.isArray(actual), `${label} returns a matrix`)
  assert.equal(actual.length, 6, `${label} has six SVG matrix values`)
  actual.forEach((value: unknown, index: number) => assert.ok(typeof value === 'number' && Math.abs(value - expected[index]!) < 1e-12, `${label}[${index}]`))
}

test('pure C++ SVG geometry matches viewport, composition, and explicit length metrics', { skip: process.platform !== 'darwin', timeout: 120_000 }, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-raycast-svg-geometry-'))
  const root = `${temporary}.noindex`; renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root)
  let compiler: ChildProcess | undefined, reader: ChildProcess | undefined
  let compilerPid: number | undefined, readerPid: number | undefined
  try {
    const [clang, sdk] = userRaycastMacToolchain(), clangxx = join(dirname(clang), 'clang++')
    const modules = join(root, 'modules'), source = join(root, 'geometry.cc'), binary = join(root, 'geometry')
    mkdirSync(modules); writeFileSync(source, nativeSource)
    compiler = spawn(clangxx, ['-std=c++17', '-Wall', '-Wextra', '-Werror', '-isysroot', sdk, `-I${fileURLToPath(new URL('../src/', import.meta.url))}`, source, '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    compilerPid = compiler.pid
    const built = await runOwned(compiler, '', 60_000, 1024 * 1024)
    assert.equal(built.code, 0, `metadata-only C++ compiler failed (${built.signal ?? built.code}): ${built.stdout}${built.stderr}`)
    assert.equal(built.stderr, '')

    reader = spawn(binary, [], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    readerPid = reader.pid
    const result = await runOwned(reader, '', 10_000, 64 * 1024)
    assert.equal(result.code, 0, `pure geometry fixture failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const actual: unknown[] = result.stdout.trimEnd().split('\n').map(line => JSON.parse(line))
    assert.equal(actual.length, 21, 'native fixture returns one value per bounded geometry case')

    closeArray(actual[0], [2, 0, 0, 3, 4, 7], 'SVG right-first composition')
    closeArray(actual[1], [2, 0, 0, 3, 8, 21], 'scale then translation')
    closeArray(actual[2], multiplyUserRaycastSVGMatrix([1, 0, 0, 1, 0, 0], [1, 2, 3, 4, 5, 6])!, 'identity multiplication')
    assert.equal(actual[3], null, 'nonfinite matrix inputs are rejected')
    assert.equal(actual[4], null, 'out-of-range matrix products are rejected')
    closeArray(actual[5], [1, 0, 0, 1, 0, 0], 'missing viewBox identity mapping')
    closeArray(actual[6], userRaycastSVGViewport('10 20 4 2', 12, 12)!, 'meet mapping')
    closeArray(actual[7], userRaycastSVGViewport('10 20 4 2', 12, 12, 'xMaxYMin slice')!, 'slice alignment')
    closeArray(actual[8], [3, 0, 0, 6, -30, -120], 'none fit preserves independent scales')
    closeArray(actual[9], userRaycastSVGViewport('10 20 4 2', 12, 12, 'xMinYMax')!, 'explicit min/max meet alignment')
    assert.equal(actual[10], null, 'viewport area above 8 MiB is rejected')
    closeArray(actual[11], userRaycastSVGViewport('1000000000 0 1 1', 1, 1)!, 'large finite viewBox origin')
    assert.equal(actual[12], null, 'unsupported fractional alignments are rejected')
    assert.deepEqual(actual.slice(13), [12, 50, -32, 21, null, null, null, null], 'length units use explicit bases and reject invalid inputs or results')
    t.diagnostic('21 metadata-only cases; standard C++ geometry only, with no platform frameworks, parsing, font lookup, image decode, or drawing')
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev, 'private root device identity is unchanged before removal')
    assert.equal(after.ino, identity.ino, 'private root inode identity is unchanged before removal')
    assert.ok(after.isDirectory() && !after.isSymbolicLink(), 'private root remains the original real directory')
    rmSync(root, { recursive: true }); assert.equal(existsSync(root), false)
    t.diagnostic(`private .noindex root ${root} (dev=${identity.dev}, ino=${identity.ino}) removed after identity check; compiler PID=${compilerPid ?? 'not-started'} and reader PID=${readerPid ?? 'not-started'} retired by stopOwnedChild`)
  }
})
