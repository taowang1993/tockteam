import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync, spawn } from 'node:child_process'
import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, realpathSync, rmdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'
import { types } from 'node:util'
import { superviseMainDisplayCapture } from './saved-menu-snapshot-supervision.mjs'
import { createOwnedBuildProcessCustody } from './current-compatibility-build-process-custody.mjs'
import { readSnapshotCustodyOwner, validateSnapshotCustodyRelease } from './saved-menu-snapshot-custody-child.mjs'
import { runSnapshotLifecycle } from './saved-menu-snapshot-lifecycle.mjs'
import { readSnapshotSystemResources } from './saved-menu-snapshot-system-sampler.mjs'
import { createSnapshotResourceBoundary } from './saved-menu-snapshot-resources.mjs'
import { createSnapshotDeadlines } from './saved-menu-snapshot-deadlines.mjs'
import { createSnapshotProgress } from './saved-menu-snapshot-progress-writer.mjs'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const delay = ms => new Promise(resolveDelay => setTimeout(resolveDelay, ms))
const present = path => {
  try { lstatSync(path); return true }
  catch (error) { if (error.code === 'ENOENT') return false; throw error }
}
const processIdentity = row => JSON.stringify([row.pid, row.parent, row.group, row.uid, row.birth, row.session])
const commandPath = '/usr/bin:/bin:/usr/sbin:/sbin'
const ownData = (value, key) => {
  if (!value || typeof value !== 'object' || types.isProxy(value)) return undefined
  const descriptor = Object.getOwnPropertyDescriptor(value, key)
  return descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined
}
// Project known failure records without invoking getters, coercion or arbitrary serialization.
const reasonRecord = (error, budget, depth = 0) => {
  if (budget.nodes <= 0) return { message: 'Further failure detail omitted', truncated: true }
  budget.nodes--
  const message = ownData(error, 'message'), code = ownData(error, 'code')
  const original = typeof message === 'string' ? message : typeof error === 'string' ? error : 'Failure without an own string message'
  const result = { message: original.slice(0, Math.min(1024, budget.characters)) }
  budget.characters -= result.message.length
  if (result.message.length < original.length) result.truncated = true
  if (typeof code === 'string' || typeof code === 'number' && Number.isFinite(code)) result.code = typeof code === 'string' ? code.slice(0, 64) : code
  if (depth < 2) {
    const cause = ownData(error, 'cause'), errors = ownData(error, 'errors')
    if (cause !== undefined) result.cause = reasonRecord(cause, budget, depth + 1)
    if (Array.isArray(errors) && !types.isProxy(errors)) {
      const length = ownData(errors, 'length')
      result.errors = Array.from({ length: Math.min(length, 4) }, (_unused, index) => reasonRecord(ownData(errors, String(index)), budget, depth + 1))
      result.errorCount = length
    }
  }
  return result
}
const diagnosticRows = rows => {
  const digest = createHash('sha256')
  for (const row of rows) { digest.update(JSON.stringify(row)); digest.update('\n') }
  const selected = rows.slice(0, 64).map(row => ({ pid: row.pid, parent: row.parent, group: row.group, uid: row.uid,
    birth: row.birth?.slice(0, 32), session: row.session?.slice(0, 32), command: row.command.slice(0, 96),
    commandBytes: Buffer.byteLength(row.command), commandSha256: sha(row.command), ...(row.reason ? { reason: row.reason.slice(0, 128) } : {}) }))
  return { rows: selected, count: rows.length, sha256: digest.digest('hex'), truncated: rows.length > selected.length || rows.some(row => row.command.length > 96 || row.session?.length > 32) }
}
const census = (timeoutMs = 5000) => {
  assert.ok(Number.isSafeInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= 5000)
  const output = execFileSync('/bin/ps', ['-A', '-o', 'pid=,ppid=,pgid=,uid=,lstart=,sess=,command='], {
    encoding: 'utf8', timeout: timeoutMs, maxBuffer: 2 * 1024 * 1024, env: { PATH: commandPath, LC_ALL: 'C', LANG: 'C' },
  })
  assert.ok(Buffer.byteLength(output) <= 2 * 1024 * 1024)
  const lines = output.split('\n').filter(line => line.trim())
  assert.ok(lines.length <= 32768)
  return lines.map(line => {
    const match = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(-|(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+\d{4})\s+((?:0x)?[0-9a-f]+)\s+(.+)$/iu)
    assert.ok(match, 'Invalid process census row')
    const [pid, parent, group, uid] = match.slice(1, 5).map(Number)
    assert.ok([pid, parent, group, uid].every(Number.isSafeInteger))
    const session = match[6].replace(/^0x/iu, '').replace(/^0+/u, '').toLowerCase()
    return { pid, parent, group, uid, birth: match[5] === '-' ? undefined : match[5].replace(/\s+/gu, ' '), session: session || undefined, command: match[7] }
  })
}

/** Closed small custody CLI. No comparison or large-workload phase is accepted. */
async function main() {
  const repository = '/Users/taowang/projects/tockteam', workBase = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
  const node = join(repository, '.stage/node-runtime/bin/node')
  assert.equal(realpathSync(process.execPath), node)
  assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
  assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.equal(process.arch, 'arm64'); assert.equal(process.platform, 'darwin')
  assert.equal(process.argv.length, 3); assert.deepEqual(process.execArgv, [])
  for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'ELECTRON_RUN_AS_NODE', 'NODE_V8_COVERAGE', 'NODE_COMPILE_CACHE']) assert.equal(process.env[key], undefined)
  assert.equal(process.env.NODE_DISABLE_COMPILE_CACHE, '1')
  const environmentNames = new Set(['HOME', 'PATH', 'LANG', 'LC_ALL', 'NODE_DISABLE_COMPILE_CACHE', 'TOCKTEAM_SNAPSHOT_CUSTODY_ROOT', 'TOCKTEAM_SNAPSHOT_CUSTODY_OWNER_SHA256', '__CF_USER_TEXT_ENCODING'])
  assert.ok(Object.keys(process.env).every(key => environmentNames.has(key)), 'Require the closed custody environment')
  assert.equal(process.env.PATH, '/usr/bin:/bin'); assert.equal(process.env.LANG, 'C'); assert.equal(process.env.LC_ALL, 'C')
  if (process.env.__CF_USER_TEXT_ENCODING !== undefined) assert.match(process.env.__CF_USER_TEXT_ENCODING, /^0x[0-9a-f]{1,16}:0x[0-9a-f]{1,16}:0x[0-9a-f]{1,16}$/iu)
  const phase = process.argv[2], root = process.env.TOCKTEAM_SNAPSHOT_CUSTODY_ROOT, ownerSha256 = process.env.TOCKTEAM_SNAPSHOT_CUSTODY_OWNER_SHA256
  assert.ok(['success', 'failure', 'hold'].includes(phase))
  assert.ok(typeof root === 'string' && resolve(root) === root && dirname(root) === workBase)
  assert.match(basename(root), /^saved-menu-custody\.noindex-[A-Za-z0-9][A-Za-z0-9-]{0,63}$/u)
  assert.match(ownerSha256, /^[0-9a-f]{64}$/u)
  const original = readSnapshotCustodyOwner(join(root, 'owner.json')), owner = JSON.parse(original.bytes)
  assert.equal(sha(original.bytes), ownerSha256)
  assert.equal(owner.schemaVersion, 1); assert.equal(owner.purpose, 'snapshot-custody-control')
  assert.equal(typeof owner.home, 'string'); assert.ok(owner.home.length > 0); assert.equal(process.env.HOME, owner.home)
  assert.match(owner.head, /^[0-9a-f]{40}$/u)
  const gitHead = () => execFileSync('/usr/bin/git', ['rev-parse', 'HEAD'], { cwd: repository, encoding: 'utf8', timeout: 5000, maxBuffer: 4096,
    env: { PATH: commandPath, HOME: owner.home, LANG: 'C', LC_ALL: 'C' } }).trim()
  const rootPin = path => {
    const stat = lstatSync(path)
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700)
    assert.equal(realpathSync(path), path)
    return { path, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
  }
  assert.deepEqual(rootPin(root), owner.root)
  const assertOwner = () => {
    assert.deepEqual(rootPin(root), owner.root)
    const current = readSnapshotCustodyOwner(join(root, 'owner.json'))
    assert.deepEqual(current.identity, original.identity); assert.ok(current.bytes.equals(original.bytes))
    assert.equal(gitHead(), owner.head)
  }
  const sourceNames = ['saved-menu-snapshot-custody-supervisor.mjs', 'saved-menu-snapshot-custody-child.mjs', 'current-compatibility-build-process-custody.mjs',
    'saved-menu-snapshot-lifecycle.mjs', 'saved-menu-snapshot-system-sampler.mjs', 'saved-menu-snapshot-resources.mjs', 'saved-menu-snapshot-deadlines.mjs',
    'saved-menu-snapshot-port-promises.mjs', 'saved-menu-snapshot-progress.mjs', 'saved-menu-snapshot-progress-writer.mjs', 'saved-menu-snapshot-supervision.mjs'].sort()
  assert.deepEqual(owner.files.map(row => row.name).sort(), sourceNames)
  const frozenDirectory = join(root, 'frozen'), entryPath = fileURLToPath(import.meta.url)
  assert.equal(entryPath, join(frozenDirectory, 'saved-menu-snapshot-custody-supervisor.mjs'))
  assert.equal(realpathSync(entryPath), entryPath)
  const sourceGuard = () => {
    assertOwner()
    assert.deepEqual(rootPin(frozenDirectory), owner.frozen)
    assert.deepEqual(readdirSync(frozenDirectory).sort(), sourceNames)
    for (const row of owner.files) {
      const path = join(root, 'frozen', row.name), stat = lstatSync(path)
      assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o600 && stat.size <= 65536)
      const bytes = readFileSync(path)
      assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256)
      const after = lstatSync(path)
      for (const key of ['dev', 'ino', 'uid', 'mode', 'size', 'ctimeMs']) assert.equal(after[key], stat[key])
    }
    assert.deepEqual(rootPin(frozenDirectory), owner.frozen)
  }
  sourceGuard()
  const progress = createSnapshotProgress({ directory: root, rootIdentity: owner.root, ownerSha256 })
  let progressFailure, lifecycleAbandoned = false, drainFailure
  const checkpoint = (stage, metadata) => {
    if (lifecycleAbandoned) throw drainFailure
    if (progressFailure) throw new Error('Snapshot progress is failed', { cause: progressFailure })
    try { return progress.write(stage, metadata) }
    catch (error) { progressFailure = error; throw error }
  }
  const readClock = performance.now.bind(performance), deadlines = createSnapshotDeadlines({ now: readClock })
  let lastSample
  const resources = createSnapshotResourceBoundary({ readResources() { lastSample = readSnapshotSystemResources(root); return lastSample.values } })
  const custody = createOwnedBuildProcessCustody({ ownerPid: process.pid, uid: process.getuid() })
  const temporary = join(root, `${phase}-tmp.noindex`), driver = join(root, 'frozen', 'saved-menu-snapshot-custody-child.mjs')
  const workBudgetMs = phase === 'hold' ? 2500 : 15000, started = readClock()
  const reasonBudget = { characters: 8192, nodes: 128 }, errorEvidence = error => reasonRecord(error, reasonBudget)
  const faults = [], securityRows = [], beforeSecurity = new Set(census().filter(row => /\/SecurityAgent(?:\s|$)/u.test(row.command)).map(processIdentity))
  const note = (stage, error) => {
    if (faults.length >= 64) return
    faults.push({ stage, reason: errorEvidence(error) })
  }
  let child, terminal, closePromise, rootIdentity, temporaryIdentity, cleanupPromise, readyPromise, readyValidated = false, released = false
  let closed = false, spawnError, watchdogFired = false, interrupted = false, lifecyclePromise, lifecycleResult, lifecycleFailure, monitorFailure
  let actorStopConfirmed = false, finalState, finalInspectionPassed = false, logFd, protocolFault, securityFailure, lifecycleDrained = false, lifecycleDrainPromise
  const actorStopBudgetMs = 16000
  let actorStopStarted, actorStopElapsedMs = 0
  const stopRemaining = () => {
    const remaining = actorStopBudgetMs - (readClock() - actorStopStarted)
    if (!(remaining > 0)) throw new Error('Snapshot actor-stop deadline exceeded')
    return Math.max(1, Math.floor(remaining))
  }
  const stopCensus = () => census(Math.min(5000, stopRemaining()))
  const live = () => !!child && !closed && child.exitCode === null && child.signalCode === null
  const observe = rows => custody.observe(rows, { rootLive: live(), rootPid: child?.pid })
  const inspect = () => {
    const rows = actorStopStarted === undefined ? census() : stopCensus(), state = observe(rows)
    const fresh = rows.filter(row => /\/SecurityAgent(?:\s|$)/u.test(row.command) && !beforeSecurity.has(processIdentity(row)))
    if (fresh.length) {
      if (!securityFailure) {
        const detectedAt = new Date().toISOString(), detection = new Error('A new SecurityAgent appeared')
        securityRows.push(...fresh.slice(0, 32).map(row => ({ pid: row.pid, birth: row.birth ?? null, command: row.command.slice(0, 512), detectedAt })))
        securityFailure = detection
        try { checkpoint('security-agent-detected', { ...securityRows[0], detectedCount: fresh.length }) }
        catch (error) { securityFailure = new AggregateError([detection, error], 'SecurityAgent detection and checkpoint failed', { cause: detection }) }
      }
    }
    if (securityFailure) throw securityFailure
    if (protocolFault) throw protocolFault
    if (state.unresolved.length || state.unknownGroup.length) throw new Error('Snapshot actor ownership is uncertain')
    assertOwner()
    if (interrupted) throw new Error('Snapshot custody control interrupted')
    if (!actorStopConfirmed && readClock() - started >= workBudgetMs) { watchdogFired = true; throw new Error('Snapshot custody work deadline exceeded') }
    return state
  }
  async function stopActors() {
    cleanupPromise ??= (async () => {
      actorStopStarted = readClock()
      try {
      if (!child) { finalState = observe(stopCensus()); actorStopConfirmed = true; return true }
      for (let attempt = 0; attempt < 3 && !closed; attempt++) {
        stopRemaining()
        const signal = attempt < 2 ? 'SIGTERM' : 'SIGKILL'
        let state
        try { state = observe(stopCensus()) } catch (error) { note('stop-census', error) }
        for (const row of state?.eligible ?? []) {
          if (!live()) break
          try { process.kill(row.pid, signal) } catch (error) { if (error.code !== 'ESRCH') note('stop-descendant', error) }
        }
        if (live()) try { child.kill(signal) } catch (error) { if (error.code !== 'ESRCH') note('stop-root', error) }
        await delay(Math.min(100, stopRemaining()))
      }
      let timer
      try { await Promise.race([closePromise, new Promise((_resolve, reject) => { timer = setTimeout(() => reject(new Error('Actual child close was not observed')), Math.min(12000, stopRemaining())) })]) }
      finally { clearTimeout(timer) }
      for (let poll = 0; poll < 20; poll++) {
        finalState = observe(stopCensus())
        if (closed && !finalState.remaining.length && !finalState.unresolved.length && !finalState.unknownGroup.length) { actorStopConfirmed = true; return true }
        await delay(Math.min(100, stopRemaining()))
      }
      throw new Error('Snapshot actors remain or their custody is uncertain')
      } finally { actorStopElapsedMs = readClock() - actorStopStarted }
    })()
    return cleanupPromise
  }
  function drainLifecycle() {
    lifecycleDrainPromise ??= (async () => {
      if (!lifecyclePromise) { lifecycleDrained = true; return }
      let timer
      try {
        await Promise.race([
          lifecyclePromise.then(() => { lifecycleDrained = true }, error => { lifecycleFailure ??= error; lifecycleDrained = true }),
          new Promise((_resolve, reject) => { timer = setTimeout(() => {
            lifecycleAbandoned = true
            drainFailure = new Error('Snapshot lifecycle did not settle within its 2000ms cleanup drain')
            reject(drainFailure)
          }, 2000) }),
        ])
      } finally { clearTimeout(timer) }
    })()
    return lifecycleDrainPromise
  }
  async function cleanupLifecycle() {
    const errors = []
    try { await stopActors() } catch (error) { errors.push(error) }
    try { await drainLifecycle() } catch (error) { errors.push(error) }
    if (errors.length === 1) throw errors[0]
    if (errors.length > 1) throw new AggregateError(errors, 'Snapshot stop and lifecycle drain failed', { cause: errors[0] })
  }
  const removeTemporary = () => {
    if (lifecycleAbandoned) throw drainFailure
    if (!temporaryIdentity) {
      if (present(temporary)) throw new Error('Temporary root has no creator identity; preserved it')
      return true
    }
    assert.ok(actorStopConfirmed)
    assertOwner(); assert.deepEqual(rootPin(temporary), temporaryIdentity)
    assert.equal(readdirSync(temporary).length, 0, 'Unknown temporary contents must be preserved')
    assert.deepEqual(rootPin(temporary), temporaryIdentity)
    rmdirSync(temporary)
    assert.equal(existsSync(temporary), false)
    assertOwner()
    return true
  }
  const handlers = ['SIGINT', 'SIGTERM'].map(signal => {
    const handler = () => {
      if (interrupted) return
      interrupted = true
      if (live()) try { child.kill('SIGTERM') } catch (error) { note('interrupt-stop', error) }
    }
    process.on(signal, handler); return [signal, handler]
  })
  try {
    await superviseMainDisplayCapture({
      inspect, intervalMs: 200, stop: stopActors,
      cleanup: cleanupLifecycle,
      capture: () => {
        lifecyclePromise = runSnapshotLifecycle({
          admit() {
            const clock = deadlines.check('before-child')
            checkpoint('admission-clock', clock)
            try { const record = resources.check('before-child'); checkpoint('admission-resources', record) }
            catch (error) {
              if (error.record) {
                try { checkpoint('refused-resources', error.record) }
                catch (evidenceError) { throw new AggregateError([error, evidenceError], 'Resource refusal and its checkpoint failed', { cause: error }) }
              }
              throw error
            }
            return true
          },
          async work() {
            inspect()
            sourceGuard()
            mkdirSync(temporary, { mode: 0o700 }); temporaryIdentity = rootPin(temporary)
            logFd = openSync(join(root, `${phase}-child.log`), 'wx', 0o600)
            const env = { PATH: '/usr/bin:/bin:/usr/sbin:/sbin', HOME: owner.home, TMPDIR: temporary, TMP: temporary, TEMP: temporary,
              LANG: 'C', LC_ALL: 'C', NODE_DISABLE_COMPILE_CACHE: '1', TOCKTEAM_SNAPSHOT_CUSTODY_ROOT: root, TOCKTEAM_SNAPSHOT_CUSTODY_OWNER_SHA256: ownerSha256 }
            child = spawn(node, [driver, phase], { cwd: repository, env, detached: true, shell: false, stdio: ['ignore', logFd, logFd, 'ipc'] })
            let resolveClose, resolveReady, rejectReady
            closePromise = new Promise(resolveTerminal => { resolveClose = resolveTerminal })
            readyPromise = new Promise((resolvePacket, rejectPacket) => { resolveReady = resolvePacket; rejectReady = rejectPacket })
            readyPromise.then(() => undefined, () => undefined)
            child.once('error', error => { spawnError = error; rejectReady(error) })
            child.once('close', (code, signal) => { closed = true; terminal = { code, signal }; resolveClose(terminal); if (!readyValidated) rejectReady(new Error('Child closed before a validated ready packet')) })
            child.on('message', message => {
              try {
                assert.ok(released && !readyValidated && !closed && message && typeof message === 'object' && !types.isProxy(message))
                assert.ok(Object.getPrototypeOf(message) === Object.prototype || Object.getPrototypeOf(message) === null)
                const descriptors = Object.getOwnPropertyDescriptors(message), copy = {}
                for (const key of Reflect.ownKeys(descriptors)) { assert.ok(typeof key === 'string' && Object.hasOwn(descriptors[key], 'value')); copy[key] = descriptors[key].value }
                assert.equal(copy.type, 'ready')
                validateSnapshotCustodyRelease({ ...copy, type: 'captured' }, { phase, childPid: child.pid, parentPid: process.pid, ownerSha256,
                  rootDev: String(owner.root.dev), rootIno: String(owner.root.ino), rootUid: String(owner.root.uid) })
                readyValidated = true; resolveReady(copy)
              } catch (error) { protocolFault ??= error; rejectReady(error) }
            })
            const fd = logFd; logFd = undefined; closeSync(fd)
            for (let attempt = 0; attempt < 80 && !rootIdentity && !closed; attempt++) {
              const row = census().find(candidate => candidate.pid === child.pid && candidate.parent === process.pid && candidate.group === child.pid && candidate.uid === process.getuid() && candidate.birth)
              if (row && live()) { custody.pinRoot(row); rootIdentity = row }
              else await delay(50)
            }
            assert.ok(rootIdentity && live(), 'Require a newly captured live child identity')
            sourceGuard(); released = true
            await new Promise((resolveRelease, rejectRelease) => child.send({ type: 'captured', phase, childPid: child.pid, parentPid: process.pid, ownerSha256,
              rootDev: String(owner.root.dev), rootIno: String(owner.root.ino), rootUid: String(owner.root.uid) }, error => error ? rejectRelease(error) : resolveRelease()))
            await readyPromise
            if (protocolFault) throw protocolFault
            const result = await closePromise
            if (lifecycleAbandoned) throw drainFailure
            if (protocolFault) throw protocolFault
            if (result.code !== 0 || result.signal || spawnError) throw new Error('Snapshot custody child did not exit successfully', { cause: spawnError })
            deadlines.check('after-child')
            return { terminal: result }
          },
          stopActors, removeFixture: removeTemporary,
          checkpoint(stage, metadata) { checkpoint(stage, metadata); return true },
        })
        lifecyclePromise.then(value => { lifecycleResult = value }, error => { lifecycleFailure = error })
        return lifecyclePromise
      },
    })
  } catch (error) { monitorFailure = error; note('supervision', error) }
  finally {
    try { await stopActors() } catch (error) { note('terminal-stop', error) }
    try { await drainLifecycle() } catch (error) { note('terminal-drain', error) }
    if (lifecycleAbandoned && child && !closed) {
      // Release only the actual handle. Unconfirmed actors and their temporary data remain failures.
      try { if (child.connected) child.disconnect() } catch (error) { note('abandoned-child-disconnect', error) }
      try { child.unref() } catch (error) { note('abandoned-child-unref', error) }
    }
    if (logFd !== undefined) { const fd = logFd; logFd = undefined; try { closeSync(fd) } catch (error) { note('terminal-log-close', error) } }
    try { inspect(); sourceGuard(); finalInspectionPassed = true } catch (error) { note('terminal-inspection', error) }
  }
  try {
  const outcome = lifecycleResult?.outcome ?? lifecycleFailure?.outcome ?? null
  const lifecycleFailures = [], failures = ownData(lifecycleFailure, 'failures')
  if (Array.isArray(failures) && !types.isProxy(failures)) {
    for (let index = 0; index < Math.min(ownData(failures, 'length'), 16); index++) {
      const failure = ownData(failures, String(index)), stage = ownData(failure, 'stage')
      lifecycleFailures.push({ stage: typeof stage === 'string' ? stage.slice(0, 128) : 'unknown', reason: errorEvidence(ownData(failure, 'error')) })
    }
  }
  const complete = outcome?.success === true && lifecycleDrained && !lifecycleAbandoned && actorStopConfirmed && finalInspectionPassed && !monitorFailure && !protocolFault && faults.length === 0 && securityRows.length === 0
  const observed = diagnosticRows(custody.observed()), finalEvidence = finalState ? { counts: {}, sha256: {} } : null
  let actorEvidenceTruncated = observed.truncated
  if (finalState) for (const key of ['eligible', 'remaining', 'unresolved', 'unknownGroup']) {
    const evidence = diagnosticRows(finalState[key])
    finalEvidence[key] = evidence.rows; finalEvidence.counts[key] = evidence.count; finalEvidence.sha256[key] = evidence.sha256
    actorEvidenceTruncated ||= evidence.truncated
  }
  const report = { schemaVersion: 1, phase, root, ownerSha256, head: owner.head, workBudgetMs, actorStopBudgetMs, actorStopElapsedMs, watchdogFired, released, readyValidated,
    rootIdentity: rootIdentity ? diagnosticRows([rootIdentity]).rows[0] : undefined, childTerminal: terminal,
    observed: observed.rows, observedCount: observed.count, observedSha256: observed.sha256, finalState: finalEvidence, actorEvidenceTruncated,
    actorStopConfirmed, temporary,
    temporaryAbsent: !present(temporary), lifecycleOutcome: outcome, lifecycleDrained, lifecycleAbandoned,
    drainFailure: drainFailure ? errorEvidence(drainFailure) : null,
    lifecycleFailure: lifecycleFailure ? errorEvidence(lifecycleFailure) : null, lifecycleFailures,
    protocolFault: protocolFault ? errorEvidence(protocolFault) : null, progressFailure: progressFailure ? errorEvidence(progressFailure) : null,
    resourceSnapshots: resources.snapshots(), lastSample, deadline: deadlines.lastObservation(), faults, securityRows,
    finalInspectionPassed, complete, completionAssessmentOnly: true, actualChildLaunched: !!child, nativeAddonLoaded: false, largeFixtureCreated: false,
    performanceMeasured: false, launchApproved: false, requirementAuditComplete: false, fullGoalComplete: false }
  let bytes = Buffer.from(JSON.stringify(report, null, 2) + '\n')
  if (bytes.length > 512 * 1024) {
    report.diagnosticEncodingTruncated = true; report.actorEvidenceTruncated = true
    report.observed = report.observed.slice(0, 8)
    if (finalEvidence) for (const key of ['eligible', 'remaining', 'unresolved', 'unknownGroup']) finalEvidence[key] = finalEvidence[key].slice(0, 8)
    bytes = Buffer.from(JSON.stringify(report, null, 2) + '\n')
  }
  let resultSaved = false, resultSaveFailure
  try { assert.ok(bytes.length <= 512 * 1024); assertOwner(); writeFileSync(join(root, `${phase}-result.json`), bytes, { flag: 'wx', mode: 0o600 }); assertOwner(); resultSaved = true }
  catch (error) { resultSaveFailure = error; note('result-save', error); process.exitCode = 1 }
  const terminalComplete = complete && resultSaved && faults.length === 0
  process.stdout.write(JSON.stringify({ phase, complete: terminalComplete, resultSaved, resultSaveFailure: resultSaveFailure ? errorEvidence(resultSaveFailure) : null,
    actorStopConfirmed, temporaryAbsent: report.temporaryAbsent, finalInspectionPassed, faults: faults.length, result: join(root, `${phase}-result.json`) }) + '\n')
  if (!terminalComplete) process.exitCode = 1
  } finally { for (const [signal, handler] of handlers) process.removeListener(signal, handler) }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await main() }
  catch (error) { process.stderr.write(String(error?.stack ?? error).slice(0, 8192) + '\n'); process.exitCode = 1 }
}
