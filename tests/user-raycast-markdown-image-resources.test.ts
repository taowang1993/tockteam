import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUserRaycastMarkdownImageResources } from '../src/user-raycast-markdown-image-resources.ts'
import { userRaycastMarkdownImageTarget } from '../src/user-raycast-markdown-image.ts'
import { USER_RAYCAST_IMAGE_BYTES } from '../src/user-raycast-grid-content.ts'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
const data = `data:image/png;base64,${pixel.toString('base64')}`
const target = (path: string) => userRaycastMarkdownImageTarget(`https://image.invalid/${path}`)!
const turn = () => new Promise<void>(resolve => setImmediate(resolve))
const wait = async (check: () => boolean) => { for (let index = 0; index < 200 && !check(); index++) await new Promise(resolve => setTimeout(resolve, 2)); assert.ok(check()) }
const adapter = (fetch: (input: string, init: RequestInit) => Promise<Response>): typeof globalThis.fetch => fetch as typeof globalThis.fetch

test('remote image work starts only at commit, uses four slots, and deduplicates repeated destinations', async () => {
  const requests: Array<{ url: string; options: RequestInit; resolve: (value: Response) => void }> = []
  let changes = 0
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => changes++, { fetch: adapter((url, options) => new Promise(resolve => requests.push({ url, options, resolve }))) })
  const targets = Array.from({ length: 7 }, (_, index) => target(`${index}.png?raycast-width=12.5`))
  try {
    for (const item of targets) assert.equal(resources.read(item).status, 'loading')
    resources.read(targets[0]!); assert.equal(requests.length, 0)
    resources.commit(targets); assert.equal(requests.length, 4)
    assert.equal(requests[0]!.url, 'https://image.invalid/0.png?raycast-width=12.5')
    assert.equal(requests[0]!.options.redirect, 'manual'); assert.equal(requests[0]!.options.credentials, 'omit')
    for (const request of requests.slice()) request.resolve(new Response(pixel))
    await wait(() => requests.length === 7)
    for (const request of requests.slice(4)) request.resolve(new Response(pixel))
    await wait(() => changes === 7)
    assert.deepEqual(targets.map(item => resources.read(item)), targets.map(() => ({ status: 'ready', source: data })))
  } finally { resources.close() }
})

test('removal aborts fetch and ignores a late result even when the same destination gets a new owner', async () => {
  const requests: Array<{ signal: AbortSignal; resolve: (value: Response) => void }> = []
  let changes = 0
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => changes++, { fetch: adapter((_url, options) => new Promise(resolve => requests.push({ signal: options.signal!, resolve }))) })
  const item = target('reused.png')
  try {
    resources.read(item); resources.commit([item]); resources.commit([])
    assert.equal(requests[0]!.signal.aborted, true)
    resources.read(item); resources.commit([item]); await wait(() => requests.length === 2)
    requests[0]!.resolve(new Response(pixel)); await turn()
    assert.equal(resources.read(item).status, 'loading'); assert.equal(changes, 0)
    requests[1]!.resolve(new Response(pixel)); await wait(() => changes === 1)
    assert.equal(resources.read(item).status, 'ready')
    resources.close(); assert.equal(resources.read(item).status, 'unavailable')
  } finally { resources.close() }
})

test('a finite deadline frees a slot even if an adapter ignores abort, and late responses cannot publish', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
  const signals: AbortSignal[] = [], late: Array<(value: Response) => void> = []
  let changes = 0
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => changes++, { timeoutMs: 10, fetch: adapter((_url, options) => {
    signals.push(options.signal!); return new Promise(resolve => late.push(resolve))
  }) })
  const targets = Array.from({ length: 5 }, (_, index) => target(`${index}.png`))
  try {
    targets.forEach(item => resources.read(item)); resources.commit(targets)
    assert.equal(signals.length, 4)
    t.mock.timers.tick(10); await turn()
    assert.equal(changes, 5)
    assert.equal(signals.length, 4, 'queued work expires at its original admission deadline'); assert.ok(signals.every(signal => signal.aborted))
    late.forEach(resolve => resolve(new Response(pixel))); await turn()
    assert.equal(changes, 5); assert.ok(targets.every(item => resources.read(item).status === 'unavailable'))
  } finally { resources.close() }
})

test('queued image work admitted later keeps its own original finite deadline', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
  const starts: number[] = [], signals: AbortSignal[] = []
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, { timeoutMs: 10, fetch: adapter((_url, options) => {
    starts.push(Date.now()); signals.push(options.signal!); return new Promise(() => {})
  }) })
  const targets = Array.from({ length: 5 }, (_, index) => target(`staggered-${index}.png`))
  try {
    targets.slice(0, 4).forEach(item => resources.read(item))
    t.mock.timers.tick(1); resources.read(targets[4]!)
    resources.commit(targets); assert.deepEqual(starts, [1001, 1001, 1001, 1001])
    t.mock.timers.tick(9); await turn()
    assert.deepEqual(starts, [1001, 1001, 1001, 1001, 1010], 'the later resource can use its remaining millisecond')
    assert.equal(resources.read(targets[4]!).status, 'loading')
    t.mock.timers.tick(1); await turn()
    assert.ok(signals.every(signal => signal.aborted)); assert.ok(targets.every(item => resources.read(item).status === 'unavailable'))
  } finally { resources.close() }
})

test('redirects are manual, bounded, and checked at every hop before any new request', async () => {
  for (const destination of ['file:///etc/passwd', 'https://name:secret@image.invalid/a', 'javascript:alert(1)', 'data:image/png;base64,AA==']) {
    const requests: string[] = []
    let changes = 0
    const resources = createUserRaycastMarkdownImageResources('/not-read', () => changes++, { fetch: adapter(async url => { requests.push(url); return new Response(null, { status: 302, headers: { location: destination } }) }) })
    try { const item = target('redirect'); resources.read(item); resources.commit([item]); await wait(() => changes === 1); assert.equal(requests.length, 1); assert.equal(resources.read(item).status, 'unavailable') }
    finally { resources.close() }
  }
  let requests = 0, changes = 0
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => changes++, { fetch: adapter(async () => { requests++; return new Response(null, { status: 307, headers: { location: '/loop' } }) }) })
  try { const item = target('loop'); resources.read(item); resources.commit([item]); await wait(() => changes === 1); assert.equal(requests, 6); assert.equal(resources.read(item).status, 'unavailable') }
  finally { resources.close() }
})

test('response bytes, not its claimed MIME or length, determine admitted artwork', async () => {
  const cases: Array<{ response: () => Response; ready: boolean }> = [
    { response: () => new Response(pixel, { headers: { 'content-type': 'text/html' } }), ready: true },
    { response: () => new Response('<script>alert(1)</script>', { headers: { 'content-type': 'image/png' } }), ready: false },
    { response: () => new Response('<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><path d="M0 0L1 1" fill="currentColor"/></svg>'), ready: true },
    { response: () => new Response('<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><image href="https://image.invalid/evil"/></svg>'), ready: false },
    { response: () => new Response(pixel, { headers: { 'content-length': String(USER_RAYCAST_IMAGE_BYTES + 1) } }), ready: false },
    { response: () => new Response(new Uint8Array(USER_RAYCAST_IMAGE_BYTES + 1)), ready: false },
    { response: () => new Response(pixel, { status: 404 }), ready: false },
  ]
  for (const entry of cases) {
    let changes = 0
    const resources = createUserRaycastMarkdownImageResources('/not-read', () => changes++, { fetch: adapter(async () => entry.response()) })
    try { const item = target('bytes'); resources.read(item); resources.commit([item]); await wait(() => changes === 1); assert.equal(resources.read(item).status, entry.ready ? 'ready' : 'unavailable') }
    finally { resources.close() }
  }
})

test('retained data is bounded across distinct images and removal releases its budget', async () => {
  // A passive, valid SVG close to the per-image limit gives each resource real retained bytes.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><text>${'x'.repeat(48000)}</text></svg>`
  let changes = 0
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => changes++, { fetch: adapter(async () => new Response(svg)) })
  const targets = Array.from({ length: 6 }, (_, index) => target(`${index}.svg`))
  try {
    targets.forEach(item => resources.read(item)); resources.commit(targets); await wait(() => changes === 6)
    const values = targets.map(item => resources.read(item)), sources = values.flatMap(value => value.status === 'ready' ? [value.source] : [])
    assert.ok(sources.length > 0 && sources.length < 6); assert.ok(sources.reduce((sum, source) => sum + Buffer.byteLength(source), 0) <= 256 * 1024)
    resources.commit([]); const fresh = target('fresh.svg'); resources.read(fresh); resources.commit([fresh]); await wait(() => changes === 7); assert.equal(resources.read(fresh).status, 'ready')
  } finally { resources.close() }
})

test('replacing a full local image set frees old resources before admitting the new document', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-markdown-image-replace-'))
  const resources = createUserRaycastMarkdownImageResources(root, () => {})
  const items = Array.from({ length: 6 }, (_, index) => userRaycastMarkdownImageTarget(`${index}.svg`)!)
  try {
    for (let index = 0; index < items.length; index++) writeFileSync(join(root, `${index}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><text>${'x'.repeat(48000)}</text></svg>`)
    items.slice(0, 4).forEach(item => resources.read(item)); resources.commit(items.slice(0, 4))
    assert.ok(items.slice(0, 4).every(item => resources.read(item).status === 'ready'))
    const fresh = items[4]!; resources.read(fresh)
    resources.commit([fresh])
    assert.equal(resources.read(fresh).status, 'ready', 'a changed source must use budget released by retired image resources')
  } finally { resources.close(); rmSync(root, { recursive: true, force: true }) }
})

test('a document stops queued downloads when its cumulative body budget is spent', async () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><text>${'x'.repeat(48000)}</text></svg>`
  let requests = 0, changes = 0
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => changes++, { fetch: adapter(async () => { requests++; return new Response(svg) }) })
  const targets = Array.from({ length: 20 }, (_, index) => target(`${index}.svg`))
  try {
    targets.forEach(item => resources.read(item)); resources.commit(targets)
    await wait(() => targets.every(item => resources.read(item).status !== 'loading'))
    assert.ok(requests <= 6, `only the bounded body budget can be consumed, saw ${requests} requests`)
    resources.commit(targets); await turn(); assert.ok(requests <= 6, 'an unchanged render cannot reset the spent budget')
  } finally { resources.close() }
})

test('an active local image rejected by a shared budget can load after the other resources retire', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-markdown-image-retry-'))
  const resources = createUserRaycastMarkdownImageResources(root, () => {})
  const items = Array.from({ length: 5 }, (_, index) => userRaycastMarkdownImageTarget(`${index}.svg`)!)
  try {
    for (let index = 0; index < items.length; index++) writeFileSync(join(root, `${index}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><text>${'x'.repeat(48000)}</text></svg>`)
    items.forEach(item => resources.read(item)); resources.commit(items)
    const last = items.at(-1)!; assert.equal(resources.read(last).status, 'unavailable')
    resources.commit([last]); assert.equal(resources.read(last).status, 'ready')
  } finally { resources.close(); rmSync(root, { recursive: true, force: true }) }
})

test('expanding a document carries forward the spent and reserved bytes of its still-owned downloads', async () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><text>${'x'.repeat(48000)}</text></svg>`
  const held: Array<(value: Response) => void> = []
  let requests = 0
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, { fetch: adapter(async () => {
    requests++; if (requests <= 4) return new Promise(resolve => held.push(resolve)); return new Response(svg)
  }) })
  const items = Array.from({ length: 8 }, (_, index) => target(`${index}.svg`))
  try {
    items.slice(0, 4).forEach(item => resources.read(item)); resources.commit(items.slice(0, 4)); assert.equal(requests, 4)
    items.forEach(item => resources.read(item)); resources.commit(items)
    held.forEach(resolve => resolve(new Response(svg)))
    await wait(() => items.every(item => resources.read(item).status !== 'loading'))
    assert.ok(requests <= 6, `a changed document cannot grant a second budget to still-owned downloads: ${requests}`)
  } finally { resources.close() }
})

test('a valid remote image rejected by a partial reservation can retry after competing work retires', async () => {
  const svg = (length: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><text>${'x'.repeat(length)}</text></svg>`
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, { fetch: adapter(async url => {
    const body = svg(url.endsWith('small.svg') ? 24000 : 48000)
    return new Response(body, { headers: { 'content-length': String(Buffer.byteLength(body)) } })
  }) })
  const items = [...Array.from({ length: 5 }, (_, index) => target(`${index}.svg`)), target('small.svg')]
  try {
    items.forEach(item => resources.read(item)); resources.commit(items)
    await wait(() => items.every(item => resources.read(item).status !== 'loading'))
    const last = items.at(-1)!; assert.equal(resources.read(last).status, 'unavailable')
    resources.commit([last]); await wait(() => resources.read(last).status === 'ready')
  } finally { resources.close() }
})

test('a fragment in an image URL does not reject the matching fragment-free response URL', async () => {
  for (const [url, redirected, ready] of [
    ['https://image.invalid/hash.png', false, true], ['https://image.invalid/other.png', false, false],
    ['https://name:secret@image.invalid/hash.png', false, false], ['https://image.invalid/hash.png', true, false],
  ] as const) {
    let changes = 0
    const resources = createUserRaycastMarkdownImageResources('/not-read', () => changes++, { fetch: adapter(async () => {
      const response = new Response(pixel)
      Object.defineProperties(response, { url: { value: url }, redirected: { value: redirected } })
      return response
    }) })
    const item = target('hash.png#fragment')
    try { resources.read(item); resources.commit([item]); await wait(() => changes === 1); assert.deepEqual(resources.read(item), ready ? { status: 'ready', source: data } : { status: 'unavailable' }) }
    finally { resources.close() }
  }
})
