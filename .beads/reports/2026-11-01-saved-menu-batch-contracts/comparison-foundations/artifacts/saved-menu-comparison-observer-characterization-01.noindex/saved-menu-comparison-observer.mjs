/** Trusted first-party ports only; this module reads no host clock or resources. */
export function createSavedMenuComparisonObserver({ ensureCurrent, performance, setImmediate, clearImmediate }) {
  if (typeof ensureCurrent !== 'function' || performance === null || typeof performance !== 'object' ||
      typeof performance.now !== 'function' || typeof setImmediate !== 'function' || typeof clearImmediate !== 'function') {
    throw new TypeError('Explicit comparison observer ports are required')
  }
  // The body below is reused verbatim from the pinned original roster benchmark.
  const measure = async call => {
    ensureCurrent()
    let active = true
    let previous = performance.now()
    let firstGapMs
    let maxEventLoopGapMs = 0
    let nextTick
    const tick = () => {
      if (!active) return
      const now = performance.now()
      const gap = now - previous
      previous = now
      firstGapMs ??= gap
      maxEventLoopGapMs = Math.max(maxEventLoopGapMs, gap)
      nextTick = setImmediate(tick)
    }
    nextTick = setImmediate(tick)
    const started = performance.now()
    try {
      const result = call()
      const value = result && typeof result.then === 'function' ? await result : result
      ensureCurrent()
      const wallMs = performance.now() - started
      // Keep the gap observer active until at least one tick after a synchronous operation.
      await new Promise(resolve => setImmediate(resolve))
      ensureCurrent()
      active = false
      clearImmediate(nextTick)
      return Object.freeze({ value, wallMs, initialTimerLatenessMs: firstGapMs ?? null, maxEventLoopGapMs })
    } finally {
      active = false
      clearImmediate(nextTick)
    }
  }
  return Object.freeze({ measure })
}
