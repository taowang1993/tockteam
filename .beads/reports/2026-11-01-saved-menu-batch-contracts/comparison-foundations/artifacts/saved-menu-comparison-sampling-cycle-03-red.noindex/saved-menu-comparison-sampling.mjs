/** Trusted first-party synchronous ports for the private comparison only. */
export function createSavedMenuComparisonSampler({ comparator, ids, sample, now }) {
  if (!['current-node', 'batched-node', 'batched-native-four'].includes(comparator) ||
      !Array.isArray(ids) || ids.length < 1 || ids.length > 64 || new Set(ids).size !== ids.length ||
      ids.some(id => typeof id !== 'string' || !id) || typeof sample !== 'function' || typeof now !== 'function') {
    throw new TypeError('Explicit comparison sampling ports and unique IDs are required')
  }
  const expected = [...ids]
  let completedIds = 0, completedGroups = 0
  const trace = [], kernelMs = []
  let activeBatch, openGroup, firstFailure, failed = false
  const remember = error => { if (!failed) { failed = true; firstFailure = error }; return firstFailure }
  const guard = () => { if (failed) throw firstFailure }
  const emit = (group, stage) => {
    const event = Object.freeze({ comparator, group, stage })
    trace.push(event)
    try { sample(event) } catch (error) { throw remember(error) }
  }
  const closeGroup = () => {
    if (openGroup === undefined) return
    const group = openGroup
    openGroup = undefined
    emit(group, 'after-group')
  }
  const cleanupGroup = () => {
    try { closeGroup() } catch (error) { remember(error) }
  }
  const kernel = (group, call) => {
    emit(group, 'before-kernel')
    const started = now()
    let value
    try { value = call() } catch (error) { remember(error) }
    try { kernelMs.push(now() - started) } catch (error) { remember(error) }
    try { emit(group, 'after-kernel') } catch (error) { remember(error) }
    guard()
    return value
  }
  const currentSnapshot = (id, read) => {
    guard()
    try {
      if (comparator !== 'current-node' || id !== expected[completedIds] || typeof read !== 'function') throw new TypeError('Unexpected current snapshot')
      const group = Math.floor(completedIds / 8)
      if (completedIds % 8 === 0) { openGroup = group; emit(group, 'before-group') }
      const last = (completedIds + 1) % 8 === 0 || completedIds + 1 === expected.length
      const result = last ? kernel(group, () => read(id)) : read(id)
      guard()
      completedIds++
      if (last) { closeGroup(); completedGroups++ }
      return result
    } catch (error) { remember(error); cleanupGroup(); throw firstFailure }
  }
  const batchSnapshots = (batch, read) => {
    guard()
    try {
      if (comparator === 'current-node' || typeof read !== 'function' || !Array.isArray(batch) ||
          batch.length !== Math.min(8, expected.length - completedIds) || !batch.length ||
          batch.some((id, index) => id !== expected[completedIds + index]) || activeBatch) throw new TypeError('Unexpected snapshot batch')
      const group = Math.floor(completedIds / 8)
      activeBatch = { group, size: batch.length, hashes: 0 }
      openGroup = group
      emit(group, 'before-group')
      const result = read(batch)
      guard()
      if (activeBatch.hashes !== 1) throw new Error('A final batch requires one hash operation')
      closeGroup()
      completedIds += batch.length
      completedGroups++
      return result
    } catch (error) { remember(error); cleanupGroup(); throw firstFailure }
    finally { activeBatch = undefined }
  }
  return Object.freeze({
    currentSnapshot,
    batchSnapshots,
    hashBatch: (jobs, hash) => {
      guard()
      try {
        if (!activeBatch || activeBatch.hashes || !Array.isArray(jobs) || jobs.length !== activeBatch.size || typeof hash !== 'function') throw new TypeError('Unexpected final hash operation')
        activeBatch.hashes++
        return kernel(activeBatch.group, () => hash(jobs))
      } catch (error) { throw remember(error) }
    },
    assertComplete() {
      guard()
      if (completedIds !== expected.length || kernelMs.length !== Math.ceil(expected.length / 8) || trace.length !== kernelMs.length * 4) throw new Error('Final snapshot sampling is incomplete')
    },
    snapshot: () => Object.freeze({ comparator, expectedIds: expected.length, completedIds, completedGroups,
      kernelCalls: kernelMs.length, trace: Object.freeze([...trace]), kernelMs: Object.freeze([...kernelMs]), failed }),
  })
}
