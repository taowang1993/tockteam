#!/usr/bin/env node
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { selectionPermissionText } from './external/observe-external-action.mjs'
import { createPackagedProofProgress } from '/Users/taowang/projects/tockteam/scripts/raycast-packaged-desktop-proof.mjs'
import { superviseMainDisplayCapture } from '/Users/taowang/projects/tockteam/scripts/tocktutor-main-display-proof.mjs'

const here = resolve(import.meta.dirname)
const repo = '/Users/taowang/projects/tockteam'
const runtimeNode = '/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node'
const hostSourcePath = '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/external-command-selection.noindex-U1gziI/base/run-approved-check.mjs'
const hostTemplate = join(here, 'external/run-approved-check.mjs')
const hostTemplateSha256 = '823ba46e425769ee2250e4170f8e4cd69c0b8411be2ae6227d2db97078e9b992'
const actionObserverTemplate = join(here,'external/observe-external-action.mjs')
const actionObserverTemplateSha256 = 'a571f24e5e180cd5f191e67ca7ac07bcf28e467635c40a0f72edbace8f11e109'
const inputVerifierTemplate = join(here, 'external/current-input-verifier.mjs')
const inputVerifierTemplateSha256 = "9321c8289cebba147dd31bef7bd158d37943947b3bb852ca7c089fce934b0152"
const receiverRuntimeTemplate = join(here, 'external/owned-external-receiver-runtime.mjs')
const receiverRuntimeTemplateSha256 = '2beb5e99ec050d9776f326276abb52c57872861fd51e1223def0f86a16a9ea71'
const approvalTemplate = join(here, 'external/external-effects-approval.mjs')
const approvalTemplateSha256 = '444652452a13274e5fb7d162053e247fc75fb556d832db6090f918814cfa58db'
const priorSupervisedHost = "/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/external-command-selection.noindex-U1gziI/external/run-approved-check.mjs"
const priorSupervisedHostSha256 = '1c909fa664c1c2843122ed43274050ff4817d8232dd511d1a5052049e61dee3b'
const hostBaseSha256 = '1c2b889fb81e0512aa7785183677459251107759aeb0e4d2ad0487e54af16721'
const fixturePath = join(here, 'external/catalog-fixture-check.json')
const fixtureSha256 = '063737e4259918f91a9484f38c95d20dc3a887a72634fdcc89a2a1f4ee9221e0'
const maximumHostMs = 20 * 60_000
const maximumProcessBytes = 4 * 1024 * 1024
const maximumHostOutputBytes = 256 * 1024
const maximumHostResultBytes = 1024 * 1024
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const processHelperPath = '/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/trusted-raycast-process.mjs'
const processHelperSha256 = '96813c5d315009672419c256fda83fb2f7079c3be1673368a19e482b295d14cd'
assert.equal(hash(readFileSync(processHelperPath)), processHelperSha256, 'Current process helper changed')
const { hasOwnedChildRetired, spawnOwnedChild, stopTrackedChild, watchTrackedChild } = await import(pathToFileURL(processHelperPath).href)
const supervisorRuntimeModules = [
  ['/Users/taowang/projects/tockteam/scripts/raycast-packaged-desktop-proof.mjs', '8d1914a8efa5a69ca48bc210a6277c7c7d0dee3449e45729350fc6b4418c20f8'],
  ['/Users/taowang/projects/tockteam/scripts/tocktutor-main-display-proof.mjs', '11452f74cbd90195f7c5879cc311f2724652347636cc1b0fc7db776c7b7f29de'],
]
const packageResultPath = "/private/var/tmp/tockteam-action-icon-package.noindex-OvepUN/package/signed-package.json"
const packageResultSha256 = "ee001a51254322f014307de85518a3c4367ac14419fc449529bd0945f08256fe"
const productCommit = "c6c4b2d30f6f2b1e49de1e35a432516306ce0dfe"
const identity = row => `${row.pid}:${row.birth}`
const securityAgent = row => /(?:^|\/|\()SecurityAgent(?:[ )]|$)/u.test(row.command)
const hostOptions = {
  'preflight-only': { type: 'boolean' }, 'stage-and-wait': { type: 'boolean' },
  'p8-prepared': { type: 'string' }, 'p8-prepared-sha256': { type: 'string' },
  'p9-prepared': { type: 'string' }, 'p9-prepared-sha256': { type: 'string' },
  'playwright-module': { type: 'string' },
}

export function parseProcessRows(output) {
  assert.equal(typeof output, 'string')
  assert.ok(Buffer.byteLength(output) <= maximumProcessBytes, 'Process census exceeded its bound')
  const rows = []
  for (const line of output.split('\n')) {
    if (!line.trim()) continue
    const match = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(-?\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u)
    assert.ok(match, 'Process census row is malformed')
    const [pid, parent, group, uid] = match.slice(1, 5).map(Number)
    assert.ok([pid, parent, group, uid].every(Number.isSafeInteger), 'Process census identity is invalid')
    assert.ok(rows.length < 32_768, 'Process census exceeded its row bound')
    rows.push({ pid, parent, group, uid, birth: match[5], command: match[6] })
  }
  return rows
}

export function rememberOwnedTree(rows, child, state, ownerPid = process.pid, ownerUid = process.getuid()) {
  assert.ok(Array.isArray(rows) && state && state.observed instanceof Map)
  const byPid = new Map(rows.map(row => [row.pid, row]))
  const root = Number.isSafeInteger(child?.pid) ? byPid.get(child.pid) : undefined
  if (root) {
    assert.equal(root.parent, ownerPid, 'Supervised host PID parent changed')
    assert.equal(root.group, root.pid, 'Supervised host process group changed')
    assert.equal(root.uid, ownerUid, 'Supervised host UID changed')
    if (state.rootIdentity) assert.equal(identity(root), state.rootIdentity, 'Supervised host PID was reused')
    else state.rootIdentity = identity(root)
    state.observed.set(identity(root), root)
  } else if (!state.rootIdentity && child?.exitCode === null && child?.signalCode === null) {
    throw Error('Fresh supervised host identity was not observed')
  }

  const current = new Map()
  for (const [key, saved] of state.observed) {
    const row = byPid.get(saved.pid)
    if (row && identity(row) === key && row.uid === ownerUid) current.set(row.pid, row)
  }
  if (root && identity(root) === state.rootIdentity) current.set(root.pid, root)
  const childrenByParent = new Map()
  for (const row of rows) {
    const siblings = childrenByParent.get(row.parent) ?? []
    siblings.push(row)
    childrenByParent.set(row.parent, siblings)
  }
  const queue = [...current.keys()]
  for (let index = 0; index < queue.length; index++) {
    for (const row of childrenByParent.get(queue[index]) ?? []) {
      if (row.pid <= 1 || row.uid !== ownerUid || !row.birth || current.has(row.pid)) continue
      const key = identity(row), previous = state.observed.get(key)
      if (previous && previous.uid !== row.uid) continue
      assert.ok(state.observed.size < 8192, 'Observed host process tree exceeded its bound')
      state.observed.set(key, row)
      current.set(row.pid, row)
      queue.push(row.pid)
    }
  }
  return [...current.values()]
}

export async function superviseOwnedChild({ root, baseline, getChild, capture, stopChild, readRows = readProcessRows,
  intervalMs = 200 }) {
  assert.ok(Number.isSafeInteger(intervalMs) && intervalMs >= 50 && intervalMs <= 1000)
  assert.ok(Array.isArray(baseline) && typeof getChild === 'function' && typeof capture === 'function' && typeof stopChild === 'function')
  const progress = createPackagedProofProgress(root, { baseline })
  const state = { rootIdentity: undefined, observed: new Map() }
  let securityAgentAppeared = false, lastRows = [], exit = null, failure = null, stopPromise

  const inspect = () => {
    const rows = readRows()
    lastRows = rows
    rememberOwnedTree(rows, getChild(), state)
    if (!securityAgentAppeared) {
      try { progress.inspectSecurityAgent(rows) }
      catch (error) {
        securityAgentAppeared = Boolean(error?.proofInterruption)
        throw error
      }
    }
    return rows
  }
  const stop = () => stopPromise ??= Promise.resolve().then(() => stopChild(getChild()))

  try {
    exit = await superviseMainDisplayCapture({ capture: async signal => {
      exit = await capture(signal, progress)
      return exit
    }, inspect, stop, cleanup: stop, intervalMs })
  } catch (error) { failure = error }

  try { if (getChild()) await stop() } catch (error) { failure ??= error }
  try {
    lastRows = readRows()
    rememberOwnedTree(lastRows, getChild(), state)
    if (!securityAgentAppeared) {
      try { progress.inspectSecurityAgent(lastRows) }
      catch (error) { securityAgentAppeared = Boolean(error?.proofInterruption); failure ??= error }
    }
  } catch (error) { failure ??= error }

  const currentByPid = new Map(lastRows.map(row => [row.pid, row]))
  const remainingObserved = [...state.observed].flatMap(([key, saved]) => {
    const row = currentByPid.get(saved.pid)
    return row && identity(row) === key ? [row] : []
  })
  const tree = [...state.observed.values()].sort((a, b) => a.pid - b.pid)
  const child = getChild()
  return { progress, outcome: exit, failure, securityAgentAppeared, state,
    observedHostProcessTree: tree, remainingObservedHostProcesses: remainingObserved,
    hostGroupRetired: Boolean(child && hasOwnedChildRetired(child, { group: true })), terminalRows: lastRows }
}

function readProcessRows() {
  const output = execFileSync('/bin/ps', ['-axo', 'pid=,ppid=,pgid=,uid=,lstart=,command='], {
    encoding: 'utf8', timeout: 2500, maxBuffer: maximumProcessBytes, env: { PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C' },
  })
  return parseProcessRows(output)
}

export function parseOuterArgs(argv = process.argv) {
  const separator = argv.indexOf('--')
  assert.equal(separator, 3, 'Use a mode before --, followed by the original host arguments')
  const { values } = parseArgs({ args: argv.slice(2, separator), options: {
    'preflight-only': { type: 'boolean' }, run: { type: 'boolean' },
  }, strict: true })
  const preflight = values['preflight-only'] === true, run = values.run === true
  assert.notEqual(preflight, run, 'Choose exactly one of --preflight-only or --run')
  return { mode: values['preflight-only'] ? 'preflight' : 'run', hostArgs: argv.slice(separator + 1) }
}

function parseHostArgs(args) {
  const parsed = parseArgs({ args, options: hostOptions, strict: true })
  assert.deepEqual(parsed.positionals, [], 'The external host takes no positional arguments')
  return parsed.values
}

function assertHostInvocation(values, mode, hostArgs) {
  for (const name of ['p8-prepared', 'p8-prepared-sha256', 'p9-prepared', 'p9-prepared-sha256']) {
    assert.ok(typeof values[name] === 'string' && values[name].length > 0, `Missing --${name}`)
  }
  if (mode === 'preflight') {
    assert.equal(values['preflight-only'], true, 'Preflight mode must use the host preflight path')
    assert.equal(values['stage-and-wait'], undefined)
    assert.equal(values['playwright-module'], undefined)
  } else {
    assert.equal(values['stage-and-wait'], true, 'Run mode requires --stage-and-wait')
    assert.equal(hostArgs.filter(arg => arg === '--stage-and-wait').length, 1, 'Use one staging flag')
    assert.equal(values['preflight-only'], undefined)
    assert.ok(typeof values['playwright-module'] === 'string' && values['playwright-module'].length > 0, 'Missing --playwright-module')
  }
}

function verifyTemplateFiles() {
  assert.equal(realpathSync(runtimeNode), runtimeNode)
  assert.equal(realpathSync(process.execPath), runtimeNode, 'Use the staged Node runtime')
  assert.ok(process.execArgv.includes('--experimental-strip-types'), 'Pass the reviewed TypeScript strip flag')
  for (const [path, sha256] of supervisorRuntimeModules) assert.equal(hash(readFileSync(path)), sha256, `Supervisor runtime source changed: ${path}`)
  assert.equal(hash(readFileSync("/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/external-command-selection.noindex-U1gziI/driver/open-external-command.mjs")), '01bab08d5f148f56a9142ebe100304ef7d353b086d2d0400c229ed10802d7e8d', 'Command-opening driver changed')
  const baseHostBytes = readFileSync(hostSourcePath)
  assert.equal(hash(baseHostBytes), hostBaseSha256, 'Original external host source changed')
  const hostBytes = readFileSync(hostTemplate)
  assert.equal(hash(hostBytes), hostTemplateSha256, 'Private supervised host template changed')
  const inputVerifierBytes = readFileSync(inputVerifierTemplate)
  assert.equal(hash(inputVerifierBytes), inputVerifierTemplateSha256, 'Private file-only input verifier changed')
  const receiverRuntimeBytes = readFileSync(receiverRuntimeTemplate)
  assert.equal(hash(receiverRuntimeBytes), receiverRuntimeTemplateSha256, 'Private current process-custody receiver runtime changed')
  const approvalBytes = readFileSync(approvalTemplate)
  assert.equal(hash(approvalBytes), approvalTemplateSha256, 'Private scoped-approval module changed')
  assert.equal(hash(readFileSync(priorSupervisedHost)), priorSupervisedHostSha256, 'Original supervised host template changed')
  const fixtureBytes = readFileSync(fixturePath)
  assert.equal(hash(fixtureBytes), fixtureSha256, 'Private catalog fixture binding changed')
  const actionObserverBytes = readFileSync(actionObserverTemplate)
  assert.equal(hash(actionObserverBytes),actionObserverTemplateSha256,'External action observer changed')
  return { hostBytes, inputVerifierBytes, receiverRuntimeBytes, approvalBytes, fixtureBytes, actionObserverBytes }
}

function ensureRunsRoot() {
  const path = "/private/var/tmp/tockteam-external-dd11-on-demand.noindex-awOceBga/runs"
  if (!existsSync(path)) mkdirSync(path, { mode: 0o700 })
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700,
    'Run evidence root must be an owned private directory')
  assert.equal(realpathSync(path), path)
  return path
}

export function reserveReceiverPair(runsRoot) {
  const path = join(runsRoot, 'receiver-pair.active')
  try { mkdirSync(path, { mode: 0o700 }) }
  catch (error) {
    if (error?.code !== 'EEXIST') throw error
    throw new Error('The receiver pair is already reserved')
  }
  const capture = () => {
    const stat = lstatSync(path)
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700)
    assert.equal(realpathSync(path), path)
    return { dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode, birthtimeMs: stat.birthtimeMs }
  }
  const expected = capture()
  return () => {
    assert.deepEqual(capture(), expected, 'Receiver reservation identity changed')
    rmdirSync(path)
  }
}

function writeExclusive(path, bytes) {
  writeFileSync(path, bytes, { flag: 'wx', mode: 0o600 })
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === process.getuid() && stat.nlink === 1 && (stat.mode & 0o777) === 0o600)
  assert.equal(hash(readFileSync(path)), hash(bytes))
}

function waitForChildClose(child, signal, timeoutMs) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve({ code: child.exitCode, signal: child.signalCode })
  return new Promise((resolvePromise, reject) => {
    let timer
    const cleanup = () => {
      clearTimeout(timer)
      child.off('close', onClose)
      child.off('error', onError)
      signal.removeEventListener('abort', onAbort)
    }
    const onClose = (code, childSignal) => { cleanup(); resolvePromise({ code, signal: childSignal }) }
    const onError = error => { cleanup(); reject(error) }
    const onAbort = () => { cleanup(); reject(signal.reason ?? new Error('Supervised host interrupted')) }
    child.once('close', onClose)
    child.once('error', onError)
    signal.addEventListener('abort', onAbort, { once: true })
    timer = setTimeout(() => { cleanup(); reject(new Error('Supervised host exceeded its run deadline')) }, timeoutMs)
  })
}

async function waitForHostIdentity(child, readRows, signal, timeoutMs = 10_000) {
  const end = Date.now() + timeoutMs
  while (Date.now() < end) {
    signal.throwIfAborted()
    const row = readRows().find(candidate => candidate.pid === child.pid)
    if (row) {
      assert.equal(row.parent, process.pid)
      assert.equal(row.group, child.pid)
      assert.equal(row.uid, process.getuid())
      return row
    }
    assert.equal(child.exitCode, null, 'Host exited before process ownership was established')
    await new Promise(resolvePromise => setTimeout(resolvePromise, 50))
  }
  throw new Error('Timed out establishing the original host process identity')
}

function boundedTail(current, chunk) {
  const text = current + chunk.toString('utf8')
  return text.length <= 65_536 ? text : text.slice(-65_536)
}

function readHostResult(path) {
  if (!existsSync(path)) return null
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === process.getuid() && stat.nlink === 1 && (stat.mode & 0o777) === 0o600)
  assert.ok(stat.size > 0 && stat.size <= maximumHostResultBytes)
  const bytes = readFileSync(path)
  const value = JSON.parse(bytes.toString('utf8'))
  assert.equal(value.schema, 'ordinary-installed-selection-paste-run/v1')
  return { sha256: hash(bytes), value }
}

export function summarizeHostResult(value) {
  assert.equal(value?.schema, 'ordinary-installed-selection-paste-run/v1')
  assert.ok(Array.isArray(value.steps) && value.steps.length <= 2, 'Unexpected external case count')
  assert.equal(value.clipboardReadByDriver, false)
  assert.equal(value.clipboardWrittenByDriver, false)
  assert.equal(value.clipboardBackupOrRestore, false)
  assert.equal(value.pasteActionMayReplaceClipboard, true)
  assert.equal(value.accessibilityQueriesOutsideSelectedText, false)

  assert.equal(value.packageSha256, packageResultSha256)
  assert.equal(typeof value.approvalValidatedAfterPreparation, 'boolean')
  const approvalValidatedAfterPreparation = value.approvalValidatedAfterPreparation === true
  if (approvalValidatedAfterPreparation) {
    assert.match(value.approvalSha256, /^[a-f0-9]{64}$/u)
    assert.match(value.readyReceiptSha256, /^[a-f0-9]{64}$/u)
    assert.equal(value.privateCopyCreated, true)
  }
  assert.ok(approvalValidatedAfterPreparation || value.steps.every(step => !step.appSpawned && !step.receiverSpawned),
    'The host started an app before consuming the fresh approval')
  const expected = [
    { operation: 'arm-selection', status: 'External Selected Text Matched', phase: 'selection' },
    { operation: 'arm-paste-only', status: 'External Paste Succeeded', phase: 'paste' },
  ]
  const summarySteps = value.steps.map((step, index) => {
    const target = expected[index]
    assert.equal(step?.case, target.operation, 'Unexpected external case or case order')
    assert.ok(step.status === null || step.status === target.status, 'Unexpected external case status')
    const selectionPermissionAlert = step.selectionPermissionAlert ?? null
    assert.ok(selectionPermissionAlert === null || (selectionPermissionAlert === selectionPermissionText && index === 0
      && step.status === null && value.steps.length === 1), 'Unexpected selection permission alert')
    const actionAndReceiverVerified = step.appSpawned === true && step.receiverSpawned === true && step.receiverArmed === true
      && step.receiverFocusedBeforeShow === true && step.commandOpening?.actionInvoked === false && step.actionAttempted === true
      && step.receiverSnapshot?.phase === target.phase && step.receiverSnapshot.fieldMatches === true
      && step.receiverSnapshot.selectionMatches === (target.phase === 'selection')
    return {
      case: step.case, status: step.status, behaviorPassed: actionAndReceiverVerified && step.status === target.status,
      selectionPermissionAlert, selectionPermissionObserved: actionAndReceiverVerified && selectionPermissionAlert !== null,
      appSpawned: step.appSpawned === true,
      receiverSpawned: step.receiverSpawned === true,
      receiverArmed: step.receiverArmed === true,
      receiverFocusedBeforeShow: step.receiverFocusedBeforeShow === true,
      commandOpened: step.commandOpening?.actionInvoked === false,
      actionAttempted: step.actionAttempted === true,
      receiverSnapshot: step.receiverSnapshot === null ? null : {
        phase: step.receiverSnapshot?.phase ?? null,
        fieldMatches: step.receiverSnapshot?.fieldMatches === true,
        selectionMatches: step.receiverSnapshot?.selectionMatches === true,
      },
      appGroupRetired: step.appGroupRetired === true,
      receiverGroupRetired: step.receiverGroupRetired === true,
      receiverQuitNormally: step.receiverQuitNormally === true,
      receiverAppRemoved: step.receiverAppRemoved === true,
    }
  })
  const publicCalls = {
    getSelectedText: Number(summarySteps[0]?.status === expected[0].status),
    actionPaste: Number(summarySteps[1]?.status === expected[1].status),
  }
  assert.deepEqual(value.publicCalls, publicCalls, 'Public call counts must match the observed action statuses')
  const appGroupsRetired = value.appGroupsRetired === true
    && summarySteps.every(step => !step.appSpawned || step.appGroupRetired)
  const receiverGroupsRetired = value.receiverGroupsRetired === true
    && summarySteps.every(step => !step.receiverSpawned || step.receiverGroupRetired)
  const cleanupPassed = value.cleanupPassed === true && appGroupsRetired && receiverGroupsRetired
    && value.privateUserDataRemoved === true && value.privateInstallationRemoved === true && value.receiverAppsRemoved === true
    && summarySteps.every(step => !step.receiverSpawned || step.receiverAppRemoved)
  const selection = summarySteps[0]
  const selectionPermissionVerified = approvalValidatedAfterPreparation && cleanupPassed
    && selection?.selectionPermissionObserved === true && selection.receiverQuitNormally
  return {
    approvalValidatedAfterPreparation,
    checksPassed: approvalValidatedAfterPreparation && summarySteps.length === expected.length && summarySteps.every(step => step.behaviorPassed
      && step.appGroupRetired && step.receiverGroupRetired && step.receiverQuitNormally && step.receiverAppRemoved),
    cleanupPassed, appGroupsRetired, receiverGroupsRetired,
    privateUserDataRemoved: value.privateUserDataRemoved === true,
    privateInstallationRemoved: value.privateInstallationRemoved === true,
    receiverAppsRemoved: value.receiverAppsRemoved === true,
    publicCalls,
    denialOutcome: selectionPermissionVerified ? 'selection-accessibility-denied' : 'not-assessed',
    pasteActionMayReplaceClipboard: true,
    steps: summarySteps,
  }
}

export function isSuccessfulSupervisedRun({ securityAgentAppeared, supervisorFailure, hostExit, hostRunFlagForwardedOnce,
  approvalValidatedAfterPreparation, cleanupPassed, hostSummary }) {
  return securityAgentAppeared === false && !supervisorFailure && hostExit?.code === 0 && hostExit.signal === null
    && hostRunFlagForwardedOnce === true && approvalValidatedAfterPreparation === true && cleanupPassed === true
    && hostSummary?.checksPassed === true
}

export function isOwnedCleanupComplete({ groupRetired, remainingObserved, unownedMarkerMatches, privateProfileRemoved, hostSummary }) {
  return groupRetired === true && Array.isArray(remainingObserved) && remainingObserved.length === 0
    && Array.isArray(unownedMarkerMatches) && unownedMarkerMatches.length === 0 && privateProfileRemoved === true
    && hostSummary?.cleanupPassed === true && hostSummary.appGroupsRetired === true && hostSummary.receiverGroupsRetired === true
}

function readPrivateProfile(path, expectedHostPid) {
  if (!existsSync(path)) return null
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === process.getuid() && stat.nlink === 1 && (stat.mode & 0o777) === 0o600)
  assert.ok(stat.size > 0 && stat.size <= 16 * 1024)
  const bytes = readFileSync(path), value = JSON.parse(bytes.toString('utf8'))
  assert.equal(value.schema, 'external-host-supervised-profile/v1')
  assert.equal(value.hostPid, expectedHostPid)
  assert.equal(resolve(value.root), value.root)
  assert.match(value.root, /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u)
  assert.deepEqual(Object.keys(value.identity).sort(), ['dev', 'ino', 'mode', 'uid'])
  assert.equal(value.identity.uid, process.getuid())
  assert.equal(value.identity.mode, 0o700)
  for (const field of ['userData', 'temporary']) assert.equal(value[field], join(value.root, field === 'userData' ? 'user-data' : 'tmp'))
  if (existsSync(value.root)) {
    const rootStat = lstatSync(value.root)
    assert.ok(rootStat.isDirectory() && !rootStat.isSymbolicLink())
    assert.deepEqual({ dev: rootStat.dev, ino: rootStat.ino, uid: rootStat.uid, mode: rootStat.mode & 0o777 }, value.identity)
    assert.equal(realpathSync(value.root), value.root)
  }
  return { sha256: hash(bytes), value, rootPresent: existsSync(value.root) }
}

function processTreeMarkers(hostValues, observed) {
  const markers = [hostValues['installation-root'], hostValues['p8-prepared'], hostValues['p9-prepared']].filter(Boolean)
  for (const row of observed) {
    for (const match of row.command.matchAll(/--user-data-dir(?:=|\s+)(?:"([^"]+)"|'([^']+)'|([^\s]+))/gu)) {
      const path = match[1] ?? match[2] ?? match[3]
      if (path?.startsWith('/private/tmp/')) markers.push(path)
    }
  }
  return [...new Set(markers)]
}

async function preflight(hostArgs, hostValues) {
  const { hostBytes, inputVerifierBytes, receiverRuntimeBytes, approvalBytes, fixtureBytes, actionObserverBytes } = verifyTemplateFiles()
  const child = spawnSync(runtimeNode, [...process.execArgv.filter(arg => arg === '--experimental-strip-types'), hostTemplate, ...hostArgs], {
    cwd: repo, env: process.env, encoding: 'utf8', timeout: 180_000, maxBuffer: 256 * 1024,
  })
  if (child.error) throw child.error
  assert.equal(child.signal, null)
  let fileOnlyEvidence = null
  if (child.status === 0) {
    const host = JSON.parse(child.stdout.trim())
    assert.equal(host.schema, 'ordinary-installed-selection-paste-host-preflight/v3')
    assert.equal(host.sourceHead, productCommit)
    assert.equal(host.preflightOnly, true)
    assert.equal(host.appSpawned, false)
    assert.equal(host.receiverSpawned, false)
    assert.equal(host.copiedOrSigned, false)
    assert.equal(host.nativeCalls, false)
    assert.deepEqual(host.signedPackage, { path: packageResultPath, sha256: packageResultSha256, signatureVerified: true })
    assert.deepEqual([host.freshReceivers.selection.path, host.freshReceivers.selection.sha256],
      [hostValues['p8-prepared'], hostValues['p8-prepared-sha256']])
    assert.deepEqual([host.freshReceivers.paste.path, host.freshReceivers.paste.sha256],
      [hostValues['p9-prepared'], hostValues['p9-prepared-sha256']])
    for (const receiver of Object.values(host.freshReceivers)) {
      assert.deepEqual([receiver.appPresent, receiver.launched], [true, false])
    }
    assert.equal(host.privateCopyStaged, false)
    assert.equal(host.ordinaryBundleId, 'ai.deepseek.tockteam-desktop')
    assert.deepEqual(host.nativeFiles.map(file => file.relativePath.split('/').at(-1)),
      ['applications-helper', 'clipboard-native.node', 'clipboard-preparer.mjs'])
    assert.equal(host.playwrightBinding.connectOnlyApiVerified, true)
    assert.equal(host.fullRunReady, false)
    assert.equal(host.effects.installationClaimed, false)
    assert.equal(host.effects.selectedTextRead, false)
    assert.equal(host.effects.pasteAttempted, false)
    assert.equal(host.effects.clipboardRead, false)
    assert.equal(host.effects.clipboardWritten, false)
    assert.equal(host.effects.accessibilityQueried, false)
    fileOnlyEvidence = { schema: host.schema, sourceHead: host.sourceHead,
      privateCopyStaged: false, ordinaryBundleId: host.ordinaryBundleId, nativeFiles: host.nativeFiles,
      sourceProofs: host.sourceProofs, externalInputs: host.externalInputs,
      liveRunStillRequiresFreshApproval: host.fullRunReady === false }
    assert.equal(fileOnlyEvidence.liveRunStillRequiresFreshApproval, true)
  }
  const report = {
    schema: 'ordinary-external-selection-paste-supervisor-preflight/v1',
    mode: 'preflight-only',
    hostTemplateSha256: hash(hostBytes), inputVerifierTemplateSha256: hash(inputVerifierBytes), actionObserverTemplateSha256: hash(actionObserverBytes),
    receiverRuntimeTemplateSha256: hash(receiverRuntimeBytes),
    approvalModuleSha256: hash(approvalBytes), processHelperSha256, fixtureSha256: hash(fixtureBytes),
    hostPreflightExit: child.status,
    fileOnlyEvidence,
    supervisorRuntimeModules: supervisorRuntimeModules.map(([path, sha256]) => ({ path, sha256 })),
    hostPreflightOutput: child.stdout.trim(),
    hostPreflightStderrTail: child.stderr.slice(-8000),
    effects: { macAppSpawned: false, receiverSpawned: false, selectionRead: false, clipboardRead: false, clipboardWritten: false,
      nativePermissionQuery: false, foregroundInteraction: false },
    sourceHead: productCommit,
    clipboardReplacementDisclosurePreserved: true,
    hostStageInvoked: false,
  }
  process.stdout.write(JSON.stringify(report) + '\n')
  if (child.status !== 0) process.exitCode = child.status ?? 1
}

async function run(hostArgs, hostValues) {
  const { hostBytes, inputVerifierBytes, receiverRuntimeBytes, approvalBytes, fixtureBytes, actionObserverBytes } = verifyTemplateFiles()
  const baseline = readProcessRows()
  const baselineSecurity = baseline.filter(securityAgent)
  const runsRoot = ensureRunsRoot()
  const runRoot = realpathSync(mkdtempSync(join(runsRoot, 'external-')))
  const rootStat = lstatSync(runRoot)
  assert.ok(rootStat.isDirectory() && !rootStat.isSymbolicLink() && rootStat.uid === process.getuid() && (rootStat.mode & 0o777) === 0o700)
  const reportBase = { schema: 'ordinary-external-selection-paste-supervised-run/v1', sourceHead: productCommit,
    hostTemplateSha256: hash(hostBytes), inputVerifierTemplateSha256: hash(inputVerifierBytes), actionObserverTemplateSha256: hash(actionObserverBytes),
    receiverRuntimeTemplateSha256: hash(receiverRuntimeBytes),
    approvalModuleSha256: hash(approvalBytes), processHelperSha256,
    fixtureSha256: hash(fixtureBytes),
    runRoot, baselineSecurityAgentCount: baselineSecurity.length, appSpawned: null, receiverSpawned: null,
    clipboardReadOrRestoreBySupervisor: false, nativePermissionDenial: 'not-assessed', cleanupPassed: false,
    heldForSeparateOwnedCleanup: false, success: false }
  if (baselineSecurity.length) {
    const report = { ...reportBase, appSpawned: false, receiverSpawned: false, blockedBeforeHostSpawn: true,
      reason: 'SecurityAgent was already present at the run baseline', baselineSecurityAgents: baselineSecurity }
    const progress = createPackagedProofProgress(runRoot, { baseline })
    await progress.finalize(report, async () => {})
    process.stdout.write(JSON.stringify({ phase: 'terminal', result: join(runRoot, 'result.json'), success: false, blockedBeforeHostSpawn: true }) + '\n')
    process.exitCode = 1
    return
  }

  const hostDir = join(runRoot, 'host')
  mkdirSync(hostDir, { mode: 0o700 })
  const hostPath = join(hostDir, 'run-approved-check.mjs'), fixtureTarget = join(hostDir, 'catalog-fixture-check.json')
  const inputVerifierTarget = join(hostDir, 'current-input-verifier.mjs')
  const receiverRuntimeTarget = join(hostDir, 'owned-external-receiver-runtime.mjs')
  const approvalTarget = join(hostDir, 'external-effects-approval.mjs')
  writeExclusive(hostPath, hostBytes)
  writeExclusive(join(hostDir,'observe-external-action.mjs'),actionObserverBytes)
  writeExclusive(inputVerifierTarget, inputVerifierBytes)
  writeExclusive(receiverRuntimeTarget, receiverRuntimeBytes)
  writeExclusive(approvalTarget, approvalBytes)
  writeExclusive(fixtureTarget, fixtureBytes)
  assert.equal(existsSync(join(hostDir, 'approved-run-result.json')), false)
  assert.equal(existsSync(join(hostDir, 'supervised-profile.json')), false)

  let child, watcher, installationRoot, stdoutTail = '', stderrTail = '', stdoutBytes = 0, stderrBytes = 0
  let hostExit = null, hostResult = null, hostSummary = null, profile = null, streamOverflow = false
  let stopPromise
  const stopChild = async () => {
    if (!child) return
    if (!hasOwnedChildRetired(child, { group: true })) {
      if (watcher) await watcher(750)
      else await stopTrackedChild(child, 750)
    }
    assert.equal(hasOwnedChildRetired(child, { group: true }), true, 'External host and sampled descendants did not retire')
  }
  const stableStop = () => stopPromise ??= Promise.resolve().then(stopChild)

  const releasePair = reserveReceiverPair(runsRoot)
  const monitored = await superviseOwnedChild({ root: runRoot, baseline, getChild: () => child,
    readRows: () => {
      assert.equal(streamOverflow, false, 'Supervised host output exceeded its bound')
      return readProcessRows()
    }, stopChild: stableStop, intervalMs: 200, capture: async (signal, progress) => {
      signal.throwIfAborted()
      progress.phase('external-host-preparation')
      installationRoot = realpathSync(mkdtempSync(join(repo, '.cache/raycast-installed-proof.noindex-')))
      const args = [...hostArgs, '--installation-root', installationRoot]
      const env = { ...process.env }
      assert.equal(env.HOME, process.env.HOME, 'Supervisor must preserve HOME')
      child = spawnOwnedChild(runtimeNode, [...process.execArgv.filter(arg => arg === '--experimental-strip-types'), hostPath, ...args], {
        cwd: repo, env, detached: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      })
      child.hostResultPath = join(hostDir, 'approved-run-result.json')
      child.profilePath = join(hostDir, 'supervised-profile.json')
      child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8')
      child.stdout.on('data', chunk => { stdoutBytes += Buffer.byteLength(chunk); stdoutTail = boundedTail(stdoutTail, chunk); streamOverflow ||= stdoutBytes > maximumHostOutputBytes })
      child.stderr.on('data', chunk => { stderrBytes += Buffer.byteLength(chunk); stderrTail = boundedTail(stderrTail, chunk); streamOverflow ||= stderrBytes > maximumHostOutputBytes })
      watcher = watchTrackedChild(child)
      await waitForHostIdentity(child, readProcessRows, signal)
      progress.phase('external-host-identity-established')
      process.stdout.write(JSON.stringify({ phase: 'preparing', runRoot, installationRoot,
        readyReceipt: join(hostDir, 'foreground-approval-ready.json') }) + '\n')
      const started = Date.now(), exit = await waitForChildClose(child, signal, maximumHostMs)
      assert.ok(Date.now() - started <= maximumHostMs, 'Supervised host exceeded the maximum run time')
      hostExit = exit
      assert.deepEqual(exit, { code: 0, signal: null }, 'Approved external host did not exit successfully')
      return exit
    } })

  hostExit ??= monitored.outcome
  let terminalRows = monitored.terminalRows

  try {
    hostResult = child ? readHostResult(child.hostResultPath) : null
    hostSummary = hostResult ? summarizeHostResult(hostResult.value) : null
  }
  catch (error) { monitored.failure ??= error }
  try { profile = child ? readPrivateProfile(child.profilePath, child.pid) : null }
  catch (error) { monitored.failure ??= error }

  const remainingObserved = monitored.remainingObservedHostProcesses
  const tree = monitored.observedHostProcessTree
  const markerPaths = processTreeMarkers({ ...hostValues, 'installation-root': installationRoot }, tree)
  const unownedMarkerMatches = terminalRows.filter(row => row.pid !== process.pid && !monitored.state.observed.has(identity(row)) && markerPaths.some(marker => row.command.includes(marker)))
  const groupRetired = monitored.hostGroupRetired
  const privateProfileRemoved = profile !== null && !profile.rootPresent
  if (hostSummary) hostSummary = { ...hostSummary, sha256: hostResult.sha256 }
  const hostValidationPassed = hostSummary?.checksPassed === true
  const privateInstallationRemoved = Boolean(installationRoot && !lstatSync(installationRoot, { throwIfNoEntry: false }))
  const cleanupPassed = privateInstallationRemoved
    && isOwnedCleanupComplete({ groupRetired, remainingObserved, unownedMarkerMatches, privateProfileRemoved, hostSummary })
  const permissionRefusalVerified = cleanupPassed && !monitored.failure && monitored.securityAgentAppeared === false
    && hostExit?.code === 0 && hostExit.signal === null && hostSummary?.denialOutcome === 'selection-accessibility-denied'
  const report = {
    ...reportBase, nativePermissionDenial: permissionRefusalVerified ? hostSummary.denialOutcome : 'not-assessed',
    hostPid: child?.pid ?? null, hostExit, hostResultPath: child?.hostResultPath ?? null,
    hostResultSha256: hostResult?.sha256 ?? null, hostResult: hostSummary,
    supervisorHostSpawned: child !== undefined,
    appSpawned: hostSummary?.steps.some(step => step.appSpawned) ?? null,
    receiverSpawned: hostSummary?.steps.some(step => step.receiverSpawned) ?? null,
    stdoutBytes, stderrBytes, stdoutTail, stderrTail,
    observedHostProcessTree: tree, remainingObservedHostProcesses: remainingObserved,
    unownedPrivateMarkerMatches: unownedMarkerMatches,
    hostGroupRetired: groupRetired, processTreeRetired: remainingObserved.length === 0 && unownedMarkerMatches.length === 0,
    securityAgentAppeared: monitored.securityAgentAppeared,
    securityAgentReceipt: monitored.securityAgentAppeared ? join(runRoot, 'security-agent-interruption.json') : null,
    supervisorFailure: monitored.failure ? { name: String(monitored.failure.name ?? 'Error'), message: String(monitored.failure.message ?? monitored.failure).slice(0, 2000) } : null,
    privateProfileReceipt: profile ? { path: child.profilePath, sha256: profile.sha256, root: profile.value.root,
      rootPresent: profile.rootPresent, retainedForSeparateCleanup: profile.rootPresent } : null,
    privateProfileRemoved, installationRoot: installationRoot ?? null, privateInstallationRemoved,
    hostBehaviorValidated: hostValidationPassed,
    receiverReservationHeld: !(cleanupPassed || (!child && !installationRoot)),
    cleanupPassed,
    heldForSeparateOwnedCleanup: !cleanupPassed,
    success: false,
    approvalValidatedAfterPreparation: hostSummary?.approvalValidatedAfterPreparation === true,
    approvalSha256: hostResult?.value.approvalSha256 ?? null,
    readyReceiptSha256: hostResult?.value.readyReceiptSha256 ?? null,
    hostRunFlagForwardedOnce: hostArgs.filter(arg => arg === '--stage-and-wait').length === 1,
    hostAppUsesMockKeychainFirst: true,
    homePreserved: process.env.HOME,
    markerPaths,
    scope: 'A SecurityAgent or process-inspection failure interrupts the supervised Node host and its observed descendant tree. The external host remains the sole authority for the exact approved selection and Paste callbacks. If it cannot finish its own cleanup, the supervisor retains the private install/profile/receiver copies and reports their references for separate owner-checked cleanup.',
  }
  report.success = isSuccessfulSupervisedRun({ securityAgentAppeared: report.securityAgentAppeared,
    supervisorFailure: report.supervisorFailure, hostExit, hostRunFlagForwardedOnce: report.hostRunFlagForwardedOnce,
    approvalValidatedAfterPreparation: report.approvalValidatedAfterPreparation,
    cleanupPassed: report.cleanupPassed && report.appSpawned === true && report.receiverSpawned === true, hostSummary })
  await monitored.progress.finalize(report, async () => {
    if (report.receiverReservationHeld) return
    try { releasePair() }
    catch (error) {
      report.receiverReservationHeld = true
      report.receiverReservationReleaseError = String(error?.message ?? error).slice(0, 2000)
      report.success = false
    }
  })
  process.stdout.write(JSON.stringify({ phase: 'terminal', result: join(runRoot, 'result.json'), success: report.success,
    securityAgentAppeared: report.securityAgentAppeared, hostGroupRetired: report.hostGroupRetired,
    nativePermissionDenial: report.nativePermissionDenial, processTreeRetired: report.processTreeRetired,
    heldForSeparateOwnedCleanup: report.heldForSeparateOwnedCleanup }) + '\n')
  if (!report.success) process.exitCode = 1
}

async function main() {
  assert.equal(process.platform, 'darwin', 'The supervised native host is macOS-only')
  const { mode, hostArgs } = parseOuterArgs()
  const hostValues = parseHostArgs(hostArgs)
  assertHostInvocation(hostValues, mode, hostArgs)
  if (mode === 'preflight') await preflight(hostArgs, hostValues)
  else await run(hostArgs, hostValues)
}

if (resolve(process.argv[1] ?? '') === import.meta.filename) main().catch(error => {
  process.stderr.write(JSON.stringify({ schema: 'ordinary-external-selection-paste-supervisor-start-failure/v1',
    name: String(error.name ?? 'Error'), message: String(error.message ?? error).slice(0, 2000),
    effects: 'unknown-if-failure-followed-host-start' }) + '\n')
  process.exitCode = 1
})
