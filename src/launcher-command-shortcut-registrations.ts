import { snapshotLauncherCommandShortcuts, type LauncherCommandShortcut } from './launcher-command-shortcuts.ts'

export type LauncherCommandShortcutRegistration = Readonly<LauncherCommandShortcut & {
  status: 'registered' | 'unavailable' | 'inactive' | 'paused'
}>
type Options = Readonly<{
  globalShortcut: Readonly<{
    isRegistered: (accelerator: string) => boolean
    register: (accelerator: string, callback: () => void) => boolean
    unregister: (accelerator: string) => void
  }>
  execute: (binding: LauncherCommandShortcut, isCurrent: () => boolean, signal: AbortSignal) => Promise<void>
  onError?: (error: unknown) => void
}>
type Registration = { binding: LauncherCommandShortcut; registered: boolean; live: boolean }
type Run = { registration: Registration; controller: AbortController; promise: Promise<void> }
const sameCommand = (left: LauncherCommandShortcut, right: LauncherCommandShortcut): boolean => left.installationId === right.installationId && left.command === right.command

/** Own only confirmed command registrations; execution retains its separate admission checks. */
export function createLauncherCommandShortcutRegistrations(options: Options) {
  let choices: readonly LauncherCommandShortcut[] = Object.freeze([])
  let wanted = new Map<string, LauncherCommandShortcut>()
  let available: (binding: LauncherCommandShortcut) => boolean = () => false
  const owned = new Map<string, Registration>()
  let paused = false, closed = false, running: Run | undefined, closing: Promise<void> | undefined
  const report = (error: unknown): void => { try { options.onError?.(error) } catch { /* Diagnostics cannot restore callback authority. */ } }
  const eligible = (binding: LauncherCommandShortcut): boolean => { try { return available(binding) === true } catch { return false } }
  const current = (registration: Registration): boolean => !closed && !paused && registration.live && registration.registered
    && owned.get(registration.binding.accelerator) === registration && eligible(registration.binding)

  const invoke = (registration: Registration): void => {
    if (running || !current(registration)) return
    const run: Run = { registration, controller: new AbortController(), promise: Promise.resolve() }
    running = run
    const isCurrent = () => running === run && !run.controller.signal.aborted && current(registration)
    run.promise = Promise.resolve().then(async () => {
      if (isCurrent()) await options.execute(registration.binding, isCurrent, run.controller.signal)
    }).catch(report).finally(() => { if (running === run) running = undefined })
  }

  const states = (): readonly LauncherCommandShortcutRegistration[] => Object.freeze(closed ? [] : choices.map(binding => {
    const registration = owned.get(binding.accelerator)
    const status = !eligible(binding) ? 'inactive' : paused ? 'paused'
      : registration && current(registration) && sameCommand(registration.binding, binding) ? 'registered' : 'unavailable'
    return Object.freeze({ ...binding, status })
  }))

  const reconcile = (): unknown[] => {
    const errors: unknown[] = []
    // Revoke all old callbacks before attempting any new registration, including swaps.
    for (const [accelerator, registration] of owned) {
      const next = wanted.get(accelerator)
      if (!closed && !paused && registration.live && next && sameCommand(next, registration.binding) && eligible(next)) continue
      registration.live = false
      if (running?.registration === registration) running.controller.abort()
      try {
        if (registration.registered) options.globalShortcut.unregister(accelerator)
        registration.registered = false
        owned.delete(accelerator)
      } catch (error) { errors.push(error) }
    }
    if (closed || paused) return errors
    for (const binding of choices) {
      if (!eligible(binding) || owned.has(binding.accelerator)) continue
      const registration: Registration = { binding, registered: false, live: false }
      try {
        // isRegistered identifies only this app's keys; other-app conflicts use register's result.
        if (options.globalShortcut.isRegistered(binding.accelerator)) continue
        owned.set(binding.accelerator, registration)
        registration.registered = options.globalShortcut.register(binding.accelerator, () => invoke(registration)) === true
        if (registration.registered) registration.live = true
        else owned.delete(binding.accelerator)
      } catch (error) { owned.delete(binding.accelerator); report(error) }
    }
    return errors
  }

  const requireCleanup = (errors: readonly unknown[]): void => {
    if (errors.length === 1) throw errors[0]
    if (errors.length) throw new AggregateError(errors, 'Command shortcut cleanup could not be confirmed')
  }
  return Object.freeze({
    /** Pending Host input can outlive dispatch, while retaining this exact acquired registration. */
    captureBinding: (value: unknown): (() => boolean) | undefined => {
      const binding = snapshotLauncherCommandShortcuts([value])?.[0]
      const registration = binding && owned.get(binding.accelerator)
      if (!binding || !registration || !sameCommand(binding, registration.binding) || !current(registration)) return
      return () => current(registration)
    },
    synchronize: (value: unknown, isAvailable: (binding: LauncherCommandShortcut) => boolean): readonly LauncherCommandShortcutRegistration[] => {
      if (closed) throw Error('Command shortcuts are closed')
      const snapshot = snapshotLauncherCommandShortcuts(value)
      choices = snapshot ?? Object.freeze([])
      wanted = new Map(choices.map(binding => [binding.accelerator, binding]))
      available = typeof isAvailable === 'function' ? isAvailable : () => false
      const errors = reconcile()
      if (!snapshot || typeof isAvailable !== 'function') errors.unshift(Error('Invalid command shortcuts'))
      requireCleanup(errors)
      return states()
    },
    states,
    setPaused: (value: boolean): void => {
      if (typeof value !== 'boolean') throw Error('Invalid command shortcut pause')
      if (closed) return
      paused = value
      requireCleanup(reconcile())
    },
    close: (): Promise<void> => {
      closed = true
      running?.controller.abort()
      if (closing) return closing
      const errors = reconcile(), pending = running?.promise
      const completion = (async () => { await pending; requireCleanup(errors) })()
      closing = completion
      void completion.catch(() => { if (closing === completion) closing = undefined })
      return completion
    },
  })
}
