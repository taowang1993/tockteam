import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

// Keep the readback trust checks self-contained; only Node built-ins are loaded.
function checkedFile(path, maximum, retain) {
  assert.equal(retain, false)
  assert.equal(fs.realpathSync(path), path)
  const before = fs.lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid())
    && (Number(before.mode) & 0o022) === 0 && before.size >= 0n && before.size <= BigInt(maximum))
  const identity = full(before)
  const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
  try {
    assert.deepEqual(full(fs.fstatSync(fd, { bigint: true })), identity)
    const buffer = Buffer.alloc(65536), digest = createHash('sha256')
    let total = 0
    while (true) {
      const count = fs.readSync(fd, buffer, 0, Math.min(buffer.length, maximum + 1 - total), null)
      if (count === 0) break
      total += count; assert.ok(total <= maximum)
      digest.update(buffer.subarray(0, count))
    }
    assert.equal(total, Number(before.size))
    assert.deepEqual(full(fs.fstatSync(fd, { bigint: true })), identity)
    assert.deepEqual(full(fs.lstatSync(path, { bigint: true })), identity)
    return { bytes: total, sha256: digest.digest('hex'), identity }
  } finally { fs.closeSync(fd) }
}

function directoryPin(path, privateMode) {
  assert.equal(fs.realpathSync(path), path)
  const stat = fs.lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o022) === 0)
  if (privateMode) assert.equal(stat.mode & 0o777, 0o700)
  for (const key of ['dev', 'ino', 'uid', 'mode']) assert.ok(Number.isSafeInteger(stat[key]) && stat[key] >= 0)
  return { path, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}

const repo = '/Users/taowang/projects/tockteam'
const stage = import.meta.dirname
const parent = join(repo, '.cache')
const expectedHead = 'b45687253c1ba9eb409c0cc659206dad13dfb09c'
const expectedProduct = 'f25c66a94cc73bd803dc31f2edf862e6cdeb0241'
const expectedPackageSha = '37ff9a66ec63d480b80ece366e9292498a5d0c19cf7ff1d1d964396310856535'
const expectedScopeSha = 'c1a26bb89119f21fdc4508be978c196fa16314807864c83047fcd7ae5bffddb1'
const expectedSupervisorPath = join(parent, 'raycast-current-owned-hud-direct-supervision.noindex-jfPufb/supervisor-result.json')
const expectedSupervisorSha = '5f07b5136359b629c379a109b34044722e929523d95632ca965961e005cc4d0a'
const expectedAppPath = '/private/tmp/raycast-packaged-desktop.noindex-8bT0tY/result.json'
const expectedAppSha = '60d2cc79ae073197cf2a6feaa9f396b85c0bf97faa4a555e30a7af18e497d35a'
const [head, packagePath, packageSha, ...extra] = process.argv.slice(2)
assert.deepEqual(extra, [])
assert.equal(head, expectedHead)
assert.equal(packageSha, expectedPackageSha)
assert.equal(packagePath, join(parent, 'raycast-private-mac-package.noindex-dDaNco/result.json'))
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0')
assert.equal(process.umask(), 0o022)
const env = { HOME: '/Users/taowang', PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', NODE_DISABLE_COMPILE_CACHE: '1', __CF_USER_TEXT_ENCODING: '0x1F5:0x0:0x52' }
assert.deepEqual({ ...process.env }, env)

const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const pin = (path, maxBytes = 256 * 1024 ** 2, expectedSha) => {
  const value = { path, ...checkedFile(path, maxBytes, false) }
  if (expectedSha !== undefined) assert.equal(value.sha256, expectedSha, path)
  return value
}
const checkPin = value => {
  assert.equal(fs.realpathSync(value.path), value.path)
  const actual = pin(value.path, Math.max(256 * 1024 ** 2, value.bytes), value.sha256)
  assert.deepEqual(actual, value, `Input pin changed: ${value.path}`)
  assert.deepEqual(full(fs.lstatSync(value.path, { bigint: true })), value.identity, `Input identity changed: ${value.path}`)
  return actual
}
const readJson = path => JSON.parse(fs.readFileSync(path, 'utf8'))
const save = (name, value) => {
  const path = join(stage, name)
  const bytes = Buffer.from(JSON.stringify(value, null, 2) + '\n')
  const fd = fs.openSync(path, 'wx', 0o600)
  try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd) } finally { fs.closeSync(fd) }
  return pin(path, bytes.length, hash(bytes))
}
const git = (...args) => execFileSync('/usr/bin/git', [
  '--no-optional-locks', '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null',
  '-c', 'core.untrackedCache=false', '-c', 'core.attributesFile=/dev/null', ...args,
], {
  cwd: repo,
  env: { ...env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_ATTR_NOSYSTEM: '1', GIT_NO_REPLACE_OBJECTS: '1', GIT_NO_LAZY_FETCH: '1' },
  timeout: 15000, maxBuffer: 8 * 1024 ** 2,
})
assert.equal(git('rev-parse', 'HEAD').toString().trim(), head)
assert.equal(git('status', '--porcelain=v1', '--untracked-files=all').length, 0)

const scopePath = join(stage, 'scope-owned-hud-direct.json')
const scopePin = pin(scopePath, 65536, expectedScopeSha)
const scope = readJson(scopePath)
assert.deepEqual([scope.schema, scope.sourceRevision, scope.signedProduct, scope.role, scope.sceneLabel],
  ['raycast-installed-window-close-launch/v1', head, expectedProduct.slice(0, 8), 'direct-owned-hud', 'HUD'])
assert.deepEqual([scope.authority.ownInactiveElectronOnly, scope.authority.preEntryPlacementRequired, scope.authority.showInactive,
  scope.authority.globalInput, scope.authority.systemInstallation, scope.authority.privateSingleInstallation,
  scope.authority.exactOwnedHudFixtureOnly, scope.authority.allowedChildren], [true, true, true, false, false, false, true, 1])
assert.deepEqual(scope.appArgs, [
  '--main-display-authorized', '--package-proof=' + packagePath, '--package-proof-sha256=' + packageSha,
  '--playwright-module=' + scope.playwright.physicalInput, '--owned-hud-only',
])
assert.deepEqual([scope.limits.starts, scope.limits.extensionChildren, scope.limits.concurrentExtensionChildren], [1, 1, 1])
assert.equal(scope.packageProof.path, packagePath)
assert.equal(scope.packageProof.sha256, packageSha)

const closurePin = checkPin(scope.closure)
const closure = readJson(closurePin.path)
assert.deepEqual([closure.head, closure.product], [head, expectedProduct])
assert.ok(Array.isArray(closure.paths) && closure.paths.length > 0)
const originalInputs = [...scope.codePins, ...closure.paths]
const verifyOriginalInputs = () => { for (const value of originalInputs) checkPin(value) }
verifyOriginalInputs()
const terminalPointerPath = join(stage, 'terminal-owned-hud-direct-pin.json')
const terminalPointerPin = pin(terminalPointerPath, 65536)
const terminalPointer = readJson(terminalPointerPath)
assert.deepEqual([terminalPointer.path, terminalPointer.sha256], [expectedSupervisorPath, expectedSupervisorSha])
const terminalPin = checkPin(terminalPointer)
const sup = readJson(terminalPin.path)
assert.deepEqual(sup.scope, scopePin)
assert.deepEqual(sup.closeResult, { code: 0, signal: null })
assert.deepEqual([sup.verificationProcessComplete, sup.stopped, sup.disposableInstallationRequested, sup.systemInstallation],
  [true, true, false, false])
assert.equal(sup.failure, undefined)
assert.deepEqual([sup.lastPhase.phase, sup.lastPhase.result, sup.lastPhase.checksPassed, sup.lastPhase.cleanupPassed],
  ['terminal', expectedAppPath, true, true])
assert.match(sup.consumerRoot, /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u)
const consumerRoot = sup.consumerRoot
assert.equal(sup.scope.path, scopePin.path)
const consumerRootPin = directoryPin(consumerRoot, true)
const supervisorRootPin = directoryPin(scope.root, true)
for (const key of ['dev', 'ino', 'uid', 'mode']) {
  assert.equal(String(supervisorRootPin[key]), scope.rootIdentity[key])
  assert.equal(String(consumerRootPin[key]), sup.consumerRootIdentity[key])
}

const packageProof = checkPin(scope.packageProof)
const pkg = readJson(packageProof.path)
assert.deepEqual([pkg.sourceRevision, pkg.signatureVerified, pkg.adHoc, pkg.homePreserved, pkg.installed, pkg.launched],
  [expectedProduct, true, true, true, false, false])
assert.equal(git('diff', '--name-only', expectedProduct, head, '--', 'src', 'plugins', 'assets', 'vendor', 'package.json', 'pnpm-lock.yaml').length, 0)
const staticProof = pin(pkg.sourceStaticInspection.path, 256 * 1024 ** 2, pkg.sourceStaticInspection.sha256)
assert.equal(readJson(staticProof.path).sourceRevision, expectedProduct)
const archive = pin(pkg.inspection.appPath, 4 * 1024 ** 3, pkg.inspection.archive.sha256)
const native = pin(pkg.inspection.native.path, 256 * 1024 ** 2, pkg.inspection.native.sha256)
const fileDialogNative = pin(pkg.inspection.fileDialogNative.path, 256 * 1024 ** 2, pkg.inspection.fileDialogNative.sha256)
const executable = pin(pkg.executable, 256 * 1024 ** 2)
assert.deepEqual([archive.bytes, native.bytes, fileDialogNative.bytes],
  [pkg.inspection.archive.bytes, pkg.inspection.native.bytes, pkg.inspection.fileDialogNative.bytes])

const appPin = pin(expectedAppPath, 64 * 1024 ** 2, expectedAppSha)
const app = readJson(appPin.path)
for (const key of ['checksPassed', 'cleanupPassed', 'asarUnchanged', 'nativeUnchanged', 'sourceAsarUnchanged', 'sourceNativeUnchanged', 'sourceBundleMatches']) {
  assert.equal(app[key], true, key)
}
for (const key of ['changedProtectedFiles', 'remainingOwned', 'unownedMarkerMatches', 'unownedGroupMatches', 'errors', 'failedRequests']) {
  assert.deepEqual(app[key], [], key)
}
assert.equal(app.securityAgentAppeared, false)
assert.deepEqual([app.sourceRevision, app.root, app.packageProof.sha256, app.packageProof.asarSha256, app.packageProof.nativeSha256],
  [head, consumerRoot, packageSha, pkg.inspection.archive.sha256, pkg.inspection.native.sha256])
assert.equal(app.privateInstallation, undefined)
assert.equal(app.isolatedProfileRoot, undefined)
assert.equal(app.sessions.length, 1)
const session = app.sessions[0]
assert.equal(session.args[0], '--use-mock-keychain')
assert.ok(session.args.includes('--no-proxy-server'))
assert.ok(session.args.includes('--user-data-dir=' + join(consumerRoot, 'user-data')))
assert.ok(session.args.includes('--tockteam-launcher-owned-hud-proof'))
assert.ok(!session.args.includes('--toggle'))
assert.ok(!session.args.some(arg => /disposable-installed|single-install/u.test(arg)))
assert.equal(session.cleanQuit, true)
assert.deepEqual(session.normalExit, { code: 0, signal: null })
for (const checkpoint of [session.focus, session.afterOwnedHud]) {
  assert.equal(checkpoint.focusedWindowCount, 0)
  assert.ok(checkpoint.windows.length > 0 && checkpoint.windows.every(window => window.focused === false))
}
assert.equal(session.afterOwnedHud.checkpoint, 'after-owned-hud')

const id = row => `${row.pid}:${row.birth}`
const sameIdentity = (row, witness) => row.pid === witness.pid && row.birth === witness.birth
  && row.parent === witness.parent && row.group === witness.group
const main = app.processTree.find(row => row.pid === session.rootPid)
const supervisorMain = sup.observedProcesses.find(row => row.pid === session.rootPid && row.parent === sup.workerPid && row.group === session.rootPid)
assert.ok(main && supervisorMain, 'Main birth identity must be witnessed by both app and supervisor')
assert.deepEqual([main.birth, main.parent, main.group], [supervisorMain.birth, supervisorMain.parent, supervisorMain.group])
const report = app.ownedHud
assert.ok(report)
const fixtures = report.fixtures
assert.deepEqual([fixtures.installationId, fixtures.extensionId, fixtures.command, fixtures.digest],
  ['legacy', 'owned-hud-proof', 'show', '5856676035a41b8d5e7b32cbe20527bf96e1f6ff392a84f0809419550e64dd7b'])
assert.deepEqual([fixtures.sourceSeal.schemaVersion, fixtures.sourceSeal.files, fixtures.sourceSeal.directories,
  fixtures.sourceSeal.symlinks, fixtures.sourceSeal.bytes], [1, 2, 1, 0, 285])
assert.match(fixtures.sourceSeal.sha256, /^[a-f0-9]{64}$/u)
const flow = report.flow
assert.ok(flow)
assert.equal(flow.naturalRetirement, true)
assert.deepEqual(flow.children, [flow.child])
assert.deepEqual(flow.request, { title: 'Owned HUD Fixture', options: { clearRootSearch: false, popToRootType: 'default' } })
assert.deepEqual([flow.observation.shown, flow.observation.closed, flow.observation.launcherHidden,
  flow.observation.outcome.succeeded, flow.observation.outcome.eventId], [true, true, true, true, 'run'])
assert.ok(flow.observation.readingMs >= 1950 && flow.observation.readingMs < 10000)
assert.equal(flow.observation.showCalls, 1)
assert.equal(flow.observation.showEvents, 0)
assert.equal(report.childWitnesses.length, 1)
const witness = report.childWitnesses[0]
assert.ok(Number.isSafeInteger(witness.pid) && witness.pid > 1)
assert.ok(typeof witness.birth === 'string' && witness.birth.length > 0)
assert.deepEqual([witness.pid, witness.parent, witness.group, witness.birth, witness.command ? typeof witness.command : ''],
  [witness.pid, session.rootPid, witness.pid, witness.birth, 'string'])
const commandNode = join(pkg.privateApp, 'Contents/Resources/node-runtime/bin/node')
const commandPrefix = commandNode + ' ' + join(consumerRoot, 'user-data/tmp') + '/tockteam-user-raycast-'
assert.ok(witness.command.startsWith(commandPrefix) && witness.command.endsWith('/child.mjs'), 'Witness must preserve the command child full argv path')
assert.match(witness.command.slice(commandPrefix.length), /^[A-Za-z0-9]+\/child\.mjs$/u)
assert.deepEqual(flow.children, [`${witness.pid}:${witness.birth}`])
for (const [label, rows] of [['app census', app.processTree], ['supervisor census', sup.observedProcesses]]) {
  const matches = rows.filter(row => sameIdentity(row, witness))
  assert.ok(matches.length > 0, `${label} must contain the same child birth, parent, and group identity`)
  assert.ok(matches.every(row => row.command === witness.command || row.command === '(node)'),
    `${label} may use the full argv or a truncated (node) name only for the same witnessed identity`)
}
const appChildRows = app.processTree.filter(row => sameIdentity(row, witness))
assert.equal(appChildRows.length, 1)
assert.deepEqual([witness.parent, witness.group], [session.rootPid, witness.pid])

const nativeCapture = report.nativeCapture
assert.deepEqual([nativeCapture.file, nativeCapture.mode, nativeCapture.geometryEmulated, nativeCapture.canonicalDark],
  ['packaged-owned-hud-native.png', 'composed-packaged-native-hud', false, true])
assert.ok([1, 2].includes(nativeCapture.scaleFactor))
assert.deepEqual(nativeCapture.pixels, [640 * nativeCapture.scaleFactor, 160 * nativeCapture.scaleFactor])
const nativeCapturePin = pin(join(consumerRoot, 'unpublished', nativeCapture.file), 1024 * 1024, nativeCapture.sha256)
const nativeBytes = fs.readFileSync(nativeCapturePin.path)
assert.equal(nativeCapturePin.bytes, nativeCapture.bytes)
assert.ok(nativeBytes.length >= 33 && nativeBytes.length <= 1024 * 1024)
assert.equal(nativeBytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
assert.equal(nativeBytes.toString('ascii', 12, 16), 'IHDR')
assert.deepEqual([nativeBytes.readUInt32BE(16), nativeBytes.readUInt32BE(20)], nativeCapture.pixels)
assert.deepEqual(nativeCapture.bounds && [nativeCapture.bounds.width, nativeCapture.bounds.height], [640, 160])

assert.deepEqual(app.captures.map(row => row.file), ['packaged-owned-hud-complete.png'])
const captureRow = app.captures[0]
assert.deepEqual(captureRow.pixels, [3024, 1898])
assert.deepEqual(captureRow.state.geometry, [1512, 949, 2])
assert.deepEqual([captureRow.state.colorScheme, captureRow.state.skin, captureRow.state.bodySkin, captureRow.state.node], ['dark', null, null, 'undefined'])
assert.match(captureRow.state.route, /\/dist\/launcher\.html$/u)
assert.deepEqual([captureRow.geometryEmulated, captureRow.mode, captureRow.canonicalDark], [true, 'composed-packaged-launcher', true])
const capturePin = pin(join(consumerRoot, 'unpublished', captureRow.file), 32 * 1024 ** 2, captureRow.sha256)
const captureBytes = fs.readFileSync(capturePin.path)
assert.equal(capturePin.bytes, captureRow.bytes)
assert.ok(capturePin.bytes <= 8 * 1024 ** 2)
assert.deepEqual([captureBytes.readUInt32BE(16), captureBytes.readUInt32BE(20)], [3024, 1898])
const protectedPin = pin(join(consumerRoot, 'protected-files.json'), 32 * 1024 ** 2)

const actors = [...new Map([...app.processTree, ...sup.observedProcesses].map(row => [id(row), row])).values()]
const live = new Set(execFileSync('/bin/ps', ['-axo', 'pid=,lstart='], { env, encoding: 'utf8', timeout: 5000, maxBuffer: 4 * 1024 ** 2 })
  .split('\n').map(line => line.replace(/^\s*(\d+)\s+/u, '$1:').trim()).filter(Boolean))
assert.ok(actors.length > 2 && actors.every(row => !live.has(id(row))), 'Every app and supervisor actor must be retired by birth identity')
const protectedOutputs = [appPin, nativeCapturePin, capturePin, protectedPin, packageProof, staticProof, archive, native, fileDialogNative, executable]
const verifyAllInputs = () => {
  verifyOriginalInputs()
  for (const value of protectedOutputs) checkPin(value)
  checkPin(scopePin)
  checkPin(closurePin)
  checkPin(terminalPointerPin)
  checkPin(terminalPin)
}
verifyAllInputs()
const replayScript = pin(import.meta.filename)
assert.ok(!scope.codePins.some(value => value.path === replayScript.path), 'Readback validator stays outside the original scope')
checkPin(replayScript)
const verificationPath = join(stage, 'verification-owned-hud-direct.json')
assert.throws(() => fs.lstatSync(verificationPath), { code: 'ENOENT' }, 'Readback verification already exists')
const verification = save('verification-owned-hud-direct.json', {
  head, product: expectedProduct, packageProof, scope: scopePin, closure: closurePin,
  terminalPointer: terminalPointerPin, terminal: terminalPin, consumer: appPin, replayScript,
  originalOuterWrapperExit: 1, originalAppChecksPassed: true, originalSupervisorChecksPassed: true,
  correctedReadback: true, fixtures, flow, childWitness: witness, nativeCapture: { ...nativeCapture, ...nativeCapturePin },
  canonicalCapture: { ...captureRow, ...capturePin }, protectedPin, actors: actors.length,
  originalInputCount: originalInputs.length, originalInputsVerifiedBeforeAndAfter: true,
  consumerRootPin, supervisorRootPin,
  packageAssets: { staticProof, archive, native, fileDialogNative, executable }, allOriginalInputsUnchangedBeforeAndAfter: true,
  appAndSupervisorStopped: true, checksPassed: true, wholeGoalComplete: false,
})
console.log(JSON.stringify({ phase: 'owned-hud-corrected-readback-complete', verification, actors: actors.length, child: id(witness), correctedReadback: true }))
