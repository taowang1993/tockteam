import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, openSync, readSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'

const moduleNames = ['launcher-mac-symbol-renderer', 'launcher-extension-appearances', 'user-raycast-launcher-artwork', 'user-raycast-menu-image-data', 'user-raycast-file-icon', 'user-raycast-grid-content', 'user-raycast-menu-raster', 'user-raycast-file-icon-contract', 'user-raycast-files']
const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const fixed = stat => ['dev', 'ino', 'uid', 'mode'].map(key => String(stat[key]))
const digest = bytes => createHash('sha256').update(bytes).digest('hex')

function readBound(path, maximum) {
  assert.equal(realpathSync(path), path)
  const before = lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && before.nlink === 1n && (Number(before.mode) & 0o022) === 0 && before.size >= 0n && before.size <= BigInt(maximum))
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW), bytes = Buffer.alloc(Number(before.size))
  try {
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), identity(before))
    let offset = 0
    while (offset < bytes.length) { const count = readSync(fd, bytes, offset, bytes.length - offset, offset); assert.ok(count > 0); offset += count }
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), identity(before))
  } finally { closeSync(fd) }
  assert.deepEqual(identity(lstatSync(path, { bigint: true })), identity(before))
  return { pin: { path, bytes: bytes.length, sha256: digest(bytes), identity: identity(before) }, bytes }
}

/** Read only a separately pinned, privately transpiled copy of the production factory. */
export function readPrivateNativeOwnerModule(path, sha256) {
  assert.ok(typeof sha256 === 'string' && /^[a-f0-9]{64}$/u.test(sha256), 'Expected a native owner module SHA-256')
  const repo = resolve(import.meta.dirname, '..')
  assert.ok(typeof path === 'string' && basename(path) === 'manifest.json' && dirname(dirname(path)) === join(repo, '.cache') && /^raycast-native-owner-module\.noindex-[A-Za-z0-9]+$/u.test(basename(dirname(path))), 'Expected a private native owner module path')
  const root = dirname(path), folder = lstatSync(root, { bigint: true }), sourceFolder = lstatSync(join(root, 'src'), { bigint: true })
  for (const [name, stat] of [[root, folder], [join(root, 'src'), sourceFolder]]) {
    assert.equal(realpathSync(name), name)
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o777) === 0o700)
  }
  const saved = readBound(path, 65536); assert.equal(saved.pin.sha256, sha256)
  const manifest = JSON.parse(saved.bytes)
  assert.equal(manifest.schema, 'private-native-owner-module/v1'); assert.equal(manifest.root, root)
  assert.deepEqual(fixed(folder), ['dev', 'ino', 'uid', 'mode'].map(key => String(manifest.rootIdentity[key])))
  assert.deepEqual(fixed(sourceFolder), ['dev', 'ino', 'uid', 'mode'].map(key => String(manifest.sourceDirectoryIdentity[key])))
  assert.equal(manifest.entry, 'src/launcher-mac-symbol-renderer.js'); assert.equal(manifest.compiler.version, '6.0.3')
  assert.deepEqual(manifest.thirdPartyRuntimeImports, []); assert.equal(manifest.nativeLoadedDuringBuild, false)
  assert.equal(manifest.sourceBytes, 49059); assert.equal(manifest.sources.length, 9)
  assert.deepEqual(manifest.sources.map(row => row.path).sort(), moduleNames.map(name => join(repo, 'src', name + '.ts')).sort())
  assert.deepEqual(manifest.outputs.map(row => row.relative).sort(), moduleNames.map(name => 'src/' + name + '.js').sort())
  assert.deepEqual(readdirSync(root).sort(), ['manifest.json', 'package.json', 'src'])
  assert.deepEqual(readdirSync(join(root, 'src')).sort(), moduleNames.map(name => name + '.js').sort())
  assert.equal(manifest.package.path, join(root, 'package.json'))
  for (const row of [...manifest.sources, ...manifest.outputs, manifest.package]) {
    if (row.relative !== undefined) assert.equal(row.path, join(root, row.relative))
    const actual = readBound(row.path, 131072)
    assert.equal(actual.pin.bytes, row.bytes); assert.equal(actual.pin.sha256, row.sha256); assert.deepEqual(actual.pin.identity, row.identity)
  }
  assert.equal(readBound(manifest.package.path, 65536).bytes.toString(), '{"type":"module","private":true}\n')
  assert.deepEqual(fixed(lstatSync(root, { bigint: true })), fixed(folder))
  assert.deepEqual(fixed(lstatSync(join(root, 'src'), { bigint: true })), fixed(sourceFolder))
  return saved.pin
}

/** Serialized only into the authenticated inspector of the live owned Main. */
export async function verifyPackagedNativeOwner(nativePath, nativeSha256, moduleProof, packet) {
  if (process.platform !== 'darwin' || process.type !== 'browser') throw Error('Owner proof requires macOS Electron Main')
  const fs = process.getBuiltinModule('fs'), paths = process.getBuiltinModule('path'), crypto = process.getBuiltinModule('crypto')
  const check = (value, message) => { if (!value) throw Error(message) }
  const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex')
  const full = stat => ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => String(stat[key])).join(':')
  const readPin = (pin, maximum) => {
    check(pin && typeof pin.path === 'string' && fs.realpathSync(pin.path) === pin.path, 'Invalid owner proof file path')
    const stat = fs.lstatSync(pin.path, { bigint: true })
    check(stat.isFile() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && stat.nlink === 1n && (Number(stat.mode) & 0o022) === 0 && stat.size > 0n && stat.size <= BigInt(maximum) && stat.size === BigInt(pin.bytes), 'Invalid owner proof file')
    check(full(stat) === ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => pin.identity[key]).join(':'), 'Owner proof identity changed')
    const fd = fs.openSync(pin.path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW), bytes = Buffer.alloc(Number(stat.size))
    try {
      check(full(fs.fstatSync(fd, { bigint: true })) === full(stat), 'Owner proof descriptor changed')
      let offset = 0
      while (offset < bytes.length) { const n = fs.readSync(fd, bytes, offset, bytes.length - offset, offset); check(n > 0, 'Owner proof shortened'); offset += n }
      check(full(fs.fstatSync(fd, { bigint: true })) === full(stat), 'Owner proof changed while reading')
    } finally { fs.closeSync(fd) }
    check(full(fs.lstatSync(pin.path, { bigint: true })) === full(stat) && hash(bytes) === pin.sha256, 'Owner proof digest changed')
    return bytes
  }
  check(typeof nativePath === 'string' && paths.isAbsolute(nativePath) && paths.basename(nativePath) === 'menu-native.node' && fs.realpathSync(nativePath) === nativePath && /^[a-f0-9]{64}$/u.test(nativeSha256), 'Invalid packaged native file')
  const nativeStat = fs.lstatSync(nativePath, { bigint: true }), nativePin = { path: nativePath, bytes: Number(nativeStat.size), sha256: nativeSha256, identity: Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(nativeStat[key])])) }
  readPin(nativePin, 8 * 1024 * 1024)
  const marker = '/.cache/raycast-private-mac-package.noindex-', markerIndex = nativePath.indexOf(marker)
  check(markerIndex > 0 && moduleProof && paths.dirname(paths.dirname(moduleProof.path)) === paths.join(nativePath.slice(0, markerIndex), '.cache') && paths.basename(moduleProof.path) === 'manifest.json' && /^raycast-native-owner-module\.noindex-[A-Za-z0-9]+$/u.test(paths.basename(paths.dirname(moduleProof.path))), 'Invalid private owner module path')
  const manifest = JSON.parse(readPin(moduleProof, 65536)), root = paths.dirname(moduleProof.path)
  check(manifest.schema === 'private-native-owner-module/v1' && manifest.root === root && manifest.entry === 'src/launcher-mac-symbol-renderer.js', 'Invalid owner module manifest')
  const directory = (path, expected) => {
    const stat = fs.lstatSync(path, { bigint: true })
    check(fs.realpathSync(path) === path && stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o777) === 0o700 && ['dev', 'ino', 'uid', 'mode'].every(key => String(stat[key]) === String(expected[key])), 'Owner module directory changed')
  }
  directory(root, manifest.rootIdentity); directory(paths.join(root, 'src'), manifest.sourceDirectoryIdentity)
  const names = ['launcher-mac-symbol-renderer', 'launcher-extension-appearances', 'user-raycast-launcher-artwork', 'user-raycast-menu-image-data', 'user-raycast-file-icon', 'user-raycast-grid-content', 'user-raycast-menu-raster', 'user-raycast-file-icon-contract', 'user-raycast-files']
  check(JSON.stringify(manifest.outputs.map(p => p.relative).sort()) === JSON.stringify(names.map(n => 'src/' + n + '.js').sort()), 'Owner module closure changed')
  check(JSON.stringify(fs.readdirSync(root).sort()) === JSON.stringify(['manifest.json', 'package.json', 'src']) && JSON.stringify(fs.readdirSync(paths.join(root, 'src')).sort()) === JSON.stringify(names.map(n => n + '.js').sort()), 'Owner module namespace changed')
  for (const pin of manifest.outputs) { check(pin.path === paths.join(root, pin.relative), 'Owner module path escaped'); readPin(pin, 131072) }
  check(manifest.package.path === paths.join(root, 'package.json') && readPin(manifest.package, 65536).toString() === '{"type":"module","private":true}\n', 'Owner module package changed')
  check(packet && typeof packet.pngBase64 === 'string' && packet.pngBase64.length <= 87384 && /^[a-f0-9]{64}$/u.test(packet.sha256), 'Invalid owner fixture')
  const png = Buffer.from(packet.pngBase64, 'base64')
  check(png.length >= 45 && png.length <= 65536 && png.toString('base64') === packet.pngBase64 && hash(png) === packet.sha256 && png.readUInt32BE(16) === 12 && png.readUInt32BE(20) === 20, 'Owner fixture changed')
  let quitConfig, quitDirectoryStat
  if (packet.quit !== undefined) {
    const q = packet.quit
    check(q && typeof q === 'object' && !Array.isArray(q) && JSON.stringify(Object.keys(q).sort()) === JSON.stringify(['delayMs', 'directory', 'nonce', 'ownerUrl']), 'Invalid pending-quit options')
    check(typeof q.directory === 'string' && /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+\/unpublished$/u.test(q.directory), 'Invalid private pending-quit output directory')
    check(fs.realpathSync(q.directory) === q.directory, 'Pending-quit output directory is not canonical')
    quitDirectoryStat = fs.lstatSync(q.directory, { bigint: true })
    check(quitDirectoryStat.isDirectory() && !quitDirectoryStat.isSymbolicLink() && quitDirectoryStat.uid === BigInt(process.getuid()) && (Number(quitDirectoryStat.mode) & 0o777) === 0o700, 'Invalid pending-quit output directory owner')
    const expectedUrl = process.getBuiltinModule('url').pathToFileURL(paths.resolve(paths.dirname(nativePath), '../../../app.asar/dist/launcher.html')).href
    check(q.ownerUrl === expectedUrl && q.delayMs === 5000 && typeof q.nonce === 'string' && /^[a-f0-9]{64}$/u.test(q.nonce), 'Invalid pending-quit owner or nonce')
    quitConfig = q
  }
  check(process.features?.require_module === true, 'Synchronous owner module loading is unavailable')
  const require = process.getBuiltinModule('module').createRequire(process.execPath)
  const loaded = require(paths.join(root, manifest.entry))
  check(Object.keys(loaded).length === 1 && typeof loaded.createLauncherMacSymbolRenderer === 'function', 'Owner factory export changed')
  const renderer = loaded.createLauncherMacSymbolRenderer(nativePath), native = require(nativePath)
  check(native.abiVersion === 6 && native.launcherSymbolAbiVersion === 1 && native.launcherArtworkAbiVersion === 1, 'Native owner ABI changed')
  const queued = [], track = promise => { check(promise && typeof promise.then === 'function', 'Renderer must return a promise'); promise.catch(() => {}); queued.push(promise); return promise }
  const tints = ['slate', 'gray', 'zinc', 'brown']
  const busy = () => {
    for (const [invoke, expected] of [[() => native.renderLauncherSymbol('star.fill', '#dc2626'), 'Extension symbol rendering is busy.'], [() => native.renderLauncherArtwork(Buffer.alloc(0)), 'Extension icon rendering is busy.']]) {
      let refused = false
      try { const p = invoke(); if (p && typeof p.then === 'function') track(p) } catch (error) { check(error?.message === expected, 'Unexpected busy refusal'); refused = true }
      check(refused, 'Expected all eight native slots to be occupied')
    }
    return true
  }
  const messages = [...Array(4).fill('The extension symbol is no longer current.'), ...Array(4).fill('The extension icon is no longer current.')]
  if (quitConfig) {
    const q = quitConfig, { app, BrowserWindow } = require('electron')
    check(app.isReady(), 'Pending-quit application is not ready')
    const window = BrowserWindow.getAllWindows().find(w => !w.isDestroyed() && !w.webContents.isDestroyed() && w.webContents.getURL() === q.ownerUrl)
    check(window, 'Pending-quit owner window is missing')
    const alive = () => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.getURL() === q.ownerUrl
    const fixed = stat => ['dev', 'ino', 'uid', 'mode'].map(key => String(stat[key])).join(':')
    const directoryId = fixed(quitDirectoryStat), path = paths.join(q.directory, 'native-pending-quit-' + q.nonce + '.jsonl')
    const fd = fs.openSync(path, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, 0o600)
    const fileId = fixed(fs.fstatSync(fd, { bigint: true }))
    let closed = false, sequence = 0, bytesWritten = 0, pending = 0, settled = 0, staleRejections = 0, attempts = 0, quitObserved = false
    const guard = () => {
      const file = fs.fstatSync(fd, { bigint: true })
      check(fs.realpathSync(q.directory) === q.directory && fixed(fs.lstatSync(q.directory, { bigint: true })) === directoryId, 'Pending-quit output directory changed')
      check(fs.realpathSync(path) === path && fixed(file) === fileId && fixed(fs.lstatSync(path, { bigint: true })) === fileId && file.nlink === 1n && (Number(file.mode) & 0o777) === 0o600, 'Pending-quit event file changed')
    }
    const close = () => { if (closed) return; closed = true; try { fs.closeSync(fd) } catch { /* Parent rejects incomplete output. */ } }
    const record = (event, details) => {
      if (closed) return
      guard()
      const bytes = Buffer.from(JSON.stringify({ schema: 'native-pending-quit-event/v1', nonce: q.nonce, pid: process.pid, sequence: sequence + 1, timeNs: process.hrtime.bigint().toString(), event, details }) + '\n')
      check(sequence < 64 && bytes.length <= 4096 && bytesWritten + bytes.length <= 65536, 'Pending-quit event budget exceeded')
      let offset = 0
      while (offset < bytes.length) { const n = fs.writeSync(fd, bytes, offset, bytes.length - offset); check(n > 0, 'Pending-quit event write stopped'); offset += n }
      fs.fsyncSync(fd); sequence++; bytesWritten += bytes.length; guard()
    }
    const failure = error => { try { record('error', { message: String(error?.message ?? error).slice(0, 512) }) } catch { close() } }
    const observe = operation => (...args) => { try { operation(...args) } catch (error) { failure(error) } }
    try {
      record('armed', { windowId: window.id, delayMs: q.delayMs, nodeVersion: process.version, helperSha256: moduleProof.sha256, nativeSha256, menuAbiVersion: 6, ownerAlive: true })
      const initialIdentity = Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(fs.fstatSync(fd, { bigint: true })[key])]))
      app.on('before-quit', observe(() => { quitObserved = true; attempts++; record('before-quit', { attempt: attempts, pending, ownerAlive: alive() }) }))
      app.on('will-quit', observe(() => record('will-quit', { pending, ownerAlive: alive() })))
      app.on('quit', observe((_event, code) => record('quit', { pending, ownerAlive: alive(), code })))
      process.once('exit', code => { try { record('process-exit', { pending, ownerAlive: alive(), code }) } catch { /* The parent requires a complete app quit and real exit status. */ } finally { close() } })
      setTimeout(() => {
        try {
          check(!quitObserved && alive(), 'Pending-quit owner changed before submission')
          const current = () => !quitObserved && alive()
          for (let index = 0; index < 8; index++) {
            pending++
            const promise = track(index < 4 ? renderer.render({ symbol: 'star.fill', tint: tints[index] }, current) : renderer.renderArtwork(png, current))
            const onSettled = (status, error) => {
              pending--; settled++
              const message = status === 'rejected' ? String(error?.message ?? error) : ''
              if (status === 'rejected' && message === messages[index]) staleRejections++
              record('job-settled', { index, kind: index < 4 ? 'symbol' : 'artwork', status, message, pending, ownerAlive: alive() })
              if (settled === 8) record('all-settled', { jobs: 8, pending, staleRejections })
            }
            void promise.then(() => onSettled('fulfilled'), error => onSettled('rejected', error)).catch(failure)
          }
          record('queued', { jobs: 8, pending })
          check(busy(), 'Pending native queue was not full')
          record('busy', { symbolRefused: true, artworkRefused: true, pending })
        } catch (error) { failure(error) }
        // Observe the existing normal shutdown; do not delay it or prevent its events.
        app.quit()
      }, q.delayMs)
      return { succeeded: true, pid: process.pid, executable: process.execPath, sha256: nativeSha256, moduleProof,
        nodeVersion: process.version, synchronousModuleLoading: true, nativePendingQuitArmed: true, nativeQueuedJobsAtArm: 0,
        nonce: q.nonce, ownerWindowId: window.id, delayMs: q.delayMs, eventFile: { path, initialIdentity, directoryIdentity: Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(quitDirectoryStat[key])])) },
        ownerPredicateBoundToRealAppEvents: true, productionUiOwnerLifecycleVerified: false, nativeWorkCancelled: false, exactEnvironmentDestroyedWhileJobsPending: false, fullNativeArtworkMatrix: false }
    } catch (error) { close(); throw error }
  }
  try {
    let current = true, ownerChecks = 0
    const owner = () => { ownerChecks++; return current }
    const stale = [...tints.map(tint => track(renderer.render({ symbol: 'star.fill', tint }, owner))), ...Array.from({ length: 4 }, () => track(renderer.renderArtwork(png, owner)))]
    check(ownerChecks === 8, 'Owner admission checks changed')
    const initialBusy = busy()
    current = false // Same JS turn, before any native promise continuation can run.
    const cancelled = await Promise.allSettled(stale)
    cancelled.forEach((row, index) => check(row.status === 'rejected' && row.reason?.message === messages[index], 'A stale owner received a drawing result'))
    check(ownerChecks === 16, 'Owner completion checks changed')
    let freshChecks = 0, staleChecks = 0
    const fresh = () => { freshChecks++; return true }, staleBeforeNative = () => { staleChecks++; return false }
    const recovered = [...tints.map(tint => track(renderer.render({ symbol: 'star.fill', tint }, fresh))), ...Array.from({ length: 4 }, () => track(renderer.renderArtwork(png, fresh)))]
    check(freshChecks === 8, 'Recovery owner admission changed')
    const recoveredBusy = busy()
    const preNative = [track(renderer.render({ symbol: 'star.fill', tint: 'red' }, staleBeforeNative)), track(renderer.renderArtwork(png, staleBeforeNative))]
    const before = await Promise.allSettled(preNative)
    before.forEach((row, index) => check(row.status === 'rejected' && row.reason?.message === messages[index === 0 ? 0 : 4], 'Stale owner reached the occupied native queue'))
    check(staleChecks === 2, 'Stale owner should fail its first currentness check')
    const freshResults = await Promise.allSettled(recovered)
    check(freshChecks === 16 && freshResults.every(row => row.status === 'fulfilled'), 'Drawing capacity did not recover after owner invalidation')
    const outputs = freshResults.map((row, index) => {
      check(typeof row.value === 'string' && row.value.startsWith('data:image/png;base64,'), 'Renderer returned invalid PNG data')
      const pngBase64 = row.value.slice('data:image/png;base64,'.length), bytes = Buffer.from(pngBase64, 'base64')
      check(bytes.length >= 33 && bytes.length <= 65536 && bytes.toString('base64') === pngBase64 && bytes.readUInt32BE(16) === 80 && bytes.readUInt32BE(20) === 80, 'Recovery PNG changed')
      return { id: index < 4 ? 'fresh-symbol-' + tints[index] : 'fresh-artwork-' + (index - 4), bytes: bytes.length, sha256: hash(bytes), pngBase64 }
    })
    readPin(nativePin, 8 * 1024 * 1024); readPin(moduleProof, 65536)
    for (const pin of manifest.outputs) readPin(pin, 131072)
    directory(root, manifest.rootIdentity); directory(paths.join(root, 'src'), manifest.sourceDirectoryIdentity)
    return { succeeded: true, pid: process.pid, executable: process.execPath, sha256: nativeSha256, moduleProof, inputSha256: packet.sha256, nodeVersion: process.version, synchronousModuleLoading: true,
      nativeQueuedJobs: 16, rendererRequests: queued.length, peakPendingNativeJobs: 8, initialBusy, recoveredBusy,
      ownerRevokedInSameTaskBeforeNativeContinuation: true, staleCompletionRefusals: 8, stalePreNativeRefusals: 2, oldOwnerChecks: ownerChecks, freshOwnerChecks: freshChecks, staleOwnerChecks: staleChecks,
      allRenderPromisesSettled: true, ownerInvalidationVerified: true, nativeWorkCancelled: false, pendingEnvironmentTeardownVerified: false, fullNativeArtworkMatrix: false, outputs,
      visibleMenuCreated: false, globalInputPosted: false }
  } finally { await Promise.allSettled(queued) }
}

export async function runNativeOwnerProof(page, { evaluateMain, moduleProof, output, phase }) {
  const { createNativeArtworkFixtures } = await import('./raycast-native-artwork-fixtures.mjs')
  const { inspectNativeArtworkImages } = await import('./raycast-native-artwork-pixels.mjs')
  const fixture = createNativeArtworkFixtures()[0], packet = { pngBase64: fixture.png.toString('base64'), sha256: digest(fixture.png) }
  const folder = lstatSync(output, { bigint: true })
  assert.equal(realpathSync(output), output); assert.ok(folder.isDirectory() && !folder.isSymbolicLink() && folder.uid === BigInt(process.getuid()) && (Number(folder.mode) & 0o777) === 0o700)
  const guard = () => { assert.equal(realpathSync(output), output); assert.deepEqual(fixed(lstatSync(output, { bigint: true })), fixed(folder)) }
  const write = (name, bytes) => {
    assert.match(name, /^native-owner-[a-z0-9-]+\.png$/u); assert.ok(bytes.length >= 33 && bytes.length <= 65536); guard()
    const path = join(output, name), fd = openSync(path, 'wx', 0o600)
    try { writeFileSync(fd, bytes); fsyncSync(fd) } finally { closeSync(fd) }
    const actual = readBound(path, 65536); assert.ok(actual.bytes.equals(bytes)); guard()
    return { file: name, bytes: bytes.length, sha256: digest(bytes) }
  }
  const inputPng = write('native-owner-input.png', fixture.png)
  phase('native-owner-invalidation-jobs')
  const result = await evaluateMain(verifyPackagedNativeOwner, [moduleProof, packet], 'native-owner-drawing-jobs')
  assert.equal(result.succeeded, true); assert.equal(result.nativeQueuedJobs, 16); assert.equal(result.rendererRequests, 18)
  assert.equal(result.ownerInvalidationVerified, true); assert.equal(result.allRenderPromisesSettled, true)
  assert.equal(result.staleCompletionRefusals, 8); assert.equal(result.stalePreNativeRefusals, 2); assert.equal(result.initialBusy, true); assert.equal(result.recoveredBusy, true)
  assert.equal(result.inputSha256, packet.sha256); assert.deepEqual(result.moduleProof, moduleProof)
  assert.equal(result.outputs.length, 8)
  const outputPngs = result.outputs.map(row => {
    assert.ok(typeof row.pngBase64 === 'string' && row.pngBase64.length <= 87384)
    const bytes = Buffer.from(row.pngBase64, 'base64'); assert.equal(bytes.toString('base64'), row.pngBase64); assert.equal(bytes.length, row.bytes); assert.equal(digest(bytes), row.sha256)
    return { id: row.id, ...write('native-owner-' + row.id + '.png', bytes) }
  })
  const imageAnalysis = await page.evaluate(inspectNativeArtworkImages, result.outputs)
  assert.equal(imageAnalysis.length, 8); for (const row of imageAnalysis) { assert.equal(row.width, 80); assert.equal(row.height, 80); assert.equal(row.colorSpace, 'srgb'); assert.equal(row.allTransparent, false) }
  const { outputs: _encoded, ...jobs } = result
  guard()
  return { ...jobs, inputPng, outputPngs, imageAnalysis, cancellationVerified: false, pendingEnvironmentTeardownVerified: false, fullNativeArtworkMatrix: false }
}
