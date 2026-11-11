/** Trusted first-party ports only; this module reads no host clock or resources. */
export function createSavedMenuComparisonObserver({
  ensureCurrent, performance, setImmediate, clearImmediate, setTimeout, clearTimeout, sampleMs = 8,
}) {
  if (typeof ensureCurrent !== 'function' || performance === null || typeof performance !== 'object' ||
      typeof performance.now !== 'function' || typeof setImmediate !== 'function' || typeof clearImmediate !== 'function' ||
      typeof setTimeout !== 'function' || typeof clearTimeout !== 'function' ||
      !Number.isFinite(sampleMs) || sampleMs < 1 || sampleMs > 16) {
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
    let initialImmediate
    let finalImmediate
    let nextTimer
    const sample = () => {
      if (!active) return
      const now = performance.now()
      const gap = now - previous
      firstGapMs ??= gap
      if (maximumGap === null || gap > maxEventLoopGapMs) {
        maxEventLoopGapMs = gap
        maximumGap = Object.freeze({ startMs: previous, endMs: now })
      }
      previous = now
    }
    const scheduleTimer = () => {
      if (active) nextTimer = setTimeout(() => {
        sample()
        scheduleTimer()
      }, sampleMs)
    }
    initialImmediate = setImmediate(() => {
      sample()
      scheduleTimer()
    })
    const started = performance.now()
    try {
      const result = call()
      const value = result && typeof result.then === 'function' ? await result : result
      ensureCurrent()
      const wallMs = performance.now() - started
      // Keep the observer active through a real next-Main-turn final observation.
      await new Promise(resolve => {
        finalImmediate = setImmediate(() => {
          sample()
          resolve()
        })
      })
      ensureCurrent()
      active = false
      clearImmediate(initialImmediate)
      clearImmediate(finalImmediate)
      clearTimeout(nextTimer)
      return Object.freeze({ value, wallMs, initialTimerLatenessMs: firstGapMs ?? null, maxEventLoopGapMs, maximumGap })
    } finally {
      active = false
      clearImmediate(initialImmediate)
      clearImmediate(finalImmediate)
      clearTimeout(nextTimer)
    }
  }
  return Object.freeze({ measure })
}
