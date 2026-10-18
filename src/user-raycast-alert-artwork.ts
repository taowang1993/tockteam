import { resolveUserRaycastImageSource, type UserRaycastResolvedImage } from './user-raycast-image-assets.ts'
import { snapshotUserRaycastAlertOptions, type UserRaycastAlertIcon } from './user-raycast-alert-contract.ts'
import { snapshotUserRaycastAlertArtwork, type UserRaycastAlertArtwork } from './user-raycast-alert-artwork-contract.ts'
import type { LauncherThemeProjection } from './launcher-theme.ts'

export { snapshotUserRaycastAlertArtwork } from './user-raycast-alert-artwork-contract.ts'
const invalid = (): never => { throw new Error('Invalid or unsupported confirmation artwork') }

/** Resolve child-owned artwork before crossing into Host or browser presentation. */
export async function resolveUserRaycastAlertArtwork(icon: UserRaycastAlertIcon, assets: string, signal: AbortSignal, mode: LauncherThemeProjection['mode']): Promise<UserRaycastAlertArtwork> {
  signal.throwIfAborted()
  if (mode !== 'light' && mode !== 'dark') return invalid()
  const normalized = snapshotUserRaycastAlertOptions({ title: '', icon }).request.icon
  if (normalized === undefined || typeof normalized === 'object' && 'fileIcon' in normalized) return invalid()
  const resolve = (source: string | Readonly<{ light: string; dark: string }>): UserRaycastResolvedImage => {
    const selected = typeof source === 'string' ? source : source[mode]
    signal.throwIfAborted()
    const result = resolveUserRaycastImageSource(selected, assets)
    signal.throwIfAborted()
    return result
  }
  if (typeof normalized === 'string') {
    try {
      const image = resolve(normalized)
      return snapshotUserRaycastAlertArtwork(image.rendering ? { source: image.source, sourceRendering: image.rendering } : image.source)
    }
    catch { signal.throwIfAborted(); return invalid() }
  }

  let primary: UserRaycastResolvedImage | undefined
  try { primary = resolve(normalized.source) }
  catch { signal.throwIfAborted() }
  let fallback: UserRaycastResolvedImage | null | undefined
  if (normalized.fallback === null) fallback = null
  else if (normalized.fallback !== undefined) {
    try { fallback = resolve(normalized.fallback) }
    catch { signal.throwIfAborted() }
  }
  signal.throwIfAborted()
  const source = primary ?? fallback
  if (source == null) return invalid()
  const resolved: UserRaycastAlertArtwork = Object.freeze({ source: source.source,
    ...(source.rendering ? { sourceRendering: source.rendering } : {}),
    ...(primary !== undefined && fallback !== undefined ? { fallback: fallback?.source ?? null, ...(fallback?.rendering ? { fallbackRendering: fallback.rendering } : {}) } : {}),
    ...(normalized.mask === undefined ? {} : { mask: normalized.mask }),
    ...(normalized.tintColor === undefined ? {} : { tintColor: normalized.tintColor }),
  })
  return snapshotUserRaycastAlertArtwork(resolved)
}
