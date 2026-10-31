import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync, spawn } from 'node:child_process'
import { closeSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, realpathSync, rmdirSync, writeFileSync, chownSync, chmodSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { collectMainDisplayProcesses, superviseMainDisplayCapture } from '/Users/taowang/projects/tockteam/scripts/tocktutor-main-display-proof.mjs'

const repo = '/Users/taowang/projects/tockteam'
const work = process.env.TOCKTEAM_CONTROLS_BUILD_ROOT
const driver = '/Users/taowang/Documents/Codex/2026-10-31/read/work/ownership-build-driver.mjs'
const node = join(repo, '.stage/node-runtime/bin/node')
const phase = process.argv[2]
assert.ok(['before', 'build', 'after'].includes(phase), 'Expected before, build, or after phase')
assert.equal(typeof work, 'string')
assert.ok(work.startsWith('/'))
assert.match(basename(work), /^raycast-controls-build\.noindex-[A-Za-z0-9][A-Za-z0-9-]{0,63}$/u)
assert.equal(dirname(work), join(repo, '.cache'))
process.chdir(repo)

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const gitHead = () => execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim()
const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))
const census = () => execFileSync('/bin/ps', ['-axo', 'pid=,ppid=,pgid=,lstart=,command='], {
  encoding: 'utf8', timeout: 5_000, env: { ...process.env, LC_ALL: 'C' },
}).split('\n').flatMap(line => {
  const match = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u)
  return match ? [{ pid: Number(match[1]), parent: Number(match[2]), group: Number(match[3]), birth: match[4], command: match[5] }] : []
})
const processIdentity = row => `${row.pid}:${row.birth}`
const initialStat = lstatSync(work)
assert.ok(initialStat.isDirectory() && !initialStat.isSymbolicLink() && initialStat.uid === process.getuid() && (initialStat.mode & 0o777) === 0o700)
const canonicalWork = realpathSync(work)
assert.equal(canonicalWork, work)
const ownerPath = join(work, 'owner.json')
const ownerStat = lstatSync(ownerPath)
assert.ok(ownerStat.isFile() && !ownerStat.isSymbolicLink() && ownerStat.uid === process.getuid() && (ownerStat.mode & 0o777) === 0o600)
const owner = JSON.parse(readFileSync(ownerPath, 'utf8'))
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
  const currentOwner = JSON.parse(readFileSync(ownerPath, 'utf8'))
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
const deadline = Date.now() + 10 * 60 * 1000
const originalHome = process.env.HOME
let preexistingSecurity = new Set()
let securityBaselineReady = false
let preflightCensusStarted = false
const observed = new Map()
const receipt = { phase, startedAt, node, driver, work, owner: workIdentity, homePreserved: process.env.HOME === originalHome }
let tmp, tmpIdentity, tmpFd, child, closePromise, childClosed = false, closeLog, interrupted = false, spawnError
let cleanupPromise, securityReceiptName
const failures = []
const signalHandlers = []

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
  const remaining = collectMainDisplayProcesses(rows, observed)
  const freshSecurity = securityBaselineReady ? rows.filter(row => /\/SecurityAgent(?:\s|$)/u.test(row.command) && !preexistingSecurity.has(processIdentity(row))) : []
  if (freshSecurity.length && !securityReceiptName) {
    const filename = `${phase}-security-agent.json`
    const evidence = { phase, detectedAt: new Date().toISOString(), rows: freshSecurity.map(row => ({ pid: row.pid, birth: row.birth, command: row.command })) }
    writeExclusive(filename, evidence)
    securityReceiptName = filename
    receipt.securityAgent = evidence
    receipt.securityAgentReceipt = join(work, filename)
  }
  if (freshSecurity.length) throw new Error('A new SecurityAgent process appeared; CPU build phase stopped')
  if (receipt.cleanupFinishedAt && remaining.length) throw new Error('Owned build actors remained after cleanup')
  assertWork()
  assert.ok(Date.now() < deadline, 'Ten-minute phase deadline exceeded')
  assert.ok(!interrupted, 'Phase was interrupted')
  return rows
}

async function stopOwnedChild() {
  if (!child) return
  let failure
  for (let attempt = 0; attempt < 3; attempt++) {
    let remaining
    try {
      remaining = collectMainDisplayProcesses(census(), observed)
    } catch (error) { failure ??= error }
    const signal = attempt < 2 ? 'SIGTERM' : 'SIGKILL'
    // The retained handle owns the root; a retired numeric process group does not.
    if (!childClosed && child.exitCode === null && child.signalCode === null) {
      try { child.kill(signal) } catch (error) { if (error.code !== 'ESRCH') failure ??= error }
    }
    for (const row of remaining ?? []) {
      if (row.pid === child.pid) continue
      try {
        const live = census().find(candidate => processIdentity(candidate) === processIdentity(row))
        if (!live) continue
        try { process.kill(live.pid, signal) }
        catch (error) { if (error.code !== 'ESRCH') failure ??= error }
      } catch (error) { failure ??= error }
    }
    if (childClosed && remaining?.length === 0) break
    await delay(attempt < 2 ? 500 : 250)
  }
  if (closePromise) {
    let timer
    try {
      const terminal = await Promise.race([closePromise, new Promise(resolve => { timer = setTimeout(resolve, 5_000) })])
      if (terminal) { childClosed = true; receipt.childTerminal = terminal }
      else failure ??= new Error('Build child close event timed out')
    } finally { clearTimeout(timer) }
  } else failure ??= new Error('Build child close observer was not installed')
  try { assert.equal(collectMainDisplayProcesses(census(), observed).length, 0, 'All owned process actors must stop') }
  catch (error) { failure ??= error }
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
    receipt.observed = [...observed.values()]
    let finalCensusPassed = false
    try {
      const rows = census()
      receipt.remainingOwned = collectMainDisplayProcesses(rows, observed)
      receipt.unownedMarkerMatches = rows.filter(row => !observed.has(processIdentity(row)) && row.command.includes(tmp ?? `${work}/${phase}-tmp`))
      receipt.unownedGroupMatches = rows.filter(row => row.group === child?.pid && !observed.has(processIdentity(row)))
      finalCensusPassed = true
    } catch (error) {
      cleanupErrors.push(error); recordFailure('final-census', error); receipt.finalCensusFailure = String(error)
      receipt.remainingOwned = null; receipt.unownedMarkerMatches = null; receipt.unownedGroupMatches = null
    }
    receipt.finalCensusPassed = finalCensusPassed
    receipt.processCleanupPassed = (!child || childClosed) && cleanupErrors.length === 0 && finalCensusPassed
      && receipt.remainingOwned.length === 0 && receipt.unownedMarkerMatches.length === 0
      && receipt.unownedGroupMatches.length === 0
    receipt.tmpCleanup = removeTemporaryRoot(receipt.processCleanupPassed)
    receipt.cleanupPassed = receipt.processCleanupPassed && receipt.tmpCleanup.removed
    receipt.homePreserved = process.env.HOME === originalHome
    receipt.cleanupFinishedAt = new Date().toISOString()
    if (!receipt.tmpCleanup.removed && receipt.tmpCleanup.failure) {
      recordFailure('temporary-cleanup', receipt.tmpCleanup.failure)
    }
    if (cleanupErrors.length) throw new AggregateError(cleanupErrors, 'Owned build cleanup failed')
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
    ...process.env, TMPDIR: tmp, TMP: tmp, TEMP: tmp, NODE_DISABLE_COMPILE_CACHE: '1',
    PNPM_CONFIG_IGNORE_SCRIPTS: 'true', PNPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS: 'false',
    PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN: 'false', pnpm_config_verify_deps_before_run: 'false',
    PNPM_CONFIG_IGNORE_PNPMFILE: 'true', PNPM_CONFIG_UPDATE_NOTIFIER: 'false',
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
    childRow = census().find(row => row.pid === child.pid && row.parent === process.pid && row.group === child.pid)
    if (!childRow) await delay(50)
  }
  assert.ok(childRow, 'Require a fresh PID/birth/group census row for the owned driver')
  observed.set(processIdentity(childRow), childRow)
  writeExclusive(`${phase}-launched.json`, { phase, node, driver, pid: child.pid, group: childRow.group, birth: childRow.birth, startedAt, tmp, tmpIdentity, homePreserved: process.env.HOME === originalHome })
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
      collectMainDisplayProcesses(rows, observed)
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
      receipt.remainingOwned = collectMainDisplayProcesses(rows, observed)
      receipt.unownedMarkerMatches = rows.filter(row => !observed.has(processIdentity(row)) && row.command.includes(tmp ?? `${work}/${phase}-tmp`))
      receipt.unownedGroupMatches = rows.filter(row => row.group === child?.pid && !observed.has(processIdentity(row)))
      receipt.finalCensusPassed = true
      receipt.processCleanupPassed = (!child || childClosed) && !receipt.stopFailure && !receipt.logCloseFailure
        && receipt.remainingOwned.length === 0 && receipt.unownedMarkerMatches.length === 0
        && receipt.unownedGroupMatches.length === 0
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
