import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { basename, dirname, join } from 'node:path'

const stage = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-form-preferences.noindex-wZVf6I'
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
function readPreviousFormReceipt(path, sha256, recipe, recipeSha256) {
  const { bytes, value, identity } = readJsonNoFollow(path, 512 * 1024)
  assert.equal(hash(bytes), sha256, 'Form scene receipt changed')
  assert.equal(value.scene, 'form-editing')
  assert.equal(value.scenePassed, true)
  assert.equal(value.normalCliExitVerified, true)
  assert.equal(value.ownedGroupRetired, true)
  assert.equal(value.securityAgentAppeared, false)
  assert.equal(value.repoHead, recipe.repository.head)
  assert.equal(value.packageProofSha256, recipe.packageProof.sha256)
  assert.equal(value.recipeSha256, recipeSha256)
  return { path, sha256, identity, scenePassed: true }
}

export { validateReport, readFileNoFollow, readSafeJsonLine }
