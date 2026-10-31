import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync, spawn } from 'node:child_process'
import { closeSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, realpathSync, rmdirSync, writeFileSync, chownSync, chmodSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { superviseMainDisplayCapture } from '/Users/taowang/projects/tockteam/scripts/tocktutor-main-display-proof.mjs'
import { createOwnedBuildProcessCustody } from './current-compatibility-build-process-custody.mjs'

const repo = '/Users/taowang/projects/tockteam'
const work = process.env.TOCKTEAM_PARALLEL_HASH_ROOT
const driver = join(work, 'frozen', 'parallel-hash-driver.mjs')
const node = join(repo, '.stage/node-runtime/bin/node')
const phase = process.argv[2]
assert.ok(['compile', 'small', 'measure'].includes(phase), 'Expected compile, small, or measure phase')
assert.equal(typeof work, 'string')
assert.ok(work.startsWith('/'))
assert.match(basename(work), /^parallel-hash-experiment\.noindex-[A-Za-z0-9][A-Za-z0-9-]{0,63}$/u)
assert.equal(dirname(work), '/Users/taowang/Documents/Codex/2026-10-31/read/work')
process.chdir(repo)
for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'ELECTRON_RUN_AS_NODE']) assert.equal(process.env[key], undefined, 'Start proof tools with a cleared Node environment')

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const gitHead = () => execFileSync('/usr/bin/git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim()
const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))
const census = () => {
  const output = execFileSync('/bin/ps', ['-A', '-o', 'pid=,ppid=,pgid=,uid=,lstart=,sess=,command='], {
    encoding: 'utf8', timeout: 5_000, maxBuffer: 2 * 1024 * 1024, env: { ...process.env, LC_ALL: 'C', LANG: 'C' },
  })
  if (Buffer.byteLength(output) > 2 * 1024 * 1024) throw Error('CPU hash experiment process census exceeded its byte bound')
  const lines = output.split('\n').filter(line => line.trim())
  if (lines.length > 32768) throw Error('CPU hash experiment process census exceeded its row bound')
  return lines.map(line => {
    const match = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(-|(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+\d{4})\s+((?:0x)?[0-9a-f]+)\s+(.+)$/iu)
    if (!match) throw Error('CPU hash experiment process census contains an invalid row')
    const [pid, parent, group, uid] = match.slice(1, 5).map(Number)
    if ([pid, parent, group, uid].some(value => !Number.isSafeInteger(value))) throw Error('CPU hash experiment process census contains an invalid number')
    const session = match[6].replace(/^0x/iu, '').replace(/^0+/u, '').toLowerCase()
    return { pid, parent, group, uid, birth: match[5] === '-' ? undefined : match[5].replace(/\s+/gu, ' '), session: session || undefined, command: match[7] }
  })
}
const processIdentity = row => JSON.stringify([row.pid, row.parent, row.group, row.uid, row.birth, row.session])
const initialStat = lstatSync(work)
assert.ok(initialStat.isDirectory() && !initialStat.isSymbolicLink() && initialStat.uid === process.getuid() && (initialStat.mode & 0o777) === 0o700)
const canonicalWork = realpathSync(work)
assert.equal(canonicalWork, work)
const ownerPath = join(work, 'owner.json')
const ownerStat = lstatSync(ownerPath)
assert.ok(ownerStat.isFile() && !ownerStat.isSymbolicLink() && ownerStat.uid === process.getuid() && (ownerStat.mode & 0o777) === 0o600)
const ownerBytes = readFileSync(ownerPath)
const owner = JSON.parse(ownerBytes.toString('utf8'))
const ownerFileIdentity = { dev: ownerStat.dev, ino: ownerStat.ino, uid: ownerStat.uid }
assert.deepEqual({ dev: initialStat.dev, ino: initialStat.ino, uid: initialStat.uid, head: gitHead() }, { dev: owner.dev, ino: owner.ino, uid: owner.uid, head: owner.head })
const workIdentity = { path: canonicalWork, dev: initialStat.dev, ino: initialStat.ino, uid: initialStat.uid, head: owner.head }
const assertWork = () => {
  const current = lstatSync(work)
  assert.ok(current.isDirectory() && !current.isSymbolicLink() && current.dev === workIdentity.dev && current.ino === workIdentity.ino && current.uid === workIdentity.uid && (current.mode & 0o777) === 0o700)
  assert.equal(realpathSync(work), workIdentity.path)
  assert.equal(gitHead(), workIdentity.head)
  const currentOwnerStat = lstatSync(ownerPath)
  assert.ok(currentOwnerStat.isFile() && !currentOwnerStat.isSymbolicLink() && currentOwnerStat.uid === process.getuid() && (currentOwnerStat.mode & 0o777) === 0o600)
  assert.deepEqual({ dev: currentOwnerStat.dev, ino: currentOwnerStat.ino, uid: currentOwnerStat.uid }, ownerFileIdentity)
  const currentOwnerBytes = readFileSync(ownerPath)
  assert.ok(currentOwnerBytes.equals(ownerBytes), 'Work owner bytes changed')
  const currentOwner = JSON.parse(currentOwnerBytes.toString('utf8'))
  assert.deepEqual({ dev: current.dev, ino: current.ino, uid: current.uid, head: gitHead() }, { dev: currentOwner.dev, ino: currentOwner.ino, uid: currentOwner.uid, head: currentOwner.head })
}
const writeExclusive = (name, value) => {
  assertWork()
  const path = join(work, name)
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o077) === 0)
  assertWork()
}

const startedAt = new Date().toISOString()
const deadline = Date.now() + 2 * 60 * 1000
const originalHome = process.env.HOME
assert.equal(typeof originalHome, 'string', 'HOME must be a nonempty string')
assert.ok(originalHome.length > 0, 'HOME must be a nonempty string')
let preexistingSecurity = new Set()
let securityBaselineReady = false
let preflightCensusStarted = false
const custody = createOwnedBuildProcessCustody({ ownerPid: process.pid, uid: process.getuid() })
const receipt = { phase, startedAt, node, driver, work, owner: workIdentity, homePreserved: process.env.HOME === originalHome }
let tmp, tmpIdentity, tmpFd, child, closePromise, childClosed = false, closeLog, interrupted = false, spawnError, rootIdentity
let cleanupPromise, securityReceiptName
const failures = []
const signalHandlers = []
const rootIsLive = () => !!child && !childClosed && child.exitCode === null && child.signalCode === null
const snapshot = rows => {
  const state = custody.observe(rows, { rootLive: rootIsLive(), rootPid: child?.pid })
  receipt.observed = custody.observed()
  return state
}

const recordFailure = (stage, error) => {
  const flatten = value => value instanceof AggregateError ? value.errors.flatMap(flatten) : [value]
  const entries = flatten(error)
  for (const entry of entries) {
    const text = entry?.stack ?? String(entry)
    if (!failures.some(value => value.stage === stage && value.error === text)) failures.push({ stage, error: text })
  }
}

function observeProcesses() {
  const rows = census()
  const state = snapshot(rows)
  receipt.unresolvedOwnership = state.unresolved
  const freshSecurity = securityBaselineReady ? rows.filter(row => /\/SecurityAgent(?:\s|$)/u.test(row.command) && !preexistingSecurity.has(processIdentity(row))) : []
  if (freshSecurity.length && !securityReceiptName) {
    const filename = `${phase}-security-agent.json`
    const evidence = { phase, detectedAt: new Date().toISOString(), rows: freshSecurity.map(row => ({ pid: row.pid, birth: row.birth, command: row.command })) }
    writeExclusive(filename, evidence)
    securityReceiptName = filename
    receipt.securityAgent = evidence
    receipt.securityAgentReceipt = join(work, filename)
  }
  if (freshSecurity.length) throw new Error('A new SecurityAgent process appeared; CPU hash experiment phase stopped')
  if (state.unresolved.length || state.unknownGroup.length) throw new Error('CPU hash experiment process ownership is unavailable or changed')
  if (receipt.cleanupFinishedAt && state.remaining.length) throw new Error('Observed CPU hash experiment actors remained after cleanup')
  assertWork()
  assert.ok(Date.now() < deadline, 'Phase deadline exceeded')
  assert.ok(!interrupted, 'Phase was interrupted')
  return rows
}

async function stopOwnedChild() {
  if (!child) return
  let failure, last
  if (child.pid !== undefined && !rootIdentity) failure = new Error('The spawned CPU hash experiment root identity was not captured')
  for (let attempt = 0; attempt < 3; attempt++) {
    last = undefined
    try {
      last = snapshot(census())
    } catch (error) { failure ??= error }
    const signal = attempt < 2 ? 'SIGTERM' : 'SIGKILL'
    // One fresh snapshot authorizes this bounded batch, deepest descendants first.
    for (const row of last?.eligible ?? []) {
      if (!rootIsLive()) break
      try {
        process.kill(row.pid, signal)
      } catch (error) { if (error.code !== 'ESRCH') failure ??= error }
    }
    // Preserve live ancestry until after the descendant batch; roots use their actual handle.
    if (rootIsLive()) {
      try { child.kill(signal) } catch (error) { if (error.code !== 'ESRCH') failure ??= error }
    }
    if (childClosed && last && last.remaining.length === 0 && last.unresolved.length === 0 && last.unknownGroup.length === 0) break
    await delay(attempt < 2 ? 500 : 250)
  }
  if (closePromise) {
    let timer
    try {
      const terminal = await Promise.race([closePromise, new Promise(resolve => { timer = setTimeout(resolve, 5_000) })])
      if (terminal) { childClosed = true; receipt.childTerminal = terminal }
      else failure ??= new Error('CPU hash experiment child close event timed out')
    } finally { clearTimeout(timer) }
  } else failure ??= new Error('CPU hash experiment child close observer was not installed')
  try {
    last = snapshot(census())
    // After root close there is no numerical signal authority; allow only bounded natural exit.
    for (let poll = 0; childClosed && poll < 10 && (last.remaining.length || last.unresolved.length || last.unknownGroup.length); poll++) {
      await delay(100)
      last = snapshot(census())
    }
    receipt.unresolvedOwnership = last.unresolved
    assert.equal(last.remaining.length + last.unresolved.length + last.unknownGroup.length, 0, 'Observed CPU hash experiment actors remain or their identity is unresolved')
  } catch (error) { failure ??= error }
  if (failure) throw failure
}

function removeTemporaryRoot(processCleanupPassed) {
  const result = { removed: false }
  if (!tmp) return { removed: true, notCreated: true }
  if (!tmpIdentity) return { ...result, failure: 'Temporary root identity unavailable; preserved it' }
  if (!processCleanupPassed) return { ...result, failure: 'Process cleanup incomplete; preserved the temporary root' }
  let verified = false
  try {
    const current = lstatSync(tmp)
    verified = current.isDirectory() && !current.isSymbolicLink() && current.dev === tmpIdentity.dev && current.ino === tmpIdentity.ino
      && current.uid === tmpIdentity.uid && current.uid === process.getuid() && (current.mode & 0o777) === 0o700 && realpathSync(tmp) === tmpIdentity.path
    assert.ok(verified, 'Temporary root ownership or identity changed')
    let names = readdirSync(tmp).sort()
    if (names.length === 1 && names[0] === 'jiti') {
      const jiti = join(tmp, 'jiti'), childStat = lstatSync(jiti), childPath = realpathSync(jiti)
      assert.ok(childStat.isDirectory() && !childStat.isSymbolicLink() && childStat.uid === process.getuid() && childPath === jiti)
      const childIdentity = { dev: childStat.dev, ino: childStat.ino, uid: childStat.uid }
      assert.equal(readdirSync(jiti).length, 0, 'Only an exact empty jiti child may be removed')
      const currentChild = lstatSync(jiti)
      assert.ok(currentChild.isDirectory() && !currentChild.isSymbolicLink() && currentChild.dev === childIdentity.dev && currentChild.ino === childIdentity.ino && currentChild.uid === childIdentity.uid)
      const currentRoot = lstatSync(tmp)
      assert.ok(currentRoot.isDirectory() && !currentRoot.isSymbolicLink() && currentRoot.dev === tmpIdentity.dev && currentRoot.ino === tmpIdentity.ino && (currentRoot.mode & 0o777) === 0o700 && realpathSync(tmp) === tmpIdentity.path)
      rmdirSync(jiti)
      names = readdirSync(tmp)
    }
    assert.equal(names.length, 0, 'Unknown temporary contents are preserved')
    const finalRoot = lstatSync(tmp)
    assert.ok(finalRoot.isDirectory() && !finalRoot.isSymbolicLink() && finalRoot.dev === tmpIdentity.dev && finalRoot.ino === tmpIdentity.ino && finalRoot.uid === tmpIdentity.uid && (finalRoot.mode & 0o777) === 0o700 && realpathSync(tmp) === tmpIdentity.path)
    rmdirSync(tmp)
    assert.equal(exists(tmp), false)
    result.removed = true
  } catch (error) {
    result.failure = String(error)
    if (verified) try { result.retainedEntries = readdirSync(tmp).sort() } catch {}
  }
  return result
}

function exists(path) {
  try { lstatSync(path); return true } catch (error) { if (error.code === 'ENOENT') return false; throw error }
}

async function finishCleanup() {
  cleanupPromise ??= (async () => {
    const cleanupErrors = []
    try { if (closeLog) closeLog() } catch (error) { cleanupErrors.push(error); recordFailure('close-log', error); receipt.logCloseFailure = String(error) }
    try { await stopOwnedChild() } catch (error) { cleanupErrors.push(error); recordFailure('stop-owned-child', error); receipt.stopFailure = String(error) }
    receipt.childClosed = child ? childClosed : true
    receipt.observed = custody.observed()
    let finalCensusPassed = false
    try {
      const rows = census()
      const state = snapshot(rows)
      receipt.remainingOwned = state.remaining
      receipt.unresolvedOwnership = state.unresolved
      receipt.unownedMarkerMatches = rows.filter(row => !custody.matchesCaptured(row) && row.command.includes(tmp ?? `${work}/${phase}-tmp`))
      receipt.unownedGroupMatches = state.unknownGroup
      finalCensusPassed = true
    } catch (error) {
      cleanupErrors.push(error); recordFailure('final-census', error); receipt.finalCensusFailure = String(error)
      receipt.remainingOwned = null; receipt.unresolvedOwnership = null; receipt.unownedMarkerMatches = null; receipt.unownedGroupMatches = null
    }
    receipt.finalCensusPassed = finalCensusPassed
    receipt.processCleanupPassed = (!child || childClosed) && cleanupErrors.length === 0 && finalCensusPassed
      && receipt.remainingOwned.length === 0 && receipt.unownedMarkerMatches.length === 0
      && receipt.unresolvedOwnership.length === 0 && receipt.unownedGroupMatches.length === 0
    receipt.tmpCleanup = removeTemporaryRoot(receipt.processCleanupPassed)
    receipt.cleanupPassed = receipt.processCleanupPassed && receipt.tmpCleanup.removed
    receipt.homePreserved = process.env.HOME === originalHome
    receipt.cleanupFinishedAt = new Date().toISOString()
    if (!receipt.tmpCleanup.removed && receipt.tmpCleanup.failure) {
      recordFailure('temporary-cleanup', receipt.tmpCleanup.failure)
    }
    if (cleanupErrors.length) throw new AggregateError(cleanupErrors, 'Owned CPU hash experiment cleanup failed')
    return receipt
  })()
  return cleanupPromise
}
const inspect = () => { observeProcesses() }
for (const signal of ['SIGINT', 'SIGTERM']) {
  const handler = () => {
    interrupted = true
    try {
      if (child && !childClosed && child.exitCode === null && child.signalCode === null) child.kill('SIGTERM')
    } catch (error) { if (error.code !== 'ESRCH') receipt.signalFailure = String(error) }
  }
  signalHandlers.push([signal, handler])
  process.once(signal, handler)
}

try {
  assertWork()
  preflightCensusStarted = true
  preexistingSecurity = new Set(census().filter(row => /\/SecurityAgent(?:\s|$)/u.test(row.command)).map(processIdentity))
  securityBaselineReady = true
  preflightCensusStarted = false
  receipt.preflightCensusPassed = true
  tmp = `${work}/${phase}-tmp.noindex-${process.pid}-${Date.now()}`
  mkdirSync(tmp, { mode: 0o700 })
  chmodSync(tmp, 0o700); chownSync(tmp, process.getuid(), process.getgid())
  const tmpStat = lstatSync(tmp), tmpReal = realpathSync(tmp)
  assert.ok(tmpStat.isDirectory() && !tmpStat.isSymbolicLink() && tmpStat.uid === process.getuid() && (tmpStat.mode & 0o777) === 0o700)
  assert.equal(tmpReal, tmp)
  tmpIdentity = { path: tmpReal, dev: tmpStat.dev, ino: tmpStat.ino, uid: tmpStat.uid }
  receipt.tmp = tmp; receipt.tmpIdentity = tmpIdentity
  const env = {
    PATH: '/usr/bin:/bin:/usr/sbin:/sbin', HOME: originalHome, TMPDIR: tmp, TMP: tmp, TEMP: tmp,
    NODE_DISABLE_COMPILE_CACHE: '1', TOCKTEAM_PARALLEL_HASH_ROOT: work, LANG: 'C', LC_ALL: 'C',
  }
  assert.equal(env.HOME, originalHome, 'HOME must remain unchanged')
  const logPath = join(work, `${phase}.log`)
  tmpFd = openSync(logPath, 'wx', 0o600)
  closeLog = () => { if (tmpFd !== undefined) { const fd = tmpFd; tmpFd = undefined; closeSync(fd) } }
  const logStat = fstatSync(tmpFd)
  assert.ok(logStat.isFile() && logStat.uid === process.getuid() && (logStat.mode & 0o077) === 0)
  child = spawn(node, [driver, phase], { cwd: repo, env, detached: true, shell: false, stdio: ['ignore', tmpFd, tmpFd] })
  receipt.rootPid = child.pid
  let resolveClose
  closePromise = new Promise(resolve => { resolveClose = resolve })
  child.once('error', error => { spawnError = String(error) })
  child.once('close', (code, signal) => { childClosed = true; resolveClose({ code, signal, ...(spawnError ? { spawnError } : {}) }) })
  closeLog()
  let childRow
  for (let attempt = 0; attempt < 80 && !childRow && !childClosed; attempt++) {
    childRow = census().find(row => row.pid === child.pid && row.parent === process.pid && row.group === child.pid && row.uid === process.getuid() && row.birth)
    if (!childRow) await delay(50)
  }
  assert.ok(childRow, 'Require a fresh PID/birth/group census row for the owned driver')
  custody.pinRoot(childRow)
  rootIdentity = childRow
  writeExclusive(`${phase}-launched.json`, { phase, node, driver, pid: child.pid, group: childRow.group, uid: childRow.uid, session: childRow.session, birth: childRow.birth, startedAt, tmp, tmpIdentity, homePreserved: process.env.HOME === originalHome })
  console.log(JSON.stringify({ phase: 'started', run: phase, root: work, pid: child.pid, tmp }))
  receipt.terminal = await superviseMainDisplayCapture({
    inspect, stop: finishCleanup, cleanup: finishCleanup, capture: () => closePromise, intervalMs: 300,
  })
  receipt.checkPassed = receipt.terminal?.code === 0 && !receipt.terminal.signal && !spawnError
  if (!receipt.checkPassed) throw new Error(`Driver phase ${phase} exited unsuccessfully`)
} catch (error) {
  receipt.failure = error?.stack ?? String(error)
  if (preflightCensusStarted && !child) receipt.preflightCensusFailure = receipt.failure
  recordFailure('phase', error)
} finally {
  try { await finishCleanup() } catch (error) { recordFailure('cleanup', error); receipt.cleanupFailure = String(error) }
  try {
    if (securityBaselineReady) observeProcesses()
    else {
      const rows = census()
      snapshot(rows)
    }
    receipt.terminalInspectionPassed = true
  } catch (error) {
    receipt.terminalInspectionPassed = false
    receipt.terminalInspectionFailure = error?.stack ?? String(error)
    recordFailure('terminal-inspection', error)
  }
  if (receipt.terminalInspectionPassed === false || receipt.remainingOwned?.length) {
    try { await stopOwnedChild() } catch (error) { receipt.terminalStopFailure = String(error); recordFailure('terminal-stop', error) }
    try {
      const rows = census()
      const state = snapshot(rows)
      receipt.remainingOwned = state.remaining
      receipt.unresolvedOwnership = state.unresolved
      receipt.unownedMarkerMatches = rows.filter(row => !custody.matchesCaptured(row) && row.command.includes(tmp ?? `${work}/${phase}-tmp`))
      receipt.unownedGroupMatches = state.unknownGroup
      receipt.finalCensusPassed = true
      receipt.processCleanupPassed = (!child || childClosed) && !receipt.stopFailure && !receipt.logCloseFailure
        && receipt.remainingOwned.length === 0 && receipt.unownedMarkerMatches.length === 0
        && receipt.unresolvedOwnership.length === 0 && receipt.unownedGroupMatches.length === 0
      if (!receipt.tmpCleanup?.removed && receipt.processCleanupPassed) receipt.tmpCleanup = removeTemporaryRoot(true)
      receipt.cleanupPassed = receipt.processCleanupPassed && receipt.tmpCleanup?.removed === true
    } catch (error) {
      receipt.finalCensusPassed = false; receipt.processCleanupPassed = false; receipt.cleanupPassed = false
      receipt.finalCensusFailure = String(error); recordFailure('terminal-final-census', error)
    }
  }
  for (const [signal, handler] of signalHandlers) process.removeListener(signal, handler)
  receipt.failures = failures
  receipt.endedAt = new Date().toISOString()
  if (securityReceiptName) receipt.securityAgentReceipt = join(work, securityReceiptName)
  try { writeExclusive(`${phase}-result.json`, receipt) }
  catch (error) { receipt.resultSaveFailure = String(error); recordFailure('result-save', error); receipt.failures = failures; process.exitCode = 1 }
  console.log(JSON.stringify({ phase: 'terminal', run: phase, terminal: receipt.terminal, failure: receipt.failure ?? '', failures: receipt.failures, processCleanupPassed: receipt.processCleanupPassed, tmpCleanup: receipt.tmpCleanup, cleanupPassed: receipt.cleanupPassed, result: join(work, `${phase}-result.json`) }))
}
if (failures.length || receipt.failure || receipt.resultSaveFailure || !receipt.checkPassed || !receipt.cleanupPassed) process.exitCode = 1
