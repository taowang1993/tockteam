import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { hasOwnedChildRetired, spawnOwnedChild, watchTrackedChild } from '/Users/taowang/projects/tockteam/scripts/trusted-raycast-process.mjs'

const ROOT = '/Users/taowang/projects/tockteam'
const WORK = dirname(fileURLToPath(import.meta.url))
const NODE = join(ROOT, '.stage/node-runtime/bin/node')
const NODE_BYTES = 121911744
const NODE_SHA256 = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const WORKER = join(WORK, 'build-worker.mjs')
const PLAN = join(WORK, 'immutablelaunch-plan.json')
const OWNER = join(WORK, 'owner.json')
const SOURCE_GATE = '/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/current-root-prefs-integrated.noindex-kicNJN/root-terminal-acceptance.json'
const TEMP_PARENT = '/private/var/tmp'
const PHASES = new Set(['before', 'build1', 'build2', 'stage', 'after'])
const STDOUT_LIMIT = 8 * 1024 * 1024
const STDERR_LIMIT = 1 * 1024 * 1024
const PHASE_LIMIT_MS = 15 * 60 * 1000
const CENSUS_LIMIT = 4 * 1024 * 1024
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const identityKeys = ['dev', 'ino', 'uid', 'gid', 'mode']
const id = row => `${row.pid}:${row.birth}`
const securityAgent = row => /(?:^|\/|\()SecurityAgent(?:[ )]|$)/u.test(row.command)

function exactKeys(value, keys, label) {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value), `${label} must be an object`)
  assert.deepEqual(Object.keys(value).sort(), [...keys].sort(), `${label} has an unexpected shape`)
}

function workIdentity(stat) {
  return { dev: stat.dev, ino: stat.ino, uid: stat.uid, gid: stat.gid, mode: stat.mode }
}

function readRegular(path, label, { maximum = 32 * 1024 * 1024, mode = 0o600 } = {}) {
  assert.ok(isAbsolute(path), `${label} path must be absolute`)
  const before = fs.lstatSync(path)
  assert.ok(before.isFile() && !before.isSymbolicLink(), `${label} must be a regular nonlinked file`)
  assert.equal(fs.realpathSync(path), path, `${label} path must be canonical`)
  assert.equal(before.uid, process.getuid(), `${label} must belong to this user`)
  assert.equal(before.mode & 0o777, mode, `${label} mode changed`)
  assert.ok(before.size <= maximum, `${label} exceeds its byte bound`)
  const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
  try {
    const opened = fs.fstatSync(fd)
    assert.deepEqual([opened.dev, opened.ino, opened.uid, opened.gid, opened.mode], [before.dev, before.ino, before.uid, before.gid, before.mode], `${label} identity changed while opening`)
    const bytes = fs.readFileSync(fd)
    assert.ok(bytes.length <= maximum, `${label} exceeds its byte bound`)
    return { bytes, identity: { dev: before.dev, ino: before.ino, uid: before.uid, gid: before.gid, mode: before.mode, size: before.size } }
  } finally {
    fs.closeSync(fd)
  }
}

function git(...args) {
  return execFileSync('/usr/bin/git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-C', ROOT, ...args], {
    encoding: 'utf8', timeout: 10_000, maxBuffer: 1024 * 1024,
    env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', GIT_OPTIONAL_LOCKS: '0' },
  }).trimEnd()
}

function census() {
  const output = execFileSync('/bin/ps', ['-ww', '-axo', 'pid=,ppid=,pgid=,uid=,lstart=,command='], {
    encoding: 'utf8', timeout: 5_000, maxBuffer: CENSUS_LIMIT,
    env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C' },
  })
  assert.ok(Buffer.byteLength(output) <= CENSUS_LIMIT, 'Full process census exceeded its bound')
  return output.split('\n').flatMap(line => {
    const match = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u)
    if (!match) return []
    return [{ pid: Number(match[1]), parent: Number(match[2]), group: Number(match[3]), uid: Number(match[4]), birth: match[5].trim(), command: match[6] }]
  })
}

function assertWork(stat) {
  const resolved = fs.realpathSync(WORK)
  const current = fs.lstatSync(WORK)
  assert.equal(resolved, WORK, 'Private build work directory was redirected')
  assert.ok(current.isDirectory() && !current.isSymbolicLink(), 'Private build work directory changed type')
  assert.deepEqual(workIdentity(current), workIdentity(stat), 'Private build work directory identity changed')
  assert.equal(current.mode & 0o777, 0o700, 'Private build work directory mode changed')
}

function workPath(name, workStat) {
  assert.match(name, /^[a-z0-9][a-z0-9.-]*$/u, 'Invalid private receipt name')
  assertWork(workStat)
  const path = join(WORK, name)
  assert.equal(dirname(path), WORK)
  assertWork(workStat)
  return path
}

function savePrivate(name, value, workStat) {
  const path = workPath(name, workStat)
  const fd = fs.openSync(path, 'wx', 0o600)
  try {
    assertWork(workStat)
    const bytes = Buffer.from(`${JSON.stringify(value, null, 2)}\n`)
    fs.writeFileSync(fd, bytes)
    fs.fsyncSync(fd)
    assertWork(workStat)
    const stat = fs.fstatSync(fd)
    assert.equal(stat.mode & 0o777, 0o600, `${name} mode changed`)
    assert.equal(stat.size, bytes.length, `${name} byte count changed`)
  } finally {
    fs.closeSync(fd)
  }
  assertWork(workStat)
  const saved = readRegular(path, name)
  assert.equal(sha256(saved.bytes), sha256(Buffer.from(`${JSON.stringify(value, null, 2)}\n`)), `${name} receipt bytes changed`)
  assertWork(workStat)
  return { path, bytes: saved.bytes.length, sha256: sha256(saved.bytes) }
}

function openPrivateLog(name, workStat) {
  const path = workPath(name, workStat)
  const fd = fs.openSync(path, 'wx', 0o600)
  try {
    assertWork(workStat)
    const stat = fs.fstatSync(fd)
    assert.equal(stat.mode & 0o777, 0o600, `${name} mode changed`)
    assertWork(workStat)
    return { path, fd, identity: workIdentity(stat) }
  } catch (error) {
    fs.closeSync(fd)
    throw error
  }
}

function describeLog(log, maximum, workStat) {
  assertWork(workStat)
  const stat = fs.lstatSync(log.path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink(), 'Worker log changed type')
  assert.equal(fs.realpathSync(log.path), log.path, 'Worker log was redirected')
  assert.deepEqual(workIdentity(stat), log.identity, 'Worker log identity changed')
  if (stat.size > maximum) return { path: log.path, bytes: stat.size, sha256: null, hashComplete: false, exceeded: true }
  const item = readRegular(log.path, 'worker log', { maximum })
  assert.deepEqual(workIdentity(item.identity), log.identity, 'Worker log identity changed while reading')
  assertWork(workStat)
  return { path: log.path, bytes: item.bytes.length, sha256: sha256(item.bytes), hashComplete: true, exceeded: false }
}

function pinNodeRuntime() {
  const nodeFile = readRegular(NODE, 'staged Node runtime', { mode: 0o755, maximum: 128 * 1024 * 1024 })
  assert.equal(nodeFile.bytes.length, NODE_BYTES, 'Staged Node byte count changed')
  assert.equal(sha256(nodeFile.bytes), NODE_SHA256, 'Staged Node digest changed')
}

function pinPlan(workStat, phase) {
  assertWork(workStat)
  const planFile = readRegular(PLAN, 'immutablelaunch-plan.json')
  const plan = JSON.parse(planFile.bytes.toString('utf8'))
  exactKeys(plan, ['schema', 'ready', 'head', 'workidentity', 'workerSHA', 'ownerSHA', 'supervisorSHA', 'sourceGateProof'], 'Launch plan')
  assert.equal(plan.schema, 'owned-current-release-build-launch-plan/v1')
  assert.equal(plan.ready, true, 'Launch plan is not ready')
  assert.match(plan.head, /^[a-f0-9]{40}$/u)
  exactKeys(plan.workidentity, identityKeys, 'Launch plan work identity')
  assert.deepEqual(plan.workidentity, workIdentity(workStat), 'Launch plan names a different private work directory')
  for (const key of ['workerSHA', 'ownerSHA', 'supervisorSHA']) assert.match(plan[key], /^[a-f0-9]{64}$/u, `${key} is invalid`)
  exactKeys(plan.sourceGateProof, ['path', 'sha256'], 'Source gate proof pin')
  assert.equal(plan.sourceGateProof.path, SOURCE_GATE, 'Unexpected source gate proof path')
  assert.match(plan.sourceGateProof.sha256, /^[a-f0-9]{64}$/u)

  const ownerFile = readRegular(OWNER, 'owner.json')
  assert.equal(sha256(ownerFile.bytes), plan.ownerSHA, 'Owner bytes do not match the immutable plan')
  const owner = JSON.parse(ownerFile.bytes.toString('utf8'))
  assert.equal(owner.schema, 'owned-current-release-build-owner/v1')
  assert.equal(owner.ready, true, 'Owner is not ready')
  assert.equal(owner.root, ROOT)
  assert.equal(owner.head, plan.head)
  assert.equal(owner.workerSha256, plan.workerSHA)
  for (const key of ['dev', 'ino', 'uid', 'mode']) assert.equal(owner[key], workStat[key], `Owner ${key} differs from the private work directory`)
  if (Object.hasOwn(owner, 'gid')) assert.equal(owner.gid, workStat.gid, 'Owner gid differs from the private work directory')

  const workerFile = readRegular(WORKER, 'build-worker.mjs')
  assert.equal(sha256(workerFile.bytes), plan.workerSHA, 'Build worker source changed after pinning')
  const supervisorFile = readRegular(fileURLToPath(import.meta.url), 'build-supervisor.mjs')
  assert.equal(sha256(supervisorFile.bytes), plan.supervisorSHA, 'Build supervisor source changed after pinning')
  const proofFile = readRegular(SOURCE_GATE, 'source gate acceptance')
  assert.equal(sha256(proofFile.bytes), plan.sourceGateProof.sha256, 'Source gate proof changed after pinning')
  const proof = JSON.parse(proofFile.bytes.toString('utf8'))
  assert.equal(proof.task, 'tockteam-qwzg.7.3.6')
  assert.equal(proof.head, plan.head)
  assert.equal(proof.sourceGateAccepted, true)
  assert.equal(proof.originalGroupRetired, true)
  assert.equal(proof.temporaryRetired, true)
  assert.equal(proof.originalOuterExitCode, 1, 'Preserve the original outer failure code')
  assert.ok(proof.originalOuterFailurePreserved, 'The accepted supplemental cleanup must preserve its original failure')
  assert.ok(proof.counts && proof.counts.fail === 0 && proof.counts.cancelled === 0 && proof.counts.pass > 0)
  assert.equal(proof.counts.tests, proof.counts.pass + proof.counts.skipped)

  assert.equal(git('rev-parse', 'HEAD'), plan.head, 'Repository HEAD differs from the launch plan')
  assert.equal(git('status', '--porcelain=v1', '--untracked-files=all', '--ignore-submodules=none'), '', 'Repository is not clean')
  assert.equal(process.platform, 'darwin', 'The approved staged build is macOS-only')
  assert.equal(process.version, 'v24.20.0', 'Run the supervisor with the pinned Node 24 runtime')
  assert.equal(fs.realpathSync(process.execPath), fs.realpathSync(NODE), 'Run the supervisor with the staged Node binary')
  pinNodeRuntime()
  assert.ok(PHASES.has(phase), 'Unknown build phase')
  assertWork(workStat)
  return {
    plan, planSha256: sha256(planFile.bytes), planIdentity: planFile.identity,
    ownerSha256: sha256(ownerFile.bytes), workerSha256: sha256(workerFile.bytes), supervisorSha256: sha256(supervisorFile.bytes),
    sourceGateProof: { path: SOURCE_GATE, bytes: proofFile.bytes.length, sha256: sha256(proofFile.bytes), originalOuterExitCode: proof.originalOuterExitCode },
  }
}

function ensureFreshPhase(phase, workStat) {
  for (const name of [`${phase}.json`, `worker-failure-${phase}.json`, `supervisor-${phase}.json`, `supervisor-${phase}.stdout.log`, `supervisor-${phase}.stderr.log`, `security-agent-${phase}.json`, `output-limit-${phase}.json`]) {
    const path = workPath(name, workStat)
    assert.equal(fs.existsSync(path), false, `Refusing to replay an existing phase artifact: ${name}`)
  }
}

function makeTemporary() {
  assert.equal(fs.realpathSync(TEMP_PARENT), TEMP_PARENT)
  const path = fs.mkdtempSync(join(TEMP_PARENT, 'tt-build-current.noindex-'))
  fs.chmodSync(path, 0o700)
  const before = fs.lstatSync(path)
  assert.ok(before.isDirectory() && !before.isSymbolicLink())
  assert.equal(before.uid, process.getuid())
  if (before.gid !== process.getgid()) fs.chownSync(path, process.getuid(), process.getgid())
  const stat = fs.lstatSync(path)
  assert.equal(fs.realpathSync(path), path)
  assert.equal(stat.uid, process.getuid())
  assert.equal(stat.gid, process.getgid())
  assert.equal(stat.mode & 0o777, 0o700)
  assert.deepEqual([stat.dev, stat.ino, stat.uid, stat.gid, stat.mode], [before.dev, before.ino, before.uid, process.getgid(), before.mode])
  return { path, identity: workIdentity(stat) }
}

function sameDirectory(path, identity) {
  const stat = fs.lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(fs.realpathSync(path), path)
  assert.deepEqual(workIdentity(stat), identity, 'Private temporary directory identity changed')
  assert.equal(stat.mode & 0o777, 0o700)
  return stat
}

function buildEnvironment(home, temporary) {
  assert.equal(home, '/Users/taowang', 'Preserve the existing user HOME')
  return {
    HOME: home,
    PATH: `${dirname(NODE)}:/usr/bin:/bin`,
    LANG: 'C',
    LC_ALL: 'C',
    NODE_DISABLE_COMPILE_CACHE: '1',
    TMPDIR: temporary,
    TMP: temporary,
    TEMP: temporary,
    PNPM_CONFIG_IGNORE_SCRIPTS: 'true',
    PNPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS: 'false',
    PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN: 'false',
    pnpm_config_verify_deps_before_run: 'false',
    PNPM_CONFIG_IGNORE_PNPMFILE: 'true',
    PNPM_CONFIG_UPDATE_NOTIFIER: 'false',
    PNPM_CONFIG_OFFLINE: 'true',
  }
}

async function main() {
  const phase = process.argv[2]
  assert.deepEqual(process.argv.slice(2), [phase], 'The supervisor accepts exactly one phase argument')
  assert.ok(PHASES.has(phase), 'Usage: build-supervisor.mjs <before|build1|build2|stage|after>')
  const workStat = fs.lstatSync(WORK)
  assertWork(workStat)
  assert.equal(workStat.uid, process.getuid())
  assert.equal(workStat.gid, process.getgid())
  assert.equal(workStat.mode & 0o777, 0o700)
  const umask = process.umask(0o022)
  assert.equal(process.env.HOME, '/Users/taowang', 'Supervisor must preserve HOME')
  const initialPins = pinPlan(workStat, phase)
  ensureFreshPhase(phase, workStat)
  const baseline = new Set(census().filter(securityAgent).map(id))
  assert.equal(baseline.size, 0, 'An existing SecurityAgent requires examination before build verification')

  const temp = makeTemporary()
  const home = process.env.HOME
  const env = buildEnvironment(home, temp.path)
  const stdout = openPrivateLog(`supervisor-${phase}.stdout.log`, workStat)
  const stderr = openPrivateLog(`supervisor-${phase}.stderr.log`, workStat)

  const observed = new Map()
  const startedAt = new Date().toISOString()
  const args = [WORKER, phase, ...(phase === 'stage' ? ['--quick'] : [])]
  let child
  let closePromise
  let ownedStop
  let stopping
  let watchTimer
  let deadlineTimer
  let signalError
  let failure
  let terminal
  let originalGroupRetired = false
  let securityEvent
  let outputLimitEvent
  let rootObserved = false
  let finalRows = []
  let finalCensusComplete = false

  const noteFailure = error => {
    failure ??= error instanceof Error ? `${error.name}: ${error.message}` : String(error)
  }

  const persistEvent = (name, value) => savePrivate(name, value, workStat)

  const stopOriginal = () => {
    if (!child || !ownedStop) return Promise.resolve()
    if (!stopping) {
      stopping = Promise.resolve().then(() => ownedStop(500)).then(() => {
        originalGroupRetired = hasOwnedChildRetired(child, { group: true })
      }).catch(error => {
        noteFailure(error)
      })
    }
    return stopping
  }

  const observe = () => {
    assertWork(workStat)
    const rows = census()
    const unexpected = rows.filter(row => securityAgent(row) && !baseline.has(id(row)))
    if (unexpected.length && !securityEvent) {
      securityEvent = { at: new Date().toISOString(), phase, rows: unexpected }
      persistEvent(`security-agent-${phase}.json`, securityEvent)
      throw Error('A new SecurityAgent was observed; the original build child is being retired')
    }

    const liveObserved = new Set(rows.filter(row => observed.has(id(row))).map(row => row.pid))
    if (child?.pid && terminal === undefined) {
      const root = rows.find(row => row.pid === child.pid && row.parent === process.pid && row.group === child.pid)
      if (root) {
        rootObserved = true
        observed.set(id(root), root)
        liveObserved.add(root.pid)
      }
    }
    let changed = true
    while (changed) {
      changed = false
      for (const row of rows) {
        if (liveObserved.has(row.parent) && !liveObserved.has(row.pid)) {
          observed.set(id(row), row)
          liveObserved.add(row.pid)
          changed = true
        }
      }
    }

    const stdoutBytes = fs.fstatSync(stdout.fd).size
    const stderrBytes = fs.fstatSync(stderr.fd).size
    if ((stdoutBytes >= STDOUT_LIMIT || stderrBytes >= STDERR_LIMIT) && !outputLimitEvent) {
      outputLimitEvent = { at: new Date().toISOString(), phase, stdoutBytes, stderrBytes, limits: { stdout: STDOUT_LIMIT, stderr: STDERR_LIMIT } }
      persistEvent(`output-limit-${phase}.json`, outputLimitEvent)
      throw Error('Build worker exceeded a bounded output log')
    }
    assertWork(workStat)
    return rows
  }

  const requestStop = error => {
    noteFailure(error)
    void stopOriginal()
  }

  const onSignal = signal => {
    signalError = `Supervisor received ${signal}`
    requestStop(signalError)
  }

  const onSigint = () => onSignal('SIGINT')
  const onSigterm = () => onSignal('SIGTERM')
  const onSighup = () => onSignal('SIGHUP')
  process.once('SIGINT', onSigint)
  process.once('SIGTERM', onSigterm)
  process.once('SIGHUP', onSighup)

  try {
    if (signalError) throw new Error(signalError)
    const launchPins = pinPlan(workStat, phase)
    assert.equal(launchPins.planSha256, initialPins.planSha256, 'Immutable launch plan changed after preflight')
    assert.equal(launchPins.ownerSha256, initialPins.ownerSha256, 'Owner changed after preflight')
    assert.equal(launchPins.workerSha256, initialPins.workerSha256, 'Worker source changed after preflight')
    assert.equal(launchPins.supervisorSha256, initialPins.supervisorSha256, 'Supervisor source changed after preflight')
    assert.equal(launchPins.sourceGateProof.sha256, initialPins.sourceGateProof.sha256, 'Source gate proof changed after preflight')
    assert.deepEqual(fs.readdirSync(temp.path), [], 'New private TMP root is not empty')
    assert.deepEqual(process.env.HOME, home)
    assertWork(workStat)

    child = spawnOwnedChild(NODE, args, {
      cwd: ROOT,
      env,
      detached: true,
      shell: false,
      stdio: ['ignore', stdout.fd, stderr.fd],
    })
    ownedStop = watchTrackedChild(child)
    closePromise = new Promise((resolve, reject) => {
      child.once('error', reject)
      child.once('close', (code, signal) => {
        terminal = { code, signal }
        resolve(terminal)
      })
    })
    closePromise.catch(() => {})
    observe()
    watchTimer = setInterval(() => {
      try {
        observe()
      } catch (error) {
        requestStop(error)
      }
    }, 500)
    deadlineTimer = setTimeout(() => requestStop(new Error(`The ${phase} phase exceeded its 15-minute deadline`)), PHASE_LIMIT_MS)
    await closePromise
  } catch (error) {
    requestStop(error)
    await stopOriginal()
    if (closePromise) await closePromise.catch(() => {})
  } finally {
    clearInterval(watchTimer)
    clearTimeout(deadlineTimer)
    await stopOriginal()
    process.off('SIGINT', onSigint)
    process.off('SIGTERM', onSigterm)
    process.off('SIGHUP', onSighup)
    try {
      finalRows = child ? observe() : census()
      finalCensusComplete = true
    } catch (error) {
      noteFailure(error)
      try {
        finalRows = census()
        finalCensusComplete = true
      } catch (censusError) {
        noteFailure(censusError)
      }
    }
    for (const log of [stdout, stderr]) {
      try {
        assertWork(workStat)
        fs.fsyncSync(log.fd)
        assertWork(workStat)
      } catch (error) {
        noteFailure(error)
      } finally {
        try { fs.closeSync(log.fd) } catch (error) { noteFailure(error) }
      }
    }
  }

  const remaining = [...observed.values()].filter(saved => finalRows.some(row => id(row) === id(saved)))
  const unowned = temp.path
    ? finalRows.filter(row => row.command.includes(temp.path) && !observed.has(id(row)))
    : []
  const groupRemaining = child?.pid
    ? finalRows.filter(row => row.group === child.pid)
    : []
  if (child && !rootObserved) noteFailure(new Error('Original child identity was not observed in the full census'))
  if (child && !originalGroupRetired) noteFailure(new Error('Original detached process group did not retire'))
  if (remaining.length || unowned.length || groupRemaining.length) noteFailure(new Error('Owned process tree or private temporary marker remains'))
  if (terminal?.code !== 0 || terminal?.signal !== null) noteFailure(new Error('Build worker did not exit normally'))
  if (signalError) noteFailure(signalError)
  if (!finalCensusComplete) noteFailure(new Error('The final full process census was unavailable'))

  let tempResidue = []
  let tempRetired = false
  try {
    const tempStat = sameDirectory(temp.path, temp.identity)
    tempResidue = fs.readdirSync(temp.path).sort()
    const fullCertificate = Boolean(child && finalCensusComplete && terminal?.code === 0 && terminal?.signal === null && originalGroupRetired
      && rootObserved && remaining.length === 0 && unowned.length === 0 && groupRemaining.length === 0)
    if (fullCertificate && tempResidue.length === 0) {
      sameDirectory(temp.path, temp.identity)
      fs.rmdirSync(temp.path)
      tempRetired = true
      tempResidue = []
    } else if (tempResidue.length > 0) {
      noteFailure(new Error('Private TMP has residue; it was preserved for identity-bound review'))
    } else if (!fullCertificate) {
      noteFailure(new Error('Private TMP was empty but lacks a complete process-retirement certificate; it was preserved'))
    }
    assert.deepEqual(workIdentity(tempStat), temp.identity)
  } catch (error) {
    noteFailure(error)
  }

  const stdoutPin = describeLog(stdout, STDOUT_LIMIT, workStat)
  const stderrPin = describeLog(stderr, STDERR_LIMIT, workStat)
  if (stdoutPin.exceeded || stderrPin.exceeded) noteFailure(new Error('Build worker exceeded a bounded output log'))
  const result = {
    schema: 'owned-current-release-build-supervisor-result/v1',
    phase,
    head: initialPins.plan.head,
    startedAt,
    endedAt: new Date().toISOString(),
    supervisor: { path: fileURLToPath(import.meta.url), sha256: initialPins.supervisorSha256 },
    worker: { path: WORKER, sha256: initialPins.workerSha256 },
    owner: { path: OWNER, sha256: initialPins.ownerSha256 },
    launchPlan: { path: PLAN, sha256: initialPins.planSha256 },
    sourceGateProof: initialPins.sourceGateProof,
    command: { executable: NODE, args, cwd: ROOT, phaseTimeoutMs: PHASE_LIMIT_MS },
    environment: { homePreserved: process.env.HOME === home, temporary: temp.path, path: env.PATH, offline: true, installHooksDisabled: true },
    temporary: { identity: temp.identity, retired: tempRetired, residue: tempResidue },
    terminal,
    stdout: stdoutPin,
    stderr: stderrPin,
    observed: [...observed.values()],
    remaining,
    unowned,
    groupRemaining,
    finalCensusComplete,
    originalGroupRetired,
    publicGroupCertificate: child ? {
      originalHandlePid: child.pid ?? null,
      detachedAtSpawn: true,
      helper: 'hasOwnedChildRetired(originalHandle, { group: true })',
      retired: originalGroupRetired,
    } : { originalHandlePid: null, detachedAtSpawn: false, helper: 'no child launched', retired: false },
    securityAgentEvent: securityEvent ?? null,
    outputLimitEvent: outputLimitEvent ?? null,
    protectedInputs: 'Verified and protected by the pinned build-worker.mjs phase contract.',
    failure: failure ?? null,
  }
  savePrivate(`supervisor-${phase}.json`, result, workStat)
  process.umask(umask)
  if (failure || !child || !originalGroupRetired || !tempRetired || remaining.length || unowned.length || groupRemaining.length) process.exitCode = 1
}

try {
  await main()
} catch (error) {
  process.stderr.write(`${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}\n`)
  process.exitCode = 1
}
