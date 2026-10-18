export type UserRaycastRGBA = Readonly<{ rgb: readonly [number, number, number]; alpha: number }>

// Independently implemented literal conversions from https://www.w3.org/TR/2026/CRD-css-color-4-20261009/.
// The image policy uses clipped sRGB bytes, not CSS's perceptual gamut-mapping algorithm.
const invalid = (): never => { throw Error('Invalid image tint color') }
const clamp = (value: number, max = 1): number => Math.max(0, Math.min(max, value))
const numeric = /^([-+]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?)(%|deg|grad|rad|turn)?$/u
export const trimUserRaycastCSSWhitespace = (value: string): string => value.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/gu, '')
const component = (token: string, percent: number): number => {
  if (token === 'none') return 0
  const match = numeric.exec(token)
  if (!match || match[2] && match[2] !== '%') return invalid()
  const value = Number(match[1])
  if (!Number.isFinite(value)) return invalid()
  return match[2] ? value / 100 * percent : value
}
const hue = (token: string): number => {
  if (token === 'none') return 0
  const match = numeric.exec(token), value = Number(match?.[1])
  if (!match || match[2] === '%' || !Number.isFinite(value)) return invalid()
  const unit = match[2], period = unit === 'turn' ? 1 : unit === 'grad' ? 400 : unit === 'rad' ? 2 * Math.PI : 360
  return ((value % period) / period * 360 + 360) % 360
}
const hsl = (angle: number, saturation: number, lightness: number): number[] => {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation, sector = angle / 60
  const middle = chroma * (1 - Math.abs(sector % 2 - 1)), base = lightness - chroma / 2
  const channels = sector < 1 ? [chroma, middle, 0] : sector < 2 ? [middle, chroma, 0] : sector < 3 ? [0, chroma, middle]
    : sector < 4 ? [0, middle, chroma] : sector < 5 ? [middle, 0, chroma] : [chroma, 0, middle]
  return channels.map(value => value + base)
}
const encoded = (value: number): number => value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055
const cie = (lightness: number, a: number, b: number): number[] => {
  const f = (lightness + 16) / 116
  const inverse = (v: number): number => v ** 3 > 216 / 24389 ? v ** 3 : (116 * v - 16) / (24389 / 27)
  const x50 = inverse(f + a / 500) * 0.9642956764295677, y50 = inverse(f), z50 = inverse(f - b / 200) * 0.8251046025104601
  // Bradford adaptation D50 -> D65, followed by XYZ D65 -> linear sRGB.
  const x = 0.955473421488075 * x50 - 0.02309845494876471 * y50 + 0.06325924320057072 * z50
  const y = -0.0283697093338637 * x50 + 1.0099953980813041 * y50 + 0.021041441191917323 * z50
  const z = 0.012314014864481998 * x50 - 0.020507649298898964 * y50 + 1.330365926242124 * z50
  return [3.2409699419045226 * x - 1.537383177570094 * y - 0.4986107602930034 * z,
    -0.9692436362808796 * x + 1.8759675015077202 * y + 0.04155505740717559 * z,
    0.05563007969699366 * x - 0.20397695888897652 * y + 1.0569715142428786 * z].map(encoded)
}
const oklab = (lightness: number, a: number, b: number): number[] => {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(encoded)
}

/** Closed literal families only: no expressions, resources, variables or relative colors. */
export function parseUserRaycastCSSFunction(input: string): UserRaycastRGBA | undefined {
  const match = /^(rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch)\(([\s\S]*)\)$/u.exec(input)
  if (!match) return
  const family = match[1]!, body = trimUserRaycastCSSWhitespace(match[2]!), legacy = body.includes(',')
  let tokens: string[], alphaToken: string | undefined
  if (legacy) {
    if (!['rgb', 'rgba', 'hsl', 'hsla'].includes(family) || body.includes('/') || body.includes('none')) return invalid()
    tokens = body.split(',').map(trimUserRaycastCSSWhitespace)
    if (tokens.length === 4) alphaToken = tokens.pop()
  } else {
    const parts = body.split('/')
    if (parts.length > 2) return invalid()
    tokens = trimUserRaycastCSSWhitespace(parts[0]!).split(/[\t\n\f\r ]+/u)
    if (parts.length === 2) alphaToken = trimUserRaycastCSSWhitespace(parts[1]!)
  }
  if (tokens.length !== 3 || tokens.some(value => !value)) return invalid()
  const alpha = alphaToken === undefined ? 1 : clamp(component(alphaToken, 1))
  let rgb: number[]
  if (family === 'rgb' || family === 'rgba') {
    if (legacy && tokens.some(value => value.endsWith('%') !== tokens[0]!.endsWith('%'))) return invalid()
    rgb = tokens.map(value => clamp(component(value, 255), 255) / 255)
  } else if (family === 'hsl' || family === 'hsla' || family === 'hwb') {
    if (legacy && (!tokens[1]!.endsWith('%') || !tokens[2]!.endsWith('%'))) return invalid()
    const angle = hue(tokens[0]!), first = component(tokens[1]!, 100) / 100, second = component(tokens[2]!, 100) / 100
    if (family === 'hwb') {
      const total = first + second
      rgb = total >= 1 ? [first / total, first / total, first / total] : hsl(angle, 1, 0.5).map(value => value * (1 - total) + first)
    } else rgb = hsl(angle, Math.max(0, first), second)
  } else {
    const ok = family.startsWith('ok'), polar = family.endsWith('lch')
    const lightness = clamp(component(tokens[0]!, ok ? 1 : 100), ok ? 1 : 100)
    const second = component(tokens[1]!, ok ? 0.4 : polar ? 150 : 125)
    const third = polar ? hue(tokens[2]!) / 180 * Math.PI : component(tokens[2]!, ok ? 0.4 : 125)
    const a = polar ? Math.max(0, second) * Math.cos(third) : second, b = polar ? Math.max(0, second) * Math.sin(third) : third
    rgb = ok ? oklab(lightness, a, b) : cie(lightness, a, b)
  }
  if (!rgb.every(Number.isFinite)) return invalid()
  return { rgb: rgb.map(value => clamp(value) * 255) as [number, number, number], alpha }
}
