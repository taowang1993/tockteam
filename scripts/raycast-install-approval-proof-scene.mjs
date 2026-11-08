import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { lstatSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { fingerprintMacBundle, fingerprintMacBundleFile } from './raycast-private-bundle.mjs'

const candidateTitle = 'Local Extension Approval Proof'

export async function prepareInstallApprovalProof(fixture, userData) {
  const root = dirname(fixture)
  assert.equal(dirname(userData), root)
  assert.match(root, /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u)
  for (const path of [root, fixture, userData]) {
    const stat = lstatSync(path)
    assert.equal(realpathSync(path), path)
    assert.ok(stat.isDirectory() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700)
  }
  const create = (leaf, name, title) => {
    const path = join(fixture, leaf)
    mkdirSync(path, { mode: 0o700 })
    const manifest = { name, title, author: 'First-Party Fixture', commands: [{ name: 'show', mode: 'view' }] }
    writeFileSync(join(path, 'package.json'), JSON.stringify(manifest), { mode: 0o600, flag: 'wx' })
    writeFileSync(join(path, 'show.js'), "throw Error('Approval proof commands must never execute')\n", { mode: 0o600, flag: 'wx' })
    return path
  }
  const legacyRoot = join(userData, 'launcher/user-raycast-install')
  const catalogRoot = join(userData, 'launcher/user-raycast-catalog')
  const legacy = new UserRaycastInstall(legacyRoot)
  const existing = legacy.prepare(create('existing', 'approval-existing-proof', 'Existing Fixture'), 'show')
  legacy.approve(existing.digest)
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  const candidate = await catalog.prepare(create('pending', 'approval-pending-proof', candidateTitle), 'show')
  const pendingPath = join(catalogRoot, 'pending.v1.json')
  const identity = {
    existingDigest: existing.digest, pendingDigest: candidate.digest, pendingExtension: candidate.extensionId,
    fixtureSeal: fingerprintMacBundle(fixture), legacySeal: fingerprintMacBundle(legacyRoot), pendingReceipt: fingerprintMacBundleFile(pendingPath),
  }
  assert.equal(candidate.title, candidateTitle)
  assert.equal(catalog.selected().id, 'legacy')
  assert.equal(catalog.pending()?.digest, identity.pendingDigest)
  return { fixture, userData, legacyRoot, catalog, pendingPath, identity, nonce: randomBytes(24).toString('hex'), startupArgs: [] }
}

// This runs before entry in the already authenticated inspector of the owned app.
function armInstallApprovalDialog(electron, scope) {
  const assert = process.getBuiltinModule('node:assert/strict')
  assert.equal(process.platform, 'darwin')
  assert.equal(process.type, 'browser')
  assert.equal(process.connected, true)
  assert.equal(process.execPath, scope.executable)
  assert.ok(process.argv.includes('--use-mock-keychain') && process.argv.includes('--user-data-dir=' + scope.userData))
  assert.equal(process.env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF, '1')
  assert.equal(process.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF, '1')
  assert.match(scope.nonce, /^[a-f0-9]{48}$/u)
  assert.match(scope.digest, /^[a-f0-9]{64}$/u)
  const { app, BrowserWindow, dialog, ipcMain } = electron
  const { pathToFileURL } = process.getBuiltinModule('node:url')
  const launcherUrl = pathToFileURL(scope.asar + '/dist/launcher.html').href
  const key = Symbol.for('tockteam.install-approval-proof.' + scope.nonce)
  const requests = []
  const registration = Object.getOwnPropertyDescriptor(ipcMain, 'handle')
  const register = ipcMain.handle
  assert.equal(typeof register, 'function')
  const checkOwner = contents => {
    assert.ok(app.isPackaged && app.isReady())
    assert.equal(app.getAppPath(), scope.asar)
    assert.equal(app.getPath('userData'), scope.userData)
    assert.ok(!contents.isDestroyed())
    assert.equal(contents.getURL(), launcherUrl)
    const parent = BrowserWindow.fromWebContents(contents)
    assert.ok(parent && !parent.isDestroyed() && !parent.isFocusable() && !parent.isFocused())
    return parent
  }
  ipcMain.handle = function (channel, handler) {
    if (channel !== 'user-raycast:approve') return Reflect.apply(register, this, [channel, handler])
    if (registration) Object.defineProperty(ipcMain, 'handle', registration)
    else delete ipcMain.handle
    return Reflect.apply(register, this, [channel, async (event, request, ...extra) => {
      assert.equal(extra.length, 0)
      assert.deepEqual(Object.keys(request), ['digest'])
      assert.equal(request.digest, scope.digest)
      assert.equal(event.senderFrame, event.sender.mainFrame)
      const parent = checkOwner(event.sender)
      assert.ok(requests.length < 2 && (!requests.length || requests[0].record.outcome === 'rejected'))
      const entry = { contents: event.sender, frame: event.senderFrame, parent,
        record: { windowId: parent.id, contentsId: event.sender.id, outcome: 'pending', navigations: [] } }
      requests.push(entry)
      try {
        const result = await handler(event, request, ...extra)
        entry.record.outcome = 'accepted'
        entry.record.resultDigest = result.digest
        return result
      } catch (error) {
        entry.record.outcome = 'rejected'
        entry.record.retiredApproval = error?.message === 'Extension approval was canceled or changed'
        throw error
      } finally { entry.detach?.() }
    }])
  }
  dialog.showMessageBox = (parent, options) => {
    const entry = requests.at(-1)
    assert.ok(entry && entry.record.outcome === 'pending' && !entry.decision)
    assert.equal(parent, entry.parent)
    assert.equal(checkOwner(entry.contents), parent)
    assert.equal(options.title, 'Approve a Local Extension')
    assert.equal(options.type, 'warning')
    assert.deepEqual(options.buttons, ['Approve and Install', 'Cancel'])
    assert.equal(options.defaultId, 1)
    assert.equal(options.cancelId, 1)
    assert.equal(options.message, 'Run ' + scope.title + ' as a local program?')
    assert.equal(options.detail.split('\n').at(-1), 'SHA-256: ' + scope.digest)
    const navigation = (details, url, inPlace, mainFrame) => {
      if ((details.isMainFrame ?? mainFrame) && !(details.isSameDocument ?? inPlace)) {
        entry.record.navigations.push({ sameUrl: (details.url ?? url) === launcherUrl })
      }
    }
    entry.contents.on('did-start-navigation', navigation)
    entry.detach = () => entry.contents.removeListener('did-start-navigation', navigation)
    entry.decision = Promise.withResolvers()
    entry.record.held = true
    return entry.decision.promise
  }
  Object.defineProperty(globalThis, key, { value: Object.freeze({
    snapshot: index => requests[index]?.record,
    confirm: index => {
      const entry = requests[index]
      assert.ok(entry?.decision && entry.record.held && !entry.record.confirmed && entry.record.outcome === 'pending')
      assert.equal(checkOwner(entry.contents), entry.parent)
      assert.deepEqual(entry.record.navigations, index === 0 ? [{ sameUrl: true }] : [])
      entry.record.sameFrameOnConfirm = entry.contents.mainFrame === entry.frame
      entry.record.confirmed = true
      entry.decision.resolve({ response: 0, checkboxChecked: false })
    },
  }) })
}

export function installApprovalBeforeEntry(fixtures, { executable, asar }) {
  const scope = { executable, asar, userData: fixtures.userData, nonce: fixtures.nonce, digest: fixtures.identity.pendingDigest, title: candidateTitle }
  return '(' + armInstallApprovalDialog.toString() + ')(electron,' + JSON.stringify(scope) + ');'
}

async function observeInstallApproval(nonce, operation, index) {
  const assert = process.getBuiltinModule('node:assert/strict')
  const { setTimeout } = process.getBuiltinModule('node:timers/promises')
  const proof = globalThis[Symbol.for('tockteam.install-approval-proof.' + nonce)]
  assert.ok(proof && [0, 1].includes(index) && ['held', 'confirm', 'settled'].includes(operation))
  if (operation === 'confirm') proof.confirm(index)
  const deadline = Date.now() + 10000
  let state
  do {
    state = proof.snapshot(index)
    const complete = { held: state?.held, confirm: state?.confirmed, settled: state && state.outcome !== 'pending' }
    if (complete[operation]) {
      return { succeeded: true, pid: process.pid, executable: process.execPath, state }
    }
    await setTimeout(20)
  } while (Date.now() < deadline)
  throw Error('Local approval proof timed out at ' + operation + ' for request ' + index)
}

export async function runInstallApprovalProof(page, { fixtures, phase, activeChildren, evaluateMain }) {
  const { identity, catalog, pendingPath, nonce } = fixtures
  const state = () => page.evaluate(async () => {
    const { selectedId, digest, installed, enabled, candidate } = await window.tockteamLauncher.userRaycastState()
    return { selectedId, digest, installed, enabled, pending: candidate?.digest ?? null }
  })
  const checkExisting = async () => {
    assert.deepEqual(await state(), { selectedId: 'legacy', digest: identity.existingDigest, installed: true, enabled: false, pending: identity.pendingDigest })
    assert.equal(catalog.selected().id, 'legacy')
    assert.equal(catalog.pending()?.digest, identity.pendingDigest)
    assert.deepEqual(fingerprintMacBundleFile(pendingPath), identity.pendingReceipt)
    assert.deepEqual(activeChildren(), [])
  }
  const observe = async (operation, index) => (await evaluateMain(observeInstallApproval, [nonce, operation, index], 'approval-' + operation + '-' + index)).state
  await checkExisting()
  await page.evaluate(digest => { void window.tockteamLauncher.userRaycastApprove(digest).catch(() => {}) }, identity.pendingDigest)
  const original = await observe('held', 0)
  assert.equal(original.outcome, 'pending')
  assert.deepEqual(original.navigations, [])
  phase('approval-reload-current-launcher')
  const launcherUrl = page.url()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.documentElement.dataset.launcherReady === 'true')
  assert.equal(page.url(), launcherUrl)
  await observe('confirm', 0)
  const retired = await observe('settled', 0)
  assert.equal(retired.outcome, 'rejected')
  assert.equal(retired.retiredApproval, true)
  assert.equal(retired.windowId, original.windowId)
  assert.equal(retired.contentsId, original.contentsId)
  assert.deepEqual(retired.navigations, [{ sameUrl: true }])
  await checkExisting()

  const approval = page.evaluate(digest => window.tockteamLauncher.userRaycastApprove(digest), identity.pendingDigest)
  void approval.catch(() => {})
  const fresh = await observe('held', 1)
  assert.equal(fresh.windowId, original.windowId)
  assert.equal(fresh.contentsId, original.contentsId)
  await observe('confirm', 1)
  const accepted = await observe('settled', 1), result = await approval
  assert.equal(accepted.outcome, 'accepted')
  assert.equal(accepted.resultDigest, identity.pendingDigest)
  assert.equal(result.digest, identity.pendingDigest)
  assert.equal(result.enabled, false)
  assert.equal(result.installed, true)
  assert.match(result.selectedId, /^[a-f0-9]{64}$/u)
  assert.deepEqual(await state(), { selectedId: result.selectedId, digest: identity.pendingDigest, installed: true, enabled: false, pending: null })
  assert.equal(catalog.selected().id, result.selectedId)
  assert.equal(catalog.pending(), undefined)
  assert.deepEqual(fingerprintMacBundle(fixtures.legacyRoot), identity.legacySeal)
  assert.deepEqual(fingerprintMacBundle(fixtures.fixture), identity.fixtureSeal)
  const children = activeChildren()
  assert.deepEqual(children, [])
  return { retired, accepted, candidatePreservedAfterRetirement: true, installedDisabled: true, legacyPreserved: true, dialogStandIn: true, children }
}
