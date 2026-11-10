import { createHash } from 'node:crypto'
import type { UserRaycastCommandRun, UserRaycastMenuCommand } from './user-raycast-command-owner.ts'
import type { UserRaycastInstall } from './user-raycast-install.ts'
import { UserRaycastCommandLaunchError } from './user-raycast-launch.ts'
import type { UserRaycastSavedMenu } from './user-raycast-menu-state.ts'
import type { UserRaycastNoViewRefresh, UserRaycastNoViewRefreshTarget } from './user-raycast-no-view-refresh.ts'
import { userRaycastRefreshDelay } from './user-raycast-refresh-policy.ts'

type Command = Readonly<{ id: string; install: UserRaycastInstall; saved: UserRaycastSavedMenu; kind?: 'menu' }>
type NoViewCommand = Readonly<{ id: string; install: UserRaycastInstall; saved: UserRaycastNoViewRefresh; kind: 'no-view' }>
export type UserRaycastRefreshCommand = Command | NoViewCommand
type CommandSource = readonly UserRaycastRefreshCommand[] | Generator<readonly UserRaycastRefreshCommand[], void>
type Captured = (Command & { kind: 'menu'; interval: number }) | (NoViewCommand & { kind: 'no-view'; interval: number })
type Entry = Captured & { key: string; phase: number; due: number }
type MenuEntry = Extract<Entry, { kind: 'menu' }>
type OnceEntry = Readonly<{ id: string; install: UserRaycastInstall; target: UserRaycastNoViewRefreshTarget; key: string; interval: number }>
type Flight = { controller: AbortController; pending: Promise<void>; revision?: string; deadline?: number; timedOut?: true }
  & ({ origin: 'scheduled'; entry: Entry } | { origin: 'once'; entry: OnceEntry })
type LaunchIdentity = Pick<UserRaycastSavedMenu, 'command' | 'digest'> & Partial<Pick<UserRaycastSavedMenu, 'launch'>>
const sameLaunch = (left: LaunchIdentity, right: LaunchIdentity) => left.command === right.command && left.digest === right.digest && JSON.stringify(left.launch) === JSON.stringify(right.launch)
const history = (entry: Captured): { lastRun?: number; failures: number } => entry.kind === 'menu' ? entry.saved.refresh ?? { failures: 0 } : entry.saved
const historyIdentity = (entry: Captured): string | undefined => entry.kind === 'menu' ? JSON.stringify(entry.saved.refresh) : entry.saved.revision
const cancelled = (error: unknown) => error instanceof UserRaycastCommandLaunchError && error.code === 'cancelled'

/** One Desktop timer and scheduled flight over opted-in commands; the existing Owner remains the runtime. */
export class UserRaycastMenuRefreshScheduler {
  private readonly options: Readonly<{
    // A targeted read must remain synchronous for actual-start acknowledgement.
    // Roster generators yield one authenticated installation per batch.
    commands: (only?: UserRaycastInstall) => CommandSource
    blocked: () => boolean
    run: (install: UserRaycastInstall, saved: UserRaycastSavedMenu, signal: AbortSignal, started: () => void) => Promise<void>
    runNoView?: (install: UserRaycastInstall, saved: UserRaycastNoViewRefresh, signal: AbortSignal, started: () => void) => Promise<void>
    runNoViewOnce?: (install: UserRaycastInstall, target: UserRaycastNoViewRefreshTarget, signal: AbortSignal, started: () => void) => Promise<void>
    onError?: (error: unknown) => void
    onNoViewChange?: (settled: boolean) => void
    now?: () => number
    setTimer?: (callback: () => void, delay: number) => unknown
    clearTimer?: (timer: unknown) => void
  }>
  private entries = new Map<string, Entry>()
  private timer: { token: unknown } | undefined
  private flight: Flight | undefined
  private active = false
  private generation = 0
  private readonly discoveries = new Set<Promise<boolean>>()
  constructor(options: UserRaycastMenuRefreshScheduler['options']) { this.options = options }
  private now(): number {
    const now = (this.options.now ?? Date.now)()
    if (!Number.isSafeInteger(now) || now < 0 || now > 8_640_000_000_000_000) throw new Error('Refresh clock is unavailable')
    return now
  }
  private report(error: unknown): void { try { this.options.onError?.(error) } catch { /* A diagnostic cannot restart work or escape a timer callback. */ } }
  private notifyNoViewChange(settled = false): void { try { this.options.onNoViewChange?.(settled) } catch (error) { this.report(error) } }
  private clear(): void {
    if (!this.timer) return
    if (this.options.clearTimer) this.options.clearTimer(this.timer.token); else clearTimeout(this.timer.token as ReturnType<typeof setTimeout>)
    this.timer = undefined
  }
  private arm(at?: number): void {
    this.clear()
    if (!this.active || !this.flight && !this.entries.size) return
    const flight = this.flight
    // Generic menu lifetime already belongs to its Owner and may be adopted by a real opening.
    if (flight && (flight.origin === 'scheduled' && flight.entry.kind !== 'no-view' || flight.controller.signal.aborted)) return
    const due = flight ? flight.deadline! : at ?? Math.min(...[...this.entries.values()].map(entry => entry.due))
    const delay = Math.min(2_147_483_647, Math.max(1, due - this.now()))
    this.timer = { token: (this.options.setTimer ?? setTimeout)(() => {
      this.timer = undefined
      try {
        if (flight) {
          if (this.flight === flight) { flight.timedOut = true; flight.controller.abort() }
        } else this.wake(due)
      } catch (error) { this.report(error); this.active = false; this.entries.clear(); this.flight?.controller.abort() }
    }, delay) }
  }
  /** Explicit startup/management reconciliation. Discovery alone never creates an activation. */
  sync(): Promise<void> { this.active = true; return Promise.resolve(this.reconcile()).then(() => {}) }
  private reconcile(only?: UserRaycastInstall): boolean | Promise<boolean> {
    if (!this.active) return false
    const generation = ++this.generation, current = () => this.active && generation === this.generation
    // A no-view flight keeps its deadline while discovery runs.
    if (!this.flight) this.clear()
    const failed = (error: unknown): false => {
      if (current()) { this.clear(); this.entries.clear(); this.flight?.controller.abort(); this.report(error) }
      return false
    }
    try {
      const source = this.options.commands(only), captured: Captured[] = []
      let menuCount = 0, commandCount = 0
      const records = new Map<UserRaycastInstall, ReturnType<UserRaycastInstall['noViewRefreshRecords']> | undefined>()
      const read = (commands: readonly UserRaycastRefreshCommand[]): void => {
        menuCount += commands.filter(command => command.kind !== 'no-view').length
        commandCount += commands.length
        if (menuCount > 64) throw new Error('Too many active menu refreshes')
        if (commandCount > 65 * 128) throw new Error('Too many active command refreshes')
        for (const command of commands) {
          if (only && !only.sameInstallation(command.install)) continue
          try {
            if (command.kind === 'no-view') {
              if (!this.options.runNoView) continue
              const { install, saved, id } = command
              if (!records.has(install)) {
                try { records.set(install, install.noViewRefreshRecords()) }
                catch (error) { records.set(install, undefined); throw error }
              }
              const actual = records.get(install)?.find(entry => entry.record.revision === saved.revision && sameLaunch(entry.record, saved))
              if (actual) captured.push({ id, install, saved: actual.record, kind: 'no-view', interval: actual.interval })
              continue
            }
            const { install, saved, id } = command
            const actual = install.menuRecords().find(record => sameLaunch(record, saved))
            if (!actual) continue
            const prepared = install.prepareCommandLaunch(saved.command, saved.launch, saved.digest)
            if (prepared.candidate.mode !== 'menu-bar' || prepared.candidate.extensionId === 'color-picker' || prepared.interval === undefined) continue
            captured.push({ id, install, saved: actual, kind: 'menu', interval: prepared.interval })
          } catch (error) { this.report(error) }
        }
      }
      const publish = (): boolean => {
        if (!current()) return false
        const now = this.now(), next = only ? new Map([...this.entries].filter(([, entry]) => !entry.install.sameInstallation(only))) : new Map<string, Entry>()
        for (const item of captured) this.remember(next, item, now)
        if ([...next.values()].filter(entry => entry.kind === 'menu').length > 64 || next.size > 65 * 128) throw Error('Too many active command refreshes')
        this.entries = next
        this.validateFlight(next)
        this.arm()
        return true
      }
      if (!('next' in source)) { read(source); return publish() }
      if (only) {
        let published: boolean
        try { for (const batch of source) read(batch); published = publish() }
        finally { source.return() }
        // Retire any older roster and restart discovery with the new run history.
        void this.reconcile()
        return published
      }
      const pending = (async (): Promise<boolean> => {
        try {
          await new Promise<void>(resolve => setImmediate(resolve))
          while (current()) {
            const step = source.next()
            if (step.done) return publish()
            read(step.value)
            await new Promise<void>(resolve => setImmediate(resolve))
          }
          return false
        } catch (error) { return failed(error) }
        finally { source.return() }
      })().catch(failed)
      this.discoveries.add(pending)
      void pending.then(() => this.discoveries.delete(pending))
      return pending
    } catch (error) { return failed(error) }
  }
  private remember(next: Map<string, Entry>, captured: Captured, now: number): void {
    const key = JSON.stringify([captured.id, captured.saved.digest, captured.saved.command]), previous = this.entries.get(key)
    if (next.has(key)) throw new Error('Duplicate refresh identity')
    if (previous && previous.kind === captured.kind && previous.interval === captured.interval && previous.install.sameInstallation(captured.install)
      && sameLaunch(previous.saved, captured.saved) && historyIdentity(previous) === historyIdentity(captured)) {
      next.set(key, { ...previous, ...captured }); return
    }
    const phase = 1 + createHash('sha256').update(key).digest().readUInt32BE(0) % 1000, saved = history(captured)
    next.set(key, { ...captured, key, phase, due: Math.min(now, saved.lastRun ?? now) + userRaycastRefreshDelay(captured.interval, saved.failures) + phase })
  }
  private validateFlight(next: Map<string, Entry>): void {
    if (this.flight?.origin === 'once') {
      const flight = this.flight, { install, target, interval } = flight.entry
      try {
        const actual = install.prepareNoViewRefreshNow(target.command, target.digest)
        if (actual.interval !== interval || actual.revision !== (flight.revision ?? target.revision) || JSON.stringify(actual.launch) !== JSON.stringify(target.launch)) flight.controller.abort()
      } catch (error) { flight.controller.abort(); this.report(error) }
    } else if (this.flight) {
      const current = next.get(this.flight.entry.key)
      if (!current || current.kind !== this.flight.entry.kind || !current.install.sameInstallation(this.flight.entry.install) || !sameLaunch(current.saved, this.flight.entry.saved)
        || current.kind === 'no-view' && this.flight.entry.kind === 'no-view' && current.saved.revision !== (this.flight.revision ?? this.flight.entry.saved.revision)) this.flight.controller.abort()
    }
  }
  /** Returns a completion writer bound to this actual run's activation and start timestamp. */
  recordRun(target: UserRaycastMenuCommand): ((error?: unknown) => void) | undefined {
    if (!this.active) return
    this.reconcile(target.install)
    const entry = [...this.entries.values()].find((entry): entry is MenuEntry => entry.kind === 'menu' && entry.install.sameInstallation(target.install) && sameLaunch(entry.saved, target))
    if (!entry) return
    const lastRun = this.now(), priorFailures = entry.saved.refresh?.failures ?? 0
    entry.install.updateMenuRefresh(entry.saved.command, entry.saved.digest, entry.saved.launch, { lastRun, failures: priorFailures,
      ...(entry.saved.refresh?.lastError ? { lastError: entry.saved.refresh.lastError } : {}) })
    this.reconcile(target.install)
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
  /** Manual admission persists opt-in/history independently of whether the timer was started yet. */
  recordNoViewRun(target: UserRaycastCommandRun): ((error?: unknown) => void) {
    const saved = target.install.recordNoViewManualRun(target.command, target.digest, target.launch, this.now())
    this.reconcile(target.install)
    this.notifyNoViewChange()
    let finished = false
    return error => {
      if (finished) return
      finished = true
      try { if (!cancelled(error)) target.install.finishNoViewRefresh(saved.command, saved.digest, saved.revision, error !== undefined) }
      finally { this.reconcile(); this.notifyNoViewChange(true) }
    }
  }
  /** A one-shot bypasses the due time, never the shared flight, deadline or exact saved-input admission. */
  async refreshNow(id: string, install: UserRaycastInstall, command: string, digest: string, isCurrent: () => boolean): Promise<void> {
    if (!this.active || !this.options.runNoViewOnce || this.flight || this.options.blocked()) throw new UserRaycastCommandLaunchError('busy')
    if (!isCurrent()) throw new UserRaycastCommandLaunchError('cancelled')
    const target = install.prepareNoViewRefreshNow(command, digest), now = this.now(), controller = new AbortController()
    const flight: Flight = { origin: 'once', entry: { id, install, target, key: JSON.stringify([id, digest, command]), interval: target.interval },
      controller, pending: Promise.resolve(), deadline: now + Math.min(60_000, Math.max(1000, target.interval - 5000)) }
    const admission = Promise.withResolvers<void>()
    void admission.promise.catch(() => {})
    let finish: ((error?: unknown) => void) | undefined
    this.flight = flight
    const complete = (error?: unknown): void => {
      const outcome = flight.timedOut ? new Error('The background refresh timed out.') : error
      admission.reject(outcome ?? new UserRaycastCommandLaunchError('cancelled'))
      finish?.(outcome)
      if (outcome !== undefined && !cancelled(outcome)) this.report(outcome)
    }
    flight.pending = Promise.resolve().then(() => {
      if (!this.active || controller.signal.aborted || this.options.blocked() || !isCurrent()) throw new UserRaycastCommandLaunchError('cancelled')
      return this.options.runNoViewOnce!(install, target, controller.signal, () => {
        if (finish || !this.active || controller.signal.aborted || this.options.blocked() || !isCurrent()) throw new UserRaycastCommandLaunchError('cancelled')
        const saved = install.beginNoViewRefreshNow(target, this.now())
        flight.revision = saved.revision
        finish = error => { if (!cancelled(error)) install.finishNoViewRefresh(saved.command, saved.digest, saved.revision, error !== undefined) }
        this.reconcile(install); this.notifyNoViewChange()
        if (!this.active || controller.signal.aborted || !isCurrent()) throw new UserRaycastCommandLaunchError('cancelled')
        admission.resolve()
      })
    }).then(() => complete(), error => complete(error)).catch(error => this.report(error)).finally(() => this.releaseFlight(flight))
    this.arm()
    return admission.promise
  }
  private releaseFlight(flight: Flight): void {
    if (this.flight !== flight) return
    this.flight = undefined
    const pending = this.reconcile(), generation = this.generation
    void Promise.resolve(pending).then(published => {
      if (!published || generation !== this.generation) return
      const current = this.entries.get(flight.entry.key)
      if (current && current.due <= this.now()) current.due = this.now() + userRaycastRefreshDelay(current.interval, history(current).failures) + current.phase
      this.arm()
    }).catch(error => this.report(error))
    if (flight.origin === 'once' || flight.entry.kind === 'no-view') this.notifyNoViewChange(flight.revision !== undefined)
  }
  private wake(expected: number): void {
    if (!this.active || this.flight) return
    const wokeAt = this.now()
    const pending = this.reconcile(), generation = this.generation
    void Promise.resolve(pending).then(published => {
      if (published && generation === this.generation) this.runDue(expected, wokeAt)
    }).catch(error => this.report(error))
  }
  private runDue(expected: number, wokeAt: number): void {
    if (!this.active || this.flight) return
    this.clear()
    if (!this.entries.size) return
    const now = this.now()
    if (this.options.blocked()) { this.arm(now + 1000); return }
    // Sleep/wake and a delayed event loop coalesce missed periods into one phased run per command.
    if (wokeAt - expected > 1000) {
      for (const entry of this.entries.values()) if (entry.due <= now) entry.due = now + entry.phase
      this.arm(); return
    }
    const entry = [...this.entries.values()].filter(entry => entry.due <= now).sort((left, right) => left.due - right.due || left.key.localeCompare(right.key))[0]
    if (!entry) { this.arm(); return }
    const controller = new AbortController(), flight: Flight = { origin: 'scheduled', entry, controller, pending: Promise.resolve(),
      ...(entry.kind === 'no-view' ? { deadline: now + Math.min(60_000, Math.max(1000, entry.interval - 5000)) } : {}) }
    this.flight = flight
    let finish: ((error?: unknown) => void) | undefined
    const complete = (error?: unknown): void => {
      const outcome = flight.timedOut ? new Error('The background refresh timed out.') : error
      finish?.(outcome); if (outcome !== undefined && !cancelled(outcome)) this.report(outcome)
    }
    flight.pending = Promise.resolve().then(() => {
      if (!this.active || controller.signal.aborted || this.options.blocked()) throw new UserRaycastCommandLaunchError('cancelled')
      const started = () => {
        if (!this.active || controller.signal.aborted || this.options.blocked()) throw new UserRaycastCommandLaunchError('cancelled')
        if (entry.kind === 'menu') {
          const current = entry.install.menuRecords().find(record => sameLaunch(record, entry.saved))
          if (!current || JSON.stringify(current.refresh) !== JSON.stringify(entry.saved.refresh)) throw new UserRaycastCommandLaunchError('cancelled')
          finish = this.recordRun({ install: entry.install, command: entry.saved.command, digest: entry.saved.digest, launch: entry.saved.launch })
          if (!finish) throw new UserRaycastCommandLaunchError('cancelled')
        } else {
          const saved = entry.install.beginNoViewRefresh(entry.saved.command, entry.saved.digest, entry.saved.revision, this.now())
          flight.revision = saved.revision
          finish = error => { if (!cancelled(error)) entry.install.finishNoViewRefresh(saved.command, saved.digest, saved.revision, error !== undefined) }
          this.reconcile(entry.install)
        }
        if (!this.active || controller.signal.aborted) throw new UserRaycastCommandLaunchError('cancelled')
      }
      return entry.kind === 'menu' ? this.options.run(entry.install, entry.saved, controller.signal, started)
        : this.options.runNoView!(entry.install, entry.saved, controller.signal, started)
    }).then(() => complete(), error => complete(error)).catch(error => this.report(error)).finally(() => this.releaseFlight(flight))
    this.arm()
  }
  async stop(): Promise<void> {
    this.active = false; this.generation++; this.clear(); this.entries.clear()
    const flight = this.flight
    flight?.controller.abort()
    await Promise.all([flight?.pending, ...this.discoveries])
  }
}
