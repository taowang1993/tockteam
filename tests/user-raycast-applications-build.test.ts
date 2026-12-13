import assert from 'node:assert/strict'
import type { ChildProcess } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { hasOwnedChildRetired, spawnOwnedChild as spawn, stopOwnedChild } from '../src/user-raycast-process.ts'
// @ts-expect-error This first-party build script is JavaScript-only and has no declaration file.
import { buildUserRaycastApplications } from '../scripts/user-raycast-applications-build.mjs'

async function runHelper(binary: string, request: string, onProcess: (pid: number, child: ChildProcess) => void): Promise<{ code: number | null; stderr: string; stdout: string }> {
  const child = spawn(binary, [], { detached: true, shell: false, stdio: ['pipe', 'pipe', 'pipe'] })
  let stdout = '', stderr = '', total = 0, timer: NodeJS.Timeout | undefined, rejectAbort: ((error: Error) => void) | undefined, aborted = false
  const abortPromise = new Promise<never>((_, reject) => { rejectAbort = reject })
  abortPromise.catch(() => {})
  const abort = (message: string) => { if (!aborted) { aborted = true; rejectAbort?.(Error(message)) } }
  const collect = (target: 'stdout' | 'stderr') => (chunk: Buffer) => {
    total += chunk.byteLength
    if (total > 64 * 1024) { abort('helper output exceeded 64 KiB'); return }
    if (target === 'stdout') stdout += chunk.toString('utf8')
    else stderr += chunk.toString('utf8')
  }
  child.stdout.on('data', collect('stdout'))
  child.stderr.on('data', collect('stderr'))
  const completed = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve, reject) => {
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal }))
  })
  completed.catch(() => {})
  try {
    assert.ok(child.pid)
    onProcess(child.pid!, child)
    child.stdin.end(request)
    timer = setTimeout(() => abort('helper timed out'), 5_500)
    const result = await Promise.race([completed, abortPromise])
    return { code: result.code, stderr, stdout }
  } finally {
    clearTimeout(timer)
    await stopOwnedChild(child, 100, true)
    assert.equal(hasOwnedChildRetired(child, { group: true }), true)
  }
}

test('the universal applications helper build owns compiler cleanup and rejects malformed selection input', { skip: process.platform !== 'darwin', timeout: 90_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-applications-build.noindex-'))
  const compilerChildren: ChildProcess[] = [], helperChildren: ChildProcess[] = []
  let allProcessesRetired = false
  try {
    let observerError: unknown
    try {
      await buildUserRaycastApplications(root, { onProcess(_pid: number, child: ChildProcess) { compilerChildren.push(child); throw Error('fixture observer failure') } })
    } catch (error) { observerError = error }
    assert.match(String(observerError), /fixture observer failure/)
    assert.equal(compilerChildren.length, 1)
    assert.deepEqual(readdirSync(root), [])
    const observerChild = compilerChildren[0]
    assert.ok(observerChild)
    assert.equal(observerChild.exitCode, 0, 'observer failure must let the compiler driver reap its own workers')
    assert.equal(hasOwnedChildRetired(observerChild, { group: true }), true)

    await buildUserRaycastApplications(root, { onProcess(_pid: number, child: ChildProcess) { compilerChildren.push(child) } })
    assert.equal(compilerChildren.length, 2)
    const manifest = readdirSync(root)
    assert.deepEqual(manifest, ['applications-helper'])
    const binary = readFileSync(join(root, manifest[0]!))
    assert.equal(binary.readUInt32BE(0), 0xcafebabe)
    assert.equal(binary.readUInt32BE(4), 2)
    assert.deepEqual([binary.readUInt32BE(8), binary.readUInt32BE(28)].sort(), [0x1000007, 0x100000c])
    for (const child of compilerChildren.slice(1)) {
      assert.ok(child.pid)
      assert.equal(hasOwnedChildRetired(child, { group: true }), true)
    }

    for (const request of ['not-json', JSON.stringify({ kind: 'selected-text', target: { pid: 0 } }), JSON.stringify({ kind: 'selected-finder-items', target: { pid: 0 } }),
      JSON.stringify({ kind: 'file-icon', path: 'relative.app' }), JSON.stringify({ kind: 'file-icon', path: '/fixture/../Other.app' }),
      JSON.stringify({ kind: 'file-icon', path: '/must-not-read/Fixture.app', extra: true })]) {
      const result = await runHelper(join(root, 'applications-helper'), request, (_pid, child) => helperChildren.push(child))
      assert.equal(result.code, 2)
      assert.match(result.stderr, /Application lookup failed/)
      assert.match(result.stdout, /^$/)
    }
    assert.equal(helperChildren.length, 6)
    for (const child of helperChildren) {
      assert.ok(child.pid)
      assert.equal(hasOwnedChildRetired(child, { group: true }), true)
    }
    allProcessesRetired = [...compilerChildren, ...helperChildren].every(child => Boolean(child.pid) && hasOwnedChildRetired(child, { group: true }))
    assert.equal(allProcessesRetired, true)
  } finally {
    const knownChildren = [...compilerChildren, ...helperChildren]
    const safeToRemove = allProcessesRetired && compilerChildren.length === 2 && helperChildren.length === 6 && knownChildren.every(child => Boolean(child?.pid) && hasOwnedChildRetired(child, { group: true }))
    if (safeToRemove) {
      rmSync(root, { recursive: true, force: true })
      const compilerPids = compilerChildren.map(child => child.pid).join(',')
      const helperPids = helperChildren.map(child => child.pid).join(',')
      t.diagnostic(`private output root=${root} removed; compiler PIDs=${compilerPids} and helper PIDs=${helperPids} are publicly retired`)
    }
    else t.diagnostic(`preserved private output root=${root}; process handles were incomplete or not publicly retired`)
  }
})
