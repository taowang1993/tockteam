import assert from 'node:assert/strict'
import { createHash as hostHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SourceTextModule, SyntheticModule, createContext } from 'node:vm'
import { gunzipSync as hostGunzip } from 'node:zlib'
import test from 'node:test'
import { EventEmitter } from 'node:events'

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const repo = '/Users/taowang/projects/tockteam'
const root = `${repo}/.cache/raycast-controls-build.noindex-fixture`
const archivePath = `${work}/controls-build-baseline.json.gz`
const driverPath = `${work}/controls-build-driver.mjs`
const nodePath = `${repo}/.stage/node-runtime/bin/node`
const pinnedNodeHash = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const pinnedArchiveHash = '920d8a1ea11b45c951bfed35c311da3e4e1445952eff70ed0b5aaf4f9053e168'
const expectedHead = 'd229959ee2227cfeeefdb4339a98127fc86bb307'
const originalPath = process.env.TOCKTEAM_CONTROLS_SUPERVISOR_SOURCE ?? join(work, 'controls-build-supervisor-before-cleanup.mjs')
const pinnedSupervisorHash = process.env.TOCKTEAM_CONTROLS_SUPERVISOR_SHA ?? 'a12fd01ab8079a72374501242aee3cd38b15f65035e4f892d6a3b2af17eaef47'
const original = readFileSync(originalPath)
assert.equal(hostHash('sha256').update(original).digest('hex'), pinnedSupervisorHash, 'Supervisor source must match its caller-pinned SHA')
const supervisorSource = original.toString('utf8')
const cleanupSource = readFileSync(`${repo}/scripts/process-cleanup.mjs`, 'utf8')
const baselineBytes = readFileSync(archivePath)
assert.equal(hostHash('sha256').update(baselineBytes).digest('hex'), pinnedArchiveHash)
const baseline = JSON.parse(hostGunzip(baselineBytes).toString('utf8'))
assert.equal(baseline.head, expectedHead)

const sha = value => hostHash('sha256').update(value).digest('hex')
const clone = value => JSON.parse(JSON.stringify(value))

class FakeBytes {
  constructor(text, { path = '', length, digest } = {}) {
    this.text = text
    this.path = path
    this.length = length ?? Buffer.byteLength(text)
    this.digest = digest
  }
  toString(encoding = 'utf8') { return encoding === 'utf8' ? this.text : this.text }
}

async function makeHarness(scenario) {
  const events = [], signals = [], spawnSpecs = [], intervals = new Set(), files = new Map(), directories = new Map(), links = new Map(), removedPaths = new Set()
  let fdSequence = 70, censusCount = 0, child, childClosed = false, timeoutCensusAt = scenario.censusFailureAt ?? Infinity
  const packageInfo = '0.1.2-rc.1'
  const owner = { dev: 101, ino: 202, uid: 1000, head: expectedHead }
  const rootStat = (dev, ino, mode = 0o40700) => ({ dev, ino, uid: 1000, gid: 1000, mode, isDirectory: () => true, isFile: () => false, isSymbolicLink: () => false })
  const fileStat = (dev, ino, mode = 0o100600) => ({ dev, ino, uid: 1000, gid: 1000, mode, isDirectory: () => false, isFile: () => true, isSymbolicLink: () => false })
  directories.set(root, rootStat(101, 202))
  files.set(join(root, 'owner.json'), { data: JSON.stringify(owner), stat: fileStat(101, 203) })
  files.set(archivePath, { data: new FakeBytes('', { path: archivePath, length: baselineBytes.length, digest: pinnedArchiveHash }), stat: fileStat(1, 2) })
  files.set(nodePath, { data: new FakeBytes('', { path: nodePath, length: 121_911_744, digest: pinnedNodeHash }), stat: fileStat(5, 6) })
  files.set(join(repo, 'dsh-source.json'), { data: JSON.stringify({ source: 'npm', version: '0.1.2-rc.1', packageManager: 'pnpm@11.20.0', integrity: 'sha512-fixture' }), stat: fileStat(7, 8) })
  files.set(join(repo, '.stage/dsh-runtime/.tockteam-dsh-source'), { data: 'npm:0.1.2-rc.1:sha512-fixture\n', stat: fileStat(7, 9) })
  files.set(join(repo, '.stage/dsh-runtime/package.json'), { data: JSON.stringify({ version: '0.1.2-rc.1' }), stat: fileStat(7, 10) })
  files.set(join(repo, 'node_modules/typescript/package.json'), { data: JSON.stringify({ version: '6.0.3' }), stat: fileStat(7, 11) })
  files.set(join(repo, '.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/compatibility-ledger.json'), { data: JSON.stringify({ sourcePins: [] }), stat: fileStat(8, 1) })

  const addTree = (base, entries) => {
    directories.set(base, rootStat(20, base === 'dist' ? 30 : 40))
    for (const entry of entries) {
      const path = join(repo, base, entry.path)
      if (entry.directory) directories.set(path, { ...rootStat(20, (entry.mode & 0xffff) || 0o40700), mode: entry.mode })
      else if (Object.hasOwn(entry, 'symlink')) links.set(path, { target: entry.symlink, stat: { dev: 20, ino: 80, uid: 1000, gid: 1000, mode: entry.mode, isDirectory: () => false, isFile: () => false, isSymbolicLink: () => true } })
      else files.set(path, { data: new FakeBytes('', { path, length: entry.bytes, digest: entry.sha256 }), stat: { ...fileStat(20, 81, entry.mode), mode: entry.mode } })
    }
  }
  addTree('dist', baseline.dist)
  addTree('.stage', baseline.stage)
  directories.set(join(repo, 'dist'), rootStat(20, 30))
  directories.set(join(repo, '.stage'), rootStat(20, 40))
  directories.set(join(repo, '.stage/dsh-runtime'), rootStat(7, 12))
  directories.set(join(repo, '.stage/dsh-runtime/lib'), rootStat(7, 13))
  files.set(join(repo, '.stage/dsh-runtime/lib/bin.js'), { data: 'fixture', stat: fileStat(7, 14) })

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
    if (path === archivePath) return files.get(path).data
    if (path === join(repo, '.stage/dsh-runtime/lib/bin.js')) return 'fixture'
    const found = files.get(path)
    if (found) return encoding ? String(found.data instanceof FakeBytes ? found.data.toString(encoding) : found.data) : found.data instanceof FakeBytes ? found.data : new FakeBytes(String(found.data), { path })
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
  const row = (pid, parent, group, birth, command) => ({ pid, parent, group, birth, command })
  const rootRow = row(42000, 41000, 42000, 'Mon Oct 31 17:00:00 2026', `${nodePath} ${driverPath} before`)
  const descendant = row(42001, 42000, 42000, 'Mon Oct 31 17:00:01 2026', '/fake/descendant --owned')
  processRows.push(rootRow)
  if (scenario.descendant) processRows.push(descendant)
  const censusText = () => {
    censusCount++
    events.push(`census:${censusCount}`)
    if (censusCount === timeoutCensusAt) throw Error('fake census failure')
    return processRows.map(value => `${value.pid} ${value.parent} ${value.group} ${value.birth} ${value.command}`).join('\n')
  }
  const execFileSync = (file, args) => {
    if (file === '/bin/ps') return censusText()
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
  const unlink = path => { const parentPath = dirname(path); files.delete(path); const set = dirEntries.get(parentPath); set?.delete(path.slice(parentPath.length + 1)) }
  const closeOwnedChild = signal => {
    childClosed = true; child.exitCode = signal === 'SIGTERM' ? 0 : null; child.signalCode = signal === 'SIGTERM' ? null : signal
    events.push(`child.close:${signal}`)
    processRows.splice(0, processRows.length, ...processRows.filter(value => value.pid !== 42000))
    if (scenario.rebirthRoot) processRows.push(row(42000, 9000, 42000, 'Tue Nov 01 17:00:00 2026', '/fake/unrelated --reused-root-pid'))
    if (scenario.reuseDescendant) {
      processRows.splice(0, processRows.length, ...processRows.filter(value => value.pid !== 42001))
      processRows.push(row(42001, 9001, 9001, 'Tue Nov 01 17:00:01 2026', '/fake/unrelated --reused-descendant-pid'))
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
  const gunzipSync = bytes => {
    assert.equal(bytes.path, archivePath)
    return Buffer.from(JSON.stringify(baseline))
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
    'node:zlib': synthetic('node:zlib', { gunzipSync }),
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
      if (scenario.naturallyClosed || scenario.rebirthRoot || scenario.reuseDescendant) {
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
    const source = identifier === cleanupModule ? cleanupSource : identifier === originalPath ? supervisorSource : undefined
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
    if (specifier === proofModule || specifier === cleanupModule) return loadModule(specifier)
    throw Error(`blocked import from ${referencingModule.identifier}: ${specifier}`)
  })
  let evaluationError
  try { await entry.evaluate() } catch (error) { evaluationError = error }
  const resultPath = join(root, 'before-result.json')
  const result = files.has(resultPath) ? JSON.parse(String(files.get(resultPath).data)) : undefined
  return { events, signals, spawnSpecs, files, directories, links, result, evaluationError, child: () => child, processRows, intervals, root, baseline, sourcePath: originalPath }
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

test('a current observed descendant is cleaned before waiting for root close timeout', async () => {
  const h = await makeHarness({ descendant: true, failChildClose: true })
  const descendantSignal = h.events.findIndex(value => value === 'process.kill:42001:SIGTERM')
  const rootCloseTimeout = h.events.findIndex(value => value === 'timeout:5000')
  assert.ok(descendantSignal >= 0, 'The current birth-matched descendant receives a positive-PID signal')
  assert.ok(rootCloseTimeout < 0 || descendantSignal < rootCloseTimeout, 'Descendants are handled before awaiting the close timeout')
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
  const temp = stopFailure.result?.tmp
  assert.ok(temp && stopFailure.files.has(join(temp, 'foreign.keep')))

  const censusFailure = await makeHarness({ censusFailureAt: 4, unknownTemp: true })
  assert.equal(censusFailure.result?.cleanupPassed, false)
  assert.ok(censusFailure.result?.failures?.length)
  assert.ok(censusFailure.files.has(join(censusFailure.result.tmp, 'foreign.keep')))

  const closeFailure = await makeHarness({ closeFailure: true, unknownTemp: true })
  assert.equal(closeFailure.result?.cleanupPassed, false)
  assert.ok(closeFailure.result?.failures?.length)
  assert.ok(closeFailure.files.has(join(closeFailure.result.tmp, 'foreign.keep')))
})
