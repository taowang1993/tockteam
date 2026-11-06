import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
// @ts-expect-error Reusable first-party private app proof helper.
const { packagedProofScene } = await import('../scripts/raycast-packaged-desktop-proof.mjs')
// @ts-expect-error Reusable first-party native artwork proof helper.
const { verifyPackagedNativeArtwork } = await import('../scripts/raycast-native-artwork-proof-scene.mjs')

test('native artwork proof selects its own scene without combining app effects', () => {
  assert.equal(packagedProofScene({ artworkOnly: true }), 'native-artwork')
  for (const other of ['storageOnly', 'imageOnly', 'nativeOnly', 'iconEditorOnly']) {
    assert.throws(() => packagedProofScene({ artworkOnly: true, [other]: true }), /exclusive proof scene/u)
  }
})

test('native artwork proof refuses plain Node before reading the native file', async () => {
  await assert.rejects(verifyPackagedNativeArtwork('/not/a/native/file', '0'.repeat(64), [], []), /macOS Electron Main/u)
})

test('native artwork CLI rejects installation before reading a package or launching an app', () => {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/raycast-packaged-desktop-proof.mjs', import.meta.url)), '--artwork-only', '--disposable-installed', '--main-display-authorized'], {
    encoding: 'utf8', timeout: 15000, maxBuffer: 65536,
  })
  assert.equal(result.status, 1)
  assert.equal(result.signal, null)
  assert.match(result.stderr, /--artwork-only cannot be combined with --disposable-installed/u)
})
