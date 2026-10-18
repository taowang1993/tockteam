type Clock = Readonly<{ now: () => number; setTimer: (callback: () => void, delay: number) => ReturnType<typeof setTimeout>; clearTimer: (timer: ReturnType<typeof setTimeout>) => void }>

/** Preserve the 15s import budget, with at most 60s total pause for owned questions. */
export function createUserRaycastReadinessDeadline(expire: () => void, clock: Clock = { now: () => performance.now(), setTimer: setTimeout, clearTimer: clearTimeout }) {
  let activeRemaining = 15_000, questionRemaining = 60_000, holds = 0, previous = clock.now(), stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const update = (): void => {
    const now = clock.now(), elapsed = Math.max(0, now - previous)
    previous = now
    const paused = holds > 0 ? Math.min(elapsed, questionRemaining) : 0
    questionRemaining -= paused; activeRemaining -= elapsed - paused
  }
  const schedule = (): void => {
    if (timer !== undefined) clock.clearTimer(timer)
    if (stopped) return
    if (activeRemaining <= 0) { stopped = true; expire(); return }
    const delay = activeRemaining + (holds > 0 ? questionRemaining : 0)
    const next = clock.setTimer(() => { if (!stopped && timer === next) { update(); schedule() } }, delay)
    timer = next
  }
  schedule()
  return {
    begin: (): void => { if (!stopped) { update(); holds++; schedule() } },
    end: (): void => { if (!stopped) { update(); if (holds > 0) holds--; schedule() } },
    stop: (): void => { stopped = true; if (timer !== undefined) clock.clearTimer(timer) },
  }
}
