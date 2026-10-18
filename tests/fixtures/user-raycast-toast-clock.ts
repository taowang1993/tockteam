import assert from 'node:assert/strict'

export function toastClock() {
  let current = 0, sequence = 0
  const timers: Array<{ id: number; callback: () => void; delay: number; due: number; cleared: boolean; fired: boolean }> = []
  const clock = {
    now: () => current,
    setTimer(callback: () => void, delay: number): number { const timer = { id: ++sequence, callback, delay, due: current + delay, cleared: false, fired: false }; timers.push(timer); return timer.id },
    clearTimer(id: number): void { const timer = timers.find(value => value.id === id); if (timer) timer.cleared = true },
  }
  return {
    clock, timers,
    pending: () => timers.filter(timer => !timer.cleared && !timer.fired),
    advance(milliseconds: number): void {
      const target = current + milliseconds
      let count = 0
      for (;;) {
        const next = timers.filter(timer => !timer.cleared && !timer.fired && timer.due <= target).sort((a, b) => a.due - b.due || a.id - b.id)[0]
        if (!next) break
        assert.ok(++count <= 1000, 'the UI timer must not spin indefinitely')
        current = next.due; next.fired = true; next.callback()
      }
      current = target
    },
  }
}
