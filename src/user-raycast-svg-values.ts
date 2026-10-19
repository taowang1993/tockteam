import { trimUserRaycastCSSWhitespace } from './user-raycast-css-color.ts'
import { userRaycastSVGLiteralColor } from './user-raycast-image-color.ts'

/** The owning property supplies the percentage basis and parent/current font context. */
export type UserRaycastSVGLength = readonly [number, 'px' | '%' | 'em' | 'ex']
export type UserRaycastSVGSolidPaint = 'none' | 'currentColor' | `#${string}`
export type UserRaycastSVGPaint = UserRaycastSVGSolidPaint | Readonly<{ ref: string; fallback: UserRaycastSVGSolidPaint | null }>

/** Alpha is normalized before crossing the bridge; invalid declarations remain distinguishable from zero. */
export function userRaycastSVGOpacity(source: string): number | undefined {
  if (typeof source !== 'string' || source.length > 4096) return
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)(%)?$/.exec(trimUserRaycastCSSWhitespace(source))
  if (!match) return
  const value = Number(match[1]) / (match[2] ? 100 : 1)
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : undefined
}

function solid(source: string): UserRaycastSVGSolidPaint | undefined {
  const keyword = source.toLowerCase()
  if (keyword === 'none') return 'none'
  if (keyword === 'currentcolor') return 'currentColor'
  const color = userRaycastSVGLiteralColor(source)
  return color === undefined ? undefined : `#${color.slice(1)}`
}

/** Local paint servers plus a literal fallback; resource loading is never a paint operation. */
export function userRaycastSVGPaint(source: string): UserRaycastSVGPaint | undefined {
  if (typeof source !== 'string' || source.length > 4096) return
  const value = trimUserRaycastCSSWhitespace(source), literal = solid(value)
  if (literal !== undefined) return literal
  const reference = /^url\([\t\n\r ]*(?:"#([a-zA-Z_][\w.-]{0,127})"|'#([a-zA-Z_][\w.-]{0,127})'|#([a-zA-Z_][\w.-]{0,127}))[\t\n\r ]*\)(?:[\t\n\r ]+(.*))?$/i.exec(value)
  if (!reference) return
  const fallback = reference[4] === undefined ? null : solid(trimUserRaycastCSSWhitespace(reference[4]))
  if (fallback === undefined) return
  return Object.freeze({ ref: (reference[1] ?? reference[2] ?? reference[3])!, fallback })
}

const lengths: Readonly<Record<string, readonly [number, UserRaycastSVGLength[1]]>> = Object.freeze({
  '': [1, 'px'], px: [1, 'px'], '%': [1, '%'], em: [1, 'em'], ex: [1, 'ex'],
  in: [96, 'px'], cm: [96 / 2.54, 'px'], mm: [96 / 25.4, 'px'], pt: [96 / 72, 'px'], pc: [16, 'px'],
})

/** Only literal SVG lengths; native receives neither CSS expressions nor guessed font metrics. */
export function userRaycastSVGLength(source: string): UserRaycastSVGLength | undefined {
  if (typeof source !== 'string' || source.length > 4096) return
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)(px|%|em|ex|in|cm|mm|pt|pc)?$/i.exec(trimUserRaycastCSSWhitespace(source))
  if (!match) return
  const [factor, unit] = lengths[match[2]?.toLowerCase() ?? '']!, value = Number(match[1]) * factor
  if (!Number.isFinite(value) || Math.abs(value) > 1e9) return
  return Object.freeze([value === 0 ? 0 : value, unit])
}
