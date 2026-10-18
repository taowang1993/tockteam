import { createHash } from 'node:crypto'
import type { UserRaycastMenuCommand } from './user-raycast-command-owner.ts'
import type { UserRaycastInstall } from './user-raycast-install.ts'
import { UserRaycastCommandLaunchError } from './user-raycast-launch.ts'
import type { UserRaycastSavedMenu } from './user-raycast-menu-state.ts'
import { userRaycastRefreshDelay } from './user-raycast-refresh-policy.ts'

type Command = Readonly<{ id: string; install: UserRaycastInstall; saved: UserRaycastSavedMenu }>
type Entry = Command & { key: string; interval: number; phase: number; due: number }
type Flight = { entry: Entry; controller: AbortController; pending: Promise<void> }
const sameLaunch = (left: UserRaycastSavedMenu, right: UserRaycastSavedMenu) => left.command === right.command && left.digest === right.digest && JSON.stringify(left.launch) === JSON.stringify(right.launch)
const cancelled = (error: unknown) => error instanceof UserRaycastCommandLaunchError && error.code === 'cancelled'

/** One Desktop timer over explicitly activated generic menus; the existing Owner is the only runtime lane. */
export class UserRaycastMenuRefreshScheduler {
  private readonly options: Readonly<{
    commands: () => readonly Command[]
    blocked: () => boolean
    run: (install: UserRaycastInstall, saved: UserRaycastSavedMenu, signal: AbortSignal, started: () => void) => Promise<void>
    onError?: (error: unknown) => void
    now?: () => number
    setTimer?: (callback: () => void, delay: number) => unknown
    clearTimer?: (timer: unknown) => void
  }>
  private entries = new Map<string, Entry>()
  private timer: { token: unknown } | undefined
  private flight: Flight | undefined
  private active = false
  constructor(options: UserRaycastMenuRefreshScheduler['options']) { this.options = options }
  private now(): number {
    const now = (this.options.now ?? Date.now)()
    if (!Number.isSafeInteger(now) || now < 0 || now > 8_640_000_000_000_000) throw new Error('Refresh clock is unavailable')
    return now
  }
  private report(error: unknown): void { try { this.options.onError?.(error) } catch { /* A diagnostic cannot restart work or escape a timer callback. */ } }
  private clear(): void {
    if (!this.timer) return
    if (this.options.clearTimer) this.options.clearTimer(this.timer.token); else clearTimeout(this.timer.token as ReturnType<typeof setTimeout>)
    this.timer = undefined
  }
  private arm(at?: number): void {
    this.clear()
    if (!this.active || this.flight || !this.entries.size) return
    const due = at ?? Math.min(...[...this.entries.values()].map(entry => entry.due))
    const delay = Math.min(2_147_483_647, Math.max(1, due - this.now()))
    this.timer = { token: (this.options.setTimer ?? setTimeout)(() => {
      this.timer = undefined
      try { this.wake(due) } catch (error) { this.report(error); this.active = false; this.entries.clear() }
    }, delay) }
  }
  /** Explicit startup/management reconciliation. Discovery alone never creates an activation. */
  sync(): void { this.active = true; this.reconcile() }
  private reconcile(): void {
    if (!this.active) return
    try {
      const commands = this.options.commands()
      if (commands.length > 64) throw new Error('Too many active menu refreshes')
      const now = this.now(), next = new Map<string, Entry>()
      for (const command of commands) {
        try {
          const { install, saved, id } = command
          const actual = install.menuRecords().find(record => sameLaunch(record, saved))
          if (!actual) continue
          const prepared = install.prepareCommandLaunch(saved.command, saved.launch, saved.digest)
          if (prepared.candidate.mode !== 'menu-bar' || prepared.candidate.extensionId === 'color-picker' || prepared.interval === undefined) continue
          const key = JSON.stringify([id, saved.digest, saved.command]), previous = this.entries.get(key)
          if (next.has(key)) throw new Error('Duplicate menu refresh identity')
          if (previous && previous.install.sameInstallation(install) && sameLaunch(previous.saved, actual) && JSON.stringify(previous.saved.refresh) === JSON.stringify(actual.refresh)) {
            next.set(key, { ...previous, saved: actual }); continue
          }
          const phase = 1 + createHash('sha256').update(key).digest().readUInt32BE(0) % 1000
          const anchor = Math.min(now, actual.refresh?.lastRun ?? now)
          next.set(key, { ...command, saved: actual, key, interval: prepared.interval, phase,
            due: anchor + userRaycastRefreshDelay(prepared.interval, actual.refresh?.failures ?? 0) + phase })
        } catch (error) { this.report(error) }
      }
      this.entries = next
      if (this.flight) {
        const current = next.get(this.flight.entry.key)
        if (!current || !current.install.sameInstallation(this.flight.entry.install) || !sameLaunch(current.saved, this.flight.entry.saved)) this.flight.controller.abort()
      }
      this.arm()
    } catch (error) {
      this.clear(); this.entries.clear(); this.flight?.controller.abort(); this.report(error)
    }
  }
  /** Returns a completion writer bound to this actual run's activation and start timestamp. */
  recordRun(target: UserRaycastMenuCommand): ((error?: unknown) => void) | undefined {
    if (!this.active) return
    this.reconcile()
    const entry = [...this.entries.values()].find(entry => entry.install.sameInstallation(target.install) && sameLaunch(entry.saved, target))
    if (!entry) return
    const lastRun = this.now(), priorFailures = entry.saved.refresh?.failures ?? 0
    entry.install.updateMenuRefresh(entry.saved.command, entry.saved.digest, entry.saved.launch, { lastRun, failures: priorFailures,
      ...(entry.saved.refresh?.lastError ? { lastError: entry.saved.refresh.lastError } : {}) })
    this.reconcile()
    let finished = false
    return error => {
      if (finished) return
      finished = true
      try {
        const current = entry.install.menuRecords().find(record => sameLaunch(record, entry.saved))
        if (current?.refresh?.lastRun !== lastRun || cancelled(error)) return
        entry.install.updateMenuRefresh(current.command, current.digest, current.launch, { lastRun,
          failures: error === undefined ? 0 : Math.min(16, priorFailures + 1),
          ...(error === undefined ? {} : { lastError: 'The menu refresh failed. Try again later.' }) })
      } finally { this.reconcile() }
    }
  }
  private wake(expected: number): void {
    if (!this.active || this.flight) return
    this.reconcile()
    this.clear()
    if (!this.entries.size) return
    const now = this.now()
    if (this.options.blocked()) { this.arm(now + 1000); return }
    // Sleep/wake and a delayed event loop coalesce missed periods into one phased run per command.
    if (now - expected > 1000) {
      for (const entry of this.entries.values()) if (entry.due <= now) entry.due = now + entry.phase
      this.arm(); return
    }
    const entry = [...this.entries.values()].filter(entry => entry.due <= now).sort((left, right) => left.due - right.due || left.key.localeCompare(right.key))[0]
    if (!entry) { this.arm(); return }
    const controller = new AbortController(), flight: Flight = { entry, controller, pending: Promise.resolve() }
    this.flight = flight
    let finish: ((error?: unknown) => void) | undefined
    flight.pending = Promise.resolve().then(() => {
      if (!this.active || controller.signal.aborted || this.options.blocked()) throw new UserRaycastCommandLaunchError('cancelled')
      return this.options.run(entry.install, entry.saved, controller.signal, () => {
        if (!this.active || controller.signal.aborted || this.options.blocked()) throw new UserRaycastCommandLaunchError('cancelled')
        const current = entry.install.menuRecords().find(record => sameLaunch(record, entry.saved))
        if (!current || JSON.stringify(current.refresh) !== JSON.stringify(entry.saved.refresh)) throw new UserRaycastCommandLaunchError('cancelled')
        finish = this.recordRun({ install: entry.install, command: entry.saved.command, digest: entry.saved.digest, launch: entry.saved.launch })
        if (!finish) throw new UserRaycastCommandLaunchError('cancelled')
      })
    }).then(() => finish?.(), error => { finish?.(error); if (!cancelled(error)) this.report(error) }).catch(error => this.report(error)).finally(() => {
      if (this.flight !== flight) return
      this.flight = undefined
      this.reconcile()
      const current = this.entries.get(entry.key)
      if (current && current.due <= this.now()) current.due = this.now() + userRaycastRefreshDelay(current.interval, current.saved.refresh?.failures ?? 0) + current.phase
      this.arm()
    })
  }
  async stop(): Promise<void> {
    this.active = false; this.clear(); this.entries.clear()
    const flight = this.flight
    flight?.controller.abort()
    await flight?.pending
  }
}
