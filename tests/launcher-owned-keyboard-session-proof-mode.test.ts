import assert from 'node:assert/strict'
import test from 'node:test'
import * as proof from '../src/launcher-proof-mode.ts'
import { createUserRaycastDesktopAlerts } from '../src/user-raycast-desktop-alert.ts'
import type { UserRaycastAlertDisplayRequest } from '../src/user-raycast-alert-presentation.ts'

const flag = '--tockteam-launcher-owned-keyboard-session-proof'
const userDataDir = '/private/tmp/raycast-packaged-desktop.noindex-Keyboard1/user-data'
const options = {
  isPackaged: true, packagedSmokeEnabled: true, inactiveRequested: false, denyEffectsRequested: true,
  keyboardSessionApprovalRequested: true, ipcConnected: true, nonce: 'a'.repeat(64), explicitUserDataDir: true, userDataDir,
  argv: ['electron', proof.LAUNCHER_INSTALLED_FIRST_USE_FLAG, '--user-data-dir=' + userDataDir, flag],
}
const fixture = {
  extensionId: 'keyboard-voiceover-check', command: 'session',
  digest: 'e46041f3b0dec5a26c0899776d5ab1e1cadfb0499b05b2e8c4f977feae21d042',
}

test('only the approved packaged keyboard session can present a focusable command in its private profile', () => {
  const mode = proof.resolveLauncherProofMode(options)
  assert.deepEqual(mode, { installedFirstUse: true, inactive: false, hidden: false, foregroundManualKeyboardSession: fixture })
  assert.ok(Object.isFrozen(mode) && Object.isFrozen(mode.foregroundManualKeyboardSession))
  for (const change of [
    { keyboardSessionApprovalRequested: false }, { inactiveRequested: true }, { denyEffectsRequested: false },
    { ipcConnected: false }, { nonce: 'invalid' }, { packagedSmokeEnabled: false }, { isPackaged: false }, { hiddenRequested: true },
    { explicitUserDataDir: false }, { userDataDir: '/private/tmp/other-profile' },
    { argv: options.argv.filter(value => value !== flag) },
    { argv: options.argv.filter(value => value !== proof.LAUNCHER_INSTALLED_FIRST_USE_FLAG) },
    { argv: [...options.argv, '--toggle'] }, { argv: [...options.argv, '/some/workspace'] },
    { argv: [...options.argv, flag] }, { argv: [...options.argv, proof.LAUNCHER_INSTALLED_FIRST_USE_FLAG] },
    { argv: [...options.argv, '--user-data-dir=' + userDataDir] }, { argv: [...options.argv, '--tockteam-launcher-other-proof'] },
    { argv: [...options.argv, proof.LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG] }, { foregroundApprovalRequested: true },
  ]) assert.throws(() => proof.resolveLauncherProofMode({ ...options, ...change }), /proof|mode|approval|Hidden/u)
})

const request: UserRaycastAlertDisplayRequest = {
  origin: { ...fixture, sessionId: 'session-1', revision: 1, requestId: 'alert-1' },
  title: 'Session Confirmation', message: 'Choose an option to record a private result.',
  primaryAction: { title: 'Confirm Choice', style: 'default' },
  dismissAction: { title: 'Dismiss Choice', style: 'cancel' }, rememberUserChoice: true,
}

test('only the pinned command and its exact confirmation can use the foreground session', () => {
  const mode = proof.resolveLauncherProofMode(options)
  assert.equal(proof.isOwnedKeyboardSessionConfirmation(mode, request), true)
  for (const changes of [
    { origin: { ...request.origin, extensionId: 'another-extension' } }, { origin: { ...request.origin, command: 'other' } },
    { origin: { ...request.origin, digest: '0'.repeat(64) } }, { title: 'Other' }, { message: 'Other' },
    { primaryAction: { title: 'Confirm Choice', style: 'destructive' as const } },
    { dismissAction: { title: 'Other', style: 'cancel' as const } }, { rememberUserChoice: false },
    { icon: 'other-icon' }, { resolveArtwork: async () => { throw new Error('Unexpected artwork request') } },
  ]) assert.equal(proof.isOwnedKeyboardSessionConfirmation(mode, { ...request, ...changes }), false)
  assert.equal(proof.isOwnedKeyboardSessionConfirmation({ ...mode, inactive: true }, request), false)
  assert.equal(proof.isOwnedKeyboardSessionConfirmation({ ...mode, hidden: true }, request), false)
  assert.equal(proof.isOwnedKeyboardSessionConfirmation({ ...mode, installedFirstUse: false }, request), false)
  assert.equal(proof.isOwnedKeyboardSessionConfirmation({ installedFirstUse: true, hidden: false, inactive: false }, request), false)
})

test('Desktop checks the actual confirmation request with the window owner before creating a dialog', async () => {
  const alerts = createUserRaycastDesktopAlerts({
    preloadPath: '/tmp/fixture-preload.js',
    theme: () => { throw new Error('Unexpected theme request') },
    createWindow: () => { throw new Error('Unexpected window') },
    captureOwner: (owner, menu, inactive, confirmation) => {
      assert.equal(owner.webContentsId, 9)
      assert.equal(menu, false)
      assert.equal(inactive, false)
      assert.equal(confirmation, request)
      throw new Error('Confirmation identity checked')
    },
  })
  await assert.rejects(alerts.present({ webContentsId: 9 }, request, () => true, new AbortController().signal), { message: 'Confirmation identity checked' })
})
