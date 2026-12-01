import { projectUserRaycastGridImage, USER_RAYCAST_GRID_EXPLICIT_DARK_FIELDS, USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS, USER_RAYCAST_GRID_IMAGE_SOURCE_PAIRS, USER_RAYCAST_GRID_IMAGE_STATE_FIELDS, USER_RAYCAST_GRID_FILE_ICON_FIELDS } from './user-raycast-grid-content.ts'

// Reuse the existing finite image packet; only the owning node's field names change.
const fields: Readonly<Record<string, string>> = Object.freeze({
  contentLight: 'iconLight', contentDark: 'iconDark', contentFallbackLight: 'iconFallbackLight', contentFallbackDark: 'iconFallbackDark',
  contentRenderingLight: 'iconRenderingLight', contentRenderingDark: 'iconRenderingDark',
  contentFallbackRenderingLight: 'iconFallbackRenderingLight', contentFallbackRenderingDark: 'iconFallbackRenderingDark',
  contentStateLight: 'iconStateLight', contentStateDark: 'iconStateDark',
  contentFallbackStateLight: 'iconFallbackStateLight', contentFallbackStateDark: 'iconFallbackStateDark',
  contentTintLight: 'iconTintLight', contentTintDark: 'iconTintDark', contentTintAdjustContrast: 'iconTintAdjustContrast',
  contentMask: 'iconMask', contentTooltip: 'iconTooltip',
})
export const USER_RAYCAST_ITEM_ICON_FIELDS = Object.freeze(Object.values(fields))
export const USER_RAYCAST_ITEM_FILE_ICON_FIELDS: Readonly<Record<string, string>> = Object.freeze(Object.fromEntries(
  Object.entries(USER_RAYCAST_GRID_FILE_ICON_FIELDS).map(([source, file]) => [fields[source]!, file.replace(/^content/, 'icon')]),
))
const explicitDarkFields = Object.freeze({ contentDarkExplicit: 'iconDarkExplicit', contentFallbackDarkExplicit: 'iconFallbackDarkExplicit' })
export const USER_RAYCAST_ITEM_EXPLICIT_DARK_FIELDS: Readonly<Record<string, string>> = Object.freeze(Object.fromEntries(
  Object.entries(USER_RAYCAST_GRID_EXPLICIT_DARK_FIELDS).map(([source, flag]) => [fields[source]!, explicitDarkFields[flag]]),
))
const publicFields: Readonly<Record<string, string>> = Object.freeze({ ...fields, ...explicitDarkFields, ...Object.fromEntries(Object.entries(USER_RAYCAST_GRID_FILE_ICON_FIELDS).map(([source, file]) => [file, USER_RAYCAST_ITEM_FILE_ICON_FIELDS[fields[source]!]!])) })
export const USER_RAYCAST_ITEM_ICON_RENDERING_FIELDS: Readonly<Record<string, string>> = Object.freeze(Object.fromEntries(
  Object.entries(USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS).map(([source, rendering]) => [fields[source]!, fields[rendering]!]),
))
export const USER_RAYCAST_ITEM_ICON_STATE_FIELDS: Readonly<Record<string, string>> = Object.freeze(Object.fromEntries(
  Object.entries(USER_RAYCAST_GRID_IMAGE_STATE_FIELDS).map(([source, state]) => [fields[source]!, fields[state]!]),
))
export const USER_RAYCAST_ITEM_ICON_SOURCE_PAIRS = Object.freeze(USER_RAYCAST_GRID_IMAGE_SOURCE_PAIRS.map(
  ([primary, fallback]) => Object.freeze([fields[primary]!, fields[fallback]!] as const),
))
export const hasUserRaycastItemIcon = (props: Record<string, unknown>): boolean => Object.values(publicFields).some(key => Object.hasOwn(props, key))
export const userRaycastItemIconContent = (props: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(
  Object.entries(publicFields).filter(([, target]) => Object.hasOwn(props, target)).map(([source, target]) => [source, props[target]]),
)

export function projectUserRaycastItemIcon(icon: unknown): Record<string, string | boolean> {
  if (icon === null || icon === undefined) return {}
  if (typeof icon === 'object' && !Array.isArray(icon) && Object.hasOwn(icon, 'value')) {
    if (![null, Object.prototype].includes(Object.getPrototypeOf(icon))) throw Error('Invalid item icon')
    const entries = Object.getOwnPropertyDescriptors(icon)
    if (Reflect.ownKeys(entries).some(key => typeof key !== 'string' || !['value', 'tooltip'].includes(key)
      || !entries[key]?.enumerable || !Object.hasOwn(entries[key]!, 'value'))) throw Error('Invalid item icon')
    const tooltip = entries.tooltip?.value
    if (typeof tooltip !== 'string' || new TextEncoder().encode(tooltip).byteLength > 512) throw Error('Invalid item icon tooltip')
    if (entries.value!.value === null || entries.value!.value === undefined) return {}
  }
  const image = projectUserRaycastGridImage(icon)
  if (!Object.hasOwn(image, 'contentLight') && !Object.hasOwn(image, USER_RAYCAST_GRID_FILE_ICON_FIELDS.contentLight)) throw Error('Invalid item icon')
  return Object.fromEntries(Object.entries(image).map(([key, value]) => [publicFields[key]!, value]))
}
