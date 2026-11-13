import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as proofModes from '../src/launcher-proof-mode.ts'

const flag = '--tockteam-launcher-owned-file-picker-proof'
const fixture = Object.freeze({
  extensionId: 'owned-file-picker-proof',
  commands: Object.freeze(['check-files', 'replacement']),
  digest: '9fff0a3d830a2a143bdfd76ff9286164aedea300efdc894c08f189ae333ebab4',
})
const userDataDir = '/private/tmp/raycast-packaged-desktop.noindex-File1/user-data'
const base = {
  isPackaged: true,
  packagedSmokeEnabled: true,
  inactiveRequested: false,
  foregroundApprovalRequested: true,
  denyEffectsRequested: true,
  ipcConnected: true,
  nonce: 'a'.repeat(64),
  explicitUserDataDir: true,
  userDataDir,
  argv: ['electron', proofModes.LAUNCHER_INSTALLED_FIRST_USE_FLAG, '--user-data-dir=' + userDataDir, flag],
} as Parameters<typeof proofModes.resolveLauncherProofMode>[0]

test('foreground FilePicker mode requires the exact fixture, installed isolation and fresh approval marker', () => {
  const resolved = proofModes.resolveLauncherProofMode(base)
  assert.deepEqual(resolved.ownedFilePicker, fixture)
  assert.ok(resolved.ownedFilePicker)
  assert.equal(resolved.installedFirstUse, true)
  assert.equal(resolved.hidden, false)
  assert.equal(resolved.inactive, false, 'Only this separate mode may present the owned foreground window')
  assert.ok(Object.isFrozen(resolved) && Object.isFrozen(resolved.ownedFilePicker))
  assert.ok(Object.isFrozen(resolved.ownedFilePicker.commands))

  for (const patch of [
    { foregroundApprovalRequested: false },
    { inactiveRequested: true },
    { packagedSmokeEnabled: false },
    { isPackaged: false },
    { explicitUserDataDir: false },
    { userDataDir: '/private/tmp/ordinary-profile' },
    { ipcConnected: false },
    { nonce: undefined },
    { nonce: 'invalid' },
    { denyEffectsRequested: false },
    { argv: base.argv.filter(value => value !== proofModes.LAUNCHER_INSTALLED_FIRST_USE_FLAG) },
    { argv: base.argv.filter(value => value !== flag) },
    { argv: [...base.argv, '--toggle'] },
    { argv: [...base.argv, '/foreign-path'] },
    { argv: [...base.argv, proofModes.LAUNCHER_OWNED_PREFERENCES_PROOF_FLAG] },
    { argv: [...base.argv, flag] },
    { argv: [...base.argv, proofModes.LAUNCHER_INSTALLED_FIRST_USE_FLAG] },
    { argv: [...base.argv, '--user-data-dir=' + userDataDir] },
    { argv: base.argv.map(value => value.startsWith('--user-data-dir=') ? '--user-data-dir' : value) },
    { argv: base.argv.map(value => value.startsWith('--user-data-dir=') ? '--user-data-dir=' + userDataDir + '-other' : value) },
    { argv: [...base.argv, '--tockteam-launcher-unknown-proof'] },
    { hiddenRequested: true },
  ]) assert.throws(() => proofModes.resolveLauncherProofMode({ ...base, ...patch } as typeof base), /proof|select one|Hidden/u)

  const ordinaryInactive = proofModes.resolveLauncherProofMode({
    ...base,
    inactiveRequested: true,
    foregroundApprovalRequested: false,
    argv: ['electron', proofModes.LAUNCHER_INSTALLED_FIRST_USE_FLAG, '--user-data-dir=' + userDataDir],
  })
  assert.equal(ordinaryInactive.inactive, true)
  assert.equal(ordinaryInactive.ownedFilePicker, undefined)
})

