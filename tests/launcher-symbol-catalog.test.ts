import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherSymbolCatalog } from '../src/launcher-symbol-catalog.ts'

const metadata = {
  order: ['folder', 'coffee.mug', 'restricted.symbol', 'label.ja', 'second.item', 'folder'],
  categories: {
    folder: ['objects'], 'coffee.mug': ['food'], 'restricted.symbol': ['objects'], 'label.ja': ['objects'], 'second.item': ['objects'],
  },
  search: { folder: ['directory'], 'coffee.mug': ['coffee', 'cafe'], 'second.item': ['needle'] },
  restrictions: { 'restricted.symbol': 'Restricted', 'not.in.order': 'Restricted too' },
}

test('fallback catalog offers curated symbols and independent common-word aliases', () => {
  const catalog = createLauncherSymbolCatalog()
  assert.equal(catalog.source, 'suggested')
  assert.ok(Object.isFrozen(catalog) && Object.isFrozen(catalog.categories))
  assert.deepEqual(catalog.search('').symbols.slice(0, 3).map(row => row.name), ['shippingbox', 'puzzlepiece.extension', 'square.grid.2x2'])
  assert.equal(catalog.has('shippingbox'), true)
  assert.equal(catalog.has('not.a.real.symbol'), false)
  assert.equal(catalog.search('coffee').symbols[0]?.name, 'cup.and.saucer')
  assert.equal(catalog.search('tea').symbols[0]?.name, 'cup.and.saucer')
  assert.equal(catalog.search('preferences').symbols[0]?.name, 'gearshape')
  assert.equal(catalog.search('package').symbols[0]?.name, 'shippingbox')
  assert.equal(catalog.search('plugin').symbols[0]?.name, 'puzzlepiece.extension')
  assert.ok(Object.isFrozen(catalog.search('').symbols) && Object.isFrozen(catalog.search('').symbols[0]))
})

test('system catalog filters restrictions and localized variants, and text search ignores category', () => {
  const catalog = createLauncherSymbolCatalog(metadata)
  assert.equal(catalog.source, 'system')
  assert.equal(catalog.has('folder'), true)
  assert.equal(catalog.has('restricted.symbol'), false)
  assert.equal(catalog.has('label.ja'), false)
  assert.equal(catalog.search('coffee', { category: 'objects' }).symbols[0]?.name, 'coffee.mug')
  assert.equal(catalog.search('coffee', { category: 'food' }).symbols[0]?.name, 'coffee.mug')
  assert.equal(catalog.search('coffee', { category: 'objects' }).total, 1)
  assert.ok(catalog.categories.some(item => item.id === 'food'))
  assert.ok(catalog.categories.some(item => item.id === 'objects'))
  assert.deepEqual(catalog.search('').symbols.map(row => row.name), ['folder'])
  const noCurated = createLauncherSymbolCatalog({ order: ['alpha', 'beta'], categories: {}, search: {}, restrictions: {} })
  assert.deepEqual(noCurated.search('').symbols.map(row => row.name), ['alpha', 'beta'])
})

test('blank category browsing preserves source order, uniqueness, and bounded pagination', () => {
  const catalog = createLauncherSymbolCatalog(metadata)
  const all = catalog.search('', { category: 'all', limit: 32 })
  assert.deepEqual(all.symbols.map(row => row.name), ['folder', 'coffee.mug', 'second.item'])
  assert.equal(all.total, 3)
  const category = catalog.search('', { category: 'objects', offset: 0, limit: 1 })
  assert.deepEqual(category.symbols.map(row => row.name), ['folder'])
  assert.equal(category.total, 2)
  assert.equal(category.hasMore, true)
  const page = catalog.search('', { category: 'objects', offset: 1, limit: 1 })
  assert.deepEqual(page.symbols.map(row => row.name), ['second.item'])
  assert.equal(page.hasMore, false)
  assert.ok(Object.isFrozen(all) && Object.isFrozen(all.symbols) && Object.isFrozen(all.symbols[0]?.categories))
})

test('the system catalog accepts repeated category tags without discarding the catalog', () => {
  const catalog = createLauncherSymbolCatalog({
    order: ['camera.filters'],
    categories: { 'camera.filters': ['cameraandphotos', 'editing', 'editing', 'objectsandtools'] },
    search: {}, restrictions: {},
  })
  assert.equal(catalog.source, 'system', 'CoreGlyphs repeats editing for camera.filters on this Mac')
  const result = catalog.search('', { category: 'editing' })
  assert.equal(result.total, 1)
  assert.deepEqual(result.symbols[0]?.categories, ['cameraandphotos', 'editing', 'objectsandtools', 'suggested'])
})

test('empty or wholly filtered system data offers suggestions while retaining known restrictions', () => {
  for (const order of [[], ['restricted.symbol']]) {
    const catalog = createLauncherSymbolCatalog({ order, categories: {}, search: {}, restrictions: { 'restricted.symbol': 'Reserved', shippingbox: 'Reserved' } })
    assert.equal(catalog.source, 'suggested')
    assert.ok(catalog.search('').symbols.length > 0)
    assert.equal(catalog.has('shippingbox'), false, 'Known reserved marks stay filtered during fallback')
  }
})

test('system catalog excludes terminal localized variants without rejecting ordinary short suffixes', () => {
  const localized = [
    'character.book.closed.bn', 'character.book.closed.gu', 'character.book.closed.kn', 'character.book.closed.ml',
    'character.book.closed.mni', 'character.book.closed.mr', 'character.book.closed.or', 'character.book.closed.pa',
    'character.book.closed.sat', 'character.book.closed.si', 'character.book.closed.ta', 'character.book.closed.te',
    'textformat.el', 'characters.uppercase.ru', 'numbers.km', 'numbers.my',
    'folder.badge.questionmark.ar', 'richtext.page.he', 'richtext.page.hi', 'richtext.page.ja',
    'richtext.page.ko', 'richtext.page.th', 'richtext.page.zh',
  ]
  const ordinary = ['inset.filled.tv', 'plus.app', 'square.and.arrow.up', 'ar.folder']
  const catalog = createLauncherSymbolCatalog({ order: [...localized, ...ordinary], categories: {}, search: {}, restrictions: {} })
  for (const name of localized) assert.equal(catalog.has(name), false, `${name} should be excluded as a locale-specific variant`)
  for (const name of ordinary) assert.equal(catalog.has(name), true, `${name} should remain a selectable symbol`)
  assert.equal(createLauncherSymbolCatalog({ order: ['folder.rtl.back'], categories: {}, search: {}, restrictions: {} }).has('folder.rtl.back'), false)
})

test('invalid, absent, sparse, accessor, or hostile metadata falls back as a whole without reading getters', () => {
  assert.equal(createLauncherSymbolCatalog().source, 'suggested')
  let reads = 0
  const accessor = Object.defineProperty({ ...metadata }, 'order', { enumerable: true, get() { reads++; return metadata.order } })
  const hostile = new Proxy({}, { ownKeys() { throw Error('private metadata trap') } })
  const sparse = new Array(1)
  for (const invalid of [null, {}, { ...metadata, extra: true }, accessor, hostile, { ...metadata, order: sparse }]) {
    const catalog = createLauncherSymbolCatalog(invalid)
    assert.equal(catalog.source, 'suggested')
    assert.equal(catalog.has('shippingbox'), true)
  }
  assert.equal(reads, 0)
})

test('metadata entry, category, term, and restriction bounds trigger whole-catalog fallback', () => {
  const catalogFor = (override: Record<string, unknown>) => createLauncherSymbolCatalog({ ...metadata, ...override })
  const manyOrder = Array.from({ length: 16_385 }, (_, index) => `symbol${index}`)
  const manyCategories = Array.from({ length: 33 }, (_, index) => `category${index}`)
  const manyTerms = Array.from({ length: 65 }, (_, index) => `term${index}`)
  for (const invalid of [
    catalogFor({ order: manyOrder }),
    catalogFor({ categories: { ...metadata.categories, folder: manyCategories } }),
    catalogFor({ search: { ...metadata.search, folder: manyTerms } }),
    catalogFor({ restrictions: { 'restricted.symbol': 'x'.repeat(4097) } }),
  ]) assert.equal(invalid.source, 'suggested')
})

test('invalid search arguments fail with a fixed message', () => {
  const catalog = createLauncherSymbolCatalog(metadata)
  for (const [query, options] of [
    ['x'.repeat(129), undefined], ['é'.repeat(257), undefined], ['bad\u0000query', undefined], ['\ud800', undefined],
    ['', { offset: -1 }], ['', { offset: 16_385 }], ['', { limit: 0 }], ['', { limit: 33 }], ['', { category: 'missing' }],
    ['', { category: null as unknown as string }],
  ] as const) {
    assert.throws(() => catalog.search(query, options), error => {
      assert.ok(error instanceof Error)
      assert.equal(error.message, 'Invalid symbol catalog search.')
      return true
    })
  }
})
