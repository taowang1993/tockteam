import { planAsarEntrySpan } from './launcher-package-asar-entry-span-01.mjs'

const own = (value, key) => Object.hasOwn(value, key)
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
  && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
const integer = value => Number.isSafeInteger(value) && value >= 0 && !Object.is(value, -0)
function invalid(reason) { throw new TypeError('Invalid ASAR entry rows: ' + reason) }
function fields(value, allowed, required = []) {
  if (!record(value) || Reflect.ownKeys(value).some(key => typeof key !== 'string' || !allowed.includes(key))
    || required.some(key => !own(value, key))) invalid('node fields')
}
function boundedText(value) {
  if (typeof value !== 'string' || Buffer.byteLength(value) < 1 || Buffer.byteLength(value) > 4096
    || Buffer.from(value).toString('utf8') !== value) invalid('bounded UTF8 text')
  return value
}
function component(value) {
  boundedText(value)
  if (value === '.' || value === '..' || /[\/\\\u0000-\u001f\u007f]/.test(value)) invalid('virtual path component')
  return value
}
function target(value) { boundedText(value); for (const part of value.split('/')) component(part); return value }
function flag(value, key) {
  if (own(value, key) && typeof value[key] !== 'boolean') invalid('boolean metadata flag')
  return own(value, key) && value[key] === true
}

// Metadata only: no member reads, link following, integrity or source-provenance verification.
export function collectAsarEntryRows(input) {
  fields(input, ['header', 'archiveBytes', 'headerSize'], ['header', 'archiveBytes', 'headerSize'])
  const { header, archiveBytes, headerSize } = input
  if (!integer(archiveBytes) || !integer(headerSize) || headerSize < 12 || headerSize > 0xffffffff
    || headerSize % 4 !== 0 || 8n + BigInt(headerSize) > BigInt(archiveBytes)) invalid('archive or header size')
  fields(header, ['files'], ['files'])
  const rows = [], seen = new WeakSet(), stack = [{ node: header, path: '', depth: 0, root: true }]
  const counts = { directories: 0, files: 0, links: 0, packedFiles: 0, unpackedFiles: 0 }
  let nodes = 0, serializedBytes = 2
  function append(row) {
    const bytes = Buffer.byteLength(JSON.stringify(row)), next = serializedBytes + bytes + (rows.length ? 1 : 0)
    if (next > 65536) invalid('serialized row array limit')
    rows.push(Object.freeze(row)); serializedBytes = next
    if (row.kind === 'directory') counts.directories++
    else if (row.kind === 'link') counts.links++
    else { counts.files++; counts[row.unpacked ? 'unpackedFiles' : 'packedFiles']++ }
  }
  while (stack.length) {
    const { node, path, depth, root } = stack.pop()
    if (++nodes > 4096 || depth > 64 || !record(node) || seen.has(node)) invalid('node limit, shape or alias')
    seen.add(node)
    if (root || own(node, 'files')) {
      fields(node, root ? ['files'] : ['files', 'unpacked'], ['files'])
      if (!record(node.files) || seen.has(node.files)) invalid('files map or alias')
      seen.add(node.files)
      if (!root) append({ path, kind: 'directory', unpacked: flag(node, 'unpacked') })
      const names = Reflect.ownKeys(node.files)
      if (nodes + stack.length + names.length > 4096) invalid('node limit')
      for (const name of names) {
        component(name)
        const childPath = path ? path + '/' + name : name
        boundedText(childPath)
        if (depth + 1 > 64) invalid('entry depth limit')
        stack.push({ node: node.files[name], path: childPath, depth: depth + 1, root: false })
      }
    } else if (own(node, 'link')) {
      fields(node, ['link', 'unpacked'], ['link'])
      append({ path, kind: 'link', unpacked: flag(node, 'unpacked'), target: target(node.link) })
    } else {
      const unpacked = flag(node, 'unpacked')
      fields(node, unpacked ? ['size', 'unpacked', 'executable', 'integrity'] : ['size', 'offset', 'unpacked', 'executable', 'integrity'],
        unpacked ? ['size', 'unpacked'] : ['size', 'offset'])
      if (!integer(node.size) || (own(node, 'integrity') && !record(node.integrity))) invalid('file size or integrity metadata shape')
      const executable = flag(node, 'executable')
      const span = unpacked ? null : planAsarEntrySpan({ archiveBytes, headerSize, entry: { size: node.size, offset: node.offset },
        mode: node.size <= 65536 ? 'retained' : 'streamed-hash' })
      append({ path, kind: 'file', unpacked, size: node.size, offset: unpacked ? null : node.offset, executable,
        integrityDeclared: own(node, 'integrity'), span })
    }
  }
  rows.sort((left, right) => left.path < right.path ? -1 : left.path > right.path ? 1 : 0)
  return Object.freeze({ entries: Object.freeze(rows), counts: Object.freeze(counts), serializedBytes })
}
