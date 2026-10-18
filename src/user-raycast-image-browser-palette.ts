import { decodeUserRaycastSVG, isUserRaycastRasterSource, USER_RAYCAST_IMAGE_BYTES } from './user-raycast-grid-content.ts'
import { parseUserRaycastBrowserSVG } from './user-raycast-svg-content.ts'
import { resolveUserRaycastSVGPaint, snapshotUserRaycastSVGPalette, type UserRaycastSVGPalette } from './user-raycast-svg-palette.ts'
import { userRaycastImageColor, userRaycastImagePalette, type UserRaycastImageColor, type UserRaycastImageColorContext } from './user-raycast-image-color.ts'

const palettes = new WeakMap<Document, { key: string; context: UserRaycastImageColorContext; palette: UserRaycastSVGPalette }>()

/** The app's existing theme owner writes these public tokens on the root. */
function imageColors(document: Document) {
  const root = document.documentElement, key = root.style.cssText + '\0' + (root.dataset.tockteamSkin ?? '')
  const previous = palettes.get(document)
  if (previous?.key === key) return previous
  const style = document.defaultView!.getComputedStyle(root)
  const context: UserRaycastImageColorContext = Object.freeze({ mode: root.style.colorScheme === 'light' ? 'light' : 'dark',
    primary: style.getPropertyValue('--dsw-alias-label-primary').trim(),
    secondary: style.getPropertyValue('--dsw-alias-label-secondary').trim(),
    background: style.getPropertyValue('--dsw-alias-bg-overlay').trim(),
  })
  const colors = { key, context, palette: userRaycastImagePalette(context) }
  palettes.set(document, colors)
  return colors
}

export const userRaycastBrowserImagePalette = (document: Document): UserRaycastSVGPalette => imageColors(document).palette
export const userRaycastBrowserImageTint = (document: Document, value: UserRaycastImageColor): string => userRaycastImageColor(value, imageColors(document).context)!

const svgData = (svg: string): string => {
  const bytes = new TextEncoder().encode(svg)
  if (bytes.length > USER_RAYCAST_IMAGE_BYTES) throw Error('Oversized SVG image')
  return `data:image/svg+xml;base64,${btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))}`
}
const elements = (root: Element): Element[] => [root, ...root.querySelectorAll('*')]

/** Keep an admitted XML document off the UI tree; at most one resolved palette is cached. */
export function prepareUserRaycastBrowserImage(document: Document, source: unknown): Readonly<{ usesPalette: boolean; resolve: (palette?: UserRaycastSVGPalette) => string }> {
  if (typeof source !== 'string') throw Error('Invalid Grid image resource')
  if (isUserRaycastRasterSource(source)) return Object.freeze({ usesPalette: false, resolve: () => source })
  const parsed = parseUserRaycastBrowserSVG(document, source)
  if (!parsed) throw Error('Invalid Grid SVG resource')
  const original = svgData(decodeUserRaycastSVG(source)!)
  const usesPalette = elements(parsed.documentElement).some(element => Array.from(element.attributes).some(attribute => resolveUserRaycastSVGPaint(attribute.name, attribute.value).usesPalette))
  let previous: { key: string; source: string } | undefined
  return Object.freeze({ usesPalette, resolve: (colors?: UserRaycastSVGPalette): string => {
    if (!usesPalette) return original
    const palette = snapshotUserRaycastSVGPalette(colors), key = JSON.stringify(palette)
    if (previous?.key === key) return previous.source
    const root = parsed.documentElement.cloneNode(true) as Element
    if (!root.hasAttribute('xmlns')) root.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    for (const element of elements(root)) for (const attribute of Array.from(element.attributes)) {
      const next = resolveUserRaycastSVGPaint(attribute.name, attribute.value, palette)
      if (next.value !== attribute.value) element.setAttribute(attribute.name, next.value)
    }
    const result = svgData(new document.defaultView!.XMLSerializer().serializeToString(root))
    previous = { key, source: result }
    return result
  } })
}
