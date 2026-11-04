import { createHash } from 'node:crypto'
import { constants, openSync, closeSync, readSync, fstatSync, lstatSync, realpathSync } from 'node:fs'
import { isAbsolute, normalize } from 'node:path'

const CHUNK = 65536
const MAX_SPAN = 8388608
const MAX_SAFE = Number.MAX_SAFE_INTEGER
const KEYS = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
  && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
const own = (value, key) => Object.hasOwn(value, key)
const integer = value => Number.isSafeInteger(value) && value >= 0 && !Object.is(value, -0)
const hex = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const full = stat => Object.fromEntries(KEYS.map(key => [key, String(stat[key])]))
function inputError(reason) {
  const error = new TypeError('Invalid pinned span read: ' + reason)
  error.code = 'ERR_PINNED_SPAN_INPUT'
  throw error
}
function ioError(code, reason) {
  const error = new Error('Pinned span read failed: ' + reason)
  error.code = code
  return error
}
function unsigned(value, max) {
  return typeof value === 'string' && /^(?:0|[1-9][0-9]{0,31})$/.test(value) && BigInt(value) <= max
}
function timestamp(value) {
  return typeof value === 'string' && /^(?:0|-?[1-9][0-9]{0,31})$/.test(value)
}

// Inputs are caller-authenticated normalized records. Parent/owner binding is trusted caller code.
export function readPinnedFileSpan(input) {
  if (!record(input) || !['sourcePin', 'range', 'byteBudget', 'guardSource'].every(key => own(input, key))) inputError('request fields')
  const original = input.sourcePin, proposed = input.range, budget = input.byteBudget, guard = input.guardSource
  if (!record(original) || !['path', 'bytes', 'identity'].every(key => own(original, key))) inputError('source pin')
  if (typeof original.path !== 'string' || Buffer.byteLength(original.path) > 4096 || original.path.includes('\0')
    || !isAbsolute(original.path) || normalize(original.path) !== original.path
    || Buffer.from(original.path).toString('utf8') !== original.path) inputError('absolute normalized source path')
  if (!integer(original.bytes) || !record(original.identity) || !KEYS.every(key => own(original.identity, key))) inputError('source identity')
  const identity = Object.fromEntries(KEYS.map(key => [key, original.identity[key]]))
  if (!unsigned(identity.dev, 0xffffffffffffffffn) || !unsigned(identity.ino, 0xffffffffffffffffn)
    || !unsigned(identity.uid, 0xffffffffn) || !unsigned(identity.mode, 0xffffffffn)
    || !unsigned(identity.size, BigInt(MAX_SAFE)) || identity.size !== String(original.bytes)
    || !timestamp(identity.mtimeNs) || !timestamp(identity.ctimeNs)
    || typeof process.getuid !== 'function' || identity.uid !== String(process.getuid())) inputError('canonical identity fields')
  const modeBits = BigInt(identity.mode)
  if ((modeBits & 0o170000n) !== 0o100000n || (modeBits & 0o022n) !== 0n) inputError('source file mode')
  if (own(original, 'sha256') && !hex(original.sha256)) inputError('source digest metadata')
  if (typeof guard !== 'function') inputError('trusted synchronous source guard')
  if (!record(proposed) || !['start', 'endExclusive', 'bytes', 'mode', 'chunkBytes'].every(key => own(proposed, key))) inputError('range fields')
  if (![proposed.start, proposed.endExclusive, proposed.bytes].every(integer)
    || proposed.chunkBytes !== CHUNK || (proposed.mode !== 'retained' && proposed.mode !== 'streamed-hash')) inputError('range counters or mode')
  if (!integer(budget) || budget > MAX_SPAN || proposed.bytes > budget || proposed.bytes > MAX_SPAN) inputError('per-call byte budget')
  if (proposed.mode === 'retained' && proposed.bytes > CHUNK) inputError('retained byte limit')
  if (BigInt(proposed.start) > BigInt(proposed.endExclusive)
    || BigInt(proposed.endExclusive) - BigInt(proposed.start) !== BigInt(proposed.bytes)
    || BigInt(proposed.endExclusive) > BigInt(original.bytes)) inputError('range outside source')
  const expected = own(input, 'expectedSpanSha256') ? input.expectedSpanSha256 : undefined
  if (expected !== undefined && !hex(expected)) inputError('expected span digest')
  for (const flag of ['O_NOFOLLOW', 'O_NONBLOCK']) if (!Number.isInteger(constants[flag])) inputError('required open flags unavailable')

  // Copy before any callback; the caller's original records cannot alter this request afterward.
  const source = Object.freeze({ path: original.path, bytes: original.bytes,
    ...(own(original, 'sha256') ? { sha256: original.sha256 } : {}), identity: Object.freeze(identity) })
  const range = Object.freeze({ start: proposed.start, endExclusive: proposed.endExclusive, bytes: proposed.bytes,
    mode: proposed.mode, chunkBytes: CHUNK })
  const buffer = Buffer.alloc(range.mode === 'retained' ? range.bytes : CHUNK)
  const digest = createHash('sha256'), errors = []
  let fd, readBytes = 0, readCalls = 0, guardCalls = 0, closed = false
  function statGuard(stat) {
    if (!stat.isFile() || stat.isSymbolicLink() || stat.uid !== BigInt(source.identity.uid)
      || stat.nlink !== 1n || (stat.mode & 0o022n) !== 0n) throw ioError('ERR_PINNED_SPAN_TYPE', 'expected an owned regular file with one link and safe permissions')
    const actual = full(stat)
    for (const key of KEYS) if (actual[key] !== source.identity[key]) throw ioError('ERR_PINNED_SPAN_IDENTITY', 'source identity changed')
  }
  function pathGuard() {
    guardCalls++
    const result = guard()
    if (result !== undefined && result !== true) throw ioError('ERR_PINNED_SPAN_GUARD', 'source guard must synchronously return true or undefined')
    statGuard(lstatSync(source.path, { bigint: true }))
    if (realpathSync(source.path) !== source.path) throw ioError('ERR_PINNED_SPAN_PATH', 'source path is not canonical')
  }
  function descriptorGuard() { statGuard(fstatSync(fd, { bigint: true })) }
  try {
    pathGuard()
    fd = openSync(source.path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    descriptorGuard(); pathGuard()
    while (readBytes < range.bytes) {
      descriptorGuard(); pathGuard()
      const wanted = Math.min(CHUNK, range.bytes - readBytes)
      const destinationOffset = range.mode === 'retained' ? readBytes : 0
      const position = Number(BigInt(range.start) + BigInt(readBytes))
      const count = readSync(fd, buffer, destinationOffset, wanted, position)
      if (!Number.isSafeInteger(count) || count < 0 || count > wanted) throw ioError('ERR_PINNED_SPAN_READ', 'invalid read count')
      if (count === 0) throw ioError('ERR_PINNED_SPAN_EOF', 'source ended before the requested span')
      digest.update(buffer.subarray(destinationOffset, destinationOffset + count))
      readBytes += count; readCalls++
    }
    descriptorGuard(); pathGuard()
  } catch (error) { errors.push(error) }
  finally {
    if (fd !== undefined) {
      try { closeSync(fd); closed = true } catch (error) { errors.push(error) }
      fd = undefined
    }
  }
  if (errors.length === 0) try { pathGuard() } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Pinned span read and close failed', { cause: errors[0] })
  const sha256 = digest.digest('hex')
  if (expected !== undefined && sha256 !== expected) throw ioError('ERR_PINNED_SPAN_DIGEST', 'requested span digest mismatch')
  return Object.freeze({ bytes: readBytes, sha256, content: range.mode === 'retained' ? buffer : null,
    sourceClosed: closed, sourceIdentityMatched: true, expectedSpanDigestMatched: expected === undefined ? null : true,
    sourcePinDigestVerifiedByThisRead: false, range, readCalls, guardCalls })
}
