import Color from 'color'
import { tockTeamSkin } from '../plugins/skins/src/skins.ts'
import { launcherOriginalThemeTokens, parseLauncherThemeProjection, type LauncherThemeProjection } from './launcher-theme.ts'

export type UserRaycastImageTint = string | Readonly<{ light: string; dark: string; adjustContrast?: boolean | null }>
type RGBA = Readonly<{ rgb: readonly [number, number, number]; alpha: number }>
const named: Readonly<Record<string, string>> = Object.freeze({
  'raycast-blue': 'blue', 'raycast-green': 'green', 'raycast-magenta': 'magenta', 'raycast-orange': 'orange',
  'raycast-purple': 'purple', 'raycast-red': 'red', 'raycast-yellow': 'yellow',
})
const invalid = (): never => { throw Error('Invalid image tint color') }
const text = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 256 && value.isWellFormed() && !value.includes('\0')
function rgba(value: string): RGBA {
  try {
    const color = Color(value.replace(/[A-Z]/gu, letter => letter.toLowerCase())).rgb()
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

/** TockTeam's icon policy: 3:1 over the captured card; transparent stays transparent.
 * The declaration specifies adjustment, but does not publish Raycast's pixel algorithm.
 * Nonzero alpha is raised only when no RGB value at that opacity can reach the target.
 */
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
  // Round toward the endpoint, so canonical byte serialization cannot lose contrast.
  return { rgb: mixed(high).rgb.map(n => endpoint === black ? Math.floor(n) : Math.ceil(n)) as unknown as RGBA['rgb'], alpha }
}

/** Parse selected tint data into canonical CSS color bytes; never forward raw CSS. */
export function userRaycastImageTint(value: UserRaycastImageTint | null | undefined, theme: LauncherThemeProjection): string | undefined {
  const projection = parseLauncherThemeProjection(theme)
  if (value === undefined || value === null) return
  const tokens = projection.skinId === null ? launcherOriginalThemeTokens(projection.mode) : tockTeamSkin(projection.skinId)!.palettes[projection.mode].tokens
  const parse = (token: string): RGBA => {
    const name = token.trim()
    const selected = name === 'raycast-primary-text' || name === 'PrimaryText' || name.toLowerCase() === 'currentcolor' ? tokens['--dsw-alias-label-primary']!
      : name === 'raycast-secondary-text' || name === 'SecondaryText' ? tokens['--dsw-alias-label-secondary']!
        : Object.hasOwn(named, name) ? named[name]! : name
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
    // Validate both inert values before selecting; no raw CSS reaches the document.
    parse(fields.light); parse(fields.dark)
    token = fields[projection.mode]; adjust = fields.adjustContrast !== false
  }
  if (!text(token)) return invalid()
  const color = parse(token), background = rgba(tokens['--dsw-alias-bg-overlay']!)
  if (background.alpha !== 1) return invalid()
  // Quantize first; the final serialized color is the contrast-tested value.
  const canonical = rgba(hex(color))
  return hex(adjust ? adjusted(canonical, background) : canonical)
}
