import { trimUserRaycastCSSWhitespace as trim } from './user-raycast-css-color.ts'
import { userRaycastSVGLength, type UserRaycastSVGLength } from './user-raycast-svg-values.ts'

export type UserRaycastSVGFontSize = UserRaycastSVGLength
  | 'xx-small' | 'x-small' | 'small' | 'medium' | 'large' | 'x-large' | 'xx-large' | 'xxx-large' | 'smaller' | 'larger'
export type UserRaycastSVGFontWeight = number | 'normal' | 'bold' | 'bolder' | 'lighter'
const generics = ['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'math'] as const
type GenericFamily = typeof generics[number]
export type UserRaycastSVGFontFamily = readonly (Readonly<{ kind: 'family'; name: string }> | Readonly<{ kind: 'generic'; name: GenericFamily }>)[]
const genericNames: ReadonlySet<string> = new Set(generics)

const tooLong = (source: string): boolean => typeof source !== 'string' || source.length > 4096 || !source.isWellFormed()
const cssWide = new Set(['inherit', 'initial', 'unset', 'revert', 'revert-layer', 'default'])
const sizeKeywords = new Set<UserRaycastSVGFontSize>(['xx-small', 'x-small', 'small', 'medium', 'large', 'x-large', 'xx-large', 'xxx-large', 'smaller', 'larger'])
const weightKeywords = new Set<UserRaycastSVGFontWeight>(['normal', 'bold', 'bolder', 'lighter'])
const control = /[\u0000-\u001f\u007f-\u009f]/u
const whitespace = /[\t\n\f\r ]/u
const forbiddenControl = /[\u0000-\u0008\u000b\u000e-\u001f\u007f-\u009f]/u
const identifier = /^(?:--|-?[a-zA-Z_\u0080-\u{10ffff}])[a-zA-Z0-9_\u0080-\u{10ffff}-]*$/u
const fontNumber = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/u
const encoder = new TextEncoder()

function familyName(source: string): UserRaycastSVGFontFamily[number] | undefined {
  const value = trim(source)
  if (!value) return
  const first = value[0]!
  let name: string
  if (first === '"' || first === "'") {
    if (value.length < 2 || value.at(-1) !== first) return
    name = value.slice(1, -1)
    if (name.includes(first) || name.includes('\\') || control.test(name)) return
  } else {
    if (value.includes('"') || value.includes("'") || value.includes('\\') || forbiddenControl.test(value)) return
    name = value.replace(/[\t\n\f\r ]+/gu, ' ')
    const words = name.split(' ')
    const lower = name.toLowerCase()
    if (words.length === 1 && genericNames.has(lower)) return Object.freeze({ kind: 'generic', name: lower as GenericFamily })
    if (words.some(word => !identifier.test(word) || cssWide.has(word.toLowerCase()) || genericNames.has(word.toLowerCase()))) return
  }
  if (encoder.encode(name).byteLength > 256) return
  return Object.freeze({ kind: 'family', name })
}

/** Parse a bounded CSS font-family list without escapes, lookup, or expression evaluation. */
export function userRaycastSVGFontFamily(source: string): UserRaycastSVGFontFamily | undefined {
  if (tooLong(source)) return
  const entries: string[] = []
  let start = 0, quote: string | undefined
  for (let index = 0; index < source.length; index++) {
    const char = source[index]!
    if (quote !== undefined) {
      if (char === '\\') return
      if (char === quote) quote = undefined
      else if (control.test(char)) return
    } else if (char === '"' || char === "'") quote = char
    else if (char === ',') {
      entries.push(source.slice(start, index)); start = index + 1
    } else if (control.test(char) && !whitespace.test(char)) return
  }
  if (quote !== undefined) return
  entries.push(source.slice(start))
  if (entries.length > 16) return
  const names: UserRaycastSVGFontFamily[number][] = []
  for (const entry of entries) { const value = familyName(entry); if (value === undefined) return; names.push(value) }
  return Object.freeze(names)
}

/** Normalize literal SVG font sizes while leaving percentages and font-relative units intact. */
export function userRaycastSVGFontSize(source: string): UserRaycastSVGFontSize | undefined {
  if (tooLong(source)) return
  const value = trim(source), keyword = value.toLowerCase()
  if (sizeKeywords.has(keyword as UserRaycastSVGFontSize)) return keyword as UserRaycastSVGFontSize
  const length = userRaycastSVGLength(value)
  return length && length[0] >= 0 ? length : undefined
}

/** Normalize a finite CSS font-weight keyword or numeric value in the CSS Fonts 4 range. */
export function userRaycastSVGFontWeight(source: string): UserRaycastSVGFontWeight | undefined {
  if (tooLong(source)) return
  const value = trim(source), keyword = value.toLowerCase()
  if (weightKeywords.has(keyword as UserRaycastSVGFontWeight)) return keyword as UserRaycastSVGFontWeight
  if (!fontNumber.test(value)) return
  const numeric = Number(value)
  return Number.isFinite(numeric) && numeric >= 1 && numeric <= 1000 ? numeric : undefined
}
