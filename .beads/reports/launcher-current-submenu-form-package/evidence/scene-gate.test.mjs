import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { packagedProofScene } from '/Users/taowang/projects/tockteam/scripts/raycast-packaged-desktop-proof.mjs'

test('installed submenu/Form proof selects an exclusive fixed scene', () => {
  assert.equal(packagedProofScene({ submenuFormOnly: true }), 'submenu-form')
  for (const other of ['formEditingOnly', 'extensionActionsOnly', 'nativeOnly', 'reviewedInstalledOnly']) {
    assert.throws(() => packagedProofScene({ submenuFormOnly: true, [other]: true }), /exclusive proof scene/u)
  }
})

test('installed submenu/Form proof refuses missing installation guards before reading a package', () => {
  for (const flags of [[], ['--disposable-installed']]) {
    const result = spawnSync(process.execPath, [
      '/Users/taowang/projects/tockteam/scripts/raycast-packaged-desktop-proof.mjs',
      '--main-display-authorized', '--submenu-form-only', '--package-proof=/absent/result.json', ...flags,
    ], { encoding: 'utf8', timeout: 5000 })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Submenu and Form verification requires --disposable-installed and --single-install/u)
    assert.doesNotMatch(result.stderr, /ENOENT|Require a private package proof/u)
  }
})
