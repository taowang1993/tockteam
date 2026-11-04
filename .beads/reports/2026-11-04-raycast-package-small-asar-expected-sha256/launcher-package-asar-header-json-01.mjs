const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
  && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
const integer = value => Number.isSafeInteger(value) && value >= 0 && !Object.is(value, -0)
function invalid(reason) { throw new TypeError('Invalid ASAR header JSON: ' + reason) }

// Strict small-header encoding only; entry and source policies are separate.
export function decodeAsarHeaderJson(input) {
  if (!record(input) || !Object.hasOwn(input, 'content')) invalid('request fields')
  const proposed = input.content
  if (!Buffer.isBuffer(proposed) || proposed.length < 2 || proposed.length > 65536
    || (typeof SharedArrayBuffer === 'function' && proposed.buffer instanceof SharedArrayBuffer)) invalid('bounded nonshared bytes')
  const content = Buffer.from(proposed)
  let text
  try { text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(content) }
  catch { invalid('UTF8 encoding') }
  let quoted = false, escaped = false, depth = 0, containers = 0
  for (let index = 0; index < text.length; index++) {
    const c = text[index]
    if (quoted) {
      if (escaped) { escaped = false; continue }
      if (c === '\\') escaped = true
      else if (c === '"') quoted = false
      continue
    }
    if (c === '"') quoted = true
    else if (c === '{' || c === '[') {
      depth++; containers++
      if (depth > 64 || containers > 4096) invalid('preparse nesting or container limit')
    } else if (c === '}' || c === ']') { depth--; if (depth < 0) invalid('unbalanced frame') }
  }
  if (quoted || escaped || depth !== 0) invalid('unbalanced text')
  let header
  try { header = JSON.parse(text) } catch { invalid('JSON syntax') }
  if (JSON.stringify(header) !== text) invalid('canonical JSON encoding')
  if (!record(header) || Object.keys(header).length !== 1 || !Object.hasOwn(header, 'files') || !record(header.files)) invalid('files root')

  // This post-parse walk bounds the accepted graph, not peak parser allocation.
  const stack = [header]
  let edges = 0
  while (stack.length) {
    const value = stack.pop(), keys = Object.keys(value)
    edges += keys.length
    if (edges > 8192) invalid('accepted graph entry limit')
    for (const key of keys) {
      const child = value[key]
      if (typeof child === 'number' && !integer(child)) invalid('numeric value')
      if (child !== null && typeof child === 'object') stack.push(child)
    }
    Object.freeze(value)
  }
  return Object.freeze({ header, jsonBytes: content.length })
}
