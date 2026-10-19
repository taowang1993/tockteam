/** Preserve original declaration bytes while separating only top-level semicolons. */
export function userRaycastSVGDeclarations(source: string): readonly string[] | undefined {
  if (typeof source !== 'string' || source.length > 4096 || !source.isWellFormed() || source.includes('\\')) return
  const parts: string[] = []
  let start = 0, depth = 0, declarations = 0, quote: string | undefined
  const append = (end: number): boolean => {
    const value = source.slice(start, end)
    if (value.trim() && ++declarations > 256) return false
    parts.push(value); start = end + 1; return true
  }
  for (let i = 0; i < source.length; i++) {
    const char = source[i]!
    if (quote !== undefined) { if (char === quote) quote = undefined; continue }
    if (char === '"' || char === "'") quote = char
    else if (char === '(') { if (++depth > 32) return }
    else if (char === ')') { if (--depth < 0) return }
    else if (char === ';' && depth === 0 && !append(i)) return
  }
  if (quote !== undefined || depth || !append(source.length)) return
  return Object.freeze(parts)
}
