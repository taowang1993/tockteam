import { isUserRaycastGridImageProjection } from './user-raycast-grid-content.ts'
import { hasUserRaycastItemIcon, projectUserRaycastItemIcon, userRaycastItemIconContent, USER_RAYCAST_ITEM_ICON_FIELDS } from './user-raycast-item-icon.ts'

const fields = new Set(['title', 'description', ...USER_RAYCAST_ITEM_ICON_FIELDS])
const text = (value: unknown): value is string => typeof value === 'string' && new TextEncoder().encode(value).byteLength <= 16_384

/** Public metadata and artwork stay inert; the API owns the separate action children. */
export function projectUserRaycastEmptyView(props: Record<string, unknown>): Record<string, string | boolean> {
  const result: Record<string, string | boolean> = {}
  for (const key of ['title', 'description']) if (props[key] !== undefined) {
    if (!text(props[key])) throw Error('Invalid empty view text')
    result[key] = props[key]
  }
  return { ...result, ...projectUserRaycastItemIcon(props.icon) }
}

/** Host and browser independently admit only the closed EmptyView packet. */
export function isUserRaycastEmptyViewProjection(value: unknown): boolean {
  try {
    if (value === null || typeof value !== 'object' || Array.isArray(value) || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) return false
    const props = value as Record<string, unknown>
    for (const key of Reflect.ownKeys(props)) {
      const descriptor = Object.getOwnPropertyDescriptor(props, key)
      if (typeof key !== 'string' || !fields.has(key) || !descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return false
    }
    if (['title', 'description'].some(key => Object.hasOwn(props, key) && !text(props[key]))) return false
    return !hasUserRaycastItemIcon(props) || isUserRaycastGridImageProjection(userRaycastItemIconContent(props))
  } catch { return false }
}
