import { isUserRaycastGridImageProjection } from './user-raycast-grid-content.ts'
import { hasUserRaycastItemIcon, userRaycastItemIconContent, USER_RAYCAST_ITEM_ICON_FIELDS } from './user-raycast-item-icon.ts'

const fields = new Set(['value', 'title', 'keywords', ...USER_RAYCAST_ITEM_ICON_FIELDS])
const text = (value: unknown): value is string => typeof value === 'string' && value.length <= 16_384

/** Dropdown and TagPicker choices carry inert labels, search terms and the shared image packet. */
export function isUserRaycastDropdownItemProjection(value: unknown): boolean {
  try {
    if (value === null || typeof value !== 'object' || Array.isArray(value) || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) return false
    const props = value as Record<string, unknown>
    for (const key of Reflect.ownKeys(props)) {
      const descriptor = Object.getOwnPropertyDescriptor(props, key)
      if (typeof key !== 'string' || !fields.has(key) || !descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return false
    }
    if (!text(props.value) || Object.hasOwn(props, 'title') && !text(props.title)) return false
    if (Object.hasOwn(props, 'keywords')) {
      if (!text(props.keywords)) return false
      const words: unknown = JSON.parse(props.keywords)
      if (!Array.isArray(words) || words.length > 128 || !words.every(word => typeof word === 'string')) return false
    }
    return !hasUserRaycastItemIcon(props) || isUserRaycastGridImageProjection(userRaycastItemIconContent(props))
  } catch { return false }
}
