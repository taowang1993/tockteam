import { isUserRaycastRasterSource } from './user-raycast-grid-content.ts'
import { snapshotUserRaycastAlertOptions, type UserRaycastAlertIcon } from './user-raycast-alert-contract.ts'
import { isUserRaycastSVGSource } from './user-raycast-svg.ts'

type Image = Extract<UserRaycastAlertIcon, { readonly source: unknown }>
export type UserRaycastAlertArtwork = string | Readonly<Image & { sourceRendering?: 'template'; fallbackRendering?: 'template' }>
const invalid = (): never => { throw new Error('Invalid or unsupported confirmation artwork') }
const isArtwork = (value: unknown): value is string => isUserRaycastRasterSource(value) || isUserRaycastSVGSource(value)

/** Resolved child data has a separate contract from caller-supplied SDK images. */
export function snapshotUserRaycastAlertArtwork(value: unknown): UserRaycastAlertArtwork {
  let raw = value, sourceRendering: 'template' | undefined, fallbackRendering: 'template' | undefined
  if (value && typeof value === 'object') {
    if (Array.isArray(value) || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) return invalid()
    const fields: Record<string, unknown> = Object.create(null)
    for (const key of Reflect.ownKeys(value)) {
      const field = Object.getOwnPropertyDescriptor(value, key)
      if (typeof key !== 'string' || !field?.enumerable || !Object.hasOwn(field, 'value')) return invalid()
      if (key === 'sourceRendering' || key === 'fallbackRendering') {
        if (field.value !== 'template') return invalid()
        if (key === 'sourceRendering') sourceRendering = field.value
        else fallbackRendering = field.value
      } else fields[key] = field.value
    }
    raw = fields
  }
  const icon = snapshotUserRaycastAlertOptions({ title: '', icon: raw }).request.icon
  if (icon === undefined || typeof icon === 'object' && 'fileIcon' in icon) return invalid()
  const sourceIsArtwork = (source: Image['source']): boolean => typeof source === 'string'
    ? isArtwork(source) : isArtwork(source.light) && isArtwork(source.dark)
  let result: UserRaycastAlertArtwork
  if (typeof icon === 'string') {
    if (!isArtwork(icon)) return invalid()
    result = icon
  } else {
    if (!sourceIsArtwork(icon.source) || icon.fallback != null && !sourceIsArtwork(icon.fallback)
      || fallbackRendering !== undefined && icon.fallback == null) return invalid()
    result = Object.freeze({ ...icon, ...(sourceRendering ? { sourceRendering } : {}), ...(fallbackRendering ? { fallbackRendering } : {}) })
  }
  if (Buffer.byteLength(JSON.stringify(result)) > 512 * 1024) return invalid()
  return result
}
