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
  let activeBatch
  const emit = (group, stage) => {
    const event = Object.freeze({ comparator, group, stage })
    trace.push(event)
    sample(event)
  }
  const kernel = (group, call) => {
    emit(group, 'before-kernel')
    const started = now()
    const value = call()
    kernelMs.push(now() - started)
    emit(group, 'after-kernel')
    return value
  }
  const currentSnapshot = (id, read) => {
    if (comparator !== 'current-node' || id !== expected[completedIds] || typeof read !== 'function') throw new TypeError('Unexpected current snapshot')
    const group = Math.floor(completedIds / 8)
    if (completedIds % 8 === 0) emit(group, 'before-group')
    const last = (completedIds + 1) % 8 === 0 || completedIds + 1 === expected.length
    const result = last ? kernel(group, () => read(id)) : read(id)
    completedIds++
    if (last) { emit(group, 'after-group'); completedGroups++ }
    return result
  }
  const batchSnapshots = (batch, read) => {
    if (comparator === 'current-node' || typeof read !== 'function' || !Array.isArray(batch) ||
        batch.length !== Math.min(8, expected.length - completedIds) || !batch.length ||
        batch.some((id, index) => id !== expected[completedIds + index]) || activeBatch) throw new TypeError('Unexpected snapshot batch')
    const group = Math.floor(completedIds / 8)
    activeBatch = { group, size: batch.length, hashes: 0 }
    try {
      emit(group, 'before-group')
      const result = read(batch)
      if (activeBatch.hashes !== 1) throw new Error('A final batch requires one hash operation')
      emit(group, 'after-group')
      completedIds += batch.length
      completedGroups++
      return result
    } finally { activeBatch = undefined }
  }
  return Object.freeze({
    currentSnapshot,
    batchSnapshots,
    hashBatch: (jobs, hash) => {
      if (!activeBatch || activeBatch.hashes || !Array.isArray(jobs) || jobs.length !== activeBatch.size || typeof hash !== 'function') throw new TypeError('Unexpected final hash operation')
      activeBatch.hashes++
      return kernel(activeBatch.group, () => hash(jobs))
    },
    assertComplete() {
      if (completedIds !== expected.length || kernelMs.length !== Math.ceil(expected.length / 8) || trace.length !== kernelMs.length * 4) throw new Error('Final snapshot sampling is incomplete')
    },
    snapshot: () => Object.freeze({ comparator, expectedIds: expected.length, completedIds, completedGroups,
      kernelCalls: kernelMs.length, trace: Object.freeze([...trace]), kernelMs: Object.freeze([...kernelMs]), failed: false }),
  })
}
