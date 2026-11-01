import { assessSavedMenuComparison } from './saved-menu-comparison-assessment.mjs'

/** Pure reconstruction baseline; producer origin and cleanup remain separate caller obligations. */
export function assessComparisonWorkerCheckpoints({ checkpoints, controls }) {
  let beforeCase = false
  for (const checkpoint of checkpoints) {
    const stage = checkpoint.value.stage
    if (stage === 'worker-before-case') {
      if (beforeCase) throw new TypeError('A worker case is already pending')
      beforeCase = true
    } else if (stage === 'worker-after-case') {
      if (!beforeCase) throw new TypeError('Worker case requires its before checkpoint')
      beforeCase = false
    } else if (stage === 'worker-finished' && beforeCase) {
      throw new TypeError('A worker case remains pending')
    }
  }
  const rows = checkpoints.filter(checkpoint => checkpoint.value.stage === 'worker-after-case')
    .map(checkpoint => JSON.parse(checkpoint.value.metadata.rowJson))
  return Object.freeze({ rows: Object.freeze(rows), completedCases: rows.length,
    workerFinished: checkpoints.some(checkpoint => checkpoint.value.stage === 'worker-finished'),
    assessment: assessSavedMenuComparison({ rows, controls }) })
}
