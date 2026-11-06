import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import type { PathLike } from 'node:fs'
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

test('records the app quit event after the early quit listener emits fake Node exit', async () => {
  const fs = await import('node:fs')
  const path = await import('node:path')
  const crypto = await import('node:crypto')
  const { pathToFileURL } = await import('node:url')
  const fixtureRoot = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-owner-quit-vm-')))
  const outputRoot = realpathSync(mkdtempSync('/private/tmp/raycast-packaged-desktop.noindex-'))
  const unpublished = join(outputRoot, 'unpublished')
  mkdirSync(unpublished, { mode: 0o700 })
  const expectedEventPath = join(unpublished, `native-pending-quit-${'a'.repeat(64)}.jsonl`)
  const hash = (bytes: Buffer) => crypto.createHash('sha256').update(bytes).digest('hex')
  const keys = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'] as const
  const identity = (file: string) => {
    const stat = fs.lstatSync(file, { bigint: true })
    return Object.fromEntries(keys.map(key => [key, String(stat[key])]))
  }
  const pins: Array<{ path: string; bytes: number; sha256: string; identity: Record<string, string> }> = []
  const write = (file: string, content: string) => {
    fs.writeFileSync(file, content, { flag: 'wx', mode: 0o600 })
    const bytes = fs.readFileSync(file)
    const pin = { path: file, bytes: bytes.length, sha256: hash(bytes), identity: identity(file) }
    pins.push(pin)
    return pin
  }
  const moduleProofRoot = join(fixtureRoot, '.cache', 'raycast-native-owner-module.noindex-Fixture')
  const nativeRoot = join(fixtureRoot, '.cache', 'raycast-private-mac-package.noindex-Fixture')
  const sourceRoot = join(moduleProofRoot, 'src')
  for (const directory of [join(fixtureRoot, '.cache'), moduleProofRoot, sourceRoot, nativeRoot]) mkdirSync(directory, { recursive: true, mode: 0o700 })
  const directories = [fixtureRoot, join(fixtureRoot, '.cache'), moduleProofRoot, sourceRoot, nativeRoot, outputRoot, unpublished]
  const folderIdentities = new Map(directories.map(directory => [directory, identity(directory)]))
  let eventPath: string | undefined
  let outputClosed = false
  let fakeExitEmissions = 0
  try {
    const native = write(join(nativeRoot, 'menu-native.node'), 'Inert VM native fixture.\n')
    const packagePin = write(join(moduleProofRoot, 'package.json'), '{"type":"module","private":true}\n')
    const names = ['launcher-mac-symbol-renderer', 'launcher-extension-appearances', 'user-raycast-launcher-artwork', 'user-raycast-menu-image-data', 'user-raycast-file-icon', 'user-raycast-grid-content', 'user-raycast-menu-raster', 'user-raycast-file-icon-contract', 'user-raycast-files']
    const outputs = names.map(name => ({
      ...write(join(sourceRoot, `${name}.js`), 'export const inert = true;\n'),
      relative: `src/${name}.js`,
    }))
    const manifestPath = join(moduleProofRoot, 'manifest.json')
    const moduleProof = write(manifestPath, JSON.stringify({
      schema: 'private-native-owner-module/v1', root: moduleProofRoot,
      rootIdentity: identity(moduleProofRoot), sourceDirectoryIdentity: identity(sourceRoot),
      entry: 'src/launcher-mac-symbol-renderer.js', outputs, package: packagePin,
    }))
    const png = Buffer.alloc(45)
    png.writeUInt32BE(12, 16); png.writeUInt32BE(20, 20)
    const ownerUrl = pathToFileURL(path.resolve(path.dirname(native.path), '../../../app.asar/dist/launcher.html')).href
    const windowState = { destroyed: false }
    const window = {
      id: 71,
      isDestroyed: () => windowState.destroyed,
      webContents: { isDestroyed: () => windowState.destroyed, getURL: () => ownerUrl },
    }
    const app = Object.assign(new EventEmitter(), {
      isReady: () => true,
      quit: () => {
        app.emit('before-quit', { preventDefault() {} })
        windowState.destroyed = true
        app.emit('before-quit', { preventDefault() {} })
        app.emit('will-quit')
        app.emit('quit', {}, 0)
      },
    })
    const fakeProcess = new EventEmitter()
    fakeProcess.on('exit', () => { fakeExitEmissions++ })
    app.on('quit', (_event, code) => fakeProcess.emit('exit', Number(code)))
    const pending = new Promise<unknown>(() => {})
    const renderer = { render: () => pending, renderArtwork: () => pending }
    const nativeExports = {
      abiVersion: 6, launcherSymbolAbiVersion: 1, launcherArtworkAbiVersion: 1,
      renderLauncherSymbol: () => { throw new Error('Extension symbol rendering is busy.') },
      renderLauncherArtwork: () => { throw new Error('Extension icon rendering is busy.') },
    }
    let timerCallback: (() => void) | undefined
    let timerDelay = 0
    let fakeClock = 0n
    let outputFd = -1
    const fakeFs = new Proxy(fs, { get(target, key) {
      if (key === 'openSync') return (file: PathLike, flags: number, mode?: number) => {
        const fd = fs.openSync(file, flags, mode)
        if (String(file) === expectedEventPath) outputFd = fd
        return fd
      }
      if (key === 'closeSync') return (fd: number) => {
        if (fd === outputFd) outputClosed = true
        return fs.closeSync(fd)
      }
      const value: unknown = Reflect.get(target, key, target)
      return typeof value === 'function' ? value.bind(target) : value
    } }) as typeof fs
    const fakeRuntime = {
      platform: 'darwin', type: 'browser', execPath: process.execPath, pid: 91919,
      version: 'v24.20.0', features: { require_module: true },
      getuid: () => process.getuid!(),
      once: fakeProcess.once.bind(fakeProcess),
      hrtime: { bigint: () => ++fakeClock },
      getBuiltinModule: (name: string) => {
        if (name === 'fs') return fakeFs
        if (name === 'path') return path
        if (name === 'crypto') return crypto
        if (name === 'url') return { pathToFileURL }
        if (name === 'module') return { createRequire: () => (specifier: string) => {
          if (specifier === 'electron') return { app, BrowserWindow: { getAllWindows: () => [window] } }
          if (specifier === native.path) return nativeExports
          if (specifier === path.join(moduleProofRoot, 'src', 'launcher-mac-symbol-renderer.js')) return { createLauncherMacSymbolRenderer: () => renderer }
          throw new Error(`Unexpected inert require: ${specifier}`)
        } }
        throw new Error(`Unexpected builtin request: ${name}`)
      },
    }
    const fakeSetTimeout = (callback: () => void, delay: number) => { timerCallback = callback; timerDelay = delay; return 1 }
    const packet = {
      pngBase64: png.toString('base64'), sha256: hash(png),
      quit: { directory: unpublished, nonce: 'a'.repeat(64), delayMs: 5000, ownerUrl },
    }
    const context = { process: fakeRuntime, Buffer, nativePath: native.path, nativeSha256: native.sha256, moduleProof, packet, setTimeout: fakeSetTimeout }
    const result = await runInNewContext('(' + verifyPackagedNativeOwner.toString() + ')(nativePath,nativeSha256,moduleProof,packet)', context, { timeout: 2000 }) as { succeeded: boolean; eventFile: { path: string } }
    eventPath = result.eventFile.path
    assert.equal(result.succeeded, true)
    assert.equal(timerDelay, 5000)
    assert.ok(timerCallback)
    timerCallback()
    const rows = fs.readFileSync(eventPath, 'utf8').trimEnd().split('\n').map(line => JSON.parse(line) as { event: string; details: Record<string, unknown> })
    const eventStat = fs.lstatSync(eventPath, { bigint: true })
    assert.equal(eventStat.isFile(), true)
    assert.equal(eventStat.isSymbolicLink(), false)
    assert.equal(eventStat.uid, BigInt(process.getuid!()))
    assert.equal(eventStat.nlink, 1n)
    assert.equal(Number(eventStat.mode) & 0o777, 0o600)
    assert.equal(rows.find(row => row.event === 'before-quit')?.details.pending, 8)
    assert.equal(rows.filter(row => row.event === 'job-settled').length, 0)
    assert.equal(rows.some(row => row.event === 'error'), false)
    assert.equal(rows.at(-1)?.event, 'quit')
    assert.equal(rows.at(-1)?.details.code, 0)
    assert.equal(windowState.destroyed, true)
    assert.equal(fakeExitEmissions, 1)
  } finally {
    for (const directory of directories) {
      assert.equal(realpathSync(directory), directory)
      const stat = lstatSync(directory, { bigint: true }), before = folderIdentities.get(directory)
      assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid!()) && (Number(stat.mode) & 0o777) === 0o700)
      for (const key of ['dev', 'ino', 'uid', 'mode'] as const) assert.equal(String(stat[key]), before?.[key])
    }
    const expectedEntries = new Map(directories.map(directory => [directory, new Set<string>()]))
    for (const directory of directories) expectedEntries.get(path.dirname(directory))?.add(path.basename(directory))
    for (const pin of pins) expectedEntries.get(path.dirname(pin.path))?.add(path.basename(pin.path))
    if (fs.existsSync(expectedEventPath)) expectedEntries.get(unpublished)?.add(path.basename(expectedEventPath))
    for (const [directory, entries] of expectedEntries) assert.deepEqual(fs.readdirSync(directory).sort(), [...entries].sort())
    for (const pin of pins) {
      assert.deepEqual(identity(pin.path), pin.identity)
      assert.equal(hash(readFileSync(pin.path)), pin.sha256)
    }
    if (eventPath) assert.ok(fs.existsSync(eventPath))
    assert.equal(outputClosed, true)
    rmSync(fixtureRoot, { recursive: true })
    rmSync(outputRoot, { recursive: true })
  }
})
