import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { LAUNCHER_OWNED_FINDER_PRESENTATIONS_FIXTURE as proofFixture, LAUNCHER_OWNED_FINDER_PRESENTATIONS_PROOF_FLAG } from '../src/launcher-proof-mode.ts'
import { digestFiles } from '../src/user-raycast-bundle-files.ts'
import { UserRaycastFiles } from '../src/user-raycast-file-modes.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { screenshotSamples, solidPng } from './raycast-image-proof-scene.mjs'
import { buildNativeMenuObserver, inspectFinderMenuObserver } from './raycast-native-menu-proof.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const extensionId = 'owned-finder-presentations-proof'
const viewTitle = 'Show Finder Confirmation'
const menuTitle = 'Show Finder Menu'
const siblingTitle = 'Show Finder Confirmation Sibling'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const tint = Object.freeze({ dark: [192, 255, 238], light: [36, 104, 172] })
const documentPath = "environment.assetsPath + '/owned-document.txt'"
const folderPath = "environment.assetsPath + '/owned-folder'"
const iconSource = `source: { light: { fileIcon: ${documentPath} }, dark: { fileIcon: ${folderPath} } }`
const icon = `{ ${iconSource}, mask: Image.Mask.Circle, tintColor: { light: '#2468ac', dark: '#c0ffee', adjustContrast: false } }`
const confirmationSource = (componentName, rowTitle) => `const React = require('react')
const { List, ActionPanel, Action, Image, environment, confirmAlert } = require('@raycast/api')
const h = React.createElement
const icon = ${icon}
function ${componentName}() {
  const [status, setStatus] = React.useState('Ready to open Finder confirmation.')
  const ask = async () => {
    try {
      const confirmed = await confirmAlert({
        title: 'Finder Artwork Confirmation',
        message: 'Confirm the synthetic Finder artwork.',
        icon,
        primaryAction: { title: 'Confirm Finder Artwork' },
        dismissAction: { title: 'Dismiss Finder Artwork' },
        rememberUserChoice: false,
      })
      setStatus(confirmed ? 'Confirmed Finder artwork.' : 'Dismissed Finder artwork.')
    } catch {
      setStatus('Refused Finder artwork confirmation.')
    }
  }
  return h(List, null, h(List.Item, { id: 'finder-confirmation-status', title: ${JSON.stringify(rowTitle)}, subtitle: status,
    actions: h(ActionPanel, null, h(Action, { title: 'Open Finder Confirmation', onAction: ask })) }))
}
exports.default = ${componentName}
`
const menuSource = `const React = require('react')
const { MenuBarExtra, Image, environment } = require('@raycast/api')
const icon = ${icon}
exports.default = function FinderArtworkMenu() {
  return React.createElement(MenuBarExtra, { title: 'Owned Finder Menu', tooltip: 'Owned Finder Menu' },
    React.createElement(MenuBarExtra.Item, { title: 'Finder Menu Artwork', icon, onAction: () => {} }))
}
`
const documentText = 'Owned Finder artwork proof document.\nSynthetic first-party fixture.\n'
const folderText = 'Owned Finder folder fixture.\n'
const commandManifest = Object.freeze({
  name: extensionId,
  author: 'Fixture Author',
  title: viewTitle,
  commands: Object.freeze([
    Object.freeze({ name: 'show', title: viewTitle, mode: 'view' }),
    Object.freeze({ name: 'sibling', title: 'Show Finder Confirmation Sibling', mode: 'view' }),
    Object.freeze({ name: 'menu', title: menuTitle, mode: 'menu-bar' }),
  ]),
})
const fixtureFiles = () => new UserRaycastFiles()
  .set('package.json', Buffer.from(JSON.stringify(commandManifest)))
  .set('show.js', Buffer.from(confirmationSource('FinderConfirmation', 'Finder Confirmation')))
  .set('sibling.js', Buffer.from(confirmationSource('FinderConfirmationSibling', 'Finder Confirmation Sibling')))
  .set('menu.js', Buffer.from(menuSource))
  .set('icon.png', solidPng([36, 104, 172, 255]))
  .set('assets/owned-document.txt', Buffer.from(documentText))
  .set('assets/owned-folder/fixture.txt', Buffer.from(folderText))

export function ownedFinderPresentationsFixtureDigest() {
  return digestFiles(fixtureFiles())
}

function prepareOwnedFinderPresentationsFixture(fixture, userData) {
  assert.equal(realpathSync(fixture), fixture)
  assert.deepEqual(readdirSync(fixture), [], 'Finder presentations fixture directory must be empty')
  const files = fixtureFiles()
  mkdirSync(join(fixture, 'assets'), { mode: 0o700 })
  mkdirSync(join(fixture, 'assets', 'owned-folder'), { mode: 0o700 })
  for (const [name, bytes] of files) {
    const path = join(fixture, name)
    writeFileSync(path, bytes, { flag: 'wx', mode: 0o600 })
  }
  const digest = digestFiles(files)
  const sourceSeal = fingerprintMacBundle(fixture)
  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, 'show')
  assert.deepEqual([candidate.extensionId, candidate.command, candidate.title, candidate.digest],
    [extensionId, 'show', viewTitle, proofFixture.digest])
  assert.equal(candidate.digest, digest, 'Finder presentations source digest differs from the deterministic fixture')
  install.approve(digest)
  install.enable()
  assert.equal(install.status().enabled, true)
  for (const command of ['sibling', 'menu']) {
    assert.equal(install.launchInfo(command)?.digest, digest, `${command} must share the exact approved bundle`)
  }
  return {
    fixture, install,
    identity: { installationId: 'legacy', extensionId, command: 'show', title: viewTitle, digest, sourceSeal },
    startupArgs: [LAUNCHER_OWNED_FINDER_PRESENTATIONS_PROOF_FLAG],
  }
}

export async function prepareOwnedFinderPresentationsProof(fixture, userData) {
  return { ...prepareOwnedFinderPresentationsFixture(fixture, userData),
    observer: await buildNativeMenuObserver(dirname(fixture)) }
}

export function prepareOwnedFinderConfirmationCancelProof(fixture, userData) {
  return { ...prepareOwnedFinderPresentationsFixture(fixture, userData), confirmationCancelOnly: true }
}

export function prepareOwnedFinderConfirmationPrimaryProof(fixture, userData) {
  return { ...prepareOwnedFinderPresentationsFixture(fixture, userData), confirmationPrimaryOnly: true }
}

// Runs in the verified private Main. Inspect the exact owned window and its fixture's child replies.
export function finderConfirmationWindow(title, childPid) {
  const require = process.getBuiltinModule('module').createRequire(process.execPath)
  const { BrowserWindow } = require('electron')
  const sha = text => process.getBuiltinModule('crypto').createHash('sha256').update(text).digest('hex')
  const probeKey = Symbol.for('tockteam.private-finder-confirmation-readback')
  const outcomeKey = Symbol.for('tockteam.private-finder-confirmation-outcomes')
  if (childPid !== undefined) {
    if (!Number.isSafeInteger(childPid) || childPid <= 0 || process[probeKey]
      || !process.argv.includes('--tockteam-launcher-owned-finder-presentations-proof')) throw Error('Invalid confirmation readback owner')
    const { ChildProcess } = process.getBuiltinModule('child_process')
    const children = process._getActiveHandles().filter(handle => handle instanceof ChildProcess && handle.pid === childPid
      && handle.spawnargs.some(path => /\/tockteam-user-raycast-[^/]+\/child\.mjs$/u.test(path)))
    if (children.length !== 1 || !children[0].stdin?.writable) throw Error('Owned Finder confirmation child is unavailable')
    const input = children[0].stdin, write = input.write, replies = []
    input.write = function (chunk, ...args) {
      const accepted = Reflect.apply(write, this, [chunk, ...args])
      const prefix = '{"type":"alert-result","extensionId":"owned-finder-presentations-proof",'
      if (typeof chunk === 'string' && chunk.length <= 1536 && chunk.startsWith(prefix) && replies.length < 8) {
        try {
          const frame = JSON.parse(chunk)
          replies.push({ requestId: frame.requestId, sessionId: frame.sessionId, revision: frame.revision,
            succeeded: frame.succeeded, ...(typeof frame.result === 'boolean' ? { result: frame.result } : {}),
            ...(typeof frame.message === 'string' ? { message: frame.message } : {}) })
        } catch { /* A failed observation cannot alter the child pipe. */ }
      }
      return accepted
    }
    process[probeKey] = replies
    const outcomes = process[outcomeKey] = []
    let pending = ''
    children[0].stdout?.on('data', chunk => {
      try {
        if (typeof chunk !== 'string' || chunk.length > 65536 || outcomes.length >= 8) { pending = ''; return }
        pending += chunk
        if (pending.length > 65536) { pending = ''; return }
        const lines = pending.split('\n'); pending = lines.pop()
        const prefix = '{"type":"outcome","extensionId":"owned-finder-presentations-proof",'
        for (const line of lines) {
          if (outcomes.length >= 8 || line.length > 1536 || !line.startsWith(prefix)) continue
          try {
            const frame = JSON.parse(line)
            if (typeof frame.sessionId !== 'string' || !frame.sessionId.length || frame.sessionId.length > 128
              || typeof frame.eventId !== 'string' || !frame.eventId.length || frame.eventId.length > 128
              || !Number.isSafeInteger(frame.revision) || frame.revision < 0 || typeof frame.succeeded !== 'boolean'
              || typeof frame.message !== 'string' || frame.message.length > 512) continue
            outcomes.push({ sessionId: frame.sessionId, revision: frame.revision, eventId: frame.eventId, succeeded: frame.succeeded, message: frame.message })
          } catch { /* Malformed observations cannot affect the original stdout consumer. */ }
        }
      } catch { /* The passive listener cannot reject the actual child stream. */ }
    })
  }
  const receipt = { succeeded: true, pid: process.pid, executable: process.execPath, replies: process[probeKey] ?? [], outcomes: process[outcomeKey] ?? [] }
  const prefix = 'data:text/html;charset=utf-8,'
  const matches = BrowserWindow.getAllWindows().filter(window => {
    const url = window.webContents.getURL()
    return url.length <= 1024 * 1024 && url.startsWith(prefix)
      && decodeURIComponent(url.slice(prefix.length)).includes('<title>' + title + '</title>')
  })
  if (matches.length === 0) return { ...receipt, window: null }
  if (matches.length !== 1) throw Error('Ambiguous owned confirmation window')
  const window = matches[0], contents = window.webContents, parent = window.getParentWindow()
  const url = contents.getURL()
  return { ...receipt, window: {
    id: window.id, contentsId: contents.id, urlSha256: sha(url), frameMatches: contents.mainFrame.url === url,
    visible: window.isVisible(), focusable: window.isFocusable(), focused: window.isFocused(), modal: window.isModal(),
    bounds: window.getBounds(), launcherParent: parent?.webContents.getURL().endsWith('/dist/launcher.html') === true,
  } }
}

function menuPixels(sample, appearance) {
  if (sample?.state !== 'sampled') return null
  assert.deepEqual([sample.appearance, sample.width, sample.height, sample.scale, sample.pointSize, sample.colorSpace, sample.channelOrder],
    [appearance, 32, 32, 2, [16, 16], 'sRGB', 'RGBA'])
  assert.deepEqual([sample.itemIdentity.statusTitle, sample.itemIdentity.title, sample.itemIdentity.eventId, sample.menuAttached],
    ['Owned Finder Menu', 'Finder Menu Artwork', 'action-0', true])
  const rgba = Buffer.from(sample.rgbaBase64, 'base64')
  assert.equal(rgba.length, 32 * 32 * 4)
  let painted = 0, tinted = 0
  for (let offset = 0; offset < rgba.length; offset += 4) {
    if (rgba[offset + 3] > 0) painted++
    if (rgba[offset + 3] >= 192 && tint[appearance].every((value, index) => Math.abs(rgba[offset + index] - value) <= 5)) tinted++
  }
  const corners = [0, 31, 32 * 31, 32 * 32 - 1].map(pixel => rgba[pixel * 4 + 3])
  return { ...sample, painted, tinted, corners, rgbaSha256: hash(rgba) }
}

async function captureConfirmation(launcher, { inspectConfirmation, shot, appearance, choice, activate,
  file = 'finder-confirmation-' + appearance + '.png' }) {
  const before = await inspectConfirmation('finder-confirmation-before-' + appearance)
  await activate()
  const observed = await waitFor(() => inspectConfirmation('finder-confirmation-window-' + appearance),
    result => result.window?.visible === true || result.replies.slice(before.replies.length).some(reply => !reply.succeeded), 12000)
  const refused = observed.replies.slice(before.replies.length).find(reply => !reply.succeeded)
  assert.equal(refused, undefined, refused?.message)
  const native = observed.window
  assert.deepEqual([native.focusable, native.focused, native.modal, native.launcherParent, native.frameMatches], [false, false, false, true, true])
  const context = launcher.context()
  const target = await waitFor(() => context.pages().filter(page => page !== launcher && hash(page.url()) === native.urlSha256),
    candidates => candidates.length === 1, 8000).then(([page]) => page)
  const cdp = await context.newCDPSession(target)
  try {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
    const dialog = target.getByRole('dialog', { name: proofFixture.alertTitle, exact: true })
    await dialog.waitFor()
    await dialog.getByText(proofFixture.alertMessage, { exact: true }).waitFor()
    await target.waitForFunction(() => {
      const image = document.querySelector('#alert-art')
      return image?.complete && image.naturalWidth === 64 && image.naturalHeight === 64
    })
    const art = await target.evaluate(() => {
      const frame = document.querySelector('#alert-art-frame'), image = document.querySelector('#alert-art')
      const { x, y, width, height } = frame.getBoundingClientRect()
      return { x, y, width, height, source: image.currentSrc, kind: frame.dataset.image, mask: frame.dataset.mask,
        radius: getComputedStyle(frame).borderRadius, tint: getComputedStyle(document.querySelector('#alert-art-tint')).backgroundColor }
    })
    assert.deepEqual([art.kind, art.mask, art.radius, art.tint], ['primary', 'circle', '50%', 'rgb(' + tint[appearance].join(', ') + ')'])
    assert.match(art.source, /^data:image\/png;base64,/u)
    assert.ok(art.width >= 16 && art.height >= 16 && art.y >= 0 && art.y + art.height <= 949)
    const png = await shot(file, appearance, target, native.urlSha256)
    const coordinates = [0.28, 0.5, 0.72]
    const points = coordinates.flatMap((x, column) => coordinates.map((y, row) => ({
      name: 'confirmation-art-' + column + '-' + row, x: art.x + x * art.width, y: art.y + y * art.height,
    })))
    const samples = await screenshotSamples(target, png, points)
    assert.ok(samples.some(pixel => tint[appearance].every((value, index) => Math.abs(pixel.rgba[index] - value) <= 5)),
      'The confirmation tint must be present in its captured pixels')
    const closed = target.waitForEvent('close', { timeout: 10000 })
    void closed.catch(() => {})
    const button = dialog.getByRole('button', { name: choice ? proofFixture.confirmTitle : proofFixture.dismissTitle, exact: true })
    try { await button.click() }
    catch (error) { if (!target.isClosed()) throw error }
    await closed
    assert.equal((await inspectConfirmation('finder-confirmation-closed-' + appearance)).window, null)
    return { native, choice, mask: art.mask, tint: art.tint,
      rasterSha256: hash(Buffer.from(art.source.slice('data:image/png;base64,'.length), 'base64')), screenshotSha256: hash(png), samples }
  } finally { if (!target.isClosed()) await cdp.detach() }
}

export async function runOwnedFinderPresentationsProof(page, { fixtures, phase, shot, activeChildren, evaluateMain, applyLightAppearance, showOwnedLauncher, recordFinderMenu }) {
  const { identity, observer } = fixtures, context = page.context()
  const search = page.locator('#launcher-search'), row = page.locator('[data-item-id="finder-confirmation-status"]')
  const errors = [], requests = [], extraPages = new Set(), children = new Set()
  const onRequest = request => { if (/^https?:/u.test(request.url())) requests.push(request.url()) }
  const onError = error => errors.push(String(error))
  const onConsole = message => { if (message.type() === 'error') errors.push(message.text()) }
  const onPage = target => {
    extraPages.add(target)
    target.on('request', onRequest)
    target.on('pageerror', onError)
    target.on('console', onConsole)
  }
  const observe = () => { const live = activeChildren(); for (const child of live) children.add(child); return live }
  const inspectMenu = async (operation, ...appearance) => (await evaluateMain(inspectFinderMenuObserver,
    [observer.path, observer.sha256, operation, ...appearance], ['finder-menu', operation, ...appearance].join('-'))).snapshot
  const inspectConfirmation = (name, ...childPid) => evaluateMain(finderConfirmationWindow, [proofFixture.alertTitle, ...childPid], name)
  const launch = async (command, title) => {
    await search.fill(title)
    await page.locator('[data-result-id="user-raycast:' + identity.installationId + ':' + command + '"][aria-selected="true"]').waitFor()
    await search.press('Enter')
  }
  const activate = async () => {
    await page.getByRole('button', { name: 'Actions', exact: true }).click()
    await page.getByRole('dialog', { name: 'Extension Actions', exact: true })
      .getByRole('option', { name: 'Open Finder Confirmation', exact: true }).click()
  }
  const back = async () => {
    await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
    await search.waitFor()
    await waitFor(observe, rows => rows.length === 0, 15000)
  }
  assert.deepEqual(observe(), [])
  const confirmationPrimaryOnly = fixtures.confirmationPrimaryOnly === true
  const confirmationResultOnly = fixtures.confirmationCancelOnly === true || confirmationPrimaryOnly
  if (confirmationResultOnly) assert.equal(observer, undefined)
  else {
    assert.equal(observer.compilerRetired, true)
    assert.equal((await inspectMenu('install')).installed, true)
    assert.deepEqual((await inspectMenu('inspect')).records, [])
  }
  page.on('request', onRequest)
  context.on('page', onPage)
  try {
    if (confirmationResultOnly) {
      const kind = confirmationPrimaryOnly ? 'primary' : 'cancel'
      const status = confirmationPrimaryOnly ? 'Confirmed Finder artwork.' : 'Dismissed Finder artwork.'
      phase(`confirmation-${kind}-open`)
      await launch('show', viewTitle)
      await row.getByText('Ready to open Finder confirmation.', { exact: true }).waitFor()
      const originalChildren = observe()
      assert.equal(originalChildren.length, 1)
      const [originalChild] = originalChildren
      const before = await inspectConfirmation(`confirmation-${kind}-reply-probe`, Number.parseInt(originalChild, 10))
      assert.equal(before.window, null); assert.deepEqual(before.replies, [])
      const first = await captureConfirmation(page, { inspectConfirmation, shot, appearance: 'dark', choice: confirmationPrimaryOnly, activate,
        file: `confirmation-${kind}-first-dark.png` })
      await row.getByText(status, { exact: true }).waitFor()
      const firstReply = await waitFor(() => inspectConfirmation(`confirmation-${kind}-first-reply`),
        value => value.replies.length === 1 && (!confirmationPrimaryOnly || value.outcomes.length === 1), 5000)
      assert.deepEqual(observe(), originalChildren)

      phase(`confirmation-${kind}-repeat`)
      const repeat = await captureConfirmation(page, { inspectConfirmation, shot, appearance: 'dark', choice: confirmationPrimaryOnly, activate,
        file: `confirmation-${kind}-repeat-dark.png` })
      const completed = await waitFor(() => inspectConfirmation(`confirmation-${kind}-repeat-reply`),
        value => value.replies.length === 2 && (!confirmationPrimaryOnly || value.outcomes.length === 2), 5000)
      assert.equal(completed.window, null)
      assert.equal(completed.pid, before.pid); assert.equal(completed.executable, before.executable)
      const [firstResult, repeatResult] = completed.replies
      assert.deepEqual(firstResult, firstReply.replies[0])
      for (const reply of completed.replies) {
        assert.equal(reply.succeeded, true); assert.equal(reply.result, confirmationPrimaryOnly)
        assert.equal(typeof reply.sessionId, 'string'); assert.ok(reply.sessionId.length > 0 && reply.sessionId.length <= 128)
        assert.equal(typeof reply.requestId, 'string'); assert.ok(reply.requestId.length > 0 && reply.requestId.length <= 128)
        assert.ok(Number.isSafeInteger(reply.revision) && reply.revision >= 0)
      }
      assert.equal(repeatResult.sessionId, firstResult.sessionId)
      assert.notEqual(repeatResult.requestId, firstResult.requestId)
      assert.ok(repeatResult.revision >= firstResult.revision)
      if (confirmationPrimaryOnly) {
        for (const [index, outcome] of completed.outcomes.entries()) {
          assert.equal(outcome.succeeded, true); assert.equal(outcome.message, '')
          assert.equal(outcome.sessionId, completed.replies[index].sessionId)
          assert.equal(outcome.revision, completed.replies[index].revision)
          assert.equal(typeof outcome.eventId, 'string'); assert.ok(outcome.eventId.length > 0)
        }
        assert.deepEqual(firstReply.outcomes, [completed.outcomes[0]])
      }
      assert.deepEqual(observe(), originalChildren)
      await row.getByText(status, { exact: true }).waitFor()
      const preserved = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
      assert.deepEqual([preserved.selectedId, preserved.digest, preserved.enabled], [identity.installationId, identity.digest, true])
      await shot(`confirmation-${kind}-session-preserved-dark.png`, 'dark')
      await back()
      assert.equal(children.size, 1); assert.equal(extraPages.size, 2)
      assert.ok([...extraPages].every(target => target.isClosed()))
      assert.deepEqual(fingerprintMacBundle(fixtures.fixture), identity.sourceSeal)
      assert.deepEqual([observe(), errors, requests], [[], [], []])
      return { ...(confirmationPrimaryOnly ? { confirmationPrimaryOnly: true } : { confirmationCancelOnly: true }), children: [originalChild], originalChild, sessionId: firstResult.sessionId,
        confirmation: { first, repeat, replies: completed.replies, ...(confirmationPrimaryOnly ? { outcomes: completed.outcomes } : {}) }, preserved: { selectedId: preserved.selectedId, digest: preserved.digest, enabled: preserved.enabled },
        menuObserverBuilt: false, menuCommandRun: false, modalVerified: false, physicalFocusVerified: false, errors, requests }
    }
    phase('finder-menu-start')
    let samplingError
    const sampling = setInterval(() => {
      if (samplingError) return
      try { observe() } catch (error) { samplingError = error }
    }, 50)
    let darkMenu, lightMenu
    try {
      await launch('menu', menuTitle)
      const sample = appearance => waitFor(async () => menuPixels(await inspectMenu('sample', appearance), appearance),
        value => value && value.visible && !value.template && value.tinted >= 16, 10000)
      darkMenu = await sample('dark')
      lightMenu = await sample('light')
    } finally { clearInterval(sampling) }
    if (samplingError) throw samplingError
    assert.notEqual(darkMenu.rgbaSha256, lightMenu.rgbaSha256)
    assert.ok([darkMenu, lightMenu].every(menu => menu.corners.every(alpha => alpha === 0) && menu.painted > 0))
    recordFinderMenu({ dark: darkMenu, light: lightMenu })
    await waitFor(observe, rows => rows.length === 0, 15000)
    assert.equal(children.size, 1)
    await showOwnedLauncher()

    phase('finder-confirmation-start')
    await launch('show', viewTitle)
    await row.getByText('Ready to open Finder confirmation.', { exact: true }).waitFor()
    const viewChildren = observe()
    assert.equal(viewChildren.length, 1)
    await inspectConfirmation('finder-confirmation-reply-probe', Number.parseInt(viewChildren[0], 10))
    const dark = await captureConfirmation(page, { inspectConfirmation, shot, appearance: 'dark', choice: true, activate })
    await row.getByText('Confirmed Finder artwork.', { exact: true }).waitFor()
    await applyLightAppearance()
    await page.waitForFunction(() => document.documentElement.style.colorScheme === 'light')
    const light = await captureConfirmation(page, { inspectConfirmation, shot, appearance: 'light', choice: false, activate })
    await row.getByText('Dismissed Finder artwork.', { exact: true }).waitFor()
    assert.notEqual(dark.rasterSha256, light.rasterSha256)
    await back()

    phase('finder-confirmation-sibling')
    await launch('sibling', siblingTitle)
    await row.getByText('Ready to open Finder confirmation.', { exact: true }).waitFor()
    assert.equal(observe().length, 1)
    await activate()
    await row.getByText('Refused Finder artwork confirmation.', { exact: true }).waitFor()
    assert.equal((await inspectConfirmation('finder-confirmation-sibling-refused')).window, null)
    await back()
    assert.equal(children.size, 3)
    assert.equal(extraPages.size, 2)
    assert.ok([...extraPages].every(target => target.isClosed()))

    const state = await page.evaluate(({ installationId, digest }) =>
      window.tockteamLauncher.userRaycastMutate('disable', { id: installationId, digest }), identity)
    assert.deepEqual([state.selectedId, state.digest, state.enabled], [identity.installationId, identity.digest, false])
    const removed = await inspectMenu('inspect')
    assert.equal(removed.records.length, 1)
    assert.equal(removed.records[0].removed, true)
    const restored = await inspectMenu('restore')
    assert.deepEqual(restored, { restored: true, removed: 1 })
    assert.deepEqual(fingerprintMacBundle(fixtures.fixture), identity.sourceSeal)
    assert.deepEqual([observe(), errors, requests], [[], [], []])
    return { children: [...children], observer, menu: { dark: darkMenu, light: lightMenu, restored },
      confirmation: { dark, light }, siblingRefused: true, errors, requests }
  } finally {
    page.off('request', onRequest)
    context.off('page', onPage)
    for (const target of extraPages) {
      target.off('request', onRequest)
      target.off('pageerror', onError)
      target.off('console', onConsole)
    }
  }
}
