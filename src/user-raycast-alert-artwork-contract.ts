import { isUserRaycastRasterSource } from './user-raycast-grid-content.ts'
import { snapshotUserRaycastAlertOptions, type UserRaycastAlertIcon } from './user-raycast-alert-contract.ts'
import { isUserRaycastSVGSource } from './user-raycast-svg.ts'

type PublicImage = Extract<UserRaycastAlertIcon, { readonly source: unknown }>
type ArtworkSource = string | Readonly<{ light: string; dark: string }>
type Image = Omit<PublicImage, 'source' | 'fallback'> & Readonly<{ source: ArtworkSource; fallback?: ArtworkSource | null }>
export type UserRaycastAlertArtwork = null | string | Readonly<Image & { sourceRendering?: 'template'; fallbackRendering?: 'template' }>
const invalid = (): never => { throw new Error('Invalid or unsupported confirmation artwork') }
const isArtwork = (value: unknown): value is string => isUserRaycastRasterSource(value) || isUserRaycastSVGSource(value)

/** Resolved child data has a separate contract from caller-supplied SDK images. */
export function snapshotUserRaycastAlertArtwork(value: unknown): UserRaycastAlertArtwork {
  // A valid resource that could not be loaded is optional. Public icon:null is still invalid.
  if (value === null) return null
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
  const sourceIsArtwork = (source: PublicImage['source']): source is ArtworkSource => typeof source === 'string'
    ? isArtwork(source) : !('fileIcon' in source) && isArtwork(source.light) && isArtwork(source.dark)
  let result: UserRaycastAlertArtwork
  if (typeof icon === 'string') {
    if (!isArtwork(icon)) return invalid()
    result = icon
  } else {
    const { source, fallback, ...transforms } = icon
    if (!sourceIsArtwork(source) || fallback != null && !sourceIsArtwork(fallback)
      || fallbackRendering !== undefined && fallback == null) return invalid()
    result = Object.freeze({ source, ...(fallback === undefined ? {} : { fallback }), ...transforms,
      ...(sourceRendering ? { sourceRendering } : {}), ...(fallbackRendering ? { fallbackRendering } : {}) })
  }
  if (Buffer.byteLength(JSON.stringify(result)) > 512 * 1024) return invalid()
  return result
}
