import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import * as proofModes from '../src/launcher-proof-mode.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
// @ts-expect-error Inert first-party source and samples; no app or SDK execution.
import { createPreferencePickerSamples } from '../scripts/raycast-preference-picker-fixture.mjs'
import { LAUNCHER_INSTALLED_FIRST_USE_FLAG, LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG, resolveLauncherProofMode } from '../src/launcher-proof-mode.ts'

const flag = '--tockteam-launcher-owned-preference-pickers-proof'
const userDataDir = '/private/tmp/raycast-packaged-desktop.noindex-Fixture/user-data'
const admitted = (profile = userDataDir) => ({
  argv: ['/private/Fixture.app/Contents/MacOS/Fixture', LAUNCHER_INSTALLED_FIRST_USE_FLAG, flag, '--user-data-dir=' + profile],
  packagedSmokeEnabled: true, isPackaged: true, explicitUserDataDir: true, userDataDir: profile,
  inactiveRequested: false, denyEffectsRequested: true, ipcConnected: true, nonce: 'a'.repeat(64),
  preferencePickersApprovalRequested: true,
})

test('native preference proof admits only its exact inert command and fixed owned sample paths', { skip: process.platform !== 'darwin' }, async t => {
  const root = mkdtempSync('/private/tmp/raycast-packaged-desktop.noindex-')
  t.after(() => rmSync(root, { recursive: true }))
  const profile = root + '/user-data'
  mkdirSync(profile, { mode: 0o700 })
  const samples = await createPreferencePickerSamples(profile)
  const install = new UserRaycastInstall(root + '/unapproved-install')
  const candidate = install.prepare(samples.extensionRoot, 'check-preference-pickers')
  const mode = resolveLauncherProofMode(admitted(profile))
  const contract = proofModes as unknown as {
    isOwnedPreferencePickerProofCandidate: (mode: unknown, candidate: unknown) => boolean
    isOwnedPreferencePickerProofSelection: (mode: unknown, candidate: unknown, userData: string, name: string, path: string) => boolean
  }
  assert.equal(contract.isOwnedPreferencePickerProofCandidate(mode, candidate), true)
  for (const patch of [{ digest: '0'.repeat(64) }, { extensionId: 'peer' }, { command: 'peer' }, { mode: 'no-view' }]) {
    assert.equal(contract.isOwnedPreferencePickerProofCandidate(mode, { ...candidate, ...patch }), false)
  }
  const allowed = [
    ['fixtureFile', samples.filePath], ['fixtureFolder', samples.folderPath], ['fixtureApplication', samples.applicationPath],
  ]
  for (const [name, path] of allowed) {
    assert.equal(contract.isOwnedPreferencePickerProofSelection(mode, candidate, profile, name, path), true)
    assert.equal(contract.isOwnedPreferencePickerProofSelection({ ...mode, inactive: true }, candidate, profile, name, path), false)
    assert.equal(contract.isOwnedPreferencePickerProofSelection(mode, candidate, profile, 'retainedDraft', path), false)
    assert.equal(contract.isOwnedPreferencePickerProofSelection(mode, candidate, profile, name, path + '-other'), false)
  }
  assert.equal(contract.isOwnedPreferencePickerProofSelection(mode, candidate, profile, 'fixtureApplication', '/Applications/Other.app'), false)
  assert.equal(contract.isOwnedPreferencePickerProofSelection(mode, candidate, profile + '/..', 'fixtureFile', samples.filePath), false)
  writeFileSync(samples.applicationPath + '/Contents/Info.plist', 'Replaced metadata')
  assert.equal(contract.isOwnedPreferencePickerProofSelection(mode, candidate, profile, 'fixtureApplication', samples.applicationPath), false)
  rmSync(samples.filePath)
  symlinkSync('/etc/hosts', samples.filePath)
  assert.equal(contract.isOwnedPreferencePickerProofSelection(mode, candidate, profile, 'fixtureFile', samples.filePath), false)
})

test('native preference picker proof requires its own approved foreground mode while retaining denied effects', () => {
  const mode = resolveLauncherProofMode(admitted())
  assert.equal(mode.installedFirstUse, true)
  assert.equal(mode.inactive, false)
  assert.equal(mode.hidden, false)
  assert.ok('ownedPreferencePickers' in mode)
  const fixture = (mode as typeof mode & { ownedPreferencePickers: { extensionId: string; command: string; digest: string } }).ownedPreferencePickers
  assert.equal(fixture.extensionId, 'owned-preference-picker-proof')
  assert.equal(fixture.command, 'check-preference-pickers')
  assert.match(fixture.digest, /^[a-f0-9]{64}$/u)
  assert.equal(Object.hasOwn(mode, 'ownedFilePicker'), false)
})

test('native preference picker proof rejects missing isolation, mixed modes and unrelated approval', () => {
  for (const patch of [
    { preferencePickersApprovalRequested: false }, { inactiveRequested: true }, { denyEffectsRequested: false },
    { ipcConnected: false }, { nonce: '' }, { packagedSmokeEnabled: false }, { isPackaged: false },
    { explicitUserDataDir: false }, { userDataDir: '/Users/taowang/Library/Application Support/TockTeam' },
    { foregroundApprovalRequested: true },
    { argv: [...admitted().argv, flag] },
    { argv: [...admitted().argv, LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG] },
    { argv: [...admitted().argv, '--toggle'] },
    { argv: [...admitted().argv, '/private/unrelated-document'] },
    { argv: [...admitted().argv, '--tockteam-launcher-unrelated-proof'] },
  ]) assert.throws(() => resolveLauncherProofMode({ ...admitted(), ...patch }), /proof|mode|approval/iu)

  assert.throws(() => resolveLauncherProofMode({ ...admitted(), argv: admitted().argv.filter(value => value !== flag) }), /preference.*approval/iu)
  assert.throws(() => resolveLauncherProofMode({ ...admitted(), argv: admitted().argv.filter(value => value !== LAUNCHER_INSTALLED_FIRST_USE_FLAG) }), /first-use/iu)
})
