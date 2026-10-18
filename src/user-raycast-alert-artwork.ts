import { resolveUserRaycastImageAsset } from './user-raycast-image-assets.ts'
import { isUserRaycastRasterSource } from './user-raycast-grid-content.ts'
import { snapshotUserRaycastAlertOptions, type UserRaycastAlertIcon } from './user-raycast-alert-contract.ts'
import { isUserRaycastSVGSource } from './user-raycast-svg.ts'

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

const resolveSource = (source: string | Readonly<{ light: string; dark: string }>, assets: string): string | Readonly<{ light: string; dark: string }> =>
  typeof source === 'string'
    ? resolveUserRaycastImageAsset(source, assets)
    : Object.freeze({ light: resolveUserRaycastImageAsset(source.light, assets), dark: resolveUserRaycastImageAsset(source.dark, assets) })

/** Resolve child-owned artwork before crossing into Host or browser presentation. */
export async function resolveUserRaycastAlertArtwork(icon: UserRaycastAlertIcon, assets: string, signal: AbortSignal): Promise<UserRaycastAlertIcon> {
  signal.throwIfAborted()
  const normalized = snapshotUserRaycastAlertOptions({ title: '', icon }).request.icon
  if (normalized === undefined || typeof normalized === 'object' && 'fileIcon' in normalized) return invalid()
  const resolved: UserRaycastAlertIcon = typeof normalized === 'string'
    ? resolveUserRaycastImageAsset(normalized, assets)
    : Object.freeze({
      source: resolveSource(normalized.source, assets),
      ...(normalized.fallback === undefined ? {} : { fallback: normalized.fallback === null ? null : resolveSource(normalized.fallback, assets) }),
      ...(normalized.mask === undefined ? {} : { mask: normalized.mask }),
      ...(normalized.tintColor === undefined ? {} : { tintColor: normalized.tintColor }),
    })
  signal.throwIfAborted()
  return snapshotUserRaycastAlertArtwork(resolved)
}
