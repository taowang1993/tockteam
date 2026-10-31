import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { stripTypeScriptTypes } from 'node:module'
import { readFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { SourceTextModule, SyntheticModule, createContext } from 'node:vm'
import { promisify } from 'node:util'
import test from 'node:test'
import { EventEmitter } from 'node:events'

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const repo = '/Users/taowang/projects/tockteam'
const helperPath = `${repo}/scripts/trusted-raycast-process.mjs`
const ownerPath = `${repo}/src/user-raycast-build-tools.ts`
const ownerOriginalPath = `${work}/product-build-tools-original.ts`
const helperOriginalPath = `${work}/product-process-cleanup-original.mjs`
const ownerSourcePath = process.env.TOCKTEAM_PROCESS_CLEANUP_OWNER_SOURCE || ownerOriginalPath
const helperSourcePath = process.env.TOCKTEAM_PROCESS_CLEANUP_HELPER_SOURCE || helperOriginalPath
const ownerSourceBytes = readFileSync(ownerSourcePath)
const helperSourceBytes = readFileSync(helperSourcePath)
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const ownerExpectedSha = process.env.TOCKTEAM_PROCESS_CLEANUP_OWNER_SHA || 'ed833abce11932cd7b2f2a8d43ed8e2250d015d90915916b44ec3007c791f5f8'
const helperExpectedSha = process.env.TOCKTEAM_PROCESS_CLEANUP_HELPER_SHA || 'd3e99b9e6d540e4c8c7f2e8c3f5f9781324ce2683cab809e6e4f034af9a1b056'
assert.equal(sha256(ownerSourceBytes), ownerExpectedSha, 'Owner source must match its caller-pinned SHA')
assert.equal(sha256(helperSourceBytes), helperExpectedSha, 'Cleanup source must match its caller-pinned SHA')
const ownerSource = stripTypeScriptTypes(ownerSourceBytes.toString('utf8'), { mode: 'strip', sourceUrl: ownerPath })
const helperSource = helperSourceBytes.toString('utf8')

class FakeSignal {
  constructor() { this.aborted = false; this.listeners = new Set() }
  addEventListener(name, callback) { if (name === 'abort') this.listeners.add(callback) }
  removeEventListener(name, callback) { if (name === 'abort') this.listeners.delete(callback) }
  abort() { if (this.aborted) return; this.aborted = true; for (const callback of [...this.listeners]) callback() }
}
class FakeAbortController { constructor() { this.signal = new FakeSignal() } abort() { this.signal.abort() } }
class FakeAbortSignal {
  static timeout() { return new FakeSignal() }
  static any(signals) {
    const combined = new FakeSignal()
    for (const signal of signals) {
      if (signal.aborted) combined.abort()
      else signal.addEventListener('abort', () => combined.abort(), { once: true })
    }
    return combined
  }
}

async function makeHarness(scenario = {}) {
  const events = [], numericCalls = [], spawnCalls = [], timers = new Map(), moduleCache = new Map()
  let nextTimer = 1, child
  const groupPid = 42000
  const rows = []
  const processFake = {
    platform: 'darwin',
    getuid: () => 501,
    kill(pid, signal) {
      numericCalls.push({ pid, signal }); events.push(`process.kill:${pid}:${signal}`)
      if (signal === 0) {
        if (pid > 0 && rows.some(row => row.pid === pid)) return true
        if (pid < 0 && rows.some(row => row.pgid === -pid)) return true
        const absent = Error('No fake process exists'); absent.code = 'ESRCH'; throw absent
      }
      if (scenario.processSignalFailure) throw Error('Injected positive-PID signal failure')
      if (pid > 0) {
        const index = rows.findIndex(row => row.pid === pid)
        if (index >= 0) rows.splice(index, 1)
      }
    },
  }
  const setTimeoutFake = (callback, milliseconds) => {
    const handle = nextTimer++
    timers.set(handle, callback)
    events.push(`timer:${milliseconds}`)
    queueMicrotask(() => {
      const pending = timers.get(handle)
      if (pending) { timers.delete(handle); events.push(`timeout:${milliseconds}`); pending() }
    })
    return handle
  }
  const clearTimeoutFake = handle => { timers.delete(handle) }
  const snapshotText = () => rows.map(row => `${row.pid} ${row.ppid} ${row.pgid} ${row.uid} ${row.lstart}`).join('\n')
  const execFile = (file, args, options, callback) => {
    const done = typeof options === 'function' ? options : callback
    events.push(`execFile:${file}:${args.join(' ')}`)
    if (scenario.snapshotFailure) {
      const error = Error('Injected snapshot failure')
      queueMicrotask(() => done(error, '', ''))
      return
    }
    queueMicrotask(() => done(null, snapshotText(), ''))
  }
  class FakeChild extends EventEmitter {
    constructor() {
      super(); this.pid = groupPid; this.exitCode = null; this.signalCode = null
      this.stdout = Object.assign(new EventEmitter(), { destroy() { events.push('stdout.destroy') } })
      this.stderr = Object.assign(new EventEmitter(), { destroy() { events.push('stderr.destroy') } })
    }
    finish(code = 0, signal = null) {
      if (this.exitCode !== null || this.signalCode !== null) return
      this.exitCode = code; this.signalCode = signal
      events.push(`child.close:${code}:${signal ?? ''}`)
      const index = rows.findIndex(row => row.pid === this.pid)
      if (index >= 0) rows.splice(index, 1)
      if (scenario.foreignGroup) rows.push({ pid: 43000, ppid: 40000, pgid: groupPid, uid: 501, lstart: 'Fri Oct 31 19:00:00 2026' })
      if (scenario.reuseRootPid) rows.push({ pid: groupPid, ppid: 40000, pgid: groupPid, uid: 501, lstart: 'Fri Oct 31 19:00:00 2026' })
      if (scenario.reuseDescendantAfterRootKill) {
        const descendantIndex = rows.findIndex(row => row.pid === 42001)
        if (descendantIndex >= 0) rows.splice(descendantIndex, 1)
        rows.push({ pid: 42001, ppid: 41000, pgid: 41000, uid: 501, lstart: 'Fri Oct 31 19:01:00 2026' })
      }
      this.emit('close', code, signal)
    }
    kill(signal) {
      events.push(`child.kill:${this.pid}:${signal}`)
      if (scenario.childKillFailure) throw Error('Injected child handle failure')
      if (!scenario.keepRootAlive) this.finish(signal === 'SIGTERM' ? 0 : null, signal === 'SIGTERM' ? null : signal)
      return true
    }
  }
  const spawn = (file, args, options) => {
    events.push(`spawn:${file}`); spawnCalls.push({ file, args, options })
    child = new FakeChild()
    rows.push({ pid: groupPid, ppid: 41000, pgid: groupPid, uid: 501, lstart: 'Fri Oct 31 18:00:00 2026' })
    if (scenario.descendant || scenario.reuseDescendantAfterRootKill) rows.push({ pid: 42001, ppid: groupPid, pgid: groupPid, uid: 501, lstart: 'Fri Oct 31 18:01:00 2026' })
    if (scenario.complete !== false) queueMicrotask(() => child.finish(0, null))
    return child
  }
  const fakeFs = { realpathSync: path => path }
  const fakePath = { basename, dirname, isAbsolute, join, relative, resolve }
  const context = createContext({
    Buffer,
    process: processFake,
    console: { log() {}, error() {} },
    AbortController: FakeAbortController,
    AbortSignal: FakeAbortSignal,
    setTimeout: setTimeoutFake,
    clearTimeout: clearTimeoutFake,
    setInterval: () => { throw Error('Intervals are outside this fake boundary') },
    clearInterval: () => {},
  })
  const synthetic = (identifier, exports) => new SyntheticModule(Object.keys(exports), function() {
    for (const [name, value] of Object.entries(exports)) this.setExport(name, value)
  }, { context, identifier })
  const builtins = {
    'node:child_process': synthetic('node:child_process', { spawn, execFile }),
    'node:fs': synthetic('node:fs', fakeFs),
    'node:path': synthetic('node:path', fakePath),
    'node:util': synthetic('node:util', { promisify }),
  }
  const helperModule = new SourceTextModule(helperSource, { context, identifier: helperPath })
  moduleCache.set(helperPath, helperModule)
  const load = async (specifier, referencingModule) => {
    if (specifier.startsWith('node:')) {
      const module = builtins[specifier]
      if (!module) throw Error(`Blocked builtin import: ${specifier}`)
      return module
    }
    const url = new URL(specifier, pathToFileURL(referencingModule.identifier))
    const identifier = fileURLToPath(url)
    if (identifier !== helperPath) throw Error(`Blocked file import: ${identifier}`)
    return helperModule
  }
  const entry = new SourceTextModule(ownerSource, { context, identifier: ownerPath })
  await entry.link(load)
  await entry.evaluate()
  return { api: entry.namespace, events, numericCalls, spawnCalls, timers, rows, groupPid, child: () => child, launch: spawn }
}

const request = () => ({ stage: 'build', file: '/fake/tool', args: [], cwd: '/fake/work', env: {}, timeout: 5000 })
const makeLease = events => {
  const writer = {
    spawned(pid) { events.push(`writer.spawned:${pid}`) },
    stopped() { events.push('writer.stopped') },
    notStarted() { events.push('writer.notStarted') },
  }
  return {
    workspace: '/fake/work',
    assertCurrent() { events.push('lease.assertCurrent') },
    beginTool(stage) { events.push(`lease.beginTool:${stage}`); return writer },
    release() { events.push('lease.release') },
  }
}

test('a completed owned tool in an empty group succeeds without numeric process calls', async () => {
  const h = await makeHarness()
  const lease = makeLease(h.events)
  const owner = h.api.createUserRaycastBuildToolOwner({ lease, launch: h.launch })
  await owner.run(request())
  await owner.close()
  assert.deepEqual(h.numericCalls, [], 'A completed build child must not receive numeric PID, PGID, or group-0 calls')
  assert.ok(h.events.includes('writer.stopped'))
  assert.ok(h.events.includes('lease.release'))
})

test('a completed root PID or PGID reused by an unowned row is never signaled and keeps custody fenced', async () => {
  const h = await makeHarness({ foreignGroup: true })
  const lease = makeLease(h.events)
  const owner = h.api.createUserRaycastBuildToolOwner({ lease, launch: h.launch })
  await assert.rejects(owner.run(request()))
  await assert.rejects(owner.close())
  assert.deepEqual(h.numericCalls, [], 'A foreign row in a reused group must never receive signals or group-0 probes')
  assert.equal(h.events.includes('writer.stopped'), false, 'Uncertain cleanup must retain the writer custody fence')
  assert.equal(h.events.includes('lease.release'), false, 'Uncertain cleanup must retain the workspace lease')
})
