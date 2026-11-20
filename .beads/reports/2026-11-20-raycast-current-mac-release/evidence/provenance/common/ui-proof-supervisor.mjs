import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { hasOwnedChildRetired, spawnOwnedChild, watchTrackedChild } from '/Users/taowang/projects/tockteam/scripts/trusted-raycast-process.mjs'

const ROOT = '/Users/taowang/projects/tockteam'
const WORK = dirname(fileURLToPath(import.meta.url))
const NODE = join(ROOT, '.stage/node-runtime/bin/node')
const NODE_BYTES = 121911744
const NODE_SHA256 = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const WORKER = join(WORK, 'ui-proof-worker.mjs')
const TEMP_PARENT = '/private/var/tmp'
const STDOUT_LIMIT = 8 * 1024 * 1024
const STDERR_LIMIT = 1 * 1024 * 1024
const CENSUS_LIMIT = 4 * 1024 * 1024
const PHASE_LIMIT_MS = 45 * 60 * 1000
const phaseNames = new Set(['command-preferences', 'common-default'])
const identityKeys = ['dev', 'ino', 'uid', 'gid', 'mode']
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const workIdentity = stat => ({ dev: stat.dev, ino: stat.ino, uid: stat.uid, gid: stat.gid, mode: stat.mode })
const processId = row => `${row.pid}:${row.birth}`
const isSecurityAgent = row => /(?:^|\/|\()SecurityAgent(?:[ )]|$)/u.test(row.command)

function exactKeys(value, keys, label) {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value), `${label} must be an object`)
  assert.deepEqual(Object.keys(value).sort(), [...keys].sort(), `${label} has an unexpected shape`)
}
function assertWork(identity) {
  const stat = fs.lstatSync(WORK)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink(), 'Private work directory changed type')
  assert.equal(fs.realpathSync(WORK), WORK)
  assert.deepEqual(workIdentity(stat), workIdentity(identity), 'Private work directory identity changed')
  assert.equal(stat.mode & 0o777, 0o700, 'Private work directory mode changed')
}
function readRegular(path, label, maximum = 256 * 1024 * 1024) {
  assert.ok(isAbsolute(path) && resolve(path) === path, `${label} must be canonical and absolute`)
  const before = fs.lstatSync(path)
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.nlink === 1, `${label} must be a single-link regular file`)
  assert.equal(fs.realpathSync(path), path)
  assert.equal(before.uid, process.getuid())
  assert.ok(before.size >= 0 && before.size <= maximum, `${label} exceeds its bound`)
  const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
  try {
    const same = stat => assert.deepEqual([stat.dev, stat.ino, stat.uid, stat.gid, stat.mode, stat.size, stat.nlink],
      [before.dev, before.ino, before.uid, before.gid, before.mode, before.size, before.nlink], `${label} changed while reading`)
    same(fs.fstatSync(fd))
    const bytes = Buffer.alloc(before.size); let offset = 0
    while (offset < bytes.length) {
      const count = fs.readSync(fd, bytes, offset, bytes.length - offset, offset)
      assert.ok(count > 0, `${label} shrank during read`); offset += count
    }
    assert.equal(fs.readSync(fd, Buffer.alloc(1), 0, 1, offset), 0, `${label} grew during read`)
    same(fs.fstatSync(fd)); same(fs.lstatSync(path)); assert.equal(fs.realpathSync(path), path)
    return { bytes, identity: { dev: before.dev, ino: before.ino, uid: before.uid, gid: before.gid, mode: before.mode, size: before.size } }
  } finally { fs.closeSync(fd) }
}
function git(...args) {
  return execFileSync('/usr/bin/git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-C', ROOT, ...args], {
    encoding: 'utf8', timeout: 10000, maxBuffer: 2 * 1024 * 1024,
    env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', GIT_OPTIONAL_LOCKS: '0' },
  }).trimEnd()
}
function pinNode() {
  assert.equal(fs.realpathSync(NODE), NODE)
  const file = readRegular(NODE, 'staged Node runtime', 256 * 1024 * 1024)
  assert.equal(file.bytes.length, NODE_BYTES); assert.equal(sha(file.bytes), NODE_SHA256)
}
function readPlan(phase, workStat) {
  assertWork(workStat)
  assert.equal(process.env.HOME, '/Users/taowang', 'Supervisor must preserve HOME')
  const ownerFile = readRegular(join(WORK, 'owner.json'), 'UI proof owner', 1024 * 1024)
  const owner = JSON.parse(ownerFile.bytes.toString('utf8'))
  exactKeys(owner, ['schema', 'ready', 'root', 'head', 'workIdentity', 'workerSha256', 'supervisorSha256', 'packageInputs', 'buildInputs', 'buildAfter', 'packageProof', 'playwrightBindings', 'uiTools'], 'UI proof owner')
  assert.equal(owner.schema, 'owned-current-packaged-ui-owner/v1'); assert.equal(owner.ready, true)
  assert.equal(owner.root, ROOT); assert.match(owner.head, /^[a-f0-9]{40}$/u)
  exactKeys(owner.workIdentity, identityKeys, 'UI proof work identity'); assert.deepEqual(owner.workIdentity, workIdentity(workStat))
  for (const key of ['workerSha256', 'supervisorSha256']) assert.match(owner[key], /^[a-f0-9]{64}$/u)
  const planPath = join(WORK, `${phase}.plan.json`), planFile = readRegular(planPath, `${phase} plan`, 1024 * 1024)
  const plan = JSON.parse(planFile.bytes.toString('utf8'))
  exactKeys(plan, ['schema', 'ready', 'root', 'head', 'workIdentity', 'phase', 'ownerSha256', 'workerSha256', 'supervisorSha256'], `${phase} plan`)
  assert.equal(plan.schema, 'owned-current-packaged-ui-plan/v1'); assert.equal(plan.ready, true)
  assert.equal(plan.root, ROOT); assert.equal(plan.head, owner.head); assert.equal(plan.phase, phase)
  assert.deepEqual(plan.workIdentity, owner.workIdentity); assert.equal(plan.ownerSha256, sha(ownerFile.bytes))
  assert.equal(plan.workerSha256, owner.workerSha256); assert.equal(plan.supervisorSha256, owner.supervisorSha256)
  const worker = readRegular(WORKER, 'UI proof worker')
  const supervisor = readRegular(fileURLToPath(import.meta.url), 'UI proof supervisor')
  assert.equal(sha(worker.bytes), owner.workerSha256, 'Worker source changed after sealing')
  assert.equal(sha(supervisor.bytes), owner.supervisorSha256, 'Supervisor source changed after sealing')
  exactKeys(owner.uiTools, ['path', 'sha256'], 'UI tool inputs pin')
  assert.equal(owner.uiTools.path, join(WORK, 'ui-tools.json'))
  assert.equal(sha(readRegular(owner.uiTools.path, 'UI tool inputs').bytes), owner.uiTools.sha256)
  assert.equal(git('rev-parse', 'HEAD'), owner.head, 'Repository HEAD differs from the plan')
  assert.equal(git('status', '--porcelain=v1', '--untracked-files=all', '--ignore-submodules=none'), '', 'Repository must be clean')
  assert.equal(process.platform, 'darwin'); assert.equal(process.arch, 'arm64'); assert.equal(process.version, 'v24.20.0')
  assert.equal(fs.realpathSync(process.execPath), NODE); pinNode(); assertWork(workStat)
  return { owner, ownerSha256: sha(ownerFile.bytes), plan, planSha256: sha(planFile.bytes), workerSha256: sha(worker.bytes), supervisorSha256: sha(supervisor.bytes) }
}
function ensureFresh(phase, identity) {
  for (const name of [`${phase}-supervisor.json`, `${phase}-worker.json`, `${phase}-stdout.log`, `${phase}-stderr.log`, `${phase}-failure.json`, `security-agent-${phase}.json`, `output-limit-${phase}.json`]) {
    assertWork(identity); assert.equal(fs.existsSync(join(WORK, name)), false, `Refusing to replay existing phase artifact: ${name}`)
  }
}
function savePrivate(name, value, identity) {
  assertWork(identity)
  const path = join(WORK, name), bytes = Buffer.from(`${JSON.stringify(value, null, 2)}\n`)
  const fd = fs.openSync(path, 'wx', 0o600)
  try { assertWork(identity); fs.writeFileSync(fd, bytes); fs.fsyncSync(fd); assert.equal(fs.fstatSync(fd).size, bytes.length) }
  finally { fs.closeSync(fd) }
  assertWork(identity)
  return { path, bytes: bytes.length, sha256: sha(bytes) }
}
function openLog(name, identity) {
  assertWork(identity)
  const path = join(WORK, name), fd = fs.openSync(path, 'wx', 0o600)
  try {
    const stat = fs.fstatSync(fd)
    assert.equal(stat.mode & 0o777, 0o600); assertWork(identity)
    return { path, fd, identity: workIdentity(stat) }
  } catch (error) { fs.closeSync(fd); throw error }
}
function describeLog(log, identity) {
  assertWork(identity)
  const stat = fs.lstatSync(log.path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink())
  assert.equal(fs.realpathSync(log.path), log.path)
  assert.deepEqual(workIdentity(stat), log.identity)
  if (stat.size > 16 * 1024 * 1024) return { path: log.path, bytes: stat.size, sha256: null, hashComplete: false }
  const file = readRegular(log.path, 'original proof log', 16 * 1024 * 1024)
  assert.deepEqual(workIdentity(file.identity), log.identity)
  assertWork(identity)
  return { path: log.path, bytes: file.bytes.length, sha256: sha(file.bytes), hashComplete: true }
}
function makeTemporary() {
  assert.equal(fs.realpathSync(TEMP_PARENT), TEMP_PARENT)
  const path = fs.mkdtempSync(join(TEMP_PARENT, 'tt-packaged-ui.noindex-'))
  fs.chmodSync(path, 0o700)
  if (fs.lstatSync(path).gid !== process.getgid()) fs.chownSync(path, process.getuid(), process.getgid())
  const stat = fs.lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink()); assert.equal(stat.uid, process.getuid()); assert.equal(stat.mode & 0o777, 0o700)
  assert.equal(stat.gid, process.getgid())
  return { path, identity: workIdentity(stat) }
}
function assertTemporary(temp) {
  const stat = fs.lstatSync(temp.path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink()); assert.equal(fs.realpathSync(temp.path), temp.path)
  assert.deepEqual(workIdentity(stat), temp.identity); assert.equal(stat.mode & 0o777, 0o700)
}
function census() {
  const output = execFileSync('/bin/ps', ['-ww', '-axo', 'pid=,ppid=,pgid=,uid=,lstart=,command='], {
    encoding: 'utf8', timeout: 5000, maxBuffer: CENSUS_LIMIT,
    env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C' },
  })
  assert.ok(Buffer.byteLength(output) <= CENSUS_LIMIT, 'Full process census exceeded its bound')
  return output.split('\n').flatMap(line => {
    const match = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u)
    return match ? [{ pid: Number(match[1]), parent: Number(match[2]), group: Number(match[3]), uid: Number(match[4]), birth: match[5].trim(), command: match[6] }] : []
  })
}
async function main() {
  const phase = process.argv[2]
  assert.deepEqual(process.argv.slice(2), [phase], 'Supervisor accepts exactly one phase argument')
  assert.ok(phaseNames.has(phase), 'Usage: ui-proof-supervisor.mjs command-preferences|common-default')
  const workStat = fs.lstatSync(WORK), identity = workIdentity(workStat)
  assertWork(identity); assert.equal(workStat.uid, process.getuid()); assert.equal(workStat.gid, process.getgid())
  assert.equal(workStat.mode & 0o777, 0o700); process.umask(0o022)
  const initial = readPlan(phase, workStat); ensureFresh(phase, identity)
  const baseline = new Set(census().filter(isSecurityAgent).map(processId))
  assert.equal(baseline.size, 0, 'Existing SecurityAgent requires examination before UI proof')
  const temp = makeTemporary(), home = process.env.HOME
  const env = {
    HOME: home, PATH: `${dirname(NODE)}:/usr/bin:/bin`, LANG: 'C', LC_ALL: 'C',
    NODE_DISABLE_COMPILE_CACHE: '1', TMPDIR: temp.path, TMP: temp.path, TEMP: temp.path,
    GIT_OPTIONAL_LOCKS: '0', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.fsmonitor', GIT_CONFIG_VALUE_0: 'false',
  }
  const stdout = openLog(`${phase}-stdout.log`, identity), stderr = openLog(`${phase}-stderr.log`, identity)
  const observed = new Map(), startedAt = new Date().toISOString(), deadline = Date.now() + PHASE_LIMIT_MS
  let child, closePromise, ownedStop, stopping, watchTimer, deadlineTimer, closeResult, failure, securityEvent, outputLimitEvent
  let rootObserved = false, finalRows = [], finalCensusComplete = false, originalGroupRetired = false
  const noteFailure = error => { failure ??= { name: error?.name ?? 'Error', message: String(error?.message ?? error).slice(0, 3000) } }
  const stopOriginal = () => {
    if (!child || !ownedStop) return Promise.resolve()
    if (!stopping) stopping = Promise.resolve().then(() => ownedStop(500)).then(() => { originalGroupRetired = hasOwnedChildRetired(child, { group: true }) }).catch(noteFailure)
    return stopping
  }
  const inspect = () => {
    assertWork(identity); assertTemporary(temp)
    assert.ok(Date.now() < deadline, `${phase} exceeded its 45-minute deadline`)
    const rows = census(), unexpected = rows.filter(row => isSecurityAgent(row) && !baseline.has(processId(row)))
    if (unexpected.length && !securityEvent) {
      securityEvent = { at: new Date().toISOString(), phase, rows: unexpected }
      savePrivate(`security-agent-${phase}.json`, securityEvent, identity)
      throw Error('A new SecurityAgent was observed; retiring the original proof group')
    }
    const live = new Set(rows.filter(row => observed.has(processId(row))).map(row => row.pid))
    if (child?.pid) {
      const root = rows.find(row => row.pid === child.pid && row.parent === process.pid && row.group === child.pid)
      if (root) { rootObserved = true; observed.set(processId(root), root); live.add(root.pid) }
    }
    let changed = true
    while (changed) {
      changed = false
      for (const row of rows) if (live.has(row.parent) && !live.has(row.pid)) { observed.set(processId(row), row); live.add(row.pid); changed = true }
    }
    const outBytes = fs.fstatSync(stdout.fd).size, errBytes = fs.fstatSync(stderr.fd).size
    if ((outBytes >= STDOUT_LIMIT || errBytes >= STDERR_LIMIT) && !outputLimitEvent) {
      outputLimitEvent = { at: new Date().toISOString(), phase, stdoutBytes: outBytes, stderrBytes: errBytes, limits: { stdout: STDOUT_LIMIT, stderr: STDERR_LIMIT } }
      savePrivate(`output-limit-${phase}.json`, outputLimitEvent, identity)
      throw Error('Proof worker exceeded its bounded output logs')
    }
    return rows
  }
  const onSignal = signal => { noteFailure(new Error(`Supervisor received ${signal}`)); void stopOriginal() }
  const onSigint = () => onSignal('SIGINT'), onSigterm = () => onSignal('SIGTERM'), onSighup = () => onSignal('SIGHUP')
  process.once('SIGINT', onSigint); process.once('SIGTERM', onSigterm); process.once('SIGHUP', onSighup)
  try {
    assert.deepEqual(fs.readdirSync(temp.path), [], 'Private TMP root is not empty')
    assert.equal(process.env.HOME, home)
    const launch = readPlan(phase, workStat)
    assert.equal(launch.planSha256, initial.planSha256); assert.equal(launch.ownerSha256, initial.ownerSha256)
    assert.equal(launch.workerSha256, initial.workerSha256); assert.equal(launch.supervisorSha256, initial.supervisorSha256)
    child = spawnOwnedChild(NODE, [WORKER, phase], { cwd: ROOT, env, detached: true, shell: false, stdio: ['ignore', stdout.fd, stderr.fd] })
    ownedStop = watchTrackedChild(child)
    closePromise = new Promise((resolveClose, rejectClose) => { child.once('error', rejectClose); child.once('close', (code, signal) => { closeResult = { code, signal }; resolveClose(closeResult) }) })
    closePromise.catch(() => {})
    inspect()
    watchTimer = setInterval(() => { try { inspect() } catch (error) { noteFailure(error); void stopOriginal() } }, 500)
    deadlineTimer = setTimeout(() => { noteFailure(new Error(`${phase} exceeded its 45-minute deadline`)); void stopOriginal() }, PHASE_LIMIT_MS)
    await closePromise
  } catch (error) {
    noteFailure(error); await stopOriginal(); if (closePromise) await closePromise.catch(() => {})
  } finally {
    clearInterval(watchTimer); clearTimeout(deadlineTimer); await stopOriginal()
    process.off('SIGINT', onSigint); process.off('SIGTERM', onSigterm); process.off('SIGHUP', onSighup)
    try { finalRows = child ? inspect() : census(); finalCensusComplete = true }
    catch (error) { noteFailure(error); try { finalRows = census(); finalCensusComplete = true } catch (nested) { noteFailure(nested) } }
    for (const log of [stdout, stderr]) { try { assertWork(identity); fs.fsyncSync(log.fd) } catch (error) { noteFailure(error) } finally { try { fs.closeSync(log.fd) } catch (error) { noteFailure(error) } } }
  }
  let finalPlan
  try {
    finalPlan = readPlan(phase, workStat)
    assert.equal(finalPlan.ownerSha256, initial.ownerSha256, 'Owner changed during the UI proof')
    assert.equal(finalPlan.planSha256, initial.planSha256, 'Phase plan changed during the UI proof')
    assert.equal(finalPlan.workerSha256, initial.workerSha256); assert.equal(finalPlan.supervisorSha256, initial.supervisorSha256)
  } catch (error) { noteFailure(error) }
  const remaining = [...observed.values()].filter(saved => finalRows.some(row => processId(row) === processId(saved)))
  const groupRemaining = child?.pid ? finalRows.filter(row => row.group === child.pid) : []
  const unownedTempRows = finalRows.filter(row => row.command.includes(temp.path) && !observed.has(processId(row)))
  if (child && !rootObserved) noteFailure(new Error('Original detached worker identity was not observed'))
  if (child && !originalGroupRetired) noteFailure(new Error('Original proof process group did not retire'))
  if (remaining.length || groupRemaining.length || unownedTempRows.length) noteFailure(new Error('Observed proof process tree or group remains'))
  if (closeResult?.code !== 0 || closeResult?.signal !== null) noteFailure(new Error('Proof worker did not exit normally'))
  if (!finalCensusComplete) noteFailure(new Error('Final complete process census was unavailable'))
  let tempResidue = [], tempRetired = false
  try {
    assertTemporary(temp); tempResidue = fs.readdirSync(temp.path).sort()
    if (!failure && tempResidue.length === 0 && child && rootObserved && originalGroupRetired && finalCensusComplete && remaining.length === 0 && groupRemaining.length === 0) {
      assertTemporary(temp); fs.rmdirSync(temp.path); tempRetired = true
    } else if (tempResidue.length) noteFailure(new Error('Private TMP has residue; preserved for review'))
    else if (!tempRetired) noteFailure(new Error('Private TMP lacks a complete retirement certificate; preserved'))
  } catch (error) { noteFailure(error) }
  const report = {
    schema: 'owned-current-packaged-ui-supervisor-result/v1', phase, startedAt, endedAt: new Date().toISOString(),
    ownerSha256: initial.ownerSha256, planSha256: initial.planSha256, workerSha256: initial.workerSha256, finalOwnerSha256: finalPlan?.ownerSha256 ?? null, finalPlanSha256: finalPlan?.planSha256 ?? null,
    worker: child ? { pid: child.pid, close: closeResult, retired: originalGroupRetired } : null,
    observedProcesses: [...observed.values()], finalCensusComplete, remaining, groupRemaining, unownedTempRows,
    logs: [stdout, stderr].map(log => describeLog(log, identity)),
    temporary: { path: temp.path, identity: temp.identity, residue: tempResidue, retired: tempRetired }, failure,
    inactiveAppScopedOnly: true, mainDisplayAuthorizedFlagPassed: true, globalInput: false, systemInstall: false,
  }
  const terminal = savePrivate(`${phase}-supervisor.json`, report, identity)
  console.log(JSON.stringify({ phase: `${phase}-supervisor-terminal`, terminal, success: !failure && tempRetired }))
  if (failure) { savePrivate(`${phase}-failure.json`, { phase, terminal, failure }, identity); throw Error(`Packaged UI supervisor failed; immutable receipts retained`) }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
