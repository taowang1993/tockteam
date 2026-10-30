import type { LauncherPersistenceRepository } from './launcher-persistence.ts'
import { LAUNCHER_COMMAND_FALLBACK_SETTING, snapshotLauncherCommandFallbacks, type LauncherCommandFallback } from './launcher-command-fallbacks.ts'
import { snapshotUserRaycastSavedTextActionRemoval, type UserRaycastSavedTextActionRemoval } from './user-raycast-saved-text-actions-contract.ts'

type Options = Readonly<{
  run: (operation: () => Promise<void>) => Promise<void>
  signal: () => AbortSignal
  changed: () => void
}>

/** All saved text-action writers compare the complete ordered choice snapshot. */
export function createLauncherCommandFallbackStore(repository: Pick<LauncherPersistenceRepository, 'getSetting' | 'updateSetting'>, options: Options) {
  const read = (): readonly LauncherCommandFallback[] => {
    const value = snapshotLauncherCommandFallbacks(repository.getSetting<unknown>(LAUNCHER_COMMAND_FALLBACK_SETTING, []))
    if (!value) throw Error('Saved text actions could not be read')
    return value
  }
  const write = (value: readonly LauncherCommandFallback[], previous: readonly LauncherCommandFallback[], isCurrent: () => boolean): Promise<void> => {
    const next = snapshotLauncherCommandFallbacks(value), expected = snapshotLauncherCommandFallbacks(previous)
    if (!next || !expected) return Promise.reject(Error('Invalid saved text actions'))
    return options.run(async () => {
      const signal = options.signal()
      const current = () => { if (signal.aborted || !isCurrent()) throw Error('The saved text-action editor changed. Reload its details.') }
      current()
      if (JSON.stringify(read()) !== JSON.stringify(expected)) throw Error('Saved text actions changed. Reload their details.')
      try { await repository.updateSetting(LAUNCHER_COMMAND_FALLBACK_SETTING, next, signal) }
      finally { options.changed() }
      current()
    })
  }
  return Object.freeze({
    read,
    write,
    remove: (value: UserRaycastSavedTextActionRemoval, isCurrent: () => boolean): Promise<void> => {
      const request = snapshotUserRaycastSavedTextActionRemoval(value)
      if (!request) return Promise.reject(Error('Invalid saved text-action removal'))
      return write(request.previousChoices.filter(choice => choice.installationId !== request.installationId || choice.command !== request.command), request.previousChoices, isCurrent)
    },
  })
}
