import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { Readable } from 'node:stream'
import test from 'node:test'
import * as api from '../src/server.ts'

const vault = { id: 'vault:test', generation: 7 }
const result = { dataBase64: 'JVBERi0xLjc=', mimeType: 'application/pdf' as const, extension: 'pdf' as const, byteLength: 8, url: 'https://example.com/file.pdf' }
function request(body: unknown, headers: Record<string, string> = {}, method = 'POST'): IncomingMessage {
  return Object.assign(Readable.from([typeof body === 'string' ? body : JSON.stringify(body)]), {
    headers: { host: '127.0.0.1:3080', origin: 'http://127.0.0.1:3080', 'content-type': 'application/json', ...headers },
    method, socket: { encrypted: false },
  }) as unknown as IncomingMessage
}
function response() {
  return Object.assign(new EventEmitter(), {
    status: 0, headers: {} as Record<string, string>, body: '', writableEnded: false,
    writeHead(status: number, headers: Record<string, string>) { this.status = status; this.headers = headers; return this },
    end(body = '') { this.body = body; this.writableEnded = true; return this },
  })
}

test('attachment API binds downloads to the reviewed vault and preserves no-store response headers', async () => {
  let input: unknown
  const handler = api.createAttachmentHandler(async value => { input = value; return result })
  const req = request({ url: result.url, expectedVault: vault }), res = response()
  try {
    await handler(req, res as unknown as ServerResponse)
    assert.deepEqual(input, { url: result.url, expectedVault: vault })
    assert.equal(api.WEB_CLIP_ATTACHMENT_API_PATH, '/web-clip/api/attachment')
    assert.equal(res.status, 200)
    assert.deepEqual(JSON.parse(res.body), result)
    assert.equal(res.headers['cache-control'], 'no-store')
    assert.equal(res.headers['x-content-type-options'], 'nosniff')
    assert.equal(req.listenerCount('aborted'), 0)
    assert.equal(res.listenerCount('close'), 0)
  } finally { req.destroy() }
})

test('attachment API rejects wrong methods, rebound authorities, cross-site and oversized requests without downloading', async () => {
  let loaded = 0
  const handler = api.createAttachmentHandler(async () => { loaded++; return result })
  const cases = [
    { method: 'GET', headers: {}, status: 405, body: {} },
    { headers: { origin: 'https://attacker.example' }, status: 403, body: {} },
    { headers: { host: 'attacker.example', origin: 'http://attacker.example' }, status: 403, body: {} },
    { headers: { 'sec-fetch-site': 'cross-site' }, status: 403, body: {} },
    { headers: { 'content-length': '9000' }, status: 400, body: {} },
    { headers: { 'content-length': '-1' }, status: 400, body: {} },
    { headers: { 'content-type': 'text/plain' }, status: 400, body: {} },
    { headers: {}, status: 400, body: 'x'.repeat(9000) },
  ]
  for (const value of cases) {
    const req = request(value.body, value.headers, value.method), res = response()
    try { await handler(req, res as unknown as ServerResponse); assert.equal(res.status, value.status) }
    finally { req.destroy() }
  }
  assert.equal(loaded, 0)
})

test('attachment API refuses missing, malformed, oversized and extra vault authority fields', async () => {
  let loaded = 0
  const handler = api.createAttachmentHandler(async () => { loaded++; return result })
  const bodies = [
    null, [], {}, { url: result.url }, { url: result.url, expectedVault: [] },
    { url: '', expectedVault: vault }, { url: 'x'.repeat(4097), expectedVault: vault },
    { url: 'é'.repeat(2049), expectedVault: vault },
    ...[{ id: '', generation: 7 }, { id: 'v'.repeat(257), generation: 7 }, { id: 'é'.repeat(129), generation: 7 }, { id: 'v', generation: -1 }, { id: 'v', generation: 0.5 }, { id: 'v', generation: Number.MAX_SAFE_INTEGER + 1 }, { id: 'v', generation: 7, path: '/private' }].map(expectedVault => ({ url: result.url, expectedVault })),
    { url: result.url, expectedVault: vault, destination: '/private/file.pdf' },
    'not JSON',
  ]
  for (const body of bodies) {
    const req = request(body), res = response()
    try { await handler(req, res as unknown as ServerResponse); assert.equal(res.status, 400) }
    finally { req.destroy() }
  }
  assert.equal(loaded, 0)
})

test('attachment API cancels loading when its response closes and removes listeners', { timeout: 1000 }, async () => {
  let started!: () => void
  const entered = new Promise<void>(resolve => { started = resolve })
  let cancelled = false
  const handler = api.createAttachmentHandler(async (_input, signal) => await new Promise<never>((_resolve, reject) => {
    signal.addEventListener('abort', () => { cancelled = true; reject(signal.reason) }, { once: true })
    started()
  }))
  const req = request({ url: result.url, expectedVault: vault }), res = response()
  try {
    const pending = handler(req, res as unknown as ServerResponse)
    await entered
    res.emit('close')
    await pending
    assert.equal(cancelled, true)
    assert.equal(res.writableEnded, false)
    assert.equal(req.listenerCount('aborted'), 0)
    assert.equal(res.listenerCount('close'), 0)
  } finally { req.destroy() }
})

test('attachment API bounds stalled request bodies and reports safe loader error codes', async () => {
  const handler = api.createAttachmentHandler(async () => { throw Object.assign(new Error('secret details'), { code: 'stale-vault' }) }, { requestBodyTimeoutMs: 10 })
  const req = request({ url: result.url, expectedVault: vault }), res = response()
  try { await handler(req, res as unknown as ServerResponse); assert.equal(res.status, 400); assert.deepEqual(JSON.parse(res.body), { error: 'stale-vault' }) }
  finally { req.destroy() }
  const stalled = Object.assign(new Readable({ read() {} }), { headers: { host: 'localhost:3080', origin: 'http://localhost:3080' }, method: 'POST', socket: { encrypted: false } }) as unknown as IncomingMessage
  const timed = response()
  try { await handler(stalled, timed as unknown as ServerResponse); assert.equal(timed.status, 400); assert.equal(stalled.destroyed, true); assert.equal(stalled.listenerCount('aborted'), 0) }
  finally { stalled.destroy() }
})
