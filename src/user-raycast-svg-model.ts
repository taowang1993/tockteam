import type { UserRaycastSVGPalette } from './user-raycast-svg-palette.ts'
import { userRaycastSVGTransform, userRaycastSVGViewport, type UserRaycastSVGMatrix } from './user-raycast-svg-geometry.ts'
import { userRaycastSVGPath, type UserRaycastSVGPath } from './user-raycast-svg-path.ts'
import { userRaycastSVGLength, userRaycastSVGOpacity, type UserRaycastSVGLength, type UserRaycastSVGSolidPaint } from './user-raycast-svg-values.ts'
import { userRaycastSVGStyle, type UserRaycastSVGStyle, type UserRaycastSVGGlobal } from './user-raycast-svg-style.ts'
import { userRaycastMenuImageData, type UserRaycastMenuImageData } from './user-raycast-menu-image-data.ts'
import { prepareUserRaycastSVG, type UserRaycastSVGElement } from './user-raycast-svg.ts'

export type UserRaycastSVGModelPaint = UserRaycastSVGSolidPaint | Readonly<{ ref: number; fallback: UserRaycastSVGSolidPaint | null }>
export type UserRaycastSVGModelStyle = Omit<UserRaycastSVGStyle, 'fill' | 'stroke' | 'clip-path' | 'mask'> & Readonly<{
  fill?: UserRaycastSVGModelPaint | UserRaycastSVGGlobal; stroke?: UserRaycastSVGModelPaint | UserRaycastSVGGlobal
  'clip-path'?: 'none' | UserRaycastSVGGlobal | Readonly<{ ref: number }>; mask?: 'none' | UserRaycastSVGGlobal | Readonly<{ ref: number }>
}>
export type UserRaycastSVGModelNode = Readonly<{
  kind: 'svg' | 'g' | 'defs' | 'path' | 'rect' | 'circle' | 'ellipse' | 'line' | 'polyline' | 'polygon' | 'linearGradient' | 'radialGradient' | 'stop' | 'clipPath' | 'mask' | 'use' | 'image' | 'text' | 'tspan' | 'title' | 'desc' | 'symbol'
  children: readonly (number | string)[]; style?: UserRaycastSVGModelStyle
  lengths?: Readonly<Record<string, readonly UserRaycastSVGLength[]>>
  transform?: UserRaycastSVGMatrix; gradientTransform?: UserRaycastSVGMatrix
  path?: UserRaycastSVGPath; viewBox?: readonly [number, number, number, number]
  aspect?: readonly [0 | .5 | 1, 0 | .5 | 1, 0 | 1 | 2]
  units?: 'userSpaceOnUse' | 'objectBoundingBox'; contentUnits?: 'userSpaceOnUse' | 'objectBoundingBox'
  offset?: number; link?: number; image?: UserRaycastMenuImageData
}>
export type UserRaycastSVGModelWork = Readonly<{ nodes: number; commands: number; text: number; offscreen: number; pixels: number }>
export type UserRaycastSVGModel = Readonly<{ version: 1; nodes: readonly UserRaycastSVGModelNode[]; work: UserRaycastSVGModelWork }>

const invalid = (): never => { throw Error('Invalid or oversized SVG drawing model') }
const fields: Readonly<Partial<Record<UserRaycastSVGModelNode['kind'], readonly string[]>>> = {
  svg: ['x', 'y', 'width', 'height'], symbol: ['x', 'y', 'width', 'height'], use: ['x', 'y', 'width', 'height'], image: ['x', 'y', 'width', 'height'],
  rect: ['x', 'y', 'width', 'height', 'rx', 'ry'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], line: ['x1', 'y1', 'x2', 'y2'],
  linearGradient: ['x1', 'y1', 'x2', 'y2'], radialGradient: ['cx', 'cy', 'r'], mask: ['x', 'y', 'width', 'height'], text: ['x', 'y'], tspan: ['x', 'y'],
}
const lengths = (source: string, list: boolean): readonly UserRaycastSVGLength[] | undefined => {
  if (!source.trim() || /^,|,$|,[\t\n\r ]*,/.test(source)) return
  const tokens = list ? source.trim().split(/[\t\n\r ,]+/) : [source]
  if (tokens.length > 256) return
  const result: UserRaycastSVGLength[] = []
  for (const token of tokens) { const value = userRaycastSVGLength(token); if (!value) return; result.push(value) }
  return Object.freeze(result)
}
function aspect(source = 'xMidYMid meet'): NonNullable<UserRaycastSVGModelNode['aspect']> {
  if (!userRaycastSVGViewport(undefined, 1, 1, source)) return Object.freeze([.5, .5, 0])
  const [align, fit] = source.trim().replace(/^defer[\t\n\r ]+/, '').split(/[\t\n\r ]+/)
  if (align === 'none') return Object.freeze([0, 0, 2])
  const fraction = (part: string): 0 | .5 | 1 => part === 'Min' ? 0 : part === 'Mid' ? .5 : 1
  return Object.freeze([fraction(align!.slice(1, 4)), fraction(align!.slice(5, 8)), fit === 'slice' ? 1 : 0])
}
function style(attrs: Readonly<Record<string, string>>, resolve: (id: string, kinds: readonly string[]) => number): UserRaycastSVGModelStyle {
  const source = userRaycastSVGStyle(attrs)
  return Object.freeze(Object.fromEntries(Object.entries(source).map(([key, value]) => [key,
    ['fill', 'stroke', 'clip-path', 'mask'].includes(key) && typeof value === 'object' && !Array.isArray(value) && 'ref' in value
      ? Object.freeze({ ...value, ref: resolve(value.ref, key === 'mask' ? ['mask'] : key === 'clip-path' ? ['clipPath'] : ['linearGradient', 'radialGradient']) }) : value,
  ])))
}
const graphics = ['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'use', 'image', 'text', 'tspan', 'symbol']
const units = (value: string | undefined, fallback: NonNullable<UserRaycastSVGModelNode['units']>): NonNullable<UserRaycastSVGModelNode['units']> => value === 'userSpaceOnUse' || value === 'objectBoundingBox' ? value : fallback

type ReferenceStyle = Readonly<{ fill: number; stroke: number; 'clip-path': number; mask: number; opacity: number }>
const defaults: ReferenceStyle = Object.freeze({ fill: -1, stroke: -1, 'clip-path': -1, mask: -1, opacity: 1 })
const globalValue = (value: unknown): boolean => typeof value === 'string' && ['inherit', 'initial', 'unset', 'revert', 'revert-layer'].includes(value)
function referenceStyle(node: UserRaycastSVGModelNode, parent: ReferenceStyle): ReferenceStyle {
  const result = { ...defaults }
  for (const key of ['fill', 'stroke', 'clip-path', 'mask'] as const) {
    const value = node.style?.[key], inherited = key === 'fill' || key === 'stroke'
    if (value === 'inherit' || inherited && (value === undefined || globalValue(value) && value !== 'initial')) result[key] = parent[key]
    else if (typeof value === 'object' && value !== null && 'ref' in value) result[key] = value.ref
  }
  const opacity = node.style?.opacity
  result.opacity = opacity === 'inherit' ? parent.opacity : typeof opacity === 'number' ? opacity : 1
  return result
}
const containers = new Set(['svg', 'g', 'symbol', 'mask', 'clipPath', 'text', 'tspan'])
const leaves = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan'])
const inert = new Set(['defs', 'title', 'desc', 'symbol', 'mask', 'clipPath', 'linearGradient', 'radialGradient', 'stop'])
const workLimits: UserRaycastSVGModelWork = Object.freeze({ nodes: 8192, commands: 32768, text: 65536, offscreen: 128, pixels: 1024 * 1024 })

/** Per-instance work: shared definitions do not imply a shared rendering cost. */
function drawingWork(nodes: readonly UserRaycastSVGModelNode[]): UserRaycastSVGModelWork {
  const originParents: ReferenceStyle[] = []
  const original = (index: number, parent: ReferenceStyle): void => {
    originParents[index] = parent
    const state = referenceStyle(nodes[index]!, parent)
    for (const child of nodes[index]!.children) if (typeof child === 'number') original(child, state)
  }
  original(0, defaults)
  const work = { nodes: 0, commands: 0, text: 0, offscreen: 0, pixels: 1024 }, active = new Set<number>()
  const charge = (key: keyof UserRaycastSVGModelWork, value: number): void => {
    work[key] += value
    if (work[key] > workLimits[key]) invalid()
  }
  const surface = (count: number): void => { charge('offscreen', count); charge('pixels', count * 1024) }
  const visit = (index: number, parent: ReferenceStyle, depth: number, referenced = false): void => {
    const node = nodes[index]!
    if (!referenced && inert.has(node.kind)) return
    if (depth > 64 || active.has(index)) invalid()
    active.add(index)
    charge('nodes', 1); charge('commands', node.path?.length ?? 0)
    const state = referenceStyle(node, parent)
    const resource = (target: number): void => { if (target >= 0) visit(target, originParents[target]!, depth + 1, true) }
    if (graphics.includes(node.kind) || node.kind === 'mask' || node.kind === 'clipPath') {
      if (state.opacity < 1) surface(1)
      if (state['clip-path'] >= 0) { surface(1); resource(state['clip-path']) }
      if (state.mask >= 0) { surface(2); resource(state.mask) }
    }
    if (leaves.has(node.kind)) { resource(state.fill); resource(state.stroke) }
    if (node.image) charge('pixels', node.image.pixels)
    if (node.kind === 'use') { if (node.link !== undefined && node.link >= 0) visit(node.link, state, depth + 1, true) }
    else if (node.kind === 'linearGradient' || node.kind === 'radialGradient') {
      for (const child of node.children) if (typeof child === 'number' && nodes[child]!.kind === 'stop') visit(child, state, depth + 1, true)
    } else if (containers.has(node.kind)) {
      for (const child of node.children) {
        if (typeof child === 'string') charge('text', Buffer.byteLength(child))
        else if (node.kind !== 'text' && node.kind !== 'tspan' || nodes[child]!.kind === 'tspan') visit(child, state, depth + 1)
      }
    }
    active.delete(index)
  }
  visit(0, defaults, 0)
  return Object.freeze(work)
}

/** One closed drawing model; native never parses SVG markup or CSS. */
export function userRaycastSVGModel(source: string, colors?: UserRaycastSVGPalette): UserRaycastSVGModel {
  const document = prepareUserRaycastSVG(source, colors)
  const elements: UserRaycastSVGElement[] = [], children: (number | string)[][] = []
  const flatten = (element: UserRaycastSVGElement): number => {
    const index = elements.length
    elements.push(element); children.push([])
    for (const child of element.children) {
      if (typeof child !== 'string') children[index]!.push(flatten(child))
      else if (element.tag === 'text' || element.tag === 'tspan') children[index]!.push(child)
    }
    return index
  }
  flatten(document.root)
  const ids = new Map<string, number>()
  elements.forEach((element, index) => { if (element.attrs.id !== undefined && !ids.has(element.attrs.id)) ids.set(element.attrs.id, index) })
  const resolve = (id: string, kinds: readonly string[]): number => {
    const index = ids.get(id)
    return index !== undefined && kinds.includes(elements[index]!.tag) ? index : -1
  }
  const nodes = elements.map((element, index): UserRaycastSVGModelNode => {
    const kind = element.tag as UserRaycastSVGModelNode['kind'], attrs = element.attrs
    const node: { -readonly [K in keyof UserRaycastSVGModelNode]: UserRaycastSVGModelNode[K] } = { kind, children: Object.freeze(children[index]!) }
    const presentation = style(attrs, resolve)
    if (Object.keys(presentation).length) node.style = presentation
    const geometry: Record<string, readonly UserRaycastSVGLength[]> = {}
    for (const name of fields[kind] ?? []) if (attrs[name] !== undefined) {
      const values = lengths(attrs[name], kind === 'text' || kind === 'tspan')
      if (values && (!['width', 'height', 'r', 'rx', 'ry'].includes(name) || values[0]![0] >= 0)) geometry[name] = values
    }
    if (Object.keys(geometry).length) node.lengths = Object.freeze(geometry)
    if (attrs.transform !== undefined) node.transform = userRaycastSVGTransform(attrs.transform) ?? invalid()
    if (kind === 'path' || kind === 'polyline' || kind === 'polygon') {
      const data = kind === 'path' ? attrs.d ?? '' : attrs.points?.trim() ? `M${attrs.points}${kind === 'polygon' ? 'z' : ''}` : ''
      node.path = userRaycastSVGPath(data) ?? invalid()
    }
    if (kind === 'svg' || kind === 'symbol') {
      if (attrs.viewBox !== undefined) {
        const values = attrs.viewBox.trim().split(/[\t\n\r ,]+/).map(Number)
        if (values.length !== 4 || !values.every(value => Number.isFinite(value) && Math.abs(value) <= 1e9) || !userRaycastSVGViewport(attrs.viewBox, 1, 1)) invalid()
        node.viewBox = Object.freeze(values) as unknown as readonly [number, number, number, number]
      }
      node.aspect = aspect(attrs.preserveAspectRatio)
    } else if (kind === 'image') {
      node.aspect = aspect(attrs.preserveAspectRatio)
      const image = userRaycastMenuImageData(attrs.href ?? attrs['xlink:href'], 4096)
      if (image) node.image = Object.freeze(image)
    }
    if (kind === 'use') node.link = resolve((attrs.href ?? attrs['xlink:href'])?.slice(1) ?? '', graphics)
    if (kind === 'linearGradient' || kind === 'radialGradient') {
      node.units = units(attrs.gradientUnits, 'objectBoundingBox')
      if (attrs.gradientTransform !== undefined) node.gradientTransform = userRaycastSVGTransform(attrs.gradientTransform) ?? invalid()
    }
    if (kind === 'stop') node.offset = userRaycastSVGOpacity(attrs.offset ?? '0') ?? 0
    if (kind === 'clipPath') node.units = units(attrs.clipPathUnits, 'userSpaceOnUse')
    if (kind === 'mask') { node.units = units(attrs.maskUnits, 'objectBoundingBox'); node.contentUnits = units(attrs.maskContentUnits, 'userSpaceOnUse') }
    return Object.freeze(node)
  })
  const model: UserRaycastSVGModel = Object.freeze({ version: 1, nodes: Object.freeze(nodes), work: drawingWork(nodes) })
  // A separate bound on derived data keeps the existing private per-slot decode budget.
  if (Buffer.byteLength(JSON.stringify(model)) > 65536) invalid()
  return model
}
