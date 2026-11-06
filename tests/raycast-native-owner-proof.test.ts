import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
// @ts-expect-error Reusable first-party private app proof helper.
const { packagedProofScene } = await import('../scripts/raycast-packaged-desktop-proof.mjs')
// @ts-expect-error Reusable first-party native owner proof helper.
const { verifyPackagedNativeOwner, readPrivateNativeOwnerModule } = await import('../scripts/raycast-native-owner-proof-scene.mjs')

test('native owner proof has an exclusive scene with no extension effects', () => {
  assert.equal(packagedProofScene({ nativeOwnerOnly: true }), 'native-owner')
  for (const other of ['storageOnly', 'imageOnly', 'nativeOnly', 'iconEditorOnly', 'artworkOnly']) {
    assert.throws(() => packagedProofScene({ nativeOwnerOnly: true, [other]: true }), /exclusive proof scene/u)
  }
})

test('native owner CLI refuses installation before reading a package', () => {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/raycast-packaged-desktop-proof.mjs', import.meta.url)), '--native-owner-only', '--disposable-installed', '--main-display-authorized'], {
    encoding: 'utf8', timeout: 15000, maxBuffer: 65536,
  })
  assert.equal(result.status, 1)
  assert.equal(result.signal, null)
  assert.match(result.stderr, /--native-owner-only cannot be combined with --disposable-installed/u)
})

test('native owner proof refuses plain Node before reading any helper or native file', async () => {
  await assert.rejects(verifyPackagedNativeOwner('/not/a/native/file', '0'.repeat(64), {}, {}), /macOS Electron Main/u)
})

test('native owner module requires a bounded digest before any filesystem read', () => {
  assert.throws(() => readPrivateNativeOwnerModule('/not/a/proof/manifest.json', 'bad'), /native owner module SHA-256/u)
})

test('native owner module refuses paths outside its private cache before any read', () => {
  assert.throws(() => readPrivateNativeOwnerModule('/not/a/proof/manifest.json', '0'.repeat(64)), /private native owner module path/u)
})

test('native owner CLI requires its authenticated helper before reading a package', () => {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/raycast-packaged-desktop-proof.mjs', import.meta.url)), '--native-owner-only', '--main-display-authorized'], {
    encoding: 'utf8', timeout: 15000, maxBuffer: 65536,
  })
  assert.equal(result.status, 1)
  assert.equal(result.signal, null)
  assert.match(result.stderr, /A native owner module proof is required/u)
})
