import { lstatSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, isAbsolute } from 'node:path'
import { types as nativeValueTypes } from 'node:util'
import { LAUNCHER_EXTENSION_TINTS, snapshotLauncherExtensionAppearance, type LauncherExtensionAppearance } from './launcher-extension-appearances.ts'
import { snapshotUserRaycastLauncherPNG } from './user-raycast-launcher-artwork.ts'

const UNAVAILABLE = 'The packaged extension symbol renderer is unavailable.'
const DRAW_FAILED = 'The extension symbol could not be drawn.'
const ARTWORK_UNAVAILABLE = 'The packaged extension artwork renderer is unavailable.'
const ARTWORK_FAILED = 'The extension icon could not be drawn.'
function own(value: unknown, key: string): unknown {
  if (!value || typeof value !== 'object') return
  const descriptor = Object.getOwnPropertyDescriptor(value, key)
  return descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined
}

function renderedPNG(result: unknown, failure: string): string {
  const bytes = snapshotUserRaycastLauncherPNG(result)
  if (!bytes || bytes.readUInt32BE(16) !== 80 || bytes.readUInt32BE(20) !== 80) throw Error(failure)
  return `data:image/png;base64,${bytes.toString('base64')}`
}

/** Desktop-only first-party symbol rasterization; implemented through the packaged native bridge. */
export function createLauncherMacSymbolRenderer(path: string): Readonly<{
  render: (appearance: LauncherExtensionAppearance, isCurrent: () => boolean) => Promise<string>
  renderArtwork: (png: Buffer, isCurrent: () => boolean) => Promise<string>
  close: () => void
}> {
  if (process.platform !== 'darwin' || (process as NodeJS.Process & { type?: string }).type !== 'browser') throw Error('Extension symbols require Mac Desktop Main.')
  let render: (symbol: string, color: string) => unknown
  let renderArtwork: ((png: Buffer) => unknown) | undefined
  let cancel: ((job: Promise<unknown>) => unknown) | undefined
  try {
    if (!isAbsolute(path) || basename(path) !== 'menu-native.node') throw Error()
    const file = lstatSync(path)
    if (!file.isFile() || file.isSymbolicLink() || file.size <= 0 || file.size > 8 * 1024 * 1024) throw Error()
    const module: unknown = createRequire(import.meta.url)(path)
    const entry = own(module, 'renderLauncherSymbol')
    if (own(module, 'abiVersion') !== 6 || own(module, 'launcherSymbolAbiVersion') !== 1 || typeof entry !== 'function') throw Error()
    render = entry as typeof render
    const artwork = own(module, 'renderLauncherArtwork')
    if (own(module, 'launcherArtworkAbiVersion') === 1 && typeof artwork === 'function') renderArtwork = artwork as NonNullable<typeof renderArtwork>
    const cancelEntry = own(module, 'cancelLauncherIconJob')
    if (typeof cancelEntry === 'function') cancel = cancelEntry as NonNullable<typeof cancel>
  } catch { throw Error(UNAVAILABLE) }
  const pending = new Set<Promise<unknown>>()
  let closed = false
  const currentOwner = (isCurrent: () => boolean, message: string) => () => {
    try { if (!closed && isCurrent() && !closed) return } catch { /* Owner failures carry no paths into presentation. */ }
    throw Error(message)
  }
  const requestCancellation = (job: Promise<unknown>) => {
    try { cancel?.(job) } catch { /* A job still belongs to its owner until it settles. */ }
  }
  const draw = async (start: () => unknown, current: () => void, failure: string): Promise<string> => {
    let owned: Promise<unknown> | undefined, result: unknown
    try {
      const job = start()
      if (cancel && nativeValueTypes.isPromise(job)) {
        owned = job
        pending.add(job)
        // Native async initialization can run hooks that close the renderer before the call returns.
        if (closed) requestCancellation(job)
      }
      result = await job
    } catch {
      if (closed) current()
      throw Error(failure)
    } finally {
      if (owned) pending.delete(owned)
    }
    current()
    return renderedPNG(result, failure)
  }
  return Object.freeze({
    render: async (value: LauncherExtensionAppearance, isCurrent: () => boolean, ...extra: unknown[]): Promise<string> => {
      const appearance = snapshotLauncherExtensionAppearance(value)
      if (extra.length || !appearance || typeof isCurrent !== 'function') throw Error('Invalid extension symbol request.')
      const current = currentOwner(isCurrent, 'The extension symbol is no longer current.')
      current()
      const color = LAUNCHER_EXTENSION_TINTS.find(tint => tint.id === appearance.tint)!.color
      return draw(() => render(appearance.symbol, color), current, DRAW_FAILED)
    },
    renderArtwork: async (value: Buffer, isCurrent: () => boolean, ...extra: unknown[]): Promise<string> => {
      const bytes = snapshotUserRaycastLauncherPNG(value)
      if (extra.length || !bytes || typeof isCurrent !== 'function') throw Error('Invalid extension artwork request.')
      const current = currentOwner(isCurrent, 'The extension icon is no longer current.')
      current()
      const start = renderArtwork
      if (!start) throw Error(ARTWORK_UNAVAILABLE)
      return draw(() => start(bytes), current, ARTWORK_FAILED)
    },
    close: (): void => {
      if (closed) return
      closed = true
      for (const job of pending) requestCancellation(job)
    },
  })
}
