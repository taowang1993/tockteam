import { setTimeout as delay } from 'node:timers/promises'

export function userRaycastRefreshClock(initial = 100_000) {
  let now = initial, peak = 0
  const timers = new Map<unknown, { at: number; run: () => void }>()
  return { timers, peak: () => peak, now: () => now,
    setTimer: (run: () => void, milliseconds: number) => { const key = {}; timers.set(key, { at: now + milliseconds, run }); peak = Math.max(peak, timers.size); return key },
    clearTimer: (key: unknown) => { timers.delete(key) },
    advance: async (milliseconds: number) => { now += milliseconds; for (const [key, timer] of [...timers]) if (timer.at <= now) { timers.delete(key); timer.run() }; await new Promise<void>(resolve => setImmediate(resolve)) },
  }
}

export async function untilUserRaycastRefresh(predicate: () => boolean, label: string): Promise<void> {
  const deadline = Date.now() + 5000
  while (!predicate()) { if (Date.now() >= deadline) throw Error('Refresh observation timed out: ' + label); await delay(20) }
}
