import { runSavedMenuComparisonCases } from './saved-menu-comparison-dispatch.mjs'

// Trusted harness row and progress-client ports; no actor or cleanup authority.
export async function runComparisonWorkerEvidence({ expectedButtons, runParity, runCase, request }) {
  await runParity()
  let row
  await runSavedMenuComparisonCases({
    async runCase(value) { row = await runCase(value) },
    async onCase({ stage, round, comparator }) {
      await request(stage, Object.freeze(stage === 'after-case'
        ? { round, comparator, rowJson: JSON.stringify(row) } : { round, comparator }))
    },
  })
  await request('finished', Object.freeze({ completedCases: 9 }))
  return Object.freeze({ completedCases: 9, workerFinished: true })
}
