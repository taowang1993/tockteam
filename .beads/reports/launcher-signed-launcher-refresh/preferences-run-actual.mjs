import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { basename, dirname, join } from 'node:path'

const stage = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-preferences-saved-form.noindex-eETta9'
const repo = '/Users/taowang/projects/tockteam'
const recipePath = join(stage, 'launch-inputs.json')
const runnerPath = join(stage, 'run-actual.mjs')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const timeoutMs = 32 * 60 * 1000
const outputLimit = 2 * 1024 * 1024
const trustedPath = '/usr/bin:/bin:/usr/sbin:/sbin'
const gitEnvironment = {
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_SYSTEM: '/dev/null',
  GIT_CONFIG_COUNT: '2',
  GIT_CONFIG_KEY_0: 'core.fsmonitor',
  GIT_CONFIG_VALUE_0: 'false',
  GIT_CONFIG_KEY_1: 'core.hooksPath',
  GIT_CONFIG_VALUE_1: '/dev/null',
  GIT_OPTIONAL_LOCKS: '0',
}
const sceneSpec = {
  'form-editing': {
    flag: '--form-editing-only',
    key: 'formEditing',
    checkpoint: 'afterFormEditing',
    shots: [
      'packaged-form-editing-initial.png',
      'packaged-form-editing-pending.png',
      'packaged-form-editing-validation.png',
      'packaged-form-editing-accepted.png',
      'packaged-form-editing-reset.png',
      'packaged-form-editing-keypad.png',
    ],
    sessions: 1,
  },
  'preferences-editor': {
    flag: '--preferences-editor-only',
    key: 'preferencesEditor',
    checkpoint: 'afterPreferencesEditor',
    shots: [
      'packaged-preferences-saved.png',
      'packaged-preferences-cold-reopen.png',
      'packaged-preferences-reset.png',
    ],
    sessions: 2,
  },
}
const identityFields = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeMs', 'ctimeMs']
const statIdentity = stat => Object.fromEntries(identityFields.map(key => [key, stat[key]]))
function guardDirectory(path, expected, mode = 0o700) {
  assert.equal(fs.realpathSync(path), path, 'Private path must be canonical')
  const stat = fs.lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink(), 'Private path must be a real directory')
  assert.equal(stat.uid, process.getuid(), 'Private directory owner changed')
  assert.equal(stat.mode & 0o7777, mode, 'Private directory mode changed')
  if (expected) for (const key of ['dev', 'ino', 'uid', 'mode']) assert.equal(stat[key], expected[key], path)
  return statIdentity(stat)
}
function readFileNoFollow(path, maxBytes) {
  const stat = fs.lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink(), 'Expected a regular file: ' + path)
  assert.ok(stat.size <= maxBytes, 'Bounded file exceeded: ' + path)
  const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
  try {
    const opened = fs.fstatSync(fd)
    assert.ok(opened.isFile())
    assert.equal(opened.dev, stat.dev)
    assert.equal(opened.ino, stat.ino)
    const bytes = fs.readFileSync(fd)
    assert.ok(bytes.length <= maxBytes)
    return { bytes, identity: statIdentity(opened) }
  } finally {
    fs.closeSync(fd)
  }
}
function readJsonNoFollow(path, maxBytes) {
  const { bytes, identity } = readFileNoFollow(path, maxBytes)
  return { value: JSON.parse(bytes.toString('utf8')), bytes, identity }
}
function pinMatches(pin) {
  assert.equal(fs.realpathSync(pin.path), pin.physical, 'Pin path resolution changed: ' + pin.id)
  const { bytes, identity } = readFileNoFollow(pin.physical, pin.identity.size)
  assert.deepEqual(identity, pin.identity, 'Pinned file identity changed: ' + pin.id)
  assert.equal(hash(bytes), pin.sha256, 'Pinned file digest changed: ' + pin.id)
  return bytes.length
}
function checkPins(recipe, recipeBytes, expectedRecipeSha) {
  guardDirectory(stage, recipe.stage.identity)
  guardDirectory(recipe.environment.privateTmpdir, recipe.environment.privateTmpdirIdentity)
  assert.equal(hash(recipeBytes), expectedRecipeSha, 'Recipe digest does not match command')
  assert.deepEqual(readFileNoFollow(recipePath, 1024 * 1024).bytes, recipeBytes, 'Recipe changed on disk')
  assert.equal(recipe.environment.path, trustedPath)
  const git = args => execFileSync('/usr/bin/git', ['--no-optional-locks', ...args], {
    cwd: repo, encoding: 'utf8', timeout: 15000, maxBuffer: 4 * 1024 * 1024,
    env: { HOME: process.env.HOME, PATH: trustedPath, LANG: 'C', LC_ALL: 'C', ...gitEnvironment },
  })
  assert.equal(fs.realpathSync(repo), repo)
  assert.equal(git(['rev-parse', 'HEAD']).trim(), recipe.repository.head, 'Repository HEAD changed')
  assert.equal(git(['status', '--porcelain']), '', 'Repository must be clean')
  assert.ok(Array.isArray(recipe.pins) && recipe.pins.length >= recipe.requiredPinIds.length && recipe.pins.length <= 4096)
  const byId = new Map()
  let totalBytes = 0
  for (const pin of recipe.pins) {
    assert.ok(pin && typeof pin.id === 'string' && !byId.has(pin.id), 'Invalid or duplicate source pin')
    assert.equal(typeof pin.path, 'string')
    assert.equal(typeof pin.physical, 'string')
    assert.equal(typeof pin.sha256, 'string')
    assert.ok(pin.identity && Number.isSafeInteger(pin.identity.size) && pin.identity.size >= 0)
    totalBytes += pin.identity.size
    assert.ok(totalBytes <= 512 * 1024 * 1024, 'Pinned inputs exceed the private preflight byte budget')
    byId.set(pin.id, pin)
  }
  for (const id of recipe.requiredPinIds) assert.ok(byId.has(id), 'Missing required pin: ' + id)
  assert.equal(byId.get('runner').path, runnerPath)
  assert.equal(byId.get('runner').physical, runnerPath)
  assert.equal(hash(fs.readFileSync(runnerPath)), byId.get('runner').sha256, 'Runner changed')
  for (const pin of recipe.pins) pinMatches(pin)
  assert.equal(recipe.cli.path, byId.get('cli').path)
  assert.equal(recipe.cli.physical, byId.get('cli').physical)
  assert.equal(recipe.node.path, byId.get('node').path)
  assert.equal(recipe.node.physical, byId.get('node').physical)
  assert.equal(recipe.packageProof.path, byId.get('package-proof').path)
  assert.equal(recipe.packageProof.path, byId.get('package-proof').physical)
  assert.equal(recipe.packageProof.sha256, byId.get('package-proof').sha256)
  const packageBytes = readFileNoFollow(recipe.packageProof.path, 1024 * 1024).bytes
  const proof = JSON.parse(packageBytes.toString('utf8'))
  assert.equal(proof.built, true)
  assert.equal(proof.installed, false)
  assert.equal(proof.launched, false)
  assert.equal(proof.adHoc, true)
  assert.equal(proof.signatureVerified, true)
  assert.equal(proof.notarized, false)
  assert.equal(proof.wholeAppBuiltFromCurrentSource, false)
  assert.equal(proof.wholeGoalComplete, false)
  assert.equal(proof.work, dirname(recipe.packageProof.path))
  assert.equal(dirname(proof.work), join(repo, '.cache'))
  assert.match(basename(proof.work), /^raycast-private-mac-package\.noindex-[A-Za-z0-9]+$/u)
  assert.equal(proof.privateApp, recipe.packageProof.privateApp)
  assert.deepEqual(proof.bundle, recipe.packageProof.bundle)
  assert.deepEqual({
    sourceRevision: proof.sourceRevision,
    inheritedNativeSourceRevision: proof.inheritedNativeSourceRevision,
    refreshedFrontendSourceRevision: proof.refreshedFrontendSourceRevision,
    packagingVerificationHead: proof.packagingVerificationHead,
  }, recipe.packageProof.provenance)
  assert.equal(recipe.playwrightModule.path, byId.get('playwright-module').path)
  assert.equal(recipe.playwrightModule.sha256, byId.get('playwright-module').sha256)
  assert.equal(recipe.processHelper.modulePath, byId.get('process-helper').path)
  assert.equal(recipe.supervisor.modulePath, byId.get('supervisor').path)
  return { head: recipe.repository.head, pins: recipe.pins.length, pinnedBytes: totalBytes, packageProof: proof }
}
function readSecurityRows() {
  const output = execFileSync('/bin/ps', ['-axo', 'pid=,lstart=,command='], {
    encoding: 'utf8', timeout: 3000, maxBuffer: 2 * 1024 * 1024,
    env: { PATH: '/usr/bin:/bin', LC_ALL: 'C', LANG: 'C' },
  })
  const rows = []
  for (const line of output.split('\n')) {
    if (!line.trim()) continue
    if (!/\/SecurityAgent(?:\s|$)/u.test(line)) continue
    const fields = line.trim().split(/\s+/u)
    assert.ok(/^\d+$/u.test(fields[0]) && fields.length >= 7, 'Malformed SecurityAgent process row')
    rows.push(line.trim())
  }
  return rows
}
function readSafeJsonLine(stdout, phase) {
  const found = []
  for (const line of stdout.split(/\r?\n/u)) {
    if (!line.startsWith('{')) continue
    try {
      const value = JSON.parse(line)
      if (value && value.phase === phase) found.push(value)
    } catch {}
  }
  assert.equal(found.length, 1, 'Expected exactly one ' + phase + ' record')
  return found[0]
}
function validatePng(path, capture) {
  const { bytes } = readFileNoFollow(path, 8 * 1024 * 1024)
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(bytes.toString('ascii', 12, 16), 'IHDR')
  const dimensions = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
  assert.deepEqual(dimensions, [3024, 1898])
  assert.equal(bytes.length, capture.bytes)
  assert.equal(hash(bytes), capture.sha256)
  return { path, bytes: bytes.length, sha256: capture.sha256, pixels: dimensions }
}
function validateStart(start) {
  assert.equal(start.disposableInstalled, true)
  const outerRoot = start.installationRoot
  const root = start.root
  assert.equal(dirname(outerRoot), join(repo, '.cache'))
  assert.match(basename(outerRoot), /^raycast-installed-proof\.noindex-[A-Za-z0-9]+$/u)
  guardDirectory(outerRoot)
  guardDirectory(root)
  assert.equal(root, join(outerRoot, 'transition.noindex'))
  assert.equal(start.privateApp, join(root, 'Applications', 'TockTeam Desktop.app'))
  return { outerRoot, root }
}
function validateReport(scene, recipe, start, terminal, report) {
  const spec = sceneSpec[scene]
  const { outerRoot, root } = validateStart(start)
  assert.equal(terminal.result, join(root, 'result.json'))
  assert.equal(report.root, root)
  assert.equal(report.sourceRevision, recipe.repository.head)
  assert.equal(report.authorization?.date, recipe.authorization.date)
  assert.equal(report.authorization?.provider, recipe.authorization.provider)
  assert.equal(report.authorization?.extendedDisplayGuardUsed, false)
  assert.equal(report.packageProof?.path, recipe.packageProof.path)
  assert.equal(report.packageProof?.sha256, recipe.packageProof.sha256)
  assert.deepEqual(report.packageProof?.bundle, recipe.packageProof.bundle)
  assert.equal(report.publication, false)
  assert.equal(report.systemUrlPermissionOnly, false)
  assert.equal(report.permissionPromptApproval, undefined)
  assert.equal(report.checksPassed, true)
  assert.equal(report.cleanupPassed, true)
  assert.deepEqual(report.errors, [])
  assert.deepEqual(report.failedRequests, [])
  assert.deepEqual(report.changedProtectedFiles, [])
  assert.equal(report.securityAgentAppeared, false)
  assert.equal(report.cleanupFailure, undefined)
  assert.equal(report.progressFailure, undefined)
  assert.equal(report.asarUnchanged, true)
  assert.equal(report.nativeUnchanged, true)
  assert.equal(report.sourceAsarUnchanged, true)
  assert.equal(report.sourceNativeUnchanged, true)
  assert.equal(report.sourceBundleMatches, true)
  assert.ok(report[spec.key] && typeof report[spec.key] === 'object')
  assert.equal(report.sessions.length, spec.sessions)
  assert.equal(new Set(report.sessions.map(row => row.rootPid)).size, spec.sessions)
  for (let index = 0; index < report.sessions.length; index++) {
    const session = report.sessions[index]
    assert.equal(session.index, index + 1)
    assert.equal(session.args?.[0], '--use-mock-keychain')
    assert.equal(session.args?.includes('--toggle'), false)
    assert.equal(session.cleanQuit, true)
    assert.equal(session.nativeLoad?.performed, false)
    const checkpoint = session[spec.checkpoint]
    assert.ok(checkpoint && typeof checkpoint === 'object')
    assert.equal(checkpoint.checkpoint, 'after-' + scene + (index > 0 ? '-reopen' : ''))
    assert.equal(checkpoint.focusedWindowCount, 0)
    assert.ok(Array.isArray(checkpoint.windows) && checkpoint.windows.length > 0)
    assert.ok(checkpoint.windows.every(window => window.focused === false))
  }
  assert.equal(report.privateInstallation?.source, recipe.packageProof.privateApp)
  assert.equal(report.privateInstallation?.destination, start.privateApp)
  assert.equal(report.privateInstallation?.systemInstallation, false)
  assert.equal(report.privateInstallation?.singleInstall, true)
  assert.equal(report.privateInstallation?.sameArtifactReinstall, false)
  assert.equal(report.privateInstallation?.transactions?.length, 1)
  assert.equal(report.privateInstallation.transactions[0].phase, 'initial')
  assert.equal(report.privateInstallation?.removal?.temporaryInstallRemoved, true)
  assert.equal(report.privateInstallation?.removal?.backupsRemoved, true)
  assert.equal(report.privateInstallation?.removal?.sourcePreserved, true)
  // Signed scenes return before the optional app-replacement transition.
  assert.equal(report.privateInstallation?.profilePreserved, undefined)
  assert.ok(report.privateInstallation?.removal?.profilePreserved?.entries > 0)
  assert.equal(report.privateInstallation?.removal?.profilePreserved?.sha256?.length, 64)
  assert.equal(report.isolatedProfileRoot ?? root, root)
  assert.equal(fs.existsSync(start.privateApp), false)
  const applications = join(root, 'Applications')
  const backups = join(root, 'Backups')
  assert.deepEqual(fs.readdirSync(applications), [])
  assert.deepEqual(fs.readdirSync(backups), [])
  const captures = report.captures
  assert.deepEqual(captures.map(row => row.file), spec.shots)
  const captureReadbacks = []
  for (const capture of captures) {
    assert.equal(capture.mode, 'composed-packaged-launcher')
    assert.equal(capture.geometryEmulated, true)
    assert.equal(capture.canonicalDark, true)
    assert.deepEqual(capture.pixels, [3024, 1898])
    assert.deepEqual(capture.state?.geometry, [1512, 949, 2])
    assert.equal(capture.state?.colorScheme, 'dark')
    assert.equal(capture.state?.skin, null)
    assert.equal(capture.state?.bodySkin, null)
    assert.equal(capture.state?.node, 'undefined')
    captureReadbacks.push(validatePng(join(root, 'unpublished', capture.file), capture))
  }
  return { root, outerRoot, privateApp: start.privateApp, captureReadbacks }
}
function readPreviousFormReceipt(path, sha256, recipe) {
  assert.equal(path, '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-scene-result-reader.noindex-wZ9qxU/form-editing-saved-assessment.json')
  assert.equal(sha256, recipe.formPrerequisite.sha256)
  const { bytes, value, identity } = readJsonNoFollow(path, 512 * 1024)
  assert.equal(hash(bytes), sha256)
  assert.equal(value.schema, 'signed-form-saved-assessment/v1')
  assert.equal(value.scene, 'form-editing')
  assert.equal(value.sceneEvidenceAccepted, true)
  assert.equal(value.normalCliExitVerified, true)
  assert.equal(value.ownedGroupRetired, true)
  assert.equal(value.securityAgentAppeared, false)
  assert.equal(value.appProcessExitVerified, false)
  assert.equal(value.originalOuterFlagsChanged, false)
  assert.equal(value.originalOuter.originalScenePassed, false)
  assert.equal(value.repoHead, recipe.formPrerequisite.repoHead)
  assert.equal(value.packageProofSha256, recipe.packageProof.sha256)
  assert.equal(value.formRuntimeRecipeSha256, recipe.formPrerequisite.runtimeRecipeSha256)
  const originalOuter = readJsonNoFollow(value.originalOuter.path, 512 * 1024)
  assert.equal(hash(originalOuter.bytes), value.originalOuter.sha256)
  assert.equal(originalOuter.value.scenePassed, false)
  assert.equal(originalOuter.value.appProcessExitVerified, false)
  assert.equal(originalOuter.value.ownedGroupRetired, true)
  assert.deepEqual(originalOuter.value.status, { code: 0, signal: null })
  const originalReport = readJsonNoFollow(value.report.path, 8 * 1024 * 1024)
  assert.equal(hash(originalReport.bytes), value.report.sha256)
  assert.equal(originalReport.value.checksPassed, true)
  assert.equal(originalReport.value.cleanupPassed, true)
  const formRecipe = readJsonNoFollow(recipe.formPrerequisite.runtimeRecipePath, 1024 * 1024)
  assert.equal(hash(formRecipe.bytes), value.formRuntimeRecipeSha256)
  assert.equal(formRecipe.value.repository.head, value.repoHead)
  for (const pin of formRecipe.value.pins) pinMatches(pin)
  const qa = readJsonNoFollow(value.visualQa.path, 128 * 1024)
  assert.equal(hash(qa.bytes), value.visualQa.sha256)
  assert.equal(qa.value.allOriginalsInspected, true)
  assert.equal(qa.value.accepted, true)
  return { path, sha256, identity, sceneEvidenceAccepted: true, originalOuterScenePassed: false, originalSourcePinsRechecked: formRecipe.value.pins.length }
}

async function main() {
  const args = process.argv.slice(2)
  assert.equal(args.length, 4, 'Preferences requires recipe and accepted saved Form assessment SHA-256')
  const [scene, suppliedRecipePath, suppliedRecipeSha, priorFormSha] = args
  assert.equal(scene, 'preferences-editor', 'This runner cannot replay Form Editing')
  assert.equal(suppliedRecipePath, recipePath, 'Unexpected recipe path')
  assert.match(suppliedRecipeSha, /^[a-f0-9]{64}$/u)
  const runnerPin = readFileNoFollow(runnerPath, 1024 * 1024).bytes
  const { bytes: recipeBytes, value: recipe } = readJsonNoFollow(recipePath, 1024 * 1024)
  assert.equal(hash(recipeBytes), suppliedRecipeSha, 'Recipe SHA-256 mismatch')
  assert.equal(recipe.schema, 'tockteam-signed-preferences-with-saved-form/v1')
  assert.equal(recipe.binding?.status, 'bound', 'Draft recipe is intentionally not executable')
  assert.equal(recipe.stage.path, stage)
  guardDirectory(stage, recipe.stage.identity)
  assert.equal(hash(runnerPin), recipe.runner.sha256, 'Runner SHA-256 mismatch')
  assert.equal(recipe.runner.path, runnerPath)
  assert.equal(recipe.runner.sha256, recipe.pins.find(pin => pin.id === 'runner')?.sha256)
  assert.equal(process.env.HOME, recipe.environment.home, 'HOME must remain the existing user HOME')
  assert.equal(recipe.environment.privateTmpdir, join(stage, 'tmp'))
  assert.equal(recipe.scopes?.inactiveMainDisplay, true)
  assert.equal(recipe.scopes?.appScopedCdp, true)
  assert.equal(recipe.scopes?.globalInput, false)
  assert.equal(recipe.scopes?.nativePicker, false)
  assert.equal(recipe.scopes?.accountFlows, false)
  assert.equal(recipe.scopes?.automationPermissionPrompt, false)
  const expectedOutput = join(stage, scene + '-outer-result.json')
  const stdoutPath = join(stage, scene + '.stdout.log')
  const stderrPath = join(stage, scene + '.stderr.log')
  for (const path of [expectedOutput, stdoutPath, stderrPath]) assert.equal(fs.existsSync(path), false, 'Output already exists: ' + path)
  const priorFormReceipt = readPreviousFormReceipt(recipe.formPrerequisite.path, priorFormSha, recipe)

  const pinSummaryBefore = checkPins(recipe, recipeBytes, suppliedRecipeSha)
  const securityBaselineRows = readSecurityRows()
  const securityBaseline = new Set(securityBaselineRows)
  const deadline = Date.now() + timeoutMs
  const result = {
    schema: 'tockteam-installed-main-display-two-scene-outer/v1',
    createdAt: new Date().toISOString(),
    scene,
    scenePassed: false,
    checksPassed: false,
    normalCliExitVerified: false,
    appProcessExitVerified: false,
    ownedGroupRetired: false,
    securityAgentAppeared: false,
    recipePath,
    recipeSha256: suppliedRecipeSha,
    priorFormReceipt,
    repoHead: recipe.repository.head,
    packageProofPath: recipe.packageProof.path,
    packageProofSha256: recipe.packageProof.sha256,
    outputRoot: null,
    transitionRoot: null,
    reportPath: null,
    reportSha256: null,
    privateAppPath: null,
    sessionsExpected: sceneSpec[scene].sessions,
    capturesExpected: sceneSpec[scene].shots,
    status: null,
    stdoutPath,
    stderrPath,
    stdoutBytes: 0,
    stderrBytes: 0,
    errors: [],
    inputPinsBefore: pinSummaryBefore,
    inputPinsAfter: null,
    scope: recipe.scopes,
    wholeAppBuiltFromCurrentSource: false,
    wholeGoalComplete: false,
  }
  let child, stopWatching, stopPromise, stdoutFd, stderrFd, closeObserved
  let stdoutBytes = 0, stderrBytes = 0, outputExceeded = false
  const stdoutChunks = [], stderrChunks = []
  let status
  const stop = () => stopPromise ??= (async () => {
    if (!child) return
    if (stopWatching) await stopWatching(1000)
    else {
      const { stopOwnedChild, hasOwnedChildRetired } = processHelpers
      await stopOwnedChild(child, 1000, true)
      assert.equal(hasOwnedChildRetired(child, { group: true }), true)
    }
    assert.equal(processHelpers.hasOwnedChildRetired(child, { group: true }), true)
  })()
  let processHelpers, supervisor
  try {
    stdoutFd = fs.openSync(stdoutPath, fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_WRONLY | fs.constants.O_NOFOLLOW, 0o600)
    stderrFd = fs.openSync(stderrPath, fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_WRONLY | fs.constants.O_NOFOLLOW, 0o600)
    for (const pin of recipe.pins) pinMatches(pin)
    assert.equal(recipe.node.path, recipe.pins.find(pin => pin.id === 'node')?.path)
    assert.equal(recipe.playwrightModule.path, recipe.pins.find(pin => pin.id === 'playwright-module')?.path)
    const { spawnOwnedChild, stopOwnedChild, watchTrackedChild, hasOwnedChildRetired } = await import(recipe.processHelper.modulePath)
    processHelpers = { spawnOwnedChild, stopOwnedChild, watchTrackedChild, hasOwnedChildRetired }
    const { superviseMainDisplayCapture } = await import(recipe.supervisor.modulePath)
    supervisor = superviseMainDisplayCapture
    assert.equal(typeof supervisor, 'function')
    const cliArgs = [
      '--main-display-authorized',
      '--package-proof', recipe.packageProof.path,
      '--package-proof-sha256', recipe.packageProof.sha256,
      '--playwright-module', recipe.playwrightModule.path,
      '--disposable-installed',
      '--single-install',
      sceneSpec[scene].flag,
    ]
    const env = {
      HOME: process.env.HOME,
      TMPDIR: recipe.environment.privateTmpdir,
      PATH: recipe.environment.path,
      LANG: 'C',
      LC_ALL: 'C',
      NODE_DISABLE_COMPILE_CACHE: '1',
      JITI_FS_CACHE: 'false',
      ...gitEnvironment,
    }
    assert.equal(env.HOME, '/Users/taowang')
    assert.equal(env.TMPDIR, recipe.environment.privateTmpdir)
    child = processHelpers.spawnOwnedChild(recipe.node.physical, [
      '--experimental-strip-types',
      recipe.cli.physical,
      ...cliArgs,
    ], { cwd: repo, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
    stopWatching = processHelpers.watchTrackedChild(child)
    const collect = (kind, chunk) => {
      const bytes = Buffer.from(chunk)
      const current = kind === 'stdout' ? stdoutBytes : stderrBytes
      const allowed = Math.max(0, outputLimit - current)
      const kept = bytes.subarray(0, allowed)
      if (kind === 'stdout') {
        stdoutBytes += bytes.length
        if (kept.length) {
          fs.writeSync(stdoutFd, kept)
          stdoutChunks.push(kept)
        }
      } else {
        stderrBytes += bytes.length
        if (kept.length) {
          fs.writeSync(stderrFd, kept)
          stderrChunks.push(kept)
        }
      }
      if (bytes.length > allowed) outputExceeded = true
    }
    child.stdout.on('data', chunk => collect('stdout', chunk))
    child.stderr.on('data', chunk => collect('stderr', chunk))
    const closed = new Promise((resolve, reject) => {
      child.once('error', reject)
      child.once('close', (code, signal) => {
        closeObserved = { code, signal }
        resolve(closeObserved)
      })
    })
    void closed.catch(() => {})
    const inspect = () => {
      guardDirectory(stage, recipe.stage.identity)
      guardDirectory(recipe.environment.privateTmpdir, recipe.environment.privateTmpdirIdentity)
      assert.ok(Date.now() < deadline, 'Outer installed scene deadline exceeded')
      assert.equal(outputExceeded, false, 'Outer child output exceeded its bound')
      const fresh = readSecurityRows().filter(row => !securityBaseline.has(row))
      if (fresh.length) {
        result.securityAgentAppeared = true
        result.errors.push({ phase: 'SecurityAgent', rows: fresh, at: new Date().toISOString() })
        throw Error('SecurityAgent appeared; stopping the owned proof')
      }
    }
    const capture = async signal => {
      const childStatus = await closed
      result.status = childStatus
      signal.throwIfAborted()
      assert.equal(childStatus.code, 0, Buffer.concat(stderrChunks).toString('utf8').slice(-10000))
      assert.equal(childStatus.signal, null)
      const output = Buffer.concat(stdoutChunks).toString('utf8')
      const start = readSafeJsonLine(output, 'starting-composed-private-app')
      const terminal = readSafeJsonLine(output, 'terminal')
      validateStart(start)
      assert.equal(terminal.result, join(start.root, 'result.json'))
      assert.equal(terminal.checksPassed, true)
      assert.equal(terminal.cleanupPassed, true)
      const { bytes: reportBytes, value: report } = readJsonNoFollow(terminal.result, 8 * 1024 * 1024)
      result.reportPath = terminal.result
      result.reportSha256 = hash(reportBytes)
      const validated = validateReport(scene, recipe, start, terminal, report)
      result.outputRoot = validated.outerRoot
      result.transitionRoot = validated.root
      result.privateAppPath = validated.privateApp
      result.captureReadbacks = validated.captureReadbacks
      result.sceneReportSummary = {
        sourceRevision: report.sourceRevision,
        packageProof: report.packageProof,
        sessions: report.sessions.map(row => ({ index: row.index, rootPid: row.rootPid, args: row.args, cleanQuit: row.cleanQuit, nativeLoad: row.nativeLoad })),
        captureNames: report.captures.map(row => row.file),
        formEditing: scene === 'form-editing' ? report.formEditing : undefined,
        preferencesEditor: scene === 'preferences-editor' ? report.preferencesEditor : undefined,
        privateInstallation: report.privateInstallation,
        profileRoot: report.isolatedProfileRoot ?? report.root,
        errors: report.errors,
        failedRequests: report.failedRequests,
        changedProtectedFiles: report.changedProtectedFiles,
        publication: report.publication,
      }
      assert.equal(start.privateApp, join(start.root, 'Applications', 'TockTeam Desktop.app'))
      assert.equal(start.root, join(start.installationRoot, 'transition.noindex'))
      assert.equal(report.privateInstallation.destination, start.privateApp)
      result.normalCliExitVerified = childStatus.code === 0 && childStatus.signal === null
      result.scenePassed = true
      result.checksPassed = true
      result.report = {
        checksPassed: report.checksPassed,
        cleanupPassed: report.cleanupPassed,
        authorization: report.authorization,
        sourceBundleMatches: report.sourceBundleMatches,
        asarUnchanged: report.asarUnchanged,
        nativeUnchanged: report.nativeUnchanged,
        sourceAsarUnchanged: report.sourceAsarUnchanged,
        sourceNativeUnchanged: report.sourceNativeUnchanged,
        protectedChanged: report.changedProtectedFiles.length,
      }
    }
    await supervisor({ capture, inspect, stop, cleanup: stop, intervalMs: 250 })
  } catch (error) {
    result.errors.push({ phase: 'outer-run', message: String(error?.message ?? error), stack: String(error?.stack ?? error) })
    try { await stop() } catch (stopError) {
      result.errors.push({ phase: 'outer-stop', message: String(stopError?.message ?? stopError), stack: String(stopError?.stack ?? stopError) })
    }
  } finally {
    if (stdoutFd !== undefined) fs.closeSync(stdoutFd)
    if (stderrFd !== undefined) fs.closeSync(stderrFd)
    result.status ??= status ?? closeObserved
    result.stdoutBytes = stdoutBytes
    result.stderrBytes = stderrBytes
    result.outputExceeded = outputExceeded
    result.ownedGroupRetired = !!child && !!processHelpers?.hasOwnedChildRetired(child, { group: true })
    try {
      const fresh = readSecurityRows().filter(row => !securityBaseline.has(row))
      if (fresh.length) {
        result.securityAgentAppeared = true
        result.errors.push({ phase: 'terminal-SecurityAgent', rows: fresh })
      }
    } catch (error) {
      result.errors.push({ phase: 'terminal-SecurityAgent-census', message: String(error?.message ?? error) })
    }
    try {
      result.inputPinsAfter = checkPins(recipe, recipeBytes, suppliedRecipeSha)
    } catch (error) {
      result.errors.push({ phase: 'terminal-pins', message: String(error?.message ?? error), stack: String(error?.stack ?? error) })
    }
    if (child && !result.ownedGroupRetired) result.errors.push({ phase: 'terminal-ownership', message: 'The original CLI handle lacks a positive owned-group retirement certificate' })
    result.endedAt = new Date().toISOString()
    result.scenePassed = result.scenePassed && result.normalCliExitVerified && result.ownedGroupRetired
      && !result.securityAgentAppeared && !result.outputExceeded && result.errors.length === 0
    result.checksPassed = result.scenePassed
    fs.writeFileSync(expectedOutput, JSON.stringify(result, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
    console.log(JSON.stringify({ phase: 'outer-terminal', scene, code: result.status?.code, retired: result.ownedGroupRetired, checksPassed: result.checksPassed, report: expectedOutput }))
    if (!result.checksPassed) process.exitCode = 1
  }
}

await main()

