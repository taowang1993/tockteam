import assert from 'node:assert/strict'
import { lstatSync, mkdirSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LAUNCHER_OWNED_HUD_FIXTURE, LAUNCHER_OWNED_HUD_PROOF_FLAG } from '../src/launcher-proof-mode.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const fixtureManifest = Object.freeze({
  name: 'owned-hud-proof',
  title: 'Owned HUD Proof',
  author: 'Fixture Author',
  commands: Object.freeze([
    Object.freeze({ name: 'show', title: 'Show Owned HUD Fixture', mode: 'no-view' }),
  ]),
})

const commandSource = `const { showHUD } = require('@raycast/api')
exports.default = async function Command() {
  await showHUD('Owned HUD Fixture')
}
`

export function prepareOwnedHudProof(fixture, userData) {
  for (const path of [fixture, userData]) {
    const stat = lstatSync(path)
    assert.ok(stat.isDirectory() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700)
    assert.equal(realpathSync(path), path)
  }
  assert.deepEqual(readdirSync(fixture), [])
  assert.deepEqual(readdirSync(userData), ['skins.json'])

  const manifestBytes = JSON.stringify(fixtureManifest)
  assert.equal(Buffer.byteLength(manifestBytes), 157)
  assert.equal(Buffer.byteLength(commandSource), 128)
  const write = (name, bytes) => writeFileSync(join(fixture, name), bytes, { mode: 0o600, flag: 'wx' })
  write('package.json', manifestBytes)
  write('show.js', commandSource)

  const { extensionId, command, digest } = LAUNCHER_OWNED_HUD_FIXTURE
  assert.deepEqual({ extensionId, command, digest }, {
    extensionId: 'owned-hud-proof', command: 'show', digest: '5856676035a41b8d5e7b32cbe20527bf96e1f6ff392a84f0809419550e64dd7b',
  })
  const launcher = join(userData, 'launcher')
  mkdirSync(launcher, { mode: 0o700 })
  const install = new UserRaycastInstall(join(launcher, 'user-raycast-install'))
  const candidate = install.prepare(fixture, command)
  assert.equal(candidate.extensionId, extensionId)
  assert.equal(candidate.command, command)
  assert.equal(candidate.digest, digest)
  install.approve(digest)
  install.enable()
  assert.equal(install.status().enabled, true)
  assert.equal(install.launchInfo(command)?.digest, digest)
  const identity = { installationId: 'legacy', extensionId, command, digest, sourceSeal: fingerprintMacBundle(fixture) }
  return { fixture, userData, install, identity, startupArgs: [LAUNCHER_OWNED_HUD_PROOF_FLAG] }
}

export async function runOwnedHudProof(page, { fixtures, phase, shot, activeChildren, observeHud, showOwnedLauncher }) {
  const { fixture, userData, install, identity } = fixtures
  const search = page.locator('#launcher-search')
  assert.deepEqual(activeChildren(), [])
  assert.equal(install.status().digest, identity.digest)
  assert.equal(install.status().enabled, true)
  assert.equal(install.launchInfo(identity.command)?.digest, identity.digest)

  phase('owned-hud-arm')
  const armed = await observeHud('arm')
  assert.equal(armed.shown, false, 'No HUD may be shown before this fixture is dispatched')
  assert.equal(armed.closed, false)
  assert.equal(armed.outcome, null)

  phase('owned-hud-dispatch')
  await search.waitFor()
  await search.fill('Show Owned HUD Fixture')
  const row = page.locator(`[data-result-id="user-raycast:${identity.installationId}:${identity.command}"][aria-selected="true"]`)
  await row.waitFor()
  assert.equal(await row.locator('strong').first().textContent(), 'Show Owned HUD Fixture')
  await search.press('Enter')
  const [child] = await waitFor(activeChildren, children => children.length === 1, 15_000)
  assert.deepEqual(activeChildren(), [child])

  const shown = await waitFor(() => observeHud('read'), observation => observation.shown === true, 15_000)
  assert.equal(shown.shown, true, 'The owned Main observer must witness the native HUD as shown')
  const completion = await waitFor(async () => ({ observation: await observeHud('read'), children: activeChildren() }),
    state => state.observation.closed === true && state.observation.outcome?.succeeded === true
      && state.observation.outcome.eventId === 'run' && state.children.length === 0, 15_000)
  assert.deepEqual(completion.children, [], 'The no-view command must retire naturally after HUD completion')
  const observation = await observeHud('finish')
  assert.equal(observation.shown, true)
  assert.equal(observation.closed, true)
  assert.deepEqual(observation.outcome, completion.observation.outcome)

  await showOwnedLauncher()
  await search.waitFor({ state: 'visible' })
  assert.deepEqual(activeChildren(), [], 'Reopening the owned Launcher must not relaunch the command')
  await shot('packaged-owned-hud-complete.png')

  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal, 'The immutable HUD fixture changed during the proof')
  const installed = install.status()
  assert.equal(installed.digest, identity.digest)
  assert.equal(installed.enabled, true)
  assert.equal(install.launchInfo(identity.command)?.digest, identity.digest)

  return {
    child, children: [child],
    request: { title: 'Owned HUD Fixture', options: { clearRootSearch: false, popToRootType: 'default' } },
    naturalRetirement: true,
    observation: {
      shown: observation.shown, closed: observation.closed, outcome: {
        succeeded: observation.outcome.succeeded, feedbackPending: observation.outcome.feedbackPending,
        eventId: observation.outcome.eventId,
      }, windowId: observation.windowId, webContentsId: observation.webContentsId,
      readingMs: observation.readingMs, launcherHidden: observation.launcherHidden,
      showCalls: observation.showCalls, showEvents: observation.showEvents,
    },
  }
}
