// An approved offline command link opens the real target view.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LAUNCHER_COLD_COMMAND_LINK_FIXTURE, LAUNCHER_COLD_COMMAND_LINK_PROOF_FLAG, LAUNCHER_OPEN_URL_COMMAND_LINK_PROOF_FLAG, LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG } from '../src/launcher-proof-mode.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { commandOwnerCommands, commandOwnerManifest } from './user-raycast-command-owner-proof.mjs'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const primary = 'show'
const targetMetadata = 'Opened From Source — 李'
const draftValue = 'New Target Draft'

export function prepareColdCommandLinkProof(fixture, userData) {
  const write = (name, bytes) => writeFileSync(join(fixture, name), bytes, { mode: 0o600, flag: 'wx' })
  write('package.json', JSON.stringify(commandOwnerManifest()))
  for (const [name, source] of Object.entries(commandOwnerCommands({ internalLinks: true }))) write(name, source)

  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, primary)
  assert.equal(candidate.digest, LAUNCHER_COLD_COMMAND_LINK_FIXTURE.digest, 'First-party cold command-link fixture digest changed')
  install.approve(LAUNCHER_COLD_COMMAND_LINK_FIXTURE.digest)
  install.enable()
  assert.equal(install.launchInfo()?.command, primary, 'Cold command-link fixture did not retain its selected primary')
  assert.equal(install.status().enabled, true, 'Cold command-link fixture is not enabled')

  const identity = {
    installationId: LAUNCHER_COLD_COMMAND_LINK_FIXTURE.installationId,
    digest: candidate.digest,
    primary,
    fixtureSeal: fingerprintMacBundle(fixture),
  }
  return {
    fixture,
    install,
    identity,
    startupArgs: [LAUNCHER_COLD_COMMAND_LINK_PROOF_FLAG, LAUNCHER_COLD_COMMAND_LINK_FIXTURE.url],
  }
}

export function prepareWarmCommandLinkProof(fixture, userData) {
  return { ...prepareColdCommandLinkProof(fixture, userData), startupArgs: [LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG] }
}

export function prepareOpenUrlCommandLinkProof(fixture, userData) {
  return { ...prepareColdCommandLinkProof(fixture, userData), startupArgs: [LAUNCHER_OPEN_URL_COMMAND_LINK_PROOF_FLAG] }
}

// Serialized into the authenticated Main inspector. Electron's own event reaches the registered product listener.
export function emitPackagedOpenUrlCommandLink(flag, url) {
  const assert = process.getBuiltinModule('node:assert/strict')
  assert.ok(process.platform === 'darwin' && process.type === 'browser' && process.versions.electron, 'Requires macOS Electron Main')
  const { app } = process.getBuiltinModule('node:module').createRequire(process.execPath)('electron')
  assert.ok(app.isPackaged && app.isReady() && process.argv.includes(flag), 'Requires the packaged open-url proof receiver')
  assert.equal(app.listenerCount('open-url'), 1)
  let prevented = 0
  assert.equal(app.emit('open-url', { preventDefault: () => { prevented++ } }, url), true)
  assert.equal(prevented, 1)
  return { succeeded: true, pid: process.pid, executable: process.execPath, ingress: 'open-url', url, prevented }
}

export function runOpenUrlCommandLinkProof(page, options) {
  return runCommandLinkProof(page, options, 'open-url-command-link')
}

export function runWarmCommandLinkProof(page, options) {
  return runCommandLinkProof(page, options, 'warm-command-link')
}

export function runColdCommandLinkProof(page, options) {
  return runCommandLinkProof(page, options, 'cold-command-link')
}

async function runCommandLinkProof(page, { fixtures, phase, shot, activeChildren }, scene) {
  const { fixture, install, identity } = fixtures
  phase(scene + '-target-view')

  const [child] = await waitFor(activeChildren, rows => rows.length === 1, 15000)

  const draft = page.getByRole('textbox', { name: 'Draft', exact: true })
  await draft.waitFor({ state: 'visible' })
  await waitFor(() => draft.inputValue(), value => value === draftValue, 10000)
  assert.deepEqual(activeChildren(), [child], 'The target view must belong to the one observed command child')

  const nodeGlobals = await page.evaluate(() => [typeof window.require, typeof window.process])
  assert.deepEqual(nodeGlobals, ['undefined', 'undefined'], 'Launcher renderer must not expose Node globals')

  const state = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
  assert.equal(state.selectedId, identity.installationId)
  assert.equal(state.digest, identity.digest)
  assert.equal(state.launch.command, identity.primary)
  const savedPrimary = install.launchInfo()
  assert.equal(savedPrimary?.digest, identity.digest)
  assert.equal(savedPrimary?.command, identity.primary)

  await waitFor(() => install.launchInfo('target')?.subtitle,
    value => value === targetMetadata, 10000)

  await shot('packaged-' + scene + '.png')
  phase(scene + '-return-to-search')
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await page.locator('#launcher-search').waitFor({ state: 'visible' })
  await waitFor(activeChildren, rows => rows.length === 0, 10000)
  assert.deepEqual(fingerprintMacBundle(fixture), identity.fixtureSeal)

  return {
    children: [child],
    exactlyOneCurrentChild: true,
    visibleDraftField: true,
    draftValueMatches: true,
    nodeGlobalsAbsent: true,
    savedPrimaryUnchanged: true,
    targetMetadataMatches: true,
    screenshotCaptured: true,
    backToSearchClicked: true,
    childRetired: true,
  }
}
