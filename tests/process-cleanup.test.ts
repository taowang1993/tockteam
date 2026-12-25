import assert from 'node:assert/strict'
import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { EventEmitter } from 'node:events'
import { join, win32 } from 'node:path'
import { test } from 'node:test'
import { promisify } from 'node:util'
import { runInNewContext } from 'node:vm'
// @ts-expect-error The executable ownership helper is covered at its JavaScript seam.
import { hasOwnedChildRetired, stopOwnedChild, trackOwnedChild } from '../scripts/trusted-raycast-process.mjs'
import {
  parseWindowsProcessSnapshot,
  windowsOwnedProcessQuery,
  windowsProcessTreePids,
  windowsTasklistPids,
  stopChildProcess,
} from '../scripts/process-cleanup.mjs'

const cleanupSource = readFileSync(join(import.meta.dirname, '..', 'scripts', 'process-cleanup.mjs'), 'utf8')

test('Windows process snapshots retain root and descendant ownership', () => {
  const snapshot = parseWindowsProcessSnapshot(JSON.stringify([
    { ProcessId: 10, ParentProcessId: 1 },
    { ProcessId: 12, ParentProcessId: 11 },
    { ProcessId: 11, ParentProcessId: 10 },
    { ProcessId: 99, ParentProcessId: 10_000 },
  ]))
  assert.deepEqual(windowsProcessTreePids(snapshot, 10), [10, 11, 12])
  assert.deepEqual([...windowsTasklistPids('"root.exe","10","Console","1","1 K"\n"other.exe","99","Console","1","1 K"')], [10, 99])
  assert.deepEqual(parseWindowsProcessSnapshot('{malformed'), [])
})

test('Windows ownership inspection excludes its own PowerShell query process', () => {
  const query = windowsOwnedProcessQuery('C:\\Apps\\TockTeam Desktop.exe', 'C:\\Apps\\TockTeam')
  assert.match(query, /\$ErrorActionPreference = 'Stop'/u)
  assert.match(query, /\$process\.ProcessId -ne \$PID/u)
  assert.match(query, /TockTeam Desktop\.exe/u)
  assert.doesNotMatch(cleanupSource, /tasklist\.exe'[\s\S]{0,200}catch\(\(\) => \(\{ stdout: '' \}\)\)/u)
})

test('Web smoke owns a detached runtime group for verified process-tree cleanup', () => {
  const smoke = readFileSync(join(import.meta.dirname, '..', 'scripts', 'smoke-web.mjs'), 'utf8')
  const options = smoke.match(/const child = spawn\(nodeBinary,[\s\S]*?\], \{([\s\S]*?)\}\)/u)?.[1]
  assert.match(options ?? '', /detached: true/u)
  assert.match(smoke, /await stopChildProcess\(child\)/u)
})

// Keep the production Unix algorithm and real child closure, while virtualizing
// group signals/probes so a saved numeric group can never reach the host.
function cleanupForChild(child: ChildProcess): typeof stopChildProcess {
  const source = [
    cleanupSource.slice(cleanupSource.indexOf('async function signalProcessTree('), cleanupSource.indexOf('export function windowsOwnedProcessQuery(')),
    cleanupSource.slice(cleanupSource.indexOf('export async function assertProcessTreeGone('), cleanupSource.indexOf('export async function stopChildProcess(')).replace('export ', ''),
    cleanupSource.slice(cleanupSource.indexOf('export async function stopChildProcess(')).replace('export ', ''),
  ].join('\n')
  let closed = child.exitCode !== null || child.signalCode !== null
  child.once('close', () => { closed = true })
  return runInNewContext(`${source}\nstopChildProcess`, {
    process: {
      platform: 'darwin',
      kill: (pid: number, signal: NodeJS.Signals) => {
        assert.equal(pid, -child.pid!)
        if (child.exitCode === null && child.signalCode === null) child.kill(signal)
      },
    },
    execFileAsync: async (file: string, args: string[]) => {
      assert.equal(file, '/usr/bin/pgrep')
      assert.deepEqual(Array.from(args), ['-g', String(child.pid)])
      if (closed) throw Object.assign(new Error('no match'), { code: 1, killed: false, signal: null })
      return { stdout: String(child.pid) }
    },
    delay: (milliseconds: number) => new Promise<void>(resolve => { setTimeout(resolve, milliseconds) }),
  })
}

// Exercise the Windows shutdown path without sending a host signal, even on Windows.
type WinProcess = { ProcessId: number; ParentProcessId: number; Created?: string }
const root = { ProcessId: 10, ParentProcessId: 1, Created: '134111111111111110' }
const helper = { ProcessId: 11, ParentProcessId: 10, Created: '134111111111111120' }

function windowsShutdown(after: WinProcess[] | null, exit: 'prior' | 'graceful' | 'forced' = 'forced') {
  const signals: string[] = []
  let snapshots = 0
  const child = Object.assign(new EventEmitter(), { pid: root.ProcessId, exitCode: exit === 'prior' ? 0 : null, signalCode: null })
  const source = cleanupSource.slice(cleanupSource.indexOf('function delay(')).replaceAll('export ', '')
  const stop = runInNewContext(source + '\nstopChildProcess', {
    process: { platform: 'win32', env: { SystemRoot: 'C:\\Windows' } },
    join: win32.join, isAbsolute: win32.isAbsolute,
    setTimeout(callback: () => void) { queueMicrotask(callback); return { unref() {} } },
    execFileAsync: async (file: string, args: string[]) => {
      if (file.endsWith('powershell.exe')) {
        snapshots++
        return { stdout: JSON.stringify(snapshots === 1 ? [root, helper] : after) }
      }
      if (file.endsWith('taskkill.exe')) {
        signals.push(args.join(' '))
        if (exit === 'graceful' || args.includes('/F')) {
          child.exitCode = 0
          child.emit('close')
        }
        return { stdout: '' }
      }
      assert.ok(file.endsWith('tasklist.exe'))
      if (after === null) return { stdout: '' }
      return { stdout: [...after, { ProcessId: 99 }].map(row => '"app.exe","' + row.ProcessId + '","Console","1","30 K"').join('\r\n') }
    },
  }) as (owner: typeof child) => Promise<void>
  return { signals, stop: () => stop(child) }
}

test('Windows cleanup keeps checking descendants without targeting a closed root PID', async () => {
  const prior = windowsShutdown([], 'prior')
  await prior.stop()
  assert.deepEqual(prior.signals, [])
  const graceful = windowsShutdown([], 'graceful')
  await graceful.stop()
  assert.deepEqual(graceful.signals, ['/PID 10 /T'])
  const stuck = windowsShutdown([helper], 'prior')
  await assert.rejects(stuck.stop(), /process tree for 10 did not stop/)
  assert.deepEqual(stuck.signals, [])
})

test('Windows cleanup distinguishes a reused PID by creation time, even for the same image', async () => {
  const replacement = { ...helper, ParentProcessId: 99, Created: '134111111111111130' }
  const check = windowsShutdown([replacement])
  await check.stop()
  assert.deepEqual(check.signals, ['/PID 10 /T', '/PID 10 /T /F'])
})

test('Windows cleanup refuses a live, unverified or still related process after shutdown', async () => {
  const replacement = { ...helper, ParentProcessId: 99, Created: '134111111111111130' }
  for (const rows of [
    [helper],
    [{ ...replacement, Created: helper.Created }],
    [{ ...replacement, Created: root.Created }],
    [{ ...replacement, Created: 'unknown' }],
    [{ ProcessId: 11, ParentProcessId: 99 }],
    [{ ...replacement, ParentProcessId: root.ProcessId }],
    [replacement, root],
    [replacement, { ProcessId: 99, ParentProcessId: root.ProcessId }],
    [replacement, { ProcessId: 99, ParentProcessId: 99 }],
    [replacement, replacement],
  ]) {
    const check = windowsShutdown(rows)
    await assert.rejects(check.stop(), /process tree for 10 did not stop/)
    assert.deepEqual(check.signals, ['/PID 10 /T', '/PID 10 /T /F'])
  }
})

test('Windows cleanup cannot certify absence from an empty task list', async () => {
  await assert.rejects(windowsShutdown(null).stop(), /unable to inspect Windows process list/)
})

if (process.platform === 'win32') test('Windows reports the creation time of this test process losslessly', async () => {
  const source = cleanupSource.slice(cleanupSource.indexOf('function trustedWindowsTool('), cleanupSource.indexOf('async function signalProcessTree('))
  const inspect = runInNewContext(source.replaceAll('export ', '') + '\nreadWindowsSnapshot', {
    process, join, isAbsolute: win32.isAbsolute, execFileAsync: promisify(execFile),
  }) as () => Promise<ReturnType<typeof parseWindowsProcessSnapshot>>
  const rows = await inspect()
  assert.match(rows.find(row => row.pid === process.pid)?.created ?? '', /^[1-9][0-9]{16,18}$/u)
})

test('child cleanup handles prior signals and escalates ignored termination', async () => {
  const signalled = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'])
  trackOwnedChild(signalled)
  try {
    await new Promise<void>(resolve => { signalled.once('spawn', resolve) })
    const closed = new Promise<void>(resolve => { signalled.once('close', () => { resolve() }) })
    signalled.kill('SIGKILL')
    await closed
    const cleanup = process.platform === 'win32' ? stopChildProcess : cleanupForChild(signalled)
    await cleanup(signalled, 20, 20)
  } finally {
    await stopOwnedChild(signalled, 20)
    assert.equal(hasOwnedChildRetired(signalled), true)
  }

  if (process.platform === 'win32') return
  const stubborn = spawn(process.execPath, ['-e', [
    "process.on('SIGTERM', () => {})",
    "process.stdout.write('ready')",
    'setInterval(() => {}, 1000)',
  ].join(';')], { stdio: ['ignore', 'pipe', 'ignore'] })
  trackOwnedChild(stubborn)
  try {
    await new Promise<void>(resolve => { stubborn.stdout.once('data', () => { resolve() }) })
    await cleanupForChild(stubborn)(stubborn, 20, 500)
    assert.notEqual(stubborn.signalCode, null)
  } finally {
    await stopOwnedChild(stubborn, 20)
    assert.equal(hasOwnedChildRetired(stubborn), true)
  }
})

// Execute the production Unix branch with a stubbed probe; never enumerate or signal real processes.
test('Unix process-tree inspection accepts only no-match and bounds failed probes', async t => {
  const source = cleanupSource.slice(
    cleanupSource.indexOf('export async function assertProcessTreeGone('),
    cleanupSource.indexOf('export async function stopChildProcess('),
  ).replace('export ', '')
  const noMatch = Object.assign(new Error('no match'), { code: 1, killed: false, signal: null })
  const cases = [
    { name: 'no-match', error: noMatch, absent: true },
    { name: 'timeout', error: Object.assign(new Error('timed out'), { code: null, killed: true, signal: 'SIGKILL' }), absent: false },
    { name: 'killed-exit-one', error: Object.assign(new Error('killed'), { code: 1, killed: true, signal: 'SIGKILL' }), absent: false },
    { name: 'signalled-exit-one', error: Object.assign(new Error('signalled'), { code: 1, killed: false, signal: 'SIGTERM' }), absent: false },
    { name: 'spawn-failure', error: Object.assign(new Error('missing pgrep'), { code: 'ENOENT' }), absent: false },
    { name: 'permission-failure', error: Object.assign(new Error('denied'), { code: 'EACCES' }), absent: false },
    { name: 'other-exit', error: Object.assign(new Error('pgrep failed'), { code: 2, killed: false, signal: null }), absent: false },
    { name: 'incomplete-exit-one', error: Object.assign(new Error('unknown'), { code: 1 }), absent: false },
  ]
  for (const scenario of cases) {
    await t.test(scenario.name, async () => {
      let options: { timeout?: number, killSignal?: string } | undefined
      let calls = 0
      const inspect = runInNewContext(`${source}\nassertProcessTreeGone`, {
        process: { platform: 'darwin' },
        execFileAsync: async (file: string, args: string[], probeOptions: typeof options) => {
          calls += 1
          assert.equal(file, '/usr/bin/pgrep')
          assert.deepEqual(Array.from(args), ['-g', '123'])
          options = probeOptions
          throw scenario.error
        },
        setTimeout,
      })
      if (scenario.absent) await inspect({ pid: 123 })
      else await assert.rejects(() => inspect({ pid: 123 }), error => error === scenario.error)
      assert.equal(calls, 1, 'failed inspection must not retry or certify absence')
      assert.equal(options?.timeout, 2000)
      assert.equal(options?.killSignal, 'SIGKILL')
    })
  }
  await t.test('successful probe is not no-match, even with empty output', async () => {
    const inspect = runInNewContext(`${source}\nassertProcessTreeGone`, {
      process: { platform: 'linux' }, execFileAsync: async () => ({ stdout: '' }), setTimeout,
    })
    await assert.rejects(() => inspect({ pid: 123 }, 1), /process tree for 123 did not stop/u)
  })
})
