import { trimUserRaycastCSSWhitespace as trim } from './user-raycast-css-color.ts'
import { userRaycastSVGDeclarations } from './user-raycast-svg-declarations.ts'
import { userRaycastSVGFontFamily, userRaycastSVGFontSize, userRaycastSVGFontWeight, type UserRaycastSVGFontFamily, type UserRaycastSVGFontSize, type UserRaycastSVGFontWeight } from './user-raycast-svg-font-values.ts'
import { userRaycastSVGLength, userRaycastSVGOpacity, userRaycastSVGPaint, type UserRaycastSVGLength, type UserRaycastSVGPaint, type UserRaycastSVGSolidPaint } from './user-raycast-svg-values.ts'

export type UserRaycastSVGGlobal = 'inherit' | 'initial' | 'unset' | 'revert' | 'revert-layer'
type StyleValues = {
  fill: UserRaycastSVGPaint; 'fill-opacity': number; 'fill-rule': 'nonzero' | 'evenodd'
  stroke: UserRaycastSVGPaint; 'stroke-opacity': number; 'stroke-width': UserRaycastSVGLength
  'stroke-linecap': 'butt' | 'round' | 'square'; 'stroke-linejoin': 'miter' | 'round' | 'bevel' | 'miter-clip' | 'arcs'
  'stroke-miterlimit': number; 'stroke-dasharray': readonly UserRaycastSVGLength[]; 'stroke-dashoffset': UserRaycastSVGLength
  'clip-path': 'none' | Readonly<{ ref: string }>; 'clip-rule': 'nonzero' | 'evenodd'; mask: 'none' | Readonly<{ ref: string }>
  opacity: number; color: Exclude<UserRaycastSVGSolidPaint, 'none'>
  'stop-color': Exclude<UserRaycastSVGSolidPaint, 'none'>; 'stop-opacity': number
  'vector-effect': 'none' | 'non-scaling-stroke'
  'text-anchor': 'start' | 'middle' | 'end'
  'dominant-baseline': 'auto' | 'use-script' | 'no-change' | 'reset-size' | 'ideographic' | 'alphabetic' | 'hanging' | 'mathematical' | 'central' | 'middle' | 'text-after-edge' | 'text-before-edge'
  'font-family': UserRaycastSVGFontFamily; 'font-size': UserRaycastSVGFontSize; 'font-weight': UserRaycastSVGFontWeight
  'letter-spacing': UserRaycastSVGLength | 'normal'
}
export type UserRaycastSVGStyle = Readonly<{ [K in keyof StyleValues]?: StyleValues[K] | UserRaycastSVGGlobal }>

const oneOf = <const T extends readonly string[]>(values: T) => (source: string): T[number] | undefined => {
  const value = source.toLowerCase()
  return values.includes(value) ? value as T[number] : undefined
}
const nonnegative = (source: string): UserRaycastSVGLength | undefined => {
  const value = userRaycastSVGLength(source)
  return value && value[0] >= 0 ? value : undefined
}
const color = (source: string): Exclude<UserRaycastSVGSolidPaint, 'none'> | undefined => {
  const value = userRaycastSVGPaint(source)
  return typeof value === 'string' && value !== 'none' ? value : undefined
}
const reference = (source: string): 'none' | Readonly<{ ref: string }> | undefined => {
  const value = userRaycastSVGPaint(source)
  if (value === 'none') return value
  return typeof value === 'object' && value.fallback === null ? Object.freeze({ ref: value.ref }) : undefined
}
const miter = (source: string): number | undefined => {
  if (!/^[+]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(source)) return
  const value = Number(source)
  return value >= 1 && value <= 1e9 ? value : undefined
}
function dashes(source: string): readonly UserRaycastSVGLength[] | undefined {
  if (source.toLowerCase() === 'none') return Object.freeze([])
  if (!source || /^,|,$|,[\t\n\r ]*,/.test(source)) return
  const tokens = source.split(/[\t\n\r ,]+/)
  if (tokens.length > 256) return
  const values: UserRaycastSVGLength[] = []
  for (const token of tokens) { const value = nonnegative(token); if (!value) return; values.push(value) }
  if (values.every(value => value[0] === 0)) return Object.freeze([])
  return Object.freeze(values.length % 2 ? [...values, ...values] : values)
}

const parsers: { [K in keyof StyleValues]: (value: string) => StyleValues[K] | undefined } = {
  fill: userRaycastSVGPaint, stroke: userRaycastSVGPaint, opacity: userRaycastSVGOpacity,
  'fill-opacity': userRaycastSVGOpacity, 'fill-rule': oneOf(['nonzero', 'evenodd']),
  'stroke-opacity': userRaycastSVGOpacity, 'stroke-width': nonnegative,
  'stroke-linecap': oneOf(['butt', 'round', 'square']), 'stroke-linejoin': oneOf(['miter', 'round', 'bevel', 'miter-clip', 'arcs']),
  'stroke-miterlimit': miter, 'stroke-dasharray': dashes, 'stroke-dashoffset': userRaycastSVGLength,
  'clip-path': reference, 'clip-rule': oneOf(['nonzero', 'evenodd']), mask: reference,
  color, 'stop-color': color, 'stop-opacity': userRaycastSVGOpacity,
  'vector-effect': oneOf(['none', 'non-scaling-stroke']), 'text-anchor': oneOf(['start', 'middle', 'end']),
  'dominant-baseline': oneOf(['auto', 'use-script', 'no-change', 'reset-size', 'ideographic', 'alphabetic', 'hanging', 'mathematical', 'central', 'middle', 'text-after-edge', 'text-before-edge']),
  'font-family': userRaycastSVGFontFamily, 'font-size': userRaycastSVGFontSize, 'font-weight': userRaycastSVGFontWeight,
  'letter-spacing': source => {
    if (source.toLowerCase() === 'normal') return 'normal'
    const value = userRaycastSVGLength(source)
    return value && value[1] !== '%' ? value : undefined
  },
}
const global = (value: string): UserRaycastSVGGlobal | undefined => {
  switch (value.toLowerCase()) {
    case 'inherit': return 'inherit'
    case 'initial': return 'initial'
    case 'unset': return 'unset'
    case 'revert': return 'revert'
    case 'revert-layer': return 'revert-layer'
    default: return
  }
}

/** Partial computed inputs: inheritance, font metrics and group compositing remain explicit at drawing time. */
export function userRaycastSVGStyle(attrs: Readonly<Record<string, string>>): UserRaycastSVGStyle {
  const entries = Object.entries(attrs)
  if (entries.length > 32 || entries.some(([, value]) => typeof value !== 'string' || value.length > 4096)) throw Error('SVG presentation input exceeds normalization limits')
  const declarations = userRaycastSVGDeclarations(attrs.style ?? '')
  if (!declarations) throw Error('SVG presentation input exceeds normalization limits or has invalid declaration syntax')
  const result: { [K in keyof StyleValues]?: StyleValues[K] | UserRaycastSVGGlobal } = {}
  const attributes: typeof result = {}
  const priority: Partial<Record<keyof StyleValues, boolean>> = {}
  const assign = <K extends keyof StyleValues>(key: K, source: string, important: boolean, inline = false): void => {
    if (priority[key] && !important) return
    const value = trim(source), parsed = global(value) ?? parsers[key](value)
    if (parsed === undefined) return
    // Inline declarations are their own cascade step. Layer rollback removes
    // that whole step, revealing the presentation hint in the author origin.
    result[key] = inline && parsed === 'revert-layer' ? attributes[key] ?? 'revert' : parsed
    priority[key] = important
  }
  for (const [name, value] of entries) if (Object.hasOwn(parsers, name)) assign(name as keyof StyleValues, value, false)
  Object.assign(attributes, result)
  for (const declaration of declarations) {
    const colon = declaration.indexOf(':'), name = trim(declaration.slice(0, colon)).toLowerCase()
    if (colon < 1 || !Object.hasOwn(parsers, name)) continue
    const value = declaration.slice(colon + 1), important = /[\t\n\r ]*![\t\n\r ]*important[\t\n\r ]*$/i.exec(value)
    assign(name as keyof StyleValues, important ? value.slice(0, important.index) : value, important !== null, true)
  }
  return Object.freeze(result)
}
