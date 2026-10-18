import { resolveUserRaycastImageAsset } from './user-raycast-image-assets.ts'
import { isUserRaycastRasterSource } from './user-raycast-grid-content.ts'
import { snapshotUserRaycastAlertOptions, type UserRaycastAlertIcon } from './user-raycast-alert-contract.ts'
import { isUserRaycastSVGSource } from './user-raycast-svg.ts'
import type { LauncherThemeProjection } from './launcher-theme.ts'

const isArtwork = (value: unknown): value is string => isUserRaycastRasterSource(value) || isUserRaycastSVGSource(value)
const invalid = (): never => { throw new Error('Invalid or unsupported confirmation artwork') }

/** Admit only complete inert artwork data for the Host/browser boundary. */
export function snapshotUserRaycastAlertArtwork(value: unknown): UserRaycastAlertIcon {
  const icon = snapshotUserRaycastAlertOptions({ title: '', icon: value }).request.icon
  if (icon === undefined || typeof icon === 'object' && 'fileIcon' in icon) return invalid()
  const sourceIsArtwork = (source: unknown): boolean => typeof source === 'string'
    ? isArtwork(source)
    : !!source && typeof source === 'object' && isArtwork((source as { light?: unknown }).light) && isArtwork((source as { dark?: unknown }).dark)
  if (typeof icon === 'string') {
    if (!isArtwork(icon)) return invalid()
  } else {
    if (!sourceIsArtwork(icon.source) || icon.fallback != null && !sourceIsArtwork(icon.fallback)) return invalid()
  }
  let encoded: string | undefined
  try { encoded = JSON.stringify(icon) } catch { return invalid() }
  if (encoded === undefined || Buffer.byteLength(encoded) > 512 * 1024) return invalid()
  return icon
}

/** Resolve child-owned artwork before crossing into Host or browser presentation. */
export async function resolveUserRaycastAlertArtwork(icon: UserRaycastAlertIcon, assets: string, signal: AbortSignal, mode: LauncherThemeProjection['mode']): Promise<UserRaycastAlertIcon> {
  signal.throwIfAborted()
  if (mode !== 'light' && mode !== 'dark') return invalid()
  const normalized = snapshotUserRaycastAlertOptions({ title: '', icon }).request.icon
  if (normalized === undefined || typeof normalized === 'object' && 'fileIcon' in normalized) return invalid()
  const resolve = (source: string | Readonly<{ light: string; dark: string }>): string => {
    const selected = typeof source === 'string' ? source : source[mode]
    signal.throwIfAborted()
    const result = resolveUserRaycastImageAsset(selected, assets)
    signal.throwIfAborted()
    if (!isArtwork(result)) return invalid()
    return result
  }
  if (typeof normalized === 'string') {
    try { return snapshotUserRaycastAlertArtwork(resolve(normalized)) }
    catch { signal.throwIfAborted(); return invalid() }
  }

  let primary: string | undefined
  try { primary = resolve(normalized.source) }
  catch { signal.throwIfAborted() }
  let fallback: string | null | undefined
  if (normalized.fallback === null) fallback = null
  else if (normalized.fallback !== undefined) {
    try { fallback = resolve(normalized.fallback) }
    catch { signal.throwIfAborted() }
  }
  signal.throwIfAborted()
  const source = primary ?? (typeof fallback === 'string' ? fallback : undefined)
  if (source === undefined) return invalid()
  const resolved: UserRaycastAlertIcon = Object.freeze({ source,
    ...(primary !== undefined && fallback !== undefined ? { fallback } : {}),
    ...(normalized.mask === undefined ? {} : { mask: normalized.mask }),
    ...(normalized.tintColor === undefined ? {} : { tintColor: normalized.tintColor }),
  })
  return snapshotUserRaycastAlertArtwork(resolved)
}
