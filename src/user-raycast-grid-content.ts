// Inert artwork shared by the approved-child adapter, Host validator and browser view.
// File/network resolution belongs only to the approved child, never to the renderer.
import { isUserRaycastFileIconPath } from './user-raycast-file-icon-contract.ts'
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)
const textBytes = (value: string) => new TextEncoder().encode(value).byteLength
const builtins: Readonly<Record<string, string>> = Object.freeze({
  'raycast-blue': 'blue', 'raycast-green': 'green', 'raycast-magenta': 'magenta', 'raycast-orange': 'orange',
  'raycast-purple': 'purple', 'raycast-red': 'red', 'raycast-yellow': 'yellow',
  PrimaryText: 'currentColor', SecondaryText: 'var(--dsw-alias-label-secondary)',
  'raycast-primary-text': 'currentColor', 'raycast-secondary-text': 'var(--dsw-alias-label-secondary)',
})
/** Canonical SDK Color enum values, excluding legacy aliases and raw CSS colors. */
export const isUserRaycastNamedColor = (value: unknown): value is string => typeof value === 'string' && value.startsWith('raycast-') && Object.hasOwn(builtins, value)
// Only color tokens, never CSS declarations, resources, variable expressions or executable markup.
// The pure color parser or browser native parser performs final semantic validation.
const trimColor = (value: string): string => value.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/gu, '')
const number = String.raw`[-+]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?(?:%|deg|grad|rad|turn)?`
const channel = `(?:${number}|none)`
const separator = String.raw`[\t\n\f\r ,/]+`
const functional = new RegExp(`^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\\(${channel}(?:${separator}${channel}){2,3}\\)$`, 'i')
export function isUserRaycastGridColor(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 256 && value.isWellFormed() && !value.includes('\0')
    && (value === 'currentColor' || value === 'var(--dsw-alias-label-secondary)' || /^#[\da-f]{3,4}$|^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(value)
      || /^[a-z]{1,32}$/i.test(value) || functional.test(value))
}
const color = (value: unknown): string => {
  const token = typeof value === 'string' ? trimColor(value) : value
  const next = typeof token === 'string' ? builtins[token] ?? token : token
  if (!isUserRaycastGridColor(next)) throw new Error('Invalid or unsupported Grid color')
  return next
}
const colorVariants = (value: unknown, invalid: () => never): { light: unknown; dark: unknown; adjust: boolean } => {
  if (typeof value === 'string') return { light: value, dark: value, adjust: true }
  if (!record(value) || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) return invalid()
  const fields = Object.create(null) as Record<string, unknown>
  for (const key of Reflect.ownKeys(value)) {
    const entry = Object.getOwnPropertyDescriptor(value, key)
    if (typeof key !== 'string' || !['light', 'dark', 'adjustContrast'].includes(key) || !entry?.enumerable || !Object.hasOwn(entry, 'value')) return invalid()
    fields[key] = entry.value
  }
  const adjust = fields.adjustContrast ?? true
  if (typeof adjust !== 'boolean') return invalid()
  return { light: fields.light ?? fields.dark, dark: fields.dark ?? fields.light, adjust }
}
export const USER_RAYCAST_GRID_COLOR_FIELDS = Object.freeze(['contentColorLight', 'contentColorDark', 'contentColorAdjustContrast'] as const)
export function projectUserRaycastGridColor(content: unknown): Record<string, string | boolean> {
  if (!record(content)) return {}
  const wrapped = Object.hasOwn(content, 'value') && record(content.value) && Object.hasOwn(content.value, 'color')
  const value = wrapped ? content.value as Record<string, unknown> : content
  if (!Object.hasOwn(value, 'color')) return {}
  if (Object.keys(value).some(key => key !== 'color') || wrapped && Object.keys(content).some(key => key !== 'value' && key !== 'tooltip')) throw new Error('Invalid Grid color content')
  if (wrapped && (typeof content.tooltip !== 'string' || textBytes(content.tooltip) > 512)) throw new Error('Invalid Grid color tooltip')
  const variants = colorVariants(value.color, () => { throw Error('Invalid Grid color') })
  return { contentColorLight: color(variants.light), contentColorDark: color(variants.dark), contentColorAdjustContrast: variants.adjust,
    ...(wrapped ? { contentTooltip: content.tooltip as string } : {}) }
}
export const USER_RAYCAST_IMAGE_BYTES = 64 * 1024
export const USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS = Object.freeze({
  contentLight: 'contentRenderingLight', contentDark: 'contentRenderingDark',
  contentFallbackLight: 'contentFallbackRenderingLight', contentFallbackDark: 'contentFallbackRenderingDark',
} as const)
export const USER_RAYCAST_GRID_IMAGE_STATE_FIELDS = Object.freeze({
  contentLight: 'contentStateLight', contentDark: 'contentStateDark',
  contentFallbackLight: 'contentFallbackStateLight', contentFallbackDark: 'contentFallbackStateDark',
} as const)
// Public normalization input for the private child only; never a rendered image field.
export const USER_RAYCAST_GRID_FILE_ICON_FIELDS = Object.freeze({
  contentLight: 'contentFileIconLight', contentDark: 'contentFileIconDark',
  contentFallbackLight: 'contentFallbackFileIconLight', contentFallbackDark: 'contentFallbackFileIconDark',
} as const)
// Preserve the author's explicit appearance choice until the private child resolves its assets.
export const USER_RAYCAST_GRID_EXPLICIT_DARK_FIELDS = Object.freeze({
  contentDark: 'contentDarkExplicit', contentFallbackDark: 'contentFallbackDarkExplicit',
} as const)
export const USER_RAYCAST_GRID_IMAGE_SOURCE_PAIRS = Object.freeze([
  Object.freeze(['contentLight', 'contentFallbackLight'] as const), Object.freeze(['contentDark', 'contentFallbackDark'] as const),
])
const USER_RAYCAST_GRID_IMAGE_TINT_FIELDS = Object.freeze(['contentTintLight', 'contentTintDark', 'contentTintAdjustContrast'] as const)
export const USER_RAYCAST_GRID_IMAGE_FIELDS: readonly string[] = Object.freeze([
  ...Object.keys(USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS), ...Object.values(USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS), ...Object.values(USER_RAYCAST_GRID_IMAGE_STATE_FIELDS), ...USER_RAYCAST_GRID_IMAGE_TINT_FIELDS, 'contentMask', 'contentTooltip',
])
const imageError = (): never => { throw new Error('Invalid or unsupported Grid image') }
const tintToken = (value: unknown): value is string => typeof value === 'string' && value.length <= 256 && value.isWellFormed() && !value.includes('\0')
  && trimColor(value) !== 'var(--dsw-alias-label-secondary)' && (Object.hasOwn(builtins, trimColor(value)) || isUserRaycastGridColor(trimColor(value)))
export const projectUserRaycastImageTint = (value: unknown): Record<string, string | boolean> => {
  if (value === null || value === undefined) return {}
  const { light, dark, adjust } = colorVariants(value, imageError)
  if (!tintToken(light) || !tintToken(dark)) return imageError()
  return { contentTintLight: light, contentTintDark: dark, contentTintAdjustContrast: adjust }
}
export const isUserRaycastImageTintProjection = (props: Record<string, unknown>): boolean => !USER_RAYCAST_GRID_IMAGE_TINT_FIELDS.some(key => Object.hasOwn(props, key))
  || USER_RAYCAST_GRID_IMAGE_TINT_FIELDS.every(key => Object.hasOwn(props, key))
    && tintToken(props.contentTintLight) && tintToken(props.contentTintDark) && typeof props.contentTintAdjustContrast === 'boolean'
const be32 = (bytes: Uint8Array, offset: number) => (bytes[offset]! * 0x1000000 + (bytes[offset + 1]! << 16) + (bytes[offset + 2]! << 8) + bytes[offset + 3]!)
const le16 = (bytes: Uint8Array, offset: number) => bytes[offset]! + (bytes[offset + 1]! << 8)
const le24 = (bytes: Uint8Array, offset: number) => le16(bytes, offset) + (bytes[offset + 2]! << 16)
const ascii = (bytes: Uint8Array, start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end))
/** Closed raster formats and finite declared dimensions; the native image decoder checks the pixels. */
export function userRaycastRasterMime(bytes: Uint8Array): string | undefined {
  if (bytes.length > USER_RAYCAST_IMAGE_BYTES) return
  let mime: string | undefined, width = 0, height = 0
  if (bytes.length >= 45 && ascii(bytes, 1, 4) === 'PNG' && bytes[0] === 137 && bytes[4] === 13 && bytes[5] === 10 && bytes[6] === 26 && bytes[7] === 10
    && be32(bytes, 8) === 13 && ascii(bytes, 12, 16) === 'IHDR' && be32(bytes, bytes.length - 12) === 0 && ascii(bytes, bytes.length - 8, bytes.length - 4) === 'IEND') {
    mime = 'image/png'; width = be32(bytes, 16); height = be32(bytes, 20)
  } else if (bytes.length >= 14 && ['GIF87a', 'GIF89a'].includes(ascii(bytes, 0, 6)) && bytes.at(-1) === 59) {
    mime = 'image/gif'; width = le16(bytes, 6); height = le16(bytes, 8)
  } else if (bytes.length >= 12 && bytes[0] === 255 && bytes[1] === 216 && bytes.at(-2) === 255 && bytes.at(-1) === 217) {
    for (let index = 2; index + 8 < bytes.length;) {
      if (bytes[index++] !== 255) break
      while (bytes[index] === 255) index++
      const marker = bytes[index++]!, size = le16(Uint8Array.of(bytes[index + 1]!, bytes[index]!), 0)
      if (size < 2 || index + size > bytes.length) break
      if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker) && size >= 8) {
        mime = 'image/jpeg'; height = bytes[index + 3]! * 256 + bytes[index + 4]!; width = bytes[index + 5]! * 256 + bytes[index + 6]!; break
      }
      index += size
    }
  } else if (bytes.length >= 30 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP'
    && le24(bytes, 4) + bytes[7]! * 0x1000000 === bytes.length - 8) {
    const kind = ascii(bytes, 12, 16)
    if (kind === 'VP8X') { width = le24(bytes, 24) + 1; height = le24(bytes, 27) + 1 }
    else if (kind === 'VP8L' && bytes[20] === 47) { width = 1 + ((bytes[21]! + (bytes[22]! << 8)) & 0x3fff); height = 1 + (((bytes[22]! >> 6) + (bytes[23]! << 2) + (bytes[24]! << 10)) & 0x3fff) }
    else if (kind === 'VP8 ' && bytes[23] === 157 && bytes[24] === 1 && bytes[25] === 42) { width = le16(bytes, 26) & 0x3fff; height = le16(bytes, 28) & 0x3fff }
    mime = 'image/webp'
  }
  return width > 0 && height > 0 && width <= 4096 && height <= 4096 && width * height <= 8 * 1024 * 1024 ? mime : undefined
}
export function isUserRaycastRasterSource(value: unknown): boolean {
  if (typeof value !== 'string' || value.length > 4 * Math.ceil(USER_RAYCAST_IMAGE_BYTES / 3) + 32) return false
  const match = /^data:(image\/(?:png|jpeg|gif|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value)
  if (!match || match[2]!.length % 4 !== 0) return false
  try {
    const decoded = atob(match[2]!); if (btoa(decoded) !== match[2]) return false
    return userRaycastRasterMime(Uint8Array.from(decoded, char => char.charCodeAt(0))) === match[1]
  } catch { return false }
}
/** Decode data only; child/Host and browser independently admit the SVG structure. */
export function decodeUserRaycastSVG(source: unknown): string | undefined {
  if (typeof source !== 'string' || source.length > USER_RAYCAST_IMAGE_BYTES * 3 + 64) return
  const match = /^data:image\/svg\+xml(?:(?:;charset=utf-8)|(?:;utf8))?(;base64)?,(.*)$/is.exec(source)
  if (!match) return
  try {
    let svg: string
    if (match[1]) {
      const encoded = match[2]!
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length % 4) return
      const raw = atob(encoded); if (btoa(raw) !== encoded) return
      svg = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(raw, char => char.charCodeAt(0)))
    } else svg = decodeURIComponent(match[2]!)
    if (new TextEncoder().encode(svg).length > USER_RAYCAST_IMAGE_BYTES || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u.test(svg)) return
    // Some passive exports carry this fixed legacy header. Discard it before
    // either XML parser sees it; never resolve a DTD or accept custom entities.
    const header = /<!DOCTYPE[\t\n\r ]+svg[\t\n\r ]+PUBLIC[\t\n\r ]+(["'])-\/\/W3C\/\/DTD SVG 1\.1\/\/EN\1[\t\n\r ]+(["'])http:\/\/www\.w3\.org\/Graphics\/SVG\/1\.1\/DTD\/svg11\.dtd\2[\t\n\r ]*>/.exec(svg)
    if (header && !svg.slice(0, header.index).replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*<\?xml\b[^?]*\?>/, '').trim()) svg = svg.slice(0, header.index) + svg.slice(header.index + header[0].length)
    if (/<!DOCTYPE|<!ENTITY|<\s*(?:script|foreignObject|iframe)\b|\bon[a-z]+\s*=/i.test(svg)) return
    return svg
  } catch { return }
}
const imageData = (value: unknown): boolean => isUserRaycastRasterSource(value) || decodeUserRaycastSVG(value) !== undefined
type ImageSource = string | Readonly<{ fileIcon: string }>
const imageRecord = (value: unknown): Record<string, unknown> => {
  if (!record(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return imageError()
  const entries = Object.getOwnPropertyDescriptors(value)
  if (Reflect.ownKeys(entries).some(key => typeof key !== 'string' || !entries[key]!.enumerable || !Object.hasOwn(entries[key]!, 'value'))) return imageError()
  return Object.fromEntries(Object.entries(entries).map(([key, property]) => [key, property.value]))
}
const imageSource = (value: unknown): ImageSource => {
  if (record(value)) {
    const source = imageRecord(value)
    if (Object.keys(source).length !== 1 || !isUserRaycastFileIconPath(source.fileIcon)) return imageError()
    return { fileIcon: source.fileIcon }
  }
  if (typeof value !== 'string' || !value || value.includes('\0')) return imageError()
  if (value.startsWith('data:') ? !imageData(value) : textBytes(value) > 4096) return imageError()
  return value
}
const imageVariants = (value: unknown): { light: ImageSource; dark: ImageSource; explicitDark: boolean } => {
  if (!record(value) || Object.hasOwn(value, 'fileIcon')) {
    const source = imageSource(value)
    return { light: source, dark: source, explicitDark: false }
  }
  const variants = imageRecord(value)
  if (Object.keys(variants).some(key => key !== 'light' && key !== 'dark')) return imageError()
  const light = imageSource(variants.light ?? variants.dark), dark = imageSource(variants.dark ?? variants.light)
  // An identical local source needs a hint to preserve an explicit choice.
  // Distinct and already resolved sources carry their appearance in the value.
  const explicitDark = typeof dark === 'string' && dark === light
    && (/^file:/iu.test(dark) || !/^[a-z][a-z\d+.-]*:/iu.test(dark))
  return { light, dark, explicitDark }
}
/** Public ImageLike normalization; only child-resolved raster data is admitted by the Host. */
export function projectUserRaycastGridImage(content: unknown): Record<string, string | boolean> {
  if (content === null || content === undefined) return {}
  const input = record(content) ? imageRecord(content) : content
  const wrapped = record(input) && Object.hasOwn(input, 'value')
  if (wrapped && (Object.keys(input).some(key => key !== 'value' && key !== 'tooltip') || typeof input.tooltip !== 'string' || textBytes(input.tooltip) > 512)) return imageError()
  const value = wrapped ? input.value : input
  if (record(value) && Object.hasOwn(value, 'color')) return {}
  const image = record(value) ? imageRecord(value) : { source: value }
  const fileIcon = Object.hasOwn(image, 'fileIcon')
  if (Object.keys(image).some(key => !['source', 'fileIcon', 'mask', 'fallback', 'tintColor'].includes(key)) || fileIcon && Object.hasOwn(image, 'source')
    || image.mask != null && !['circle', 'roundedRectangle'].includes(String(image.mask))) return imageError()
  const source = imageVariants(fileIcon ? { fileIcon: image.fileIcon } : image.source), fallback = image.fallback == null ? undefined : imageVariants(image.fallback)
  const field = (key: keyof typeof USER_RAYCAST_GRID_FILE_ICON_FIELDS, source: ImageSource): Record<string, string> => typeof source === 'string' ? { [key]: source } : { [USER_RAYCAST_GRID_FILE_ICON_FIELDS[key]]: source.fileIcon }
  return { ...field('contentLight', source.light), ...field('contentDark', source.dark), ...(image.mask == null ? {} : { contentMask: String(image.mask) }),
    ...(source.explicitDark ? { contentDarkExplicit: true } : {}),
    ...(fallback ? { ...field('contentFallbackLight', fallback.light), ...field('contentFallbackDark', fallback.dark) } : {}),
    ...(fallback?.explicitDark ? { contentFallbackDarkExplicit: true } : {}), ...projectUserRaycastImageTint(image.tintColor), ...(wrapped ? { contentTooltip: input.tooltip as string } : {}) }
}
export function isUserRaycastGridImageProjection(props: Record<string, unknown>): boolean {
  const resource = (source: keyof typeof USER_RAYCAST_GRID_IMAGE_STATE_FIELDS, required: boolean): boolean => {
    const state = USER_RAYCAST_GRID_IMAGE_STATE_FIELDS[source], hasSource = Object.hasOwn(props, source), hasState = Object.hasOwn(props, state)
    return hasSource && !hasState ? imageData(props[source]) : !hasSource && hasState ? props[state] === 'loading' || props[state] === 'unavailable' : !required && !hasSource && !hasState
  }
  return resource('contentLight', true) && resource('contentDark', true)
    && !Object.values(USER_RAYCAST_GRID_FILE_ICON_FIELDS).some(key => Object.hasOwn(props, key))
    && !Object.values(USER_RAYCAST_GRID_EXPLICIT_DARK_FIELDS).some(key => Object.hasOwn(props, key))
    && !USER_RAYCAST_GRID_COLOR_FIELDS.some(key => Object.hasOwn(props, key))
    && (!Object.hasOwn(props, 'contentMask') || props.contentMask === 'circle' || props.contentMask === 'roundedRectangle')
    && resource('contentFallbackLight', false) && resource('contentFallbackDark', false)
    && Object.entries(USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS).every(([source, mode]) => !Object.hasOwn(props, mode) || props[mode] === 'template' && imageData(props[source]))
    && isUserRaycastImageTintProjection(props) && (!Object.hasOwn(props, 'contentTooltip') || typeof props.contentTooltip === 'string' && textBytes(props.contentTooltip) <= 512)
}
export function isUserRaycastGridColorProjection(props: Record<string, unknown>): boolean {
  return isUserRaycastGridColor(props.contentColorLight) && isUserRaycastGridColor(props.contentColorDark)
    && (!Object.hasOwn(props, 'contentColorAdjustContrast') || typeof props.contentColorAdjustContrast === 'boolean')
    && !USER_RAYCAST_GRID_IMAGE_FIELDS.some(key => key !== 'contentTooltip' && Object.hasOwn(props, key))
    && (!Object.hasOwn(props, 'contentTooltip') || typeof props.contentTooltip === 'string' && textBytes(props.contentTooltip) <= 512)
}
