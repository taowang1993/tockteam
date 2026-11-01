// Deliberately incomplete TDD baseline: the factory is not yet guarded.
export function createGuardedSavedMenuComparison({ createHarness }) {
  let harness, disposed = false
  return Object.freeze({
    async setup() { harness = createHarness({ sample() {}, now() { return 0 }, ensureCurrent() {} }); await harness.setup() },
    async runParity() { return await harness.runParity() },
    async runCase(event) { return await harness.runCase(event) },
    async dispose() { if (!disposed) { if (harness) await harness.dispose(); disposed = true } },
    snapshot: () => ({ disposed, failed: false, resources: [] }),
  })
}
