import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as proofModes from '../src/launcher-proof-mode.ts'
// @ts-expect-error First-party JavaScript proof runner.
import * as runner from '../scripts/raycast-packaged-desktop-proof.mjs'

test('clipboard verification requires a separately approved exclusive disposable install', () => {
  assert.equal(runner.packagedProofScene({ ownedClipboardOnly: true }), 'owned-clipboard')
  assert.throws(() => runner.packagedProofScene({ ownedClipboardOnly: true, ownedApplicationOpenOnly: true }), /exclusive/u)
  assert.equal(typeof runner.assertOwnedClipboardMode, 'function')
  const valid = { scene: 'owned-clipboard', approved: true, disposableInstalled: true, singleInstall: true }
  assert.equal(runner.assertOwnedClipboardMode(valid), true)
  for (const patch of [{ approved: false }, { singleInstall: false }, { disposableInstalled: false }, { approved: 'yes' }]) {
    assert.throws(() => runner.assertOwnedClipboardMode({ ...valid, ...patch }), /clipboard|boolean|installed|single/iu)
  }
  assert.equal(runner.assertOwnedClipboardMode({ scene: 'ordinary' }), false)
  assert.throws(() => runner.assertOwnedClipboardMode({ scene: 'ordinary', approved: true }), /exclusive/iu)
})

test('unapproved clipboard CLI stops before package reads, profile preparation or application launch', () => {
  const result = spawnSync(process.execPath, ['scripts/raycast-packaged-desktop-proof.mjs', '--owned-clipboard-only',
    '--main-display-authorized', '--disposable-installed', '--single-install'], { encoding: 'utf8', timeout: 10000 })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Owned clipboard verification requires explicit effect approval/u)
  assert.doesNotMatch(result.stderr, /ENOENT|Unknown option/u)
})

test('the clipboard scene skips the unrelated menu addon while ordinary native proof still loads it', () => {
  const source = ts.createSourceFile('runner.mjs', readFileSync(new URL('../scripts/raycast-packaged-desktop-proof.mjs', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  let decision: ts.Expression | undefined
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'skipNativeLoad') {
      assert.equal(decision, undefined); decision = node.initializer
    }
    ts.forEachChild(node, visit)
  }
  visit(source); assert.ok(decision)
  const ordinary = { storageOnly: false, imageOnly: false, savedMenuRestoreOnly: false, signedCommandScene: false,
    bundledInstalledOnly: false, reviewedInstalled: false, systemUrlPermissionOnly: false, ownedClipboardOnly: false }
  assert.equal(runInNewContext(decision.getText(source), ordinary), false)
  assert.equal(runInNewContext(decision.getText(source), { ...ordinary, ownedClipboardOnly: true }), true,
    'Clipboard verification must not instantiate the separate menu addon')
})

test('the installed clipboard runner supplies a canonical private profile admitted by Main', () => {
  const source = ts.createSourceFile('runner.mjs', readFileSync(new URL('../scripts/raycast-packaged-desktop-proof.mjs', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  let decision: ts.Expression | undefined
  const visit = (node: ts.Node): void => {
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken
      && node.left.getText(source) === 'profileRoot' && ts.isConditionalExpression(node.right)) {
      assert.equal(decision, undefined); decision = node.right
    }
    ts.forEachChild(node, visit)
  }
  visit(source); assert.ok(decision)
  const root = '/private/owned-installation/transition.noindex', expected = '/private/tmp/raycast-packaged-desktop.noindex-Clip1'
  const ordinary = { ownedWindowCloseOnly: false, ownedWindowOptionsOnly: false, ownedFinderArtworkOnly: false,
    ownedFinderPresentationsOnly: false, ownedHudOnly: false, commandPreferencesOnly: false, ownedClipboardOnly: false,
    ownedFilePickerOnly: false, preferencePickersOnly: false, preferencePickersPreviewOnly: false, keyboardSessionOnly: false,
    privateInstall: {}, root,
    mkdtempSync: (prefix: string) => { assert.equal(prefix, '/tmp/raycast-packaged-desktop.noindex-'); return expected },
    realpathSync: (path: string) => path }
  assert.equal(runInNewContext(decision.getText(source), ordinary), root)
  const profile = runInNewContext(decision.getText(source), { ...ordinary, ownedClipboardOnly: true }) as string
  assert.equal(profile, expected, 'Clipboard proof must receive its own canonical temporary profile')
  const userDataDir = profile + '/user-data'
  const mode = proofModes.resolveLauncherProofMode({ isPackaged: true, packagedSmokeEnabled: true, inactiveRequested: true,
    clipboardApprovalRequested: true, denyEffectsRequested: true, ipcConnected: true, nonce: 'a'.repeat(64),
    explicitUserDataDir: true, userDataDir,
    argv: ['electron', proofModes.LAUNCHER_INSTALLED_FIRST_USE_FLAG, '--user-data-dir=' + userDataDir, proofModes.LAUNCHER_OWNED_CLIPBOARD_PROOF_FLAG] })
  assert.deepEqual(mode.ownedClipboard, proofModes.LAUNCHER_OWNED_CLIPBOARD_FIXTURE)
})
