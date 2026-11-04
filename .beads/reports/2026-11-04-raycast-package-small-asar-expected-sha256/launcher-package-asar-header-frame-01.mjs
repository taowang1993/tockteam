const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
  && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
const integer = value => Number.isSafeInteger(value) && value >= 0 && !Object.is(value, -0)
const prefixBytes = value => Buffer.isBuffer(value) && value.length === 8
  && !(typeof SharedArrayBuffer === 'function' && value.buffer instanceof SharedArrayBuffer)
function invalid(reason) { throw new TypeError('Invalid ASAR header frame: ' + reason) }

// Counter geometry only. The caller authenticates the bytes and separately authorizes any read.
export function decodeAsarHeaderFrame(input) {
  if (!record(input) || !['prefix', 'headerPrefix', 'archiveBytes'].every(key => Object.hasOwn(input, key))) invalid('request fields')
  if (!prefixBytes(input.prefix) || !prefixBytes(input.headerPrefix) || !integer(input.archiveBytes)) invalid('prefix bytes or archive size')
  const prefix = Buffer.from(input.prefix), headerPrefix = Buffer.from(input.headerPrefix), archiveBytes = input.archiveBytes
  if (prefix.readUInt32LE(0) !== 4) invalid('size Pickle payload')
  const headerSize = prefix.readUInt32LE(4)
  if (headerSize < 12 || headerSize % 4 !== 0 || 8n + BigInt(headerSize) > BigInt(archiveBytes)) invalid('header size or archive bounds')
  if (headerPrefix.readUInt32LE(0) !== headerSize - 4) invalid('header Pickle payload')
  const jsonBytes = headerPrefix.readInt32LE(4)
  if (jsonBytes < 2) invalid('JSON byte length')
  const paddingBytes = (4 - jsonBytes % 4) % 4
  if (headerSize !== 8 + jsonBytes + paddingBytes) invalid('canonical string alignment')
  return Object.freeze({ headerSize, jsonBytes, paddingBytes, headerStart: 8, jsonStart: 16,
    jsonEndExclusive: 16 + jsonBytes, dataStart: 8 + headerSize })
}
