import { createHash } from 'node:crypto'
import { snapshotLauncherExtensionAppearance, snapshotLauncherExtensionAppearances, type LauncherExtensionAppearance, type LauncherExtensionAppearanceSetting } from './launcher-extension-appearances.ts'
import { snapshotLauncherExtensionIcons, type LauncherExtensionIcon } from './launcher-extension-icons.ts'
import type { LauncherSymbolCatalog } from './launcher-symbol-catalog.ts'
import { snapshotUserRaycastLauncherPNG } from './user-raycast-launcher-artwork.ts'

type Options = Readonly<{
  renderer: () => Readonly<{
    render: (appearance: LauncherExtensionAppearance, isCurrent: () => boolean) => Promise<string>
    renderArtwork: (png: Buffer, isCurrent: () => boolean) => Promise<string>
    close?: () => void
  }>
  catalog: (signal: AbortSignal) => Promise<LauncherSymbolCatalog>
  readAppearances: () => unknown
  publish: (icons: readonly LauncherExtensionIcon[]) => void
}>
type Scan = Readonly<{ image: (png: Buffer | undefined, isCurrent: () => boolean) => Promise<string | undefined> }>
const MAX_CACHE_ENTRIES = 256, MAX_CACHE_BYTES = 16 * 1024 * 1024, MAX_PENDING = 8
const MAX_SCAN_BYTES = 8 * 1024 * 1024, MAX_SCAN_ASSETS = 65 * 128 // Owned catalog slots plus legacy, each with bounded files.
const UNAVAILABLE = 'The extension icon could not be prepared.'
const CANCELED = 'Extension icon preparation was canceled.'
const BUSY = 'Extension icon rendering is busy. Try again.'
const symbolKey = (appearance: LauncherExtensionAppearance) => `symbol:${appearance.symbol}:${appearance.tint}`

/** Host-only prepared pixels; bundle and command authority always remain elsewhere. */
export function createLauncherExtensionIconAssets(options: Options): Readonly<{
  catalog: (isCurrent: () => boolean) => Promise<LauncherSymbolCatalog>
  symbol: (appearance: LauncherExtensionAppearance, isCurrent: () => boolean) => Promise<string>
  createScan: () => Scan
  synchronize: () => Promise<void>
  icons: () => readonly LauncherExtensionIcon[]
  close: () => Promise<void>
}> {
  const catalogController = new AbortController()
  let catalogLoading: Promise<LauncherSymbolCatalog> | undefined
  let native: ReturnType<Options['renderer']> | undefined, rendererUnavailable = false
  let closed = false, sequence = 0, cacheBytes = 0
  const cache = new Map<string, string>(), pending = new Map<string, Promise<string>>()
  let activeSymbols = new Map<string, Readonly<{ key: string; imageUrl: string }>>()
  let visible: readonly LauncherExtensionIcon[] = Object.freeze([])
  const current = (isCurrent: () => boolean) => {
    try { if (!closed && typeof isCurrent === 'function' && isCurrent()) return } catch { /* Fixed cancellation text only. */ }
    throw Error(CANCELED)
  }
  const renderer = () => {
    if (rendererUnavailable) throw Error(UNAVAILABLE)
    if (!native) {
      try { native = options.renderer() } catch { rendererUnavailable = true; throw Error(UNAVAILABLE) }
    }
    return native
  }
  const publish = (rows: readonly LauncherExtensionIcon[]) => {
    if (rows.length === visible.length && rows.every((row, index) => row.installationId === visible[index]!.installationId && row.imageUrl === visible[index]!.imageUrl)) return
    try { options.publish(rows) } catch { throw Error('Extension icons could not be updated.') }
    visible = rows
  }
  const remember = (key: string, imageUrl: string) => {
    const previous = cache.get(key)
    if (previous !== undefined) { cacheBytes -= previous.length; cache.delete(key) }
    cache.set(key, imageUrl); cacheBytes += imageUrl.length
    while (cache.size > MAX_CACHE_ENTRIES || cacheBytes > MAX_CACHE_BYTES) {
      const oldest = cache.keys().next().value!
      cacheBytes -= cache.get(oldest)!.length; cache.delete(oldest)
    }
  }
  const image = (key: string, render: () => Promise<string>): Promise<string> => {
    if (closed) return Promise.reject(Error(CANCELED))
    const cached = cache.get(key)
    if (cached !== undefined) { cache.delete(key); cache.set(key, cached); return Promise.resolve(cached) }
    const running = pending.get(key)
    if (running) return running
    if (pending.size >= MAX_PENDING) return Promise.reject(Error(BUSY))
    const job = (async () => {
      // Register ownership before an injected renderer can complete or reenter.
      await Promise.resolve()
      try {
        if (closed) throw Error()
        const source = await render()
        if (closed) throw Error()
        const prepared = snapshotLauncherExtensionIcons([{ installationId: 'legacy', imageUrl: source }])?.[0]?.imageUrl
        if (!prepared) throw Error()
        remember(key, prepared)
        return prepared
      } catch { throw Error(closed ? CANCELED : UNAVAILABLE) }
    })()
    pending.set(key, job)
    const finish = () => { if (pending.get(key) === job) pending.delete(key) }
    void job.then(finish, finish)
    return job
  }
  const catalog = async (isCurrent: () => boolean): Promise<LauncherSymbolCatalog> => {
    current(isCurrent)
    catalogLoading ??= Promise.resolve().then(async () => {
      if (closed) throw Error(CANCELED)
      return await options.catalog(catalogController.signal)
    })
    let result: LauncherSymbolCatalog
    try { result = await catalogLoading } catch { current(isCurrent); throw Error(UNAVAILABLE) }
    current(isCurrent)
    return result
  }
  const symbol = async (value: LauncherExtensionAppearance, isCurrent: () => boolean): Promise<string> => {
    current(isCurrent)
    const appearance = snapshotLauncherExtensionAppearance(value)
    if (!appearance) throw Error('Invalid extension icon choice.')
    let available = false
    try { available = (await catalog(isCurrent)).has(appearance.symbol) } catch { current(isCurrent); throw Error(UNAVAILABLE) }
    current(isCurrent)
    if (!available) throw Error('This extension symbol is unavailable on this Mac.')
    let result: string
    try { result = await image(symbolKey(appearance), async () => await renderer().render(appearance, () => !closed)) }
    catch (error) { current(isCurrent); throw error }
    current(isCurrent)
    return result
  }
  const read = (): readonly LauncherExtensionAppearanceSetting[] => {
    try {
      const rows = snapshotLauncherExtensionAppearances(options.readAppearances())
      if (rows) return rows
    } catch { /* Private settings diagnostics are not presentation text. */ }
    throw Error('Extension icon choices could not be read.')
  }
  const reconcile = (settings: readonly LauncherExtensionAppearanceSetting[]) => {
    const next = new Map<string, Readonly<{ key: string; imageUrl: string }>>()
    const rows: LauncherExtensionIcon[] = []
    for (const choice of settings) {
      const key = symbolKey(choice), previous = activeSymbols.get(choice.installationId)
      const imageUrl = previous?.key === key ? previous.imageUrl : cache.get(key)
      if (imageUrl !== undefined) {
        next.set(choice.installationId, Object.freeze({ key, imageUrl }))
        rows.push(Object.freeze({ installationId: choice.installationId, imageUrl }))
      }
    }
    publish(Object.freeze(rows))
    activeSymbols = next
  }
  const synchronize = async (): Promise<void> => {
    if (closed) return
    const generation = ++sequence
    let settings: readonly LauncherExtensionAppearanceSetting[]
    try { settings = read() } catch (error) { reconcile([]); throw error }
    // In particular, reset removes the old override before any asynchronous work.
    reconcile(settings)
    for (const choice of settings) {
      if (closed || generation !== sequence) return
      if (activeSymbols.get(choice.installationId)?.key === symbolKey(choice)) continue
      try {
        const imageUrl = await symbol({ symbol: choice.symbol, tint: choice.tint }, () => generation === sequence)
        if (closed || generation !== sequence) return
        // Keep current choices alive even when concurrent original artwork churns the LRU.
        activeSymbols.set(choice.installationId, Object.freeze({ key: symbolKey(choice), imageUrl }))
      }
      catch { if (closed || generation !== sequence) return }
    }
    if (closed || generation !== sequence) return
    let latest: readonly LauncherExtensionAppearanceSetting[]
    try { latest = read() } catch (error) { reconcile([]); throw error }
    // A lost notification may leave choices newer than this warm-up; never publish stale pixels.
    reconcile(JSON.stringify(latest) === JSON.stringify(settings) ? settings : latest)
  }
  return Object.freeze({
    catalog,
    symbol,
    createScan: (): Scan => {
      const prepared = new Map<string, string>(), failed = new Set<string>(), attempted = new Set<string>()
      let bytesUsed = 0, exhausted = false
      return Object.freeze({
        image: async (value: Buffer | undefined, isCurrent: () => boolean): Promise<string | undefined> => {
          current(isCurrent)
          const bytes = snapshotUserRaycastLauncherPNG(value)
          if (!bytes) return
          const key = 'artwork:' + createHash('sha256').update(bytes).digest('hex')
          const known = prepared.get(key)
          if (known !== undefined) return known
          if (failed.has(key)) return
          if (!attempted.has(key)) {
            if (exhausted || attempted.size >= MAX_SCAN_ASSETS) return
            attempted.add(key)
          }
          let result: string
          try { result = await image(key, async () => await renderer().renderArtwork(bytes, () => !closed)) }
          catch { current(isCurrent); failed.add(key); return }
          current(isCurrent)
          const shared = prepared.get(key)
          if (shared !== undefined) return shared
          if (bytesUsed + result.length > MAX_SCAN_BYTES) { exhausted = true; failed.add(key); return }
          bytesUsed += result.length; prepared.set(key, result)
          return result
        },
      })
    },
    synchronize,
    icons: () => visible,
    close: async (): Promise<void> => {
      const firstClose = !closed
      closed = true; ++sequence
      if (firstClose) {
        try { native?.close?.() } catch { /* Keep waiting for every started job. */ }
      }
      catalogController.abort()
      cache.clear(); cacheBytes = 0; activeSymbols.clear()
      try { publish(Object.freeze([])) } finally {
        visible = Object.freeze([])
        await Promise.allSettled([...pending.values(), ...(catalogLoading ? [catalogLoading] : [])])
      }
    },
  })
}
