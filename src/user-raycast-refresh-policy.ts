const day = 86_400_000, maximumInterval = 365 * day

/** Manifest metadata only. Invalid declarations never grant automatic execution. */
export function userRaycastRefreshInterval(value: unknown, mode: 'menu-bar' | 'no-view'): number | undefined {
  if (typeof value !== 'string' || value.length > 18 || !/^[1-9]\d*[smhd]$/.test(value)) return
  const units = { s: 1000, m: 60_000, h: 3_600_000, d: day }
  const interval = Number(value.slice(0, -1)) * units[value.at(-1) as keyof typeof units]
  if (!Number.isSafeInteger(interval) || interval > maximumInterval) return
  return Math.max(mode === 'menu-bar' ? 10_000 : 60_000, interval)
}

export function userRaycastRefreshDelay(interval: number, failures: number): number {
  if (!Number.isSafeInteger(interval) || interval <= 0 || interval > maximumInterval || !Number.isInteger(failures) || failures < 0 || failures > 16) throw new Error('Invalid refresh timing')
  return Math.max(interval, Math.min(day, interval * 2 ** failures))
}
