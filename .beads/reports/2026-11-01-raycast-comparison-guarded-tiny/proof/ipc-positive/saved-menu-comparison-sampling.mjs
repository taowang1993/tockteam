import { types } from 'node:util'
import { createSnapshotPromiseObserver } from './saved-menu-snapshot-port-promises.mjs'

const synchronous = value => typeof value === 'function' && !types.isAsyncFunction(value)
const idsOf = (value, maximum) => {
  if (types.isProxy(value) || !Array.isArray(value) || value.length < 1 || value.length > maximum) throw new TypeError('Dense bounded IDs are required')
  const ids = []
  for (let index = 0; index < value.length; index++) {
    const item = Object.getOwnPropertyDescriptor(value, String(index))
    if (!item || !Object.hasOwn(item, 'value') || typeof item.value !== 'string' || !item.value) throw new TypeError('Own string IDs are required')
    ids.push(item.value)
  }
  if (new Set(ids).size !== ids.length) throw new TypeError('Unique IDs are required')
  return ids
}

/** Trusted first-party ports only. Kernel spans are comparator-specific diagnostics, not comparable wall times. */
export function createSavedMenuComparisonSampler({ comparator, ids, sample, now }) {
  if (!['current-node', 'batched-node', 'batched-native-four'].includes(comparator) || !synchronous(sample) || !synchronous(now)) {
    throw new TypeError('Explicit synchronous comparison sampling ports are required')
  }
  const expected = idsOf(ids, 64), groupCount = Math.ceil(expected.length / 8)
  const trace = [], kernelMs = [], promises = createSnapshotPromiseObserver()
  let completedIds = 0, completedGroups = 0, reading = false
  let activeBatch, openGroup, firstFailure, failed = false
  const remember = error => { if (!failed) { failed = true; firstFailure = error }; return firstFailure }
  const guard = () => { if (failed) throw firstFailure }
  const callSync = (call, args, cleanup = false) => {
    const wasFailed = failed
    const value = call(...args)
    if (promises.observe(value) !== 'not-a-promise') throw new TypeError('Comparison sampling ports must finish synchronously')
    if (!cleanup || !wasFailed) guard()
    return value
  }
  const emit = (group, stage, cleanup = false) => {
    try {
      if (trace.length >= groupCount * 4) throw new Error('Comparison sampling trace exceeds its bound')
      const event = Object.freeze({ comparator, group, stage })
      trace.push(event)
      if (callSync(sample, [event], cleanup) !== undefined) throw new TypeError('A sampling port must return undefined')
    } catch (error) { throw remember(error) }
  }
  const clock = (cleanup = false) => {
    const value = callSync(now, [], cleanup)
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new TypeError('A clock reading must be a finite nonnegative number')
    return value
  }
  const closeGroup = (cleanup = false) => {
    if (openGroup === undefined) return
    const group = openGroup
    openGroup = undefined
    emit(group, 'after-group', cleanup)
  }
  const cleanupGroup = () => {
    try { closeGroup(true) } catch (error) { remember(error) }
  }
  const kernel = (group, call) => {
    emit(group, 'before-kernel')
    const started = clock()
    let value
    try { value = callSync(call, []) } catch (error) { remember(error) }
    try {
      const ended = clock(true)
      if (ended < started) throw new TypeError('A clock must not move backwards')
      kernelMs.push(ended - started)
    } catch (error) { remember(error) }
    try { emit(group, 'after-kernel', true) } catch (error) { remember(error) }
    guard()
    return value
  }
  const runRead = call => {
    guard()
    if (reading) throw remember(new TypeError('Final snapshot reads cannot reenter'))
    reading = true
    try {
      const value = call()
      guard()
      return value
    } catch (error) { remember(error); cleanupGroup(); throw firstFailure }
    finally { activeBatch = undefined; reading = false }
  }
  const currentSnapshot = (id, read) => runRead(() => {
    if (comparator !== 'current-node' || completedIds >= expected.length || id !== expected[completedIds] || !synchronous(read)) throw new TypeError('Unexpected current snapshot')
    const group = Math.floor(completedIds / 8)
    if (completedIds % 8 === 0) { openGroup = group; emit(group, 'before-group') }
    const last = (completedIds + 1) % 8 === 0 || completedIds + 1 === expected.length
    const result = last ? kernel(group, () => read(id)) : callSync(read, [id])
    guard()
    completedIds++
    if (last) { closeGroup(); completedGroups++ }
    return result
  })
  const batchSnapshots = (batch, read) => runRead(() => {
    if (comparator === 'current-node' || !synchronous(read)) throw new TypeError('Unexpected snapshot batch')
    const values = idsOf(batch, 8)
    if (values.length !== Math.min(8, expected.length - completedIds) || values.some((id, index) => id !== expected[completedIds + index])) throw new TypeError('Unexpected snapshot batch order')
    const group = Math.floor(completedIds / 8)
    activeBatch = { group, size: values.length, hashes: 0, reading: false }
    openGroup = group
    emit(group, 'before-group')
    activeBatch.reading = true
    let result
    try { result = callSync(read, [batch]) } finally { activeBatch.reading = false }
    if (activeBatch.hashes !== 1) throw new Error('A final batch requires one hash operation')
    closeGroup()
    completedIds += values.length
    completedGroups++
    return result
  })
  return Object.freeze({
    currentSnapshot,
    batchSnapshots,
    hashBatch: (jobs, hash) => {
      guard()
      try {
        if (!activeBatch?.reading || activeBatch.hashes || !synchronous(hash) || types.isProxy(jobs) || !Array.isArray(jobs) || jobs.length !== activeBatch.size) throw new TypeError('Unexpected final hash operation')
        for (let index = 0; index < jobs.length; index++) {
          const slot = Object.getOwnPropertyDescriptor(jobs, String(index))
          if (!slot || !Object.hasOwn(slot, 'value')) throw new TypeError('Hash jobs must be dense own data')
        }
        activeBatch.hashes++
        return kernel(activeBatch.group, () => hash(jobs))
      } catch (error) { throw remember(error) }
    },
    assertComplete() {
      guard()
      if (reading || activeBatch || openGroup !== undefined || completedIds !== expected.length || completedGroups !== groupCount || kernelMs.length !== groupCount || trace.length !== groupCount * 4) {
        throw remember(new Error('Final snapshot sampling is incomplete'))
      }
    },
    snapshot: () => Object.freeze({ comparator, expectedIds: expected.length, completedIds, completedGroups,
      kernelCalls: kernelMs.length, trace: Object.freeze([...trace]), kernelMs: Object.freeze([...kernelMs]), failed }),
    portRejection: promises.snapshot,
  })
}
