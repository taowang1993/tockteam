import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
// @ts-expect-error This first-party process helper is JavaScript-only and has no declaration file.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'
// @ts-expect-error This first-party build script is JavaScript-only and has no declaration file.
import { buildUserRaycastApplications } from '../scripts/user-raycast-applications-build.mjs'

async function runHelper(binary: string, request: string, onProcess: (pid: number) => void): Promise<{ code: number | null; stderr: string; stdout: string }> {
  const child = spawn(binary, [], { detached: true, shell: false, stdio: ['pipe', 'pipe', 'pipe'] })
  let stdout = '', stderr = '', total = 0, timer: NodeJS.Timeout | undefined, deadline: NodeJS.Timeout | undefined
  const collect = (target: 'stdout' | 'stderr') => (chunk: Buffer) => {
    total += chunk.byteLength
    if (total > 64 * 1024) { child.kill('SIGTERM'); return }
    if (target === 'stdout') stdout += chunk.toString('utf8')
    else stderr += chunk.toString('utf8')
  }
  child.stdout.on('data', collect('stdout'))
  child.stderr.on('data', collect('stderr'))
  const completed = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve, reject) => {
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal }))
  })
  try {
    assert.ok(child.pid)
    onProcess(child.pid!)
    child.stdin.end(request)
    timer = setTimeout(() => { try { process.kill(-child.pid!, 'SIGTERM') } catch {} }, 5_000)
    const timedOut = new Promise<never>((_, reject) => { deadline = setTimeout(() => reject(Error('helper timed out')), 5_500) })
    const result = await Promise.race([completed, timedOut])
    return { code: result.code, stderr, stdout }
  } finally {
    clearTimeout(timer)
    clearTimeout(deadline)
    await stopOwnedChild(child, 100, true)
  }
}

test('the universal applications helper build owns compiler cleanup and rejects malformed selection input', { skip: process.platform !== 'darwin', timeout: 90_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-applications-build.noindex-'))
  const compilerPids: number[] = [], helperPids: number[] = []
  try {
    let observerError: unknown
    try {
      await buildUserRaycastApplications(root, { onProcess(pid: number) { compilerPids.push(pid); throw Error('fixture observer failure') } })
    } catch (error) { observerError = error }
    assert.match(String(observerError), /fixture observer failure/)
    assert.equal(compilerPids.length, 1)
    assert.deepEqual(readdirSync(root), [])
    for (const pid of compilerPids) {
      assert.throws(() => process.kill(pid, 0), error => (error as NodeJS.ErrnoException).code === 'ESRCH')
      assert.throws(() => process.kill(-pid, 0), error => (error as NodeJS.ErrnoException).code === 'ESRCH')
    }

    await buildUserRaycastApplications(root, { onProcess(pid: number) { compilerPids.push(pid) } })
    const manifest = readdirSync(root)
    assert.deepEqual(manifest, ['applications-helper'])
    const binary = readFileSync(join(root, manifest[0]!))
    assert.equal(binary.readUInt32BE(0), 0xcafebabe)
    assert.equal(binary.readUInt32BE(4), 2)
    assert.deepEqual([binary.readUInt32BE(8), binary.readUInt32BE(28)].sort(), [0x1000007, 0x100000c])
    for (const pid of compilerPids.slice(1)) {
      assert.throws(() => process.kill(pid, 0), error => (error as NodeJS.ErrnoException).code === 'ESRCH')
      assert.throws(() => process.kill(-pid, 0), error => (error as NodeJS.ErrnoException).code === 'ESRCH')
    }

    for (const request of ['not-json', JSON.stringify({ kind: 'selected-text', target: { pid: 0 } }), JSON.stringify({ kind: 'selected-finder-items', target: { pid: 0 } }),
      JSON.stringify({ kind: 'file-icon', path: 'relative.app' }), JSON.stringify({ kind: 'file-icon', path: '/fixture/../Other.app' }),
      JSON.stringify({ kind: 'file-icon', path: '/must-not-read/Fixture.app', extra: true })]) {
      const result = await runHelper(join(root, 'applications-helper'), request, pid => helperPids.push(pid))
      assert.equal(result.code, 2)
      assert.match(result.stderr, /Application lookup failed/)
      assert.match(result.stdout, /^$/)
    }
    for (const pid of helperPids) {
      assert.throws(() => process.kill(pid, 0), error => (error as NodeJS.ErrnoException).code === 'ESRCH')
      assert.throws(() => process.kill(-pid, 0), error => (error as NodeJS.ErrnoException).code === 'ESRCH')
    }
    t.diagnostic(`private output root=${root} removed; compiler PIDs=${compilerPids.join(',')} with matching process groups ESRCH; helper PIDs=${helperPids.join(',')} with matching process groups ESRCH`)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
