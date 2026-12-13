import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { types } from 'node:util'
import { runInNewContext } from 'node:vm'
import { crc32, deflateSync } from 'node:zlib'
import { build } from 'esbuild'
import test from 'node:test'

const nativePath = '/private/fixture/menu-native.node'
const adapterBuild = await build({
  entryPoints: [fileURLToPath(new URL('../src/launcher-mac-symbol-renderer.ts', import.meta.url))],
  bundle: true, platform: 'node', format: 'cjs', write: false,
  define: { 'import.meta.url': JSON.stringify('file:///virtual/launcher-mac-symbol-renderer.cjs') },
})
const adapterCode = adapterBuild.outputFiles[0]!.text
const realRequire = createRequire(import.meta.url)

function chunk(type: string, payload: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), payload]), result = Buffer.alloc(payload.length + 12)
  result.writeUInt32BE(payload.length, 0); body.copy(result, 4); result.writeUInt32BE(crc32(body), payload.length + 8)
  return result
}

function png(width: number, height: number, rgb: readonly [number, number, number], ancillary = false): Buffer {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6
  const pixels = Buffer.alloc(height * (width * 4 + 1))
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const offset = y * (width * 4 + 1) + 1 + x * 4
    pixels[offset] = rgb[0]; pixels[offset + 1] = rgb[1]; pixels[offset + 2] = rgb[2]; pixels[offset + 3] = 255
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header),
    ...(ancillary ? [chunk('tEXt', Buffer.from('private\0strip me'))] : []),
    chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0)),
  ])
}

const inputPNG = png(2, 2, [230, 30, 80], true), outputPNG = png(80, 80, [20, 80, 220])
const outputData = `data:image/png;base64,${outputPNG.toString('base64')}`
const flush = async () => { for (let i = 0; i < 4; i++) await new Promise<void>(resolve => setImmediate(resolve)) }

function harness(options: {
  platform?: string; processType?: string; path?: string
  file?: { regular?: boolean; symbolic?: boolean; size?: number }
  native?: Record<string, unknown>
} = {}) {
  const calls: Array<{ type: string; value?: unknown }> = []
  const fs = { lstatSync(path: string) {
    calls.push({ type: 'lstat', value: path }); const file = options.file ?? {}
    return { isFile: () => file.regular ?? true, isSymbolicLink: () => file.symbolic ?? false, size: file.size ?? 4096 }
  } }
  const native = options.native ?? {
    abiVersion: 6, launcherSymbolAbiVersion: 1, launcherArtworkAbiVersion: 1,
    renderLauncherSymbol: async (...args: unknown[]) => { calls.push({ type: 'symbol', value: args }); return outputPNG },
    renderLauncherArtwork: async (...args: unknown[]) => { calls.push({ type: 'artwork', value: args }); return outputPNG },
  }
  const module = { exports: {} as Record<string, unknown> }
  const fakeRequire = (specifier: string): unknown => {
    calls.push({ type: 'require', value: specifier })
    if (specifier === 'node:fs') return fs
    if (specifier === 'node:module') return { createRequire: () => (path: string) => {
      calls.push({ type: 'native-load', value: path }); if (path !== nativePath) throw Error('/private/fixture/load-error'); return native
    } }
    return realRequire(specifier)
  }
  const context = { module, exports: module.exports, require: fakeRequire, process: { platform: options.platform ?? 'darwin', type: options.processType ?? 'browser' }, Buffer, console, setImmediate }
  runInNewContext(adapterCode, context)
  const api = module.exports as { createLauncherMacSymbolRenderer(path: string): Readonly<{
    render(appearance: unknown, current: () => boolean, ...extra: unknown[]): Promise<string>
    renderArtwork(png: Buffer, current: () => boolean, ...extra: unknown[]): Promise<string>
  }> }
  let instance: ReturnType<typeof api.createLauncherMacSymbolRenderer> | undefined, creationError: unknown
  try { instance = api.createLauncherMacSymbolRenderer(options.path ?? nativePath) } catch (error) { creationError = error }
  const renderer = {
    render(appearance: unknown, current: () => boolean, ...extra: unknown[]) {
      if (creationError !== undefined) return Promise.reject(creationError)
      return instance!.render(appearance, current, ...extra)
    },
    renderArtwork(bytes: Buffer, current: () => boolean, ...extra: unknown[]) {
      if (creationError !== undefined) return Promise.reject(creationError)
      return instance!.renderArtwork(bytes, current, ...extra)
    },
  }
  const makeAppearance = (value: unknown): unknown => runInNewContext(`JSON.parse(${JSON.stringify(JSON.stringify(value))})`, context)
  return { renderer, calls, makeAppearance }
}

function safeError(error: unknown): true {
  assert.ok(types.isNativeError(error))
  assert.ok((error as Error).message.length > 0)
  assert.doesNotMatch((error as Error).message, /private|fixture|load-error/i)
  return true
}

test('artwork rendering snapshots and sanitizes one PNG argument before native admission', async () => {
  const calls: unknown[][] = [], entered = Promise.withResolvers<void>(), gate = Promise.withResolvers<Buffer>()
  const native = { abiVersion: 6, launcherSymbolAbiVersion: 1, launcherArtworkAbiVersion: 1,
    renderLauncherSymbol: async () => outputPNG,
    renderLauncherArtwork: async (...args: unknown[]) => { calls.push(args); entered.resolve(); return gate.promise },
  }
  const f = harness({ native }), sourceInContext = runInNewContext(`Buffer.from(${JSON.stringify(inputPNG.toString('base64'))}, 'base64')`, { Buffer }) as Buffer
  const pending = f.renderer.renderArtwork(sourceInContext, () => true)
  await entered.promise
  sourceInContext.fill(0)
  gate.resolve(outputPNG)
  assert.equal(await pending, outputData)
  assert.equal(calls.length, 1)
  assert.equal(calls[0]!.length, 1, 'native artwork bridge receives exactly one argument')
  const admitted = calls[0]![0] as Buffer
  assert.ok(Buffer.isBuffer(admitted)); assert.notEqual(admitted, sourceInContext)
  assert.ok(!admitted.includes(Buffer.from('tEXt')), 'ancillary metadata is stripped before native admission')
  assert.notEqual(admitted.toString('hex'), sourceInContext.toString('hex'))
})

test('bad artwork ABI or entry point disables only artwork while retaining symbol rendering', async () => {
  let getterCalls = 0
  const cases = [
    { version: 0, entry: true }, { version: 1, entry: false }, { version: 1, accessor: true },
  ]
  for (const artwork of cases) {
    const native: Record<string, unknown> = { abiVersion: 6, launcherSymbolAbiVersion: 1, launcherArtworkAbiVersion: artwork.version, renderLauncherSymbol: async () => outputPNG }
    if (artwork.accessor) Object.defineProperty(native, 'renderLauncherArtwork', { get() { getterCalls++; return async () => outputPNG } })
    else if (artwork.entry) native.renderLauncherArtwork = async () => outputPNG
    const f = harness({ native })
    await assert.rejects(f.renderer.renderArtwork(inputPNG, () => true), safeError)
    assert.equal(await f.renderer.render(f.makeAppearance({ symbol: 'heart.fill', tint: 'blue' }), () => true), outputData)
    assert.equal(f.calls.filter(call => call.type === 'native-load').length, 1)
    assert.equal(f.calls.some(call => call.type === 'artwork'), false)
  }
  assert.equal(getterCalls, 0, 'native property accessors are never invoked during capability discovery')
})

test('platform, process, path and packaged-file gates precede native loading', async () => {
  const cases: Array<Parameters<typeof harness>[0]> = [
    { platform: 'linux' }, { processType: 'utility' }, { path: '/private/fixture/other.node' },
    { file: { regular: false } }, { file: { symbolic: true } }, { file: { size: 8 * 1024 * 1024 + 1 } },
  ]
  for (const options of cases) {
    const f = harness(options)
    await assert.rejects(f.renderer.renderArtwork(inputPNG, () => true), safeError)
    assert.equal(f.calls.some(call => call.type === 'native-load'), false)
    assert.equal(f.calls.some(call => call.type === 'artwork'), false)
    if (options?.platform || options?.processType || options?.path) assert.equal(f.calls.some(call => call.type === 'lstat'), false)
  }
})

test('invalid input, extra arguments and lost currentness never leak data or admit stale work', async () => {
  let current = true, resolve!: (value: Buffer) => void
  const gate = new Promise<Buffer>(done => { resolve = done })
  const fCalls: unknown[][] = []
  const f = harness({ native: { abiVersion: 6, launcherSymbolAbiVersion: 1, launcherArtworkAbiVersion: 1,
    renderLauncherSymbol: async () => outputPNG, renderLauncherArtwork: async (...args: unknown[]) => { fCalls.push(args); return gate },
  } })
  const badCrc = Buffer.from(inputPNG); badCrc.writeUInt8(badCrc.readUInt8(badCrc.length - 1) ^ 1, badCrc.length - 1)
  for (const invalid of [Buffer.from('not png'), badCrc, png(0, 1, [1, 2, 3]), png(1025, 1, [1, 2, 3]), Buffer.alloc(65_537)])
    await assert.rejects(f.renderer.renderArtwork(invalid, () => true), safeError)
  await assert.rejects(f.renderer.renderArtwork(inputPNG, () => true, 'extra'), safeError)
  await assert.rejects(f.renderer.renderArtwork(inputPNG, () => false), safeError)
  for (const fake of [null, { type: 'Buffer', data: [...inputPNG] }, new Proxy(Buffer.from(inputPNG), {})])
    await assert.rejects((f.renderer.renderArtwork as (...args: unknown[]) => Promise<string>)(fake, () => true), safeError)
  assert.equal(fCalls.length, 0, 'invalid or stale input does not reach native code')
  const pending = f.renderer.renderArtwork(inputPNG, () => current)
  await flush(); current = false; resolve(outputPNG)
  await assert.rejects(pending, safeError)
  assert.equal(fCalls.length, 1)
})

test('native throws and malformed image output resolve to a fixed generic failure', async () => {
  const outputs: unknown[] = [Buffer.from('not png'), png(79, 80, [1, 2, 3]), Buffer.concat([outputPNG, Buffer.alloc(65_537)]),
    (() => { const bad = Buffer.from(outputPNG); bad.writeUInt8(bad.readUInt8(bad.length - 1) ^ 0xff, bad.length - 1); return bad })(), { image: outputData }]
  for (const output of outputs) {
    const f = harness({ native: { abiVersion: 6, launcherSymbolAbiVersion: 1, launcherArtworkAbiVersion: 1,
      renderLauncherSymbol: async () => outputPNG, renderLauncherArtwork: async () => output } })
    await assert.rejects(f.renderer.renderArtwork(inputPNG, () => true), safeError)
  }
  const thrown = harness({ native: { abiVersion: 6, launcherSymbolAbiVersion: 1, launcherArtworkAbiVersion: 1,
    renderLauncherSymbol: async () => outputPNG, renderLauncherArtwork: async () => { throw Error('/private native failure') } } })
  await assert.rejects(thrown.renderer.renderArtwork(inputPNG, () => true), safeError)
})
