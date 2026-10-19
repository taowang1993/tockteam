import { decodeUserRaycastSVG, isUserRaycastRasterSource } from './user-raycast-grid-content.ts'
import { userRaycastSVGDeclarations } from './user-raycast-svg-declarations.ts'

const tags = new Set(['svg', 'g', 'defs', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask', 'use', 'image', 'text', 'tspan', 'title', 'desc', 'symbol'])
const presentation = new Set(['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-opacity', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'clip-path', 'clip-rule', 'mask', 'opacity', 'color', 'stop-color', 'stop-opacity', 'vector-effect', 'text-anchor', 'dominant-baseline', 'font-family', 'font-size', 'font-weight', 'letter-spacing'])
const attributes = new Set([...presentation, 'id', 'class', 'version', 'preserveAspectRatio', 'viewBox', 'width', 'height', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'rx', 'ry', 'cx', 'cy', 'r', 'd', 'points', 'transform', 'gradientTransform', 'gradientUnits', 'offset', 'maskUnits', 'maskContentUnits', 'clipPathUnits', 'style', 'xmlns', 'xmlns:xlink', 'href', 'xlink:href'])
const fragment = /^#[a-zA-Z_][\w.-]{0,127}$/
const safeValue = (value: string): boolean => !/[\\\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]|\/\*|@/u.test(value)
  && !/\burl\s*\(/i.test(value.replace(/url\(\s*(?:"#[a-zA-Z_][\w.-]{0,127}"|'#[a-zA-Z_][\w.-]{0,127}'|#[a-zA-Z_][\w.-]{0,127})\s*\)/gi, ''))

export const isUserRaycastSVGTag = (tag: string): boolean => tags.has(tag)
export function isUserRaycastSVGAttribute(tag: string, name: string, value: unknown): boolean {
  if (!attributes.has(name) || typeof value !== 'string' || value.length > 4096) return false
  if (name === 'xmlns') return value === 'http://www.w3.org/2000/svg'
  if (name === 'xmlns:xlink') return value === 'http://www.w3.org/1999/xlink'
  if (name === 'href' || name === 'xlink:href') return tag === 'use' ? fragment.test(value) : tag === 'image' && isUserRaycastRasterSource(value)
  if (!safeValue(value)) return false
  if (name === 'style') {
    const declarations = userRaycastSVGDeclarations(value)
    return !!declarations && declarations.filter(part => part.trim()).every(part => {
      const colon = part.indexOf(':'); return colon > 0 && presentation.has(part.slice(0, colon).trim()) && safeValue(part.slice(colon + 1))
    })
  }
  if (tag === 'svg' && (name === 'width' || name === 'height')) {
    const size = /^(\d+(?:\.\d+)?|\.\d+)(?:px|%)?$/.exec(value)
    return !!size && Number(size[1]) > 0 && Number(size[1]) <= 4096
  }
  if (name === 'viewBox') {
    const numbers = value.trim().split(/[\t\n\r ,]+/).map(Number)
    return numbers.length === 4 && numbers.every(Number.isFinite) && numbers[2]! > 0 && numbers[3]! > 0
      && numbers[2]! <= 4096 && numbers[3]! <= 4096 && numbers[2]! * numbers[3]! <= 8 * 1024 * 1024
  }
  return true
}
export const isUserRaycastSVGText = (text: string): boolean => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u.test(text)
export function isUserRaycastSVGGeometry(attrs: Record<string, unknown>): boolean {
  const size = (value: unknown): number | undefined => typeof value === 'string' && !value.endsWith('%') ? Number.parseFloat(value) : undefined
  let width = size(attrs.width), height = size(attrs.height)
  const viewBox = typeof attrs.viewBox === 'string' ? attrs.viewBox.trim().split(/[\t\n\r ,]+/).map(Number) : undefined
  if (viewBox && width !== undefined && height === undefined) height = width * viewBox[3]! / viewBox[2]!
  if (viewBox && height !== undefined && width === undefined) width = height * viewBox[2]! / viewBox[3]!
  return (width === undefined || width > 0 && width <= 4096) && (height === undefined || height > 0 && height <= 4096)
    && (width === undefined || height === undefined || width * height <= 8 * 1024 * 1024)
}
/** No innerHTML: the browser validates an isolated XML document before assigning an image resource. */
export function parseUserRaycastBrowserSVG(document: Document, source: unknown): Document | undefined {
  const svg = decodeUserRaycastSVG(source)
  if (svg === undefined) return
  const parsed = new document.defaultView!.DOMParser().parseFromString(svg, 'image/svg+xml')
  if (parsed.querySelector('parsererror') || parsed.documentElement.tagName !== 'svg'
    || !Array.from(parsed.childNodes).every(node => node === parsed.documentElement || node.nodeType === 8 || node.nodeType === 3 && !node.textContent?.trim())) return
  let nodes = 0
  const walk = (node: globalThis.Node, depth: number): boolean => {
    if (++nodes > 512 || depth > 32) return false
    if (node.nodeType === 8) return true
    if (node.nodeType === 3 || node.nodeType === 4) return isUserRaycastSVGText(node.textContent ?? '')
    if (node.nodeType !== 1) return false
    const element = node as Element
    return isUserRaycastSVGTag(element.tagName) && element.attributes.length <= 32
      && Array.from(element.attributes).every(attr => isUserRaycastSVGAttribute(element.tagName, attr.name, attr.value))
      && (element.tagName !== 'svg' || isUserRaycastSVGGeometry(Object.fromEntries(Array.from(element.attributes, attr => [attr.name, attr.value]))))
      && Array.from(element.childNodes).every(child => walk(child, depth + 1))
  }
  return walk(parsed.documentElement, 0) ? parsed : undefined
}

export function isUserRaycastBrowserImageSource(document: Document, source: unknown): boolean {
  return isUserRaycastRasterSource(source) || parseUserRaycastBrowserSVG(document, source) !== undefined
}
