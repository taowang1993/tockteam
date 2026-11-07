// Test-first baseline. The operation runs, but no timing evidence is collected.
export function createRestoreTiming() {
  return {
    start: () => null,
    end: () => {},
    measure: (_kind, operation) => operation(),
    report: outcome => ({
      status: outcome === 'restored' ? 'invalid' : 'before-final',
      fault: outcome === 'restored' ? 'missing-spans' : null,
      publicationStarted: false,
      catalogCalls: 0,
      spans: [],
      timings: null,
    }),
  }
}
