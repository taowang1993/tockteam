import assert from 'node:assert/strict'
import test from 'node:test'
import * as transport from '../src/fetch.ts'

const pdf = Buffer.from('%PDF-1.7\n% inert test fixture\n%%EOF\n')
const lookup = async () => [{ address: '93.184.216.34' }]

test('attachment downloads return bounded PDF bytes over pinned credential-free public transport', async () => {
  const seen: transport.PublicFetchRequest[] = []
  const result = await transport.fetchPublicAttachment('https://example.com/document', {
    lookup,
    request: async request => {
      seen.push(request)
      return new Response(pdf, { headers: { 'content-type': 'application/pdf' } })
    },
  })
  assert.deepEqual(result, { dataBase64: pdf.toString('base64'), mimeType: 'application/pdf', extension: 'pdf', byteLength: pdf.length, url: 'https://example.com/document' })
  assert.equal(seen[0]?.address, '93.184.216.34')
  assert.deepEqual(Object.keys(seen[0]?.headers ?? {}).sort(), ['accept', 'accept-encoding'])
  assert.equal(seen[0]?.headers['accept-encoding'], 'identity')
})

test('attachment downloads identify supported image and media bytes, not URL suffixes', async () => {
  const fixtures = [
    { mimeType: 'image/png', extension: 'png', data: Buffer.from('89504e470d0a1a0a', 'hex') },
    { mimeType: 'image/jpeg', extension: 'jpg', data: Buffer.from('ffd8ffe000104a46494600', 'hex') },
    { mimeType: 'image/gif', extension: 'gif', data: Buffer.from('GIF89a') },
    { mimeType: 'image/webp', extension: 'webp', data: Buffer.from('524946460000000057454250', 'hex') },
    { mimeType: 'image/avif', extension: 'avif', data: Buffer.from('000000206674797061766966', 'hex') },
    { mimeType: 'audio/mpeg', extension: 'mp3', data: Buffer.from('49443304000000000000', 'hex') },
    { mimeType: 'audio/mpeg', extension: 'mp3', data: Buffer.from('fffb9064', 'hex') },
    { mimeType: 'audio/wav', extension: 'wav', data: Buffer.from('524946460000000057415645', 'hex') },
    { mimeType: 'audio/ogg', extension: 'ogg', data: Buffer.concat([Buffer.from('OggS'), Buffer.alloc(23)]) },
    { mimeType: 'audio/mp4', extension: 'm4a', data: Buffer.from('00000020667479704d34412000000000', 'hex') },
    { mimeType: 'video/mp4', extension: 'mp4', data: Buffer.from('000000206674797069736f6d00000000', 'hex') },
    { mimeType: 'video/quicktime', extension: 'mov', data: Buffer.from('00000020667479707174202000000000', 'hex') },
    { mimeType: 'video/webm', extension: 'webm', data: Buffer.from('1a45dfa34282847765626d', 'hex') },
    { mimeType: 'audio/webm', extension: 'weba', data: Buffer.from('1a45dfa34282847765626d', 'hex') },
  ]
  for (const fixture of fixtures) {
    const result = await transport.fetchPublicAttachment('https://example.com/not-a-file.exe', { lookup, request: async () => new Response(fixture.data, { headers: { 'content-type': fixture.mimeType } }) })
    assert.equal(result.mimeType, fixture.mimeType)
    assert.equal(result.extension, fixture.extension)
    assert.equal(result.byteLength, fixture.data.length)
    assert.equal(result.dataBase64, fixture.data.toString('base64'))
  }
})

test('attachment downloads accept inert octet-stream signatures and repair raster CDN labels', async () => {
  for (const [data, declared, expected] of [[pdf, 'application/octet-stream', 'application/pdf'], [Buffer.from('ffd8ff', 'hex'), 'image/png', 'image/jpeg']] as const) {
    const result = await transport.fetchPublicAttachment('https://example.com/file.svg', { lookup, request: async () => new Response(data, { headers: { 'content-type': declared } }) })
    assert.equal(result.mimeType, expected)
  }
})

test('attachment downloads reject active, unknown, empty and MIME-forged content', async () => {
  const failures = [
    [pdf, 'text/html', 'content-type'],
    [Buffer.from('<svg/>'), 'image/svg+xml', 'content-type'],
    [Buffer.from('<script>bad()</script>'), 'application/pdf', 'content-type'],
    [Buffer.from('PKzip'), 'application/zip', 'content-type'],
    [Buffer.from('MZexecutable'), 'application/octet-stream', 'content-type'],
    [pdf, 'audio/mpeg', 'content-type'],
    [Buffer.from('RIFFxxxxnotWAVE'), 'audio/wav', 'content-type'],
    [Buffer.from('1a45dfa34282886d6174726f736b61', 'hex'), 'video/webm', 'content-type'],
    [Buffer.from('000000206674797061626364', 'hex'), 'video/mp4', 'content-type'],
    [Buffer.from('ffff0000', 'hex'), 'audio/mpeg', 'content-type'],
    [null, 'application/pdf', 'body'],
    [Buffer.alloc(0), 'application/pdf', 'body'],
    [pdf, '', 'content-type'],
  ] as const
  for (const [data, type, code] of failures) await assert.rejects(transport.fetchPublicAttachment('https://example.com/file.pdf', { lookup, request: async () => new Response(data, { headers: { 'content-type': type } }) }), (error: unknown) => error instanceof transport.WebFetchError && error.code === code)
})

test('attachment downloads cap declared and streamed bytes at five MiB even with a larger requested budget', async () => {
  assert.equal(transport.defaultPublicAttachmentMaxBytes, 5 * 1024 * 1024)
  for (const length of ['-1', 'invalid', String(transport.defaultPublicAttachmentMaxBytes + 1)]) await assert.rejects(transport.fetchPublicAttachment('https://example.com/file.pdf', { lookup, request: async () => new Response(pdf, { headers: { 'content-type': 'application/pdf', 'content-length': length } }) }), (error: unknown) => error instanceof transport.WebFetchError && error.code === 'body')
  const huge = Buffer.concat([pdf, Buffer.alloc(transport.defaultPublicAttachmentMaxBytes + 1 - pdf.length)])
  await assert.rejects(transport.fetchPublicAttachment('https://example.com/file.pdf', { lookup, limits: { maxResponseBytes: transport.maximumPublicFetchLimits.maxResponseBytes }, request: async () => new Response(huge, { headers: { 'content-type': 'application/pdf' } }) }), (error: unknown) => error instanceof transport.WebFetchError && error.code === 'body')
  let cancelled = false
  const body = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(pdf); controller.enqueue(pdf) }, cancel() { cancelled = true } })
  await assert.rejects(transport.fetchPublicAttachment('https://example.com/file.pdf', { lookup, limits: { maxResponseBytes: pdf.length }, request: async () => new Response(body, { headers: { 'content-type': 'application/pdf' } }) }), (error: unknown) => error instanceof transport.WebFetchError && error.code === 'body')
  assert.equal(cancelled, true)
})

test('attachment downloads reject private DNS and redirects before sending requests there', async () => {
  let requests = 0
  await assert.rejects(transport.fetchPublicAttachment('https://example.com/file', { lookup: async () => [{ address: '93.184.216.34' }, { address: '127.0.0.1' }], request: async () => { requests++; return new Response(pdf) } }), (error: unknown) => error instanceof transport.WebFetchError && error.code === 'address')
  assert.equal(requests, 0)
  await assert.rejects(transport.fetchPublicAttachment('https://example.com/file', { lookup, request: async () => { requests++; return new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest' } }) } }), (error: unknown) => error instanceof transport.WebFetchError && error.code === 'address')
  assert.equal(requests, 1)
  await assert.rejects(transport.fetchPublicAttachment('https://user:password@example.com/file', { lookup }), (error: unknown) => error instanceof transport.WebFetchError && error.code === 'url')
})

test('attachment downloads preserve redirect, status, header and encoding limits', async () => {
  const failures = [
    [new Response(null, { status: 302, headers: { location: '/again' } }), { maxRedirects: 0 }, 'redirect'],
    [new Response(pdf, { status: 404 }), {}, 'status'],
    [new Response(pdf, { headers: { 'content-type': 'application/pdf', 'content-encoding': 'gzip' } }), {}, 'encoding'],
    [new Response(pdf, { headers: { 'content-type': 'application/pdf', 'x-long': 'x'.repeat(256) } }), { maxResponseHeadersBytes: 64 }, 'headers'],
  ] as const
  for (const [response, limits, code] of failures) await assert.rejects(transport.fetchPublicAttachment('https://example.com/file', { lookup, limits, request: async () => response }), (error: unknown) => error instanceof transport.WebFetchError && error.code === code)
})

test('attachment downloads cancel stalled bodies and discard late responses after deadline', async () => {
  const controller = new AbortController()
  let cancelled = false
  const body = new ReadableStream<Uint8Array>({ pull() { controller.abort() }, cancel() { cancelled = true } }, { highWaterMark: 0 })
  await assert.rejects(transport.fetchPublicAttachment('https://example.com/file', { lookup, signal: controller.signal, request: async () => new Response(body, { headers: { 'content-type': 'application/pdf' } }) }), (error: unknown) => error instanceof transport.WebFetchError && error.code === 'aborted')
  assert.equal(cancelled, true)
  let reply!: (response: Response) => void
  const pending = transport.fetchPublicAttachment('https://example.com/file', { lookup, limits: { timeoutMs: 10 }, request: async () => await new Promise<Response>(resolve => { reply = resolve }) })
  await assert.rejects(pending, (error: unknown) => error instanceof transport.WebFetchError && error.code === 'timeout')
  let lateCancelled = false
  reply(new Response(new ReadableStream({ cancel() { lateCancelled = true } }), { headers: { 'content-type': 'application/pdf' } }))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(lateCancelled, true)
})

test('attachment downloads refuse incomplete bodies and partial HTTP responses', async () => {
  await assert.rejects(transport.fetchPublicAttachment('https://example.com/file.pdf', { lookup, request: async () => new Response(pdf, { headers: { 'content-type': 'application/pdf', 'content-length': String(pdf.length + 1) } }) }), (error: unknown) => error instanceof transport.WebFetchError && error.code === 'body')
  for (const [status, range] of [[206, undefined], [200, 'bytes 0-7/1024']] as const) await assert.rejects(transport.fetchPublicAttachment('https://example.com/file.pdf', { lookup, request: async () => new Response(pdf, { status, headers: { 'content-type': 'application/pdf', ...(range ? { 'content-range': range } : {}) } }) }), (error: unknown) => error instanceof transport.WebFetchError && error.code === 'status')
})

test('shared raster downloads reject non-ASCII signature lookalikes and empty bodies', async () => {
  for (const data of [Buffer.from('GIF89a').map(value => value | 0x80), Buffer.alloc(0)]) await assert.rejects(transport.fetchPublicImage('https://example.com/file.gif', { lookup, request: async () => new Response(data, { headers: { 'content-type': 'image/gif' } }) }), (error: unknown) => error instanceof transport.WebFetchError && ['body', 'content-type'].includes(error.code))
})
