import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkedFile, directoryPin } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-custody-prepare.mjs'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const stage = dirname(process.argv[1])
const head = process.argv[2]
const packageArgumentSha = process.argv[3]
const expectedHead = 'add30a15fa6973fcf3d9ccc140a3e88aed784ca4'
const product = 'f25c66a94cc73bd803dc31f2edf862e6cdeb0241'
const packagePath = join(repo, '.cache/raycast-private-mac-package.noindex-dDaNco/result.json')
const packageSha = '37ff9a66ec63d480b80ece366e9292498a5d0c19cf7ff1d1d964396310856535'
const bindingRoot = join(work, 'launcher-current-root-source.noindex-z6defF')
const historicalScopePath = join(work, 'launcher-current-bundled-5ef65a4c.noindex-pA7ZVG/installed-accepted/scope.json')
const historicalScopeSha = '6b1b5e28deed5a90bdfc495e59b02bdf8d8a88fa7411a8a79ffc53cfad9a00a6'
const controllerPath = join(work, 'launcher-current-icon-editor-replay.noindex-GHPg97/owned-supervisor.mjs')
const controllerSha = 'efaea5d5943423c237a71d51a8dcf3e0327350a1df4f218192439ff5c797be9e'
const sourcePaths = [
  'scripts/raycast-packaged-desktop-proof.mjs',
  'scripts/raycast-bundled-installed-proof-scene.mjs',
  'scripts/trusted-raycast-can-i-use-installed-proof.mjs',
  'scripts/launcher-packaged-smoke.mjs',
  'scripts/tocktutor-installed-proof.mjs',
  'scripts/trusted-raycast-process.mjs',
  'scripts/raycast-private-bundle.mjs',
  'src/user-raycast-bundle-files.ts',
  'tests/raycast-packaged-desktop-proof.test.ts',
]
assert.match(head ?? '', /^[a-f0-9]{40}$/u)
assert.equal(head, expectedHead)
assert.equal(packageArgumentSha, packageSha)
assert.ok(process.argv.length === 4 || (process.argv.length === 5 && process.argv[4] === '--check-only'))
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0')
assert.equal(process.umask(), 0o022)
assert.equal(process.env.HOME, '/Users/taowang')
assert.equal(stage, '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-bundled-f25.noindex-v6p7o1')
assert.deepEqual(directoryPin(stage, true), { path: stage, dev: 16777234, ino: 581139435, uid: 501, mode: 16832 })
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const pin = (path, limit = 65536, expectedSha) => {
  const value = { path, ...checkedFile(path, limit, false) }
  if (expectedSha !== undefined) assert.equal(value.sha256, expectedSha, path)
  return value
}
const bare = value => ({ path: value.path, bytes: value.bytes, sha256: value.sha256, identity: value.identity })
const verify = value => assert.deepEqual(pin(value.path, Math.max(value.bytes, 65536)), bare(value), value.path)
function readPinnedBytes(value, limit = 256 * 1024) {
  assert.ok(value.bytes <= limit)
  verify(value)
  const fd = openSync(value.path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const before = fstatSync(fd, { bigint: true })
    assert.ok(before.isFile() && before.nlink === 1n)
    assert.deepEqual(identity(before), value.identity)
    const body = readFileSync(fd)
    assert.equal(body.length, value.bytes)
    assert.equal(hash(body), value.sha256)
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), value.identity)
    assert.deepEqual(identity(lstatSync(value.path, { bigint: true })), value.identity)
    return body
  } finally { closeSync(fd) }
}
const read = (value, limit) => JSON.parse(readPinnedBytes(value, limit))
const git = args => execFileSync('/usr/bin/git', args, { cwd: repo, timeout: 15000, maxBuffer: 4 * 1024 * 1024 })
const checkGit = () => {
  assert.equal(git(['rev-parse', 'HEAD']).toString().trim(), head)
  assert.equal(git(['status', '--porcelain=v1', '--untracked-files=all']).toString(), '')
}
checkGit()

const packageProof = pin(packagePath, 65536, packageSha)
const signed = read(packageProof)
assert.deepEqual([signed.signatureVerified, signed.adHoc, signed.homePreserved, signed.installed, signed.launched, signed.sourceRevision], [true, true, true, false, false, product])
assert.equal(signed.privateApp, join(repo, '.cache/raycast-private-mac-package.noindex-dDaNco/output/mac-arm64/TockTeam Desktop.app'))
assert.equal(signed.executable, join(signed.privateApp, 'Contents/MacOS/TockTeam Desktop'))
const staticProof = pin(signed.sourceStaticInspection.path, 256 * 1024 * 1024, signed.sourceStaticInspection.sha256)
const staticReceipt = read(staticProof, 256 * 1024 * 1024)
assert.deepEqual([staticReceipt.sourceRevision, staticReceipt.appLaunched, staticReceipt.installed, staticReceipt.homePreserved], [product, false, false, true])
assert.equal(staticReceipt.unchangedArchiveFiles, 3895)
assert.deepEqual(staticReceipt.archiveDelta.map(row => [row.path, row.sha256]), [['dist/main.js', signed.inspection.main.sha256]])
assert.equal(staticReceipt.bundle.sha256, signed.bundle.sha256)

const historicalScopePin = pin(historicalScopePath, 256 * 1024, historicalScopeSha)
const historicalScope = read(historicalScopePin, 256 * 1024)
assert.deepEqual([historicalScope.signedProduct, historicalScope.role, historicalScope.authority.source], ['5ef65a4c', 'current-bundled-installed', 'October 26 user approval and active goal'])
for (const key of ['ownInactiveElectronOnly', 'preEntryPlacementRequired', 'showInactive', 'ownCDPOnly', 'appScopedInputOnly', 'singlePrivateInstall', 'exactBundledTrustedOutputsOnly', 'reviewedBundledArtifacts', 'extensionExecution', 'preserveHome', 'stopOnNewSecurityAgent']) assert.equal(historicalScope.authority[key], true, key)
for (const key of ['focusable', 'globalInput', 'systemInstallation', 'arbitraryThirdPartyExecution', 'nativeLoadProbe', 'nativeMenuApply', 'accounts', 'clipboard', 'KeychainInteraction', 'externalNetwork']) assert.equal(historicalScope.authority[key], false, key)
assert.deepEqual([historicalScope.limits.starts, historicalScope.limits.extensionChildren], [2, 8])
assert.deepEqual(historicalScope.expected.captureFiles, ['packaged-bundled-google-translate.png', 'packaged-bundled-kaomoji.png', 'packaged-bundled-can-i-use.png'])
assert.deepEqual(historicalScope.expected.geometry, [1512, 949, 2])
assert.deepEqual(historicalScope.expected.pixels, [3024, 1898])
assert.equal(historicalScope.expected.colorScheme, 'dark')

const bindingDraft = pin(join(bindingRoot, 'f25-matrix-binding-draft.json'), 65536, 'aa7c3b47abd66d1b90974e8a9cf05d1fad88d8b573b38b34b4fe630171ff60da')
const rootBinding = pin(join(bindingRoot, 'f25-matrix-binding-root-verification.json'), 65536, 'c0184f6ece5d1ba3f45f0e37426d86f938a5c3934214f0b708240b4375d249bf')
const admissionPin = pin(join(bindingRoot, 'f25-current-package-admission.json'), 65536, 'd79fc595ce800b4b383bdc27a28347c5cc6ce364d6b69bb1261a345ab12953c8')
const binding = read(bindingDraft)
const bindingVerification = read(rootBinding)
const admission = read(admissionPin)
assert.deepEqual([binding.status, binding.product.sourceRevision, binding.product.packageProof.path, binding.product.packageProof.sha256], ['static_only', product, packagePath, packageSha])
assert.deepEqual([bindingVerification.draftSha256, bindingVerification.actualArchiveSha256, bindingVerification.compiledSha256, bindingVerification.staticOnly, bindingVerification.appLaunched, bindingVerification.rootReviewFindings], [bindingDraft.sha256, signed.inspection.archive.sha256, signed.inspection.main.sha256, true, false, 0])
for (const key of ['matchesPinnedSealedMainHash', 'allExactByteSectionsVerified', 'allZeroBasedHookLinesVerified', 'unpackedChildResolutionHashesVerified', 'currentSourceBlobsMatchF25', 'packagingLaunchInstallFlagsArePackagingOnly', 'staticOnly']) assert.equal(bindingVerification[key], true, key)
assert.deepEqual([admission.packageProofSha256, admission.asarSha256, admission.mainSha256, admission.appLaunched, admission.extensionExecuted, admission.nativeEffects, admission.packageModified], [packageSha, signed.inspection.archive.sha256, signed.inspection.main.sha256, false, false, false, false])

const archive = pin(signed.inspection.appPath, 128 * 1024 * 1024, signed.inspection.archive.sha256)
const native = pin(join(signed.privateApp, 'Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node'), 8 * 1024 * 1024, signed.inspection.native.sha256)
const executablePin = pin(signed.executable, 8 * 1024 * 1024)
const historicalNode = historicalScope.codePins.find(value => value.path === historicalScope.node)
assert.ok(historicalNode)
verify(historicalNode)
const nodePin = pin(historicalNode.path, 256 * 1024 * 1024, historicalNode.sha256)
const controller = pin(controllerPath, 128 * 1024, controllerSha)
const custodyHelper = pin(join(work, 'saved-menu-snapshot-custody-prepare.mjs'))
const scene = pin(join(repo, 'scripts/raycast-bundled-installed-proof-scene.mjs'), 1024 * 1024)
const proofModule = pin(join(repo, 'scripts/raycast-packaged-desktop-proof.mjs'), 1024 * 1024)
const lifecycleModule = pin(join(repo, 'scripts/tocktutor-installed-proof.mjs'), 1024 * 1024)
const cleanupModule = pin(join(repo, 'scripts/trusted-raycast-process.mjs'), 1024 * 1024)
const historicalSampler = historicalScope.codePins.find(value => value.path === join(work, 'saved-menu-snapshot-system-sampler.mjs'))
const historicalBoundary = historicalScope.codePins.find(value => value.path === join(work, 'saved-menu-snapshot-resources.mjs'))
assert.ok(historicalSampler && historicalBoundary)
verify(historicalSampler); verify(historicalBoundary)
const sampler = pin(historicalSampler.path, 1024 * 1024, historicalSampler.sha256)
const boundary = pin(historicalBoundary.path, 1024 * 1024, historicalBoundary.sha256)
const tracked = path => {
  assert.ok(path.startsWith(repo + '/'))
  const value = pin(path, 4 * 1024 * 1024)
  assert.equal(value.sha256, hash(git(['show', head + ':' + path.slice(repo.length + 1)])), path)
  return value
}
const currentSource = sourcePaths.map(path => tracked(join(repo, path)))
const oldDependencyPins = historicalScope.codePins.filter(value => !value.path.startsWith(repo + '/') && (value.path.startsWith('/Users/taowang/Library/pnpm/') || value.path === historicalScope.node || value.path === sampler.path || value.path === boundary.path))
for (const value of oldDependencyPins) verify(value)
const dependencyContinuity = oldDependencyPins.map(value => ({ path: value.path, bytes: value.bytes, sha256: value.sha256, identity: value.identity }))
const { readBundledInstalledInputs } = await import(pathToFileURL(scene.path).href)
const bundledIdentities = readBundledInstalledInputs(signed.privateApp, signed.inspection.archive.sha256)
const childMap = Object.entries(bundledIdentities).map(([id, row]) => [id, row.childSha256, row.resolutionSha256]).sort()
assert.deepEqual(childMap, admission.children.map(row => [row.id, row.childSha256, row.resolutionSha256]).sort())
assert.deepEqual(Object.values(bundledIdentities).map(row => row.resolutionSha256), [binding.bundledChildren.resolutionHash, binding.bundledChildren.resolutionHash, binding.bundledChildren.resolutionHash])
assert.deepEqual(Object.keys(bundledIdentities).sort(), ['can-i-use', 'google-translate', 'kaomoji-search'])

const expected = {
  appPath: signed.privateApp,
  appExecutable: signed.executable,
  bundleSha256: signed.bundle.sha256,
  mainSha256: signed.inspection.main.sha256,
  asarSha256: signed.inspection.archive.sha256,
  nativeSha256: signed.inspection.native.sha256,
  geometry: historicalScope.expected.geometry,
  pixels: historicalScope.expected.pixels,
  colorScheme: historicalScope.expected.colorScheme,
  identities: bundledIdentities,
  captureFiles: historicalScope.expected.captureFiles,
}
const launchPin = pin(process.argv[1])
const workerPin = pin(join(stage, 'worker.mjs'))
const codePins = [historicalScopePin, bindingDraft, rootBinding, admissionPin, packageProof, staticProof, archive, native, executablePin, controller, custodyHelper, nodePin, sampler, boundary, scene, proofModule, lifecycleModule, cleanupModule, launchPin, workerPin, ...currentSource, ...oldDependencyPins]
const { createSnapshotResourceBoundary } = await import(pathToFileURL(boundary.path).href)
const { readSnapshotSystemResources } = await import(pathToFileURL(sampler.path).href)
const resources = createSnapshotResourceBoundary({ readResources() {
  const result = readSnapshotSystemResources(join(repo, '.cache'))
  assert.deepEqual(result.failures, [])
  return result.values
} })
const resource = resources.check('before-current-bundled-f25')
const processNames = execFileSync('/bin/ps', ['-axo', 'comm='], { encoding: 'utf8', timeout: 5000, maxBuffer: 2 * 1024 * 1024 }).split('\n').map(row => row.trim())
assert.ok(!processNames.some(row => row.split('/').at(-1) === 'SecurityAgent'))
assert.ok(!processNames.some(row => row.startsWith(signed.privateApp + '/') || row.includes('/raycast-packaged-desktop.noindex-')))
const processCommands = execFileSync('/bin/ps', ['-axo', 'command='], { encoding: 'utf8', timeout: 5000, maxBuffer: 4 * 1024 * 1024 }).split('\n')
assert.ok(!processCommands.some(row => row.includes('/.cache/raycast-current-bundled-f25-supervision.noindex-') || row.includes('/.cache/raycast-current-reviewed-views-supervision.noindex-')))
const checkInputs = () => {
  checkGit()
  for (const value of codePins) verify(value)
}
checkInputs()

if (process.argv[4] === '--check-only') {
  assert.equal(process.argv.length, 5)
  checkInputs()
  console.log(JSON.stringify({preflight:true,head,signedProduct:product,packageSha256:packageSha,starts:2,commands:Object.keys(bundledIdentities),children:8,captures:expected.captureFiles.length,appStarted:false}))
} else {
assert.equal(process.argv.length, 4)
function save(name, record) {
  const path = join(stage, name)
  const body = Buffer.from(JSON.stringify(record, null, 2) + '\n')
  assert.ok(body.length <= 65536)
  writeFileSync(path, body, { flag: 'wx', mode: 0o600 })
  return pin(path)
}
const parent = join(repo, '.cache')
const root = mkdtempSync(join(parent, 'raycast-current-bundled-f25-supervision.noindex-'))
const temporary = join(root, 'tmp')
mkdirSync(temporary, { mode: 0o700 })
const closure = save('bundled-f25-closure.json', { sourceRevision: head, signedProduct: product, paths: codePins.map(bare) })
codePins.push(closure)
const limits = { ...historicalScope.limits, starts: 2, extensionChildren: 8 }
const appArgs = [
  '--main-display-authorized',
  '--package-proof=' + packageProof.path,
  '--package-proof-sha256=' + packageProof.sha256,
  '--playwright-module=' + historicalScope.playwright.physicalInput,
  '--disposable-installed', '--single-install', '--bundled-installed-only',
]
const environment = { ...process.env, TMPDIR: temporary }
assert.equal(environment.HOME, '/Users/taowang')
const scope = {
  schema: 'raycast-packaged-storage-launch/v1',
  sourceRevision: head,
  signedProduct: product,
  role: 'current-bundled-f25',
  stage,
  stageIdentity: directoryPin(stage, true),
  root,
  rootIdentity: identity(lstatSync(root, { bigint: true })),
  parent,
  parentIdentity: identity(lstatSync(parent, { bigint: true })),
  cacheIdentity: directoryPin(parent),
  consumerRootKind: 'disposable-private-install',
  node: historicalScope.node,
  controller,
  worker: workerPin,
  proofModule,
  scene,
  lifecycleModule,
  cleanupModule,
  codePins,
  dependencyContinuity,
  packageBinding: { draft: bindingDraft, rootVerification: rootBinding, admission: admissionPin },
  historicalBundledScope: historicalScopePin,
  packageProof,
  expected,
  playwright: historicalScope.playwright,
  closure,
  resource,
  limits,
  authority: { ...historicalScope.authority },
  appArgs,
  environment,
}
const scopePin = save('bundled-f25-scope.json', scope)
const { runStorageAppProof } = await import(pathToFileURL(scope.controller.path).href)
verify(scope.controller)
checkInputs()
console.log(JSON.stringify({ phase: 'current-bundled-f25-starting', root, scope: scopePin, resource }))
const previousTmp = process.env.TMPDIR
let terminal
try {
  process.env.TMPDIR = temporary
  terminal = await runStorageAppProof(scopePin)
} finally {
  if (previousTmp === undefined) delete process.env.TMPDIR
  else process.env.TMPDIR = previousTmp
  checkInputs()
}
const sup = read(terminal)
const consumerRoot = sup.consumerRoot
const resultPath = join(consumerRoot, 'result.json')
assert.ok(sup.verificationProcessComplete && sup.stopped && sup.lastPhase.checksPassed && sup.lastPhase.cleanupPassed)
assert.deepEqual(sup.closeResult, { code: 0, signal: null })
assert.equal(sup.disposableInstallationRequested, true)
assert.equal(sup.systemInstallation, false)
assert.equal(sup.lastPhase.result, resultPath)
const consumer = pin(resultPath, 256 * 1024)
const app = read(consumer)
assert.equal(Object.hasOwn(app, 'isolatedProfileRoot'), false)
const profileRoot = app.isolatedProfileRoot ?? consumerRoot
assert.equal(profileRoot, consumerRoot)
const outer = join(repo, '.cache', consumerRoot.split('/').at(-2))
assert.match(outer, /^\/Users\/taowang\/projects\/tockteam\/\.cache\/raycast-installed-proof\.noindex-[A-Za-z0-9]+$/u)
assert.equal(consumerRoot, join(outer, 'transition.noindex'))
for (const key of ['checksPassed', 'cleanupPassed', 'asarUnchanged', 'nativeUnchanged', 'sourceAsarUnchanged', 'sourceNativeUnchanged', 'sourceBundleMatches']) assert.equal(app[key], true, key)
for (const key of ['changedProtectedFiles', 'remainingOwned', 'unownedMarkerMatches', 'unownedGroupMatches', 'errors', 'failedRequests']) assert.deepEqual(app[key], [], key)
assert.equal(app.securityAgentAppeared, false)
assert.equal(app.sourceRevision, head)
assert.equal(app.root, consumerRoot)
assert.deepEqual([app.packageProof.sha256, app.packageProof.asarSha256, app.packageProof.nativeSha256, app.packageProof.bundle.sha256], [packageProof.sha256, expected.asarSha256, expected.nativeSha256, expected.bundleSha256])
const installation = app.privateInstallation
const installedApp = join(consumerRoot, 'Applications', 'TockTeam Desktop.app')
assert.deepEqual([installation.source, installation.destination, installation.systemInstallation, installation.singleInstall, installation.sameArtifactReinstall], [expected.appPath, installedApp, false, true, false])
assert.deepEqual(installation.transactions, [{ phase: 'initial', destination: installedApp, asarSha256: expected.asarSha256 }])
for (const key of ['temporaryInstallRemoved', 'backupsRemoved', 'sourcePreserved']) assert.equal(installation.removal[key], true, key)
assert.ok(installation.removal.profilePreserved.entries > 0)
assert.match(installation.removal.profilePreserved.sha256, /^[a-f0-9]{64}$/u)
assert.deepEqual(readdirSync(join(consumerRoot, 'Applications')), [])
assert.deepEqual(readdirSync(join(consumerRoot, 'Backups')), [])
assert.equal(app.packageProof.asar, join(installedApp, 'Contents/Resources/app.asar'))
assert.equal(app.packageProof.sourceAsar, signed.inspection.appPath)
assert.equal(app.packageProof.nativePath, join(installedApp, 'Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node'))
assert.equal(app.userDataPath ?? join(profileRoot, 'user-data'), join(consumerRoot, 'user-data'))

const executable = join(installedApp, 'Contents/MacOS/TockTeam Desktop')
const appRootWitnesses = []
assert.equal(app.sessions.length, limits.starts)
for (const [index, session] of app.sessions.entries()) {
  assert.equal(session.index, index + 1)
  assert.equal(session.args[0], '--use-mock-keychain')
  assert.ok(session.placement.armedBeforeWindows && session.placement.windows.length > 0)
  assert.ok(session.placement.windows.every(win => win.focusable === false && win.primaryDisplayId === win.displayId))
  assert.equal(session.focus.focusedWindowCount, 0)
  assert.equal(session.afterBundledInstalled.focusedWindowCount, 0)
  assert.ok(session.args.includes('--no-proxy-server'))
  assert.deepEqual(session.args.filter(arg => arg.startsWith('--tockteam-launcher-')), ['--tockteam-launcher-installed-first-use-smoke', '--tockteam-launcher-packaged-smoke'])
  assert.ok(session.args.includes('--user-data-dir=' + join(consumerRoot, 'user-data')))
  assert.ok(!session.args.includes('--toggle'))
  assert.equal(session.nativeLoad.performed, false)
  assert.deepEqual(session.normalExit, { code: 0, signal: null })
  const consumerRows = app.processTree.filter(row => row.pid === session.rootPid)
  assert.equal(consumerRows.length, 1)
  const [consumerRow] = consumerRows
  const witnesses = sup.observedProcesses.filter(row => row.pid === consumerRow.pid && row.birth === consumerRow.birth)
  assert.equal(witnesses.length, 1)
  const [witness] = witnesses
  assert.deepEqual([consumerRow.parent, consumerRow.group], [sup.workerPid, session.rootPid])
  assert.deepEqual([witness.parent, witness.group], [consumerRow.parent, consumerRow.group])
  const rootCommands = [consumerRow.command, witness.command]
  const fullLaunch = rootCommands.find(command => command.startsWith(executable + ' --use-mock-keychain '))
  assert.ok(fullLaunch && fullLaunch.includes(' --user-data-dir=' + join(consumerRoot, 'user-data')))
  assert.ok(rootCommands.every(command => command === fullLaunch || command === '(TockTeam Desktop)'))
  appRootWitnesses.push({ index: session.index, rootPid: session.rootPid, birth: witness.birth, fullCommandMatched: true, fullSupervisorCommandMatched: witness.command === fullLaunch, consumerDisplayedShortName: consumerRow.command !== fullLaunch })
}
const { identities, sessions } = app.bundledInstalled
assert.deepEqual(identities, expected.identities)
assert.equal(sessions.length, limits.starts)
const [first, second] = sessions
for (const flag of ['translateLanguageSetAdded', 'kaomojiSearchAndCopyDenial', 'canIUseBrowserDenial']) assert.equal(first[flag], true, flag)
assert.equal(first.bundled.verified, true)
assert.deepEqual(first.bundled.cold.identities, identities)
for (const command of [first.bundled.translate, first.bundled.kaomoji]) {
  for (const flag of ['directEntry', 'warmReopen']) assert.equal(command[flag], true, flag)
  assert.equal(command.externalEffectsInvoked, false)
}
assert.deepEqual(first.bundled.disablement, { extensionId: 'kaomoji-search', installed: true, enabled: false, setupVisible: true })
assert.equal(first.canIUse.detailRows, 14)
assert.equal(first.canIUse.childSha256, identities['can-i-use'].childSha256)
assert.equal(first.canIUse.artifactSha256, identities['can-i-use'].artifactSha256)
for (const flag of ['verified', 'preferencesPersisted', 'backPreservedQuery', 'legacyPreferencesUnchanged', 'warmReopen']) assert.equal(first.canIUse[flag], true, flag)
assert.equal(first.canIUse.externalEffectsInvoked, false)
assert.equal(second.translateLanguageSetPersisted, true)
for (const flag of ['verified', 'persisted', 'enabledCommandsDirect', 'disabledCommandSetup', 'managementAccessible']) assert.equal(second.restart[flag], true, flag)
assert.deepEqual(second.restart.trust.identities, identities)
assert.equal(second.restart.trust.states['kaomoji-search'].enabled, false)
const expectedStages = [
  [['google-translate', 'cold'], ['google-translate', 'warm'], ['kaomoji-search', 'cold'], ['kaomoji-search', 'warm'], ['can-i-use', 'details'], ['can-i-use', 'warm']],
  [['google-translate', 'restart'], ['can-i-use', 'restart']],
]
const id = row => row.pid + ':' + row.birth
const children = sessions.flatMap(result => result.observed)
assert.equal(children.length, limits.extensionChildren)
assert.equal(new Set(children.map(id)).size, children.length)
assert.deepEqual(sessions.map(result => result.observed.map(row => [row.id, row.stage])), expectedStages)
const installedNode = join(installedApp, 'Contents/Resources/node-runtime/bin/node')
const workspacePrefix = join(consumerRoot, 'user-data', 'tmp', 'tockteam-trusted-raycast-')
for (const [index, sessionResult] of sessions.entries()) {
  for (const child of sessionResult.observed) {
    assert.ok(Number.isSafeInteger(child.pid) && child.pid > 0)
    assert.match(child.birth, /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+\d{4}$/u)
    assert.ok(child.workspace.startsWith(workspacePrefix))
    assert.match(child.workspace.slice(workspacePrefix.length), /^[A-Za-z0-9]+$/u)
    assert.equal(child.command, installedNode + ' --import ' + join(child.workspace, 'resolution.mjs') + ' ' + join(child.workspace, 'child.mjs'))
    assert.equal(child.group, child.pid)
    assert.equal(child.parent, app.sessions[index].rootPid)
    const appWitness = app.processTree.find(row => id(row) === id(child))
    assert.ok(appWitness, 'An original bundled child identity is absent from the app process tree')
    assert.deepEqual([appWitness.pid, appWitness.birth, appWitness.parent, appWitness.group], [child.pid, child.birth, child.parent, child.group])
    assert.ok(appWitness.command === child.command || appWitness.command === '(node)')
    const observed = sup.observedProcesses.find(row => id(row) === id(child))
    if (observed) {
      assert.deepEqual([observed.group, observed.parent], [child.group, child.parent])
      assert.ok(observed.command === child.command || observed.command === '(node)')
    }
  }
}
const observedIds = new Set([...app.processTree, ...sup.observedProcesses, ...children].map(id))
const live = execFileSync('/bin/ps', ['-axo', 'pid=,lstart='], { encoding: 'utf8', timeout: 5000, maxBuffer: 4 * 1024 * 1024 }).split('\n').flatMap(line => {
  const match = line.trim().match(/^(\d+)\s+(.+)$/u)
  return match ? [match[1] + ':' + match[2]] : []
})
assert.ok(live.every(processIdentity => !observedIds.has(processIdentity)), 'An owned process identity is still live')
const output = join(consumerRoot, 'unpublished')
assert.deepEqual(readdirSync(output).sort(), [...expected.captureFiles].sort())
assert.deepEqual(app.captures.map(row => row.file), expected.captureFiles)
const captureText = [
  ['Text to Translate', 'Auto-Detect -> French'],
  ['Upside Down Lenny', 'Clipboard Copy is disabled in the bounded visual proof'],
  ['Node.textContent', 'Showing 14 of 14 browsers.'],
]
const captures = app.captures.map((row, index) => {
  const value = pin(join(output, row.file), 8 * 1024 * 1024)
  const body = readPinnedBytes(value, 8 * 1024 * 1024)
  assert.equal(value.sha256, row.sha256)
  assert.equal(value.bytes, row.bytes)
  assert.ok(body.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')))
  assert.deepEqual([body.readUInt32BE(16), body.readUInt32BE(20)], expected.pixels)
  assert.deepEqual(row.state.geometry, expected.geometry)
  assert.deepEqual(row.pixels, expected.pixels)
  assert.equal(row.state.colorScheme, expected.colorScheme)
  assert.deepEqual([row.state.skin, row.state.bodySkin, row.state.node], [null, null, 'undefined'])
  assert.equal(row.state.route, pathToFileURL(join(installedApp, 'Contents/Resources/app.asar/dist/launcher.html')).pathname)
  assert.ok(captureText[index].every(value => row.state.text.includes(value)))
  return { file: row.file, ...value }
})
const protectedPin = pin(join(consumerRoot, 'protected-files.json'), 8 * 1024 * 1024)
const sampledChildCount = children.filter(child => sup.observedProcesses.some(row => id(row) === id(child))).length
assert.ok(sampledChildCount > 0)
const verified = save('bundled-f25-verification.json', {
  sourceRevision: head,
  signedProduct: product,
  role: scope.role,
  scope: scopePin,
  closure,
  terminal,
  consumer,
  captures,
  protectedPin,
  roots: { consumer: directoryPin(outer, true), supervisor: directoryPin(root, true) },
  transition: directoryPin(consumerRoot, true),
  profileRoot,
  appAndSupervisorStopped: true,
  childWitnessCount: children.length,
  sampledChildCount,
  sessionCount: sessions.length,
  totalUniqueActorIdentities: observedIds.size,
  allObservedIdentitiesAbsent: true,
  retainedPackage: true,
  appRootWitnesses,
  wholeGoalComplete: false,
})
console.log(JSON.stringify({ phase: 'current-bundled-f25-complete', verified, terminal, consumer, root, consumerRoot, captures, protectedPin }))
}
