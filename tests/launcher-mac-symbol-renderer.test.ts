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
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false,
  define: { 'import.meta.url': JSON.stringify('file:///virtual/launcher-mac-symbol-renderer.cjs') },
})
const adapterCode = adapterBuild.outputFiles[0]!.text
const realRequire = createRequire(import.meta.url)

function chunk(type: string, payload: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), payload])
  const result = Buffer.alloc(payload.length + 12)
  result.writeUInt32BE(payload.length, 0)
  body.copy(result, 4)
  result.writeUInt32BE(crc32(body), payload.length + 8)
  return result
}

function png(width = 80, height = 80): Buffer {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4)
  header[8] = 8; header[9] = 6
  const pixels = Buffer.alloc(height * (width * 4 + 1))
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))])
}

const validPNG = png()
const validData = `data:image/png;base64,${validPNG.toString('base64')}`
const flush = async () => { for (let i = 0; i < 4; i++) await new Promise<void>(resolve => setImmediate(resolve)) }

function harness(options: {
  platform?: string
  processType?: string
  path?: string
  file?: { regular?: boolean; symbolic?: boolean; size?: number }
  native?: Record<string, unknown>
} = {}) {
  const calls: Array<{ type: string; value?: unknown }> = []
  const fs = {
    lstatSync(path: string) {
      calls.push({ type: 'lstat', value: path })
      const file = options.file ?? {}
      return { isFile: () => file.regular ?? true, isSymbolicLink: () => file.symbolic ?? false, size: file.size ?? 4096 }
    },
  }
  const native = options.native ?? {
    abiVersion: 6,
    launcherSymbolAbiVersion: 1,
    renderLauncherSymbol: async (...args: unknown[]) => {
      calls.push({ type: 'render', value: args })
      return validPNG
    },
  }
  const module = { exports: {} as Record<string, unknown> }
  const fakeRequire = (specifier: string): unknown => {
    calls.push({ type: 'require', value: specifier })
    if (specifier === 'node:fs') return fs
    if (specifier === 'node:module') return { createRequire: () => (path: string) => {
      calls.push({ type: 'native-load', value: path })
      if (path !== nativePath) throw Error('/private/fixture/native-load-error')
      return native
    } }
    return realRequire(specifier)
  }
  const context = { module, exports: module.exports, require: fakeRequire, process: { platform: options.platform ?? 'darwin', type: options.processType ?? 'browser' }, Buffer, console, setImmediate }
  runInNewContext(adapterCode, context)
  const api = module.exports as { createLauncherMacSymbolRenderer(path: string): Readonly<{
    render(appearance: unknown, isCurrent: () => boolean): Promise<string>
    renderArtwork(png: Buffer, isCurrent: () => boolean): Promise<string>
    close?(): void
  }> }
  let nativeRenderer: ReturnType<typeof api.createLauncherMacSymbolRenderer> | undefined, creationError: unknown
  try { nativeRenderer = api.createLauncherMacSymbolRenderer(options.path ?? nativePath) } catch (error) { creationError = error }
  const renderer = {
    render(appearance: unknown, isCurrent: () => boolean): Promise<string> {
      if (creationError !== undefined) return Promise.reject(creationError)
      return nativeRenderer!.render(appearance, isCurrent)
    },
    renderArtwork(png: Buffer, isCurrent: () => boolean): Promise<string> {
      if (creationError !== undefined) return Promise.reject(creationError)
      return nativeRenderer!.renderArtwork(png, isCurrent)
    },
    close(): void { nativeRenderer?.close?.() },
  }
  const makeAppearance = (value: unknown): unknown => runInNewContext(`JSON.parse(${JSON.stringify(JSON.stringify(value))})`, context)
  return { context, renderer, calls, makeAppearance }
}

function messageWithoutPrivateDetails(error: unknown): true {
  assert.ok(types.isNativeError(error))
  const message = (error as Error).message
  assert.ok(message.length > 0)
  assert.doesNotMatch(message, /private|fixture|native-load-error/i)
  return true
}

test('loads the gated packaged bridge and returns canonical PNG data for an immutable symbol request', async () => {
  const f = harness()
  const input = f.makeAppearance({ symbol: 'heart.fill', tint: 'blue' })
  const result = await f.renderer.render(input, () => true)
  assert.equal(result, validData)
  assert.deepEqual(f.calls.filter(call => call.type === 'native-load').map(call => call.value), [nativePath])
  assert.deepEqual(f.calls.filter(call => call.type === 'render').map(call => call.value), [['heart.fill', '#2563eb']])
})

test('platform, process type, path, file identity and size gates fail before native load', async () => {
  const cases: Array<Parameters<typeof harness>[0]> = [
    { platform: 'linux' },
    { processType: 'utility' },
    { path: '/private/fixture/other.node' },
    { file: { regular: false } },
    { file: { symbolic: true } },
    { file: { size: 8 * 1024 * 1024 + 1 } },
  ]
  for (const options of cases) {
    const f = harness(options)
    await assert.rejects(f.renderer.render(f.makeAppearance({ symbol: 'sparkles', tint: 'violet' }), () => true), messageWithoutPrivateDetails)
    assert.equal(f.calls.some(call => call.type === 'native-load'), false, 'platform, process, path and file gates never load the native module')
    assert.equal(f.calls.some(call => call.type === 'render'), false)
    if (options?.platform || options?.processType || options?.path) assert.equal(f.calls.some(call => call.type === 'lstat'), false, 'hard gates run before filesystem inspection')
  }
})

test('ABI and entry-point validation happens after guarded native loading but before rendering', async () => {
  const cases = [
    { abiVersion: 5, launcherSymbolAbiVersion: 1, renderLauncherSymbol: async () => validPNG },
    { abiVersion: 6, launcherSymbolAbiVersion: 0, renderLauncherSymbol: async () => validPNG },
    { abiVersion: 6, launcherSymbolAbiVersion: 1 },
  ]
  for (const native of cases) {
    const f = harness({ native })
    await assert.rejects(f.renderer.render(f.makeAppearance({ symbol: 'sparkles', tint: 'violet' }), () => true), messageWithoutPrivateDetails)
    assert.equal(f.calls.filter(call => call.type === 'native-load').length, 1)
    assert.equal(f.calls.filter(call => call.type === 'lstat').length, 1)
    assert.equal(f.calls.some(call => call.type === 'render'), false)
  }
})

test('rejects malformed appearance data and checks currentness before and after asynchronous rendering', async () => {
  const calls: unknown[][] = []
  let resolve!: (value: Buffer) => void, current = true
  const gate = new Promise<Buffer>(done => { resolve = done })
  const f = harness({ native: { abiVersion: 6, launcherSymbolAbiVersion: 1, renderLauncherSymbol: async (...args: unknown[]) => { calls.push(args); return gate } } })
  for (const invalid of [
    { symbol: '../path', tint: 'blue' }, { symbol: 'sparkles', tint: 'system' },
    { symbol: 'sparkles', tint: 'blue', path: '/private/image' },
  ]) await assert.rejects(f.renderer.render(f.makeAppearance(invalid), () => true), messageWithoutPrivateDetails)
  await assert.rejects(f.renderer.render(f.makeAppearance({ symbol: 'sparkles', tint: 'blue' }), () => false), messageWithoutPrivateDetails)
  assert.equal(calls.length, 0, 'invalid or stale requests do not call native code')

  const input = f.makeAppearance({ symbol: 'sparkles', tint: 'green' }) as { symbol: string; tint: string }
  const pending = f.renderer.render(input, () => current)
  await flush()
  input.symbol = 'changed.after.submit'
  current = false
  resolve(validPNG)
  await assert.rejects(pending, messageWithoutPrivateDetails)
  assert.deepEqual(calls, [['sparkles', '#15803d']], 'the native call uses the pre-await appearance snapshot')
})

test('invalid native image results are rejected with a fixed generic error', async () => {
  const outputs: unknown[] = [
    Buffer.from('not png'), png(79, 80), Buffer.concat([png(), Buffer.alloc(65_537)]),
    (() => { const bad = png(); bad[bad.length - 1] = bad[bad.length - 1]! ^ 0xff; return bad })(),
    { source: validData },
  ]
  for (const output of outputs) {
    const f = harness({ native: { abiVersion: 6, launcherSymbolAbiVersion: 1, renderLauncherSymbol: async () => output } })
    await assert.rejects(f.renderer.render(f.makeAppearance({ symbol: 'sparkles', tint: 'blue' }), () => true), messageWithoutPrivateDetails)
  }
  const rejected = harness({ native: { abiVersion: 6, launcherSymbolAbiVersion: 1, renderLauncherSymbol: async () => { throw Error('/private native detail') } } })
  await assert.rejects(rejected.renderer.render(rejected.makeAppearance({ symbol: 'sparkles', tint: 'blue' }), () => true), messageWithoutPrivateDetails)
})

test('closing a renderer cancels only its own pending symbol and artwork requests', async () => {
  const symbol = Promise.withResolvers<Buffer>(), artwork = Promise.withResolvers<Buffer>(), peer = Promise.withResolvers<Buffer>()
  const canceled: unknown[] = []
  const settled = Promise.resolve(validPNG)
  const requests = [settled, symbol.promise, peer.promise]
  const native = {
    abiVersion: 6, launcherSymbolAbiVersion: 1, launcherArtworkAbiVersion: 1,
    renderLauncherSymbol: () => { assert.ok(requests.length > 0); return requests.shift() },
    renderLauncherArtwork: () => artwork.promise,
    cancelLauncherIconJob: (job: unknown) => {
      canceled.push(job)
      if (job === symbol.promise) { symbol.reject(Error('Native cancellation')); return true }
      return false
    },
  }
  const owner = harness({ native }), other = harness({ native })
  const icon = { symbol: 'sparkles', tint: 'blue' }
  const choice = owner.makeAppearance(icon)
  assert.equal(await owner.renderer.render(choice, () => true), validData)
  const symbolResult = owner.renderer.render(choice, () => true)
  const artworkResult = owner.renderer.renderArtwork(validPNG, () => true)
  const peerResult = other.renderer.render(other.makeAppearance(icon), () => true)
  const results = Promise.allSettled([symbolResult, artworkResult, peerResult])
  try {
    owner.renderer.close()
    owner.renderer.close()
    assert.equal(canceled.length, 2)
    assert.ok(canceled.includes(symbol.promise))
    assert.ok(canceled.includes(artwork.promise))
    await assert.rejects(owner.renderer.render(choice, () => true), /no longer current/u)
    artwork.resolve(validPNG)
    peer.resolve(validPNG)
    await assert.rejects(symbolResult, /no longer current/u)
    await assert.rejects(artworkResult, /no longer current/u)
    assert.equal(await peerResult, validData)
  } finally {
    symbol.resolve(validPNG)
    artwork.resolve(validPNG)
    peer.resolve(validPNG)
    await results
  }
})

test('renderer closure during native submission still cancels the returned job', async () => {
  const job = Promise.withResolvers<Buffer>()
  let close = () => {}, canceled: unknown
  const f = harness({ native: {
    abiVersion: 6, launcherSymbolAbiVersion: 1,
    renderLauncherSymbol: () => { close(); return job.promise },
    cancelLauncherIconJob: (promise: unknown) => { canceled = promise },
  } })
  close = f.renderer.close
  const pending = f.renderer.render(f.makeAppearance({ symbol: 'sparkles', tint: 'blue' }), () => true)
  job.resolve(validPNG)
  await assert.rejects(pending, /no longer current/u)
  assert.equal(canceled, job.promise)
})
