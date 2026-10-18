import { isUserRaycastGridImageProjection, isUserRaycastImageTintProjection, projectUserRaycastImageTint } from './user-raycast-grid-content.ts'
import { hasUserRaycastItemIcon, projectUserRaycastItemIcon, userRaycastItemIconContent, USER_RAYCAST_ITEM_ICON_FIELDS } from './user-raycast-item-icon.ts'

export const USER_RAYCAST_LIST_ACCESSORY_LIMIT = 64

type AccessoryProjection = Readonly<Record<string, string | boolean>>
const empty: readonly AccessoryProjection[] = Object.freeze([])
const invalid = (): never => { throw new Error('Invalid List accessory') }
const bytes = (value: string): number => new TextEncoder().encode(value).byteLength
const validText = (value: unknown): value is string => typeof value === 'string' && value.isWellFormed() && !value.includes('\0') && bytes(value) <= 16_384
const dateGetTime = Date.prototype.getTime
const dateToISOString = Date.prototype.toISOString
const DateConstructor = Date
const dateParse = Date.parse

function isDate(value: unknown): value is Date {
  if (value === null || typeof value !== 'object') return false
  try { dateGetTime.call(value); return true } catch { return false }
}

function dateValue(value: unknown): string {
  if (!isDate(value)) return invalid()
  try {
    if (!Number.isFinite(dateGetTime.call(value))) return invalid()
    return dateToISOString.call(value)
  } catch { return invalid() }
}

function canonicalDate(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 27) return false
  try {
    const time = dateParse(value)
    return Number.isFinite(time) && dateToISOString.call(new DateConstructor(time)) === value
  } catch { return false }
}

function plainFields(value: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value) || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) return invalid()
  const result = Object.create(null) as Record<string, unknown>
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (typeof key !== 'string' || !allowed.includes(key) || !descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return invalid()
    result[key] = descriptor.value
  }
  return result
}

function denseItems(value: unknown): readonly unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > USER_RAYCAST_LIST_ACCESSORY_LIMIT) return invalid()
  const keys = Reflect.ownKeys(value)
  if (keys.length !== value.length + 1 || !keys.includes('length')) return invalid()
  const items: unknown[] = []
  for (let index = 0; index < value.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return invalid()
    items.push(descriptor.value)
  }
  return items
}

function labelValue(kind: 'text' | 'date' | 'tag', value: unknown): { value?: string; color?: Record<string, string | boolean>; isDate: boolean } {
  let raw = value, color: Record<string, string | boolean> = {}
  if (value !== null && typeof value === 'object' && !isDate(value)) {
    const fields = plainFields(value, ['value', 'color'])
    if (!Object.hasOwn(fields, 'value')) return invalid()
    raw = fields.value
    color = projectUserRaycastImageTint(fields.color)
  }
  if (raw === null || raw === undefined) return { color, isDate: false }
  if (kind === 'date' || kind === 'tag' && isDate(raw)) return { value: dateValue(raw), color, isDate: true }
  if (!validText(raw)) return invalid()
  return { value: raw, color, isDate: false }
}

function itemIconFields(icon: unknown): Record<string, string | boolean> {
  if (icon === null || icon === undefined) return {}
  const projected = projectUserRaycastItemIcon(icon)
  if (!Object.keys(projected).some(key => key === 'iconLight' || key === 'iconDark')) return {}
  return projected
}

/** Snapshot bounded public List.Item accessories as inert primitive view data. */
export function projectUserRaycastListAccessories(value: unknown): readonly AccessoryProjection[] {
  if (value === null || value === undefined) return empty
  const items = denseItems(value)
  const result: AccessoryProjection[] = []
  for (const item of items) {
    const fields = plainFields(item, ['text', 'date', 'tag', 'icon', 'tooltip'])
    const labels = (['text', 'date', 'tag'] as const).filter(key => Object.hasOwn(fields, key))
    if (labels.length > 1) return invalid()
    const tooltip = fields.tooltip == null ? undefined : fields.tooltip
    if (tooltip !== undefined && (!validText(tooltip) || bytes(tooltip) > 512)) return invalid()
    const icon = itemIconFields(fields.icon)
    const kind = labels[0]
    const label: ReturnType<typeof labelValue> = kind === undefined ? { isDate: false } : labelValue(kind, fields[kind])
    const projected: Record<string, string | boolean> = {}
    if (label.value !== undefined) {
      projected.kind = kind === 'tag' && label.isDate ? 'tag-date' : kind!
      projected.value = label.value
      if (label.color && Object.keys(label.color).length > 0) {
        projected.colorLight = label.color.contentTintLight as string
        projected.colorDark = label.color.contentTintDark as string
        projected.colorAdjustContrast = label.color.contentTintAdjustContrast as boolean
      }
    } else if (Object.keys(icon).length > 0) projected.kind = 'icon'
    else continue
    Object.assign(projected, icon)
    if (tooltip !== undefined) projected.tooltip = tooltip
    result.push(Object.freeze(projected))
  }
  return Object.freeze(result)
}

const accessoryFields = new Set([
  'kind', 'value', 'tooltip', 'colorLight', 'colorDark', 'colorAdjustContrast',
  ...USER_RAYCAST_ITEM_ICON_FIELDS,
])
const colorToImageTint = (props: Record<string, unknown>): Record<string, unknown> => ({
  ...(Object.hasOwn(props, 'colorLight') ? { contentTintLight: props.colorLight } : {}),
  ...(Object.hasOwn(props, 'colorDark') ? { contentTintDark: props.colorDark } : {}),
  ...(Object.hasOwn(props, 'colorAdjustContrast') ? { contentTintAdjustContrast: props.colorAdjustContrast } : {}),
})

/** Validate one resolved accessory record before Host or browser rendering. */
export function isUserRaycastListAccessoryProjection(props: Record<string, unknown>): boolean {
  try {
    if (props === null || typeof props !== 'object' || Array.isArray(props) || ![null, Object.prototype].includes(Object.getPrototypeOf(props))) return false
    const keys = Reflect.ownKeys(props)
    if (keys.some(key => typeof key !== 'string' || !accessoryFields.has(key))) return false
    for (const key of keys as string[]) {
      const descriptor = Object.getOwnPropertyDescriptor(props, key)
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return false
    }
    if (!Object.hasOwn(props, 'kind') || typeof props.kind !== 'string' || !['text', 'date', 'tag', 'tag-date', 'icon'].includes(props.kind)) return false
    if (Object.hasOwn(props, 'tooltip') && (!validText(props.tooltip) || bytes(props.tooltip as string) > 512)) return false
    const hasValue = Object.hasOwn(props, 'value')
    if (props.kind === 'icon') {
      if (hasValue || ['colorLight', 'colorDark', 'colorAdjustContrast'].some(key => Object.hasOwn(props, key)) || !hasUserRaycastItemIcon(props)) return false
    } else {
      if (!hasValue || !validText(props.value)) return false
      if ((props.kind === 'date' || props.kind === 'tag-date') && !canonicalDate(props.value)) return false
      const tint = colorToImageTint(props)
      if (!isUserRaycastImageTintProjection(tint)) return false
    }
    if (hasUserRaycastItemIcon(props)) {
      const content = userRaycastItemIconContent(props)
      if (!isUserRaycastGridImageProjection(content)) return false
    }
    return true
  } catch { return false }
}
