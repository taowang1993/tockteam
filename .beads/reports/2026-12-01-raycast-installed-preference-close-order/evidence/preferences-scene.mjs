import assert from 'node:assert/strict'
import { lstatSync, mkdirSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Script } from 'node:vm'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { LAUNCHER_OWNED_PREFERENCES_PROOF_FLAG, LAUNCHER_OWNED_PREFERENCES_FIXTURE, LAUNCHER_OWNED_COMMAND_PREFERENCES_FIXTURE } from '../src/launcher-proof-mode.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const command = Object.freeze({ name: 'open', title: 'Open Preference Fixture', mode: 'no-view', preferences: [
  { name: 'display', type: 'textfield', title: 'Fixture Display', default: 'Synthetic Preference Default' },
] })
const refusalCommand = Object.freeze({ name: 'refuse', title: 'Refuse Preference Access', mode: 'no-view' })
const commandPreferencesCommand = Object.freeze({ name: 'open', title: 'Open Command Preferences Fixture', mode: 'no-view', preferences: [
  { name: 'note', type: 'textfield', title: 'Command Note', default: 'Synthetic Command Default' },
] })
const savedValue = 'Synthetic Preference Saved Value'
const commandSavedValue = 'Synthetic Command Preference Saved Value'
const callbackMarker = 'Preference Callback Completed'
const commandCallbackMarker = 'Command Preference Callback Completed'
const refusalMarker = 'Preference Access Refused'
const pause = 'await new Promise(resolve => setTimeout(resolve, 1250))\n'
const commandPreferencesSource = `const api = require('@raycast/api')
exports.default = async function Command() {
await new Promise(resolve => setTimeout(resolve, 1250))
await api.openCommandPreferences()
await api.updateCommandMetadata({ subtitle: '${commandCallbackMarker}' })
}
`
const sources = Object.freeze({
  'open.js': `const api = require('@raycast/api')\nexports.default = async function Command() {\n${pause}await api.openExtensionPreferences()\nawait api.updateCommandMetadata({ subtitle: '${callbackMarker}' })\n}\n`,
  'refuse.js': `const api = require('@raycast/api')\nexports.default = async function Command() {\n${pause}try { await api.openExtensionPreferences() } catch { await api.updateCommandMetadata({ subtitle: '${refusalMarker}' }); return }\nthrow new Error('Sibling preference access unexpectedly succeeded')\n}\n`,
})

function writeFixture(path, manifest, bodies) {
  mkdirSync(path, { mode: 0o700 })
  writeFileSync(join(path, 'package.json'), JSON.stringify(manifest), { mode: 0o600, flag: 'wx' })
  for (const [name, body] of Object.entries(bodies)) {
    new Script(body, { filename: name })
    writeFileSync(join(path, name), body, { mode: 0o600, flag: 'wx' })
  }
}

export async function prepareCommandPreferencesProof(fixture, userData) {
  for (const path of [fixture, userData]) {
    const stat = lstatSync(path)
    assert.ok(stat.isDirectory() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700)
    assert.equal(realpathSync(path), path)
  }
  assert.deepEqual(readdirSync(fixture), [])
  assert.deepEqual(readdirSync(userData), ['skins.json'])
  const launcher = join(userData, 'launcher')
  mkdirSync(launcher, { mode: 0o700 })
  const catalog = new UserRaycastInstallCatalog({ root: join(launcher, 'user-raycast-catalog'), legacyRoot: join(launcher, 'user-raycast-install') })
  const peerPath = join(fixture, 'peer'), targetPath = join(fixture, 'caller'), commandTargetPath = join(fixture, 'command-caller')
  writeFixture(peerPath, { name: 'owned-preferences-peer', title: 'Legacy Management Peer', author: 'Fixture Author', commands: [
    { name: 'peer', title: 'Inert Peer', mode: 'no-view', preferences: [{ name: 'display', type: 'textfield', title: 'Peer Display' }] },
  ] }, { 'peer.js': "throw Error('Peer remains inert')\n" })
  const peer = catalog.installation('legacy')
  const { digest: peerDigest } = peer.prepare(peerPath, 'peer')
  peer.approve(peerDigest)
  const peerView = peer.updatePreferences('peer', peerDigest, null, { display: 'Peer Preference' })
  const manifest = { name: LAUNCHER_OWNED_PREFERENCES_FIXTURE.extensionId, title: 'Owned Preferences Proof', author: 'Fixture Author', commands: [command, refusalCommand] }
  writeFixture(targetPath, manifest, sources)
  const candidate = await catalog.prepare(targetPath, command.name)
  assert.equal(candidate.extensionId, LAUNCHER_OWNED_PREFERENCES_FIXTURE.extensionId)
  assert.equal(candidate.command, LAUNCHER_OWNED_PREFERENCES_FIXTURE.command)
  assert.equal(candidate.digest, LAUNCHER_OWNED_PREFERENCES_FIXTURE.digest)
  const { id, install } = await catalog.approve(candidate.digest)
  install.enable()
  const commandManifest = { name: LAUNCHER_OWNED_COMMAND_PREFERENCES_FIXTURE.extensionId, title: 'Owned Command Preferences Proof', author: 'Fixture Author',
    commands: [commandPreferencesCommand] }
  writeFixture(commandTargetPath, commandManifest, { 'open.js': commandPreferencesSource })
  const commandCandidate = await catalog.prepare(commandTargetPath, commandPreferencesCommand.name)
  assert.deepEqual([commandCandidate.extensionId, commandCandidate.command, commandCandidate.digest], [
    LAUNCHER_OWNED_COMMAND_PREFERENCES_FIXTURE.extensionId,
    LAUNCHER_OWNED_COMMAND_PREFERENCES_FIXTURE.command,
    LAUNCHER_OWNED_COMMAND_PREFERENCES_FIXTURE.digest,
  ])
  const { id: commandId, install: commandInstall } = await catalog.approve(commandCandidate.digest)
  commandInstall.enable()
  await catalog.select('legacy', peerDigest)
  assert.equal(catalog.selected().id, 'legacy')
  assert.equal(install.launchInfo('refuse')?.digest, candidate.digest)
  const identity = {
    target: { id, digest: candidate.digest, command: command.name },
    commandTarget: { id: commandId, digest: commandCandidate.digest, command: commandPreferencesCommand.name },
    peer: { id: 'legacy', digest: peerDigest, command: 'peer' },
    sourceSeal: fingerprintMacBundle(fixture) }
  return { fixture, catalog, install, commandInstall, peer, peerView, identity, startupArgs: [LAUNCHER_OWNED_PREFERENCES_PROOF_FLAG] }
}

export async function runCommandPreferencesProof(page, { fixtures, phase, shot, activeChildren }) {
  const { fixture, catalog, install, commandInstall, peer, peerView, identity } = fixtures
  const search = page.locator('#launcher-search')
  const back = page.getByRole('button', { name: 'Back to Search', exact: true })
  const dialog = page.locator('dialog[data-user-raycast-preferences-dialog]')
  const settings = dialog.getByRole('region', { name: 'Extension Preferences', exact: true })
  const field = settings.getByRole('textbox', { name: 'Fixture Display', exact: true })
  const commandField = settings.getByRole('textbox', { name: 'Command Note', exact: true })
  const checkPeer = async () => {
    const state = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
    assert.deepEqual([state.selectedId, state.digest, state.enabled], [identity.peer.id, identity.peer.digest, false])
    assert.equal(state.installations.find(row => row.id === identity.target.id)?.enabled, true)
    assert.equal(state.installations.find(row => row.id === identity.commandTarget.id)?.enabled, true)
    assert.equal(catalog.selected().id, identity.peer.id)
    assert.deepEqual(peer.preferences('peer', identity.peer.digest), peerView)
  }
  const launch = async (targetInstall, targetId, { name, title }, phaseName = name) => {
    phase(`command-preferences-${phaseName}`)
    assert.deepEqual(activeChildren(), [])
    assert.equal(targetInstall.launchInfo(name)?.subtitle, undefined)
    // A completed no-view command can leave its result visible until Back to Search.
    if (await back.isVisible()) await back.click()
    await search.waitFor()
    await search.fill(title)
    const row = page.locator(`[data-result-id="user-raycast:${targetId}:${name}"][aria-selected="true"]`)
    await row.waitFor()
    assert.equal(await row.locator('strong').first().textContent(), title)
    await search.press('Enter')
    const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
    return child
  }
  const completed = async (targetInstall, name, marker) => {
    await waitFor(() => targetInstall.launchInfo(name)?.subtitle, value => value === marker, 15000)
    await waitFor(activeChildren, children => children.length === 0, 15000)
    await checkPeer()
  }

  await checkPeer()
  const sibling = await launch(install, identity.target.id, refusalCommand)
  await completed(install, refusalCommand.name, refusalMarker)
  assert.equal(await dialog.isVisible(), false)
  const child = await launch(install, identity.target.id, command)
  assert.notEqual(child, sibling)
  await dialog.getByRole('heading', { name: 'Owned Preferences Proof Preferences', exact: true }).waitFor()
  await field.waitFor()
  await completed(install, command.name, callbackMarker)
  assert.equal(await field.inputValue(), 'Synthetic Preference Default')
  await shot('packaged-command-preferences-before-save.png')
  phase('command-preferences-save-after-retirement')
  await field.fill(savedValue)
  await settings.getByRole('button', { name: 'Save Preferences', exact: true }).click()
  await settings.getByRole('status').filter({ hasText: 'Saved. Open the command again to use these settings.' }).waitFor()
  assert.equal(await field.inputValue(), savedValue)
  assert.deepEqual(install.preferences(command.name, identity.target.digest).values, { display: savedValue })
  assert.deepEqual(commandInstall.preferences(commandPreferencesCommand.name, identity.commandTarget.digest).values, { note: 'Synthetic Command Default' })
  await checkPeer()
  assert.deepEqual(activeChildren(), [])
  await shot('packaged-command-preferences-saved.png')
  await dialog.evaluate(element => {
    if (Object.hasOwn(window, '__ownedPreferenceClose')) throw Error('Close event fixture is already installed')
    const delayed = { element, closeEvent: null, trusted: null }
    window.__ownedPreferenceClose = delayed
    element.addEventListener('close', event => {
      event.stopImmediatePropagation()
      delayed.closeEvent = event
      delayed.trusted = event.isTrusted
    }, { capture: true, once: true })
  })
  await settings.getByRole('button', { name: 'Close Preferences', exact: true }).click()
  await dialog.waitFor({ state: 'hidden' })
  await page.waitForFunction(() => Boolean(window.__ownedPreferenceClose?.closeEvent))
  assert.equal(await page.evaluate(() => window.__ownedPreferenceClose?.trusted), true)
  await checkPeer()

  const commandChild = await launch(commandInstall, identity.commandTarget.id, commandPreferencesCommand, 'command-api-open')
  assert.notEqual(commandChild, sibling)
  assert.notEqual(commandChild, child)
  await dialog.getByRole('heading', { name: 'Owned Command Preferences Proof Preferences', exact: true }).waitFor()
  await commandField.waitFor()
  await completed(commandInstall, commandPreferencesCommand.name, commandCallbackMarker)
  assert.equal(await commandField.inputValue(), 'Synthetic Command Default')
  await shot('packaged-command-preferences-command-before-save.png')
  phase('command-preferences-delayed-close')
  const pendingDraft = 'Unsaved Replacement Draft'
  await commandField.fill(pendingDraft)
  await commandField.focus()
  const delayedClose = await commandField.evaluate(field => {
    const element = field.closest('dialog[data-user-raycast-preferences-dialog]')
    const delayed = window.__ownedPreferenceClose
    if (!delayed || delayed.element !== element || !delayed.closeEvent) throw Error('The first close event is unavailable')
    const snapshot = () => ({
      open: element.open,
      heading: element.querySelector('h2')?.textContent,
      fieldFocused: document.activeElement === field,
      draft: field.value,
    })
    const before = snapshot()
    let replayWasTrusted = null
    element.addEventListener('close', event => { replayWasTrusted = event.isTrusted }, { capture: true, once: true })
    // Replay the captured event after the real second command has acknowledged its editor.
    element.dispatchEvent(delayed.closeEvent)
    const after = snapshot()
    delete window.__ownedPreferenceClose
    return { firstCloseWasTrusted: delayed.trusted, replayWasTrusted, before, after }
  })
  const expectedEditor = { open: true, heading: 'Owned Command Preferences Proof Preferences', fieldFocused: true, draft: pendingDraft }
  assert.deepEqual(delayedClose, { firstCloseWasTrusted: true, replayWasTrusted: false, before: expectedEditor, after: expectedEditor })
  await shot('packaged-command-preferences-after-delayed-close.png')
  phase('command-preferences-command-save-after-retirement')
  await commandField.fill(commandSavedValue)
  await settings.getByRole('button', { name: 'Save Preferences', exact: true }).click()
  await settings.getByRole('status').filter({ hasText: 'Saved. Open the command again to use these settings.' }).waitFor()
  assert.equal(await commandField.inputValue(), commandSavedValue)
  assert.deepEqual(commandInstall.preferences(commandPreferencesCommand.name, identity.commandTarget.digest).values, { note: commandSavedValue })
  assert.deepEqual(install.preferences(command.name, identity.target.digest).values, { display: savedValue })
  await checkPeer()
  assert.deepEqual(activeChildren(), [])
  await shot('packaged-command-preferences-command-saved.png')
  phase('command-preferences-genuine-close')
  const genuineClose = await commandField.evaluate(async field => {
    const element = field.closest('dialog[data-user-raycast-preferences-dialog]');
    const fieldWasConnected = field.isConnected
    const closed = new Promise(resolve => element.addEventListener('close', event => resolve(event.isTrusted), { once: true }))
    element.close()
    return { trusted: await closed, open: element.open, focused: document.activeElement?.id, fieldWasConnected, fieldDetached: !field.isConnected }
  })
  assert.deepEqual(genuineClose, { trusted: true, open: false, focused: 'launcher-search', fieldWasConnected: true, fieldDetached: true })
  await dialog.waitFor({ state: 'hidden' })
  await checkPeer()
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal)
  return { children: [sibling, child, commandChild], callbackAcknowledged: true, commandCallbackAcknowledged: true,
    refusalAcknowledged: true, naturalRetirement: true, savedPreference: true, commandPreferenceSaved: true, peerPreserved: true, delayedClose, genuineClose }
}
