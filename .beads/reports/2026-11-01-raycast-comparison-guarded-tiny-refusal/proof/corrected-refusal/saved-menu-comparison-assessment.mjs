import { types } from 'node:util'

const controlsFields = ['matrixFinished', 'sourceIntegrity', 'fixtureIntegrity', 'resourcesPassed', 'actorsStopped', 'fixtureRemoved', 'resultSaved']
const rowFields = ['round', 'comparator', 'wallMs', 'maxEventLoopGapMs', 'restoredButtons', 'closedControllers', 'runtimeCalls', 'nativeCallMs']
const comparators = ['current-node', 'batched-node', 'batched-native-four']
const invalid = () => { throw new TypeError('Expected bounded own-data comparison records') }

function ownRecord(value, fields) {
  if (value === null || typeof value !== 'object' || types.isProxy(value)) invalid()
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== null && prototype !== Object.prototype) invalid()
  const keys = Reflect.ownKeys(value)
  if (keys.length !== fields.length || keys.some(key => typeof key !== 'string' || !fields.includes(key))) invalid()
  const copy = Object.create(null)
  for (const key of fields) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) invalid()
    copy[key] = descriptor.value
  }
  return copy
}

function denseArray(value, maximum) {
  if (value === null || typeof value !== 'object' || types.isProxy(value) || !Array.isArray(value)) invalid()
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== null && prototype !== Array.prototype) invalid()
  const descriptor = Object.getOwnPropertyDescriptor(value, 'length')
  if (!descriptor || !Object.hasOwn(descriptor, 'value')) invalid()
  const length = descriptor.value
  if (!Number.isSafeInteger(length) || length < 0 || length > maximum) invalid()
  if (Reflect.ownKeys(value).length !== length + 1) invalid()
  const copy = []
  for (let index = 0; index < length; index++) {
    const item = Object.getOwnPropertyDescriptor(value, String(index))
    if (!item || !Object.hasOwn(item, 'value')) invalid()
    copy.push(item.value)
  }
  return copy
}

const time = value => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) invalid()
  return value
}
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

/** Pure saved-row assessment. Its claims require separately authenticated producer and cleanup evidence. */
export function assessSavedMenuComparison(value) {
  const input = ownRecord(value, ['rows', 'controls'])
  const controls = ownRecord(input.controls, controlsFields)
  for (const key of controlsFields) if (typeof controls[key] !== 'boolean') invalid()
  const rows = denseArray(input.rows, 9).map((value, index) => {
    const row = ownRecord(value, rowFields), round = Math.floor(index / 3), order = index % 3
    if (row.round !== round || row.comparator !== comparators[(round + order) % 3]) invalid()
    if (row.restoredButtons !== 64 || row.closedControllers !== 64 || row.runtimeCalls !== 0) invalid()
    const nativeCallMs = denseArray(row.nativeCallMs, 8).map(time)
    if (nativeCallMs.length !== (row.comparator === 'batched-native-four' ? 8 : 0)) invalid()
    return { round, comparator: row.comparator, wallMs: time(row.wallMs), maxEventLoopGapMs: time(row.maxEventLoopGapMs), nativeCallMs }
  })
  if (rows.length !== 9 || controlsFields.some(key => controls[key] !== true)) return Object.freeze({ evaluated: false, materialGain: null })
  const current = rows.filter(row => row.comparator === 'current-node')
  const native = rows.filter(row => row.comparator === 'batched-native-four')
  const allPairsImprove = native.every(row => row.wallMs < current[row.round].wallMs && row.maxEventLoopGapMs < current[row.round].maxEventLoopGapMs)
  const nativeCallsWithinLimit = native.every(row => row.nativeCallMs.every(milliseconds => milliseconds <= 50))
  return Object.freeze({
    evaluated: true,
    materialGain: median(native.map(row => row.maxEventLoopGapMs)) <= 0.8 * median(current.map(row => row.maxEventLoopGapMs))
      && median(native.map(row => row.wallMs)) <= 0.9 * median(current.map(row => row.wallMs))
      && allPairsImprove && nativeCallsWithinLimit,
  })
}
