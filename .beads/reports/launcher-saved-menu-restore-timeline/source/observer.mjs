/** Trusted first-party ports only; this module reads no host clock or resources. */
export function createSavedMenuComparisonObserver({ ensureCurrent, performance, setImmediate, clearImmediate }) {
  if (typeof ensureCurrent !== 'function' || performance === null || typeof performance !== 'object' ||
      typeof performance.now !== 'function' || typeof setImmediate !== 'function' || typeof clearImmediate !== 'function') {
    throw new TypeError('Explicit comparison observer ports are required')
  }
  // Preserve the sampling order and retain the endpoints of the largest measured gap.
  const measure = async call => {
    ensureCurrent()
    let active = true
    let previous = performance.now()
    let firstGapMs
    let maxEventLoopGapMs = 0
    let maximumGap = null
    let nextTick
    const tick = () => {
      if (!active) return
      const now = performance.now()
      const gap = now - previous
      firstGapMs ??= gap
      if (maximumGap === null || gap > maxEventLoopGapMs) {
        maxEventLoopGapMs = gap
        maximumGap = Object.freeze({ startMs: previous, endMs: now })
      }
      previous = now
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
      return Object.freeze({ value, wallMs, initialTimerLatenessMs: firstGapMs ?? null, maxEventLoopGapMs, maximumGap })
    } finally {
      active = false
      clearImmediate(nextTick)
    }
  }
  return Object.freeze({ measure })
}
