import assert from 'node:assert/strict'
import { linkSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import * as proofModes from '../src/launcher-proof-mode.ts'

const flag = '--tockteam-launcher-owned-application-open-proof'
const userDataDir = '/private/tmp/raycast-packaged-desktop.noindex-Open1/user-data'
const base = {
  isPackaged: true, packagedSmokeEnabled: true, inactiveRequested: true,
  applicationOpenApprovalRequested: true, denyEffectsRequested: true,
  ipcConnected: true, nonce: 'a'.repeat(64), explicitUserDataDir: true, userDataDir,
  argv: ['electron', proofModes.LAUNCHER_INSTALLED_FIRST_USE_FLAG, '--user-data-dir=' + userDataDir, flag],
}

test('owned application opening requires one approved authenticated mode while Main stays inactive', () => {
  const resolved = proofModes.resolveLauncherProofMode(base)
  assert.ok(resolved.ownedApplicationOpen, 'The dedicated application-opening mode must be admitted')
  assert.deepEqual(resolved.ownedApplicationOpen, proofModes.LAUNCHER_OWNED_APPLICATION_OPEN_FIXTURE)
  assert.equal(resolved.installedFirstUse && resolved.inactive && !resolved.hidden, true)
  assert.ok(Object.isFrozen(resolved) && Object.isFrozen(resolved.ownedApplicationOpen))
  for (const patch of [
    { applicationOpenApprovalRequested: false }, { inactiveRequested: false },
    { packagedSmokeEnabled: false }, { isPackaged: false }, { explicitUserDataDir: false },
    { userDataDir: '/private/tmp/ordinary-profile' }, { ipcConnected: false },
    { nonce: undefined }, { nonce: 'invalid' }, { denyEffectsRequested: false },
    { hiddenRequested: true }, { foregroundApprovalRequested: true },
    { argv: base.argv.filter(value => value !== flag) },
    { argv: base.argv.filter(value => value !== proofModes.LAUNCHER_INSTALLED_FIRST_USE_FLAG) },
  ]) assert.throws(() => proofModes.resolveLauncherProofMode({ ...base, ...patch }), /proof|Hidden|approval/u)
  for (const extra of [flag, proofModes.LAUNCHER_INSTALLED_FIRST_USE_FLAG, '--toggle', '/foreign-document',
    '--user-data-dir', '--user-data-dir=' + userDataDir, '--tockteam-launcher-unknown-proof',
    proofModes.LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG, proofModes.LAUNCHER_OWNED_HUD_PROOF_FLAG,
  ]) assert.throws(() => proofModes.resolveLauncherProofMode({ ...base, argv: [...base.argv, extra] }), /proof|select one/u)
  const ordinary = proofModes.resolveLauncherProofMode({ ...base, applicationOpenApprovalRequested: false, argv: base.argv.filter(value => value !== flag) })
  assert.equal(ordinary.ownedApplicationOpen, undefined)
})

test('the native opening exception accepts only the fixed copied document and exact owned application', t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-owned-application-open-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const assets = join(root, 'assets'), viewer = join(root, 'TockLauncher File Check.app')
  mkdirSync(assets); mkdirSync(viewer)
  const target = join(assets, 'owned-document.txt')
  const text = 'Owned application open proof document #1.\nSynthetic first-party fixture.\n'
  writeFileSync(target, text)
  const candidate: Parameters<typeof proofModes.isOwnedApplicationOpenProofRequest>[0] = { ...proofModes.LAUNCHER_OWNED_APPLICATION_OPEN_FIXTURE }
  const application = { kind: 'path' as const, value: viewer }
  const accepts = (chosen = candidate, path = target, app = application, expectedViewer = viewer) =>
    proofModes.isOwnedApplicationOpenProofRequest(chosen, assets, path, app, expectedViewer)
  assert.equal(accepts(), true)
  for (const patch of [{ extensionId: 'foreign' }, { command: 'foreign' }, { digest: 'f'.repeat(64) }]) assert.equal(accepts({ ...candidate, ...patch }), false)
  for (const mode of ['no-view', 'menu-bar'] as const) assert.equal(accepts({ ...candidate, mode }), false)
  for (const path of [join(root, 'owned-document.txt'), join(assets, 'other.txt'), 'file://' + target, target + '/..']) assert.equal(accepts(candidate, path), false)
  for (const app of [{ kind: 'name', value: 'TockLauncher File Check' }, { kind: 'bundleId', value: 'com.tockteam.fake' },
    { kind: 'path', value: viewer + '-other.app' }]) assert.equal(accepts(candidate, target, app as typeof application), false)
  assert.equal(accepts(candidate, target, application, viewer + '-other.app'), false)
  writeFileSync(target, 'Changed owned fixture')
  assert.equal(accepts(), false, 'Changed test bytes cannot acquire the native exception')
  writeFileSync(target, text)
  const linked = join(root, 'linked.txt'); linkSync(target, linked)
  assert.equal(accepts(), false, 'A multiply linked target is not the owned copied asset')
  rmSync(linked); assert.equal(accepts(), true)
  rmSync(target); symlinkSync(join(root, 'foreign.txt'), target); writeFileSync(join(root, 'foreign.txt'), text)
  assert.equal(accepts(), false)
  rmSync(target); writeFileSync(target, text)
  rmSync(viewer, { recursive: true }); mkdirSync(join(root, 'foreign.app')); symlinkSync(join(root, 'foreign.app'), viewer)
  assert.equal(accepts(), false)
})
