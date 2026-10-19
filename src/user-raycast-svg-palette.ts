import { userRaycastSVGDeclarations } from './user-raycast-svg-declarations.ts'

/** Closed pseudo-color tokens from the pinned SDK, not SVG/CSS color keywords. */
export const USER_RAYCAST_SVG_COLOR_NAMES = Object.freeze([
  'raycast-blue', 'raycast-green', 'raycast-magenta', 'raycast-orange', 'raycast-purple', 'raycast-red', 'raycast-yellow',
  'raycast-primary-text', 'raycast-secondary-text',
] as const)
export type UserRaycastSVGColorName = typeof USER_RAYCAST_SVG_COLOR_NAMES[number]
export type UserRaycastSVGPalette = Readonly<Record<UserRaycastSVGColorName, string>>

export function snapshotUserRaycastSVGPalette(value: unknown): UserRaycastSVGPalette {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) throw Error('Invalid SVG image palette')
  const result = Object.create(null) as Record<string, string>
  for (const key of Reflect.ownKeys(value)) {
    const entry = Object.getOwnPropertyDescriptor(value, key)
    if (typeof key !== 'string' || !USER_RAYCAST_SVG_COLOR_NAMES.includes(key as UserRaycastSVGColorName)
      || !entry?.enumerable || !Object.hasOwn(entry, 'value') || typeof entry.value !== 'string' || !/^#[\da-f]{8}$/u.test(entry.value)) throw Error('Invalid SVG image palette')
    result[key] = entry.value
  }
  if (Object.keys(result).length !== USER_RAYCAST_SVG_COLOR_NAMES.length) throw Error('Incomplete SVG image palette')
  return Object.freeze(result) as UserRaycastSVGPalette
}

const paintAttributes = new Set(['color', 'fill', 'stroke', 'stop-color'])
const fragmentURL = String.raw`[uU][rR][lL]\(\s*(?:"#[a-zA-Z_][\w.-]{0,127}"|'#[a-zA-Z_][\w.-]{0,127}'|#[a-zA-Z_][\w.-]{0,127})\s*\)`
const paintValue = `^(\\s*(?:${fragmentURL}\\s+)?)(` + USER_RAYCAST_SVG_COLOR_NAMES.join('|') + ')'
const paintToken = new RegExp(paintValue + '(\\s*)$', 'u')
const stylePaintToken = new RegExp(paintValue + String.raw`(\s*(?:!\s*[iI][mM][pP][oO][rR][tT][aA][nN][tT])?\s*)$`, 'u')

/** Change paint values only. IDs, href fragments, text and unrelated attributes stay literal. */
export function resolveUserRaycastSVGPaint(name: string, value: string, palette?: UserRaycastSVGPalette): Readonly<{ value: string; usesPalette: boolean }> {
  let usesPalette = false
  const paint = (value: string, style = false): string => value.replace(style ? stylePaintToken : paintToken, (_whole, before: string, token: UserRaycastSVGColorName, after: string) => {
    usesPalette = true
    return before + (palette?.[token] ?? token) + after
  })
  const result = paintAttributes.has(name) ? paint(value) : name === 'style' ? (userRaycastSVGDeclarations(value) ?? [value]).map(part => {
    const colon = part.indexOf(':')
    return colon >= 0 && paintAttributes.has(part.slice(0, colon).trim()) ? part.slice(0, colon + 1) + paint(part.slice(colon + 1), true) : part
  }).join(';') : value
  return { value: result, usesPalette }
}
