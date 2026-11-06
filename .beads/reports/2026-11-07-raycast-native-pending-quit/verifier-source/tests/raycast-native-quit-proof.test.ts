import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
// @ts-expect-error Reusable first-party private app proof helper.
const { packagedProofScene } = await import('../scripts/raycast-packaged-desktop-proof.mjs')

test('native pending-quit proof has an exclusive uninstalled scene', () => {
  assert.equal(packagedProofScene({ nativeQuitOnly: true }), 'native-quit')
  for (const other of ['storageOnly', 'imageOnly', 'nativeOnly', 'iconEditorOnly', 'artworkOnly', 'nativeOwnerOnly']) {
    assert.throws(() => packagedProofScene({ nativeQuitOnly: true, [other]: true }), /exclusive proof scene/u)
  }
})

function invoke(...args: string[]) {
  return spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/raycast-packaged-desktop-proof.mjs', import.meta.url)), '--native-quit-only', '--main-display-authorized', ...args], {
    encoding: 'utf8', timeout: 15000, maxBuffer: 65536,
  })
}

test('native pending-quit CLI refuses installation before package reads', () => {
  const result = invoke('--disposable-installed')
  assert.equal(result.status, 1)
  assert.equal(result.signal, null)
  assert.match(result.stderr, /--native-quit-only cannot be combined with --disposable-installed/u)
})

test('native pending-quit CLI requires its helper before package reads', () => {
  const result = invoke()
  assert.equal(result.status, 1)
  assert.equal(result.signal, null)
  assert.match(result.stderr, /A native quit module proof is required/u)
})
