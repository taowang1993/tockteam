/** Trusted first-party composition; no addon, fixture, host clock or resource reads. */
export function createSavedMenuComparisonHarness(options) {
  return Object.freeze({
    async runParity() { return undefined },
    async runCase() { return undefined },
    snapshot: () => Object.freeze({ parityComplete: false, timedCases: 0, failed: false }),
    dispose() {},
  })
}
