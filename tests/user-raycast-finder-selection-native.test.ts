import assert from 'node:assert/strict'
import type { ChildProcess } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
// @ts-expect-error First-party macOS toolchain resolver is JavaScript-only.
import { userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'
import { hasOwnedChildRetired, spawnOwnedChild as spawn, stopOwnedChild } from '../src/user-raycast-process.ts'

type Completed = Readonly<{ code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>

async function runOwned(child: ChildProcess, timeoutMs: number, outputLimit: number, recordChild: (child: ChildProcess) => void): Promise<Completed> {
  let timer: NodeJS.Timeout | undefined
  let total = 0, stdout = '', stderr = ''
  const completed = new Promise<Completed>((resolve, reject) => {
    const collect = (target: 'stdout' | 'stderr') => (chunk: Buffer) => {
      total += chunk.byteLength
      if (total > outputLimit) { reject(Error(`fixture process output exceeded ${outputLimit} bytes`)); return }
      if (target === 'stdout') stdout += chunk.toString('utf8')
      else stderr += chunk.toString('utf8')
    }
    child.stdout?.on('data', collect('stdout'))
    child.stderr?.on('data', collect('stderr'))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout, stderr }))
  })
  void completed.catch(() => {})
  try {
    recordChild(child)
    assert.ok(child.pid)
    const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error(`fixture process timed out after ${timeoutMs}ms`)), timeoutMs) })
    return await Promise.race([completed, timeout])
  } finally {
    clearTimeout(timer)
    await stopOwnedChild(child, 250, true)
    assertStopped(child)
  }
}

function assertStopped(child: ChildProcess): void {
  assert.equal(hasOwnedChildRetired(child, { group: true }), true)
}

test('the public Finder-selection fixture exercises only injected callbacks in a private universal build', { skip: process.platform !== 'darwin', timeout: 90_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-finder-selection.noindex-'))
  const binary = join(root, 'finder-selection-fixture')
  const compilerChildren: ChildProcess[] = [], fixtureChildren: ChildProcess[] = []
  let compiler: ChildProcess | undefined, runner: ChildProcess | undefined
  let proofPassed = false
  try {
    const [clang, sdk] = userRaycastMacToolchain()
    const fixture = fileURLToPath(new URL('./fixtures/user-raycast-finder-selection.m', import.meta.url))
    compiler = spawn(clang, [
      '-arch', 'arm64', '-arch', 'x86_64', '-mmacosx-version-min=12.0', '-isysroot', sdk,
      '-fobjc-arc', '-fblocks', '-O2', '-Wall', '-Wextra', '-framework', 'Foundation', '-framework', 'CoreServices',
      fixture, '-o', binary,
    ], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: join(root, 'modules') },
    })
    const compile = await runOwned(compiler, 60_000, 1024 * 1024, child => compilerChildren.push(child))
    assert.equal(compilerChildren.length, 1)
    assert.equal(compile.code, 0, `Finder-selection fixture compilation failed (${compile.signal ?? compile.code}): ${compile.stdout}${compile.stderr}`)
    const binaryBytes = readFileSync(binary)
    assert.equal(binaryBytes.readUInt32BE(0), 0xcafebabe, 'fixture must be a universal Mach-O binary')
    assert.equal(binaryBytes.readUInt32BE(4), 2)
    assert.deepEqual([binaryBytes.readUInt32BE(8), binaryBytes.readUInt32BE(28)].sort(), [0x1000007, 0x100000c])
    assert.ok(compiler); assertStopped(compiler)

    runner = spawn(binary, [], { shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
    const result = await runOwned(runner, 10_000, 64 * 1024, child => fixtureChildren.push(child))
    assert.equal(fixtureChildren.length, 1)
    assert.equal(result.code, 0, `native fixture failed (${result.signal ?? result.code}): ${result.stderr}`)
    assert.equal(result.stderr, '')
    const report = JSON.parse(result.stdout) as { passed?: unknown; cases?: unknown; nativeEffects?: unknown }
    assert.equal(report.passed, true)
    assert.equal(typeof report.cases, 'number')
    if (typeof report.cases !== 'number') throw Error('Finder-selection fixture case count is not numeric')
    assert.ok(Number.isInteger(report.cases) && report.cases >= 20)
    assert.equal(report.nativeEffects, 0)
    t.diagnostic(`pure Finder descriptor report=${JSON.stringify(report)}`)
    assert.ok(runner); assertStopped(runner)
    proofPassed = true
  } finally {
    const cleanupErrors: unknown[] = [], started = [runner, compiler].filter((child): child is ChildProcess => child !== undefined)
    for (const child of started) try {
      if (!child.pid) throw Error('Started fixture has no process handle identity')
      if (!hasOwnedChildRetired(child, { group: true })) await stopOwnedChild(child, 250, true)
      assertStopped(child)
    } catch (error) { cleanupErrors.push(error) }
    const recorded = started.length === compilerChildren.length + fixtureChildren.length && started.every(child => compilerChildren.includes(child) || fixtureChildren.includes(child))
    if (!recorded) cleanupErrors.push(Error('Compiler or fixture process handle was not retained'))
    let removed = false
    if (!cleanupErrors.length && recorded && proofPassed) {
      rmSync(root, { recursive: true, force: true })
      assert.equal(existsSync(root), false, 'private compiler and fixture root must be removed')
      removed = true
    }
    const compilerPids = compilerChildren.map(child => child.pid ?? 'unknown').join(',') || 'not-started'
    const fixturePids = fixtureChildren.map(child => child.pid ?? 'unknown').join(',') || 'not-started'
    t.diagnostic(`private root=${root} ${removed ? 'removed' : 'preserved after incomplete proof or cleanup'}; compiler handles [${compilerPids}] and fixture handles [${fixturePids}] ${cleanupErrors.length ? 'not confirmed retired' : 'publicly retired'}`)
    if (cleanupErrors.length) throw new AggregateError(cleanupErrors, 'Finder-selection fixture cleanup failed')
  }
})
