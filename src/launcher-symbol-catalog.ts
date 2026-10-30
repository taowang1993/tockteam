export type LauncherSymbolCatalogResult = Readonly<{ symbols: readonly Readonly<{ name: string; label: string; categories: readonly string[] }>[]; total: number; hasMore: boolean }>
export type LauncherSymbolCatalog = Readonly<{ source: 'system' | 'suggested'; categories: readonly Readonly<{ id: string; title: string }>[]; has: (name: unknown) => boolean; search: (query: string, options?: Readonly<{ category?: string; offset?: number; limit?: number }>) => LauncherSymbolCatalogResult }>

const SYMBOL = /^[a-z0-9][a-z0-9.]{0,127}$/u
const CATEGORY = /^[a-z][a-z0-9_-]{0,63}$/u
const LOCALE_SUFFIX = /(?:^|\.)(?:ar|he|hi|ja|ko|th|zh|bn|gu|kn|ml|mni|mr|or|pa|sat|si|ta|te|el|ru|km|my)$/u
const RTL_SEGMENT = /(?:^|\.)rtl(?:\.|$)/u
const MAX_METADATA_ENTRIES = 16_384
const MAX_METADATA_TEXT_BYTES = 4 * 1024 * 1024
const INVALID_SEARCH = 'Invalid symbol catalog search.'

const FALLBACK_NAMES = Object.freeze([
  'shippingbox', 'puzzlepiece.extension', 'square.grid.2x2', 'app', 'square.stack', 'folder', 'folder.fill', 'doc', 'doc.text', 'doc.on.doc',
  'text.alignleft', 'list.bullet', 'list.number', 'checklist', 'checkmark.circle', 'xmark.circle', 'plus.circle', 'minus.circle', 'magnifyingglass',
  'sparkles', 'star', 'heart', 'bolt', 'flame', 'sun.max', 'moon', 'cloud', 'drop', 'leaf', 'globe', 'network', 'link', 'paperclip', 'envelope',
  'tray', 'archivebox', 'calendar', 'clock', 'stopwatch', 'timer', 'bell', 'bubble.left', 'quote.bubble', 'paperplane', 'cursorarrow', 'hand.tap',
  'arrow.up.right.square', 'arrow.down.circle', 'arrow.clockwise', 'arrow.triangle.2.circlepath', 'command', 'keyboard', 'terminal',
  'chevron.left.forwardslash.chevron.right', 'curlybraces', 'number', 'percent', 'function', 'x.squareroot', 'chart.bar', 'chart.line.uptrend.xyaxis',
  'tablecells', 'square.split.2x2', 'slider.horizontal.3', 'gearshape', 'wrench.and.screwdriver', 'hammer', 'paintbrush', 'paintpalette', 'camera',
  'photo', 'film', 'play.circle', 'speaker.wave.2', 'music.note', 'headphones', 'waveform', 'mic', 'book', 'bookmark', 'lightbulb', 'flag', 'map',
  'location', 'pin', 'cup.and.saucer',
])
const ALIASES: Readonly<Record<string, string>> = Object.freeze({ coffee: 'cup.and.saucer', tea: 'cup.and.saucer', settings: 'gearshape', preferences: 'gearshape', package: 'shippingbox', box: 'shippingbox', plugin: 'puzzlepiece.extension', extension: 'puzzlepiece.extension' })
const ARTICLES = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'so', 'yet', 'as', 'at', 'by', 'in', 'of', 'on', 'to', 'up', 'via'])

type Item = Readonly<{ name: string; label: string; categories: readonly string[]; searchText: string }>
type Metadata = Readonly<{ order: readonly string[]; categories: ReadonlyMap<string, readonly string[]>; search: ReadonlyMap<string, readonly string[]>; restrictions: ReadonlySet<string> }>

function titleCase(value: string): string {
  const words = value.split(/[._-]+/u).filter(Boolean).map(word => word.toLowerCase())
  return words.map((word, index) => index > 0 && index < words.length - 1 && ARTICLES.has(word)
    ? word : word[0]!.toUpperCase() + word.slice(1)).join(' ')
}

function exactRecord(value: unknown, expected: readonly string[]): Record<string, unknown> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)
    || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return
  const keys = Reflect.ownKeys(value)
  if (keys.length !== expected.length || expected.some(key => !keys.includes(key))) return
  const result: Record<string, unknown> = Object.create(null) as Record<string, unknown>
  for (const key of expected) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
    result[key] = descriptor.value
  }
  return result
}

function arrayValues(value: unknown, min: number, max: number): unknown[] | undefined {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length < min || value.length > max) return
  const keys = Reflect.ownKeys(value)
  if (keys.length !== value.length + 1 || !keys.includes('length')) return
  const result: unknown[] = []
  for (let index = 0; index < value.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, index)
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
    result.push(descriptor.value)
  }
  return result
}

function parseMetadata(value: unknown): Metadata | undefined {
  try {
    const record = exactRecord(value, ['order', 'categories', 'search', 'restrictions'])
    if (!record) return
    let textBytes = 0
    const text = (candidate: unknown, maxChars: number, maxBytes: number): candidate is string => {
      if (typeof candidate !== 'string' || candidate.length > maxChars || !candidate.isWellFormed()) return false
      const bytes = new TextEncoder().encode(candidate).byteLength
      if (bytes > maxBytes || (textBytes += bytes) > MAX_METADATA_TEXT_BYTES) return false
      return true
    }
    const orderInput = arrayValues(record.order, 0, MAX_METADATA_ENTRIES)
    if (!orderInput) return
    const order: string[] = []
    for (const candidate of orderInput) {
      if (!text(candidate, 128, 512) || !SYMBOL.test(candidate)) return
      order.push(candidate)
    }
    const readMap = (candidate: unknown): Map<string, unknown> | undefined => {
      if (typeof candidate !== 'object' || candidate === null || Array.isArray(candidate)
        || ![Object.prototype, null].includes(Object.getPrototypeOf(candidate))) return
      const keys = Reflect.ownKeys(candidate)
      if (keys.length > MAX_METADATA_ENTRIES) return
      const map = new Map<string, unknown>()
      for (const key of keys) {
        if (typeof key !== 'string' || !text(key, 128, 512) || !SYMBOL.test(key)) return
        const descriptor = Object.getOwnPropertyDescriptor(candidate, key)
        if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
        map.set(key, descriptor.value)
      }
      return map
    }
    const rawCategories = readMap(record.categories), rawSearch = readMap(record.search), rawRestrictions = readMap(record.restrictions)
    if (!rawCategories || !rawSearch || !rawRestrictions) return
    const categories = new Map<string, readonly string[]>()
    for (const [name, raw] of rawCategories) {
      const values = arrayValues(raw, 0, 32)
      if (!values) return
      const normalized: string[] = [], seen = new Set<string>()
      for (const category of values) {
        if (!text(category, 64, 256) || !CATEGORY.test(category)) return
        if (seen.has(category)) continue
        seen.add(category); normalized.push(category)
      }
      categories.set(name, Object.freeze(normalized))
    }
    const search = new Map<string, readonly string[]>()
    for (const [name, raw] of rawSearch) {
      const values = arrayValues(raw, 0, 64)
      if (!values) return
      const normalized: string[] = []
      for (const term of values) {
        if (!text(term, 128, 512)) return
        normalized.push(term)
      }
      search.set(name, Object.freeze(normalized))
    }
    const restrictions = new Set<string>()
    for (const [name, raw] of rawRestrictions) {
      if (!text(raw, 4096, 16_384)) return
      restrictions.add(name)
    }
    return Object.freeze({ order: Object.freeze(order), categories, search, restrictions })
  } catch { return }
}

function validateSearch(query: unknown, options: unknown, categories: ReadonlySet<string>): Readonly<{ query: string; category: string; offset: number; limit: number }> {
  const invalid = (): never => { throw new Error(INVALID_SEARCH) }
  try {
    if (typeof query !== 'string' || query.length > 128 || !query.isWellFormed()
      || /[\u0000-\u001f\u007f-\u009f]/u.test(query) || new TextEncoder().encode(query).byteLength > 512) return invalid()
    let category: unknown, offset: unknown, limit: unknown
    if (options !== undefined) {
      if (typeof options !== 'object' || options === null || Array.isArray(options)
        || ![Object.prototype, null].includes(Object.getPrototypeOf(options))) return invalid()
      for (const key of Reflect.ownKeys(options)) {
        if (typeof key !== 'string' || !['category', 'offset', 'limit'].includes(key)) return invalid()
        const descriptor = Object.getOwnPropertyDescriptor(options, key)
        if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return invalid()
        if (key === 'category') category = descriptor.value
        else if (key === 'offset') offset = descriptor.value
        else limit = descriptor.value
      }
    }
    if (category === undefined) category = 'suggested'
    if (offset === undefined) offset = 0
    if (limit === undefined) limit = 32
    if (typeof category !== 'string' || !categories.has(category)
      || !Number.isInteger(offset) || (offset as number) < 0 || (offset as number) > MAX_METADATA_ENTRIES
      || !Number.isInteger(limit) || (limit as number) < 1 || (limit as number) > 32) return invalid()
    return Object.freeze({ query: query.trim().toLowerCase(), category, offset: offset as number, limit: limit as number })
  } catch { return invalid() }
}

export function createLauncherSymbolCatalog(metadata?: unknown): LauncherSymbolCatalog {
  const parsed = parseMetadata(metadata)
  const order = parsed ? [...new Set(parsed.order)].filter(name => !parsed.restrictions.has(name) && !LOCALE_SUFFIX.test(name) && !RTL_SEGMENT.test(name)) : []
  const source = order.length ? 'system' as const : 'suggested' as const
  let rawItems: Array<{ name: string; label: string; categories: string[]; search: string[] }>
  if (parsed && source === 'system') {
    const seen = new Set(order)
    const curated = new Set(FALLBACK_NAMES.filter(name => seen.has(name)))
    if (!curated.size) for (const name of order.slice(0, 32)) curated.add(name)
    rawItems = order.map(name => ({ name, label: titleCase(name), categories: [...(parsed.categories.get(name) ?? []), ...(curated.has(name) ? ['suggested'] : [])], search: [...(parsed.search.get(name) ?? [])] }))
  } else {
    rawItems = FALLBACK_NAMES.filter(name => !parsed?.restrictions.has(name))
      .map(name => ({ name, label: titleCase(name), categories: ['suggested'], search: [] }))
  }
  const items: readonly Item[] = Object.freeze(rawItems.map(row => {
    const categories = Object.freeze([...new Set(row.categories)])
    const aliases = Object.entries(ALIASES).filter(([, target]) => target === row.name).map(([alias]) => alias)
    return Object.freeze({ name: row.name, label: row.label, categories,
      searchText: [row.name, row.label, ...categories.map(titleCase), ...row.search, ...aliases].join(' ').toLowerCase() })
  }))
  const byName = new Map(items.map(item => [item.name, item]))
  const categoryIds = new Set(['suggested', 'all'])
  for (const item of items) for (const category of item.categories) categoryIds.add(category)
  const categories = Object.freeze([...categoryIds].map(id => Object.freeze({ id, title: id === 'all' ? 'All Symbols' : titleCase(id) })))
  const categorySet = new Set(categoryIds)
  const catalog: LauncherSymbolCatalog = {
    source,
    categories,
    has: (name: unknown): boolean => typeof name === 'string' && byName.has(name),
    search: (query: string, options?: Readonly<{ category?: string; offset?: number; limit?: number }>): LauncherSymbolCatalogResult => {
      const args = validateSearch(query, options, categorySet)
      const tokens = args.query.split(/\s+/u).filter(Boolean)
      const matches = items.filter(item => {
        if (tokens.length) {
          return tokens.every(token => item.searchText.includes(token))
        }
        if (args.category === 'all') return true
        if (args.category === 'suggested') return item.categories.includes('suggested')
        return item.categories.includes(args.category)
      })
      const page = matches.slice(args.offset, args.offset + args.limit).map(({ name, label, categories: itemCategories }) => Object.freeze({ name, label, categories: itemCategories }))
      return Object.freeze({ symbols: Object.freeze(page), total: matches.length, hasMore: args.offset + page.length < matches.length })
    },
  }
  return Object.freeze(catalog)
}
