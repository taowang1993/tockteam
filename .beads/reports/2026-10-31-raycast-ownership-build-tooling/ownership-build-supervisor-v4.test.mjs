import assert from 'node:assert/strict'
import { createHash as hostHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { SourceTextModule, SyntheticModule, createContext } from 'node:vm'
import test from 'node:test'
import { EventEmitter } from 'node:events'

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const repo = '/Users/taowang/projects/tockteam'
const root = `${repo}/.cache/raycast-controls-build.noindex-fixture`
const driverPath = `${work}/ownership-build-driver.mjs`
const expectedHead = '39545c7a5fa0a2851e38d406a67412a398f9b65d'
const originalPath = process.env.TOCKTEAM_OWNERSHIP_SUPERVISOR_SOURCE ?? join(work, 'ownership-build-supervisor.mjs')
const pinnedSupervisorHash = process.env.TOCKTEAM_OWNERSHIP_SUPERVISOR_SHA ?? '7d7c7ec0114fdf311120b47fd96405503be4aec33d1478dde9d44dc8f11b64cc'
const original = readFileSync(originalPath)
assert.equal(hostHash('sha256').update(original).digest('hex'), pinnedSupervisorHash, 'Supervisor source must match its caller-pinned SHA')
const supervisorSource = original.toString('utf8')
const cleanupSource = readFileSync(`${repo}/scripts/process-cleanup.mjs`, 'utf8')
const custodyModule = join(work, 'ownership-build-process-custody.mjs')
const custodySource = readFileSync(custodyModule, 'utf8')
const sha = value => hostHash('sha256').update(value).digest('hex')

async function makeHarness(scenario) {
  const events = [], signals = [], spawnSpecs = [], intervals = new Set(), files = new Map(), directories = new Map(), links = new Map(), removedPaths = new Set()
  let fdSequence = 70, censusCount = 0, child, childClosed = false, timeoutCensusAt = scenario.censusFailureAt ?? Infinity
  const owner = { dev: 101, ino: 202, uid: 1000, head: expectedHead }
  const rootStat = (dev, ino, mode = 0o40700) => ({ dev, ino, uid: 1000, gid: 1000, mode, isDirectory: () => true, isFile: () => false, isSymbolicLink: () => false })
  const fileStat = (dev, ino, mode = 0o100600) => ({ dev, ino, uid: 1000, gid: 1000, mode, isDirectory: () => false, isFile: () => true, isSymbolicLink: () => false })
  directories.set(root, rootStat(101, 202))
  files.set(join(root, 'owner.json'), { data: JSON.stringify(owner), stat: fileStat(101, 203) })

  const genericStat = path => {
    if (directories.has(path)) return directories.get(path)
    if (files.has(path)) return files.get(path).stat
    if (links.has(path)) return links.get(path).stat
    if (path === '/Users/taowang/projects/tockteam/.cache' || path === '/Users/taowang/projects/tockteam') return rootStat(1, 1)
    return fileStat(90, Math.abs(sha(path).slice(0, 6).split('').reduce((n, ch) => n * 16 + parseInt(ch, 16), 0)) || 1)
  }
  const lstatSync = path => {
    const failure = scenario.lstatFailure?.(path)
    if (failure) throw failure
    if (removedPaths.has(path)) throw Object.assign(Error('ENOENT'), { code: 'ENOENT' })
    if (!files.has(path) && !directories.has(path) && !links.has(path) && path !== root && !path.endsWith('-tmp.noindex-') && !path.includes('-tmp.noindex-')) {
      // Source-input paths are immutable fake regular files; only known temporary paths are created below.
      return genericStat(path)
    }
    return genericStat(path)
  }
  const dirEntries = new Map()
  const registerFile = (path, data, stat = fileStat(1, ++fdSequence)) => files.set(path, { data, stat })
  const mkdirSync = (path, options = {}) => {
    if (directories.has(path) || files.has(path)) throw Object.assign(Error('EEXIST'), { code: 'EEXIST' })
    const stat = rootStat(300, ++fdSequence, 0o40700)
    directories.set(path, stat); dirEntries.set(path, new Set())
    if (scenario.unknownTemp) {
      const unknown = join(path, 'foreign.keep')
      registerFile(unknown, 'preserve me')
      dirEntries.get(path).add('foreign.keep')
    }
    events.push(`mkdir:${path}`)
  }
  const writeFileSync = (path, data, options = {}) => {
    if (options.flag === 'wx' && (files.has(path) || directories.has(path) || links.has(path))) throw Object.assign(Error('EEXIST'), { code: 'EEXIST' })
    const parentPath = dirname(path)
    if (!directories.has(parentPath)) directories.set(parentPath, rootStat(300, ++fdSequence))
    registerFile(path, String(data), fileStat(300, ++fdSequence, 0o100600))
    const entries = dirEntries.get(parentPath) ?? new Set(); entries.add(path.slice(parentPath.length + 1)); dirEntries.set(parentPath, entries)
    events.push(`write:${path}`)
  }
  const readFileSync = (path, encoding) => {
    const failure = scenario.readFailure?.(path)
    if (failure) throw failure
    const found = files.get(path)
    if (found) return encoding ? String(found.data) : Buffer.from(String(found.data))
    if (directories.has(path)) throw Object.assign(Error('EISDIR'), { code: 'EISDIR' })
    throw Object.assign(Error(`ENOENT ${path}`), { code: 'ENOENT' })
  }
  const readdirSync = path => {
    if (!directories.has(path)) throw Object.assign(Error('ENOENT'), { code: 'ENOENT' })
    const values = new Set(dirEntries.get(path) ?? [])
    for (const candidate of [...directories.keys(), ...files.keys(), ...links.keys()]) {
      if (dirname(candidate) === path) values.add(candidate.slice(path.length + 1))
    }
    return [...values]
  }
  const rmdirSync = path => {
    if (readdirSync(path).length) throw Object.assign(Error('ENOTEMPTY'), { code: 'ENOTEMPTY' })
    directories.delete(path); dirEntries.delete(path); removedPaths.add(path); events.push(`rmdir:${path}`)
  }
  const chmodSync = (path, mode) => { const stat = genericStat(path); stat.mode = (stat.mode & ~0o777) | mode }
  const chownSync = (path, uid, gid) => { const stat = genericStat(path); stat.uid = uid; stat.gid = gid }
  const readlinkSync = path => links.get(path)?.target ?? (() => { throw Error('not a symlink') })()
  const realpathSync = path => path
  const openSync = (path, _flags, mode) => { registerFile(path, '', fileStat(300, ++fdSequence, 0o100600 | mode)); const fd = ++fdSequence; files.set(`fd:${fd}`, { data: path, stat: fileStat(300, fd, 0o100600 | mode) }); return fd }
  const fstatSync = fd => files.get(`fd:${fd}`)?.stat ?? fileStat(300, fd, 0o100600)
  const closeSync = fd => { if (scenario.closeFailure) throw Error('fake close failure'); files.delete(`fd:${fd}`); events.push(`closefd:${fd}`) }
  const existsSync = path => files.has(path) || directories.has(path) || links.has(path)

  const processRows = []
  const row = (pid, parent, group, birth, command, options = {}) => ({ pid, parent, group, uid: options.uid ?? 1000, birth, session: options.session ?? 'abc123', command })
  const nodePath = `${repo}/.stage/node-runtime/bin/node`
  const rootRow = row(42000, 41000, 42000, 'Mon Oct 31 17:00:00 2026', `${nodePath} ${driverPath} before`)
  const descendant = row(42001, 42000, 42000, 'Mon Oct 31 17:00:01 2026', '/fake/descendant --owned')
  processRows.push(rootRow)
  if (scenario.descendant) processRows.push(descendant)
  if (scenario.bulkDescendants) {
    for (let index = 0; index < scenario.bulkDescendants; index++) processRows.push(row(42100 + index, 42000, 42000, `Mon Oct 31 17:01:${String(index % 60).padStart(2, '0')} 2026`, `/fake/bulk-descendant-${index}`))
  }
  const censusText = args => {
    censusCount++
    events.push(`census:${censusCount}`)
    if (censusCount === timeoutCensusAt) throw Error('fake census failure')
    if (scenario.reuseDescendantAfterSnapshot && censusCount === 4) {
      processRows.splice(0, processRows.length, ...processRows.filter(value => value.pid !== 42001))
      processRows.push(row(42001, 9001, 9001, 'Tue Nov 01 17:00:01 2026', '/fake/unrelated --reused-after-snapshot'))
    }
    const extended = args.join(' ').includes('uid=') || args.join(' ').includes('sess=')
    return processRows.map(value => extended
      ? `${value.pid} ${value.parent} ${value.group} ${value.uid} ${value.birth} ${value.session} ${value.command}`
      : `${value.pid} ${value.parent} ${value.group} ${value.birth} ${value.command}`).join('\n')
  }
  const execFileSync = (file, args) => {
    if (file === '/bin/ps') return censusText(args)
    if (file === 'git' && args[0] === 'rev-parse') return expectedHead
    if (file === 'git' && (args[0] === 'status' || args[0] === 'diff')) return ''
    if (file === 'git' && args[0] === 'ls-files') {
      assert.ok(args.includes('tests'), 'test root is included in tracked input inventory')
      return 'tests/user-raycast-build-storage-widget.test.ts\0'
    }
    throw Error(`unexpected execFileSync: ${file} ${args.join(' ')}`)
  }
  const execFile = (file, args, options, callback) => {
    const cb = typeof options === 'function' ? options : callback
    if (file === '/usr/bin/pgrep') {
      queueMicrotask(() => cb(Object.assign(Error('no process group match'), { code: 1, killed: false, signal: null }), '', ''))
      return
    }
    queueMicrotask(() => cb(Error(`unexpected execFile ${file}`)))
  }
  const processFake = {
    env: { HOME: '/fake/home', TOCKTEAM_CONTROLS_BUILD_ROOT: root }, argv: ['node', join(work, 'controls-build-supervisor-before-cleanup.mjs'), 'before'],
    platform: 'darwin', version: 'v24.20.0', execPath: nodePath, pid: 41000,
    getuid: () => 1000, getgid: () => 1000, chdir: path => { assert.equal(path, repo) },
    once: (name, fn) => { events.push(`process.once:${name}`); signalHandlers.set(name, fn) },
    removeListener: name => signalHandlers.delete(name),
    kill: (pid, signal) => {
      events.push(`process.kill:${pid}:${signal}`); signals.push({ pid, signal })
      if (scenario.throwSignal) throw Error('fake process signal failure')
      const index = processRows.findIndex(value => value.pid === pid)
      if (index >= 0) processRows.splice(index, 1)
      if (scenario.rootCloseDuringDescendantBatch && pid === 42001 && !childClosed) closeOwnedChild('SIGTERM')
    },
  }
  const signalHandlers = new Map()
  const fakeTimers = {
    setTimeout: (callback, milliseconds) => {
      const handle = { unref() {} }
      events.push(`timer:${milliseconds}`)
      queueMicrotask(() => { events.push(`timeout:${milliseconds}`); callback() })
      return handle
    },
    clearTimeout: () => {},
    setInterval: (_callback, milliseconds) => { const handle = { milliseconds }; intervals.add(handle); return handle },
    clearInterval: handle => intervals.delete(handle),
  }

  class Child extends EventEmitter {
    constructor() { super(); this.pid = 42000; this.exitCode = null; this.signalCode = null; this.stdout = null; this.stderr = null; this.spawnargs = [] }
    kill(signal = 'SIGTERM') {
      events.push(`child.kill:${this.pid}:${signal}`)
      if (scenario.failChildClose) return true
      if (!childClosed) closeOwnedChild(signal)
      return true
    }
  }
  const closeOwnedChild = signal => {
    childClosed = true; child.exitCode = signal === 'SIGTERM' ? 0 : null; child.signalCode = signal === 'SIGTERM' ? null : signal
    events.push(`child.close:${signal}`)
    processRows.splice(0, processRows.length, ...processRows.filter(value => value.pid !== 42000))
    if (scenario.rebirthRoot) processRows.push(row(42000, 9000, 42000, 'Tue Nov 01 17:00:00 2026', '/fake/unrelated --reused-root-pid'))
    if (scenario.rebirthSameBirthRoot) processRows.push(row(42000, 9000, 9001, 'Mon Oct 31 17:00:00 2026', '/fake/unrelated --same-second-root-reuse', { uid: 2000, session: 'def456' }))
    if (scenario.reuseDescendant) {
      processRows.splice(0, processRows.length, ...processRows.filter(value => value.pid !== 42001))
      processRows.push(row(42001, 9001, 9001, 'Tue Nov 01 17:00:01 2026', '/fake/unrelated --reused-descendant-pid'))
    }
    if (scenario.changedDescendantIdentity) {
      processRows.splice(0, processRows.length, ...processRows.filter(value => value.pid !== 42001))
      processRows.push(row(42001, 9001, 42000, 'Mon Oct 31 17:00:01 2026', '/fake/unrelated --same-birth-changed-ancestry-session', { session: 'def456' }))
    }
    if (scenario.unknownDescendantBirth) {
      processRows.splice(0, processRows.length, ...processRows.filter(value => value.pid !== 42001))
      processRows.push(row(42001, 1, 42000, '-', '/fake/orphan --unknown-birth'))
    }
    if (scenario.orphanDescendant) {
      const orphan = processRows.find(value => value.pid === 42001)
      if (orphan) orphan.parent = 1
    }
    if (scenario.unownedGroup) processRows.push(row(42002, 9002, 42000, 'Tue Nov 01 17:00:02 2026', '/fake/unrelated --unobserved-group-member'))
    child.emit('close', child.exitCode, child.signalCode)
  }
  const spawn = (file, args, options) => {
    spawnSpecs.push({ file, args: [...args], options })
    child = new Child(); child.spawnargs = [file, ...args]
    return child
  }

  const context = createContext({
    process: processFake, Buffer, console: { log: (...args) => events.push(`console:${args.join(' ')}`) },
    Date, URL, AbortController, AggregateError, setTimeout: fakeTimers.setTimeout, clearTimeout: fakeTimers.clearTimeout,
    setInterval: fakeTimers.setInterval, clearInterval: fakeTimers.clearInterval,
  })
  const synthetic = (identifier, exports) => new SyntheticModule(Object.keys(exports), function() {
    for (const [name, value] of Object.entries(exports)) this.setExport(name, value)
  }, { context, identifier })
  const createHash = () => {
    let digest = ''
    return { update(data) { digest = data?.digest ?? sha(Buffer.isBuffer(data) ? data : Buffer.from(String(data))); return this }, digest: () => digest }
  }
  const pathExports = await import('node:path')
  const utilExports = await import('node:util')
  const builtins = {
    'node:assert/strict': synthetic('node:assert/strict', { default: assert }),
    'node:crypto': synthetic('node:crypto', { createHash }),
    'node:child_process': synthetic('node:child_process', { execFileSync, execFile, spawn }),
    'node:fs': synthetic('node:fs', { closeSync, existsSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, realpathSync, rmdirSync, writeFileSync, chownSync, chmodSync, readlinkSync }),
    'node:path': synthetic('node:path', { basename: pathExports.basename, dirname: pathExports.dirname, isAbsolute: pathExports.isAbsolute, join: pathExports.join, relative: pathExports.relative, resolve: pathExports.resolve }),
    'node:url': synthetic('node:url', { pathToFileURL: url => new URL(`file://${url}`) }),
    'node:util': synthetic('node:util', { promisify: utilExports.promisify }),
  }
  const proofModule = '/Users/taowang/projects/tockteam/scripts/tocktutor-main-display-proof.mjs'
  const cleanupModule = '/Users/taowang/projects/tockteam/scripts/process-cleanup.mjs'
  const moduleCache = new Map()
  const proofStub = synthetic(proofModule, {
    collectMainDisplayProcesses(rows, observed) {
      const ownedPids = new Set(rows.filter(value => observed.has(`${value.pid}:${value.birth}`)).map(value => value.pid))
      let changed = true
      while (changed) { changed = false; for (const value of rows) if (ownedPids.has(value.parent) && !ownedPids.has(value.pid)) { ownedPids.add(value.pid); changed = true } }
      for (const value of rows) if (ownedPids.has(value.pid)) observed.set(`${value.pid}:${value.birth}`, value)
      return rows.filter(value => observed.has(`${value.pid}:${value.birth}`))
    },
    async superviseMainDisplayCapture({ capture, inspect, stop }) {
      inspect()
      const captured = Promise.resolve().then(() => capture(new AbortController().signal))
      if (scenario.naturallyClosed || scenario.rebirthRoot || scenario.reuseDescendant || scenario.rebirthSameBirthRoot
        || scenario.changedDescendantIdentity || scenario.unknownDescendantBirth || scenario.orphanDescendant) {
        closeOwnedChild('SIGTERM')
        await captured
        await stop()
        return { code: 0, signal: null }
      }
      try {
        await stop()
        await captured
        return { code: 0, signal: null }
      } catch (error) {
        events.push(`supervisor.stop-failed:${error.message}`)
        return { code: 1, signal: null }
      }
    },
  })
  moduleCache.set(proofModule, proofStub)
  const loadModule = async identifier => {
    if (moduleCache.has(identifier)) return moduleCache.get(identifier)
    const source = identifier === custodyModule ? custodySource : identifier === cleanupModule ? cleanupSource : identifier === originalPath ? supervisorSource : undefined
    if (source === undefined) throw Error(`blocked VM import: ${identifier}`)
    const mod = new SourceTextModule(source, { context, identifier })
    moduleCache.set(identifier, mod)
    return mod
  }
  const entry = await loadModule(originalPath)
  await entry.link(async (specifier, referencingModule) => {
    if (specifier.startsWith('node:')) {
      const loaded = builtins[specifier]
      if (!loaded) throw Error(`blocked builtin: ${specifier}`)
      return loaded
    }
    if (specifier === './ownership-build-process-custody.mjs') return loadModule(custodyModule)
    if (specifier === proofModule || specifier === cleanupModule) return loadModule(specifier)
    throw Error(`blocked import from ${referencingModule.identifier}: ${specifier}`)
  })
  let evaluationError
  try { await entry.evaluate() } catch (error) { evaluationError = error }
  const resultPath = join(root, 'before-result.json')
  const result = files.has(resultPath) ? JSON.parse(String(files.get(resultPath).data)) : undefined
  return { events, signals, spawnSpecs, files, directories, links, result, evaluationError, child: () => child, processRows, intervals, root, sourcePath: originalPath, censusCount: () => censusCount }
}

test('a naturally closed root with no new group rows is never signaled', async () => {
  const h = await makeHarness({ naturallyClosed: true })
  assert.equal(h.evaluationError, undefined)
  assert.deepEqual(h.signals, [], 'A retired root must not be signaled')
  assert.equal(h.result?.cleanupPassed, true, JSON.stringify(h.result))
})

test('a reused root PID in the old PGID is unowned and prevents cleanup success', async () => {
  const h = await makeHarness({ rebirthRoot: true, unknownTemp: true })
  assert.equal(h.evaluationError, undefined)
  assert.deepEqual(h.signals, [], 'Neither the reused PID nor its reused PGID may be signaled')
  assert.equal(h.result?.cleanupPassed, false)
  assert.ok(h.result?.unownedGroupMatches?.some(value => value.pid === 42000))
  assert.ok(h.result?.tmp && h.files.has(join(h.result.tmp, 'foreign.keep')))
})

test('a same-second root PID/birth reuse with changed UID, group, session and parent is fenced', async () => {
  const h = await makeHarness({ rebirthSameBirthRoot: true })
  assert.equal(h.evaluationError, undefined)
  assert.deepEqual(h.signals, [], 'A same-birth root PID with changed ownership identity is never signaled')
  assert.equal(h.result?.cleanupPassed, false, JSON.stringify(h.result))
  assert.equal(h.result?.tmpCleanup?.removed, false)
  assert.ok(h.result?.tmp && h.directories.has(h.result.tmp))
})

test('a live owned root is stopped only through its retained ChildProcess handle', async () => {
  const h = await makeHarness({})
  assert.equal(h.evaluationError, undefined)
  assert.ok(h.events.some(value => value === 'child.kill:42000:SIGTERM'))
  assert.deepEqual(h.signals, [], 'The live root PID/PGID must not be signaled numerically')
  assert.equal(h.result?.cleanupPassed, true, JSON.stringify(h.result))
})

test('a reused descendant PID with a different birth identity remains untouched', async () => {
  const h = await makeHarness({ descendant: true, reuseDescendant: true })
  assert.equal(h.evaluationError, undefined)
  assert.equal(h.signals.some(value => value.pid === 42001), false)
  assert.equal(h.result?.cleanupPassed, true, JSON.stringify(h.result))
})

test('a same-birth descendant with changed ancestry and session is fenced and preserved', async () => {
  const h = await makeHarness({ descendant: true, changedDescendantIdentity: true })
  assert.equal(h.evaluationError, undefined)
  assert.equal(h.signals.some(value => value.pid === 42001), false)
  assert.equal(h.result?.cleanupPassed, false, JSON.stringify(h.result))
  assert.equal(h.result?.tmpCleanup?.removed, false)
  assert.ok(h.result?.tmp && h.directories.has(h.result.tmp))
})

test('an observed PID with unknown birth identity is fenced and never signaled', async () => {
  const h = await makeHarness({ descendant: true, unknownDescendantBirth: true })
  assert.equal(h.evaluationError, undefined)
  assert.equal(h.signals.some(value => value.pid === 42001), false)
  assert.equal(h.result?.cleanupPassed, false, JSON.stringify(h.result))
  assert.ok(h.result?.tmp && h.directories.has(h.result.tmp))
})

test('a live same-group descendant orphaned after root close is not adopted or signaled', async () => {
  const h = await makeHarness({ descendant: true, orphanDescendant: true })
  assert.equal(h.evaluationError, undefined)
  assert.equal(h.signals.some(value => value.pid === 42001), false)
  assert.equal(h.result?.cleanupPassed, false, JSON.stringify(h.result))
  assert.equal(h.result?.tmpCleanup?.removed, false)
  assert.ok(h.result?.tmp && h.directories.has(h.result.tmp))
})

test('a descendant replaced after the ownership snapshot is not signaled by stale PID', async () => {
  const h = await makeHarness({ descendant: true, reuseDescendantAfterSnapshot: true })
  assert.equal(h.evaluationError, undefined)
  assert.equal(h.signals.some(value => value.pid === 42001), false)
  assert.equal(h.result?.cleanupPassed, true, JSON.stringify(h.result))
})

test('a birth-matched descendant is stopped and reaches verified cleanup', async () => {
  const h = await makeHarness({ descendant: true })
  assert.equal(h.evaluationError, undefined)
  const descendantSignal = h.events.findIndex(value => value === 'process.kill:42001:SIGTERM')
  const rootHandleStop = h.events.findIndex(value => value === 'child.kill:42000:SIGTERM')
  assert.ok(descendantSignal >= 0)
  assert.ok(rootHandleStop > descendantSignal, 'Live ancestry descendants are stopped before the retained root handle')
  assert.equal(h.result?.cleanupPassed, true, JSON.stringify(h.result))
})

test('a current observed descendant is cleaned before waiting for root close timeout', async () => {
  const h = await makeHarness({ descendant: true, failChildClose: true })
  const descendantSignal = h.events.findIndex(value => value === 'process.kill:42001:SIGTERM')
  const rootCloseTimeout = h.events.findIndex(value => value === 'timeout:5000')
  assert.ok(descendantSignal >= 0, 'The current birth-matched descendant receives a positive-PID signal')
  assert.ok(rootCloseTimeout < 0 || descendantSignal < rootCloseTimeout, 'Descendants are handled before awaiting the close timeout')
})

test('root close during a descendant signal batch prevents later numeric signals', async () => {
  const h = await makeHarness({ descendant: true, bulkDescendants: 2, rootCloseDuringDescendantBatch: true, failChildClose: true })
  assert.equal(h.evaluationError, undefined)
  const closeAt = h.events.findIndex(value => value.startsWith('child.close:'))
  assert.ok(closeAt >= 0)
  assert.equal(h.events.slice(closeAt + 1).some(value => value.startsWith('process.kill:')), false)
  assert.equal(h.signals.length, 1)
  assert.equal(h.result?.cleanupPassed, false, JSON.stringify(h.result))
  assert.ok(h.result?.tmp && h.directories.has(h.result.tmp))
})

test('process census count stays bounded as the owned descendant set grows', async () => {
  const descendants = 40
  const h = await makeHarness({ bulkDescendants: descendants })
  assert.equal(h.evaluationError, undefined)
  assert.ok(h.censusCount() <= 20, `Expected bounded census batches; observed ${h.censusCount()} for ${descendants} descendants`)
  assert.equal(h.signals.filter(value => value.pid !== 42000).length, descendants)
  const firstDescendantSignal = h.events.findIndex(value => value.startsWith('process.kill:'))
  const rootHandleStop = h.events.findIndex(value => value.startsWith('child.kill:'))
  assert.ok(firstDescendantSignal >= 0 && rootHandleStop > firstDescendantSignal)
})

test('an unobserved same-group row is reported as unowned and prevents cleanup success', async () => {
  const h = await makeHarness({ unownedGroup: true, unknownTemp: true })
  assert.equal(h.result?.cleanupPassed, false)
  assert.ok(h.result?.unownedGroupMatches?.some(value => value.pid === 42002))
  assert.ok(h.result?.tmp && h.files.has(join(h.result.tmp, 'foreign.keep')))
})

test('stop, census, and close failures fail the receipt and preserve unknown temp contents', async () => {
  const stopFailure = await makeHarness({ failChildClose: true, unknownTemp: true })
  assert.equal(stopFailure.result?.cleanupPassed, false)
  assert.equal(stopFailure.result?.tmpCleanup?.removed, false)
  assert.ok(stopFailure.events.some(value => value === 'child.kill:42000:SIGKILL'), 'A stubborn live root receives bounded SIGKILL escalation through its handle')
  const temp = stopFailure.result?.tmp
  assert.ok(temp && stopFailure.files.has(join(temp, 'foreign.keep')))

  const signalFailure = await makeHarness({ descendant: true, throwSignal: true, unknownTemp: true })
  assert.equal(signalFailure.result?.cleanupPassed, false)
  assert.equal(signalFailure.result?.tmpCleanup?.removed, false)
  assert.ok(signalFailure.result?.failures?.length)
  assert.ok(signalFailure.files.has(join(signalFailure.result.tmp, 'foreign.keep')))

  const censusFailure = await makeHarness({ censusFailureAt: 4, unknownTemp: true })
  assert.equal(censusFailure.result?.cleanupPassed, false)
  assert.ok(censusFailure.result?.failures?.length)
  assert.ok(censusFailure.files.has(join(censusFailure.result.tmp, 'foreign.keep')))

  const closeFailure = await makeHarness({ closeFailure: true, unknownTemp: true })
  assert.equal(closeFailure.result?.cleanupPassed, false)
  assert.ok(closeFailure.result?.failures?.length)
  assert.ok(closeFailure.files.has(join(closeFailure.result.tmp, 'foreign.keep')))
})


test('a failed next census cannot reuse an earlier descendant signal batch', async () => {
  const h = await makeHarness({ descendant: true, failChildClose: true, censusFailureAt: 5 })
  assert.equal(h.evaluationError, undefined)
  assert.equal(h.signals.filter(value => value.pid === 42001).length, 1, 'A failed retry snapshot grants no signal authority from its earlier batch')
  assert.equal(h.result?.cleanupPassed, false)
  assert.equal(h.result?.tmpCleanup?.removed, false)
})
