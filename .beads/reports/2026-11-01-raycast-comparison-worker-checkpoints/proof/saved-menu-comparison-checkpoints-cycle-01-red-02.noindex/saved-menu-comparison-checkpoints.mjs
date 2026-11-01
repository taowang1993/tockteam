import { assessSavedMenuComparison } from './saved-menu-comparison-assessment.mjs'

/** Pure reconstruction baseline; producer origin and cleanup remain separate caller obligations. */
export function assessComparisonWorkerCheckpoints({ checkpoints, controls }) {
  const rows = checkpoints.filter(checkpoint => checkpoint.value.stage === 'worker-after-case')
    .map(checkpoint => JSON.parse(checkpoint.value.metadata.rowJson))
  return Object.freeze({ rows: Object.freeze(rows), completedCases: rows.length,
    workerFinished: checkpoints.some(checkpoint => checkpoint.value.stage === 'worker-finished'),
    assessment: assessSavedMenuComparison({ rows, controls }) })
}
