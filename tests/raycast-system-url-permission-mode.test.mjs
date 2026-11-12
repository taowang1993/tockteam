import assert from 'node:assert/strict'
import test from 'node:test'
import { packagedProofScene } from '../scripts/raycast-packaged-desktop-proof.mjs'
import { assertSystemUrlPermissionMode } from '../scripts/raycast-system-url-delivery-proof.mjs'

const approved = {
  scene: 'system-url-permission', approved: true, disposableInstalled: true, singleInstall: true,
  helperProofPath: '/private/tmp/owned-helper/helper-proof.json', helperProofSha256: 'a'.repeat(64),
}

test('permission preparation selects one exclusive scene outside command verification', () => {
  assert.equal(packagedProofScene({ systemUrlPermissionOnly: true }), 'system-url-permission')
  for (const other of ['storageOnly', 'imageOnly', 'nativeOnly', 'savedMenuRestoreOnly', 'openUrlCommandLinkOnly',
    'collectionGridColorSvgOnly', 'reviewedInstalledOnly', 'ownedHudOnly', 'iconEditorOnly']) {
    assert.throws(() => packagedProofScene({ systemUrlPermissionOnly: true, [other]: true }), /exclusive|one.*scene/iu)
  }
})

test('consent mode requires its own approval, fixed private installation and helper pins', () => {
  assert.equal(assertSystemUrlPermissionMode(approved), true)
  assert.equal(assertSystemUrlPermissionMode({ scene: 'native' }), false)
  for (const change of [
    { approved: undefined }, { approved: false }, { approved: 1 },
    { scene: 'open-url-command-link' }, { disposableInstalled: false }, { singleInstall: false },
    { helperProofPath: undefined }, { helperProofPath: 'relative/helper-proof.json' },
    { helperProofPath: '/private/tmp/../foreign/helper-proof.json' },
    { helperProofPath: '/private//tmp/helper-proof.json' }, { helperProofPath: '/private/tmp/\0/helper-proof.json' },
    { helperProofSha256: undefined }, { helperProofSha256: 'A'.repeat(64) }, { helperProofSha256: 'a'.repeat(63) },
  ]) assert.throws(() => assertSystemUrlPermissionMode({ ...approved, ...change }))
  assert.throws(() => assertSystemUrlPermissionMode({ scene: 'system-url-permission' }))
  assert.throws(() => assertSystemUrlPermissionMode({ helperProofPath: approved.helperProofPath }))
})
