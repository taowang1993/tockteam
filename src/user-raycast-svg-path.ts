/** Absolute, bounded drawing commands: move, line, cubic Bézier and close. */
export type UserRaycastSVGPathCommand = readonly [0 | 1, number, number] | readonly [2, number, number, number, number, number, number] | readonly [3]
export type UserRaycastSVGPath = readonly UserRaycastSVGPathCommand[]

const number = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y
const finite = (value: number): boolean => Number.isFinite(value) && Math.abs(value) <= 1e9
const whitespace = (value: string): boolean => /[\t\n\r ]/.test(value)

// SVG endpoint-to-center conversion, split into at most four quarter-ellipse cubics.
// https://www.w3.org/TR/SVG/implnote.html#ArcConversionEndpointToCenter
function arc(x: number, y: number, rx: number, ry: number, rotation: number, large: number, sweep: number, endX: number, endY: number): UserRaycastSVGPathCommand[] | undefined {
  if (x === endX && y === endY) return []
  rx = Math.abs(rx); ry = Math.abs(ry)
  if (!rx || !ry) return [[1, endX, endY]]
  const phi = rotation % 360 * Math.PI / 180, cos = Math.cos(phi), sin = Math.sin(phi)
  const dx = (x - endX) / 2, dy = (y - endY) / 2, px = cos * dx + sin * dy, py = -sin * dx + cos * dy
  const scale = Math.hypot(px / rx, py / ry)
  if (!Number.isFinite(scale)) return
  if (scale > 1) { rx *= scale; ry *= scale }
  const nx = px / rx, ny = py / ry, norm = nx * nx + ny * ny
  if (norm === 0) return [[1, endX, endY]] // Below representable curvature at these coordinates.
  const factor = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (1 - norm) / norm))
  const localX = factor * rx * ny, localY = -factor * ry * nx
  const centerX = cos * localX - sin * localY + (x + endX) / 2, centerY = sin * localX + cos * localY + (y + endY) / 2
  const ux = (px - localX) / rx, uy = (py - localY) / ry, vx = (-px - localX) / rx, vy = (-py - localY) / ry
  let theta = Math.atan2(uy, ux), delta = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
  if (sweep && delta < 0) delta += 2 * Math.PI
  if (!sweep && delta > 0) delta -= 2 * Math.PI
  const count = Math.ceil(Math.abs(delta) / (Math.PI / 2)), step = delta / count, alpha = 4 / 3 * Math.tan(step / 4)
  const point = (t: number): [number, number] => [centerX + rx * cos * Math.cos(t) - ry * sin * Math.sin(t), centerY + rx * sin * Math.cos(t) + ry * cos * Math.sin(t)]
  const derivative = (t: number): [number, number] => [-rx * cos * Math.sin(t) - ry * sin * Math.cos(t), -rx * sin * Math.sin(t) + ry * cos * Math.cos(t)]
  const result: UserRaycastSVGPathCommand[] = []
  for (let i = 0; i < count; i++) {
    const next = theta + step, from = i === 0 ? [x, y] : point(theta), to = i === count - 1 ? [endX, endY] : point(next)
    const a = derivative(theta), b = derivative(next)
    result.push([2, from[0]! + alpha * a[0], from[1]! + alpha * a[1], to[0]! - alpha * b[0], to[1]! - alpha * b[1], to[0]!, to[1]!])
    theta = next
  }
  return result.every(command => command.every(finite)) ? result : undefined
}

/** Invalid geometry omits optional artwork rather than reaching the native drawing API. */
export function userRaycastSVGPath(source: string): UserRaycastSVGPath | undefined {
  if (typeof source !== 'string' || source.length > 4096) return
  let at = 0, x = 0, y = 0, startX = 0, startY = 0, command = '', previous = '', cx = 0, cy = 0, qx = 0, qy = 0
  const commands: UserRaycastSVGPathCommand[] = []
  const space = (): void => { while (at < source.length && whitespace(source[at]!)) at++ }
  const read = (comma: boolean, flag = false): number | undefined => {
    space()
    if (source[at] === ',') { if (!comma) return; at++; space() }
    if (flag) { const value = source[at]; if (value !== '0' && value !== '1') return; at++; return Number(value) }
    number.lastIndex = at
    const match = number.exec(source)
    if (!match) return
    at = number.lastIndex
    const value = Number(match[0])
    return finite(value) ? value : undefined
  }
  space()
  if (!source.slice(at).trim() || source.slice(at).trim() === 'none') return Object.freeze(commands)
  while (at < source.length) {
    space()
    if (at === source.length) break
    const explicit = /[a-zA-Z]/.test(source[at]!)
    if (explicit) command = source[at++]!
    if (!/^[mMlLhHvVcCsSqQtTaAzZ]$/.test(command) || commands.length === 0 && command.toLowerCase() !== 'm') return
    const kind = command.toLowerCase(), relative = command === kind
    if (kind === 'z') {
      commands.push([3]); x = startX; y = startY; command = ''; previous = kind; continue
    }
    const count = kind === 'h' || kind === 'v' ? 1 : kind === 'c' ? 6 : kind === 's' || kind === 'q' ? 4 : kind === 'a' ? 7 : 2
    const values: number[] = []
    for (let i = 0; i < count; i++) { const value = read(i > 0 || !explicit, kind === 'a' && (i === 3 || i === 4)); if (value === undefined) return; values.push(value) }
    const a = values[0]!, b = values[1]!
    const px = (i: number): number => values[i]! + (relative ? x : 0)
    const py = (i: number): number => values[i]! + (relative ? y : 0)
    if (kind === 'h' || kind === 'v') {
      if (kind === 'h') x = relative ? x + a : a
      else y = relative ? y + a : a
      commands.push([1, x, y])
    } else if (kind === 'a') {
      const endX = px(5), endY = py(6)
      if (!finite(endX) || !finite(endY)) return
      const segments = arc(x, y, a, b, values[2]!, values[3]!, values[4]!, endX, endY)
      if (!segments) return
      commands.push(...segments); x = endX; y = endY
    } else if (kind === 'c' || kind === 's') {
      const smooth = kind === 's', reflect = previous === 'c' || previous === 's'
      const firstX = smooth ? reflect ? 2 * x - cx : x : px(0)
      const firstY = smooth ? reflect ? 2 * y - cy : y : py(1)
      cx = px(smooth ? 0 : 2); cy = py(smooth ? 1 : 3)
      const endX = px(smooth ? 2 : 4), endY = py(smooth ? 3 : 5)
      commands.push([2, firstX, firstY, cx, cy, endX, endY]); x = endX; y = endY
    } else if (kind === 'q' || kind === 't') {
      const smooth = kind === 't', reflect = previous === 'q' || previous === 't'
      qx = smooth ? reflect ? 2 * x - qx : x : px(0)
      qy = smooth ? reflect ? 2 * y - qy : y : py(1)
      const endX = px(smooth ? 0 : 2), endY = py(smooth ? 1 : 3)
      commands.push([2, x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), endX + 2 / 3 * (qx - endX), endY + 2 / 3 * (qy - endY), endX, endY])
      x = endX; y = endY
    } else {
      x = relative ? x + a : a; y = relative ? y + b : b
      commands.push([kind === 'm' ? 0 : 1, x, y])
      if (kind === 'm') { startX = x; startY = y; command = relative ? 'l' : 'L' }
    }
    previous = kind
    if (!commands.at(-1)!.every(finite) || commands.length > 4096) return
  }
  return Object.freeze(commands.map(value => Object.freeze(value)))
}
