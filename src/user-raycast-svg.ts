import { XMLParser, XMLValidator } from 'fast-xml-parser'
import { decodeUserRaycastSVG, USER_RAYCAST_IMAGE_BYTES } from './user-raycast-grid-content.ts'
import { isUserRaycastSVGAttribute, isUserRaycastSVGGeometry, isUserRaycastSVGTag, isUserRaycastSVGText } from './user-raycast-svg-content.ts'
import { resolveUserRaycastSVGPaint, snapshotUserRaycastSVGPalette, type UserRaycastSVGPalette } from './user-raycast-svg-palette.ts'

const parser = new XMLParser({ preserveOrder: true, ignoreAttributes: false, attributeNamePrefix: '', parseTagValue: false, parseAttributeValue: false, processEntities: true, htmlEntities: true, ignoreDeclaration: true, trimValues: false })
const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const invalid = (): never => { throw new Error('Invalid or unsupported Grid SVG image') }
const xmlEntities = new Set(['amp', 'lt', 'gt', 'quot', 'apos'])
export type UserRaycastSVGElement = Readonly<{ tag: string; attrs: Readonly<Record<string, string>>; children: readonly (UserRaycastSVGElement | string)[] }>
export type UserRaycastSVGDocument = Readonly<{ source: string; root: UserRaycastSVGElement }>

// The parser enables numeric entities via its HTML option. Admit XML references only;
// do not silently repair unknown names or delete illegal characters during serialization.
const validReferences = (svg: string): boolean => {
  const content = svg.replace(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>/g, '')
  for (const [, token] of content.matchAll(/&([^;]*);/g)) {
    if (xmlEntities.has(token!)) continue
    if (!/^#(?:x[\da-f]+|\d+)$/i.test(token!)) return false
    const point = token!.slice(0, 2).toLowerCase() === '#x' ? Number.parseInt(token!.slice(2), 16) : Number(token!.slice(1))
    if (!Number.isSafeInteger(point) || point <= 0 || point > 0x10ffff || point >= 0xd800 && point <= 0xdfff
      || !isUserRaycastSVGText(String.fromCodePoint(point))) return false
  }
  return true
}
/** One passive parse shared by canonical image admission and native drawing-model preparation. */
export function prepareUserRaycastSVG(source: string, colors?: UserRaycastSVGPalette): UserRaycastSVGDocument {
  const palette = colors === undefined ? undefined : snapshotUserRaycastSVGPalette(colors)
  const svg = decodeUserRaycastSVG(source)
  if (svg === undefined || XMLValidator.validate(svg) !== true || !validReferences(svg)) return invalid()
  const parsed: unknown = parser.parse(svg)
  if (!Array.isArray(parsed)) return invalid()
  const roots = parsed.filter(node => !Object.hasOwn(node, '#text') || String(node['#text']).trim())
  if (roots.length !== 1 || !Object.hasOwn(roots[0], 'svg')) return invalid()
  let nodes = 0
  const admit = (node: Record<string, unknown>, depth: number): UserRaycastSVGElement | string => {
    if (++nodes > 512 || depth > 32) return invalid()
    const keys = Object.keys(node).filter(key => key !== ':@')
    if (keys.length !== 1) return invalid()
    const tag = keys[0]!
    if (tag === '#text') return typeof node[tag] === 'string' && isUserRaycastSVGText(node[tag]) ? node[tag] : invalid()
    const children = node[tag], raw = node[':@']
    if (!isUserRaycastSVGTag(tag) || !Array.isArray(children) || raw !== undefined && (!raw || typeof raw !== 'object' || Array.isArray(raw))) return invalid()
    const attrs = { ...(raw as Record<string, unknown> ?? {}) }
    if (depth === 0 && attrs.xmlns === undefined) attrs.xmlns = 'http://www.w3.org/2000/svg'
    const entries = Object.entries(attrs)
    if (entries.length > 32 || !entries.every(([name, value]) => isUserRaycastSVGAttribute(tag, name, value))
      || tag === 'svg' && !isUserRaycastSVGGeometry(attrs)) return invalid()
    const values = Object.freeze(Object.fromEntries(entries.map(([name, value]) => [name, palette ? resolveUserRaycastSVGPaint(name, value as string, palette).value : value as string])))
    return Object.freeze({ tag, attrs: values, children: Object.freeze(children.map(child => admit(child, depth + 1))) })
  }
  const root = admit(roots[0], 0)
  if (typeof root === 'string') return invalid()
  const serialize = (node: UserRaycastSVGElement | string): string => typeof node === 'string' ? escape(node)
    : `<${node.tag}${Object.entries(node.attrs).map(([name, value]) => ` ${name}="${escape(value)}"`).join('')}>${node.children.map(serialize).join('')}</${node.tag}>`
  const result = serialize(root)
  if (Buffer.byteLength(result) > USER_RAYCAST_IMAGE_BYTES) return invalid()
  return Object.freeze({ source: `data:image/svg+xml;base64,${Buffer.from(result).toString('base64')}`, root })
}
/** Validate and serialize only passive SVG; do not preserve unknown XML, declarations or resources. */
export function canonicalUserRaycastSVG(source: string, colors?: UserRaycastSVGPalette): string {
  return prepareUserRaycastSVG(source, colors).source
}
export function isUserRaycastSVGSource(source: unknown): boolean {
  if (typeof source !== 'string') return false
  try { canonicalUserRaycastSVG(source); return true } catch { return false }
}
