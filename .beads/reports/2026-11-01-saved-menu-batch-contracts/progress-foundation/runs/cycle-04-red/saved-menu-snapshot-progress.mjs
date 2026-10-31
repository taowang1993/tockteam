import { types } from 'node:util'

function ownData(value) {
  if (!value || typeof value !== 'object' || types.isProxy(value)) throw new TypeError('Checkpoint requires plain own-data records')
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== null && prototype !== Object.prototype) throw new TypeError('Checkpoint requires plain own-data records')
  const descriptors = Object.getOwnPropertyDescriptors(value)
  const copy = Object.create(null)
  for (const key of Reflect.ownKeys(descriptors)) {
    const field = descriptors[key]
    if (typeof key !== 'string' || !Object.hasOwn(field, 'value')) throw new TypeError('Checkpoint requires plain own-data records')
    copy[key] = field.value
  }
  return copy
}

/** Pure encoding only; the caller owns exclusive writes and directory custody. */
export function encodeSnapshotCheckpoint(input) {
  const record = ownData(input)
  if (Object.keys(record).sort().join(',') !== 'metadata,ownerSha256,sequence,stage') throw new TypeError('Invalid checkpoint fields')
  const { sequence, stage, ownerSha256 } = record
  if (!Number.isSafeInteger(sequence) || sequence < 0 || sequence >= 128) throw new TypeError('Checkpoint sequence exceeds its bound')
  if (typeof stage !== 'string' || !/^[a-z0-9-]{1,80}$/u.test(stage)) throw new TypeError('Invalid checkpoint stage')
  if (typeof ownerSha256 !== 'string' || !/^[0-9a-f]{64}$/u.test(ownerSha256)) throw new TypeError('Invalid checkpoint owner digest')
  const metadata = ownData(record.metadata)
  if (Object.keys(metadata).length > 48) throw new TypeError('Checkpoint scalar metadata exceeds its field bound')
  for (const [key, value] of Object.entries(metadata)) {
    const scalar = value === null || typeof value === 'boolean' ||
      typeof value === 'string' && Buffer.byteLength(value) <= 4096 ||
      typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER
    if (!/^[A-Za-z][A-Za-z0-9]{0,63}$/u.test(key) || !scalar) throw new TypeError('Checkpoint requires bounded scalar metadata')
  }
  const bytes = Buffer.from(JSON.stringify({ schemaVersion: 1, sequence, stage, ownerSha256, metadata }, null, 2) + '\n')
  if (bytes.length > 512 * 1024) throw new TypeError('Checkpoint exceeds 512 KiB')
  return bytes
}
