import { UserRaycastColor } from './user-raycast-image-constants.ts'
import { isUserRaycastGridImageProjection, isUserRaycastImageTintProjection, projectUserRaycastImageTint } from './user-raycast-grid-content.ts'
import { hasUserRaycastItemIcon, projectUserRaycastItemIcon, userRaycastItemIconContent, USER_RAYCAST_ITEM_ICON_FIELDS } from './user-raycast-item-icon.ts'

type Projection = Readonly<Record<string, string | boolean>>
const named = new Set<string>(Object.values(UserRaycastColor))
const invalid = (): never => { throw Error('Invalid Detail metadata value') }
const text = (value: unknown): value is string => typeof value === 'string' && new TextEncoder().encode(value).byteLength <= 16_384
const colors: Readonly<Record<string, string>> = Object.freeze({ contentTintLight: 'colorLight', contentTintDark: 'colorDark', contentTintAdjustContrast: 'colorAdjustContrast' })
export const USER_RAYCAST_DETAIL_METADATA_COLOR_FIELDS = Object.freeze(Object.values(colors))
const commonFields = ['text', ...USER_RAYCAST_ITEM_ICON_FIELDS, ...USER_RAYCAST_DETAIL_METADATA_COLOR_FIELDS]
const labelFields = new Set(['title', ...commonFields]), tagFields = new Set(['actionEventId', ...commonFields])
export const userRaycastDetailMetadataTint = (props: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(
  Object.entries(colors).filter(([, key]) => Object.hasOwn(props, key)).map(([key, target]) => [key, props[target]]),
)
const colorProjection = (value: unknown): Record<string, string | boolean> => Object.fromEntries(
  Object.entries(projectUserRaycastImageTint(value)).map(([key, value]) => [colors[key]!, value]),
)

function labelText(value: unknown): { value: string; color?: unknown } {
  if (value === undefined) return { value: '' }
  if (text(value)) return { value }
  if (value === null || typeof value !== 'object' || Array.isArray(value) || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) return invalid()
  const fields = Object.create(null) as Record<string, unknown>
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (typeof key !== 'string' || !['value', 'color'].includes(key) || !descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return invalid()
    fields[key] = descriptor.value
  }
  if (!text(fields.value) || fields.color != null && (typeof fields.color !== 'string' || !named.has(fields.color))) return invalid()
  return { value: fields.value, color: fields.color }
}

/** Keep public wrappers and images out of the primitive metadata packet. */
export function projectUserRaycastDetailLabel(props: Record<string, unknown>): Projection {
  if (!text(props.title)) return invalid()
  const label = labelText(props.text)
  return Object.freeze({ title: props.title, text: label.value, ...projectUserRaycastItemIcon(props.icon), ...colorProjection(label.color) })
}

export function projectUserRaycastDetailTag(props: Record<string, unknown>): Projection {
  if (props.text !== undefined && !text(props.text)) return invalid()
  const icon = projectUserRaycastItemIcon(props.icon)
  if (props.text === undefined && !hasUserRaycastItemIcon(icon)) return invalid()
  return Object.freeze({ ...(props.text === undefined ? {} : { text: props.text as string }), ...icon, ...colorProjection(props.color) })
}

/** Shared closed metadata fields; resource decoders remain independent in Host/browser. */
export function isUserRaycastDetailMetadataProjection(kind: 'label' | 'tag', value: unknown): boolean {
  try {
    if (value === null || typeof value !== 'object' || Array.isArray(value) || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) return false
    const props = value as Record<string, unknown>, keys = Reflect.ownKeys(props)
    const allowed = kind === 'label' ? labelFields : tagFields
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(props, key)
      if (typeof key !== 'string' || !allowed.has(key) || !descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return false
    }
    if (kind === 'label' && !text(props.title) || Object.hasOwn(props, 'text') && !text(props.text)) return false
    const icon = hasUserRaycastItemIcon(props)
    if (kind === 'tag' && !Object.hasOwn(props, 'text') && !icon) return false
    if (kind === 'tag' && Object.hasOwn(props, 'actionEventId') && (typeof props.actionEventId !== 'string' || !/^action-(?:0|[1-9]\d{0,15})$/.test(props.actionEventId))) return false
    if (icon && !isUserRaycastGridImageProjection(userRaycastItemIconContent(props))) return false
    if (!isUserRaycastImageTintProjection(userRaycastDetailMetadataTint(props))) return false
    if (kind === 'label' && USER_RAYCAST_DETAIL_METADATA_COLOR_FIELDS.some(key => Object.hasOwn(props, key))
      && (typeof props.colorLight !== 'string' || !named.has(props.colorLight) || props.colorDark !== props.colorLight || props.colorAdjustContrast !== true)) return false
    return true
  } catch { return false }
}
