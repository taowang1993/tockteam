import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import { EventEmitter } from 'node:events'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const frozen = JSON.parse(fs.readFileSync(new URL('./frozen.json', import.meta.url)))
for (const row of frozen.files) {
  const bytes = fs.readFileSync(new URL(`./${row.name}`, import.meta.url))
  assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256)
}
const helper = '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'
assert.equal(sha(fs.readFileSync(helper)), '0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0')
const { captureRosterFixture, removeRosterFixture } = await import(helper)
const { runSnapshotLifecycle } = await import('./saved-menu-snapshot-lifecycle.mjs')
const { superviseMainDisplayCapture } = await import('./saved-menu-snapshot-supervision.mjs')
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
let variants = 0

function fixture(t) {
  const root = join(work, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const files = new Map(), directories = new Map(), filePins = new Map()
  let receipt
  const pin = path => {
    const stat = fs.lstatSync(path, { bigint: true })
    return { dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mode: Number(stat.mode) }
  }
  const seal = () => {
    const candidate = captureRosterFixture(root)
    assert.deepEqual(candidate.entries.map(row => row.path).sort(), [...directories.keys(), ...files.keys()].sort())
    for (const [name, identity] of directories) {
      const row = candidate.entries.find(row => row.path === name)
      assert.equal(row.kind, 'directory')
      assert.deepEqual({ dev: row.dev, ino: row.ino, uid: row.uid, mode: row.mode }, identity)
    }
    for (const [name, bytes] of files) {
      const row = candidate.entries.find(row => row.path === name), previous = receipt?.entries.find(row => row.path === name)
      assert.equal(row.kind, 'file'); assert.equal(row.bytes, bytes.length); assert.equal(row.sha256, sha(bytes))
      if (previous) assert.deepEqual(row, previous)
      assert.deepEqual({ dev: row.dev, ino: row.ino, uid: row.uid, mode: row.mode, ctimeNs: row.ctimeNs }, filePins.get(name))
    }
    assert.ok(candidate.totals.bytes < 256 * 1024)
    receipt = candidate
  }
  t.after(() => {
    if (!receipt) { t.diagnostic(`Preserved unreceipted parent harness: ${root}`); return }
    assert.deepEqual(captureRosterFixture(root), receipt)
    const result = removeRosterFixture(root, receipt)
    assert.equal(result.removed, true); assert.equal(fs.existsSync(root), false)
    t.diagnostic(JSON.stringify({ event: 'parent-adapter-harness-cleanup', removed: true, knownFiles: files.size, actualChildLaunched: false }))
  })
  fs.mkdirSync(root, { mode: 0o700 }); directories.set('', pin(root)); seal()
  const relativePath = path => {
    assert.ok(typeof path === 'string' && path.startsWith(root + '/'))
    const relative = path.slice(root.length + 1)
    assert.ok(relative && relative.split('/').every(part => part && part !== '.' && part !== '..'))
    return relative
  }
  const filePin = stat => ({ dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mode: Number(stat.mode), ctimeNs: String(stat.ctimeNs) })
  const makeDirectory = (path, options) => {
    const relative = relativePath(path)
    fs.mkdirSync(path, options)
    directories.set(relative, pin(path)); seal()
  }
  const put = (path, content, options) => {
    const relative = relativePath(path)
    assert.equal(files.has(relative), false); assert.equal(options.flag, 'wx')
    const bytes = Buffer.isBuffer(content) ? content : Buffer.from(content)
    fs.writeFileSync(path, bytes, options)
    files.set(relative, bytes); filePins.set(relative, filePin(fs.lstatSync(path, { bigint: true }))); seal()
  }
  const open = (path, flags, mode) => {
    const relative = relativePath(path)
    assert.equal(files.has(relative), false); assert.equal(flags, 'wx')
    const fd = fs.openSync(path, flags, mode)
    files.set(relative, Buffer.alloc(0)); filePins.set(relative, filePin(fs.fstatSync(fd, { bigint: true }))); seal()
    return fd
  }
  const removeDirectory = path => {
    const relative = relativePath(path)
    assert.deepEqual(pin(path), directories.get(relative))
    fs.rmdirSync(path); directories.delete(relative); seal()
  }
  makeDirectory(join(root, 'frozen'), { mode: 0o700 })
  const parentSource = fs.readFileSync(new URL('./saved-menu-snapshot-custody-supervisor.mjs', import.meta.url), 'utf8')
  const names = parentSource.match(/const sourceNames = \[([\s\S]*?)\]\.sort\(\)/u)
  assert.ok(names)
  const selectedNames = [...names[1].matchAll(/'([A-Za-z0-9.-]+\.mjs)'/gu)].map(match => match[1])
  assert.ok(selectedNames.length >= 10 && selectedNames.length <= 16)
  const rows = frozen.files.filter(row => selectedNames.includes(row.name))
  assert.equal(rows.length, selectedNames.length)
  for (const row of rows) put(join(root, 'frozen', row.name), fs.readFileSync(new URL(`./${row.name}`, import.meta.url)), { flag: 'wx', mode: 0o600 })
  const rootPin = path => { const stat = fs.lstatSync(path); return { path, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode } }
  const owner = { schemaVersion: 1, purpose: 'snapshot-custody-control', home: process.env.HOME, head: '5c9e77aaaced9c97b7ec4c66536068f54e3c78ba',
    root: rootPin(root), frozen: rootPin(join(root, 'frozen')), files: rows }
  const ownerBytes = Buffer.from(JSON.stringify(owner) + '\n')
  put(join(root, 'owner.json'), ownerBytes, { flag: 'wx', mode: 0o600 })
  return { root, owner, ownerSha256: sha(ownerBytes), makeDirectory, put, open, removeDirectory }
}

export async function controlledParent(t, scenario) {
  const f = fixture(t), output = [], telemetry = [], events = [], signalDelivery = [], listenerCountsDuringCleanup = [], requests = []
  const writeError = new Error(scenario === 'result-write-failure' ? 'Injected terminal result-save failure' : scenario === 'result-owner-failure' ? 'Injected post-save owner check failure' : 'Injected refusal-record write failure')
  const captureError = new Error('Injected temporary identity capture failure')
  const fakeProcess = new EventEmitter()
  Object.assign(fakeProcess, { argv: ['/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node', undefined, 'success'], execArgv: [],
    execPath: '/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node', version: 'v24.20.0', versions: { modules: '137', v8: '13.6.233.17-node.53' },
    arch: 'arm64', platform: 'darwin', pid: 73, getuid: () => process.getuid(), env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', NODE_DISABLE_COMPILE_CACHE: '1',
      TOCKTEAM_SNAPSHOT_CUSTODY_ROOT: f.root, TOCKTEAM_SNAPSHOT_CUSTODY_OWNER_SHA256: f.ownerSha256 },
    stdout: { write: text => output.push(text) }, stderr: { write: text => output.push(text) },
  })
  let processQueries = 0, spawns = 0, signals = 0, pinFaultInjected = false, lifecycleFailure, lifecycleCompletion, writerFailed = false, fakeChild, childOpen = false, releaseSendCallback, fakeNow = 0, fakeCleanupCensusCalls = 0, resultWritten = false, postWriteFaultInjected = false
  const actorScenario = ['session-unavailable', 'duplicate-ready', 'close-unconfirmed', 'abandoned-after-close', 'oversized-census', 'cleanup-budget', 'result-write-failure', 'result-owner-failure'].includes(scenario)
  const boundedScenario = ['close-unconfirmed', 'abandoned-after-close'].includes(scenario)
  const fakeSecret = 'private-env-sentinel'
  if (scenario === 'ambient-environment') Object.assign(fakeProcess.env, { GIT_DIR: '/unrelated-fake.git', FAKE_PRIVATE_SENTINEL: fakeSecret })
  const processRow = (pid, parent, group, session, command) => `${pid} ${parent} ${group} ${process.getuid()} Sun Nov 1 00:00:00 2026 ${session} ${command}\n`
  const closeChild = (code, signal) => {
    if (!childOpen) return
    childOpen = false; fakeChild.exitCode = code; fakeChild.signalCode = signal
    fakeChild.emit('close', code, signal)
  }
  const values = { availableMemory: 8 * 1024 ** 3, constrainedMemory: 0, freeMemory: scenario === 'refusal-write' ? 256 * 1024 ** 2 : 1024 ** 3,
    totalMemory: 32 * 1024 ** 3, rss: 64 * 1024 ** 2, heapTotal: 1024, heapUsed: 512, external: 256, arrayBuffers: 128, diskFreeBytes: 16 * 1024 ** 3 }
  const ports = {
    process: fakeProcess,
    moduleUrl: pathToFileURL(join(f.root, 'frozen', 'saved-menu-snapshot-custody-supervisor.mjs')).href,
    Date: class { toISOString() { return '2026-11-01T00:00:00.000Z' } },
    setTimeout: (callback, milliseconds, ...args) => setTimeout(callback, boundedScenario || ['oversized-census', 'cleanup-budget'].includes(scenario) ? Math.min(milliseconds, 1) : milliseconds, ...args),
    supervision: { superviseMainDisplayCapture },
    childProcess: {
      execFileSync(command, args, options) {
        requests.push({ command, args, env: options?.env })
        if (command === '/usr/bin/git') { assert.deepEqual(args, ['rev-parse', 'HEAD']); return f.owner.head + '\n' }
        assert.equal(command, '/bin/ps'); processQueries++; events.push(`ps:${processQueries}`)
        if (scenario === 'security-evidence' && processQueries >= 2) return processRow(500, 1, 500, 'abc', '/System/Library/CoreServices/SecurityAgent.app/Contents/MacOS/SecurityAgent')
        if (childOpen) return processRow(74, 73, 74, scenario === 'session-unavailable' ? '0' : 'abc', join(f.root, 'frozen', 'saved-menu-snapshot-custody-child.mjs'))
        if (scenario === 'oversized-census' && fakeChild) return Array.from({ length: 120 }, (_unused, index) => processRow(1000 + index, 1, 74, 'abc', 'x'.repeat(6000))).join('')
        if (scenario === 'cleanup-budget' && fakeChild) {
          fakeCleanupCensusCalls++; fakeNow += options.timeout
          return processRow(1000, 1, 74, 'abc', 'fake-unknown-group-member')
        }
        return ''
      },
      spawn(command, args, options) {
        spawns++
        assert.equal(command, fakeProcess.execPath)
        assert.equal(options.env.HOME, fakeProcess.env.HOME)
        if (!actorScenario) throw new Error('Unexpected actor launch in a pure-port parent control')
        fakeChild = new EventEmitter(); childOpen = true
        Object.assign(fakeChild, { pid: 74, exitCode: null, signalCode: null })
        fakeChild.kill = signal => { signals++; if (scenario !== 'close-unconfirmed') closeChild(null, signal); return true }
        fakeChild.connected = true
        fakeChild.disconnect = () => { fakeChild.connected = false; events.push('handle:disconnect') }
        fakeChild.unref = () => { events.push('handle:unref') }
        fakeChild.send = (message, callback) => {
          if (scenario === 'abandoned-after-close') releaseSendCallback = callback
          else callback()
          queueMicrotask(() => {
            fakeChild.emit('message', { ...message, type: 'ready' })
            if (scenario === 'duplicate-ready') fakeChild.emit('message', { ...message, type: 'ready' })
            if (scenario === 'close-unconfirmed') fakeProcess.emit('SIGTERM')
            else {
              closeChild(0, null)
              if (scenario === 'abandoned-after-close') fakeProcess.emit('SIGTERM')
            }
          })
        }
        return fakeChild
      },
    },
    fs: { ...fs,
      mkdirSync: f.makeDirectory,
      writeFileSync(path, content, options) {
        if (scenario === 'result-write-failure' && path === join(f.root, 'success-result.json')) throw writeError
        const value = f.put(path, content, options)
        if (path === join(f.root, 'success-result.json')) resultWritten = true
        return value
      },
      openSync: f.open,
      rmdirSync: f.removeDirectory,
      lstatSync(path, options) {
        if (scenario === 'result-owner-failure' && path === f.root && resultWritten && !postWriteFaultInjected) {
          postWriteFaultInjected = true
          throw writeError
        }
        if (['temporary-pin', 'signal-retention'].includes(scenario) && path === join(f.root, 'success-tmp.noindex') && fs.existsSync(path) && !pinFaultInjected) {
          pinFaultInjected = true
          throw captureError
        }
        return fs.lstatSync(path, options)
      },
    },
    performance: { now: () => fakeNow },
    readSnapshotSystemResources: () => ({ values: { ...values }, failures: [] }),
    createSnapshotProgress: () => ({ write(stage, metadata) {
      events.push(`checkpoint:${stage}`)
      if (writerFailed) throw new Error('Injected writer is latched', { cause: writeError })
      telemetry.push({ stage, metadata })
      if (scenario === 'signal-retention' && stage === 'admission-clock') {
        signalDelivery.push(fakeProcess.emit('SIGTERM'), fakeProcess.emit('SIGTERM'))
      }
      if (scenario === 'signal-retention' && stage === 'actors-stopped') listenerCountsDuringCleanup.push(fakeProcess.listenerCount('SIGTERM'))
      if (scenario === 'refusal-write' && stage === 'refused-resources') { writerFailed = true; throw writeError }
      return { sequence: telemetry.length - 1 }
    } }),
    async runSnapshotLifecycle(input) {
      lifecycleCompletion = runSnapshotLifecycle(input)
      try { return await lifecycleCompletion }
      catch (error) { lifecycleFailure = error; throw error }
    },
  }
  fakeProcess.kill = () => { signals++; throw new Error('Unexpected PID signal in a pure-port parent control') }
  let source = fs.readFileSync(new URL('./saved-menu-snapshot-custody-supervisor.mjs', import.meta.url), 'utf8')
  const key = `__tockteamParentAdapterFixture${++variants}`
  assert.equal(Object.hasOwn(globalThis, key), false)
  const replaceOnce = (before, after) => { assert.equal(source.split(before).length, 2); source = source.replace(before, after) }
  replaceOnce("import { execFileSync, spawn } from 'node:child_process'", `const { execFileSync, spawn } = globalThis[${JSON.stringify(key)}].childProcess`)
  const fsImport = source.match(/^import \{ [^\n]+ \} from 'node:fs'$/mu)
  assert.ok(fsImport)
  replaceOnce(fsImport[0], fsImport[0].replace('import ', 'const ').replace(" from 'node:fs'", ` = globalThis[${JSON.stringify(key)}].fs`))
  replaceOnce("import { performance } from 'node:perf_hooks'", `const { performance } = globalThis[${JSON.stringify(key)}]`)
  replaceOnce("import { readSnapshotSystemResources } from './saved-menu-snapshot-system-sampler.mjs'", `const { readSnapshotSystemResources } = globalThis[${JSON.stringify(key)}]`)
  replaceOnce("import { createSnapshotProgress } from './saved-menu-snapshot-progress-writer.mjs'", `const { createSnapshotProgress } = globalThis[${JSON.stringify(key)}]`)
  replaceOnce("import { runSnapshotLifecycle } from './saved-menu-snapshot-lifecycle.mjs'", `const { runSnapshotLifecycle } = globalThis[${JSON.stringify(key)}]`)
  const supervisionImport = source.match(/^import \{ superviseMainDisplayCapture \} from '[^']+'$/mu)
  assert.ok(supervisionImport)
  replaceOnce(supervisionImport[0], `const { superviseMainDisplayCapture } = globalThis[${JSON.stringify(key)}].supervision`)
  replaceOnce('async function main()', 'export async function main()')
  replaceOnce('/^saved-menu-custody\\.noindex-[A-Za-z0-9][A-Za-z0-9-]{0,63}$/u', '/^tockteam-user-raycast-roster-[A-Za-z0-9-]+\\.noindex$/u')
  source = source.replace(/from '((?:\.\/|\/)[^']+)'/gu, (_match, path) => `from '${new URL(path, import.meta.url).href}'`)
  source = source.replaceAll('import.meta.url', 'effectiveModuleUrl')
  source = `const process = globalThis[${JSON.stringify(key)}].process\nconst Date = globalThis[${JSON.stringify(key)}].Date\nconst setTimeout = globalThis[${JSON.stringify(key)}].setTimeout\nconst effectiveModuleUrl = globalThis[${JSON.stringify(key)}].moduleUrl\n${source}`
  assert.doesNotMatch(source, /from 'node:child_process'|from 'node:perf_hooks'|from '\.\//u)
  Object.defineProperty(globalThis, key, { value: ports, configurable: true })
  let parent
  try { parent = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`) }
  finally { delete globalThis[key] }
  let mainFailure, boundedReturn
  const completion = parent.main().catch(error => { mainFailure = error })
  if (boundedScenario) {
    let timer
    try { boundedReturn = await Promise.race([completion.then(() => true), new Promise(resolve => { timer = setTimeout(() => resolve(false), 1000) })]) }
    finally { clearTimeout(timer) }
    // Release only this fake EventEmitter after observing the parent boundary. It is never an OS actor.
    closeChild(0, null)
    releaseSendCallback?.()
    await completion
    await lifecycleCompletion?.catch(() => {})
  } else await completion
  if (!actorScenario && scenario !== 'ambient-environment') { assert.equal(spawns, 0); assert.equal(signals, 0) }
  const reportPath = join(f.root, 'success-result.json')
  const report = fs.existsSync(reportPath) ? JSON.parse(fs.readFileSync(reportPath)) : null
  t.diagnostic(JSON.stringify({ event: 'parent-adapter-control', scenario, actualChildLaunched: false, fakeCensusCalls: processQueries, spawns, signals }))
  return { ...f, report, mainFailure, lifecycleFailure, writeError, captureError, output, telemetry, events, signalDelivery, listenerCountsDuringCleanup, requests, fakeSecret, spawns, signals, boundedReturn, fakeCleanupCensusCalls, exitCode: fakeProcess.exitCode }
}

