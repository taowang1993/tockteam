#!/usr/bin/env node
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { spawnSync } from 'node:child_process'
import { basename, dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { openExternalCommand, waitForExternalLauncherPage } from "/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/external-command-selection.noindex-U1gziI/driver/open-external-command.mjs"
import { parseArgs } from 'node:util'
import { packageResultPath, packageResultSha256, productCommit, verifyCurrentInputs } from './current-input-verifier.mjs'
import { UserRaycastInstallCatalog } from '/Users/taowang/projects/tockteam/src/user-raycast-catalog.ts'
import { createPrivateMacInstallation } from '/Users/taowang/projects/tockteam/scripts/raycast-private-installation.mjs'
import { fingerprintMacBundleFile } from '/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs'
import { startOwnedExternalReceiver, readOwnedExternalReceiverPreparation, removeOwnedExternalReceiverApp } from './owned-external-receiver-runtime.mjs'
import { LAUNCHER_OWNED_EXTERNAL_EFFECTS_FIXTURE, OWNED_EXTERNAL_EFFECTS_PASTE_CASE, OWNED_EXTERNAL_EFFECTS_SELECTION_CASE, ownedExternalEffectsFixtureFiles } from '/Users/taowang/projects/tockteam/scripts/raycast-owned-external-effects-scene.mjs'
import { observeExternalAction } from './observe-external-action.mjs'
import { resolvePlaywrightBinding } from '/Users/taowang/projects/tockteam/scripts/capture-tocktutor.mjs'

const p8TerminalPath = '/Users/taowang/projects/tockteam/.beads/reports/2026-11-19-raycast-external-selection-paste/evidence/p8-terminal.json'
const p9TerminalPath = '/Users/taowang/projects/tockteam/.beads/reports/2026-11-19-raycast-external-selection-paste/evidence/p9-terminal.json'
const fixtureDigest = LAUNCHER_OWNED_EXTERNAL_EFFECTS_FIXTURE.digest
const here = new URL('.', import.meta.url).pathname.replace(/\/$/u, '')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const processHelperPath = '/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/trusted-raycast-process.mjs'
const processHelperSha256 = '96813c5d315009672419c256fda83fb2f7079c3be1673368a19e482b295d14cd'
assert.equal(hash(readFileSync(processHelperPath)), processHelperSha256, 'Current process helper changed')
const { spawnOwnedChild, observeOwnedChild, watchTrackedChild, stopTrackedChild, hasOwnedChildRetired } = await import(pathToFileURL(processHelperPath).href)
const playwrightModulePath = '/Users/taowang/Library/pnpm/store/v11/links/@/playwright/1.65.0-alpha-2026-10-30/d72ee6213a63470f46c4b5cf1e0abb5d4273cb09518e01a1947899b872644db3/node_modules/playwright/package.json'
const playwrightBindingExpected = {
  requested: playwrightModulePath,
  physicalInput: playwrightModulePath,
  manifestPath: playwrightModulePath,
  packageName: 'playwright',
  bindings: [
    { name: 'playwright', path: playwrightModulePath, version: '1.65.0-alpha-2026-10-30', sha256: 'fe3c6792e66cbf7277d6da6d744afe78db8cfa12138129b6eaa3a83cc1d2da37' },
    { name: 'playwright-core', path: '/Users/taowang/Library/pnpm/store/v11/links/@/playwright-core/1.65.0-alpha-2026-10-30/b247dbe3d0ec2f7b8bca774ffbbf3ebe0d504be8e4f4bd9639d3fc51c3b24263/node_modules/playwright-core/package.json',
      version: '1.65.0-alpha-2026-10-30', sha256: '29b0cb546167aafa439b2a62e4af8caad9f61fce428d34a43b144ce07d69070f' },
  ],
  packageVersion: '1.65.0-alpha-2026-10-30',
  manifestSha256: 'fe3c6792e66cbf7277d6da6d744afe78db8cfa12138129b6eaa3a83cc1d2da37',
  modulePath: '/Users/taowang/Library/pnpm/store/v11/links/@/playwright/1.65.0-alpha-2026-10-30/d72ee6213a63470f46c4b5cf1e0abb5d4273cb09518e01a1947899b872644db3/node_modules/playwright/index.js',
  moduleSha256: '4e98f65f0a9d9bcab8cffc0c5cfdd87fd3f5b0be74fc494ff166a466b204cd44',
  connectOnlyApiVerified: true,
}
const approvalModulePath = join(here, 'external-effects-approval.mjs')
assert.equal(hash(readFileSync(approvalModulePath)), "444652452a13274e5fb7d162053e247fc75fb556d832db6090f918814cfa58db")
const { approvalAnswer, approvalScopes, approvalTarget, readFreshApproval, waitForFreshApproval } = await import(pathToFileURL(approvalModulePath).href)
const readJson = path => JSON.parse(readFileSync(path, 'utf8'))
const safeData = data => JSON.parse(JSON.stringify(data))
const { values } = parseArgs({ options: {
  'preflight-only': { type: 'boolean' },
  'stage-and-wait': { type: 'boolean' },
  'p8-prepared': { type: 'string' },
  'p8-prepared-sha256': { type: 'string' },
  'p9-prepared': { type: 'string' },
  'p9-prepared-sha256': { type: 'string' },
  'installation-root': { type: 'string' },
  'playwright-module': { type: 'string' },
}, strict: true })

function verifyPackageAndHistory() {
  for (const key of ['p8-prepared', 'p8-prepared-sha256', 'p9-prepared', 'p9-prepared-sha256']) {
    assert.ok(typeof values[key] === 'string' && values[key].length > 0, `Missing --${key}`)
  }
  const current = verifyCurrentInputs({
    p8Path: values['p8-prepared'], p8Sha256: values['p8-prepared-sha256'],
    p9Path: values['p9-prepared'], p9Sha256: values['p9-prepared-sha256'],
  })
  const packageResult = current.packageResult
  assert.equal(hash(readFileSync(p8TerminalPath)), '0d33a31cda38b8ae7add84a642f83b34af6922a13fac90a59c6d109655948525')
  assert.equal(hash(readFileSync(p9TerminalPath)), '07f7377f03ddd29b126660a48fae194deb37d1daaabbf5c5cf9dd1f9cad4ddbf')
  const p8 = readJson(p8TerminalPath), p9 = readJson(p9TerminalPath)
  assert.equal(p8.selectionSdkOutcomeSucceeded, true)
  assert.equal(p8.selectionStatusMatched, true)
  assert.equal(p8.retainedFieldNativeReadMatched, true)
  assert.equal(p8.selectionSessionRetired, true)
  assert.equal(p8.pasteAttempted, false)
  assert.equal(p9.code, 0)
  assert.equal(p9.sdkPasteSucceeded, true)
  assert.equal(p9.exactReceiverReadbackMatched, true)
  assert.equal(p9.launcherHiddenAtNativeCompletion, true)
  assert.equal(p9.selectionReplay, false)
  return { ...current, packageResult,
    priorCases: { p8SelectionSucceeded: true, p8WrapperFailedBeforePaste: p8.code !== 0,
      p9PasteAndReceiverReadbackSucceeded: true }, packageSha256: packageResultSha256 }
}

function checkPlaywright(path) {
  assert.equal(path, playwrightModulePath, 'Use the existing connect-only Playwright package')
  const browserBinding = resolvePlaywrightBinding(path)
  assert.deepEqual(browserBinding.proof, playwrightBindingExpected, 'Playwright dependency binding changed')
  assert.equal(typeof browserBinding.chromium?.connectOverCDP, 'function')
  return browserBinding
}

async function preflight() {
  assert.equal(values['installation-root'], undefined)
  assert.equal(values['playwright-module'], undefined)
  const release = verifyPackageAndHistory()
  const fixtureCheckPath = join(here, 'catalog-fixture-check.json')
  const fixtureCheck = readJson(fixtureCheckPath)
  assert.equal(fixtureCheck.schema, 'ordinary-external-selection-paste-catalog-check/v1')
  assert.equal(fixtureCheck.fixture.digest, fixtureDigest)
  assert.equal(fixtureCheck.cleanup.profileRemoved, true)
  assert.deepEqual(fixtureCheck.effectsPerformed, { appLaunched: false, receiverLaunched: false, clipboardRead: false,
    clipboardWritten: false, selectedTextRead: false, accessibilityQueried: false })
  const p8 = readOwnedExternalReceiverPreparation(values['p8-prepared'], values['p8-prepared-sha256'])
  const p9 = readOwnedExternalReceiverPreparation(values['p9-prepared'], values['p9-prepared-sha256'])
  assert.notEqual(p8.receiver.bundleId, p9.receiver.bundleId, 'Selection and Paste require separate receiver identities')
  assert.notEqual(p8.receiver.app, p9.receiver.app, 'Selection and Paste require separate owned app copies')
  const freshReceivers = {
    selection: { path: values['p8-prepared'], sha256: values['p8-prepared-sha256'], bundleId: p8.receiver.bundleId,
      bundleSha256: p8.receiver.bundle.sha256, appPresent: existsSync(p8.receiver.app), launched: p8.appLaunched },
    paste: { path: values['p9-prepared'], sha256: values['p9-prepared-sha256'], bundleId: p9.receiver.bundleId,
      bundleSha256: p9.receiver.bundle.sha256, appPresent: existsSync(p9.receiver.app), launched: p9.appLaunched },
  }
  const report = { schema: 'ordinary-installed-selection-paste-host-preflight/v3', sourceHead: productCommit,
    signedPackage: { path: packageResultPath, sha256: release.packageSha256, signatureVerified: true },
    sourceProofs: release.sourceProofs, externalInputs: release.externalInputs,
    priorCases: release.priorCases, ordinaryCatalogFixtureVerified: true,
    freshReceivers, privateCopyStaged: false, ordinaryBundleId: release.package.bundleId,
    nativeFiles: release.packageResult.nativeFiles, playwrightBinding: checkPlaywright(playwrightModulePath).proof,
    preflightOnly: true, appSpawned: false, receiverSpawned: false, copiedOrSigned: false,
    nativeCalls: false, clipboardRead: false, clipboardWritten: false, accessibilityQueried: false,
    fullRunReady: false,
    blockers: [
      ...(!freshReceivers.selection.appPresent || !freshReceivers.paste.appPresent ? ['A current receiver app copy is absent'] : []),
      'The disposable launcher is prepared on demand before fresh scope-matched approval',
    ],
    effects: { launcherSpawned: false, receiverSpawned: false, clipboardRead: false, clipboardWritten: false,
      selectedTextRead: false, pasteAttempted: false, accessibilityQueried: false, installationClaimed: false },
  }
  process.stdout.write(JSON.stringify(report) + '\n')
}

function writeFixture(userData) {
  const launcherRoot = join(userData, 'launcher')
  mkdirSync(launcherRoot, { mode: 0o700 })
  const source = join(userData, 'external-effects-fixture')
  mkdirSync(source, { mode: 0o700 })
  for (const [name, bytes] of ownedExternalEffectsFixtureFiles()) writeFileSync(join(source, name), bytes, { flag: 'wx', mode: 0o600 })
  const catalog = new UserRaycastInstallCatalog({ root: join(launcherRoot, 'user-raycast-catalog'), legacyRoot: join(launcherRoot, 'user-raycast-install') })
  return catalog.prepare(source, LAUNCHER_OWNED_EXTERNAL_EFFECTS_FIXTURE.command).then(async candidate => {
    assert.equal(candidate.digest, fixtureDigest)
    const installed = await catalog.approve(candidate.digest)
    installed.install.enable()
    await catalog.select(installed.id, candidate.digest)
    assert.equal(catalog.selected().id, installed.id)
    assert.equal(catalog.selected().install.status().enabled, true)
    return { catalog, installationId: installed.id }
  })
}

function ownedCdpListenerReady(child, port) {
  assert.ok(Number.isSafeInteger(child.pid) && child.pid > 1)
  assert.equal(child.exitCode, null, 'Owned launcher exited before CDP readiness')
  assert.equal(child.signalCode, null, 'Owned launcher was signaled before CDP readiness')
  const result = spawnSync('/usr/sbin/lsof', ['-nP', '-a', '-p', String(child.pid), '-iTCP:' + String(port), '-sTCP:LISTEN', '-Fpn'], {
    encoding: 'utf8', timeout: 3000, maxBuffer: 32768, env: { PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C' },
  })
  if (result.error) throw result.error
  if (result.status === 1 && result.stdout === '' && result.stderr === '') return false
  assert.equal(result.status, 0, 'Could not establish owner of selected CDP port')
  const fields = result.stdout.trim().split('\n')
  assert.deepEqual(fields.filter(value => value.startsWith('p')), ['p' + String(child.pid)])
  assert.deepEqual(fields.filter(value => value.startsWith('n')), ['n127.0.0.1:' + String(port)])
  return true
}
async function waitForOwnedCdpListener(child, port, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (ownedCdpListenerReady(child, port)) return true
    await new Promise(resolvePromise => setTimeout(resolvePromise, 100))
  }
  throw new Error('Timed out waiting for owned launcher CDP listener')
}
async function connectToOwnedCdp(browserModule, child, port) {
  await waitForOwnedCdpListener(child, port)
  assert.equal(ownedCdpListenerReady(child, port), true, 'CDP owner changed before connection')
  return browserModule.chromium.connectOverCDP('http://127.0.0.1:' + String(port), { timeout: 15000 })
}

async function freeLoopbackPort() {
  const server = createServer()
  await new Promise((resolvePromise, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolvePromise) })
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  await new Promise(resolvePromise => server.close(resolvePromise))
  return address.port
}

export async function waitForOrdinaryWorkbench(browser, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const pages = browser.contexts().flatMap(context => context.pages())
    const candidates = pages.filter(page => /^http:\/\/(?:127\.0\.0\.1|localhost):\d+\//u.test(page.url()))
    assert.ok(candidates.length <= 1, 'More than one local workbench page')
    if (candidates.length === 1) {
      const [workbench] = candidates
      await workbench.waitForFunction(() => document.readyState === 'complete'
        && window.dshDesktop?.windowKind === 'workbench'
        && typeof window.dshDesktop.launcher?.getState === 'function'
        && typeof window.dshDesktop.launcher?.show === 'function',
      undefined, { timeout: Math.max(1, deadline - Date.now()) })
      return workbench
    }
    await new Promise(resolvePromise => setTimeout(resolvePromise, 100))
  }
  throw new Error('Timed out waiting for the owned workbench')
}

export async function openLauncherFromReceiver(workbench, receiver, operation, step) {
  const launcherState = method => workbench.evaluate(command => window.dshDesktop.launcher[command](), method)
  assert.equal((await launcherState('getState'))?.visible, false, 'Launcher was already visible before arming the receiver')
  const armed = await receiver.command(operation)
  assert.equal(armed.visible, true)
  assert.equal(armed.focused, true)
  step.receiverArmed = true
  const beforeShow = await receiver.command('snapshot')
  assert.ok(beforeShow.visible && beforeShow.focused && beforeShow.phase === armed.phase
    && beforeShow.fieldMatches === armed.fieldMatches && beforeShow.selectionMatches === armed.selectionMatches,
  'Original test receiver changed before the launcher opened')
  step.receiverFocusedBeforeShow = true
  assert.equal((await launcherState('show'))?.visible, true, 'Ordinary launcher did not open')
}

function directoryIdentity(path) {
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid())
  assert.equal(realpathSync(path), path)
  return { dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode & 0o777 }
}

async function runApproved() {
  assert.equal(values['preflight-only'], undefined)
  assert.equal(values['stage-and-wait'], true)
  assert.equal(typeof process.send, 'function', 'A supervised one-use host is required')
  const installationRoot = values['installation-root']
  assert.equal(dirname(installationRoot), '/Users/taowang/projects/tockteam/.cache')
  assert.match(basename(installationRoot), /^raycast-installed-proof\.noindex-[A-Za-z0-9]+$/u)
  const installationRootIdentity = directoryIdentity(installationRoot)
  assert.equal(installationRootIdentity.mode, 0o700)
  assert.deepEqual(readdirSync(installationRoot), [], 'The installation root must be fresh')

  let runRoot, userData, temp, installationId, browserModule, profileIdentity, privateInstall
  let p8, p9, appPath, executable, launchFiles, installedIdentity, approval, readyAt, target
  const approvalPath = join(here, 'foreground-approval.json')
  const readyPath = join(here, 'foreground-approval-ready.json')
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(?:DSH_|TOCKTEAM_|ELECTRON_RUN_AS_NODE$|NODE_OPTIONS$)/u.test(key)))
  const appSessions = [], receiverChildren = [], preparedReceivers = new Map()
  const report = {
    schema: 'ordinary-installed-selection-paste-run/v1', packageSha256: packageResultSha256,
    fixtureDigest, approvalSha256: null, approvalValidatedAfterPreparation: false, installationId: null,
    readyReceiptSha256: null, privateCopyCreated: false, installationRoot, steps: [],
    appGroupsRetired: false, receiverGroupsRetired: false, cleanupPassed: false,
    clipboardReadByDriver: false, clipboardWrittenByDriver: false, clipboardBackupOrRestore: false,
    pasteActionMayReplaceClipboard: true, accessibilityQueriesOutsideSelectedText: false,
    playwrightBinding: null, publicCalls: { getSelectedText: 0, actionPaste: 0 },
  }
  let activeReceiver

  const launchApp = async step => {
    const port = await freeLoopbackPort()
    assert.deepEqual(directoryIdentity(installationRoot), installationRootIdentity)
    assert.deepEqual(directoryIdentity(appPath), installedIdentity)
    assert.deepEqual(directoryIdentity(runRoot), profileIdentity)
    for (const { path, fingerprint } of launchFiles) assert.deepEqual(fingerprintMacBundleFile(path), fingerprint, 'Prepared launch file changed')
    if (appSessions.length === 0) {
      assert.deepEqual(readFreshApproval(approvalPath, target, readyAt), approval, 'Approval receipt changed before launch')
      report.approvalValidatedAfterPreparation = true
    }
    const child = spawnOwnedChild(executable, ['--use-mock-keychain', '--remote-debugging-address=127.0.0.1',
      `--remote-debugging-port=${port}`, `--user-data-dir=${userData}`, '--tockteam-launcher-packaged-smoke'],
    { cwd: appPath, env, detached: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] })
    const session = { child, step }
    appSessions.push(session)
    step.appSpawned = true
    session.stop = watchTrackedChild(child)
    await observeOwnedChild(child)
    session.browser = await connectToOwnedCdp(browserModule, child, port)
    return session
  }

  const stopApp = async session => {
    if (session.browser) {
      await session.browser.close().catch(() => {})
      session.browser = undefined
    }
    if (!hasOwnedChildRetired(session.child, { group: true })) await session.stop(1500)
    session.step.appGroupRetired = hasOwnedChildRetired(session.child, { group: true })
    assert.equal(session.step.appGroupRetired, true, 'Signed launcher process group did not retire')
  }

  const quitReceiver = async () => {
    const { receiver, step } = activeReceiver
    const terminal = await receiver.quit()
    activeReceiver = undefined
    step.receiverGroupRetired = terminal.groupRetired === true
    assert.equal(step.receiverGroupRetired, true, 'Test receiver process group did not retire')
    step.receiverQuitNormally = true
  }

  const removeReceiverApp = (step, prepared) => {
    if (existsSync(prepared.receiver.app)) removeOwnedExternalReceiverApp(prepared)
    step.receiverAppRemoved = !existsSync(prepared.receiver.app)
  }

  const runCase = async ({ prepared, operation, fixture, publicCall }) => {
    const step = { case: operation, status: null, receiverSnapshot: null }
    report.steps.push(step)

    // Wait for the ordinary app's startup window before giving the test receiver focus.
    const session = await launchApp(step)
    const workbench = await waitForOrdinaryWorkbench(session.browser)
    preparedReceivers.set(step, prepared)
    const receiver = await startOwnedExternalReceiver({ prepared, approved: true, onSpawn: async child => {
      receiverChildren.push({ child, step })
      step.receiverSpawned = true
      await observeOwnedChild(child)
    }, signal: AbortSignal.timeout(20 * 60_000) })
    activeReceiver = { receiver, step }
    await openLauncherFromReceiver(workbench, receiver, operation, step)

    const launcherUrl = pathToFileURL(join(appPath, 'Contents/Resources/app.asar/dist/launcher.html')).href
    const page = await waitForExternalLauncherPage(session.browser, { launcherUrl, timeoutMs: 30_000 })
    await page.waitForFunction(() => document.documentElement.dataset.launcherReady === 'true', undefined, { timeout: 30000 })
    const opening = await openExternalCommand(page, { installationId, timeoutMs: 30_000 })
    assert.equal(opening.actionInvoked, false)
    step.commandOpening = opening
    const matched = await observeExternalAction(page, fixture, step)
    if (matched) report.publicCalls[publicCall] += 1
    const snapshot = await receiver.command('snapshot')
    step.receiverSnapshot = { phase: snapshot.phase, fieldMatches: snapshot.fieldMatches, selectionMatches: snapshot.selectionMatches }
    assert.equal(snapshot.phase, fixture.kind)
    assert.equal(snapshot.fieldMatches, true)
    assert.equal(snapshot.selectionMatches, fixture.kind === 'selection')

    await stopApp(session)
    await quitReceiver()
    removeReceiverApp(step, prepared)
    return matched
  }

  try {
    runRoot = realpathSync(mkdtempSync('/private/tmp/raycast-packaged-desktop.noindex-'))
    profileIdentity = directoryIdentity(runRoot)
    assert.equal(profileIdentity.mode, 0o700)
    userData = join(runRoot, 'user-data'); temp = join(runRoot, 'tmp')
    writeFileSync(join(here, 'supervised-profile.json'), JSON.stringify({
      schema: 'external-host-supervised-profile/v1', hostPid: process.pid, root: runRoot, identity: profileIdentity,
      userData, temporary: temp, installationRoot,
      p8Preparation: { path: values['p8-prepared'], sha256: values['p8-prepared-sha256'] },
      p9Preparation: { path: values['p9-prepared'], sha256: values['p9-prepared-sha256'] },
    }) + '\n', { flag: 'wx', mode: 0o600, flush: true })
    assert.equal(lstatSync(approvalPath, { throwIfNoEntry: false }), undefined, 'Approval must follow the ready receipt')
    const release = verifyPackageAndHistory()
    const pkg = release.packageResult
    p8 = readOwnedExternalReceiverPreparation(values['p8-prepared'], values['p8-prepared-sha256'])
    p9 = readOwnedExternalReceiverPreparation(values['p9-prepared'], values['p9-prepared-sha256'])
    assert.notEqual(p8.receiver.bundleId, p9.receiver.bundleId, 'Selection and Paste require separate receiver identities')
    assert.notEqual(p8.receiver.app, p9.receiver.app, 'Selection and Paste require separate owned app copies')
    for (const prepared of [p8, p9]) {
      assert.equal(lstatSync(join(prepared.root.path, 'external-receiver-user-data'), { throwIfNoEntry: false }), undefined,
        'A prepared receiver already has run data')
    }

    mkdirSync(userData, { mode: 0o700 }); mkdirSync(temp, { mode: 0o700 })
    writeFileSync(join(userData, 'skins.json'), JSON.stringify({ activeId: null, fallbackTheme: 'dark' }) + '\n', { flag: 'wx', mode: 0o600 })
    ;({ installationId } = await writeFixture(userData))
    report.installationId = installationId
    browserModule = checkPlaywright(values['playwright-module'])
    report.playwrightBinding = browserModule.proof
    Object.assign(env, { HOME: process.env.HOME, TMPDIR: temp, TMP: temp, TEMP: temp,
      LANG: 'en_US.UTF-8', LC_ALL: 'en_US.UTF-8', TOCKTEAM_PACKAGED_SMOKE: '1' })

    privateInstall = createPrivateMacInstallation({ root: installationRoot, source: pkg.privateApp,
      asarSha256: pkg.asarSha256, bundle: pkg.bundle })
    const installation = await privateInstall.install()
    assert.equal(installation.asarSha256, pkg.asarSha256)
    report.privateCopyCreated = true
    appPath = privateInstall.destination
    executable = join(appPath, 'Contents/MacOS/TockTeam Desktop')
    installedIdentity = directoryIdentity(appPath)
    launchFiles = [executable, join(appPath, 'Contents/Info.plist'), join(appPath, 'Contents/Resources/app.asar'),
      ...pkg.nativeFiles.map(file => join(appPath, file.relativePath))].map(path => ({ path, fingerprint: fingerprintMacBundleFile(path) }))
    assert.equal(launchFiles[2].fingerprint.sha256, pkg.asarSha256)
    readyAt = Date.now()
    const installationScope = { installationRoot, installationRootIdentity, appPath, installedIdentity, launchFiles,
      product: productCommit, bundleSha256: pkg.bundle.sha256, readyAt }
    target = approvalTarget(packageResultSha256, { ...values,
      'installation-reference-sha256': hash(JSON.stringify(installationScope)) })
    assert.equal(lstatSync(approvalPath, { throwIfNoEntry: false }), undefined, 'Approval must follow the ready receipt')
    const ready = { schema: 'tockteam-external-effects-ready-for-approval/v1', readyAt, installationScope,
      approvalPath, answer: approvalAnswer, scopes: approvalScopes, clipboardReplaceUnrestored: true,
      inputs: target, appLaunched: false, receiverLaunched: false }
    const readyBytes = JSON.stringify(ready) + '\n'
    const pendingReadyPath = readyPath + '.pending'
    writeFileSync(pendingReadyPath, readyBytes, { flag: 'wx', mode: 0o600, flush: true })
    assert.equal(lstatSync(readyPath, { throwIfNoEntry: false }), undefined, 'Ready receipt is single-use')
    renameSync(pendingReadyPath, readyPath)
    report.readyReceiptSha256 = hash(readyBytes)
    approval = await waitForFreshApproval(approvalPath, target, readyAt)
    report.approvalSha256 = approval.sha256

    const selectionMatched = await runCase({ prepared: p8, operation: 'arm-selection',
      fixture: OWNED_EXTERNAL_EFFECTS_SELECTION_CASE, publicCall: 'getSelectedText' })
    if (selectionMatched) {
      await runCase({ prepared: p9, operation: 'arm-paste-only',
        fixture: OWNED_EXTERNAL_EFFECTS_PASTE_CASE, publicCall: 'actionPaste' })
    }
  } catch (error) {
    report.failure = String(error?.message ?? error).slice(0, 2000)
    throw error
  } finally {
    try {
      if (activeReceiver) {
        try { await quitReceiver() } catch {
          try { await activeReceiver?.receiver.stop(500) } catch {}
        }
      }
      for (const session of appSessions) await stopApp(session)
      report.appGroupsRetired = appSessions.every(({ step }) => step.appGroupRetired === true)
      for (const { child, step } of receiverChildren) {
        if (!hasOwnedChildRetired(child, { group: true })) await stopTrackedChild(child, 750)
        step.receiverGroupRetired = hasOwnedChildRetired(child, { group: true })
      }
      report.receiverGroupsRetired = receiverChildren.every(({ step }) => step.receiverGroupRetired === true)
      if (report.appGroupsRetired && report.receiverGroupsRetired) {
        if (runRoot) {
          assert.deepEqual(directoryIdentity(runRoot), profileIdentity)
          rmSync(runRoot, { recursive: true })
        }
        report.privateUserDataRemoved = !runRoot || !existsSync(runRoot)
        if (privateInstall) {
          await privateInstall.settle()
          const removed = await privateInstall.removeOwnedCopies()
          assert.deepEqual(removed, { temporaryInstallRemoved: true, backupsRemoved: true, sourcePreserved: true })
          rmdirSync(dirname(privateInstall.destination))
          rmdirSync(privateInstall.backupDirectory)
          rmdirSync(privateInstall.root)
        }
        assert.deepEqual(directoryIdentity(installationRoot), installationRootIdentity)
        rmdirSync(installationRoot)
        report.privateInstallationRemoved = !existsSync(installationRoot)
        for (const [step, prepared] of preparedReceivers) removeReceiverApp(step, prepared)
        report.receiverAppsRemoved = [...preparedReceivers.keys()].every(step => step.receiverAppRemoved === true)
        report.cleanupPassed = report.privateUserDataRemoved && report.privateInstallationRemoved && report.receiverAppsRemoved
      }
    } finally {
      writeFileSync(join(here, 'approved-run-result.json'), `${JSON.stringify(safeData(report), null, 2)}\n`, { flag: 'wx', mode: 0o600 })
    }
  }
}

if (resolve(process.argv[1] ?? '') === import.meta.filename) {
  if (values['stage-and-wait'] === true) await runApproved()
  else {
    assert.equal(values['preflight-only'], true, 'Choose --preflight-only or the supervised --stage-and-wait mode')
    await preflight()
  }
}
