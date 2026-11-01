// Trusted first-party case ports; this loop makes no timing, cleanup or gain claim.
const comparators = ['current-node', 'batched-node', 'batched-native-four']

export async function runSavedMenuComparisonCases({ runCase, onCase }) {
  if (typeof runCase !== 'function' || typeof onCase !== 'function') throw new TypeError('Comparison case ports are required')
  const rows = []
  for (let round = 0; round < 3; round++) {
    for (let order = 0; order < comparators.length; order++) {
      const comparator = comparators[(round + order) % comparators.length]
      await onCase(Object.freeze({ stage: 'before-case', round, comparator }))
      const value = await runCase(Object.freeze({ round, comparator }))
      rows.push(Object.freeze({ round, comparator, value }))
      await onCase(Object.freeze({ stage: 'after-case', round, comparator }))
    }
  }
  return Object.freeze(rows)
}
