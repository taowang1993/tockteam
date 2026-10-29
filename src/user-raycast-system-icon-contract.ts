/** Public, immutable macOS artwork only; these paths never enter a browser packet. */
export const USER_RAYCAST_SYSTEM_ICON_ROOT = '/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/'

export function isUserRaycastSystemIconPath(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(USER_RAYCAST_SYSTEM_ICON_ROOT)
    && /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,127}\.icns$/.test(value.slice(USER_RAYCAST_SYSTEM_ICON_ROOT.length))
}

export function userRaycastSystemIconPath(source: unknown): string | undefined {
  if (isUserRaycastSystemIconPath(source)) return source
  if (typeof source !== 'string' || source.length > 4096 || !source.startsWith('file:///') || /[?#\\]|%2f|%5c/i.test(source)) return
  // Decode the original spelling without URL dot-segment normalization.
  try {
    const path = decodeURIComponent(source.slice(7))
    if (isUserRaycastSystemIconPath(path)) return path
  } catch { /* Invalid escapes do not identify a public system resource. */ }
}
