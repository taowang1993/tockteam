import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { UserRaycastInstallCatalog } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-release-prep/build-canonical-0a3fbf12/source-export-cow/src/user-raycast-catalog.ts'
import { validMenuIcon } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-release-prep/build-canonical-0a3fbf12/source-export-cow/src/user-raycast-menu.ts'

const primaryExtensionId = 'tockteam-menu-remove-primary'
const siblingExtensionId = 'tockteam-menu-quit-sibling'
const commandName = 'show'
const primaryTitle = 'Saved Menu Removal Primary'
const siblingTitle = 'Saved Menu Quit Sibling'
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
export async function prepareMenuRemovalProof(fixture, userData) {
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
  const legacyRoot = join(userData, 'launcher/user-raycast-install')
  const catalogRoot = join(userData, 'launcher/user-raycast-catalog')
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  const seed = async (id, title) => {
    const extensionRoot = join(fixture, id)
    mkdirSync(extensionRoot, { mode: 0o700 })
    const markerPath = join(fixture, id + '.COMMAND_EXECUTED.marker')
    assert.equal(existsSync(markerPath), false)
    const manifestBytes = Buffer.from(JSON.stringify({
      name: id,
      title,
      version: '1.0.0',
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
    const candidate = await catalog.prepare(extensionRoot, commandName)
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
      type: 'root',
      props: {},
      children: [{
        type: 'raycast-menu-bar',
        props: { title, tooltip: 'Disposable native menu retirement fixture', icon: '' },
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
    assert.equal(existsSync(markerPath), false)
    return Object.freeze({
      installationId: selected.id,
      extensionId: id,
      command: commandName,
      digest: candidate.digest,
      title,
      mode: candidate.mode,
      fixtureRoot: extensionRoot,
      fixtureFiles: Object.freeze([
        { path: 'package.json', bytes: manifestBytes.length, sha256: sha256(manifestBytes) },
        { path: 'show.js', bytes: commandBytes.length, sha256: sha256(commandBytes) },
        { path: 'icon.png', bytes: iconBytes.length, sha256: sha256(iconBytes) },
      ]),
      menuRecordCount: snapshot.records.length,
      savedButtonTitle: snapshot.records[0].button.title,
      markerPath,
    })
  }
  const primary = await seed(primaryExtensionId, primaryTitle)
  const sibling = await seed(siblingExtensionId, siblingTitle)
  await catalog.select(primary.installationId, primary.digest)
  assert.equal(catalog.selected().id, primary.installationId)
  assert.equal(catalog.savedMenuSnapshot(primary.installationId)?.records[0]?.button?.title, primaryTitle)
  assert.equal(catalog.savedMenuSnapshot(sibling.installationId)?.records[0]?.button?.title, siblingTitle)

  const nonce = randomBytes(24).toString('hex')
  const identities = Object.freeze({
    primary,
    sibling,
    markerPaths: Object.freeze([primary.markerPath, sibling.markerPath]),
    nativeSha256,
    asarSha256,
  })
  return { fixture, userData, catalog, identities, nonce, startupArgs: [] }
}

// Injected only into the authenticated installed app's pre-entry Main context.
function armMenuRetirementInstrumentation(electron, scope) {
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
  assert.ok(process.argv.includes('--tockteam-launcher-packaged-smoke'))
  assert.ok(process.argv.includes('--tockteam-launcher-installed-first-use-smoke'))
  assert.ok(process.argv.includes('--user-data-dir=' + scope.userData))
  assert.ok(!process.argv.includes('--toggle'))
  assert.equal(process.env.HOME, scope.home)
  assert.equal(process.env.TOCKTEAM_PACKAGED_SMOKE, '1')
  assert.equal(process.env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF, '1')
  assert.equal(process.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF, '1')
  assert.match(process.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE ?? '', /^[a-f0-9]{64}$/u)

  const { app, BrowserWindow, ipcMain } = electron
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
  const digest = path => crypto.createHash('sha256').update(rawFs.readFileSync(path)).digest('hex')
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
      useMockKeychain: process.argv.indexOf('--use-mock-keychain') > 0,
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
    mutation: { registrationInstalled: false, requestCount: 0, attempts: [] },
    activeMutation: null,
    beforeQuitEvents: [],
    quitObservationArmed: null,
    receiptErrors: [],
    phase: 'pre-entry',
  }
  const key = Symbol.for('tockteam.menu-retirement-lifecycle.' + scope.nonce)
  Object.defineProperty(globalThis, key, { value: state, configurable: false, enumerable: false, writable: false })

  app.on('before-quit', event => {
    const observed = {
      index: state.beforeQuitEvents.length + 1,
      at: Date.now(),
      defaultPreventedAtObservation: event.defaultPrevented === true,
    }
    state.beforeQuitEvents.push(observed)
    state.phase = 'normal-app-before-quit-event-' + observed.index
    const receipt = {
      schema: 'installed-menu-before-quit-observation/v1',
      nonce: scope.nonce,
      observed,
      quitObservationArmed: state.quitObservationArmed,
      beforeQuitEvents: state.beforeQuitEvents,
      handles: state.handles.map(handle => ({
        id: handle.id,
        titles: handle.updates.map(update => update.title),
        closes: handle.closes,
      })),
      package: { asar: scope.asar, asarSha256: scope.asarSha256, nativePath: scope.nativePath, nativeSha256: scope.nativeSha256 },
      process: { pid: process.pid, executable: process.execPath, userData: scope.userData },
      policy: state.policy,
    }
    try {
      rawFs.writeFileSync(path.join(scope.fixture, 'menu-before-quit-observation.json'),
        Buffer.from(JSON.stringify(receipt, null, 2) + '\n'), { mode: 0o600, flag: 'wx' })
    } catch (error) {
      state.receiptErrors.push('before-quit-event:' + String(error).slice(0, 512))
    }
  })
  state.armNormalQuitObservation = () => {
    assert.equal(state.quitObservationArmed, null, 'The test driver may arm normal quit observation only once')
    const receipt = {
      schema: 'installed-menu-normal-quit-arm/v1',
      nonce: scope.nonce,
      source: 'supervisor-default-shutdown',
      armedAt: Date.now(),
      process: { pid: process.pid, executable: process.execPath },
      package: { asar: scope.asar, asarSha256: scope.asarSha256, nativePath: scope.nativePath, nativeSha256: scope.nativeSha256 },
    }
    const bytes = Buffer.from(JSON.stringify(receipt, null, 2) + '\n')
    try {
      rawFs.writeFileSync(path.join(scope.fixture, 'menu-normal-quit-arm.json'), bytes, { mode: 0o600, flag: 'wx' })
    } catch (error) {
      state.receiptErrors.push('quit-arm:' + String(error).slice(0, 512))
      throw error
    }
    state.quitObservationArmed = receipt
    state.phase = 'driver-normal-quit-teardown-armed'
    return receipt
  }

  const registration = Object.getOwnPropertyDescriptor(ipcMain, 'handle')
  const register = ipcMain.handle
  assert.equal(typeof register, 'function')
  const restoreHandle = () => {
    if (registration) Object.defineProperty(ipcMain, 'handle', registration)
    else delete ipcMain.handle
  }
  ipcMain.handle = function (channel, handler) {
    if (channel !== 'user-raycast:mutate') return Reflect.apply(register, this, [channel, handler])
    restoreHandle()
    assert.equal(state.mutation.registrationInstalled, false)
    state.mutation.registrationInstalled = true
    return Reflect.apply(register, this, [channel, async function (event, request, ...extra) {
      if (request?.action !== 'remove') return Reflect.apply(handler, this, [event, request, ...extra])
      assert.equal(extra.length, 0)
      assert.equal(Object.keys(request).sort().join(','), 'action,digest,id')
      assert.equal(request.id, scope.primaryInstallationId)
      assert.equal(request.digest, scope.primaryDigest)
      assert.equal(event.senderFrame, event.sender.mainFrame)
      const parent = BrowserWindow.fromWebContents(event.sender)
      assert.ok(app.isPackaged && app.isReady())
      assert.equal(app.getAppPath(), scope.asar)
      assert.equal(app.getPath('userData'), scope.userData)
      assert.ok(parent && !parent.isDestroyed())
      assert.equal(parent.isFocusable(), false)
      assert.equal(parent.isFocused(), false)
      assert.equal(event.sender.getURL(), launcherUrl)
      const attempt = {
        index: state.mutation.attempts.length + 1,
        action: request.action,
        installationId: request.id,
        digest: request.digest,
        status: 'pending',
        startedAt: Date.now(),
        owner: { windowId: parent.id, contentsId: event.sender.id, url: event.sender.getURL() },
      }
      state.mutation.attempts.push(attempt)
      state.mutation.requestCount += 1
      state.activeMutation = attempt
      state.phase = 'remove-request-pending'
      try {
        const result = await Reflect.apply(handler, this, [event, request, ...extra])
        attempt.status = 'fulfilled'
        attempt.completedAt = Date.now()
        const installations = Array.isArray(result?.installations) ? result.installations : []
        const primary = installations.find(entry => entry.id === scope.primaryInstallationId)
        const sibling = installations.find(entry => entry.id === scope.siblingInstallationId)
        attempt.result = {
          selectedId: result.selectedId,
          digest: result.digest,
          installed: result.installed,
          enabled: result.enabled,
          primaryStillInstalled: primary?.installed === true,
          sibling: sibling ? { id: sibling.id, digest: sibling.digest, installed: sibling.installed, enabled: sibling.enabled } : null,
        }
        assert.notEqual(primary?.installed, true, 'The removed primary installation is still installed in Settings state')
        assert.ok(sibling, 'The still-installed sibling is missing from Settings state')
        assert.equal(sibling.id, scope.siblingInstallationId)
        assert.equal(sibling.digest, scope.siblingDigest)
        assert.equal(sibling.installed, true)
        assert.equal(sibling.enabled, true)
        return result
      } catch (error) {
        attempt.status = 'rejected'
        attempt.completedAt = Date.now()
        attempt.error = String(error).slice(0, 512)
        throw error
      } finally {
        state.activeMutation = null
        state.phase = 'after-remove-request'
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
            const mutation = state.activeMutation
            const closeRecord = {
              startedAt: before,
              phase: state.phase,
              mutationAction: mutation?.action ?? null,
              mutationStatus: mutation?.status ?? null,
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

export function menuRemovalBeforeEntry(fixtures, { executable, asar }) {
  const nativePath = join(asar + '.unpacked', 'dist/user-raycast/menu-native.node')
  const { primary, sibling } = fixtures.identities
  const scope = {
    executable,
    asar,
    nativePath,
    asarSha256,
    nativeSha256,
    fixture: fixtures.fixture,
    userData: fixtures.userData,
    home: process.env.HOME,
    nonce: fixtures.nonce,
    primaryInstallationId: primary.installationId,
    primaryDigest: primary.digest,
    siblingInstallationId: sibling.installationId,
    siblingDigest: sibling.digest,
  }
  return '(' + armMenuRetirementInstrumentation.toString() + ')(electron,' + JSON.stringify(scope) + ');'
}

export async function readMenuRetirementObserver(nonce) {
  const state = globalThis[Symbol.for('tockteam.menu-retirement-lifecycle.' + nonce)]
  const envelope = { succeeded: true, pid: process.pid, executable: process.execPath }
  if (!state) return { ...envelope, ready: false, observer: null }
  return { ...envelope, ready: true, observer: JSON.parse(JSON.stringify(state)) }
}
export async function setMenuRetirementPhase(nonce, phase) {
  const state = globalThis[Symbol.for('tockteam.menu-retirement-lifecycle.' + nonce)]
  if (!state) throw new Error('The private installed-menu observer is not ready')
  state.phase = phase
  return { succeeded: true, pid: process.pid, executable: process.execPath, ready: true, phase }
}
export async function armMenuNormalQuitObservation(nonce) {
  const state = globalThis[Symbol.for('tockteam.menu-retirement-lifecycle.' + nonce)]
  if (!state || typeof state.armNormalQuitObservation !== 'function') throw new Error('The private installed-menu quit observer is not ready')
  const receipt = state.armNormalQuitObservation()
  return { succeeded: true, pid: process.pid, executable: process.execPath, ready: true, receipt }
}
function summarizedMenuState(snapshot) {
  if (!snapshot) return null
  return {
    extensionId: snapshot.candidate.extensionId,
    digest: snapshot.candidate.digest,
    enabled: snapshot.enabled,
    records: snapshot.records.map(record => ({
      command: record.command,
      digest: record.digest,
      title: record.button?.title ?? null,
    })),
  }
}

function persistMenuRemovalObservation(fixtures, fileName, phase, observer) {
  assert.ok([
    'menu-removal-cold-observation.json',
    'menu-removal-after-remove-observation.json',
    'menu-removal-after-remove-terminal-observation.json',
    'menu-removal-after-remove-settled-observation.json',
    'menu-survivor-active-before-quit.json',
  ].includes(fileName), 'Menu retirement evidence file name is not allowlisted')
  const path = join(fixtures.fixture, fileName)
  const bytes = Buffer.from(JSON.stringify({
    schema: 'installed-menu-retirement-observation/v1',
    phase,
    capturedAt: new Date().toISOString(),
    observer,
  }, null, 2) + '\n')
  assert.ok(bytes.length <= 256 * 1024, 'Menu retirement observation exceeded the private evidence size limit')
  writeFileSync(path, bytes, { mode: 0o600, flag: 'wx' })
  return { file: fileName, bytes: bytes.length, sha256: sha256(bytes) }
}

export async function waitForRemoveAttemptTerminal({
  readMain, primary, sibling, initialAttemptIndex, signal,
  timeoutMs = 15000, pollIntervalMs = 100,
  now = Date.now, sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds)),
}) {
  assert.equal(typeof readMain, 'function')
  assert.ok(Number.isSafeInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= 60000)
  assert.ok(Number.isSafeInteger(pollIntervalMs) && pollIntervalMs >= 0 && pollIntervalMs <= 1000)
  let expectedIndex = initialAttemptIndex
  let pollCount = 0
  const deadline = now() + timeoutMs
  while (true) {
    signal?.throwIfAborted()
    const observer = await readMain('menu-remove-terminal-poll-' + (++pollCount))
    const attempts = Array.isArray(observer?.mutation?.attempts) ? observer.mutation.attempts : []
    assert.ok(attempts.length <= 1, 'The owned Settings action produced multiple Main remove attempts')
    if (attempts.length === 1) {
      const attempt = attempts[0]
      assert.equal(attempt.action, 'remove')
      assert.equal(attempt.installationId, primary.installationId)
      assert.equal(attempt.digest, primary.digest)
      if (expectedIndex === undefined) expectedIndex = attempt.index
      assert.equal(attempt.index, expectedIndex, 'The Main remove attempt identity changed while waiting')
      if (attempt.status === 'fulfilled' || attempt.status === 'rejected') {
        assert.ok(Number.isFinite(attempt.completedAt), 'Terminal Main remove attempt is missing completion time')
        if (attempt.status === 'fulfilled') {
          assert.equal(attempt.result?.primaryStillInstalled, false)
          assert.deepEqual(attempt.result?.sibling, {
            id: sibling.installationId,
            digest: sibling.digest,
            installed: true,
            enabled: true,
          })
        }
        return { observer, attempt, pollCount }
      }
      assert.equal(attempt.status, 'pending', 'The Main remove attempt entered an unknown status')
    }
    if (now() >= deadline) break
    await sleep(pollIntervalMs)
  }
  throw new Error('Timed out after ' + timeoutMs + ' ms waiting for the owned Main remove attempt to become fulfilled or rejected')
}

function handlesNamed(observer, title) {
  return (observer?.handles ?? []).filter(handle => handle.updates?.some(update => update.title === title))
}

function activeMenuHandle(observer, title) {
  const matches = handlesNamed(observer, title).filter(handle => handle.closes?.length === 0)
  assert.equal(matches.length, 1, 'Expected exactly one active native handle for ' + title)
  return matches[0]
}

export async function runMenuRemovalProof(page, {
  fixtures, phase, shot, activeChildren, evaluateMain, signal,
}) {
  const { primary, sibling, markerPaths, nativeSha256: pinnedNative, asarSha256: pinnedAsar } = fixtures.identities
  const observations = []
  const readMain = async name => {
    const reply = await evaluateMain(readMenuRetirementObserver, [fixtures.nonce], name)
    return reply.ready ? reply.observer : { ready: false }
  }
  const waitForTwoNativeHandles = async () => {
    const deadline = Date.now() + 15000
    let latest
    do {
      signal?.throwIfAborted()
      latest = await readMain('menu-retirement-native-ready')
      if (latest.nativeModule?.loadCount === 1
        && latest.nativeModule.createCalls?.length === 2
        && latest.handles?.length === 2
        && handlesNamed(latest, primary.title).length === 1
        && handlesNamed(latest, sibling.title).length === 1
        && latest.handles.every(handle => handle.updates?.some(update => update.placeholder === true))) return latest
      await new Promise(resolve => setTimeout(resolve, 100))
    } while (Date.now() < deadline)
    throw new Error('Both saved test menus did not restore exactly one native handle before the deadline: ' + JSON.stringify(latest))
  }
  const waitForRestoredSibling = async (primaryHandleId, timeoutMs = 15000) => {
    const deadline = Date.now() + timeoutMs
    let latest
    do {
      signal?.throwIfAborted()
      latest = await readMain('menu-remove-survivor-restore-poll')
      const primaryHandles = handlesNamed(latest, primary.title)
      const siblings = handlesNamed(latest, sibling.title)
      const active = siblings.filter(handle => handle.closes?.length === 0)
      const attempts = latest.mutation?.attempts ?? []
      if (attempts.length === 1
        && attempts[0].status === 'fulfilled'
        && primaryHandles.length === 1
        && primaryHandles[0].id === primaryHandleId
        && primaryHandles[0].closes?.length === 1
        && active.length === 1
        && siblings.length <= 2) return { observer: latest, activeSibling: active[0] }
      await new Promise(resolve => setTimeout(resolve, 100))
    } while (Date.now() < deadline)
    throw new Error('The installed sibling menu did not settle to one active native handle after removal: ' + JSON.stringify(latest))
  }

  for (const marker of markerPaths) assert.equal(existsSync(marker), false)
  assert.deepEqual(activeChildren(), [], 'Saved menus must restore without starting extension code')
  const initialMain = await waitForTwoNativeHandles()
  observations.push(persistMenuRemovalObservation(fixtures, 'menu-removal-cold-observation.json', 'two-saved-handles-restored-before-remove', initialMain))
  const initialPrimary = handlesNamed(initialMain, primary.title)[0]
  const initialSibling = handlesNamed(initialMain, sibling.title)[0]
  assert.equal(initialPrimary.updates[0].title, primary.title)
  assert.equal(initialSibling.updates[0].title, sibling.title)
  assert.equal(initialPrimary.closes.length, 0)
  assert.equal(initialSibling.closes.length, 0)
  assert.deepEqual(initialMain.callbacks, { click: 0, tracking: 0 })
  assert.equal(initialMain.policy.mockKeychainIsFirstArgument, true)
  assert.equal(initialMain.policy.homePreserved, true)
  assert.equal(initialMain.policy.inactiveVisualProof, true)
  assert.equal(initialMain.policy.denyEffects, true)
  assert.equal(initialMain.policy.noToggle, true)
  assert.deepEqual(initialMain.mutation.attempts, [])
  assert.deepEqual(initialMain.beforeQuitEvents, [])
  phase('two-saved-menu-handles-restored-before-remove')
  await shot('saved-menu-before-remove.png')

  phase('open-local-extension-settings-before-remove')
  const localExtensions = page.locator('#launcher-local-extensions')
  await localExtensions.waitFor({ state: 'visible', timeout: 10000 })
  await localExtensions.click()
  const settings = page.locator('[aria-label="Raycast-Compatible Extensions"][data-user-raycast]')
  await settings.waitFor({ state: 'visible', timeout: 10000 })
  const uiCheck = await page.evaluate(async expected => {
    const state = await window.tockteamLauncher.userRaycastState()
    const region = document.querySelector('section[aria-label="Raycast-Compatible Extensions"][data-user-raycast]')
    const buttons = region
      ? [...region.querySelectorAll('button')]
        .filter(button => button.textContent?.trim() === 'Remove Extension'
          && !button.disabled && button.getClientRects().length > 0)
      : []
    return {
      state: {
        selectedId: state.selectedId,
        digest: state.digest,
        installed: state.installed,
        enabled: state.enabled,
        mode: state.mode,
        installations: (state.installations ?? []).map(entry => ({ id: entry.id, digest: entry.digest, installed: entry.installed, enabled: entry.enabled })),
      },
      visibleRemoveButtonCount: buttons.length,
    }
  }, { primary, sibling })
  assert.deepEqual({
    selectedId: uiCheck.state.selectedId,
    digest: uiCheck.state.digest,
    installed: uiCheck.state.installed,
    enabled: uiCheck.state.enabled,
    mode: uiCheck.state.mode,
  }, {
    selectedId: primary.installationId,
    digest: primary.digest,
    installed: true,
    enabled: true,
    mode: 'menu-bar',
  })
  assert.ok(uiCheck.state.installations.some(entry => entry.id === primary.installationId && entry.digest === primary.digest && entry.installed && entry.enabled))
  assert.ok(uiCheck.state.installations.some(entry => entry.id === sibling.installationId && entry.digest === sibling.digest && entry.installed && entry.enabled))
  assert.equal(uiCheck.visibleRemoveButtonCount, 1, 'Settings must expose one visible Remove Extension button for the selected primary fixture')
  phase('arm-settings-remove-confirmation')
  await evaluateMain(setMenuRetirementPhase, [fixtures.nonce, 'settings-remove-confirmation'], 'menu-remove-confirmation-ready')
  await settings.getByRole('button', { name: 'Remove Extension', exact: true }).click()
  const confirmRemove = settings.getByRole('button', { name: 'Confirm Remove', exact: true })
  await confirmRemove.waitFor({ state: 'visible', timeout: 10000 })
  await evaluateMain(setMenuRetirementPhase, [fixtures.nonce, 'settings-confirm-remove-delivery'], 'menu-remove-delivery-ready')
  await confirmRemove.click()
  await page.waitForFunction(expected => window.tockteamLauncher.userRaycastState().then(state => {
    const primary = (state.installations ?? []).find(entry => entry.id === expected.primary.installationId)
    const sibling = (state.installations ?? []).find(entry => entry.id === expected.sibling.installationId)
    return (!primary || primary.installed !== true)
      && sibling?.digest === expected.sibling.digest && sibling.installed === true && sibling.enabled === true
  }), { primary, sibling }, { timeout: 15000 })

  const earlyMain = await readMain('menu-removal-after-renderer-state-change')
  const earlyAttempts = Array.isArray(earlyMain.mutation?.attempts) ? earlyMain.mutation.attempts : []
  const earlyPhase = earlyAttempts.length === 0
    ? 'renderer-removed-main-attempt-not-yet-visible'
    : earlyAttempts.length === 1
      ? 'renderer-removed-main-attempt-' + earlyAttempts[0].status
      : 'renderer-removed-main-attempt-multiplicity-' + earlyAttempts.length
  observations.push(persistMenuRemovalObservation(fixtures, 'menu-removal-after-remove-observation.json', earlyPhase, earlyMain))
  assert.ok(earlyAttempts.length <= 1, 'The owned Settings action produced multiple Main remove attempts')
  if (earlyAttempts.length === 1) {
    assert.equal(earlyAttempts[0].action, 'remove')
    assert.equal(earlyAttempts[0].installationId, primary.installationId)
    assert.equal(earlyAttempts[0].digest, primary.digest)
  }

  const terminalWait = await waitForRemoveAttemptTerminal({
    readMain,
    primary,
    sibling,
    initialAttemptIndex: earlyAttempts[0]?.index,
    signal,
  })
  const mutationMain = terminalWait.observer
  const attempt = terminalWait.attempt
  observations.push(persistMenuRemovalObservation(fixtures, 'menu-removal-after-remove-terminal-observation.json',
    'main-remove-attempt-terminal-' + attempt.status, mutationMain))
  if (attempt.status === 'rejected') throw new Error('The ordinary Settings Remove Extension request was rejected: ' + String(attempt.error ?? 'no error text'))
  assert.equal(mutationMain.mutation.registrationInstalled, true)
  assert.equal(mutationMain.mutation.attempts.length, 1)
  assert.equal(attempt.action, 'remove')
  assert.equal(attempt.installationId, primary.installationId)
  assert.equal(attempt.digest, primary.digest)
  assert.equal(attempt.status, 'fulfilled')
  assert.equal(attempt.result.primaryStillInstalled, false)
  assert.deepEqual(attempt.result.sibling, {
    id: sibling.installationId,
    digest: sibling.digest,
    installed: true,
    enabled: true,
  })

  const primaryHandlesAtTerminal = handlesNamed(mutationMain, primary.title)
  assert.equal(primaryHandlesAtTerminal.length, 1)
  assert.equal(primaryHandlesAtTerminal[0].id, initialPrimary.id)
  assert.equal(primaryHandlesAtTerminal[0].closes.length, 1)
  const primaryClose = primaryHandlesAtTerminal[0].closes[0]
  assert.equal(primaryClose.mutationAction, 'remove')
  assert.equal(primaryClose.mutationInstallationId, primary.installationId)
  assert.equal(primaryClose.mutationDigest, primary.digest)
  assert.equal(primaryClose.mutationStatus, 'pending')
  assert.ok(primaryClose.completedAt <= attempt.completedAt, 'The primary native handle must close before the Remove Extension request resolves')
  const restored = await waitForRestoredSibling(initialPrimary.id)
  const settledAfterRemoval = restored.observer
  const siblingHandles = handlesNamed(settledAfterRemoval, sibling.title)
  const oldSibling = siblingHandles.find(handle => handle.id === initialSibling.id)
  assert.ok(oldSibling, 'The initial sibling native handle disappeared from the observer history')
  assert.ok(oldSibling.closes.length <= 1)
  if (oldSibling.closes.length === 1) {
    assert.equal(oldSibling.closes[0].mutationAction, 'remove')
    assert.equal(oldSibling.closes[0].mutationInstallationId, primary.installationId)
    assert.equal(oldSibling.closes[0].mutationStatus, 'pending')
    assert.ok(siblingHandles.some(handle => handle.id !== oldSibling.id && handle.closes.length === 0),
      'A closed sibling handle must be replaced by a fresh live handle from its surviving saved state')
  }
  const activeSibling = restored.activeSibling
  assert.ok(activeSibling.updates.length >= 1)
  assert.equal(activeSibling.closes.length, 0)
  assert.equal(settledAfterRemoval.handles.length, settledAfterRemoval.nativeModule.createCalls.length)
  assert.ok(settledAfterRemoval.handles.length >= 2 && settledAfterRemoval.handles.length <= 3)
  assert.deepEqual(settledAfterRemoval.callbacks, { click: 0, tracking: 0 })
  assert.deepEqual(mutationMain.callbacks, { click: 0, tracking: 0 })
  assert.deepEqual(activeChildren(), [])
  for (const marker of markerPaths) assert.equal(existsSync(marker), false)

  await new Promise(resolve => setTimeout(resolve, 750))
  const settledMain = await readMain('menu-removal-after-restore-quiescence')
  observations.push(persistMenuRemovalObservation(fixtures, 'menu-removal-after-remove-settled-observation.json', 'surviving-sibling-restored-and-quiescent', settledMain))
  assert.equal(settledMain.mutation.attempts.length, 1)
  assert.equal(settledMain.mutation.attempts[0].status, 'fulfilled')
  assert.equal(settledMain.handles.length, settledAfterRemoval.handles.length)
  const settledPrimary = handlesNamed(settledMain, primary.title)
  assert.equal(settledPrimary.length, 1)
  assert.equal(settledPrimary[0].closes.length, 1)
  const settledSibling = activeMenuHandle(settledMain, sibling.title)
  assert.equal(settledSibling.id, activeSibling.id)
  assert.equal(settledSibling.closes.length, 0)
  assert.deepEqual(settledMain.callbacks, { click: 0, tracking: 0 })
  assert.deepEqual(activeChildren(), [])
  for (const marker of markerPaths) assert.equal(existsSync(marker), false)
  const survivorBeforeQuit = {
    handleId: settledSibling.id,
    title: sibling.title,
    installationId: sibling.installationId,
    digest: sibling.digest,
    installed: true,
    enabled: true,
    closeCount: settledSibling.closes.length,
  }
  observations.push(persistMenuRemovalObservation(fixtures, 'menu-survivor-active-before-quit.json',
    'still-installed-sibling-handle-active-before-normal-app-quit', {
      handle: settledSibling,
      installation: survivorBeforeQuit,
      primaryRemoval: attempt,
    }))
  phase('still-installed-sibling-handle-active-before-normal-app-quit')
  await shot('saved-menu-after-remove.png')
  const quitArmReply = await evaluateMain(armMenuNormalQuitObservation, [fixtures.nonce], 'menu-normal-quit-observation-arm')
  assert.equal(quitArmReply.ready, true)
  assert.equal(quitArmReply.receipt?.schema, 'installed-menu-normal-quit-arm/v1')
  assert.equal(quitArmReply.receipt?.source, 'supervisor-default-shutdown')
  assert.equal(quitArmReply.receipt?.nonce, fixtures.nonce)
  assert.equal(quitArmReply.receipt?.package?.asarSha256, pinnedAsar)
  assert.equal(quitArmReply.receipt?.package?.nativeSha256, pinnedNative)
  return {
    children: activeChildren(),
    deliveryMethod: 'visible-settings-remove-extension-and-confirm-remove',
    uiCheck,
    observations,
    terminalWait: { pollCount: terminalWait.pollCount, attemptIndex: attempt.index, status: attempt.status },
    initial: {
      nativePath: initialMain.nativeModule.path,
      nativeModule: initialMain.nativeModule,
      primaryHandle: initialPrimary,
      siblingHandle: initialSibling,
      callbacks: initialMain.callbacks,
    },
    remove: {
      request: attempt,
      primaryNativeClose: primaryClose,
      oldSiblingNativeClose: oldSibling.closes[0],
      survivorBeforeQuit,
    },
    quitObservationArm: quitArmReply.receipt,
    settled: { native: settledMain, activeSibling: settledSibling },
    effects: {
      commandMarkersPresent: markerPaths.filter(existsSync),
      extensionChildren: activeChildren(),
      clickCallbacks: settledMain.callbacks.click,
      trackingCallbacks: settledMain.callbacks.tracking,
      globalInputHooksAddedByProof: false,
      unrelatedAppsLaunched: false,
      appActivatedByProof: false,
      nativeMenuOpened: false,
    },
    sourcePins: { asarSha256: pinnedAsar, nativeSha256: pinnedNative, sourceRoot },
  }
}

export function verifyMenuAfterQuit(fixtures, flow, session) {
  const { primary, sibling, markerPaths, nativeSha256: pinnedNative, asarSha256: pinnedAsar } = fixtures.identities
  const normalExit = session?.normalExit ?? session?.terminal ?? session?.exit
  assert.deepEqual(normalExit, { code: 0, signal: null }, 'The installed app must exit normally through the driver shutdown path')
  assert.equal(flow?.deliveryMethod, 'visible-settings-remove-extension-and-confirm-remove')
  assert.equal(flow?.remove?.request?.status, 'fulfilled')
  assert.equal(flow?.remove?.request?.action, 'remove')
  assert.equal(flow?.remove?.request?.installationId, primary.installationId)
  assert.equal(flow?.remove?.request?.digest, primary.digest)
  assert.equal(flow?.remove?.survivorBeforeQuit?.handleId, flow?.settled?.activeSibling?.id)
  assert.equal(flow?.remove?.survivorBeforeQuit?.installationId, sibling.installationId)
  assert.equal(flow?.remove?.survivorBeforeQuit?.digest, sibling.digest)
  assert.equal(flow?.remove?.survivorBeforeQuit?.closeCount, 0)
  for (const marker of markerPaths) assert.equal(existsSync(marker), false)

  const quitPath = join(fixtures.fixture, 'menu-normal-quit-arm.json')
  assert.ok(existsSync(quitPath), 'The normal quit observation arm receipt is missing')
  assert.equal(lstatSync(quitPath).isSymbolicLink(), false)
  const quitArm = JSON.parse(readFileSync(quitPath, 'utf8'))
  assert.equal(quitArm.schema, 'installed-menu-normal-quit-arm/v1')
  assert.equal(quitArm.nonce, fixtures.nonce)
  assert.equal(quitArm.source, 'supervisor-default-shutdown')
  assert.equal(quitArm.package.asarSha256, pinnedAsar)
  assert.equal(quitArm.package.nativeSha256, pinnedNative)
  assert.ok(Number.isFinite(quitArm.armedAt))
  assert.deepEqual(quitArm, flow.quitObservationArm)
  const sessionActors = Array.isArray(session.actors) ? session.actors : []
  const sessionPid = session.rootPid ?? session.pid ?? session.process?.pid ?? session.child?.pid
  assert.ok(sessionPid === quitArm.process.pid || sessionActors.some(actor => actor.pid === quitArm.process.pid),
    'The observed app PID is absent from the supervisor session')

  const receiptNames = readdirSync(fixtures.fixture).filter(name => /^menu-native-close-\d{2}-\d{2}\.json$/u.test(name)).sort()
  assert.ok(receiptNames.length === 2 || receiptNames.length === 3,
    'Expected one primary close, one live sibling close, and at most one previously retired sibling close')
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
  const primaryCloseReceipts = receipts.filter(({ receipt }) => receipt.handleId === flow.initial.primaryHandle.id)
  assert.equal(primaryCloseReceipts.length, 1)
  const primaryReceipt = primaryCloseReceipts[0].receipt
  assert.ok(primaryReceipt.visibleTitles.includes(primary.title))
  assert.equal(primaryReceipt.close.mutationAction, 'remove')
  assert.equal(primaryReceipt.close.mutationInstallationId, primary.installationId)
  assert.equal(primaryReceipt.close.mutationDigest, primary.digest)
  assert.equal(primaryReceipt.close.mutationStatus, 'pending')
  assert.ok(primaryReceipt.close.completedAt <= flow.remove.request.completedAt)
  const oldSiblingId = flow.initial.siblingHandle.id
  const oldSiblingReceipts = receipts.filter(({ receipt }) => receipt.handleId === oldSiblingId)
  if (flow.remove.oldSiblingNativeClose) {
    assert.equal(oldSiblingReceipts.length, 1)
    assert.equal(oldSiblingReceipts[0].receipt.close.mutationAction, 'remove')
    assert.equal(oldSiblingReceipts[0].receipt.close.mutationInstallationId, primary.installationId)
    assert.equal(oldSiblingReceipts[0].receipt.close.mutationDigest, primary.digest)
  } else assert.equal(oldSiblingReceipts.length, 0)

  const quitSiblingReceipts = receipts.filter(({ receipt }) => receipt.handleId === flow.remove.survivorBeforeQuit.handleId)
  assert.equal(quitSiblingReceipts.length, 1, 'The active surviving sibling handle must close exactly once')
  const quitSiblingReceipt = quitSiblingReceipts[0].receipt
  assert.ok(quitSiblingReceipt.visibleTitles.includes(sibling.title))
  assert.equal(quitSiblingReceipt.mutation, null, 'The survivor close must be caused by normal shutdown, not the remove request')
  assert.equal(quitSiblingReceipt.close.mutationAction, null)
  assert.equal(quitSiblingReceipt.close.mutationStatus, null)
  assert.equal(quitSiblingReceipt.close.phase, 'driver-normal-quit-teardown-armed')
  assert.equal(quitSiblingReceipt.close.beforeQuitEventCount, 0)
  assert.equal(quitSiblingReceipt.quitObservationArmed?.source, 'supervisor-default-shutdown')
  assert.equal(quitSiblingReceipt.quitObservationArmed?.armedAt, quitArm.armedAt)
  assert.ok(quitArm.armedAt <= quitSiblingReceipt.close.startedAt)
  assert.ok(quitSiblingReceipt.close.startedAt <= quitSiblingReceipt.close.completedAt)
  assert.deepEqual(quitSiblingReceipt.beforeQuitEvents, [])
  const beforeQuitPath = join(fixtures.fixture, 'menu-before-quit-observation.json')
  assert.ok(existsSync(beforeQuitPath), 'The installed app did not emit its genuine before-quit event after teardown')
  assert.equal(lstatSync(beforeQuitPath).isSymbolicLink(), false)
  const beforeQuit = JSON.parse(readFileSync(beforeQuitPath, 'utf8'))
  assert.equal(beforeQuit.schema, 'installed-menu-before-quit-observation/v1')
  assert.equal(beforeQuit.nonce, fixtures.nonce)
  assert.equal(beforeQuit.process.pid, quitArm.process.pid)
  assert.equal(beforeQuit.process.executable, quitArm.process.executable)
  assert.equal(beforeQuit.quitObservationArmed?.armedAt, quitArm.armedAt)
  assert.equal(beforeQuit.observed.index, 1)
  assert.ok(beforeQuit.observed.at >= quitSiblingReceipt.close.completedAt)
  assert.ok(beforeQuit.handles.some(handle => handle.id === flow.remove.survivorBeforeQuit.handleId
    && handle.closes.length === 1 && handle.closes[0].returnedNormally === true))
  assert.equal(receipts.filter(({ receipt }) => receipt.handleId === flow.remove.survivorBeforeQuit.handleId).length, 1)
  assert.deepEqual(flow.effects.commandMarkersPresent, [])
  assert.deepEqual(flow.effects.extensionChildren, [])
  assert.equal(flow.effects.clickCallbacks, 0)
  assert.equal(flow.effects.trackingCallbacks, 0)
  assert.equal(flow.effects.nativeMenuOpened, false)
  return {
    schema: 'installed-menu-remove-and-normal-quit-proof/v1',
    appExit: normalExit,
    package: { asarSha256: pinnedAsar, nativeSha256: pinnedNative },
    settingsRemove: { installationId: primary.installationId, digest: primary.digest, primaryNativeHandleClosed: primaryReceipt.close.returnedNormally },
    survivingSibling: { installationId: sibling.installationId, digest: sibling.digest, activeHandleId: flow.remove.survivorBeforeQuit.handleId, closedExactlyOnceDuringOrdinaryQuit: true },
    nativeCloseReceipts: receipts.map(({ file, receipt }) => ({ file, handleId: receipt.handleId, title: receipt.visibleTitles.at(-1), phase: receipt.close.phase, action: receipt.close.mutationAction, closeCount: 1 })),
    quitObservationArm: quitArm,
    beforeQuit,
    effects: flow.effects,
  }
}
