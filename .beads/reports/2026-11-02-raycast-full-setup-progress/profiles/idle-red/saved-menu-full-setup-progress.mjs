export function createFullSetupProgressCoalescer({ request }) {
  return Object.freeze({
    observe() {},
    throwIfFailed() {},
    drain: () => Promise.resolve(),
    snapshot: () => Object.freeze({ observations: 0, requestsStarted: 0, requestsCompleted: 0, coalesced: 0, inFlight: false, queued: false, draining: false, drained: false, failed: false }),
  })
}
