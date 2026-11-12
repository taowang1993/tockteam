import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, openSync, readSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join } from 'node:path'
import { fingerprintMacBundleFile } from './raycast-private-bundle.mjs'
import { createNativeSVGArtworkPackets } from './raycast-native-svg-artwork-fixtures.mjs'
import { evaluateNativeSVGArtworkFrames } from './raycast-native-svg-artwork-pixels.mjs'

/** Pin the separately compiled first-party observer without loading it in Node. */
export function readPrivateNativeSVGObserver(path, sha256) {
  assert.ok(typeof sha256 === 'string' && /^[a-f0-9]{64}$/u.test(sha256), 'Expected a native SVG observer SHA-256')
  assert.ok(typeof path === 'string' && isAbsolute(path) && basename(path) === 'native-menu-observer.node', 'Expected a private native SVG observer path')
  assert.equal(realpathSync(path), path)
  const folder = lstatSync(dirname(path), { bigint: true }), before = lstatSync(path, { bigint: true })
  assert.ok(folder.isDirectory() && !folder.isSymbolicLink() && folder.uid === BigInt(process.getuid()) && (Number(folder.mode) & 0o777) === 0o700, 'Observer directory must be private')
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && before.nlink === 1n && (Number(before.mode) & 0o777) === 0o600 && before.size > 0n && before.size <= 8n * 1024n * 1024n, 'Observer must be an owned private regular file')
  const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK), bytes = Buffer.alloc(Number(before.size))
  try {
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), identity(before))
    let offset = 0
    while (offset < bytes.length) { const n = readSync(fd, bytes, offset, bytes.length - offset, offset); assert.ok(n > 0); offset += n }
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), identity(before))
  } finally { closeSync(fd) }
  assert.deepEqual(identity(lstatSync(path, { bigint: true })), identity(before))
  assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256)
  return { path, bytes: bytes.length, sha256, identity: identity(before) }
}

/** Serialized only into the authenticated inspector of the current owned Main.
 * `succeeded` means the bounded readback returned; acceptance is assessed after raw evidence is saved.
 */
export async function verifyPackagedNativeSVGArtwork(nativePath, nativeSha256, observerProof, packets) {
  if (process.platform !== 'darwin' || process.type !== 'browser') throw Error('SVG artwork proof requires macOS Electron Main')
  const fs = process.getBuiltinModule('fs'), paths = process.getBuiltinModule('path'), crypto = process.getBuiltinModule('crypto')
  const check = (value, message) => { if (!value) throw Error(message) }
  const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex')
  const keys = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
  const identity = stat => Object.fromEntries(keys.map(key => [key, String(stat[key])]))
  const same = (a, b) => keys.every(key => String(a[key]) === String(b[key]))
  const readPin = (pin, privateFile) => {
    check(pin && typeof pin.path === 'string' && paths.isAbsolute(pin.path) && fs.realpathSync(pin.path) === pin.path && /^[a-f0-9]{64}$/u.test(pin.sha256), 'Invalid SVG proof file pin')
    const before = fs.lstatSync(pin.path, { bigint: true })
    check(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && before.nlink === 1n && (Number(before.mode) & (privateFile ? 0o077 : 0o022)) === 0 && before.size > 0n && before.size <= 8n * 1024n * 1024n && before.size === BigInt(pin.bytes) && same(identity(before), pin.identity), 'SVG proof file identity changed')
    const fd = fs.openSync(pin.path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK), bytes = Buffer.alloc(Number(before.size))
    try {
      check(same(identity(fs.fstatSync(fd, { bigint: true })), pin.identity), 'SVG proof descriptor changed')
      let offset = 0
      while (offset < bytes.length) { const n = fs.readSync(fd, bytes, offset, bytes.length - offset, offset); check(n > 0, 'SVG proof file shortened'); offset += n }
      check(same(identity(fs.fstatSync(fd, { bigint: true })), pin.identity), 'SVG proof file changed while reading')
    } finally { fs.closeSync(fd) }
    check(same(identity(fs.lstatSync(pin.path, { bigint: true })), pin.identity) && digest(bytes) === pin.sha256, 'SVG proof file digest changed')
  }
  const ids = ['themed-primary', 'fallback-only', 'template-white', 'tint-white', 'circle-mask', 'rounded-rectangle-mask',
    'plain-white-control', 'gradient-left-half-clip', 'gradient-left-half-direct-control', 'white-mask-red-rect',
    'plain-red-mask-control', 'arcs-fixed-line-corner', 'soft-hyphen-plain-ab', 'soft-hyphen-ab',
    'soft-hyphen-positioned-x', 'plain-x-control', 'color-emoji-red', 'color-emoji-blue-shy-spans', 'leading-shy-end-span', 'plain-end-anchor-control']
  check(Array.isArray(packets) && packets.length === ids.length && packets.every((packet, index) => packet?.id === ids[index]), 'Require twenty fixed SVG proof packets')
  const generations = {}, seen = new Set(); let inputBytes = 0
  for (const packet of packets) {
    check(typeof packet.wire === 'string' && Buffer.byteLength(packet.wire) < 256 * 1024, 'SVG proof packet exceeds its bound')
    inputBytes += Buffer.byteLength(packet.wire); check(inputBytes <= 400 * 1024, 'SVG proof corpus exceeds its bound')
    const snapshot = JSON.parse(packet.wire)
    check(/^[a-f0-9-]{36}$/u.test(snapshot.generation) && !seen.has(snapshot.generation), 'Invalid SVG proof generation')
    seen.add(snapshot.generation); generations[packet.id] = snapshot.generation
    check(snapshot.title === 'Owned SVG Menu' && snapshot.symbol === '' && snapshot.loading === false && snapshot.busy === false && snapshot.placeholder === false && Array.isArray(snapshot.rows) && snapshot.rows.length === 1, 'SVG proof status identity changed')
    const row = snapshot.rows[0]
    check(row.kind === 'item' && row.title === 'SVG Artwork' && row.eventId === 'action-0' && row.symbol === '' && row.key === '' && row.modifiers === 0 && row.alternate === false && Array.isArray(row.children) && row.children.length === 0, 'SVG proof row identity changed')
    check(typeof snapshot.image === 'string' && snapshot.image.length <= 1024, 'Invalid mandatory SVG status fallback')
    const fallback = Buffer.from(snapshot.image, 'base64')
    check(fallback.length === 661 && fallback.toString('base64') === snapshot.image && digest(fallback) === '4e0222f966510f377d4f2063d824528ebd97278234e80f5fe0810724f1f47ffd', 'SVG status fallback changed')
    for (const artwork of [snapshot.artwork, row.artwork]) {
      check(artwork && typeof artwork === 'object', 'Missing SVG proof artwork')
      const sources = ['light', 'dark', 'fallbackLight', 'fallbackDark'].map(key => artwork[key]).filter(Boolean)
      check(sources.length === 2 && sources.every(source => typeof source === 'string' && source.startsWith('data:application/vnd.tockteam.svg+json;base64,')), 'SVG proof must use normalized SVG sources')
    }
  }
  check(typeof nativePath === 'string' && paths.isAbsolute(nativePath) && paths.basename(nativePath) === 'menu-native.node' && /^[a-f0-9]{64}$/u.test(nativeSha256), 'Invalid packaged SVG native path')
  check(observerProof && paths.basename(observerProof.path) === 'native-menu-observer.node', 'Invalid private SVG observer path')
  const nativeStat = fs.lstatSync(nativePath, { bigint: true })
  const nativePin = { path: nativePath, bytes: Number(nativeStat.size), sha256: nativeSha256, identity: identity(nativeStat) }
  readPin(nativePin, false); readPin(observerProof, true)
  const folder = fs.lstatSync(paths.dirname(observerProof.path), { bigint: true })
  check(folder.isDirectory() && !folder.isSymbolicLink() && folder.uid === BigInt(process.getuid()) && (Number(folder.mode) & 0o777) === 0o700, 'SVG observer directory must be private')
  const require = process.getBuiltinModule('module').createRequire(process.execPath)
  const native = require(nativePath), observer = require(observerProof.path)
  check(native.abiVersion === 6 && typeof native.create === 'function', 'Production SVG menu ABI changed')
  for (const name of ['install', 'inspect', 'sampleSVGArtwork', 'restore']) check(typeof observer[name] === 'function', 'SVG observer export missing')
  const call = (name, ...args) => {
    const raw = observer[name](...args)
    check(typeof raw === 'string' && Buffer.byteLength(raw) <= 131072, 'SVG observer response exceeded its bound')
    return JSON.parse(raw)
  }
  const result = { succeeded: true, pid: process.pid, executable: process.execPath, sha256: nativeSha256, observerProof,
    generations, frames: [], updateErrors: [], actionCallbacks: 0, trackingCallbacks: 0, cleanupPassed: false,
    popupOpened: false, globalInputPosted: false, fullNativeSVGMatrix: false }
  let installed = false, owner
  try {
    result.installation = call('install'); installed = result.installation.installed === true
    check(installed, 'SVG observer installation failed')
    check(call('inspect').records.length === 0, 'A status item was created before the SVG fixture')
    owner = native.create(() => { result.actionCallbacks++ }, () => { result.trackingCallbacks++ })
    check(owner && typeof owner.update === 'function' && typeof owner.close === 'function', 'Native SVG menu owner missing')
    for (const packet of packets) {
      let updateError
      try { owner.update(packet.wire) } catch (error) {
        updateError = String(error?.message ?? error).slice(0, 512)
        result.updateErrors.push({ id: packet.id, message: updateError })
      }
      for (const appearance of ['light', 'dark']) for (const target of ['status', 'row']) {
        if (updateError) result.frames.push({ id: packet.id, appearance, target, state: 'update-failed', message: updateError })
        else {
          try { result.frames.push({ ...call('sampleSVGArtwork', appearance, target), id: packet.id, target }) }
          catch (error) { result.frames.push({ id: packet.id, appearance, target, state: 'sample-failed', message: String(error?.message ?? error).slice(0, 512) }) }
        }
      }
    }
  } catch (error) { result.failure = String(error?.message ?? error).slice(0, 512) }
  finally {
    try {
      owner?.close()
      // Allow already queued, process-local callbacks to drain after the production close.
      await process.getBuiltinModule('timers/promises').setImmediate()
      if (installed) {
        result.afterClose = call('inspect')
        check(result.afterClose.records.length <= 1 && result.afterClose.records.every(row => row.removed === true), 'A native SVG status item remains live')
        result.restoration = call('restore')
        check(result.restoration.restored === true && result.restoration.removed === result.afterClose.records.length, 'SVG observer restoration failed')
      }
      result.cleanupPassed = true
    } catch (error) { result.cleanupFailure = String(error?.message ?? error).slice(0, 512) }
  }
  try { readPin(nativePin, false); readPin(observerProof, true); result.filePinsUnchanged = true }
  catch (error) { result.filePinsUnchanged = false; result.pinFailure = String(error?.message ?? error).slice(0, 512) }
  return result
}

/** Save the actual return before evaluating success, including all missing/failed images. */
export async function runNativeSVGArtworkProof({ evaluateMain, nativePath, nativeSha256, observerProof, output, phase }) {
  assert.equal(realpathSync(output), output)
  const folder = lstatSync(output, { bigint: true }), fixed = stat => ['dev', 'ino', 'uid', 'mode'].map(key => String(stat[key]))
  assert.ok(folder.isDirectory() && !folder.isSymbolicLink() && folder.uid === BigInt(process.getuid()) && (Number(folder.mode) & 0o777) === 0o700)
  const guard = () => { assert.equal(realpathSync(output), output); assert.deepEqual(fixed(lstatSync(output, { bigint: true })), fixed(folder)) }
  const packets = createNativeSVGArtworkPackets(), generations = Object.fromEntries(packets.map(packet => [packet.id, JSON.parse(packet.wire).generation]))
  phase('native-svg-artwork-readback')
  const result = await evaluateMain(verifyPackagedNativeSVGArtwork, [observerProof, packets], 'native-svg-artwork-owned-images')
  const raw = Buffer.from(JSON.stringify(result, null, 2) + '\n'), sha256 = createHash('sha256').update(raw).digest('hex')
  assert.ok(raw.length > 0 && raw.length <= 2 * 1024 * 1024, 'SVG raw evidence exceeded its bound')
  guard()
  const file = 'native-svg-raw.json', path = join(output, file), fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600)
  try { writeFileSync(fd, raw); fsyncSync(fd); assert.equal(fstatSync(fd).nlink, 1) } finally { closeSync(fd) }
  guard()
  const actual = fingerprintMacBundleFile(path)
  assert.equal(actual.bytes, raw.length); assert.equal(actual.sha256, sha256)
  // Everything below is acceptance. The raw return above remains on failure.
  assert.equal(result.succeeded, true); assert.equal(result.sha256, nativeSha256)
  assert.equal(result.cleanupPassed, true, 'Native SVG cleanup did not complete')
  assert.equal(result.filePinsUnchanged, true, 'Native SVG file pins changed')
  assert.equal(result.failure, undefined, 'Native SVG readback failed')
  assert.equal(result.cleanupFailure, undefined); assert.equal(result.pinFailure, undefined)
  assert.deepEqual(result.updateErrors, [], 'Native SVG update failed')
  assert.equal(result.actionCallbacks, 0); assert.equal(result.trackingCallbacks, 0)
  phase('native-svg-artwork-pixels')
  const pixels = evaluateNativeSVGArtworkFrames(result.frames, generations)
  assert.deepEqual(result.generations, generations)
  assert.equal(result.popupOpened, false); assert.equal(result.globalInputPosted, false); assert.equal(result.fullNativeSVGMatrix, false)
  guard()
  const { frames, ...readback } = result
  return { ...readback, nativePath, rawEvidence: { file, bytes: raw.length, sha256 }, pixels,
    images: frames.map(({ id, appearance, target, rgbaBase64 }) => ({ id, appearance, target, sha256: createHash('sha256').update(Buffer.from(rgbaBase64, 'base64')).digest('hex') })) }
}
