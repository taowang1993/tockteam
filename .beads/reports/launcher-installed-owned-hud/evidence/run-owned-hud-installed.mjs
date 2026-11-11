import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkedFile, directoryPin } from '../saved-menu-snapshot-custody-prepare.mjs'

const repo = '/Users/taowang/projects/tockteam'
const stage = import.meta.dirname
const parent = join(repo, '.cache')
const prior = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-window-options.noindex-JOYr31/accepted-window-options-direct'
const node = join(repo, '.stage/node-runtime/bin/node')
const head = process.argv[2]
const packageSha = process.argv[3]
const checkOnly = process.argv[4] === '--check-only'
const expectedHead = '8365dbf209e59a6b9f2fbe1aef86ed56ecbfd188'
const product = 'f25c66a94cc73bd803dc31f2edf862e6cdeb0241'
const packagePath = join(parent, 'raycast-private-mac-package.noindex-dDaNco/result.json')
const expectedPackageSha = '37ff9a66ec63d480b80ece366e9292498a5d0c19cf7ff1d1d964396310856535'
const controllerPath = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-icon-editor-replay.noindex-GHPg97/owned-supervisor.mjs'
const expectedControllerSha = 'efaea5d5943423c237a71d51a8dcf3e0327350a1df4f218192439ff5c797be9e'
assert.deepEqual(process.argv.slice(2), checkOnly ? [head, packageSha, '--check-only'] : [head, packageSha])
assert.equal(head, expectedHead)
assert.equal(packageSha, expectedPackageSha)
assert.equal(process.execPath, node)
assert.equal(process.version, 'v24.20.0')
assert.equal(process.umask(), 0o022)
const env = { HOME: '/Users/taowang', PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', NODE_DISABLE_COMPILE_CACHE: '1', __CF_USER_TEXT_ENCODING: '0x1F5:0x0:0x52' }
assert.deepEqual({ ...process.env }, env)

const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const pin = (path, maximum = 256 * 1024 ** 2, expected) => {
  const value = { path, ...checkedFile(path, maximum, false) }
  if (expected !== undefined) assert.equal(value.sha256, expected, path)
  return value
}
const json = path => JSON.parse(fs.readFileSync(path, 'utf8'))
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
  timeout: 15000,
  maxBuffer: 8 * 1024 ** 2,
})
assert.equal(git('rev-parse', 'HEAD').toString().trim(), head)
assert.equal(git('status', '--porcelain=v1', '--untracked-files=all').length, 0)
assert.deepEqual([String(fs.lstatSync(stage, { bigint: true }).ino), String(fs.lstatSync(stage, { bigint: true }).uid), Number(fs.lstatSync(stage, { bigint: true }).mode) & 0o777], ['577809794', '501', 0o700])

const precedentPin = pin(join(prior, 'scope.json'), 65536, 'd01c26abfcea09a6b73bd9e0974750a44465bf8b31a87ae35b441c14ee4e847a')
const oldClosurePin = pin(join(prior, 'closure.json'), 256 * 1024, 'e3c274ababb688413201513b99db795ef7c4e02373c2b1a043e23a38a15a613b')
const precedent = json(precedentPin.path)
const oldClosure = json(oldClosurePin.path)
const packageProof = pin(packagePath, 1024 * 1024, packageSha)
const pkg = json(packagePath)
assert.deepEqual([pkg.signatureVerified, pkg.adHoc, pkg.homePreserved, pkg.installed, pkg.launched, pkg.sourceRevision],
  [true, true, true, false, false, product])
assert.equal(git('diff', '--name-only', product, head, '--', 'src', 'plugins', 'assets', 'vendor', 'package.json', 'pnpm-lock.yaml').length, 0)
const staticProof = pin(pkg.sourceStaticInspection.path, 256 * 1024 ** 2, pkg.sourceStaticInspection.sha256)
assert.equal(json(staticProof.path).sourceRevision, product)
const archive = pin(pkg.inspection.appPath, 4 * 1024 ** 3, pkg.inspection.archive.sha256)
const native = pin(pkg.inspection.native.path, 256 * 1024 ** 2, pkg.inspection.native.sha256)
const fileDialogNative = pin(pkg.inspection.fileDialogNative.path, 256 * 1024 ** 2, pkg.inspection.fileDialogNative.sha256)
const executable = pin(pkg.executable, 256 * 1024 ** 2)
assert.deepEqual([archive.bytes, native.bytes, fileDialogNative.bytes],
  [pkg.inspection.archive.bytes, pkg.inspection.native.bytes, pkg.inspection.fileDialogNative.bytes])

const tracked = path => pin(path, 256 * 1024 ** 2, hash(git('show', head + ':' + path.slice(repo.length + 1))))
const sourcePaths = [
  'scripts/raycast-packaged-desktop-proof.mjs', 'scripts/raycast-owned-hud-proof-scene.mjs',
  'scripts/raycast-owned-hud-observation.mjs', 'scripts/launcher-packaged-smoke.mjs',
  'scripts/tocktutor-installed-proof.mjs', 'scripts/tocktutor-main-display-proof.mjs',
  'scripts/trusted-raycast-process.mjs', 'scripts/capture-tocktutor.mjs', 'scripts/raycast-private-bundle.mjs',
  'scripts/raycast-private-installation.mjs', 'scripts/install-mac.mjs', 'scripts/install-lock.mjs',
  'scripts/user-raycast-command-owner-proof.mjs', 'src/launcher-proof-mode.ts', 'src/user-raycast-install.ts',
  'src/user-raycast-manager.ts', 'src/user-raycast-desktop-hud.ts', 'src/launcher.ts', 'src/main.ts',
  'tests/raycast-packaged-desktop-proof.test.ts', 'tests/raycast-owned-hud-observation.test.mjs',
]
const sourcePins = sourcePaths.map(path => tracked(join(repo, path)))
const sourcePin = path => sourcePins.find(row => row.path === join(repo, path))
const controller = pin(controllerPath, 256 * 1024 ** 2, expectedControllerSha)
const worker = pin(join(stage, 'worker.mjs'))
const custodyHelper = pin(new URL('../saved-menu-snapshot-custody-prepare.mjs', import.meta.url).pathname)
const tooling = precedent.codePins.filter(row => row.path === node || row.path.startsWith('/Users/taowang/Library/pnpm/store/'))
  .map(row => pin(row.path, 256 * 1024 ** 2, row.sha256))
const playwright = precedent.playwright
assert.ok(tooling.some(row => row.path === playwright.physicalInput && row.sha256 === playwright.manifestSha256))
const codePins = [...new Map([
  ...tooling, precedentPin, oldClosurePin, pin(import.meta.filename), controller, worker, custodyHelper,
  packageProof, staticProof, archive, native, fileDialogNative, executable, ...sourcePins,
].map(row => [row.path, row])).values()]
const oldClosurePaths = [...new Map(oldClosure.paths.map(row => [row.path, row])).values()]
const refreshed = new Map(sourcePins.map(row => [row.path, row]))
const trackedPaths = new Set(git('ls-files', '-z').toString().split('\0').filter(Boolean).map(path => join(repo, path)))
const closurePaths = [...new Map([
  ...oldClosurePaths.map(row => refreshed.get(row.path) ?? (trackedPaths.has(row.path) ? tracked(row.path) : pin(row.path, 256 * 1024 ** 2, row.sha256))),
  ...sourcePins,
].map(row => [row.path, row])).values()]
const closure = { head, product, paths: closurePaths }

const format = value => execFileSync('/bin/ps', ['-axo', value], { env, encoding: 'utf8', timeout: 5000, maxBuffer: 4 * 1024 ** 2 }).split('\n').map(line => line.trim())
assert.ok(!format('comm=').some(line => line.split('/').at(-1) === 'SecurityAgent'))
assert.ok(!format('command=').some(line => line.includes('/raycast-installed-proof.noindex-')
  || line.includes('raycast-current-owned-hud-installed-supervision.noindex-')))
assert.equal(directoryPin(stage, true).uid, 501)
console.log(JSON.stringify({ phase: 'installed-owned-hud-preflight', head, product, packageSha, codePins: codePins.length, closure: closure.paths.length, appStarted: false }))
if (checkOnly) process.exit(0)

for (const leaf of ['closure-owned-hud-installed.json', 'scope-owned-hud-installed.json', 'terminal-owned-hud-installed-pin.json', 'verification-owned-hud-installed.json']) {
  assert.ok(!fs.existsSync(join(stage, leaf)), leaf)
}
const closureReceipt = save('closure-owned-hud-installed.json', closure)
const root = fs.mkdtempSync(join(parent, 'raycast-current-owned-hud-installed-supervision.noindex-'))
const temporary = join(root, 'tmp')
fs.mkdirSync(temporary, { mode: 0o700 })
const fixtures = {
  installationId: 'legacy', extensionId: 'owned-hud-proof', command: 'show',
  digest: '5856676035a41b8d5e7b32cbe20527bf96e1f6ff392a84f0809419550e64dd7b',
  title: 'Owned HUD Fixture',
}
const appArgs = [
  '--main-display-authorized', '--package-proof=' + packagePath, '--package-proof-sha256=' + packageSha,
  '--playwright-module=' + playwright.physicalInput, '--owned-hud-only', '--disposable-installed', '--single-install',
]
const scope = {
  schema: 'raycast-installed-window-close-launch/v1', sourceRevision: head, signedProduct: product.slice(0, 8),
  role: 'installed-owned-hud', root, rootIdentity: full(fs.lstatSync(root, { bigint: true })),
  parent, parentIdentity: full(fs.lstatSync(parent, { bigint: true })), cacheIdentity: directoryPin(parent),
  consumerRootKind: 'owned-private-single-install-transition-root', node, controller, worker,
  proofModule: sourcePin('scripts/raycast-packaged-desktop-proof.mjs'),
  scene: sourcePin('scripts/raycast-owned-hud-proof-scene.mjs'),
  observationModule: sourcePin('scripts/raycast-owned-hud-observation.mjs'),
  lifecycleModule: sourcePin('scripts/tocktutor-installed-proof.mjs'),
  cleanupModule: sourcePin('scripts/trusted-raycast-process.mjs'),
  installationModule: sourcePin('scripts/raycast-private-installation.mjs'),
  installMacModule: sourcePin('scripts/install-mac.mjs'), installLockModule: sourcePin('scripts/install-lock.mjs'),
  packageProof, playwright, closure: closureReceipt, codePins: [...codePins, closureReceipt], fixtures, appArgs,
  limits: { ...precedent.limits, deadlineMs: 1800000, starts: 1, extensionChildren: 1, concurrentExtensionChildren: 1 },
  authority: {
    ...precedent.authority,
    privateInstallTransitions: false, privateSingleInstallation: true,
    exactWindowCloseFixtureOnly: false, exactWindowOptionsFixtureOnly: false,
    exactFinderArtworkFixtureOnly: false, exactFinderPresentationsFixtureOnly: false,
    exactOwnedHudFixtureOnly: true, allowedChildren: 1,
  },
  environment: { ...env, TMPDIR: temporary },
}
const scopePin = save('scope-owned-hud-installed.json', scope)
assert.ok(scopePin.bytes <= 65536)
const { runStorageAppProof: supervise } = await import(pathToFileURL(controller.path).href)
console.log(JSON.stringify({ phase: 'installed-owned-hud-starting', root, scopePin }))
let terminal
try {
  process.env.TMPDIR = temporary
  terminal = await supervise(scopePin)
} catch (error) {
  if (error.terminal) save('terminal-owned-hud-installed-pin.json', error.terminal)
  throw error
} finally {
  delete process.env.TMPDIR
}
save('terminal-owned-hud-installed-pin.json', terminal)
const sup = json(terminal.path)
assert.deepEqual(sup.scope, scopePin)
assert.deepEqual(sup.closeResult, { code: 0, signal: null })
assert.ok(sup.verificationProcessComplete && sup.stopped && sup.disposableInstallationRequested && !sup.systemInstallation)
assert.equal(sup.lastPhase.phase, 'terminal')
const consumerRoot = sup.consumerRoot
assert.match(consumerRoot, /^\/Users\/taowang\/projects\/tockteam\/\.cache\/raycast-installed-proof\.noindex-[A-Za-z0-9]+\/transition\.noindex$/u)
assert.equal(sup.lastPhase.result, join(consumerRoot, 'result.json'))
assert.equal(sup.consumerPhase.root, consumerRoot)
const phaseReceipt = sup.consumerPhase.phaseReceipt
assert.equal(phaseReceipt.phase, 'cleanup-protected-files')
assert.equal(dirname(phaseReceipt.path), consumerRoot)
assert.match(phaseReceipt.path, /^\/Users\/taowang\/projects\/tockteam\/\.cache\/raycast-installed-proof\.noindex-[A-Za-z0-9]+\/transition\.noindex\/proof-phase-\d{4}\.json$/u)
const phaseReceiptPin = pin(phaseReceipt.path, 65536)
assert.deepEqual(json(phaseReceiptPin.path), phaseReceipt)
const consumerRootPin = directoryPin(consumerRoot, true)
const supervisorRoot = directoryPin(root, true)
for (const key of ['dev', 'ino', 'uid', 'mode']) assert.equal(String(supervisorRoot[key]), scope.rootIdentity[key])
const appPath = sup.lastPhase.result
const consumer = pin(appPath, 64 * 1024 ** 2)
const app = json(appPath)
for (const key of ['checksPassed', 'cleanupPassed', 'asarUnchanged', 'nativeUnchanged', 'sourceAsarUnchanged', 'sourceNativeUnchanged', 'sourceBundleMatches']) assert.equal(app[key], true, key)
for (const key of ['changedProtectedFiles', 'remainingOwned', 'unownedMarkerMatches', 'unownedGroupMatches', 'errors', 'failedRequests']) assert.deepEqual(app[key], [], key)
assert.equal(app.securityAgentAppeared, false)
assert.deepEqual([app.sourceRevision, app.root, app.packageProof.sha256, app.packageProof.asarSha256, app.packageProof.nativeSha256],
  [head, consumerRoot, packageSha, pkg.inspection.archive.sha256, pkg.inspection.native.sha256])
const destination = join(consumerRoot, 'Applications/TockTeam Desktop.app')
const installed = app.privateInstallation
assert.deepEqual([installed.source, installed.destination, installed.systemInstallation, installed.singleInstall], [pkg.privateApp, destination, false, true])
assert.deepEqual(installed.transactions, [{ phase: 'initial', destination, asarSha256: pkg.inspection.archive.sha256 }])
assert.ok(installed.removal.temporaryInstallRemoved && installed.removal.backupsRemoved && installed.removal.sourcePreserved)
assert.ok(installed.removal.profilePreserved.entries > 0)
assert.equal(fs.existsSync(destination), false)
const profileRoot = app.isolatedProfileRoot
assert.match(profileRoot, /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u)
assert.equal(app.sessions.length, 1)
const session = app.sessions[0]
assert.equal(session.args[0], '--use-mock-keychain')
assert.ok(session.args.includes('--no-proxy-server'))
assert.ok(!session.args.includes('--toggle'))
assert.ok(session.args.includes('--user-data-dir=' + join(profileRoot, 'user-data')))
assert.ok(session.args.includes('--tockteam-launcher-owned-hud-proof'))
assert.equal(session.cleanQuit, true)
assert.deepEqual(session.normalExit, { code: 0, signal: null })
assert.equal(session.afterOwnedHud.checkpoint, 'after-owned-hud')
for (const checkpoint of [session.focus, session.afterOwnedHud]) {
  assert.equal(checkpoint.focusedWindowCount, 0)
  assert.ok(checkpoint.windows.length > 0 && checkpoint.windows.every(window => window.focused === false))
}
const identity = row => row.pid + ':' + row.birth
const sameIdentity = (row, witness) => row.pid === witness.pid && row.birth === witness.birth && row.parent === witness.parent && row.group === witness.group
const main = app.processTree.find(row => row.pid === session.rootPid)
const supervisorMain = sup.observedProcesses.find(row => row.pid === session.rootPid && row.parent === sup.workerPid && row.group === session.rootPid)
assert.ok(main && supervisorMain)
assert.deepEqual([main.birth, main.parent, main.group], [supervisorMain.birth, supervisorMain.parent, supervisorMain.group])
const report = app.ownedHud
assert.ok(report)
assert.deepEqual([report.fixtures.installationId, report.fixtures.extensionId, report.fixtures.command, report.fixtures.digest],
  ['legacy', 'owned-hud-proof', 'show', fixtures.digest])
assert.deepEqual([report.fixtures.sourceSeal.schemaVersion, report.fixtures.sourceSeal.files, report.fixtures.sourceSeal.directories,
  report.fixtures.sourceSeal.symlinks, report.fixtures.sourceSeal.bytes], [1, 2, 1, 0, 285])
assert.match(report.fixtures.sourceSeal.sha256, /^[a-f0-9]{64}$/u)
const flow = report.flow
assert.ok(flow)
assert.equal(flow.naturalRetirement, true)
assert.deepEqual(flow.request, { title: 'Owned HUD Fixture', options: { clearRootSearch: false, popToRootType: 'default' } })
assert.deepEqual([flow.observation.shown, flow.observation.closed, flow.observation.launcherHidden,
  flow.observation.outcome.succeeded, flow.observation.outcome.eventId], [true, true, true, true, 'run'])
assert.ok(flow.observation.readingMs >= 1950 && flow.observation.readingMs < 10000)
assert.equal(flow.observation.showCalls, 1)
assert.equal(flow.observation.showEvents, 0)
assert.deepEqual(flow.children, [flow.child])
assert.equal(report.childWitnesses.length, 1)
const witness = report.childWitnesses[0]
assert.ok(Number.isSafeInteger(witness.pid) && witness.pid > 1)
assert.ok(typeof witness.birth === 'string' && witness.birth.length > 0)
assert.deepEqual([witness.pid, witness.parent, witness.group, witness.birth, typeof witness.command],
  [witness.pid, session.rootPid, witness.pid, witness.birth, 'string'])
const commandNode = join(destination, 'Contents/Resources/node-runtime/bin/node')
const commandPrefix = commandNode + ' ' + join(profileRoot, 'user-data/tmp') + '/tockteam-user-raycast-'
assert.ok(witness.command.startsWith(commandPrefix) && witness.command.endsWith('/child.mjs'))
assert.match(witness.command.slice(commandPrefix.length), /^[A-Za-z0-9]+\/child\.mjs$/u)
assert.deepEqual(flow.children, [identity(witness)])
for (const [label, rows] of [['app census', app.processTree], ['supervisor census', sup.observedProcesses]]) {
  const matches = rows.filter(row => sameIdentity(row, witness))
  assert.ok(matches.length > 0, `${label} misses witnessed child identity`)
  assert.ok(matches.every(row => row.command === witness.command || row.command === '(node)'))
}
assert.equal(app.processTree.filter(row => sameIdentity(row, witness)).length, 1)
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
const captures = app.captures
assert.deepEqual(captures.map(row => row.file), ['packaged-owned-hud-complete.png'])
const captureRow = captures[0]
assert.deepEqual(captureRow.pixels, [3024, 1898])
assert.deepEqual(captureRow.state.geometry, [1512, 949, 2])
assert.deepEqual([captureRow.state.colorScheme, captureRow.state.skin, captureRow.state.bodySkin, captureRow.state.node], ['dark', null, null, 'undefined'])
assert.match(captureRow.state.route, /\/dist\/launcher\.html$/u)
assert.deepEqual([captureRow.geometryEmulated, captureRow.mode, captureRow.canonicalDark], [true, 'composed-packaged-launcher', true])
const capture = pin(join(consumerRoot, 'unpublished', captureRow.file), 32 * 1024 ** 2, captureRow.sha256)
const captureBytes = fs.readFileSync(capture.path)
assert.deepEqual([captureBytes.readUInt32BE(16), captureBytes.readUInt32BE(20)], [3024, 1898])
const protectedPin = pin(join(consumerRoot, 'protected-files.json'), 32 * 1024 ** 2)
const actors = [...new Map([...app.processTree, ...sup.observedProcesses].map(row => [identity(row), row])).values()]
const live = new Set(format('pid=,lstart=').map(line => line.replace(/^\s*(\d+)\s+/u, '$1:')))
assert.ok(actors.length > 2 && actors.every(row => !live.has(identity(row))))
const verifyOriginalInputs = () => {
  for (const value of [...scope.codePins, ...closure.paths, packageProof, staticProof, archive, native, fileDialogNative, executable]) {
    assert.deepEqual(pin(value.path, Math.max(value.bytes, 65536), value.sha256), value)
  }
}
verifyOriginalInputs()
const capturePin = { name: captureRow.file, ...capture, state: captureRow.state, mode: captureRow.mode, canonicalDark: captureRow.canonicalDark }
const verification = save('verification-owned-hud-installed.json', {
  head, product, fixtures, scope: scopePin, closure: closureReceipt, terminal, consumer, protectedPin,
  capture: capturePin, nativeCapture: { ...nativeCapture, ...nativeCapturePin }, flow,
  childWitness: witness, actors: actors.length, commandChildren: report.childWitnesses.length, phaseReceipt: phaseReceiptPin,
  consumerRootPin, profileRoot, supervisorRoot, packageAssets: { archive, native, fileDialogNative },
  appAndSupervisorStopped: true, checksPassed: true, wholeGoalComplete: false,
})
console.log(JSON.stringify({ phase: 'installed-owned-hud-complete', verification, child: identity(witness), actors: actors.length, consumerRoot, supervisorRoot: root }))
