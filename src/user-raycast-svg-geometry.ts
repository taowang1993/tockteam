export type UserRaycastSVGMatrix = readonly [number, number, number, number, number, number]

const identity: UserRaycastSVGMatrix = Object.freeze([1, 0, 0, 1, 0, 0])
const bounded = (n: number): boolean => Number.isFinite(n) && Math.abs(n) <= 1e9
const space = /[\t\n\r ]/
const numeric = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y

/** View-box mapping only; callers retain the viewport rectangle for overflow clipping. */
export function userRaycastSVGViewport(viewBox: string | undefined, width: number, height: number, aspect = 'xMidYMid meet'): UserRaycastSVGMatrix | undefined {
  if (![width, height].every(n => Number.isFinite(n) && n > 0 && n <= 4096) || width * height > 8 * 1024 * 1024) return
  if (aspect.length > 4096) return
  const alignment = /^(?:defer[\t\n\r ]+)?(none|x(?:Min|Mid|Max)Y(?:Min|Mid|Max))(?:[\t\n\r ]+(meet|slice))?$/.exec(aspect.replace(/^[\t\n\r ]+|[\t\n\r ]+$/g, ''))
  if (!alignment) return
  if (viewBox === undefined) return identity
  if (viewBox.length > 4096) return
  const box = numbers(viewBox, 4)
  if (!box || box.length !== 4) return
  const [x, y, w, h] = box as [number, number, number, number]
  if (w <= 0 || h <= 0 || w > 4096 || h > 4096 || w * h > 8 * 1024 * 1024) return
  let sx = width / w, sy = height / h, dx = 0, dy = 0
  if (alignment[1] !== 'none') {
    sx = sy = alignment[2] === 'slice' ? Math.max(sx, sy) : Math.min(sx, sy)
    const fraction = (part: string): number => part === 'Min' ? 0 : part === 'Mid' ? .5 : 1
    dx = (width - sx * w) * fraction(alignment[1]!.slice(1, 4))
    dy = (height - sy * h) * fraction(alignment[1]!.slice(5, 8))
  }
  return multiplyUserRaycastSVGMatrix(identity, [sx, 0, 0, sy, dx - x * sx, dy - y * sy])
}

function numbers(source: string, limit: number): number[] | undefined {
  const result: number[] = []
  let at = 0
  while (at < source.length && space.test(source[at]!)) at++
  while (at < source.length) {
    numeric.lastIndex = at
    const match = numeric.exec(source)
    if (!match || result.length === limit) return
    const value = Number(match[0]); if (!bounded(value)) return
    result.push(value); at = numeric.lastIndex
    const end = at
    while (at < source.length && space.test(source[at]!)) at++
    if (at === source.length) break
    if (source[at] === ',') { at++; while (at < source.length && space.test(source[at]!)) at++; if (at === source.length) return }
    else if (at === end) return
  }
  return result
}

/** Compose in SVG order: the right-hand transform acts on points first. */
export function multiplyUserRaycastSVGMatrix(a: UserRaycastSVGMatrix, b: UserRaycastSVGMatrix): UserRaycastSVGMatrix | undefined {
  const value = [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]
  return value.every(bounded) ? Object.freeze(value.map(n => n === 0 ? 0 : n)) as unknown as UserRaycastSVGMatrix : undefined
}

/** Transform attributes only; CSS expressions, resources and unbounded products are never forwarded. */
export function userRaycastSVGTransform(source: string): UserRaycastSVGMatrix | undefined {
  if (typeof source !== 'string' || source.length > 4096) return
  let at = 0, count = 0, result = identity
  while (at < source.length && space.test(source[at]!)) at++
  while (at < source.length) {
    const match = /^(matrix|translate|scale|rotate|skewX|skewY)[\t\n\r ]*\(([^()]*)\)/.exec(source.slice(at))
    if (!match || ++count > 256) return
    const values = numbers(match[2]!, 6)
    if (!values) return
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = values
    let next: UserRaycastSVGMatrix
    switch (match[1]) {
      case 'matrix': if (values.length !== 6) return; next = [a, b, c, d, e, f]; break
      case 'translate': if (values.length < 1 || values.length > 2) return; next = [1, 0, 0, 1, a, b]; break
      case 'scale': if (values.length < 1 || values.length > 2) return; next = [a, 0, 0, values.length === 1 ? a : b, 0, 0]; break
      case 'rotate': {
        if (values.length !== 1 && values.length !== 3) return
        const angle = a % 360 * Math.PI / 180, cos = Math.cos(angle), sin = Math.sin(angle)
        next = [cos, sin, -sin, cos, b - cos * b + sin * c, c - sin * b - cos * c]; break
      }
      default: {
        if (values.length !== 1) return
        const tangent = Math.tan(a % 360 * Math.PI / 180)
        next = match[1] === 'skewX' ? [1, 0, tangent, 1, 0, 0] : [1, tangent, 0, 1, 0, 0]; break
      }
    }
    const product = multiplyUserRaycastSVGMatrix(result, next)
    if (!product) return
    result = product; at += match[0].length
    while (at < source.length && space.test(source[at]!)) at++
    if (source[at] === ',') { at++; while (at < source.length && space.test(source[at]!)) at++; if (at === source.length) return }
  }
  return result
}
