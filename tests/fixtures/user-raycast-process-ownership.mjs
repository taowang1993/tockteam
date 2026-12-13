import assert from 'node:assert/strict'
import { stripTypeScriptTypes } from 'node:module'
import { readFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { SourceTextModule, SyntheticModule, createContext } from 'node:vm'
import { promisify } from 'node:util'
import test from 'node:test'
import { EventEmitter } from 'node:events'

const repo = fileURLToPath(new URL('../../', import.meta.url))
const helperPath = join(repo, 'scripts/trusted-raycast-process.mjs')
const ownerPath = join(repo, 'src/user-raycast-build-tools.ts')
const bridgePath = join(repo, 'src/user-raycast-process.ts')
const ownerSource = stripTypeScriptTypes(readFileSync(ownerPath, 'utf8'), { mode: 'strip', sourceUrl: ownerPath })
const helperSource = readFileSync(helperPath, 'utf8')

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
  let nextTimer = 1, child, releaseFirstSnapshot, snapshotsBeforeReap
  let malformedSnapshots = scenario.malformedSnapshots ?? 0
  const groupPid = 42000
  const rows = []
  const processFake = {
    platform: scenario.platform ?? 'darwin',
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
        if (index >= 0 && pid === 42001 && scenario.reapAfterSnapshots !== undefined) {
          if (signal === 'SIGKILL') {
            snapshotsBeforeReap = scenario.reapAfterSnapshots
            if (scenario.missingAtKill) throw Object.assign(Error('Signal target disappeared'), { code: 'ESRCH' })
          }
          return true
        }
        if (index >= 0) rows.splice(index, 1)
      }
    },
  }
  const setTimeoutFake = (callback, milliseconds) => {
    const handle = { id: nextTimer++, unref() {} }
    timers.set(handle, callback)
    events.push(`timer:${milliseconds}`)
    queueMicrotask(() => {
      const pending = timers.get(handle)
      if (pending) { timers.delete(handle); events.push(`timeout:${milliseconds}`); pending() }
    })
    return handle
  }
  const clearTimeoutFake = handle => { timers.delete(handle) }
  const snapshotText = () => rows.map(row => `${row.pid} ${row.ppid} ${row.pgid} ${row.uid} ${row.lstart} ${row.sess ?? '0'}`).join('\n')
  const execFile = (file, args, options, callback) => {
    const done = typeof options === 'function' ? options : callback
    events.push(`execFile:${file}:${args.join(' ')}`)
    assert.equal(file, '/bin/ps')
    assert.deepEqual(Array.from(args), ['-A', '-o', processFake.platform === 'linux'
      ? 'pid=,ppid=,pgid=,uid=,lstart=,sid=' : 'pid=,ppid=,pgid=,uid=,lstart=,sess='])
    assert.equal(options.timeout, 1000)
    assert.equal(options.maxBuffer, 2 * 1024 * 1024)
    const query = Object.assign(new EventEmitter(), { exitCode: null, signalCode: null,
      kill(signal) {
        events.push(`query.kill:${signal}`)
        if (scenario.queryKillFailure) throw Error('Injected query handle failure')
        if (!scenario.keepQueryAlive) { this.signalCode = signal; this.emit('close', null, signal) }
      },
    })
    if (scenario.keepQueryAlive) return query
    if (scenario.snapshotFailure) {
      const error = Error('Injected snapshot failure')
      events.push('ps.snapshot:error')
      queueMicrotask(() => { done(error, '', ''); query.exitCode = 1; query.emit('close', 1, null) })
      return query
    }
    const text = snapshotText() + (malformedSnapshots-- > 0 ? '\nincomplete row' : '')
    events.push(rows.length ? 'ps.snapshot:rows' : 'ps.snapshot:empty')
    if (snapshotsBeforeReap !== undefined && --snapshotsBeforeReap === 0) {
      rows.splice(rows.findIndex(row => row.pid === 42001), 1)
      snapshotsBeforeReap = undefined
    }
    const publish = () => { done(null, text, ''); query.exitCode = 0; query.emit('close', 0, null) }
    if (scenario.holdFirstSnapshot && !releaseFirstSnapshot) releaseFirstSnapshot = publish
    else queueMicrotask(publish)
    return query
  }
  class FakeChild extends EventEmitter {
    constructor() {
      super(); this.pid = scenario.spawnFailure ? undefined : groupPid; this.exitCode = null; this.signalCode = null
      this.stdout = Object.assign(new EventEmitter(), { destroy() { events.push('stdout.destroy') } })
      this.stderr = Object.assign(new EventEmitter(), { destroy() { events.push('stderr.destroy') } })
    }
    finish(code = 0, signal = null) {
      if (this.exitCode !== null || this.signalCode !== null) return
      this.exitCode = code; this.signalCode = signal
      events.push(`child.close:${code}:${signal ?? ''}`)
      const index = rows.findIndex(row => row.pid === this.pid)
      if (index >= 0) rows.splice(index, 1)
      if (scenario.foreignGroup) rows.push({ pid: 43000, ppid: 40000, pgid: groupPid, uid: 501, lstart: 'Fri Oct 31 19:00:00 2026', sess: 'd4e5f6' })
      if (scenario.reuseRootPid) rows.push({ pid: groupPid, ppid: 40000, pgid: groupPid, uid: 502, lstart: 'Fri Oct 31 19:00:00 2026', sess: 'd4e5f6' })
      if (scenario.groupChangedAfterRootKill) { const row = rows.find(row => row.pid === 42001); if (row) { row.pgid = 43000; row.sess = 'd4e5f6' } }
      if (scenario.memberBirthUnavailable || scenario.memberKnownReuseOutsideGroup) {
        const row = rows.find(row => row.pid === 42001)
        if (row) {
          row.pgid = 43000; row.sess = 'd4e5f6'
          row.lstart = scenario.memberBirthUnavailable ? '-' : 'Fri Oct 31 19:01:00 2026'
          if (scenario.memberKnownReuseOutsideGroup) { row.uid = 502; row.ppid = 41000 }
        }
      }
      if (scenario.reuseDescendantAfterRootKill) {
        const descendantIndex = rows.findIndex(row => row.pid === 42001)
        if (descendantIndex >= 0) rows.splice(descendantIndex, 1)
        rows.push({ pid: 42001, ppid: 41000, pgid: groupPid, uid: 502, lstart: 'Fri Oct 31 19:01:00 2026', sess: 'd4e5f6' })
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
    if (args && !Array.isArray(args)) { options = args; args = [] }
    events.push(`spawn:${file}`); spawnCalls.push({ file, args, options })
    child = new FakeChild()
    if (scenario.spawnFailure) { queueMicrotask(() => { child.emit('error', Error('Tool was not found')); child.finish(-2) }); return child }
    rows.push({ pid: groupPid, ppid: 41000, pgid: groupPid, uid: 501, lstart: 'Fri Oct 31 18:00:00 2026', sess: 'a1b2c3' })
    if (scenario.descendant || scenario.reuseDescendantAfterRootKill || scenario.groupChangedAfterRootKill || scenario.memberBirthUnavailable || scenario.memberKnownReuseOutsideGroup) rows.push({ pid: 42001, ppid: groupPid, pgid: groupPid, uid: 501, lstart: 'Fri Oct 31 18:01:00 2026', sess: 'a1b2c3' })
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
  const loadFile = identifier => {
    if (moduleCache.has(identifier)) return moduleCache.get(identifier)
    if (identifier !== bridgePath) throw Error(`Blocked file import: ${identifier}`)
    const source = stripTypeScriptTypes(readFileSync(bridgePath).toString('utf8'), { mode: 'strip', sourceUrl: bridgePath })
    const module = new SourceTextModule(source, { context, identifier })
    moduleCache.set(identifier, module)
    return module
  }
  const load = async (specifier, referencingModule) => {
    if (specifier.startsWith('node:')) {
      const module = builtins[specifier]
      if (!module) throw Error(`Blocked builtin import: ${specifier}`)
      return module
    }
    const url = new URL(specifier, pathToFileURL(referencingModule.identifier))
    const identifier = fileURLToPath(url)
    if (identifier === helperPath) return helperModule
    return loadFile(identifier)
  }
  const entry = new SourceTextModule(ownerSource, { context, identifier: ownerPath })
  await entry.link(load)
  await entry.evaluate()
  return { api: entry.namespace, helper: helperModule.namespace, events, numericCalls, spawnCalls, timers, rows, groupPid, child: () => child, launch: spawn,
    releaseFirstSnapshot: () => { assert.equal(typeof releaseFirstSnapshot, 'function'); releaseFirstSnapshot() } }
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
  assert.equal(h.numericCalls.length, 0, 'A completed build child must not receive numeric PID, PGID, or group-0 calls')
  assert.ok(h.events.includes('writer.stopped'))
  assert.ok(h.events.includes('lease.release'))
})

test('a newly registered child cannot adopt descendants from a pre-registration census', async () => {
  const h = await makeHarness({ complete: false, holdFirstSnapshot: true })
  const otherPid = 40000, escapedPid = 42001
  h.rows.push(
    { pid: otherPid, ppid: 1, pgid: otherPid, uid: 501, lstart: 'Fri Oct 31 16:00:00 2026', sess: 'c3' },
    { pid: h.groupPid, ppid: 1, pgid: h.groupPid, uid: 501, lstart: 'Fri Oct 31 17:00:00 2026', sess: 'a1' },
    { pid: escapedPid, ppid: h.groupPid, pgid: escapedPid, uid: 501, lstart: 'Fri Oct 31 17:01:00 2026', sess: 'b2' },
  )
  const other = Object.assign(new EventEmitter(), { pid: otherPid, exitCode: null, signalCode: null,
    kill() { h.rows.splice(h.rows.findIndex(row => row.pid === otherPid), 1); this.exitCode = 0; this.emit('close', 0, null); return true },
  })
  h.helper.trackOwnedChild(other, { detached: true })
  const firstStop = h.helper.stopOwnedChild(other, 0, true)

  // The old root exits while its setsid child survives. A new root then reuses the PID.
  h.rows.splice(h.rows.findIndex(row => row.pid === h.groupPid), 1)
  h.rows.find(row => row.pid === escapedPid).ppid = 1
  const current = h.helper.spawnOwnedChild('/fake/tool', [], { detached: true })
  const currentStop = h.helper.stopOwnedChild(current, 0, true)
  h.releaseFirstSnapshot()
  await Promise.all([firstStop, currentStop])

  assert.deepEqual(h.numericCalls, [], 'A surviving child of the prior root must never inherit signal authority')
  assert.ok(h.rows.some(row => row.pid === escapedPid), 'The earlier root’s escaped child remains untouched')
  assert.equal(h.helper.hasOwnedChildRetired(current, { group: true }), true)
  assert.equal(h.helper.hasOwnedChildRetired(other, { group: true }), true)
})

test('repeated registration preserves the pending cleanup and original launch mode', async () => {
  const h = await makeHarness({ complete: false, holdFirstSnapshot: true })
  const child = h.helper.spawnOwnedChild('/fake/tool', [], { detached: true })
  const stopping = h.helper.stopOwnedChild(child, 0, true)
  assert.equal(h.helper.trackOwnedChild(child, { detached: true }), child)
  assert.throws(() => h.helper.trackOwnedChild(child, { detached: false }), /launch mode does not match/)
  h.releaseFirstSnapshot()
  await stopping

  const beforeStop = h.events.slice(0, h.events.indexOf('child.kill:42000:SIGTERM'))
  assert.equal(beforeStop.filter(event => event.startsWith('execFile:')).length, 1, 'Tracking the same child cannot invalidate its current census')
  assert.deepEqual(h.numericCalls, [])
  assert.equal(h.helper.hasOwnedChildRetired(child, { group: true }), true)
})

test('a completed root PID or PGID reused by an unowned row is never signaled and keeps custody fenced', async () => {
  const h = await makeHarness({ foreignGroup: true, reuseRootPid: true })
  const lease = makeLease(h.events)
  const owner = h.api.createUserRaycastBuildToolOwner({ lease, launch: h.launch })
  await assert.rejects(owner.run(request()))
  await assert.rejects(owner.close())
  assert.equal(h.numericCalls.length, 0, 'A foreign row in a reused group must never receive signals or group-0 probes')
  assert.equal(h.events.includes('writer.stopped'), false, 'Uncertain cleanup must retain the writer custody fence')
  assert.equal(h.events.includes('lease.release'), false, 'Uncertain cleanup must retain the workspace lease')
})

test('Linux observers share one fresh listing after an unreadable process row', async () => {
  const h = await makeHarness({ platform: 'linux', complete: false, descendant: true, malformedSnapshots: 1 })
  const child = h.helper.spawnOwnedChild('/fake/tool', [], { detached: true })
  await Promise.all([h.helper.observeOwnedChild(child), h.helper.observeOwnedChild(child)])
  assert.equal(h.events.filter(event => event.startsWith('execFile:')).length, 2)
  assert.deepEqual(h.numericCalls, [])
  await h.helper.stopOwnedChild(child, 0, true)
  assert.equal(h.helper.hasOwnedChildRetired(child, { group: true }), true)
  assert.deepEqual(h.rows, [])
})

test('a second invalid Linux listing is rejected without using partial ownership data', async () => {
  const h = await makeHarness({ platform: 'linux', complete: false, descendant: true, malformedSnapshots: Infinity })
  const child = h.helper.spawnOwnedChild('/fake/tool', [], { detached: true })
  await assert.rejects(h.helper.observeOwnedChild(child), /Owned child census is invalid/)
  assert.equal(h.events.filter(event => event.startsWith('execFile:')).length, 2)
  await assert.rejects(h.helper.stopOwnedChild(child, 0, true), /Trusted command cleanup did not finish/)
  assert.equal(h.helper.hasOwnedChildRetired(child, { group: true }), false)
  assert.deepEqual(h.numericCalls, [])
})

test('macOS cleanup accepts an unrelated process with a signed nobody UID', async () => {
  const h = await makeHarness({ complete: false, descendant: true })
  const child = h.helper.spawnOwnedChild('/fake/tool', [], { detached: true })
  const nobody = { pid: 43000, ppid: 1, pgid: 43000, uid: -2, lstart: 'Fri Oct 31 17:00:00 2026', sess: 'd4e5f6' }
  h.rows.push(nobody)

  await h.helper.stopOwnedChild(child, 0, true)

  assert.equal(h.helper.hasOwnedChildRetired(child, { group: true }), true)
  assert.deepEqual(h.rows, [nobody])
  assert.ok(h.numericCalls.some(call => call.pid === 42001 && call.signal !== 0))
  assert.equal(h.numericCalls.some(call => call.pid === nobody.pid), false)
})

test('macOS cleanup keeps custody when a nobody process is still in the owned group', async () => {
  const h = await makeHarness({ complete: false })
  const child = h.helper.spawnOwnedChild('/fake/tool', [], { detached: true })
  const nobody = { pid: 43000, ppid: child.pid, pgid: child.pid, uid: -2, lstart: 'Fri Oct 31 18:01:00 2026', sess: 'a1b2c3' }
  h.rows.push(nobody)

  await h.helper.observeOwnedChild(child)
  await assert.rejects(h.helper.stopOwnedChild(child, 0, true), error => {
    assert.match(error.message, /Trusted command cleanup did not finish/)
    assert.deepEqual(Array.from(error.errors, cause => cause.message), ['Trusted command descendants did not stop or their ownership is unknown'])
    return true
  })

  assert.equal(h.helper.hasOwnedChildRetired(child, { group: true }), false)
  assert.deepEqual(h.rows, [nobody])
  assert.deepEqual(h.numericCalls, [])
})

test('canceling a live build stops its root through the retained child handle only', async () => {
  const h = await makeHarness({ complete: false })
  const lease = makeLease(h.events)
  const owner = h.api.createUserRaycastBuildToolOwner({ lease, launch: h.launch })
  const running = owner.run(request())
  await owner.close()
  await assert.rejects(running)
  assert.ok(h.events.some(value => value === 'child.kill:42000:SIGTERM'))
  assert.deepEqual(h.numericCalls, [], 'Live root ownership is represented by its retained child handle')
  assert.ok(h.events.indexOf('child.close:0:') < h.events.indexOf('writer.stopped'))
  assert.ok(h.events.indexOf('writer.stopped') < h.events.indexOf('lease.release'))
})

test('a current birth-matched descendant is stopped and absent before custody is released', async () => {
  const h = await makeHarness({ descendant: true, complete: false })
  const lease = makeLease(h.events)
  const owner = h.api.createUserRaycastBuildToolOwner({ lease, launch: h.launch })
  const running = owner.run(request())
  await owner.close()
  await assert.rejects(running)
  assert.ok(h.numericCalls.some(call => call.pid === 42001 && call.signal !== 0), 'The owned descendant is stopped by its positive PID')
  const closed = h.events.indexOf('child.close:0:')
  const absent = h.events.lastIndexOf('ps.snapshot:empty')
  const stopped = h.events.indexOf('writer.stopped')
  const released = h.events.indexOf('lease.release')
  assert.ok(closed >= 0 && absent > closed && stopped > absent && released > stopped, 'Root close and final absence precede writer and lease release')
})

test('cleanup waits for a signalled descendant to disappear from the process table', async () => {
  const h = await makeHarness({ descendant: true, complete: false, reapAfterSnapshots: 1 })
  const child = h.helper.spawnOwnedChild('/fake/tool', [], { detached: true })
  await h.helper.stopOwnedChild(child, 0, true)
  assert.deepEqual(h.numericCalls.map(call => call.signal), ['SIGTERM', 'SIGKILL'])
  assert.ok(h.events.lastIndexOf('ps.snapshot:empty') > h.events.lastIndexOf('ps.snapshot:rows'))
  assert.equal(h.helper.hasOwnedChildRetired(child, { group: true }), true)
})

test('cleanup retains the group when an already signalled descendant stays visible', async () => {
  const h = await makeHarness({ descendant: true, complete: false, reapAfterSnapshots: Infinity })
  const child = h.helper.spawnOwnedChild('/fake/tool', [], { detached: true })
  await assert.rejects(h.helper.stopOwnedChild(child, 0, true))
  assert.deepEqual(h.numericCalls.map(call => call.signal), ['SIGTERM', 'SIGKILL'])
  assert.equal(h.helper.hasOwnedChildRetired(child, { group: true }), false)
})

test('a failed SIGKILL cannot qualify a later process-table row for the exit wait', async () => {
  const h = await makeHarness({ descendant: true, complete: false, reapAfterSnapshots: 1, missingAtKill: true })
  const child = h.helper.spawnOwnedChild('/fake/tool', [], { detached: true })
  await assert.rejects(h.helper.stopOwnedChild(child, 0, true))
  assert.deepEqual(h.numericCalls.map(call => call.signal), ['SIGTERM', 'SIGKILL'])
  assert.equal(h.events.includes('ps.snapshot:empty'), false)
  assert.equal(h.helper.hasOwnedChildRetired(child, { group: true }), false)
})

test('a descendant PID and UID reused after root stop is not signaled and keeps custody fenced', async () => {
  const h = await makeHarness({ reuseDescendantAfterRootKill: true, complete: false })
  const lease = makeLease(h.events)
  const owner = h.api.createUserRaycastBuildToolOwner({ lease, launch: h.launch })
  const running = owner.run(request())
  await assert.rejects(owner.close())
  await assert.rejects(running)
  assert.equal(h.numericCalls.some(call => call.pid === 42001 && call.signal !== 0), false, 'A stale PID snapshot cannot authorize signaling the reused descendant')
  assert.equal(h.events.includes('writer.stopped'), false)
  assert.equal(h.events.includes('lease.release'), false)
})

test('snapshot, process signal, child stop, and stubborn-close failures retain custody', async () => {
  const snapshot = await makeHarness({ snapshotFailure: true })
  const snapshotLease = makeLease(snapshot.events)
  const snapshotOwner = snapshot.api.createUserRaycastBuildToolOwner({ lease: snapshotLease, launch: snapshot.launch })
  await assert.rejects(snapshotOwner.run(request()))
  await assert.rejects(snapshotOwner.close())
  assert.equal(snapshot.events.includes('writer.stopped'), false)
  assert.equal(snapshot.events.includes('lease.release'), false)

  const signal = await makeHarness({ descendant: true, complete: false, processSignalFailure: true })
  const signalLease = makeLease(signal.events)
  const signalOwner = signal.api.createUserRaycastBuildToolOwner({ lease: signalLease, launch: signal.launch })
  const signalRun = signalOwner.run(request())
  await assert.rejects(signalOwner.close())
  await assert.rejects(signalRun)
  assert.equal(signal.events.includes('writer.stopped'), false)
  assert.equal(signal.events.includes('lease.release'), false)

  const childFailure = await makeHarness({ complete: false, childKillFailure: true })
  const childLease = makeLease(childFailure.events)
  const childOwner = childFailure.api.createUserRaycastBuildToolOwner({ lease: childLease, launch: childFailure.launch })
  const childRun = childOwner.run(request())
  await assert.rejects(childOwner.close())
  await assert.rejects(childRun)
  assert.equal(childFailure.events.includes('writer.stopped'), false)
  assert.equal(childFailure.events.includes('lease.release'), false)

  const stubborn = await makeHarness({ complete: false, keepRootAlive: true })
  const stubbornLease = makeLease(stubborn.events)
  const stubbornOwner = stubborn.api.createUserRaycastBuildToolOwner({ lease: stubbornLease, launch: stubborn.launch })
  const stubbornRun = stubbornOwner.run(request())
  await assert.rejects(stubbornOwner.close())
  await assert.rejects(stubbornRun)
  assert.ok(stubborn.events.some(value => value === 'child.kill:42000:SIGKILL'))
  assert.equal(stubborn.events.includes('writer.stopped'), false)
  assert.equal(stubborn.events.includes('lease.release'), false)
})

test('repeated successful close does not probe or signal a retired root', async () => {
  const h = await makeHarness()
  const lease = makeLease(h.events)
  const owner = h.api.createUserRaycastBuildToolOwner({ lease, launch: h.launch })
  await owner.run(request())
  await owner.close()
  const processInteractions = h.numericCalls.length + h.events.filter(value => value.startsWith('execFile:')).length
  await owner.close()
  assert.equal(h.numericCalls.length + h.events.filter(value => value.startsWith('execFile:')).length, processInteractions)
})


test('a failed registered spawn records no actor and releases its workspace after actual close', async () => {
  const h = await makeHarness({ spawnFailure: true })
  const owner = h.api.createUserRaycastBuildToolOwner({ lease: makeLease(h.events), launch: h.launch })
  await assert.rejects(owner.run(request()))
  await owner.close()
  assert.equal(h.numericCalls.length, 0)
  assert.equal(h.events.some(event => event.startsWith('execFile:')), false)
  assert.ok(h.events.includes('writer.notStarted'))
  assert.ok(h.events.includes('lease.release'))
})

test('the two-argument detached spawn overload preserves ownership', async () => {
  for (const omittedArgs of [false, true]) {
    const h = await makeHarness({ complete: false })
    const child = omittedArgs ? h.helper.spawnOwnedChild('/fake/tool', undefined, { detached: true }) : h.helper.spawnOwnedChild('/fake/tool', { detached: true })
    await h.helper.stopOwnedChild(child, 10, true)
    assert.ok(h.events.includes('child.kill:42000:SIGTERM'))
    assert.equal(h.numericCalls.length, 0)
  }
})

test('a captured descendant changing group and session keeps custody fenced while it survives', async () => {
  const h = await makeHarness({ groupChangedAfterRootKill: true, complete: false })
  const owner = h.api.createUserRaycastBuildToolOwner({ lease: makeLease(h.events), launch: h.launch })
  const running = owner.run(request())
  await assert.rejects(owner.close())
  await assert.rejects(running)
  assert.ok(h.rows.some(row => row.pid === 42001))
  assert.equal(h.events.includes('writer.stopped'), false)
  assert.equal(h.events.includes('lease.release'), false)
})

test('a census deadline retains its actual query slot until close and fences repeated cleanup', async () => {
  for (const queryKillFailure of [false, true]) {
    const h = await makeHarness({ keepQueryAlive: true, queryKillFailure, complete: false })
    const owner = h.api.createUserRaycastBuildToolOwner({ lease: makeLease(h.events), launch: h.launch })
    const running = owner.run(request())
    await assert.rejects(owner.close())
    await assert.rejects(running)
    await assert.rejects(owner.close())
    assert.ok(h.events.includes('child.kill:42000:SIGTERM'), 'The actual build root still stops when the census cannot finish')
    assert.equal(h.events.filter(event => event.startsWith('execFile:')).length, 1, 'An unclosed census must not accumulate replacement query children')
    assert.deepEqual(h.events.filter(event => event.startsWith('query.kill:')), ['query.kill:SIGKILL'])
    assert.equal(h.events.includes('writer.stopped'), false)
    assert.equal(h.events.includes('lease.release'), false)
    assert.equal(h.numericCalls.length, 0)
  }
})

test('a captured PID with unavailable birth outside its original group remains uncertain custody', async () => {
  const h = await makeHarness({ memberBirthUnavailable: true, complete: false })
  const owner = h.api.createUserRaycastBuildToolOwner({ lease: makeLease(h.events), launch: h.launch })
  const running = owner.run(request())
  await assert.rejects(owner.close())
  await assert.rejects(running)
  assert.ok(h.rows.some(row => row.pid === 42001 && row.lstart === '-'))
  assert.equal(h.numericCalls.length, 0, 'Unavailable identity cannot authorize a signal')
  assert.equal(h.events.includes('writer.stopped'), false)
  assert.equal(h.events.includes('lease.release'), false)
})

test('a captured PID reused with a known different birth outside its original group is never adopted', async () => {
  const h = await makeHarness({ memberKnownReuseOutsideGroup: true, complete: false })
  const owner = h.api.createUserRaycastBuildToolOwner({ lease: makeLease(h.events), launch: h.launch })
  const running = owner.run(request())
  await owner.close()
  await assert.rejects(running)
  assert.ok(h.rows.some(row => row.pid === 42001 && row.uid === 502))
  assert.equal(h.numericCalls.length, 0, 'A different lifetime cannot inherit signal authority')
  assert.ok(h.events.includes('writer.stopped'))
  assert.ok(h.events.includes('lease.release'))
})

test('retirement evidence is read-only and requires exact-object close plus successful group cleanup', async () => {
  const h = await makeHarness({ complete: false })
  const child = h.helper.spawnOwnedChild('/fake/tool', [], { detached: true })
  assert.equal(typeof h.helper.hasOwnedChildRetired, 'function')
  const read = group => {
    const interactions = h.events.length + h.numericCalls.length
    const retired = h.helper.hasOwnedChildRetired(child, { group })
    assert.equal(h.events.length + h.numericCalls.length, interactions, 'A receipt read cannot perform cleanup or process queries')
    return retired
  }
  assert.equal(read(false), false)
  child.exitCode = 0
  assert.equal(read(false), false, 'An exit code is not an observed close')
  child.exitCode = null
  child.finish()
  assert.equal(read(false), false, 'Close alone is not successful cleanup')
  await h.helper.stopOwnedChild(child, 0, false)
  assert.equal(read(false), true)
  assert.equal(read(true), false, 'Root-only cleanup cannot claim group retirement')
  await h.helper.stopOwnedChild(child, 0, true)
  assert.equal(read(true), true)
  assert.equal(h.helper.hasOwnedChildRetired({ pid: child.pid, exitCode: 0, signalCode: null, closed: true, stopped: true, groupStopped: true }, { group: true }), false)
  const unreadable = new Proxy({}, { get() { throw Error('An untracked object must not be inspected') } })
  assert.equal(h.helper.hasOwnedChildRetired(unreadable, { group: true }), false)
  assert.equal(read(true), true)
})

test('failed group cleanup never publishes successful retirement evidence after actual root close', async () => {
  const h = await makeHarness({ complete: false, foreignGroup: true })
  const child = h.helper.spawnOwnedChild('/fake/tool', [], { detached: true })
  assert.equal(typeof h.helper.hasOwnedChildRetired, 'function')
  await assert.rejects(h.helper.stopOwnedChild(child, 0, true))
  assert.ok(h.events.some(event => event.startsWith('child.close:')))
  const interactions = h.events.length + h.numericCalls.length
  assert.equal(h.helper.hasOwnedChildRetired(child), false)
  assert.equal(h.helper.hasOwnedChildRetired(child, { group: true }), false)
  assert.equal(h.events.length + h.numericCalls.length, interactions)
})
