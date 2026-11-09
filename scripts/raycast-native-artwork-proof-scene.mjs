import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, fstatSync, fsyncSync, lstatSync, openSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fingerprintMacBundleFile } from './raycast-private-bundle.mjs'

/** Serialized only into the authenticated inspector of the current owned Main. */
export async function verifyPackagedNativeArtwork(path, expectedSha256, packets, palette) {
  if (process.platform !== 'darwin' || process.type !== 'browser') throw Error('Artwork proof requires macOS Electron Main')
  const fs = process.getBuiltinModule('fs'), paths = process.getBuiltinModule('path'), crypto = process.getBuiltinModule('crypto')
  const check = (value, message) => { if (!value) throw Error(message) }
  const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex')
  const identity = stat => ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => String(stat[key])).join(':')
  check(typeof path === 'string' && paths.isAbsolute(path) && paths.basename(path) === 'menu-native.node' && fs.realpathSync(path) === path, 'Invalid packaged native path')
  check(typeof expectedSha256 === 'string' && /^[a-f0-9]{64}$/u.test(expectedSha256), 'Invalid packaged native digest')
  const stat = fs.lstatSync(path, { bigint: true })
  check(stat.isFile() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && stat.size > 0n && stat.size <= 8n * 1024n * 1024n, 'Invalid packaged native file')
  const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
  let nativeBytes
  try {
    check(identity(fs.fstatSync(fd, { bigint: true })) === identity(stat), 'Native file identity changed')
    nativeBytes = Buffer.alloc(Number(stat.size))
    let offset = 0
    while (offset < nativeBytes.length) {
      const count = fs.readSync(fd, nativeBytes, offset, nativeBytes.length - offset, offset)
      check(count > 0, 'Native file shortened'); offset += count
    }
    check(identity(fs.fstatSync(fd, { bigint: true })) === identity(stat), 'Native file changed while reading')
  } finally { fs.closeSync(fd) }
  check(identity(fs.lstatSync(path, { bigint: true })) === identity(stat) && digest(nativeBytes) === expectedSha256, 'Packaged native file changed')
  const dimensions = new Map([['asymmetric-tight', [12, 20]], ['asymmetric-padded', [30, 40]], ['transparent-blank', [8, 8]], ['malformed-decode', [12, 20]]])
  check(Array.isArray(packets) && packets.length === 4 && new Set(packets.map(p => p?.id)).size === 4, 'Require four distinct artwork fixtures')
  const inputs = new Map(packets.map(packet => {
    const size = dimensions.get(packet?.id)
    check(size && packet.width === size[0] && packet.height === size[1], 'Artwork fixture dimensions changed')
    check(typeof packet.pngBase64 === 'string' && packet.pngBase64.length <= 87384, 'Artwork fixture exceeds its bound')
    const bytes = Buffer.from(packet.pngBase64, 'base64')
    check(bytes.length >= 45 && bytes.length <= 65536 && bytes.toString('base64') === packet.pngBase64, 'Invalid artwork fixture encoding')
    check(digest(bytes) === packet.sha256, 'Artwork fixture digest changed')
    check(bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' && bytes.readUInt32BE(8) === 13 && bytes.toString('ascii', 12, 16) === 'IHDR', 'Invalid fixture PNG header')
    check(bytes.readUInt32BE(16) === size[0] && bytes.readUInt32BE(20) === size[1], 'Fixture PNG dimensions changed')
    return [packet.id, bytes]
  }))
  check(Array.isArray(palette) && palette.length === 18 && new Set(palette.map(p => p?.id)).size === 18, 'Require eighteen distinct palette colors')
  for (const color of palette) check(typeof color.id === 'string' && /^[a-z0-9-]{1,40}$/u.test(color.id) && typeof color.color === 'string' && /^#[a-f0-9]{6}$/u.test(color.color), 'Invalid fixture palette')
  const module = process.getBuiltinModule('module').createRequire(process.execPath)(path)
  check(module.abiVersion === 6 && module.launcherSymbolAbiVersion === 1 && module.launcherArtworkAbiVersion === 1, 'Packaged drawing ABI changed')
  check(typeof module.renderLauncherSymbol === 'function' && typeof module.renderLauncherArtwork === 'function', 'Packaged drawing exports missing')
  const queued = []
  const track = value => {
    check(value && typeof value.then === 'function', 'Native drawing must return a promise')
    value.catch(() => {}); queued.push(value); return value
  }
  const describe = (bytes, id, retain = true) => {
    check(Buffer.isBuffer(bytes) && bytes.length >= 33 && bytes.length <= 65536, 'Invalid native PNG body')
    check(bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' && bytes.toString('ascii', 12, 16) === 'IHDR', 'Invalid native PNG header')
    check(bytes.readUInt32BE(16) === 80 && bytes.readUInt32BE(20) === 80, 'Native output canvas changed')
    return { id, bytes: bytes.length, sha256: digest(bytes), pixels: [80, 80], ...(retain ? { pngBase64: bytes.toString('base64') } : {}) }
  }
  const expectSynchronous = (operation, message) => {
    let value
    try { value = operation() } catch (error) { check(error?.message === message, 'Unexpected native refusal: ' + String(error)); return true }
    if (value && typeof value.then === 'function') track(value)
    throw Error('Expected synchronous native refusal: ' + message)
  }
  const expectRejected = async (task, message) => {
    let rejected = false
    try { await task } catch (error) { check(error?.message === message, 'Unexpected native rejection: ' + String(error)); rejected = true }
    check(rejected, 'Native invalid input unexpectedly succeeded'); return true
  }
  try {
    const mixedBatch = async prefix => {
      const mixed = []
      for (let index = 0; index < 4; index++) mixed.push(track(module.renderLauncherSymbol('star.fill', palette[index].color)))
      for (const id of ['asymmetric-tight', 'asymmetric-padded', 'transparent-blank', 'asymmetric-tight']) mixed.push(track(module.renderLauncherArtwork(inputs.get(id))))
      const symbolBusy = expectSynchronous(() => module.renderLauncherSymbol('star.fill', palette[0].color), 'Extension symbol rendering is busy.')
      const artworkBusy = expectSynchronous(() => module.renderLauncherArtwork(Buffer.alloc(0)), 'Extension icon rendering is busy.')
      const settled = await Promise.allSettled(mixed)
      check(settled.every(row => row.status === 'fulfilled'), 'An admitted mixed drawing job failed')
      return { admitted: 8, symbolJobs: 4, artworkJobs: 4, symbolBusy, artworkBusy, outputs: settled.map((row, index) => describe(row.value, prefix + index, false)) }
    }
    const mixed = await mixedBatch('initial-mixed-')
    const outputs = []
    for (const id of ['asymmetric-tight', 'asymmetric-padded', 'transparent-blank']) outputs.push(describe(await track(module.renderLauncherArtwork(inputs.get(id))), id))
    const malformedDecodeRejected = await expectRejected(track(module.renderLauncherArtwork(inputs.get('malformed-decode'))), 'The extension icon could not be drawn.')
    const missingSymbolRejected = await expectRejected(track(module.renderLauncherSymbol('tockteam.proof.missing.symbol.20261107', palette[0].color)), 'The extension icon could not be drawn.')
    const badDimensions = Buffer.from(inputs.get('asymmetric-tight')); badDimensions.writeUInt32BE(0, 16)
    const invalidArgumentsRejected = [
      expectSynchronous(() => module.renderLauncherArtwork(Buffer.alloc(0)), 'Invalid extension artwork.'),
      expectSynchronous(() => module.renderLauncherArtwork(Buffer.alloc(65537)), 'Invalid extension artwork.'),
      expectSynchronous(() => module.renderLauncherArtwork(badDimensions), 'Invalid extension artwork.'),
      expectSynchronous(() => module.renderLauncherArtwork(inputs.get('asymmetric-tight'), 1), 'Invalid extension artwork.'),
    ].every(Boolean)
    const afterFailures = await mixedBatch('after-failures-')
    for (const color of palette) outputs.push(describe(await track(module.renderLauncherSymbol('star.fill', color.color)), 'symbol-' + color.id))
    for (const name of ['circle', 'circle.fill', 'square.fill']) {
      outputs.push(describe(await track(module.renderLauncherSymbol(name, palette[0].color)), 'glyph-' + name.replace('.', '-')))
    }
    const recoveredArtwork = describe(await track(module.renderLauncherArtwork(inputs.get('asymmetric-tight'))), 'recovered-artwork', false)
    check(recoveredArtwork.sha256 === outputs[0].sha256, 'Artwork did not recover after rejected drawing jobs')
    check(identity(fs.lstatSync(path, { bigint: true })) === identity(stat), 'Native file identity changed during drawing')
    return { succeeded: true, pid: process.pid, executable: process.execPath, sha256: expectedSha256, abiVersion: 6,
      inputs: packets.map(packet => ({ id: packet.id, width: packet.width, height: packet.height, sha256: packet.sha256 })), outputs,
      mixed, afterFailures, queuedJobs: queued.length,
      malformedDecodeRejected, missingSymbolRejected, invalidArgumentsRejected, recoveredArtwork, allQueuedJobsSettled: true,
      symbolGlyphIdentityVerified: false, cancellationVerified: false, pendingEnvironmentTeardownVerified: false, fullNativeArtworkMatrix: false,
      visibleMenuCreated: false, globalInputPosted: false }
  } finally { await Promise.allSettled(queued) }
}

/** Analyze the real native outputs in the existing sandboxed Launcher renderer. */
export async function runNativeArtworkProof(page, { evaluateMain, nativePath, nativeSha256, output, phase }) {
  const { createNativeArtworkFixtures } = await import('./raycast-native-artwork-fixtures.mjs')
  const { inspectNativeArtworkImages, assertNativeArtworkImages } = await import('./raycast-native-artwork-pixels.mjs')
  const { LAUNCHER_EXTENSION_TINTS } = await import('../src/launcher-extension-appearances.ts')
  const fixtures = createNativeArtworkFixtures(), palette = LAUNCHER_EXTENSION_TINTS.map(({ id, color }) => ({ id, color }))
  const digest = bytes => createHash('sha256').update(bytes).digest('hex')
  const packets = fixtures.map(({ id, width, height, png }) => ({ id, width, height, pngBase64: png.toString('base64'), sha256: digest(png) }))
  const fixed = stat => ['dev', 'ino', 'uid', 'mode'].map(key => String(stat[key]))
  assert.equal(realpathSync(output), output)
  const directory = lstatSync(output, { bigint: true })
  assert.ok(directory.isDirectory() && !directory.isSymbolicLink() && directory.uid === BigInt(process.getuid()) && (Number(directory.mode) & 0o077) === 0)
  const guard = () => { assert.equal(realpathSync(output), output); assert.deepEqual(fixed(lstatSync(output, { bigint: true })), fixed(directory)) }
  const writePNG = (name, bytes) => {
    assert.match(name, /^native-(input|output)-[a-z0-9-]+\.png$/u)
    assert.ok(Buffer.isBuffer(bytes) && bytes.length >= 33 && bytes.length <= 65536)
    guard()
    const path = join(output, name), fd = openSync(path, 'wx', 0o600)
    try { writeFileSync(fd, bytes); fsyncSync(fd); assert.equal(fstatSync(fd).nlink, 1) } finally { closeSync(fd) }
    guard()
    const actual = fingerprintMacBundleFile(path)
    assert.equal(actual.bytes, bytes.length); assert.equal(actual.sha256, digest(bytes))
    return { file: name, bytes: actual.bytes, sha256: actual.sha256 }
  }
  phase('native-artwork-input-fixtures')
  const inputPngs = fixtures.map(({ id, png }) => ({ id, ...writePNG('native-input-' + id + '.png', png) }))
  const result = await evaluateMain(verifyPackagedNativeArtwork, [packets, palette], 'native-artwork-drawing-jobs')
  assert.equal(result.succeeded, true); assert.equal(result.sha256, nativeSha256)
  assert.equal(result.allQueuedJobsSettled, true)
  assert.equal(result.queuedJobs, 43)
  for (const batch of [result.mixed, result.afterFailures]) {
    assert.equal(batch.admitted, 8); assert.equal(batch.symbolBusy, true); assert.equal(batch.artworkBusy, true)
  }
  assert.deepEqual(result.inputs.map(({ id, sha256 }) => ({ id, sha256 })), packets.map(({ id, sha256 }) => ({ id, sha256 })))
  const expectedIds = ['asymmetric-tight', 'asymmetric-padded', 'transparent-blank', ...palette.map(p => 'symbol-' + p.id),
    'glyph-circle', 'glyph-circle-fill', 'glyph-square-fill']
  assert.deepEqual(result.outputs.map(row => row.id).sort(), [...expectedIds].sort())
  phase('native-artwork-output-pixels')
  const nativeOutputs = result.outputs.map(row => {
    assert.ok(typeof row.pngBase64 === 'string' && row.pngBase64.length <= 87384)
    const bytes = Buffer.from(row.pngBase64, 'base64')
    assert.equal(bytes.toString('base64'), row.pngBase64)
    assert.equal(bytes.length, row.bytes); assert.equal(digest(bytes), row.sha256)
    assert.deepEqual(row.pixels, [80, 80]); assert.equal(bytes.readUInt32BE(16), 80); assert.equal(bytes.readUInt32BE(20), 80)
    return { id: row.id, pngBase64: row.pngBase64, sha256: row.sha256, ...writePNG('native-output-' + row.id + '.png', bytes) }
  })
  const imageAnalysis = await page.evaluate(inspectNativeArtworkImages, nativeOutputs.map(({ id, pngBase64, sha256 }) => ({ id, pngBase64, sha256 })))
  const pixels = assertNativeArtworkImages(imageAnalysis, palette)
  assert.equal(pixels.passed, true)
  const { outputs: _encodedOutputs, ...jobs } = result
  guard()
  return { ...jobs, nativePath, inputPngs, outputPngs: nativeOutputs.map(({ pngBase64: _bytes, ...row }) => row), imageAnalysis, pixels,
    pixelCasesPassed: true, symbolGlyphIdentityVerified: true, cancellationVerified: false, pendingEnvironmentTeardownVerified: false, fullNativeArtworkMatrix: false }
}
