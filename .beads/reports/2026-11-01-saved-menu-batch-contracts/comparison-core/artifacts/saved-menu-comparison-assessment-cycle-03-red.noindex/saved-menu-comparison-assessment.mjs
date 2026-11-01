// Initial private research assessment; this is not an execution or launch authority.
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

export function assessSavedMenuComparison({ rows, controls }) {
  if (rows.length !== 9) return Object.freeze({ evaluated: false, materialGain: null })
  const required = ['matrixFinished', 'sourceIntegrity', 'fixtureIntegrity', 'resourcesPassed', 'actorsStopped', 'fixtureRemoved', 'resultSaved']
  if (required.some(key => controls?.[key] !== true)) return Object.freeze({ evaluated: false, materialGain: null })
  const current = rows.filter(row => row.comparator === 'current-node')
  const native = rows.filter(row => row.comparator === 'batched-native-four')
  return Object.freeze({
    evaluated: true,
    materialGain: median(native.map(row => row.maxEventLoopGapMs)) <= 0.8 * median(current.map(row => row.maxEventLoopGapMs))
      && median(native.map(row => row.wallMs)) <= 0.9 * median(current.map(row => row.wallMs)),
  })
}
