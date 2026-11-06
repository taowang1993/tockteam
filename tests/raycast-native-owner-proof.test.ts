import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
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

test('serialized native owner loader works in a context without a dynamic import callback', async () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-owner-loader-')))
  const keys = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'] as const
  const fileIdentity = (path: string) => {
    const stat = lstatSync(path, { bigint: true })
    return Object.fromEntries(keys.map(key => [key, String(stat[key])]))
  }
  const rootIdentity = fileIdentity(root)
  const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
  const pins: Array<{ path: string; bytes: number; sha256: string; identity: Record<string, string> }> = []
  const write = (path: string, content: string) => {
    writeFileSync(path, content, { flag: 'wx', mode: 0o600 })
    const bytes = readFileSync(path), pin = { path, bytes: bytes.length, sha256: hash(bytes), identity: fileIdentity(path) }
    pins.push(pin)
    return pin
  }
  try {
    const cache = join(root, '.cache'), nativeRoot = join(cache, 'raycast-private-mac-package.noindex-fixture'), moduleRoot = join(cache, 'raycast-native-owner-module.noindex-fixture')
    for (const path of [cache, nativeRoot, moduleRoot, join(moduleRoot, 'src')]) mkdirSync(path, { mode: 0o700 })
    // The sentinel throws before a native load; the .node file is inert text.
    const native = write(join(nativeRoot, 'menu-native.node'), 'Not a native addon.\n')
    const packagePin = write(join(moduleRoot, 'package.json'), '{"type":"module","private":true}\n')
    const names = ['launcher-mac-symbol-renderer', 'launcher-extension-appearances', 'user-raycast-launcher-artwork', 'user-raycast-menu-image-data', 'user-raycast-file-icon', 'user-raycast-grid-content', 'user-raycast-menu-raster', 'user-raycast-file-icon-contract', 'user-raycast-files']
    const outputs = names.map(name => ({ ...write(join(moduleRoot, 'src', name + '.js'), name === 'launcher-mac-symbol-renderer'
      ? "export function createLauncherMacSymbolRenderer() { throw Error('Owner proof loader reached the factory') }\n"
      : 'export const fixture = true;\n'), relative: 'src/' + name + '.js' }))
    const moduleProof = write(join(moduleRoot, 'manifest.json'), JSON.stringify({ schema: 'private-native-owner-module/v1', root: moduleRoot, rootIdentity: fileIdentity(moduleRoot), sourceDirectoryIdentity: fileIdentity(join(moduleRoot, 'src')), entry: 'src/launcher-mac-symbol-renderer.js', outputs, package: packagePin }))
    const png = Buffer.alloc(45); png.writeUInt32BE(12, 16); png.writeUInt32BE(20, 20)
    const context = {
      process: { platform: 'darwin', type: 'browser', execPath: process.execPath, getuid: () => process.getuid!(), getBuiltinModule: process.getBuiltinModule.bind(process), features: process.features },
      Buffer, nativePath: native.path, nativeSha256: native.sha256, moduleProof,
    }
    const packet = { pngBase64: png.toString('base64'), sha256: hash(png) }
    const evaluate = (value: unknown) => runInNewContext('(' + verifyPackagedNativeOwner.toString() + ')(nativePath,nativeSha256,moduleProof,packet)', { ...context, packet: value }, { timeout: 1000 })
    await assert.rejects(evaluate(packet), /Owner proof loader reached the factory/u)
    await assert.rejects(evaluate({ ...packet, quit: { directory: '/not/an/owned/output', nonce: 'a'.repeat(64), delayMs: 5000, ownerUrl: 'file:///not/an/owner' } }), /private pending-quit output directory/u)
  } finally {
    assert.equal(realpathSync(root), root)
    const current = fileIdentity(root)
    for (const key of ['dev', 'ino', 'uid', 'mode']) assert.equal(current[key], rootIdentity[key])
    for (const pin of pins) { assert.deepEqual(fileIdentity(pin.path), pin.identity); assert.equal(hash(readFileSync(pin.path)), pin.sha256) }
    rmSync(root, { recursive: true })
  }
})
