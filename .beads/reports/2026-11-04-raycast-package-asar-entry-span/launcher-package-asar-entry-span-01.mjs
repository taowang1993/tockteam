// Callers provide authenticated, normalized JSON records. This plans byte spans only.
const CHUNK_BYTES = 65536
const MAX_SAFE = Number.MAX_SAFE_INTEGER
const invalid = reason => { throw new TypeError('Invalid ASAR entry span: ' + reason) }
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
  && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
const integer = (value, min = 0, max = MAX_SAFE) => Number.isSafeInteger(value)
  && !Object.is(value, -0) && value >= min && value <= max

export function planAsarEntrySpan(input) {
  if (!record(input) || !['archiveBytes', 'headerSize', 'entry', 'mode'].every(key => Object.hasOwn(input, key))) invalid('expected a JSON record')
  const { archiveBytes, headerSize, entry, mode } = input
  if (!integer(archiveBytes) || !integer(headerSize, 8, 0xffffffff)) invalid('archive or header byte count')
  if (mode !== 'retained' && mode !== 'streamed-hash') invalid('read mode')
  if (!record(entry) || !Object.hasOwn(entry, 'offset') || !Object.hasOwn(entry, 'size')) invalid('entry fields')
  if (Object.hasOwn(entry, 'files') || Object.hasOwn(entry, 'link')
    || (Object.hasOwn(entry, 'unpacked') && entry.unpacked !== false)) invalid('expected a packed file entry')
  if (typeof entry.offset !== 'string' || !/^(?:0|[1-9][0-9]{0,15})$/.test(entry.offset)) invalid('canonical decimal offset')
  if (!integer(entry.size)) invalid('entry byte count')
  if (mode === 'retained' && entry.size > CHUNK_BYTES) invalid('retained byte limit')
  const archive = BigInt(archiveBytes)
  const dataStart = 8n + BigInt(headerSize)
  const start = dataStart + BigInt(entry.offset)
  const end = start + BigInt(entry.size)
  if (dataStart > archive || start > archive || end > archive
    || start > BigInt(MAX_SAFE) || end > BigInt(MAX_SAFE)) invalid('span exceeds safe archive bounds')
  return Object.freeze({ start: Number(start), endExclusive: Number(end), bytes: entry.size, mode, chunkBytes: CHUNK_BYTES })
}
