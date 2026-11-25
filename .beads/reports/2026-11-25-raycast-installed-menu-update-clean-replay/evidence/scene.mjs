import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { UserRaycastInstallCatalog } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-release-prep/build-canonical-0a3fbf12/source-export-cow/src/user-raycast-catalog.ts'
import { validMenuIcon } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-release-prep/build-canonical-0a3fbf12/source-export-cow/src/user-raycast-menu.ts'

const primaryExtensionId = 'tockteam-menu-update-primary'
const siblingExtensionId = 'tockteam-menu-update-sibling'
const commandName = 'show'
const primaryV1Title = 'Saved Menu Update Primary v1'
const primaryV2Title = 'Saved Menu Update Primary v2'
const siblingTitle = 'Saved Menu Update Sibling'
const sourceRoot = '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-release-prep/build-canonical-0a3fbf12/source-export-cow'
const sourceIcon = join(sourceRoot, 'assets/icons/16x16.png')
const nativeSha256 = '934052097fa8e6e7c7c598576c8f3d691bb8d35dca9b6d7b7aaebb5434024742'
const asarSha256 = '24da1724e81412da9fb1ad2109c77482c8369794266fd842a8ed0e74f43228f5'

function sha256(value) {
  return createHash('sha256').update(value).digest('hex')
}
function assertPrivateDirectory(path) {
  assert.ok(isAbsolute(path))
  const stat = lstatSync(path)
  assert.equal(stat.isSymbolicLink(), false)
  assert.ok(stat.isDirectory())
  assert.equal(stat.uid, process.getuid())
  assert.equal(stat.mode & 0o777, 0o700)
  assert.equal(realpathSync(path), path)
}
export async function prepareMenuUpdateProof(fixture, userData) {
  const root = dirname(userData)
  assert.equal(fixture, join(root, 'first-party-command', 'entrypoint-admission-proof'))
  assert.equal(dirname(dirname(fixture)), root)
  for (const path of [root, dirname(fixture), fixture, userData]) assertPrivateDirectory(path)
  assert.deepEqual(readdirSync(fixture), [], 'The private fixture folder must be empty before seeding')
  const userDataEntries = readdirSync(userData).sort()
  assert.ok(userDataEntries.every(entry => entry === 'launcher' || entry === 'skins.json'),
    'The private user-data folder contains unexpected prelaunch state')
  if (userDataEntries.includes('skins.json')) {
    assert.deepEqual(JSON.parse(readFileSync(join(userData, 'skins.json'), 'utf8')),
      { activeId: null, fallbackTheme: 'dark' }, 'The private profile theme seed changed')
  }
  const launcherRoot = join(userData, 'launcher')
  if (userDataEntries.includes('launcher')) {
    assertPrivateDirectory(launcherRoot)
    assert.deepEqual(readdirSync(launcherRoot), [], 'The private launcher-state folder must be empty before seeding')
  } else mkdirSync(launcherRoot, { mode: 0o700 })

  const iconBytes = readFileSync(sourceIcon)
  assert.ok(validMenuIcon(iconBytes), 'The pinned first-party menu fixture icon is invalid')
  const catalog = new UserRaycastInstallCatalog({
    root: join(userData, 'launcher/user-raycast-catalog'),
    legacyRoot: join(userData, 'launcher/user-raycast-install'),
  })
  const seed = async ({ leaf, id, title, version, markerName }) => {
    const extensionRoot = join(fixture, leaf)
    mkdirSync(extensionRoot, { mode: 0o700 })
    const markerPath = join(fixture, markerName)
    assert.equal(existsSync(markerPath), false)
    const manifestBytes = Buffer.from(JSON.stringify({
      name: id,
      title,
      author: 'First-Party Fixture',
      version,
      type: 'module',
      commands: [{ name: commandName, mode: 'menu-bar' }],
      icon: 'icon.png',
    }))
    const commandBytes = Buffer.from(
      `import { writeFileSync } from 'node:fs'\nwriteFileSync(${JSON.stringify(markerPath)}, 'executed', { flag: 'wx' })\nthrow new Error('The inert saved-menu fixture must never execute')\n`,
    )
    writeFileSync(join(extensionRoot, 'package.json'), manifestBytes, { mode: 0o600, flag: 'wx' })
    writeFileSync(join(extensionRoot, 'show.js'), commandBytes, { mode: 0o600, flag: 'wx' })
    writeFileSync(join(extensionRoot, 'icon.png'), iconBytes, { mode: 0o600, flag: 'wx' })
    return { extensionRoot, markerPath, manifestBytes, commandBytes }
  }
  const installSavedMenu = async ({ leaf, id, title, version, markerName }) => {
    const files = await seed({ leaf, id, title, version, markerName })
    const candidate = await catalog.prepare(files.extensionRoot, commandName)
    assert.equal(candidate.extensionId, id)
    assert.equal(candidate.title, title)
    assert.equal(candidate.command, commandName)
    assert.equal(candidate.mode, 'menu-bar')
    const approved = await catalog.approve(candidate.digest)
    assert.equal(approved.id, catalog.selected().id)
    assert.equal(approved.install.status().installed, true)
    assert.equal(approved.install.status().enabled, false)
    approved.install.enable()
    approved.install.activateMenu(commandName, {}, candidate.digest)
    approved.install.updateMenuButton(id, commandName, candidate.digest, {}, {
      type: 'root', props: {}, children: [{
        type: 'raycast-menu-bar',
        props: { title, tooltip: 'Disposable native menu update fixture', icon: '' },
        children: [],
      }],
    })
    const selected = catalog.selected()
    assert.equal(selected.id, approved.id)
    assert.equal(selected.install.status().installed, true)
    assert.equal(selected.install.status().enabled, true)
    assert.equal(selected.install.status().digest, candidate.digest)
    const snapshot = catalog.savedMenuSnapshot(selected.id)
    assert.ok(snapshot?.enabled)
    assert.equal(snapshot.candidate.extensionId, id)
    assert.equal(snapshot.candidate.digest, candidate.digest)
    assert.equal(snapshot.records.length, 1)
    assert.equal(snapshot.records[0].command, commandName)
    assert.equal(snapshot.records[0].digest, candidate.digest)
    assert.equal(snapshot.records[0].button?.title, title)
    assert.equal(existsSync(files.markerPath), false)
    return Object.freeze({
      installationId: selected.id,
      extensionId: id,
      command: commandName,
      digest: candidate.digest,
      title,
      version,
      mode: candidate.mode,
      fixtureRoot: files.extensionRoot,
      fixtureFiles: Object.freeze([
        { path: 'package.json', bytes: files.manifestBytes.length, sha256: sha256(files.manifestBytes) },
        { path: 'show.js', bytes: files.commandBytes.length, sha256: sha256(files.commandBytes) },
        { path: 'icon.png', bytes: iconBytes.length, sha256: sha256(iconBytes) },
      ]),
      menuRecordCount: snapshot.records.length,
      savedButtonTitle: snapshot.records[0].button.title,
      markerPath: files.markerPath,
    })
  }
  const primaryV1 = await installSavedMenu({
    leaf: 'primary-v1', id: primaryExtensionId, title: primaryV1Title, version: '1.0.0', markerName: 'PRIMARY_V1_EXECUTED.marker',
  })
  const sibling = await installSavedMenu({
    leaf: 'sibling-v1', id: siblingExtensionId, title: siblingTitle, version: '1.0.0', markerName: 'SIBLING_EXECUTED.marker',
  })
  const v2Files = await seed({
    leaf: 'primary-v2', id: primaryExtensionId, title: primaryV2Title, version: '2.0.0', markerName: 'PRIMARY_V2_EXECUTED.marker',
  })
  const staged = await catalog.prepare(v2Files.extensionRoot, commandName)
  assert.equal(staged.extensionId, primaryExtensionId)
  assert.equal(staged.title, primaryV2Title)
  assert.equal(staged.command, commandName)
  assert.equal(staged.mode, 'menu-bar')
  assert.notEqual(staged.digest, primaryV1.digest)
  await catalog.select(primaryV1.installationId, primaryV1.digest)
  const before = catalog.installation(primaryV1.installationId).status()
  assert.equal(catalog.selected().id, primaryV1.installationId)
  assert.equal(before.digest, primaryV1.digest)
  assert.equal(before.installed, true)
  assert.equal(before.enabled, true, 'The installed v1 menu must remain enabled before approval')
  assert.equal(catalog.savedMenuSnapshot(primaryV1.installationId)?.records[0]?.button?.title, primaryV1Title)
  assert.equal(catalog.pending()?.digest, staged.digest)
  for (const marker of [primaryV1.markerPath, v2Files.markerPath, sibling.markerPath]) assert.equal(existsSync(marker), false)

  const nonce = randomBytes(24).toString('hex')
  const update = Object.freeze({
    digest: staged.digest,
    extensionId: staged.extensionId,
    command: staged.command,
    title: staged.title,
    version: '2.0.0',
    fixtureRoot: v2Files.extensionRoot,
    fixtureFiles: Object.freeze([
      { path: 'package.json', bytes: v2Files.manifestBytes.length, sha256: sha256(v2Files.manifestBytes) },
      { path: 'show.js', bytes: v2Files.commandBytes.length, sha256: sha256(v2Files.commandBytes) },
      { path: 'icon.png', bytes: iconBytes.length, sha256: sha256(iconBytes) },
    ]),
    markerPath: v2Files.markerPath,
  })
  const identities = Object.freeze({
    primaryV1,
    update,
    sibling,
    markerPaths: Object.freeze([primaryV1.markerPath, update.markerPath, sibling.markerPath]),
    nativeSha256,
    asarSha256,
  })
  return { fixture, userData, catalog, identities, nonce, startupArgs: [] }
}

// Injected only into the authenticated installed app's pre-entry Main context.
function armMenuUpdateInstrumentation(electron, scope) {
  const assert = process.getBuiltinModule('node:assert/strict')
  const path = process.getBuiltinModule('node:path')
  const fs = process.getBuiltinModule('node:fs')
  const rawFs = process.getBuiltinModule('node:module').createRequire(process.execPath)('original-fs')
  const crypto = process.getBuiltinModule('node:crypto')
  assert.equal(process.platform, 'darwin')
  assert.equal(process.type, 'browser')
  assert.equal(process.connected, true)
  assert.equal(process.execPath, scope.executable)
  assert.ok(process.argv.includes('--use-mock-keychain'))
  assert.equal(process.argv[1], '--use-mock-keychain')
  assert.ok(process.argv.includes('--tockteam-launcher-packaged-smoke'))
  assert.ok(process.argv.includes('--tockteam-launcher-installed-first-use-smoke'))
  assert.ok(process.argv.includes('--user-data-dir=' + scope.userData))
  assert.ok(!process.argv.includes('--toggle'))
  assert.equal(process.env.HOME, scope.home)
  assert.equal(process.env.TOCKTEAM_PACKAGED_SMOKE, '1')
  assert.equal(process.env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF, '1')
  assert.equal(process.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF, '1')
  assert.match(process.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE ?? '', /^[a-f0-9]{64}$/u)

  const { app, BrowserWindow, dialog, ipcMain } = electron
  const descriptorTraits = descriptor => ({
    valueType: typeof descriptor.value,
    writable: descriptor.writable,
    enumerable: descriptor.enumerable,
    configurable: descriptor.configurable,
  })
  const expectedBundle = path.dirname(path.dirname(path.dirname(scope.executable)))
  const expectedAsar = path.join(expectedBundle, 'Contents', 'Resources', 'app.asar')
  const expectedNative = path.join(scope.asar + '.unpacked', 'dist/user-raycast/menu-native.node')
  assert.equal(expectedAsar, scope.asar)
  assert.equal(expectedNative, scope.nativePath)
  assert.equal(fs.realpathSync(scope.executable), scope.executable)
  assert.equal(fs.realpathSync(scope.asar), scope.asar)
  assert.equal(fs.realpathSync(scope.nativePath), scope.nativePath)
  assert.equal(fs.lstatSync(scope.executable).isSymbolicLink(), false)
  assert.equal(fs.lstatSync(scope.asar).isSymbolicLink(), false)
  assert.equal(fs.lstatSync(scope.nativePath).isSymbolicLink(), false)
  const digest = target => crypto.createHash('sha256').update(rawFs.readFileSync(target)).digest('hex')
  assert.equal(digest(scope.asar), scope.asarSha256, 'The installed app.asar does not match the pinned package')
  assert.equal(digest(scope.nativePath), scope.nativeSha256, 'The installed native addon does not match the pinned package')
  assert.equal(scope.nativeSha256, '934052097fa8e6e7c7c598576c8f3d691bb8d35dca9b6d7b7aaebb5434024742')
  assert.equal(scope.asarSha256, '24da1724e81412da9fb1ad2109c77482c8369794266fd842a8ed0e74f43228f5')
  assert.equal(app.getAppPath(), scope.asar)

  const launcherUrl = process.getBuiltinModule('node:url').pathToFileURL(path.join(scope.asar, 'dist/launcher.html')).href
  const state = {
    nonce: scope.nonce,
    fixture: scope.fixture,
    initializedAt: Date.now(),
    process: { pid: process.pid, executable: process.execPath, userData: scope.userData, home: process.env.HOME },
    package: { asar: scope.asar, asarSha256: digest(scope.asar), nativePath: scope.nativePath, nativeSha256: digest(scope.nativePath), appPath: app.getAppPath() },
    policy: {
      mockKeychainIsFirstArgument: process.argv[1] === '--use-mock-keychain',
      userDataIsolated: process.argv.includes('--user-data-dir=' + scope.userData),
      homePreserved: process.env.HOME === scope.home,
      inactiveVisualProof: process.env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF === '1',
      denyEffects: process.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF === '1',
      packagedSmoke: process.env.TOCKTEAM_PACKAGED_SMOKE === '1',
      installedFirstUse: process.argv.includes('--tockteam-launcher-installed-first-use-smoke'),
      noToggle: !process.argv.includes('--toggle'),
    },
    nativeModule: { loadCount: 0, path: null, exportTraits: null, abiVersion: null, createCalls: [] },
    handles: [],
    callbacks: { click: 0, tracking: 0 },
    approval: { registrationInstalled: false, requestCount: 0, attempts: [], simulatedDialogCalls: 0 },
    activeApproval: null,
    beforeQuitEvents: [],
    quitObservationArmed: null,
    receiptErrors: [],
    phase: 'pre-entry',
  }
  let activeApprovalParent
  const key = Symbol.for('tockteam.menu-update-lifecycle.' + scope.nonce)
  Object.defineProperty(globalThis, key, { value: state, configurable: false, enumerable: false, writable: false })

  app.on('before-quit', event => {
    const observed = { index: state.beforeQuitEvents.length + 1, at: Date.now(), defaultPreventedAtObservation: event.defaultPrevented === true }
    state.beforeQuitEvents.push(observed)
    state.phase = 'menu-update-before-quit-event-' + observed.index
    const receipt = {
      schema: 'installed-menu-update-before-quit/v1', nonce: scope.nonce, observed,
      quitObservationArmed: state.quitObservationArmed, beforeQuitEvents: state.beforeQuitEvents,
      handles: state.handles.map(handle => ({ id: handle.id, titles: handle.updates.map(update => update.title), closes: handle.closes })),
      package: { asar: scope.asar, asarSha256: scope.asarSha256, nativePath: scope.nativePath, nativeSha256: scope.nativeSha256 },
      process: { pid: process.pid, executable: process.execPath, userData: scope.userData }, policy: state.policy,
      receiptErrors: state.receiptErrors,
    }
    try {
      rawFs.writeFileSync(path.join(scope.fixture, 'menu-update-before-quit.json'),
        Buffer.from(JSON.stringify(receipt, null, 2) + '\n'), { mode: 0o600, flag: 'wx' })
    } catch (error) { state.receiptErrors.push('before-quit:' + String(error).slice(0, 512)) }
  })
  state.armNormalQuitObservation = () => {
    assert.equal(state.quitObservationArmed, null)
    const receipt = {
      schema: 'installed-menu-update-quit-arm/v1', nonce: scope.nonce, source: 'supervisor-default-shutdown', armedAt: Date.now(),
      process: { pid: process.pid, executable: process.execPath },
      package: { asar: scope.asar, asarSha256: scope.asarSha256, nativePath: scope.nativePath, nativeSha256: scope.nativeSha256 },
    }
    rawFs.writeFileSync(path.join(scope.fixture, 'menu-update-quit-arm.json'),
      Buffer.from(JSON.stringify(receipt, null, 2) + '\n'), { mode: 0o600, flag: 'wx' })
    state.quitObservationArmed = receipt
    state.phase = 'driver-normal-quit-teardown-armed'
    return receipt
  }

  const dialogDescriptor = Object.getOwnPropertyDescriptor(dialog, 'showMessageBox')
  const realShowMessageBox = dialog.showMessageBox
  assert.equal(typeof realShowMessageBox, 'function')
  const restoreMessageBox = () => {
    if (dialogDescriptor) Object.defineProperty(dialog, 'showMessageBox', dialogDescriptor)
    else delete dialog.showMessageBox
  }
  dialog.showMessageBox = function (...args) {
    const attempt = state.activeApproval
    assert.ok(attempt && attempt.outcome === 'pending', 'Unexpected native dialog outside the exact-digest approval')
    assert.equal(args.length, 2, 'The approval prompt must remain parented to the owned window')
    const [parent, options] = args
    assert.equal(parent, activeApprovalParent)
    assert.equal(parent.isFocusable(), false)
    assert.equal(parent.isFocused(), false)
    assert.equal(options.title, 'Approve a Local Extension')
    assert.equal(options.type, 'warning')
    assert.deepEqual(options.buttons, ['Approve and Install', 'Cancel'])
    assert.equal(options.defaultId, 1)
    assert.equal(options.cancelId, 1)
    assert.equal(options.message, 'Run ' + scope.updateTitle + ' as a local program?')
    assert.equal(options.detail.split('\n').at(-1), 'SHA-256: ' + scope.updateDigest)
    state.approval.simulatedDialogCalls += 1
    assert.equal(state.approval.simulatedDialogCalls, 1)
    attempt.dialog = {
      title: options.title, type: options.type, buttons: options.buttons,
      defaultId: options.defaultId, cancelId: options.cancelId, message: options.message,
      digestLine: options.detail.split('\n').at(-1), response: 0, simulated: true,
    }
    state.phase = 'exact-digest-simulated-approval-response'
    return Promise.resolve({ response: 0, checkboxChecked: false })
  }

  const registration = Object.getOwnPropertyDescriptor(ipcMain, 'handle')
  const register = ipcMain.handle
  assert.equal(typeof register, 'function')
  const restoreHandle = () => {
    if (registration) Object.defineProperty(ipcMain, 'handle', registration)
    else delete ipcMain.handle
  }
  ipcMain.handle = function (channel, handler) {
    if (channel !== 'user-raycast:approve') return Reflect.apply(register, this, [channel, handler])
    restoreHandle()
    assert.equal(state.approval.registrationInstalled, false)
    state.approval.registrationInstalled = true
    return Reflect.apply(register, this, [channel, async function (event, request, ...extra) {
      assert.equal(extra.length, 0)
      assert.deepEqual(Object.keys(request), ['digest'])
      assert.equal(request.digest, scope.updateDigest)
      assert.equal(event.senderFrame, event.sender.mainFrame)
      const parent = BrowserWindow.fromWebContents(event.sender)
      assert.ok(app.isPackaged && app.isReady())
      assert.equal(app.getAppPath(), scope.asar)
      assert.equal(app.getPath('userData'), scope.userData)
      assert.ok(parent && !parent.isDestroyed())
      assert.equal(parent.isFocusable(), false)
      assert.equal(parent.isFocused(), false)
      assert.equal(event.sender.getURL(), launcherUrl)
      assert.equal(state.approval.attempts.length, 0, 'Only one exact update approval is permitted')
      const attempt = {
        index: 1, action: 'approve', installationId: scope.primaryInstallationId, digest: request.digest,
        outcome: 'pending', startedAt: Date.now(), owner: { windowId: parent.id, contentsId: event.sender.id, url: event.sender.getURL() },
      }
      state.approval.attempts.push(attempt)
      state.approval.requestCount += 1
      state.activeApproval = attempt
      activeApprovalParent = parent
      state.phase = 'update-approval-request-pending'
      try {
        const result = await Reflect.apply(handler, this, [event, request, ...extra])
        const installations = Array.isArray(result?.installations) ? result.installations : []
        const primary = installations.find(entry => entry.id === scope.primaryInstallationId)
        const sibling = installations.find(entry => entry.id === scope.siblingInstallationId)
        attempt.result = {
          selectedId: result.selectedId, digest: result.digest, installed: result.installed, enabled: result.enabled,
          hasPrevious: result.hasPrevious, pendingDigest: result.candidate?.digest ?? null,
          primary: primary ? { id: primary.id, digest: primary.digest, installed: primary.installed, enabled: primary.enabled, hasPrevious: primary.hasPrevious } : null,
          sibling: sibling ? { id: sibling.id, digest: sibling.digest, installed: sibling.installed, enabled: sibling.enabled } : null,
        }
        assert.equal(result.selectedId, scope.primaryInstallationId)
        assert.equal(result.digest, scope.updateDigest)
        assert.equal(result.installed, true)
        assert.equal(result.enabled, false)
        assert.equal(result.hasPrevious, true)
        assert.equal(result.candidate, undefined, 'Staged candidate must be cleared after approval')
        assert.deepEqual(attempt.result.primary, { id: scope.primaryInstallationId, digest: scope.updateDigest, installed: true, enabled: false, hasPrevious: true })
        assert.deepEqual(attempt.result.sibling, { id: scope.siblingInstallationId, digest: scope.siblingDigest, installed: true, enabled: true })
        assert.equal(attempt.dialog?.simulated, true)
        attempt.outcome = 'accepted'
        attempt.completedAt = Date.now()
        return result
      } catch (error) {
        attempt.outcome = 'rejected'
        attempt.completedAt = Date.now()
        attempt.error = String(error).slice(0, 512)
        throw error
      } finally {
        state.activeApproval = null
        activeApprovalParent = undefined
        state.phase = 'after-update-approval-handler'
        restoreMessageBox()
      }
    }])
  }

  const Module = process.getBuiltinModule('node:module')
  const loadDescriptor = Object.getOwnPropertyDescriptor(Module, '_load')
  const originalLoad = loadDescriptor?.value
  const resolveFilename = Module._resolveFilename
  assert.equal(typeof originalLoad, 'function')
  assert.equal(typeof resolveFilename, 'function')
  assert.ok(loadDescriptor.writable || loadDescriptor.configurable, 'Module._load cannot be instrumented without changing its descriptor')
  const instrumentedLoad = function (request, parent, isMain) {
    if (typeof request !== 'string' || !path.isAbsolute(request) || path.basename(request) !== 'menu-native.node') {
      return Reflect.apply(originalLoad, this, [request, parent, isMain])
    }
    const resolved = Reflect.apply(resolveFilename, Module, [request, parent, isMain])
    if (resolved !== scope.nativePath) {
      Object.defineProperty(Module, '_load', loadDescriptor)
      throw new Error('Refusing an unexpected menu-native.node path')
    }
    if (resolved !== scope.nativePath) return Reflect.apply(originalLoad, this, [request, parent, isMain])
    Object.defineProperty(Module, '_load', loadDescriptor)
    const loaded = Reflect.apply(originalLoad, this, [request, parent, isMain])
    assert.equal(state.nativeModule.loadCount, 0, 'The installed native module was unexpectedly loaded more than once before caching')
    const createDescriptor = Object.getOwnPropertyDescriptor(loaded, 'create')
    const abiDescriptor = Object.getOwnPropertyDescriptor(loaded, 'abiVersion')
    assert.ok(createDescriptor && typeof createDescriptor.value === 'function')
    assert.ok(abiDescriptor && abiDescriptor.value === 6)
    assert.ok(createDescriptor.writable || createDescriptor.configurable, 'Native create export cannot be safely wrapped')
    assert.deepEqual(descriptorTraits(createDescriptor), {
      valueType: 'function', writable: true, enumerable: true, configurable: true,
    }, 'The native create export property traits changed')
    assert.deepEqual(descriptorTraits(abiDescriptor), {
      valueType: 'number', writable: true, enumerable: true, configurable: true,
    }, 'The native ABI export property traits changed')
    const exportTraits = Object.fromEntries(Reflect.ownKeys(loaded).filter(key => typeof key === 'string').map(name => {
      const descriptor = Object.getOwnPropertyDescriptor(loaded, name)
      return [name, descriptor && {
        valueType: typeof descriptor.value,
        writable: descriptor.writable,
        enumerable: descriptor.enumerable,
        configurable: descriptor.configurable,
      }]
    }))
    state.nativeModule = {
      loadCount: 1,
      path: resolved,
      exportTraits,
      abiVersion: abiDescriptor.value,
      createCalls: [],
    }
    const originalCreate = createDescriptor.value
    const wrappedCreate = function (...args) {
      assert.equal(args.length, 2)
      assert.equal(typeof args[0], 'function')
      assert.equal(typeof args[1], 'function')
      const record = {
        id: state.nativeModule.createCalls.length + 1,
        at: Date.now(),
        phase: state.phase,
        updates: [],
        closes: [],
      }
      state.nativeModule.createCalls.push(record)
      state.handles.push(record)
      const click = args[0], tracking = args[1]
      const wrappedClick = (...clickArgs) => {
        state.callbacks.click += 1
        return Reflect.apply(click, this, clickArgs)
      }
      const wrappedTracking = (...trackingArgs) => {
        state.callbacks.tracking += 1
        return Reflect.apply(tracking, this, trackingArgs)
      }
      const nativeHandle = Reflect.apply(originalCreate, this, [wrappedClick, wrappedTracking])
      const updateDescriptor = Object.getOwnPropertyDescriptor(nativeHandle, 'update')
      const closeDescriptor = Object.getOwnPropertyDescriptor(nativeHandle, 'close')
      assert.ok(updateDescriptor && typeof updateDescriptor.value === 'function')
      assert.ok(closeDescriptor && typeof closeDescriptor.value === 'function')
      assert.deepEqual(Reflect.ownKeys(nativeHandle).filter(key => typeof key === 'string').sort(), ['close', 'update'])
      assert.deepEqual(descriptorTraits(updateDescriptor), {
        valueType: 'function', writable: false, enumerable: false, configurable: false,
      })
      assert.deepEqual(descriptorTraits(closeDescriptor), {
        valueType: 'function', writable: false, enumerable: false, configurable: false,
      })
      const handle = Object.create(Object.getPrototypeOf(nativeHandle))
      Object.defineProperties(handle, {
        update: {
          ...updateDescriptor,
          value: function (snapshot) {
            const before = Date.now()
            const parsed = JSON.parse(snapshot)
            const result = Reflect.apply(updateDescriptor.value, nativeHandle, [snapshot])
            record.updates.push({
              startedAt: before,
              completedAt: Date.now(),
              title: parsed.title,
              placeholder: parsed.placeholder,
              rows: parsed.rows?.map(row => row.title) ?? [],
            })
            return result
          },
        },
        close: {
          ...closeDescriptor,
          value: function (...closeArgs) {
            const before = Date.now()
            const mutation = state.activeApproval
            const closeRecord = {
              startedAt: before,
              phase: state.phase,
              mutationAction: mutation?.action ?? null,
              mutationStatus: mutation?.outcome ?? null,
              mutationInstallationId: mutation?.installationId ?? null,
              mutationDigest: mutation?.digest ?? null,
              quitObservationArmedAt: state.quitObservationArmed?.armedAt ?? null,
              beforeQuitEventCount: state.beforeQuitEvents.length,
            }
            const result = Reflect.apply(closeDescriptor.value, nativeHandle, closeArgs)
            closeRecord.completedAt = Date.now()
            closeRecord.returnedNormally = true
            record.closes.push(closeRecord)
            const closeIndex = record.closes.length
            const receipt = {
              schema: 'installed-menu-native-close/v1',
              nonce: scope.nonce,
              handleId: record.id,
              visibleTitles: record.updates.map(update => update.title),
              package: { asar: scope.asar, asarSha256: scope.asarSha256, nativePath: scope.nativePath, nativeSha256: scope.nativeSha256 },
              process: { pid: process.pid, executable: process.execPath, userData: scope.userData },
              policy: state.policy,
              mutation: mutation ? {
                action: mutation.action,
                installationId: mutation.installationId,
                digest: mutation.digest,
                statusAtClose: closeRecord.mutationStatus,
              } : null,
              quitObservationArmed: state.quitObservationArmed,
              beforeQuitEvents: state.beforeQuitEvents,
              close: closeRecord,
            }
            const receiptPath = path.join(scope.fixture, 'menu-native-close-' + String(record.id).padStart(2, '0') + '-' + String(closeIndex).padStart(2, '0') + '.json')
            try {
              const bytes = Buffer.from(JSON.stringify(receipt, null, 2) + '\n')
              rawFs.writeFileSync(receiptPath, bytes, { mode: 0o600, flag: 'wx' })
              closeRecord.receiptFile = path.basename(receiptPath)
              closeRecord.receiptSHA256 = crypto.createHash('sha256').update(bytes).digest('hex')
            } catch (error) {
              state.receiptErrors.push('native-close-' + record.id + '-' + closeIndex + ':' + String(error).slice(0, 512))
            }
            return result
          },
        },
      })
      return handle
    }
    Object.defineProperty(loaded, 'create', { ...createDescriptor, value: wrappedCreate })

    return loaded
  }
  Object.defineProperty(Module, '_load', { ...loadDescriptor, value: instrumentedLoad })
}

export function menuUpdateBeforeEntry(fixtures, { executable, asar }) {
  const nativePath = join(asar + '.unpacked', 'dist/user-raycast/menu-native.node')
  const { primaryV1, update, sibling } = fixtures.identities
  const scope = {
    executable, asar, nativePath, asarSha256, nativeSha256,
    fixture: fixtures.fixture, userData: fixtures.userData, home: process.env.HOME, nonce: fixtures.nonce,
    primaryInstallationId: primaryV1.installationId,
    primaryV1Digest: primaryV1.digest,
    updateDigest: update.digest,
    updateTitle: update.title,
    siblingInstallationId: sibling.installationId,
    siblingDigest: sibling.digest,
  }
  return '(' + armMenuUpdateInstrumentation.toString() + ')(electron,' + JSON.stringify(scope) + ');'
}

export async function readMenuUpdateObserver(nonce) {
  const state = globalThis[Symbol.for('tockteam.menu-update-lifecycle.' + nonce)]
  const envelope = { succeeded: true, pid: process.pid, executable: process.execPath }
  if (!state) return { ...envelope, ready: false, observer: null }
  return { ...envelope, ready: true, observer: JSON.parse(JSON.stringify(state)) }
}
export async function setMenuUpdatePhase(nonce, phase) {
  const state = globalThis[Symbol.for('tockteam.menu-update-lifecycle.' + nonce)]
  if (!state) throw new Error('The private installed-menu update observer is not ready')
  state.phase = phase
  return { succeeded: true, pid: process.pid, executable: process.execPath, ready: true, phase }
}
export async function armMenuUpdateQuitObservation(nonce) {
  const state = globalThis[Symbol.for('tockteam.menu-update-lifecycle.' + nonce)]
  if (!state || typeof state.armNormalQuitObservation !== 'function') throw new Error('The private installed-menu update quit observer is not ready')
  const receipt = state.armNormalQuitObservation()
  return { succeeded: true, pid: process.pid, executable: process.execPath, ready: true, receipt }
}

function persistMenuUpdateObservation(fixtures, fileName, phase, observer) {
  assert.ok([
    'menu-update-cold-observation.json',
    'menu-update-after-approval-observation.json',
    'menu-update-after-approval-terminal-observation.json',
    'menu-update-after-restore-settled-observation.json',
    'menu-update-sibling-active-before-quit.json',
  ].includes(fileName), 'Menu update evidence name is not allowlisted')
  const bytes = Buffer.from(JSON.stringify({
    schema: 'installed-menu-update-observation/v1', phase, capturedAt: new Date().toISOString(), observer,
  }, null, 2) + '\n')
  assert.ok(bytes.length <= 256 * 1024)
  writeFileSync(join(fixtures.fixture, fileName), bytes, { mode: 0o600, flag: 'wx' })
  return { file: fileName, bytes: bytes.length, sha256: sha256(bytes) }
}

export async function waitForUpdateApprovalTerminal({ readMain, primaryV1, update, sibling, initialAttemptIndex, signal,
  timeoutMs = 15000, pollIntervalMs = 100, now = Date.now,
  sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds)) }) {
  assert.equal(typeof readMain, 'function')
  assert.ok(Number.isSafeInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= 60000)
  assert.ok(Number.isSafeInteger(pollIntervalMs) && pollIntervalMs >= 0 && pollIntervalMs <= 1000)
  let expectedIndex = initialAttemptIndex
  let pollCount = 0
  const deadline = now() + timeoutMs
  while (true) {
    signal?.throwIfAborted()
    const observer = await readMain('menu-update-approval-terminal-poll-' + (++pollCount))
    const attempts = Array.isArray(observer?.approval?.attempts) ? observer.approval.attempts : []
    assert.ok(attempts.length <= 1, 'The owned Settings action produced multiple Main approval attempts')
    if (attempts.length === 1) {
      const attempt = attempts[0]
      assert.equal(attempt.action, 'approve')
      assert.equal(attempt.installationId, primaryV1.installationId)
      assert.equal(attempt.digest, update.digest)
      if (expectedIndex === undefined) expectedIndex = attempt.index
      assert.equal(attempt.index, expectedIndex)
      if (attempt.outcome === 'accepted' || attempt.outcome === 'rejected') {
        assert.ok(Number.isFinite(attempt.completedAt))
        if (attempt.outcome === 'accepted') {
          assert.deepEqual(attempt.result, {
            selectedId: primaryV1.installationId,
            digest: update.digest,
            installed: true,
            enabled: false,
            hasPrevious: true,
            pendingDigest: null,
            primary: { id: primaryV1.installationId, digest: update.digest, installed: true, enabled: false, hasPrevious: true },
            sibling: { id: sibling.installationId, digest: sibling.digest, installed: true, enabled: true },
          })
          assert.deepEqual(attempt.dialog, {
            title: 'Approve a Local Extension', type: 'warning', buttons: ['Approve and Install', 'Cancel'],
            defaultId: 1, cancelId: 1, message: 'Run ' + update.title + ' as a local program?',
            digestLine: 'SHA-256: ' + update.digest, response: 0, simulated: true,
          })
        }
        return { observer, attempt, pollCount }
      }
      assert.equal(attempt.outcome, 'pending')
    }
    if (now() >= deadline) break
    await sleep(pollIntervalMs)
  }
  throw new Error('Timed out after ' + timeoutMs + ' ms waiting for the Main update approval to settle')
}

function handlesNamed(observer, title) {
  return (observer?.handles ?? []).filter(handle => handle.updates?.some(update => update.title === title))
}
function activeMenuHandle(observer, title) {
  const matches = handlesNamed(observer, title).filter(handle => handle.closes?.length === 0)
  assert.equal(matches.length, 1, 'Expected exactly one active native menu handle for ' + title)
  return matches[0]
}

export async function runMenuUpdateProof(page, { fixtures, phase, shot, activeChildren, evaluateMain, signal }) {
  const { primaryV1, update, sibling, markerPaths, nativeSha256: pinnedNative, asarSha256: pinnedAsar } = fixtures.identities
  const observations = []
  const readMain = async name => {
    const reply = await evaluateMain(readMenuUpdateObserver, [fixtures.nonce], name)
    return reply.ready ? reply.observer : { ready: false }
  }
  const waitForInitialMenus = async () => {
    const deadline = Date.now() + 15000
    let latest
    do {
      signal?.throwIfAborted()
      latest = await readMain('menu-update-native-ready')
      if (latest.nativeModule?.loadCount === 1
        && latest.nativeModule.createCalls?.length === 2
        && latest.handles?.length === 2
        && handlesNamed(latest, primaryV1.title).length === 1
        && handlesNamed(latest, sibling.title).length === 1
        && latest.handles.every(handle => handle.updates?.some(update => update.placeholder === true))) return latest
      await new Promise(resolve => setTimeout(resolve, 100))
    } while (Date.now() < deadline)
    throw new Error('Both saved v1 menu buttons did not restore exactly one handle each: ' + JSON.stringify(latest))
  }
  const waitForUpdatedMenus = async (timeoutMs = 15000) => {
    const deadline = Date.now() + timeoutMs
    let latest
    do {
      signal?.throwIfAborted()
      latest = await readMain('menu-update-survivor-restore-poll')
      const attempts = latest.approval?.attempts ?? []
      const primaryHandles = handlesNamed(latest, primaryV1.title)
      const activeSiblings = handlesNamed(latest, sibling.title).filter(handle => handle.closes?.length === 0)
      if (attempts.length === 1 && attempts[0].outcome === 'accepted'
        && primaryHandles.length === 1 && primaryHandles[0].closes?.length === 1
        && activeSiblings.length === 1 && handlesNamed(latest, update.title).length === 0) {
        return { observer: latest, activeSibling: activeSiblings[0] }
      }
      await new Promise(resolve => setTimeout(resolve, 100))
    } while (Date.now() < deadline)
    throw new Error('The approved update did not settle to a disabled primary and one restored sibling menu: ' + JSON.stringify(latest))
  }

  for (const marker of markerPaths) assert.equal(existsSync(marker), false)
  assert.deepEqual(activeChildren(), [], 'Cold saved menus must not start extension processes')
  const initialMain = await waitForInitialMenus()
  observations.push(persistMenuUpdateObservation(fixtures, 'menu-update-cold-observation.json', 'v1-primary-and-sibling-restored-before-approval', initialMain))
  const initialPrimary = handlesNamed(initialMain, primaryV1.title)[0]
  const initialSibling = handlesNamed(initialMain, sibling.title)[0]
  assert.equal(initialPrimary.closes.length, 0)
  assert.equal(initialSibling.closes.length, 0)
  assert.deepEqual(initialMain.callbacks, { click: 0, tracking: 0 })
  assert.equal(initialMain.policy.mockKeychainIsFirstArgument, true)
  assert.equal(initialMain.policy.homePreserved, true)
  assert.equal(initialMain.policy.inactiveVisualProof, true)
  assert.equal(initialMain.policy.denyEffects, true)
  assert.equal(initialMain.policy.noToggle, true)
  assert.equal(initialMain.approval.registrationInstalled, true)
  assert.deepEqual(initialMain.approval.attempts, [])
  assert.deepEqual(initialMain.beforeQuitEvents, [])
  phase('two-saved-menus-restored-before-update')
  await shot('saved-menu-before-update.png')

  phase('open-local-extension-settings-for-update')
  const extensionsButton = page.locator('#launcher-local-extensions')
  await extensionsButton.waitFor({ state: 'visible', timeout: 10000 })
  await extensionsButton.click()
  const settings = page.locator('[aria-label="Raycast-Compatible Extensions"][data-user-raycast]')
  await settings.waitFor({ state: 'visible', timeout: 10000 })
  const uiCheck = await page.evaluate(expected => {
    const statePromise = window.tockteamLauncher.userRaycastState()
    return statePromise.then(state => ({
      selectedId: state.selectedId,
      digest: state.digest,
      installed: state.installed,
      enabled: state.enabled,
      hasPrevious: state.hasPrevious,
      mode: state.mode,
      candidateDigest: state.candidate?.digest ?? null,
      installations: (state.installations ?? []).map(entry => ({ id: entry.id, digest: entry.digest, installed: entry.installed, enabled: entry.enabled, hasPrevious: entry.hasPrevious })),
      expectedPrimaryId: expected.primaryId,
    }))
  }, { primaryId: primaryV1.installationId })
  assert.deepEqual({
    selectedId: uiCheck.selectedId, digest: uiCheck.digest, installed: uiCheck.installed,
    enabled: uiCheck.enabled, hasPrevious: uiCheck.hasPrevious, mode: uiCheck.mode, candidateDigest: uiCheck.candidateDigest,
  }, {
    selectedId: primaryV1.installationId, digest: primaryV1.digest, installed: true,
    enabled: true, hasPrevious: false, mode: 'menu-bar', candidateDigest: update.digest,
  })
  assert.ok(uiCheck.installations.some(entry => entry.id === primaryV1.installationId && entry.digest === primaryV1.digest && entry.installed && entry.enabled))
  assert.ok(uiCheck.installations.some(entry => entry.id === sibling.installationId && entry.digest === sibling.digest && entry.installed && entry.enabled))
  const reviewCheckbox = page.locator('[data-user-raycast-built-review="true"]')
  await reviewCheckbox.waitFor({ state: 'visible', timeout: 10000 })
  const checkboxReady = await reviewCheckbox.evaluate(element => {
    if (!(element instanceof HTMLInputElement) || element.checked || element.disabled) return false
    element.checked = true
    element.dispatchEvent(new Event('change', { bubbles: true }))
    return element.checked
  })
  assert.equal(checkboxReady, true, 'The synthetic source-review checkbox must be set through the rendered Settings form')
  const installButton = settings.getByRole('button', { name: 'Review and Install', exact: true })
  await installButton.waitFor({ state: 'visible', timeout: 10000 })
  await page.waitForFunction(() => {
    const button = [...document.querySelectorAll('button')].find(element => element.textContent?.trim() === 'Review and Install')
    return !!button && !button.disabled
  }, undefined, { timeout: 10000 })
  phase('review-and-install-exact-v2-digest')
  await evaluateMain(setMenuUpdatePhase, [fixtures.nonce, 'settings-review-and-install-delivery'], 'menu-update-delivery-ready')
  await installButton.click()
  await page.waitForFunction(expected => window.tockteamLauncher.userRaycastState().then(state => {
    const primary = (state.installations ?? []).find(entry => entry.id === expected.primaryId)
    const sibling = (state.installations ?? []).find(entry => entry.id === expected.siblingId)
    return state.selectedId === expected.primaryId && state.digest === expected.updateDigest
      && state.installed === true && state.enabled === false && state.hasPrevious === true
      && state.candidate === undefined
      && primary?.digest === expected.updateDigest && primary.installed === true && primary.enabled === false && primary.hasPrevious === true
      && sibling?.digest === expected.siblingDigest && sibling.installed === true && sibling.enabled === true
  }), { primaryId: primaryV1.installationId, updateDigest: update.digest, siblingId: sibling.installationId, siblingDigest: sibling.digest }, { timeout: 15000 })

  const earlyMain = await readMain('menu-update-after-renderer-state-change')
  const earlyAttempts = earlyMain.approval?.attempts ?? []
  observations.push(persistMenuUpdateObservation(fixtures, 'menu-update-after-approval-observation.json',
    earlyAttempts.length ? 'renderer-observed-approval-' + earlyAttempts[0].outcome : 'renderer-updated-main-attempt-not-yet-visible', earlyMain))
  assert.ok(earlyAttempts.length <= 1)
  if (earlyAttempts.length === 1) {
    assert.equal(earlyAttempts[0].action, 'approve')
    assert.equal(earlyAttempts[0].installationId, primaryV1.installationId)
    assert.equal(earlyAttempts[0].digest, update.digest)
  }
  const terminalWait = await waitForUpdateApprovalTerminal({ readMain, primaryV1, update, sibling, initialAttemptIndex: earlyAttempts[0]?.index, signal })
  const terminalMain = terminalWait.observer
  const attempt = terminalWait.attempt
  observations.push(persistMenuUpdateObservation(fixtures, 'menu-update-after-approval-terminal-observation.json',
    'main-update-approval-terminal-' + attempt.outcome, terminalMain))
  if (attempt.outcome === 'rejected') throw new Error('The real update approval handler rejected: ' + String(attempt.error ?? 'no error text'))
  assert.equal(terminalMain.approval.registrationInstalled, true)
  assert.equal(terminalMain.approval.attempts.length, 1)
  assert.equal(terminalMain.approval.simulatedDialogCalls, 1)
  assert.deepEqual(terminalMain.receiptErrors, [])
  assert.ok(attempt.dialog?.simulated)
  const oldPrimary = handlesNamed(terminalMain, primaryV1.title)
  assert.equal(oldPrimary.length, 1)
  assert.equal(oldPrimary[0].id, initialPrimary.id)
  assert.equal(oldPrimary[0].closes.length, 1)
  const oldPrimaryClose = oldPrimary[0].closes[0]
  assert.equal(oldPrimaryClose.mutationAction, 'approve')
  assert.equal(oldPrimaryClose.mutationInstallationId, primaryV1.installationId)
  assert.equal(oldPrimaryClose.mutationDigest, update.digest)
  assert.equal(oldPrimaryClose.mutationStatus, 'pending')
  assert.ok(oldPrimaryClose.completedAt <= attempt.completedAt, 'The previous primary handle must close before Main approval resolves')
  const oldSibling = handlesNamed(terminalMain, sibling.title).find(handle => handle.id === initialSibling.id)
  assert.ok(oldSibling)
  assert.equal(oldSibling.closes.length, 1)
  assert.equal(oldSibling.closes[0].mutationAction, 'approve')
  assert.equal(oldSibling.closes[0].mutationInstallationId, primaryV1.installationId)
  assert.equal(oldSibling.closes[0].mutationDigest, update.digest)
  assert.equal(oldSibling.closes[0].mutationStatus, 'pending')
  assert.deepEqual(terminalMain.callbacks, { click: 0, tracking: 0 })
  assert.deepEqual(activeChildren(), [])
  for (const marker of markerPaths) assert.equal(existsSync(marker), false)

  const restored = await waitForUpdatedMenus()
  const settledMain = restored.observer
  const settledSibling = restored.activeSibling
  assert.equal(handlesNamed(settledMain, primaryV1.title).length, 1)
  assert.equal(handlesNamed(settledMain, update.title).length, 0, 'Disabled v2 must not create a native menu handle')
  assert.equal(settledSibling.updates.at(-1).title, sibling.title, 'The enabled sibling saved button must restore with its exact title')
  assert.equal(settledSibling.closes.length, 0)
  assert.equal(settledMain.handles.length, settledMain.nativeModule.createCalls.length)
  assert.equal(settledMain.handles.length, 3, 'The primary and old sibling close; only a fresh sibling handle is rebuilt')
  assert.deepEqual(settledMain.callbacks, { click: 0, tracking: 0 })
  assert.deepEqual(activeChildren(), [])
  for (const marker of markerPaths) assert.equal(existsSync(marker), false)
  await new Promise(resolve => setTimeout(resolve, 750))
  const quiescentMain = await readMain('menu-update-after-restore-quiescence')
  observations.push(persistMenuUpdateObservation(fixtures, 'menu-update-after-restore-settled-observation.json', 'sibling-restored-and-update-quiescent', quiescentMain))
  assert.equal(quiescentMain.approval.attempts[0].outcome, 'accepted')
  assert.deepEqual(quiescentMain.receiptErrors, [])
  assert.equal(handlesNamed(quiescentMain, update.title).length, 0)
  const stillActiveSibling = activeMenuHandle(quiescentMain, sibling.title)
  assert.equal(stillActiveSibling.id, settledSibling.id)
  assert.deepEqual(quiescentMain.callbacks, { click: 0, tracking: 0 })

  assert.equal(catalogStatus(fixtures.catalog, primaryV1.installationId).digest, update.digest)
  const updatedStatus = catalogStatus(fixtures.catalog, primaryV1.installationId)
  assert.equal(updatedStatus.installed, true)
  assert.equal(updatedStatus.enabled, false)
  assert.equal(updatedStatus.hasPrevious, true)
  assert.equal(fixtures.catalog.installation(primaryV1.installationId).previousIdentity()?.candidate.digest, primaryV1.digest)
  assert.equal(fixtures.catalog.selected().id, primaryV1.installationId)
  assert.equal(fixtures.catalog.pending(), undefined)
  const disabledSnapshot = fixtures.catalog.savedMenuSnapshot(primaryV1.installationId)
  assert.equal(disabledSnapshot?.enabled, false)
  assert.equal(disabledSnapshot?.records.length, 0)
  const siblingSnapshot = fixtures.catalog.savedMenuSnapshot(sibling.installationId)
  assert.equal(siblingSnapshot?.enabled, true)
  assert.equal(siblingSnapshot?.records[0]?.button?.title, sibling.title)
  const survivorBeforeQuit = {
    handleId: stillActiveSibling.id, title: sibling.title, installationId: sibling.installationId,
    digest: sibling.digest, installed: true, enabled: true, closeCount: stillActiveSibling.closes.length,
  }
  observations.push(persistMenuUpdateObservation(fixtures, 'menu-update-sibling-active-before-quit.json',
    'still-installed-sibling-native-handle-active-before-normal-shutdown', { handle: stillActiveSibling, installation: survivorBeforeQuit, approval: attempt }))
  phase('still-installed-sibling-handle-active-before-normal-shutdown')
  await shot('saved-menu-after-update.png')
  const quitArmReply = await evaluateMain(armMenuUpdateQuitObservation, [fixtures.nonce], 'menu-update-normal-quit-observation-arm')
  assert.equal(quitArmReply.ready, true)
  assert.equal(quitArmReply.receipt?.source, 'supervisor-default-shutdown')
  assert.equal(quitArmReply.receipt?.package?.asarSha256, pinnedAsar)
  assert.equal(quitArmReply.receipt?.package?.nativeSha256, pinnedNative)
  const children = activeChildren()
  assert.deepEqual(children, [])
  return {
    children,
    deliveryMethod: 'visible-settings-review-and-install-with-exact-digest-simulated-approval',
    uiCheck,
    observations,
    terminalWait: { pollCount: terminalWait.pollCount, attemptIndex: attempt.index, outcome: attempt.outcome },
    initial: { nativePath: initialMain.nativeModule.path, nativeModule: initialMain.nativeModule, primaryHandle: initialPrimary, siblingHandle: initialSibling },
    update: { attempt, simulatedDialog: attempt.dialog, previousPrimaryClose: oldPrimaryClose, oldSiblingClose: oldSibling.closes[0], status: updatedStatus },
    settled: { native: quiescentMain, activeSibling: stillActiveSibling },
    survivorBeforeQuit,
    quitObservationArm: quitArmReply.receipt,
    effects: {
      commandMarkersPresent: markerPaths.filter(existsSync), extensionChildren: children,
      clickCallbacks: quiescentMain.callbacks.click, trackingCallbacks: quiescentMain.callbacks.tracking,
      globalInputHooksAddedByProof: false, unrelatedAppsLaunched: false, appActivatedByProof: false, nativeMenuOpened: false,
      nativeDialogShown: false, simulatedApprovalResponseCount: terminalMain.approval.simulatedDialogCalls,
    },
    sourcePins: { asarSha256: pinnedAsar, nativeSha256: pinnedNative, sourceRoot },
  }
}

function catalogStatus(catalog, id) {
  return catalog.installation(id).status()
}

export function verifyMenuUpdateAfterQuit(fixtures, flow, session) {
  const { primaryV1, update, sibling, markerPaths, nativeSha256: pinnedNative, asarSha256: pinnedAsar } = fixtures.identities
  const normalExit = session?.normalExit ?? session?.terminal ?? session?.exit
  assert.deepEqual(normalExit, { code: 0, signal: null }, 'The installed app must exit normally through the supervisor shutdown path')
  assert.equal(flow?.deliveryMethod, 'visible-settings-review-and-install-with-exact-digest-simulated-approval')
  assert.equal(flow?.update?.attempt?.outcome, 'accepted')
  assert.equal(flow?.update?.attempt?.installationId, primaryV1.installationId)
  assert.equal(flow?.update?.attempt?.digest, update.digest)
  assert.equal(flow?.update?.attempt?.result?.selectedId, primaryV1.installationId)
  assert.equal(flow?.update?.attempt?.result?.digest, update.digest)
  assert.equal(flow?.update?.attempt?.result?.enabled, false)
  assert.equal(flow?.update?.attempt?.result?.hasPrevious, true)
  assert.equal(flow?.update?.attempt?.result?.pendingDigest, null)
  assert.equal(flow?.survivorBeforeQuit?.handleId, flow?.settled?.activeSibling?.id)
  assert.equal(flow?.survivorBeforeQuit?.closeCount, 0)
  assert.deepEqual(flow.effects.commandMarkersPresent, [])
  assert.deepEqual(flow.effects.extensionChildren, [])
  assert.equal(flow.effects.clickCallbacks, 0)
  assert.equal(flow.effects.trackingCallbacks, 0)
  assert.equal(flow.effects.nativeMenuOpened, false)
  assert.equal(flow.effects.nativeDialogShown, false)

  const quitPath = join(fixtures.fixture, 'menu-update-quit-arm.json')
  assert.ok(existsSync(quitPath))
  assert.equal(lstatSync(quitPath).isSymbolicLink(), false)
  const quitArm = JSON.parse(readFileSync(quitPath, 'utf8'))
  assert.equal(quitArm.schema, 'installed-menu-update-quit-arm/v1')
  assert.equal(quitArm.source, 'supervisor-default-shutdown')
  assert.equal(quitArm.nonce, fixtures.nonce)
  assert.deepEqual(quitArm, flow.quitObservationArm)
  const sessionActors = Array.isArray(session.actors) ? session.actors : []
  const sessionPid = session.rootPid ?? session.pid ?? session.process?.pid ?? session.child?.pid
  assert.ok(sessionPid === quitArm.process.pid || sessionActors.some(actor => actor.pid === quitArm.process.pid),
    'The observed Main PID is absent from the supervisor session')
  const mainActor = sessionActors.find(actor => actor.pid === quitArm.process.pid)
  if (mainActor?.executable) assert.equal(mainActor.executable, quitArm.process.executable)

  const receiptNames = readdirSync(fixtures.fixture).filter(name => /^menu-native-close-\d{2}-\d{2}\.json$/u.test(name)).sort()
  assert.equal(receiptNames.length, 3, 'Expected the two old handles to close during approval and the restored sibling handle on shutdown')
  const receipts = receiptNames.map(file => {
    const path = join(fixtures.fixture, file)
    const stat = lstatSync(path)
    assert.ok(stat.isFile())
    assert.equal(stat.isSymbolicLink(), false)
    assert.equal(stat.mode & 0o777, 0o600)
    const receipt = JSON.parse(readFileSync(path, 'utf8'))
    assert.equal(receipt.schema, 'installed-menu-native-close/v1')
    assert.equal(receipt.nonce, fixtures.nonce)
    assert.equal(receipt.package.asarSha256, pinnedAsar)
    assert.equal(receipt.package.nativeSha256, pinnedNative)
    assert.equal(receipt.process.pid, quitArm.process.pid)
    assert.equal(receipt.process.executable, quitArm.process.executable)
    assert.equal(receipt.policy.mockKeychainIsFirstArgument, true)
    assert.equal(receipt.policy.homePreserved, true)
    assert.equal(receipt.policy.inactiveVisualProof, true)
    assert.equal(receipt.policy.denyEffects, true)
    assert.equal(receipt.close.returnedNormally, true)
    return { file, receipt }
  })
  const primaryClose = receipts.filter(({ receipt }) => receipt.handleId === flow.initial.primaryHandle.id)
  assert.equal(primaryClose.length, 1)
  assert.ok(primaryClose[0].receipt.visibleTitles.includes(primaryV1.title))
  assert.equal(primaryClose[0].receipt.mutation?.action, 'approve')
  assert.equal(primaryClose[0].receipt.mutation?.installationId, primaryV1.installationId)
  assert.equal(primaryClose[0].receipt.mutation?.digest, update.digest)
  assert.equal(primaryClose[0].receipt.close.mutationStatus, 'pending')
  assert.ok(primaryClose[0].receipt.close.completedAt <= flow.update.attempt.completedAt)

  const oldSibling = receipts.filter(({ receipt }) => receipt.handleId === flow.initial.siblingHandle.id)
  assert.equal(oldSibling.length, 1)
  assert.ok(oldSibling[0].receipt.visibleTitles.includes(sibling.title))
  assert.equal(oldSibling[0].receipt.mutation?.action, 'approve')
  assert.equal(oldSibling[0].receipt.mutation?.digest, update.digest)
  assert.equal(oldSibling[0].receipt.close.mutationStatus, 'pending')
  assert.ok(oldSibling[0].receipt.close.completedAt <= flow.update.attempt.completedAt)

  const activeSiblingReceipts = receipts.filter(({ receipt }) => receipt.handleId === flow.survivorBeforeQuit.handleId)
  assert.equal(activeSiblingReceipts.length, 1, 'The active sibling handle must close exactly once during normal shutdown')
  const activeSiblingReceipt = activeSiblingReceipts[0].receipt
  assert.ok(activeSiblingReceipt.visibleTitles.includes(sibling.title))
  assert.equal(activeSiblingReceipt.mutation, null)
  assert.equal(activeSiblingReceipt.close.phase, 'driver-normal-quit-teardown-armed')
  assert.equal(activeSiblingReceipt.close.quitObservationArmedAt, quitArm.armedAt)
  assert.equal(activeSiblingReceipt.close.beforeQuitEventCount, 0)
  const beforeQuitPath = join(fixtures.fixture, 'menu-update-before-quit.json')
  assert.ok(existsSync(beforeQuitPath))
  assert.equal(lstatSync(beforeQuitPath).isSymbolicLink(), false)
  const beforeQuit = JSON.parse(readFileSync(beforeQuitPath, 'utf8'))
  assert.equal(beforeQuit.schema, 'installed-menu-update-before-quit/v1')
  assert.equal(beforeQuit.nonce, fixtures.nonce)
  assert.equal(beforeQuit.process.pid, quitArm.process.pid)
  assert.equal(beforeQuit.process.executable, quitArm.process.executable)
  assert.equal(beforeQuit.quitObservationArmed?.armedAt, quitArm.armedAt)
  assert.ok(beforeQuit.observed.at >= activeSiblingReceipt.close.completedAt)
  assert.deepEqual(beforeQuit.receiptErrors, [])
  assert.ok(beforeQuit.handles.some(handle => handle.id === flow.survivorBeforeQuit.handleId
    && handle.closes.length === 1 && handle.closes[0].returnedNormally === true))
  for (const marker of markerPaths) assert.equal(existsSync(marker), false)
  return {
    schema: 'installed-menu-update-and-shutdown-proof/v1',
    appExit: normalExit,
    package: { asarSha256: pinnedAsar, nativeSha256: pinnedNative },
    update: {
      installationId: primaryV1.installationId, previousDigest: primaryV1.digest, digest: update.digest,
      installed: true, enabled: false, previousRecoverable: true, pendingCleared: true,
      oldPrimaryNativeHandleClosedBeforeApprovalResolved: true, primaryHandleRestored: false,
    },
    sibling: { installationId: sibling.installationId, digest: sibling.digest, title: sibling.title,
      activeHandleId: flow.survivorBeforeQuit.handleId, restoredAfterUpdate: true, closedOnceDuringNormalShutdown: true },
    nativeCloseReceipts: receipts.map(({ file, receipt }) => ({ file, handleId: receipt.handleId,
      title: receipt.visibleTitles.at(-1), phase: receipt.close.phase, action: receipt.close.mutationAction, closeCount: 1 })),
    quitObservationArm: quitArm,
    beforeQuit,
    effects: flow.effects,
  }
}
