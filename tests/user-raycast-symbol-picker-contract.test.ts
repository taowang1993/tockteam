import assert from 'node:assert/strict'
import test from 'node:test'
import { createLauncherSymbolCatalog } from '../src/launcher-symbol-catalog.ts'
import {
  snapshotUserRaycastSymbolCatalogPage,
  snapshotUserRaycastSymbolCatalogRequest,
  snapshotUserRaycastSymbolPreview,
  USER_RAYCAST_SYMBOL_PICKER_IPC,
} from '../src/user-raycast-symbol-picker-contract.ts'

const png = 'data:image/png;base64,' + 'A'.repeat(88)

function page(query = '', category = 'suggested', offset = 0) {
  const catalog = createLauncherSymbolCatalog()
  const request = { query, category, offset }
  const result = catalog.search(query, { category, offset, limit: 32 })
  return {
    request, source: catalog.source, categories: catalog.categories,
    symbols: result.symbols.map(symbol => ({ name: symbol.name, label: symbol.label, categories: [...symbol.categories] })),
    total: result.total, hasMore: result.hasMore,
  }
}

test('picker IPC names and request snapshots are frozen, bounded, and authority-free', () => {
  assert.deepEqual(USER_RAYCAST_SYMBOL_PICKER_IPC, { catalog: 'user-raycast:symbol-catalog', preview: 'user-raycast:symbol-preview' })
  assert.ok(Object.isFrozen(USER_RAYCAST_SYMBOL_PICKER_IPC))
  const value = { query: '  tea  ', category: 'suggested', offset: 32 }
  const result = snapshotUserRaycastSymbolCatalogRequest(value)!
  value.query = 'changed'
  assert.deepEqual(result, { query: '  tea  ', category: 'suggested', offset: 32 })
  assert.ok(Object.isFrozen(result))
  assert.ok(snapshotUserRaycastSymbolCatalogRequest({ query: 'q'.repeat(128), category: 'all', offset: 16_384 }))
  for (const invalid of [null, [], { ...value, path: '/tmp' }, { query: '\u0001', category: 'all', offset: 0 },
    { query: 'a'.repeat(129), category: 'all', offset: 0 },
    { query: 'x', category: 'All', offset: 0 }, { query: 'x', category: 'a'.repeat(65), offset: 0 },
    { query: 'x', category: 'all', offset: -1 }, { query: 'x', category: 'all', offset: 16_385 },
    { query: 'x', category: 'all', offset: 1.5 }]) assert.equal(snapshotUserRaycastSymbolCatalogRequest(invalid), undefined)
})

test('real suggested catalog pages preserve pagination, categories and copied nested data', () => {
  for (const [query, category, offset] of [['', 'suggested', 0], ['', 'all', 32], ['star', 'all', 0], ['no-match-zz', 'all', 0], ['', 'all', 86]] as const) {
    const input = page(query, category, offset)
    const snapshot = snapshotUserRaycastSymbolCatalogPage(input)
    assert.ok(snapshot, `${query}/${category}/${offset}`)
    assert.deepEqual(snapshot.request, input.request)
    assert.equal(snapshot.symbols.length, Math.min(32, Math.max(0, snapshot.total - offset)))
    assert.equal(snapshot.hasMore, offset + snapshot.symbols.length < snapshot.total)
    assert.ok(snapshot.categories.some(entry => entry.id === category))
    assert.ok(Object.isFrozen(snapshot) && Object.isFrozen(snapshot.request) && Object.isFrozen(snapshot.categories) && Object.isFrozen(snapshot.symbols))
    assert.ok(snapshot.symbols.every(symbol => Object.isFrozen(symbol) && Object.isFrozen(symbol.categories)))
    if (snapshot.symbols.length > 0) {
      const oldName = snapshot.symbols[0]!.name
      input.symbols[0]!.categories.splice(0)
      assert.equal(snapshot.symbols[0]!.name, oldName)
      assert.ok(snapshot.symbols[0]!.categories.length > 0)
    }
  }
})

test('catalog pages reject bad echoed requests, inconsistent pagination and unlisted categories', () => {
  const valid = page()
  const cases = [
    { ...valid, request: { ...valid.request, category: 'missing' } },
    { ...valid, request: { ...valid.request, query: '\u007f' } },
    { ...valid, hasMore: false },
    { ...valid, symbols: valid.symbols.slice(0, 1) },
    { ...valid, symbols: [{ ...valid.symbols[0]!, categories: ['unknown'] }, ...valid.symbols.slice(1)] },
    { ...valid, symbols: [valid.symbols[0], valid.symbols[0], ...valid.symbols.slice(2)] },
    { ...valid, symbols: [{ ...valid.symbols[0]!, name: '../private' }, ...valid.symbols.slice(1)] },
    { ...valid, symbols: [{ ...valid.symbols[0]!, label: 'x'.repeat(513) }, ...valid.symbols.slice(1)] },
    { ...valid, symbols: [{ ...valid.symbols[0]!, label: 'é'.repeat(257) }, ...valid.symbols.slice(1)] },
    { ...valid, categories: [...valid.categories, valid.categories[0]] },
    { ...valid, extra: 'native-path' },
  ]
  for (const value of cases) assert.equal(snapshotUserRaycastSymbolCatalogPage(value), undefined)
})

test('page parser enforces row/category bounds and accepts a full boundary page', () => {
  const categories = [{ id: 'all', title: 'All Symbols' }, { id: 'suggested', title: 'Suggested' }]
  const symbols = Array.from({ length: 32 }, (_, index) => ({ name: `symbol${index}`, label: `Symbol ${index}`, categories: ['suggested'] }))
  const valid = { request: { query: '', category: 'all', offset: 0 }, source: 'system', categories, symbols, total: 40, hasMore: true }
  assert.ok(snapshotUserRaycastSymbolCatalogPage(valid))
  const maxCategories = [{ id: 'all', title: 'All Symbols' }, ...Array.from({ length: 255 }, (_, index) => ({ id: `cat${index}`, title: `Category ${index}` }))]
  assert.ok(snapshotUserRaycastSymbolCatalogPage({ request: { query: '', category: 'all', offset: 16_384 }, source: 'suggested', categories: maxCategories, symbols: [], total: 16_384, hasMore: false }))
  const maxRowCategories = ['all', ...Array.from({ length: 32 }, (_, index) => `cat${index}`)]
  assert.ok(snapshotUserRaycastSymbolCatalogPage({ request: { query: '', category: 'all', offset: 0 }, source: 'system',
    categories: maxRowCategories.map(id => ({ id, title: id })), symbols: [{ name: 'one', label: 'One', categories: maxRowCategories }], total: 1, hasMore: false }))
  for (const value of [
    { ...valid, categories: [{ id: 'all', title: 'All' }, ...Array.from({ length: 256 }, (_, index) => ({ id: `cat${index}`, title: `Cat ${index}` }))] },
    { ...valid, symbols: Array.from({ length: 33 }, (_, index) => ({ name: `symbol${index}`, label: 'Symbol', categories: ['suggested'] })) },
    { ...valid, symbols: [{ ...symbols[0]!, categories: Array.from({ length: 34 }, (_, index) => `cat${index}`) }, ...symbols.slice(1)] },
    { request: { query: '', category: 'all', offset: 0 }, source: 'system',
      categories: ['all', ...Array.from({ length: 33 }, (_, index) => `cat${index}`)].map(id => ({ id, title: id })),
      symbols: [{ name: 'one', label: 'One', categories: ['all', ...Array.from({ length: 33 }, (_, index) => `cat${index}`)] }], total: 1, hasMore: false },
    { ...valid, total: 16_385 },
  ]) assert.equal(snapshotUserRaycastSymbolCatalogPage(value), undefined)
})

test('strict snapshots reject accessors, sparse/exotic arrays and hostile proxy traps', () => {
  let called = 0
  const accessor = Object.defineProperty({ category: 'all', offset: 0 }, 'query', { enumerable: true, get() { called++; return '' } })
  assert.equal(snapshotUserRaycastSymbolCatalogRequest(accessor), undefined)
  assert.equal(called, 0)
  const sparse = new Array(3); sparse[1] = 'all'
  assert.equal(snapshotUserRaycastSymbolCatalogRequest({ query: '', category: sparse, offset: 0 }), undefined)
  const badPage = page()
  Object.defineProperty(badPage.symbols, 'extra', { value: true })
  assert.equal(snapshotUserRaycastSymbolCatalogPage(badPage), undefined)
  assert.equal(snapshotUserRaycastSymbolCatalogPage(new Proxy({}, { ownKeys() { throw Error('hostile') } })), undefined)
  assert.equal(snapshotUserRaycastSymbolCatalogRequest(new Proxy({}, { getPrototypeOf() { throw Error('hostile') } })), undefined)
  assert.equal(snapshotUserRaycastSymbolCatalogPage({ ...page(), symbols: new Proxy([], { ownKeys() { throw Error('hostile') } }) }), undefined)
})

test('preview snapshots require only a palette appearance and bounded PNG data URL syntax', () => {
  const input = { appearance: { symbol: 'sparkles', tint: 'blue' }, imageUrl: png }
  const snapshot = snapshotUserRaycastSymbolPreview(input)!
  input.appearance.symbol = 'changed'
  assert.equal(snapshot.appearance.symbol, 'sparkles')
  assert.ok(Object.isFrozen(snapshot) && Object.isFrozen(snapshot.appearance))
  assert.ok(snapshotUserRaycastSymbolPreview({ appearance: { symbol: 'star', tint: 'red' }, imageUrl: 'data:image/png;base64,' + 'A'.repeat(87_476) }))
  for (const value of [null, { ...input, appearance: { symbol: 'sparkles', tint: '#fff' } },
    { ...input, imageUrl: 'file:///private/icon.png' }, { ...input, imageUrl: 'data:image/svg+xml;base64,PHN2Zz4=' },
    { ...input, imageUrl: 'data:image/png;base64,AAAA?' }, { ...input, imageUrl: 'data:image/png;base64,' },
    { ...input, imageUrl: 'data:image/png;base64,' + 'A'.repeat(87_500) }, { ...input, nativePath: '/private/addon.node' }]) {
    assert.equal(snapshotUserRaycastSymbolPreview(value), undefined)
  }
})
