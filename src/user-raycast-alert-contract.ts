import { decodeUserRaycastSVG, isUserRaycastRasterSource, USER_RAYCAST_IMAGE_BYTES } from './user-raycast-grid-content.ts'
import { isUserRaycastFileIconPath } from './user-raycast-file-icon-contract.ts'

export const AlertActionStyle = Object.freeze({ Default: 'default', Cancel: 'cancel', Destructive: 'destructive' } as const)
export const Alert = Object.freeze({ ActionStyle: AlertActionStyle })
export type UserRaycastAlertStyle = typeof AlertActionStyle[keyof typeof AlertActionStyle]
type ImageLeaf = string | Readonly<{ fileIcon: string }>
type ImageSource = ImageLeaf | Readonly<{ light?: ImageLeaf; dark?: ImageLeaf }>
type ImageTint = string | Readonly<{ light: string; dark: string; adjustContrast?: boolean | null | undefined }>
type ImageStyle = Readonly<{ fallback?: ImageSource | null; mask?: 'circle' | 'roundedRectangle' | null; tintColor?: ImageTint | null }>
export type UserRaycastAlertIcon = string | Readonly<{ fileIcon: string } & ImageStyle> | Readonly<{ source: ImageSource } & ImageStyle>
export type AlertActionOptions = Readonly<{ title: string; style?: UserRaycastAlertStyle; onAction?: () => void }>
export type AlertOptions = Readonly<{ title: string; icon?: UserRaycastAlertIcon; message?: string; primaryAction?: AlertActionOptions; dismissAction?: AlertActionOptions; rememberUserChoice?: boolean }>
export namespace Alert {
  export type Options = AlertOptions
  export type ActionOptions = AlertActionOptions
  export type ActionStyle = UserRaycastAlertStyle
}
export type UserRaycastAlertRequest = Readonly<{ title: string; icon?: UserRaycastAlertIcon; message: string; primaryAction: Readonly<{ title: string; style: UserRaycastAlertStyle }>; dismissAction: Readonly<{ title: string; style: UserRaycastAlertStyle }>; rememberUserChoice: boolean }>

// TockTeam text/resource limits, not literal limits promised by the SDK.
const text = (value: unknown, limit: number): value is string => typeof value === 'string' && value.length <= limit && value.isWellFormed() && !value.includes('\0')
const data = (value: unknown, allowed: readonly string[]): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) throw Error('Invalid alert options')
  const result = Object.create(null) as Record<string, unknown>
  for (const key of Reflect.ownKeys(value)) {
    const entry = Object.getOwnPropertyDescriptor(value, key)
    if (typeof key !== 'string' || !allowed.includes(key) || !entry?.enumerable || !Object.hasOwn(entry, 'value')) throw Error('Invalid alert options')
    result[key] = entry.value
  }
  return result
}
const imageText = (value: unknown): string => {
  if (!text(value, typeof value === 'string' && value.startsWith('data:') ? USER_RAYCAST_IMAGE_BYTES * 3 + 64 : 4096) || !value.length
    || value.startsWith('data:') && !isUserRaycastRasterSource(value) && decodeUserRaycastSVG(value) === undefined) throw Error('Invalid alert icon')
  return value
}
const imageLeaf = (value: unknown): ImageLeaf => {
  if (typeof value === 'string') return imageText(value)
  const source = data(value, ['fileIcon'])
  if (!isUserRaycastFileIconPath(source.fileIcon)) throw Error('Invalid alert file icon')
  return Object.freeze({ fileIcon: source.fileIcon })
}
const imageSource = (value: unknown): ImageSource => {
  if (typeof value === 'string' || value && typeof value === 'object' && Object.hasOwn(value, 'fileIcon')) return imageLeaf(value)
  const source = data(value, ['light', 'dark'])
  return Object.freeze({ light: imageLeaf(source.light ?? source.dark), dark: imageLeaf(source.dark ?? source.light) })
}
const imageTint = (value: unknown): ImageTint => {
  if (typeof value === 'string') { if (!text(value, 256) || !value.length) throw Error('Invalid alert tint'); return value }
  const tint = data(value, ['light', 'dark', 'adjustContrast'])
  if (!text(tint.light, 256) || !tint.light.length || !text(tint.dark, 256) || !tint.dark.length
    || tint.adjustContrast !== undefined && tint.adjustContrast !== null && typeof tint.adjustContrast !== 'boolean') throw Error('Invalid alert tint')
  return Object.freeze({ light: tint.light, dark: tint.dark, ...(tint.adjustContrast === undefined ? {} : { adjustContrast: tint.adjustContrast as boolean | null }) })
}
const image = (value: unknown): UserRaycastAlertIcon => {
  if (typeof value === 'string') return imageText(value)
  const icon = data(value, ['source', 'fallback', 'mask', 'tintColor', 'fileIcon'])
  const fileIcon = Object.hasOwn(icon, 'fileIcon')
  if (fileIcon && (Object.hasOwn(icon, 'source') || !isUserRaycastFileIconPath(icon.fileIcon))) throw Error('Invalid alert file icon')
  if (icon.mask !== undefined && icon.mask !== null && icon.mask !== 'circle' && icon.mask !== 'roundedRectangle') throw Error('Invalid alert mask')
  return Object.freeze({ ...(fileIcon ? { fileIcon: icon.fileIcon as string } : { source: imageSource(icon.source) }), ...(icon.fallback === undefined ? {} : { fallback: icon.fallback === null ? null : imageSource(icon.fallback) }),
    ...(icon.mask === undefined ? {} : { mask: icon.mask as 'circle' | 'roundedRectangle' | null }), ...(icon.tintColor === undefined ? {} : { tintColor: icon.tintColor === null ? null : imageTint(icon.tintColor) }) })
}
const action = (value: unknown, title: string, style: UserRaycastAlertStyle): { display: UserRaycastAlertRequest['primaryAction']; callback?: () => unknown } => {
  // These fallback labels are TockTeam choices; the declaration does not specify their literal text.
  const options = value === undefined ? { title } : data(value, ['title', 'style', 'onAction'])
  const selected = options.style === undefined ? style : options.style
  if (!text(options.title, 128) || !Object.values(AlertActionStyle).includes(selected as UserRaycastAlertStyle)
    || options.onAction !== undefined && typeof options.onAction !== 'function') throw Error('Invalid alert action')
  return { display: Object.freeze({ title: options.title, style: selected as UserRaycastAlertStyle }), ...(options.onAction === undefined ? {} : { callback: options.onAction as () => unknown }) }
}
export function snapshotUserRaycastAlertOptions(value: unknown): Readonly<{ request: UserRaycastAlertRequest; primary?: () => unknown; dismiss?: () => unknown }> {
  const options = data(value, ['title', 'icon', 'message', 'primaryAction', 'dismissAction', 'rememberUserChoice'])
  const message = options.message === undefined ? '' : options.message, rememberUserChoice = options.rememberUserChoice === undefined ? false : options.rememberUserChoice
  if (!text(options.title, 512) || !text(message, 4096) || typeof rememberUserChoice !== 'boolean') throw Error('Invalid alert options')
  const primary = action(options.primaryAction, 'OK', 'default'), dismiss = action(options.dismissAction, 'Cancel', 'cancel')
  const request = Object.freeze({ title: options.title, ...(options.icon === undefined ? {} : { icon: image(options.icon) }), message, primaryAction: primary.display, dismissAction: dismiss.display, rememberUserChoice })
  if (Buffer.byteLength(JSON.stringify(request)) > 512 * 1024) throw Error('Invalid alert size')
  return Object.freeze({ request,
    ...(primary.callback ? { primary: primary.callback } : {}), ...(dismiss.callback ? { dismiss: dismiss.callback } : {}) })
}

/** The private wire accepts only complete display data, never callbacks or public defaults. */
export function snapshotUserRaycastAlertRequest(value: unknown): UserRaycastAlertRequest {
  const options = data(value, ['title', 'icon', 'message', 'primaryAction', 'dismissAction', 'rememberUserChoice'])
  if (!['title', 'message', 'primaryAction', 'dismissAction', 'rememberUserChoice'].every(key => Object.hasOwn(options, key))
    || Object.hasOwn(options, 'icon') && options.icon === undefined) throw Error('Invalid alert request')
  for (const key of ['primaryAction', 'dismissAction'] as const) {
    const entry = data(options[key], ['title', 'style'])
    if (Object.keys(entry).length !== 2 || entry.title === undefined || entry.style === undefined) throw Error('Invalid alert request action')
  }
  if (options.message === undefined || options.rememberUserChoice === undefined) throw Error('Invalid alert request')
  return snapshotUserRaycastAlertOptions(options).request
}
