import { types } from 'node:util'

const identityFields = ['phase', 'childPid', 'parentPid', 'ownerSha256', 'rootDev', 'rootIno', 'rootUid']

function ownRecord(value, fields) {
  if (!value || typeof value !== 'object' || types.isProxy(value)) throw new TypeError('Require an own custody record')
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) throw new TypeError('Require a plain custody record')
  const descriptors = Object.getOwnPropertyDescriptors(value), keys = Reflect.ownKeys(descriptors)
  if (keys.length !== fields.length || keys.some(key => !fields.includes(key))) throw new TypeError('Invalid custody fields')
  const result = Object.create(null)
  for (const field of fields) {
    const descriptor = descriptors[field]
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) throw new TypeError('Require own custody data values')
    result[field] = descriptor.value
  }
  return result
}

function validIdentity(value) {
  if (!['success', 'failure', 'hold'].includes(value.phase)) return false
  if (!Number.isSafeInteger(value.childPid) || value.childPid <= 1 || !Number.isSafeInteger(value.parentPid) || value.parentPid <= 1 || value.childPid === value.parentPid) return false
  if (typeof value.ownerSha256 !== 'string' || !/^[0-9a-f]{64}$/u.test(value.ownerSha256)) return false
  for (const field of ['rootDev', 'rootIno', 'rootUid']) {
    const scalar = value[field]
    if (typeof scalar !== 'string' || !/^(?:0|[1-9][0-9]{0,19})$/u.test(scalar) || BigInt(scalar) > 18446744073709551615n) return false
  }
  return true
}

/** Pure envelope validation only. The caller supplies actual current identities; no PID authority. */
export function validateSnapshotCustodyRelease(message, expected) {
  const actual = ownRecord(message, ['type', ...identityFields]), original = ownRecord(expected, identityFields)
  if (actual.type !== 'captured' || !validIdentity(actual) || !validIdentity(original)) throw new TypeError('Invalid custody identity')
  for (const field of identityFields) if (actual[field] !== original[field]) throw new TypeError(`Custody ${field} does not match`)
  return Object.freeze({ ...actual })
}
