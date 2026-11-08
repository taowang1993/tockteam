/**
 * Observe a fixed post-publication window using only caller-owned clock, turn,
 * delay, CPU, and currentness ports. CPU counters are absolute microseconds.
 */
export async function observeSavedMenuLiveWindow({
  publishedAt,
  now,
  nextTurn,
  delay,
  sampleCpu,
  ensureCurrent,
  durationMs = 500,
  stepMs = 8,
}) {
  if (!Number.isFinite(publishedAt)) throw new TypeError('Publication time must be finite')
  if (![now, nextTurn, delay, sampleCpu, ensureCurrent].every(port => typeof port === 'function')) {
    throw new TypeError('Explicit live-window sampler ports are required')
  }
  if (!Number.isFinite(durationMs) || durationMs <= 0) throw new TypeError('Window duration must be finite and positive')
  if (!Number.isFinite(stepMs) || stepMs < 1) throw new TypeError('Window step must be finite and at least 1 ms')
  const deadline = publishedAt + durationMs
  if (!Number.isFinite(deadline)) throw new TypeError('Window deadline must be finite')

  const callbackLimit = Math.min(4096, Math.max(2, Math.ceil(durationMs) + 2))
  let callbackCount = 0
  const assertCurrent = () => {
    const current = ensureCurrent()
    if (current !== undefined && current !== true) throw new Error('Saved-menu live-window owner is no longer current')
  }
  const cpuSample = () => {
    const sample = sampleCpu()
    if (!sample || typeof sample !== 'object' || Array.isArray(sample)
      || !Number.isSafeInteger(sample.user) || sample.user < 0
      || !Number.isSafeInteger(sample.system) || sample.system < 0) {
      throw new TypeError('CPU sample must contain nonnegative safe-integer user and system microseconds')
    }
    return { user: sample.user, system: sample.system }
  }
  const cpuDeltaMs = (before, after) => {
    const user = after.user - before.user, system = after.system - before.system
    if (!Number.isSafeInteger(user) || !Number.isSafeInteger(system) || user < 0 || system < 0
      || !Number.isSafeInteger(user + system)) throw new Error('CPU counters moved backward or exceeded their safe range')
    return (user + system) / 1000
  }
  const clockSample = previous => {
    const value = now()
    if (!Number.isFinite(value)) throw new TypeError('Sampler clock must return a finite value')
    if (value < previous) throw new Error('Sampler clock moved backward')
    const relative = value - publishedAt
    if (!Number.isFinite(relative) || relative < 0) throw new Error('Sampler clock moved backward before publication')
    return { value, relative }
  }
  const gapBetween = (startMs, endMs) => ({ startMs, endMs, durationMs: endMs - startMs })
  const keepLongest = (previous, next) => previous === null || next.durationMs > previous.durationMs ? next : previous

  assertCurrent()
  const startClock = clockSample(publishedAt)
  const startCpu = cpuSample()
  let lastClock = startClock.value, lastRelative = startClock.relative, lastCpu = startCpu
  let maxPostPublicationGap = gapBetween(0, startClock.relative)

  // Preserve the caller's first Main-thread turn as the first asynchronous sample.
  if (callbackCount >= callbackLimit) throw new Error('Live-window callback cap was exceeded')
  await nextTurn()
  callbackCount++
  assertCurrent()
  const firstClock = clockSample(lastClock)
  const firstCpu = cpuSample()
  const firstTickCpuMs = cpuDeltaMs(lastCpu, firstCpu)
  // The first callback gap begins at publication, even though CPU starts at
  // the synchronous sampler read immediately after publication.
  const firstGap = gapBetween(0, firstClock.relative)
  maxPostPublicationGap = keepLongest(maxPostPublicationGap, firstGap)
  let maxLaterGap = null
  let windowElapsedMs = firstClock.relative
  let windowCpuMs = cpuDeltaMs(startCpu, firstCpu)
  lastClock = firstClock.value
  lastRelative = firstClock.relative
  lastCpu = firstCpu

  while (lastClock < deadline) {
    if (callbackCount >= callbackLimit) throw new Error('Live-window callback cap was exceeded')
    const remainingMs = deadline - lastClock
    const requestedDelayMs = Math.min(stepMs, Math.max(1, remainingMs))
    await delay(requestedDelayMs)
    callbackCount++
    assertCurrent()
    const nextClock = clockSample(lastClock)
    const nextCpu = cpuSample()
    cpuDeltaMs(lastCpu, nextCpu)
    const gap = gapBetween(lastRelative, nextClock.relative)
    maxPostPublicationGap = keepLongest(maxPostPublicationGap, gap)
    maxLaterGap = keepLongest(maxLaterGap, gap)
    windowElapsedMs = nextClock.relative
    windowCpuMs = cpuDeltaMs(startCpu, nextCpu)
    lastClock = nextClock.value
    lastRelative = nextClock.relative
    lastCpu = nextCpu
  }

  return {
    durationMs,
    stepMs,
    firstTickMs: firstClock.relative,
    firstTickCpuMs,
    windowElapsedMs,
    windowCpuMs,
    callbackCount,
    maxPostPublicationGap,
    maxLaterGap,
  }
}
