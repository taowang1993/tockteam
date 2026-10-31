export const SNAPSHOT_DEADLINE_LIMITS = Object.freeze({ setupMilliseconds: 45 * 60 * 1000, overallMilliseconds: 60 * 60 * 1000 })
const validClock = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER

/** Work admission only. Cleanup must still run outside this guard after refusal. */
export function createSnapshotDeadlines({ now }) {
  if (typeof now !== 'function') throw new TypeError('A monotonic clock port is required')
  const startedAt = now()
  if (!validClock(startedAt)) throw new TypeError('Invalid initial clock reading')
  let phase = 'setup', lastNow = startedAt, failure
  const observation = (stage, current, passed, issues) => Object.freeze({ stage, phase, startedAt,
    observedNow: current, elapsedMs: current === null ? null : current - startedAt,
    setupBudgetMs: SNAPSHOT_DEADLINE_LIMITS.setupMilliseconds, overallBudgetMs: SNAPSHOT_DEADLINE_LIMITS.overallMilliseconds, passed, issues })
  let last = observation('begin-setup', startedAt, true, '')
  const refuse = (stage, current, code, issues, cause) => {
    last = observation(stage, current, false, issues)
    failure = new Error(issues, { cause })
    failure.code = code;failure.record = last
    throw failure
  }
  const assertLive = () => { if (failure) throw new Error('Snapshot deadline guard is failed', { cause: failure }) }
  const check = stage => {
    assertLive()
    if (typeof stage !== 'string' || !/^[a-z0-9-]{1,80}$/u.test(stage)) throw new TypeError('Invalid deadline stage')
    let current
    try { current = now() } catch (error) { refuse(stage, null, 'SNAPSHOT_CLOCK_INVALID', 'Snapshot clock read failed', error) }
    if (!validClock(current)) refuse(stage, null, 'SNAPSHOT_CLOCK_INVALID', 'Snapshot clock reading is invalid')
    if (current < lastNow) refuse(stage, current, 'SNAPSHOT_CLOCK_INVALID', 'Snapshot clock moved backwards')
    const elapsed = current - startedAt
    if (elapsed >= SNAPSHOT_DEADLINE_LIMITS.overallMilliseconds || phase === 'setup' && elapsed >= SNAPSHOT_DEADLINE_LIMITS.setupMilliseconds) {
      refuse(stage, current, 'SNAPSHOT_DEADLINE_EXCEEDED', 'Snapshot work deadline exceeded')
    }
    lastNow = current
    last = observation(stage, current, true, '')
    return last
  }
  return Object.freeze({ check, lastObservation: () => last,
    completeSetup() {
      assertLive()
      if (phase !== 'setup') throw new Error('Snapshot setup already completed')
      const result = check('setup-complete')
      phase = 'comparison'
      return result
    },
  })
}
