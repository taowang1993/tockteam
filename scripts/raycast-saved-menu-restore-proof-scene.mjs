import assert from 'node:assert/strict'
import { lstatSync, realpathSync } from 'node:fs'
import { basename, dirname, isAbsolute } from 'node:path'
import { fingerprintMacBundleFile } from './raycast-private-bundle.mjs'

export function readPrivateSavedMenuRestoreModule(path, sha256) {
  assert.match(sha256 ?? '', /^[a-f0-9]{64}$/u)
  assert.ok(typeof path === 'string' && isAbsolute(path) && basename(path) === 'restore.mjs')
  const root = dirname(path)
  assert.match(basename(root), /^tockteam-user-raycast-roster-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.noindex$/u)
  const folder = lstatSync(root), file = lstatSync(path, { bigint: true })
  assert.ok(folder.isDirectory() && folder.uid === process.getuid() && (folder.mode & 0o7777) === 0o700 && realpathSync(root) === root)
  assert.ok(file.isFile() && file.uid === BigInt(process.getuid()) && file.nlink === 1n && (Number(file.mode) & 0o7777) === 0o600 && file.size > 0n && file.size <= 1024n * 1024n)
  const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
  const pin = fingerprintMacBundleFile(path)
  assert.equal(pin.sha256, sha256)
  assert.deepEqual(identity(lstatSync(path, { bigint: true })), identity(file))
  return { path, ...pin, identity: identity(file) }
}

/** Serialized into the authenticated inspector of the current owned app. */
export async function verifyPackagedSavedMenuRestore(nativePath, nativeSha256, moduleProof, userData) {
  const assert = process.getBuiltinModule('node:assert/strict')
  assert.equal(process.platform, 'darwin')
  assert.equal(process.type, 'browser')
  assert.equal(process.arch, 'arm64')
  assert.equal(process.features?.require_module, true)
  const require = process.getBuiltinModule('node:module').createRequire(process.execPath)
  const { app, nativeImage } = require('electron')
  assert.equal(app.isReady(), true)
  assert.equal(app.getPath('userData'), userData)
  const fs = process.getBuiltinModule('node:fs'), path = process.getBuiltinModule('node:path')
  const crypto = process.getBuiltinModule('node:crypto')
  const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex')
  const fixture = path.dirname(moduleProof.path)
  assert.ok(path.basename(moduleProof.path) === 'restore.mjs' && /^tockteam-user-raycast-roster-[0-9a-f-]{36}\.noindex$/u.test(path.basename(fixture)))
  assert.ok(fixture !== userData && !fixture.startsWith(userData + path.sep) && !userData.startsWith(fixture + path.sep))
  assert.equal(fs.realpathSync(moduleProof.path), moduleProof.path)
  const assertNoInstallationMarkers = () => {
    for (const leaf of ['user-raycast-install/current', 'user-raycast-catalog/catalog.v1.json']) {
      assert.throws(() => fs.lstatSync(path.join(userData, 'launcher', leaf)), { code: 'ENOENT' })
    }
  }
  assertNoInstallationMarkers()
  const matches = stat => stat.isFile() && stat.nlink === 1n && Object.entries(moduleProof.identity).every(([key, expected]) => String(stat[key]) === expected)
  assert.ok(Number.isSafeInteger(moduleProof.bytes) && moduleProof.bytes > 0 && moduleProof.bytes <= 1024 * 1024)
  const fd = fs.openSync(moduleProof.path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
  try {
    assert.ok(matches(fs.fstatSync(fd, { bigint: true })))
    const bytes = Buffer.alloc(moduleProof.bytes + 1)
    let offset = 0
    while (offset < bytes.length) {
      const count = fs.readSync(fd, bytes, offset, bytes.length - offset, offset)
      if (count === 0) break
      offset += count
    }
    assert.equal(offset, moduleProof.bytes)
    assert.equal(hash(bytes.subarray(0, offset)), moduleProof.sha256)
    assert.ok(matches(fs.fstatSync(fd, { bigint: true })))
  } finally { fs.closeSync(fd) }
  assert.ok(matches(fs.lstatSync(moduleProof.path, { bigint: true })))
  const native = fs.lstatSync(nativePath)
  assert.ok(path.basename(nativePath) === 'menu-native.node' && fs.realpathSync(nativePath) === nativePath && native.isFile() && native.size > 0 && native.size <= 8 * 1024 * 1024)
  assert.equal(hash(fs.readFileSync(nativePath)), nativeSha256)
  const loaded = require(moduleProof.path)
  assert.deepEqual(Object.keys(loaded), ['runSavedMenuRestore'])
  const result = await loaded.runSavedMenuRestore(fixture, nativePath, nativeImage, () => app.isReady())
  const abiVersion = require(nativePath).abiVersion
  assert.equal(abiVersion, 6)
  assert.ok(matches(fs.lstatSync(moduleProof.path, { bigint: true })))
  assertNoInstallationMarkers()
  return { succeeded: true, pid: process.pid, executable: process.execPath, sha256: nativeSha256,
    moduleSha256: moduleProof.sha256, arch: process.arch, platform: process.platform, type: process.type, versions: { ...process.versions }, abiVersion, appProfileHadNoInstallationMarkers: true, result }
}
