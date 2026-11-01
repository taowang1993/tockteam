/** Trusted first-party synchronous ports for the private comparison only. */
export function createSavedMenuComparisonSampler({ comparator, ids, sample, now }) {
  if (!['current-node', 'batched-node', 'batched-native-four'].includes(comparator) ||
      !Array.isArray(ids) || ids.length < 1 || ids.length > 64 || new Set(ids).size !== ids.length ||
      ids.some(id => typeof id !== 'string' || !id) || typeof sample !== 'function' || typeof now !== 'function') {
    throw new TypeError('Explicit comparison sampling ports and unique IDs are required')
  }
  const expected = [...ids]
  let completedIds = 0, completedGroups = 0
  const currentSnapshot = (id, read) => {
    if (comparator !== 'current-node' || id !== expected[completedIds] || typeof read !== 'function') throw new TypeError('Unexpected current snapshot')
    const result = read(id)
    completedIds++
    if (completedIds % 8 === 0 || completedIds === expected.length) completedGroups++
    return result
  }
  const batchSnapshots = (batch, read) => {
    if (comparator === 'current-node' || typeof read !== 'function' || !Array.isArray(batch) ||
        JSON.stringify(batch) !== JSON.stringify(expected.slice(completedIds, completedIds + 8))) throw new TypeError('Unexpected snapshot batch')
    const result = read(batch)
    completedIds += batch.length
    completedGroups++
    return result
  }
  return Object.freeze({
    currentSnapshot,
    batchSnapshots,
    hashBatch: (jobs, hash) => hash(jobs),
    assertComplete() { if (completedIds !== expected.length) throw new Error('Final snapshot sampling is incomplete') },
    snapshot: () => Object.freeze({ comparator, expectedIds: expected.length, completedIds, completedGroups,
      kernelCalls: 0, trace: Object.freeze([]), kernelMs: Object.freeze([]), failed: false }),
  })
}
