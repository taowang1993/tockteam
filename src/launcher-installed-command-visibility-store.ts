import type { LauncherPersistenceRepository } from './launcher-persistence.ts'
import { LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING } from './launcher-installed-command-visibility.ts'
import { snapshotUserRaycastLauncherVisibilityUpdate, type UserRaycastLauncherVisibilityUpdate } from './user-raycast-launcher-visibility-contract.ts'

type Options = Readonly<{
  run: (operation: () => Promise<void>) => Promise<void>
  signal: () => AbortSignal
  changed: () => void
}>

/** The global search display choice never changes installation or execution state. */
export function createLauncherInstalledCommandVisibilityStore(repository: Pick<LauncherPersistenceRepository, 'getSetting' | 'updateSetting'>, options: Options) {
  const read = (): boolean => {
    const value = repository.getSetting<unknown>(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, true)
    if (typeof value !== 'boolean') throw Error('Installed command visibility could not be read')
    return value
  }
  return Object.freeze({
    read,
    write: (value: UserRaycastLauncherVisibilityUpdate, isCurrent: () => boolean): Promise<void> => {
      const request = snapshotUserRaycastLauncherVisibilityUpdate(value)
      if (!request) return Promise.reject(Error('Invalid launcher visibility'))
      return options.run(async () => {
        const signal = options.signal()
        const current = () => { if (signal.aborted || !isCurrent()) throw Error('The launcher visibility editor changed. Reload its details.') }
        current()
        if (read() !== request.previousVisible) throw Error('Launcher visibility changed. Reload its details.')
        try { await repository.updateSetting(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, request.visible, signal) }
        finally { options.changed() }
        current()
      })
    },
  })
}
