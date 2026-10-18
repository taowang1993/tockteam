import assert from 'node:assert/strict'
import { Resolver } from 'node:dns/promises'
import { EventEmitter } from 'node:events'
import https from 'node:https'
import { syncBuiltinESMExports } from 'node:module'
import { Readable } from 'node:stream'
import test, { type TestContext } from 'node:test'
import { Context, Service } from '@deepseek-ai/cordis'
import type { VaultReference } from 'tockbot-note-runtime'
import WebClipHost, { defaultPublicFetchLimits, defaultReaderViewLimits, ClipRuntimeError, type Config } from '../src/index.ts'

const expectedVault: VaultReference = { id: 'vault:test', generation: 7 }
const pdf = Buffer.from('%PDF-1.7\n%%EOF\n')
const config: Config = { ...defaultPublicFetchLimits, ...defaultReaderViewLimits, maxConcurrentRequests: 1 }
class TestVault extends Service {
  state = { ...expectedVault, active: true }
  constructor(ctx: Context) { super(ctx, 'noteVault') }
}
async function setup(withVault = true, options = config) {
  const ctx = new Context()
  const vaultFiber = withVault ? await ctx.plugin(TestVault) : null
  const hostFiber = await ctx.plugin(WebClipHost, options)
  return { ctx, host: ctx.webClip, vault: ctx.get('noteVault') as unknown as TestVault | undefined, vaultFiber, hostFiber }
}
function fakeNetwork(t: TestContext, data = pdf) {
  let requests = 0, paused = false
  const replies: Array<() => void> = []
  t.mock.method(Resolver.prototype, 'resolve4', async () => ['93.184.216.34'])
  t.mock.method(Resolver.prototype, 'resolve6', async () => [])
  t.mock.method(https, 'request', (_url: URL, options: { signal: AbortSignal }, incoming: (response: unknown) => void) => {
    const outgoing = new EventEmitter()
    const abort = () => outgoing.emit('error', options.signal.reason)
    return Object.assign(outgoing, {
      end() {
        requests++
        options.signal.addEventListener('abort', abort, { once: true })
        const reply = () => { options.signal.removeEventListener('abort', abort); incoming(Object.assign(Readable.from([data]), { statusCode: 200, headers: { 'content-type': 'application/pdf' } })) }
        if (paused) replies.push(reply)
        else queueMicrotask(reply)
      },
    })
  })
  syncBuiltinESMExports()
  return { get requests() { return requests }, set paused(value: boolean) { paused = value }, async started() { for (let i = 0; requests === 0 && i < 20; i++) await new Promise(resolve => setImmediate(resolve)); assert.ok(requests > 0) }, release() { for (const reply of replies.splice(0)) reply() } }
}

test('attachment Host returns bytes only for the reviewed current vault', async t => {
  const network = fakeNetwork(t), { ctx, host } = await setup()
  try {
    await assert.rejects(host.fetchAttachment('https://example.com/file', { expectedVault: { ...expectedVault, generation: 6 } }), (error: unknown) => error instanceof ClipRuntimeError && error.code === 'stale-vault')
    assert.equal(network.requests, 0)
    const result = await host.fetchAttachment('https://example.com/file', { expectedVault })
    assert.equal(result.mimeType, 'application/pdf')
    assert.equal(result.dataBase64, pdf.toString('base64'))
  } finally { network.release(); await ctx.fiber.dispose(); t.mock.restoreAll(); syncBuiltinESMExports() }
})

test('attachment Host downloads have a separate five MiB budget from text responses', async t => {
  const data = Buffer.concat([pdf, Buffer.alloc(2 * 1024 * 1024 - pdf.length)])
  const network = fakeNetwork(t, data), { ctx, host } = await setup(true, { ...config, maxResponseBytes: 64 })
  try {
    const result = await host.fetchAttachment('https://example.com/file', { expectedVault })
    assert.equal(result.byteLength, data.length)
  } finally { network.release(); await ctx.fiber.dispose(); t.mock.restoreAll(); syncBuiltinESMExports() }
})

test('attachment Host requires an active vault before any public request', async t => {
  const network = fakeNetwork(t), { ctx, host } = await setup(false)
  try {
    await assert.rejects(host.fetchAttachment('https://example.com/file', { expectedVault }), (error: unknown) => error instanceof ClipRuntimeError && error.code === 'runtime-unavailable')
    assert.equal(network.requests, 0)
  } finally { network.release(); await ctx.fiber.dispose(); t.mock.restoreAll(); syncBuiltinESMExports() }
})

test('attachment Host refuses results after the vault changes and frees shared capacity', async t => {
  const network = fakeNetwork(t), { ctx, host, vault } = await setup()
  network.paused = true
  try {
    const pending = host.fetchAttachment('https://example.com/file', { expectedVault })
    await network.started()
    await assert.rejects(host.fetchAttachment('https://example.com/second', { expectedVault }), (error: unknown) => error instanceof ClipRuntimeError && error.code === 'capacity')
    const rejected = assert.rejects(pending, (error: unknown) => error instanceof ClipRuntimeError && error.code === 'stale-vault')
    vault!.state = { ...expectedVault, generation: 8, active: true }
    network.release()
    await rejected
    network.paused = false
    assert.equal((await host.fetchAttachment('https://example.com/next', { expectedVault: vault!.state })).mimeType, 'application/pdf')
  } finally { network.release(); await ctx.fiber.dispose(); t.mock.restoreAll(); syncBuiltinESMExports() }
})

test('attachment Host cancels pending and already-aborted callers without leaking capacity', async t => {
  const network = fakeNetwork(t), { ctx, host } = await setup(), caller = new AbortController()
  network.paused = true
  try {
    const pending = host.fetchAttachment('https://example.com/file', { expectedVault, signal: caller.signal })
    await network.started()
    const rejected = assert.rejects(pending, (error: unknown) => error instanceof Error && 'code' in error && error.code === 'aborted')
    caller.abort()
    await rejected
    network.release()
    const calls = network.requests
    await assert.rejects(host.fetchAttachment('https://example.com/file', { expectedVault, signal: caller.signal }))
    assert.equal(network.requests, calls)
    network.paused = false
    assert.equal((await host.fetchAttachment('https://example.com/next', { expectedVault })).mimeType, 'application/pdf')
  } finally { network.release(); await ctx.fiber.dispose(); t.mock.restoreAll(); syncBuiltinESMExports() }
})

test('attachment Host unload aborts work and withdraws authority from retained references', async t => {
  const network = fakeNetwork(t), { ctx, host, hostFiber } = await setup()
  network.paused = true
  try {
    const pending = host.fetchAttachment('https://example.com/file', { expectedVault })
    await network.started()
    const rejected = assert.rejects(pending)
    await hostFiber.dispose()
    await rejected
    await assert.rejects(host.fetchAttachment('https://example.com/next', { expectedVault }), (error: unknown) => error instanceof ClipRuntimeError && error.code === 'runtime-unavailable')
    assert.equal(network.requests, 1)
  } finally { network.release(); await ctx.fiber.dispose(); t.mock.restoreAll(); syncBuiltinESMExports() }
})

test('attachment Host runtime removal cancels pending bytes before same-identity reactivation', async t => {
  const network = fakeNetwork(t), { ctx, host, vaultFiber } = await setup()
  network.paused = true
  try {
    const pending = host.fetchAttachment('https://example.com/file', { expectedVault })
    await network.started()
    const rejected = assert.rejects(pending)
    await vaultFiber!.dispose()
    await rejected
    network.release()
    await ctx.plugin(TestVault)
    network.paused = false
    assert.equal((await host.fetchAttachment('https://example.com/next', { expectedVault })).mimeType, 'application/pdf')
  } finally { network.release(); await ctx.fiber.dispose(); t.mock.restoreAll(); syncBuiltinESMExports() }
})

test('attachment Host deadlines release the shared request slot', async t => {
  const network = fakeNetwork(t), { ctx, host } = await setup(true, { ...config, timeoutMs: 10 })
  network.paused = true
  try {
    await assert.rejects(host.fetchAttachment('https://example.com/file', { expectedVault }), (error: unknown) => error instanceof Error && 'code' in error && error.code === 'timeout')
    network.release()
    network.paused = false
    assert.equal((await host.fetchAttachment('https://example.com/next', { expectedVault })).mimeType, 'application/pdf')
  } finally { network.release(); await ctx.fiber.dispose(); t.mock.restoreAll(); syncBuiltinESMExports() }
})
