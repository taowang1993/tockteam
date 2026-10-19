import Color from 'color'
import { parseUserRaycastCSSFunction, trimUserRaycastCSSWhitespace, type UserRaycastRGBA } from './user-raycast-css-color.ts'
import { USER_RAYCAST_SVG_COLOR_NAMES, type UserRaycastSVGPalette } from './user-raycast-svg-palette.ts'

export type UserRaycastImageColorContext = Readonly<{
  mode: 'light' | 'dark'
  primary: string
  secondary: string
  background: string
}>

export type UserRaycastImageColor = string | Readonly<{ light: string; dark: string; adjustContrast?: boolean | null | undefined }>

type RGBA = UserRaycastRGBA
type ColorSnapshot = Readonly<{ mode: 'light' | 'dark'; primary: RGBA; secondary: RGBA; background: RGBA }>

const named: Readonly<Record<string, string>> = Object.freeze({
  'raycast-blue': 'blue', 'raycast-green': 'green', 'raycast-magenta': 'magenta', 'raycast-orange': 'orange',
  'raycast-purple': 'purple', 'raycast-red': 'red', 'raycast-yellow': 'yellow',
})
const invalid = (): never => { throw Error('Invalid image tint color') }
const text = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 256 && value.isWellFormed() && !value.includes('\0')

function rgba(value: string): RGBA {
  try {
    const literal = value.replace(/[A-Z]/gu, letter => letter.toLowerCase())
    const parsed = parseUserRaycastCSSFunction(literal)
    if (parsed) return parsed
    if (!/^(?:#[\da-f]{3,4}|#[\da-f]{6}(?:[\da-f]{2})?|[a-z]{1,32})$/u.test(literal)) return invalid()
    const color = Color(literal).rgb()
    const channels = color.array(), rgb = [channels[0]!, channels[1]!, channels[2]!] as const, alpha = color.alpha()
    if (!rgb.every(n => Number.isFinite(n) && n >= 0 && n <= 255) || !Number.isFinite(alpha) || alpha < 0 || alpha > 1) return invalid()
    return { rgb, alpha }
  } catch { return invalid() }
}

function luminance(rgb: readonly number[]): number {
  return rgb.reduce((sum, byte, index) => {
    const channel = byte / 255, linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    return sum + linear * [0.2126, 0.7152, 0.0722][index]!
  }, 0)
}
const contrast = (foreground: RGBA, background: RGBA): number => {
  const over = foreground.rgb.map((n, i) => n * foreground.alpha + background.rgb[i]! * (1 - foreground.alpha))
  const a = luminance(over), b = luminance(background.rgb)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}
const hex = (color: RGBA): string => '#' + [...color.rgb.map(Math.round), Math.round(color.alpha * 255)].map(byte => byte.toString(16).padStart(2, '0')).join('')

/** Parse a literal SVG CSS color to canonical RGBA bytes without tint or contrast policy. */
export function userRaycastSVGLiteralColor(value: string): string | undefined {
  const literal = trimUserRaycastCSSWhitespace(value)
  if (!text(literal) || /^(?:currentcolor|none)$/iu.test(literal)) return
  try { return hex(rgba(literal)) } catch { return }
}

function adjusted(color: RGBA, background: RGBA): RGBA {
  if (color.alpha === 0 || contrast(color, background) >= 3) return color
  const black = { rgb: [0, 0, 0] as const, alpha: 1 }, white = { rgb: [255, 255, 255] as const, alpha: 1 }
  const endpoint = contrast(black, background) >= contrast(white, background) ? black : white
  let alpha = color.alpha
  if (contrast({ ...endpoint, alpha }, background) < 3) {
    let low = alpha, high = 1
    for (let i = 0; i < 24; i++) {
      const middle = (low + high) / 2
      if (contrast({ ...endpoint, alpha: middle }, background) >= 3) high = middle; else low = middle
    }
    alpha = Math.ceil(high * 255) / 255
  }
  const mixed = (amount: number): RGBA => ({ rgb: color.rgb.map((n, i) => n + (endpoint.rgb[i]! - n) * amount) as unknown as RGBA['rgb'], alpha })
  let low = 0, high = 1
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2
    if (contrast(mixed(middle), background) >= 3) high = middle; else low = middle
  }
  return { rgb: mixed(high).rgb.map(n => endpoint === black ? Math.floor(n) : Math.ceil(n)) as unknown as RGBA['rgb'], alpha }
}

function snapshotContext(context: UserRaycastImageColorContext): ColorSnapshot {
  if (context === null || typeof context !== 'object' || Array.isArray(context) || ![null, Object.prototype].includes(Object.getPrototypeOf(context))) return invalid()
  const fields = Object.create(null) as Record<string, unknown>
  for (const key of Reflect.ownKeys(context)) {
    const property = Object.getOwnPropertyDescriptor(context, key)
    if (typeof key !== 'string' || !['mode', 'primary', 'secondary', 'background'].includes(key) || !property?.enumerable || !Object.hasOwn(property, 'value')) return invalid()
    fields[key] = property.value
  }
  if (Reflect.ownKeys(fields).length !== 4 || fields.mode !== 'light' && fields.mode !== 'dark' || !text(fields.primary) || !text(fields.secondary) || !text(fields.background)) return invalid()
  const primary = rgba(fields.primary), secondary = rgba(fields.secondary), background = rgba(fields.background)
  if (background.alpha !== 1) return invalid()
  return Object.freeze({ mode: fields.mode, primary, secondary, background })
}

/** TockTeam's icon policy targets 3:1 over the captured card; this is not a published Raycast pixel algorithm. */
function resolveImageColor(value: UserRaycastImageColor, snapshot: ColorSnapshot): string {
  const parse = (token: string): RGBA => {
    const name = trimUserRaycastCSSWhitespace(token)
    if (name === 'raycast-primary-text' || name === 'PrimaryText' || name.toLowerCase() === 'currentcolor') return snapshot.primary
    if (name === 'raycast-secondary-text' || name === 'SecondaryText') return snapshot.secondary
    const selected = Object.hasOwn(named, name) ? named[name]! : name
    return rgba(selected)
  }
  let token: unknown = value, adjust = true
  if (typeof value === 'object') {
    if (Array.isArray(value) || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) return invalid()
    const fields = Object.create(null) as Record<string, unknown>
    for (const key of Reflect.ownKeys(value)) {
      const property = Object.getOwnPropertyDescriptor(value, key)
      if (typeof key !== 'string' || !['light', 'dark', 'adjustContrast'].includes(key) || !property?.enumerable || !Object.hasOwn(property, 'value')) return invalid()
      fields[key] = property.value
    }
    if (!text(fields.light) || !text(fields.dark) || fields.adjustContrast != null && typeof fields.adjustContrast !== 'boolean') return invalid()
    parse(fields.light); parse(fields.dark)
    token = fields[snapshot.mode]; adjust = fields.adjustContrast !== false
  }
  if (!text(token)) return invalid()
  const color = parse(token), background = snapshot.background
  const canonical = rgba(hex(color))
  return hex(adjust ? adjusted(canonical, background) : canonical)
}

/** Parse selected tint data into canonical CSS color bytes; never forward raw CSS. */
export function userRaycastImageColor(value: UserRaycastImageColor | null | undefined, context: UserRaycastImageColorContext): string | undefined {
  if (value === undefined || value === null) return
  return resolveImageColor(value, snapshotContext(context))
}

/** Resolve the fixed Raycast palette for the captured mode and surfaces. */
export function userRaycastImagePalette(context: UserRaycastImageColorContext): UserRaycastSVGPalette {
  const snapshot = snapshotContext(context)
  const palette = Object.create(null) as Record<string, string>
  for (const name of USER_RAYCAST_SVG_COLOR_NAMES) {
    const value = name === 'raycast-primary-text' ? 'PrimaryText'
      : name === 'raycast-secondary-text' ? 'SecondaryText' : name
    palette[name] = resolveImageColor(value, snapshot)
  }
  return Object.freeze(palette) as UserRaycastSVGPalette
}
