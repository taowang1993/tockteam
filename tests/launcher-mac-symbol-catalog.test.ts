import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadLauncherSymbolCatalog } from '../src/launcher-mac-symbol-catalog.ts'

const metadata = {
  order: ['heart.fill', 'cup.and.saucer', 'iphone', 'paintpalette'],
  categories: {
    'heart.fill': ['objects', 'symbols'], 'cup.and.saucer': ['food', 'objects'],
    iphone: ['devices'], paintpalette: ['objects'],
  },
  search: { 'cup.and.saucer': ['espresso', 'cafe'], 'paintpalette': ['colors'] },
  restrictions: { iphone: 'Reserved for Apple product depiction.' },
}

test('injected well-formed OS metadata builds a filtered searchable system catalog', async () => {
  let calls = 0
  const catalog = await loadLauncherSymbolCatalog(undefined, async signal => {
    calls++
    assert.equal(signal, undefined)
    return metadata
  })
  assert.equal(calls, 1)
  assert.equal(catalog.source, 'system')
  assert.equal(catalog.has('heart.fill'), true)
  assert.equal(catalog.has('iphone'), false, 'restricted system symbols are excluded')
  assert.deepEqual(catalog.search('espresso').symbols.map(symbol => symbol.name), ['cup.and.saucer'])
  assert.deepEqual(catalog.search('', { category: 'food' }).symbols.map(symbol => symbol.name), ['cup.and.saucer'])
  assert.equal(Object.isFrozen(catalog), true)
  assert.equal(Object.isFrozen(catalog.search('espresso').symbols[0]), true)
})

test('unavailable, rejected and malformed metadata return the suggested catalog without leaking reader errors', async () => {
  const readers: Array<(signal?: AbortSignal) => Promise<unknown>> = [
    async () => undefined,
    async () => { throw Error('/private/CoreGlyphs.bundle/metadata.plist') },
    async () => ({ order: ['valid'], categories: [], search: {}, restrictions: {} }),
  ]
  for (const readMetadata of readers) {
    const catalog = await loadLauncherSymbolCatalog(undefined, readMetadata)
    assert.equal(catalog.source, 'suggested')
    assert.equal(catalog.has('sparkles'), true)
    assert.deepEqual(catalog.search('coffee').symbols.map(symbol => symbol.name), ['cup.and.saucer'])
    assert.equal(JSON.stringify(catalog).includes('private'), false)
    assert.equal(Object.isFrozen(catalog), true)
    assert.equal(Object.isFrozen(catalog.categories), true)
  }
})

test('a pre-aborted signal prevents metadata reads', async () => {
  const controller = new AbortController()
  controller.abort()
  let calls = 0
  await assert.rejects(loadLauncherSymbolCatalog(controller.signal, async () => { calls++; return metadata }), /symbol catalog loading was canceled/i)
  assert.equal(calls, 0)
})

test('cancellation waits for the injected metadata reader and returns only a generic cancellation', async () => {
  const controller = new AbortController()
  let release!: () => void, readerDone = false, readerSignal: AbortSignal | undefined
  const gate = new Promise<void>(resolve => { release = resolve })
  const pending = loadLauncherSymbolCatalog(controller.signal, async signal => {
    readerSignal = signal
    await gate
    readerDone = true
    return metadata
  })
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(readerSignal, controller.signal)
  controller.abort()
  release()
  await assert.rejects(pending, error => {
    assert.ok(error instanceof Error)
    assert.equal(error.message, 'Symbol catalog loading was canceled.')
    assert.doesNotMatch(error.message, /private|CoreGlyphs/i)
    return true
  })
  assert.equal(readerDone, true, 'the reader settles before cancellation returns')
})

test('the loader awaits its reader and passes through the exact abort signal', async () => {
  const controller = new AbortController()
  let release!: () => void, readerFinished = false, readerSignal: AbortSignal | undefined, settled = false
  const gate = new Promise<void>(resolve => { release = resolve })
  const pending = loadLauncherSymbolCatalog(controller.signal, async signal => {
    readerSignal = signal
    await gate
    readerFinished = true
    return metadata
  }).then(catalog => { settled = true; return catalog })
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(readerSignal, controller.signal)
  assert.equal(settled, false)
  release()
  const catalog = await pending
  assert.equal(readerFinished, true)
  assert.equal(catalog.source, 'system')
})
