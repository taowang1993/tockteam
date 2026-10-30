import { LAUNCHER_COMMAND_ALIAS_SETTING, snapshotLauncherCommandAliases, type LauncherCommandAlias } from './launcher-command-aliases.ts'
import type { LauncherPersistenceRepository } from './launcher-persistence.ts'

type Options = Readonly<{
  run: (operation: () => Promise<void>) => Promise<void>
  signal: () => AbortSignal
  changed: () => void
}>

export const LAUNCHER_COMMAND_ALIAS_RECOVERY_MESSAGE = 'Extension removal failed, and command nicknames could not be restored. Reload the extension details before trying again.'
export class LauncherCommandAliasRecoveryError extends AggregateError {
  constructor(errors: readonly unknown[]) { super(errors, LAUNCHER_COMMAND_ALIAS_RECOVERY_MESSAGE) }
}

/** Serialize an explicit command edit with settings import/reset and retain the caller's base. */
export function createLauncherCommandAliasStore(repository: Pick<LauncherPersistenceRepository, 'getSetting' | 'updateSetting'>, options: Options) {
  const read = () => repository.getSetting<unknown>(LAUNCHER_COMMAND_ALIAS_SETTING, [])
  return Object.freeze({
    read,
    write: (aliases: readonly LauncherCommandAlias[], isCurrent: () => boolean, previous: readonly LauncherCommandAlias[]): Promise<void> => {
      const next = snapshotLauncherCommandAliases(aliases), expected = snapshotLauncherCommandAliases(previous)
      if (!next || !expected) return Promise.reject(Error('Invalid command nicknames'))
      return options.run(async () => {
        const signal = options.signal()
        const current = () => { if (signal.aborted || !isCurrent()) throw Error('The nickname editor changed. Reload the extension details.') }
        current()
        const saved = snapshotLauncherCommandAliases(read())
        if (!saved || JSON.stringify(saved) !== JSON.stringify(expected)) throw Error('Command nicknames changed. Reload them before saving.')
        try { await repository.updateSetting(LAUNCHER_COMMAND_ALIAS_SETTING, next, signal) }
        finally { options.changed() }
        current()
      })
    },
    retireInstallation: (installationId: string, isCurrent: () => boolean, remove: () => Promise<void>): Promise<void> => {
      if (!snapshotLauncherCommandAliases([{ installationId, command: 'remove', alias: 'Remove' }])) return Promise.reject(Error('Invalid nickname installation'))
      return options.run(async () => {
        const signal = options.signal()
        const current = () => { if (signal.aborted || !isCurrent()) throw Error('The removal owner changed') }
        current()
        const previous = snapshotLauncherCommandAliases(read())
        if (!previous) throw Error('Command nicknames could not be read before removal')
        const next = previous.filter(alias => alias.installationId !== installationId)
        const changed = previous.length !== next.length
        try {
          if (changed) { await repository.updateSetting(LAUNCHER_COMMAND_ALIAS_SETTING, next, signal); options.changed() }
          current()
          await remove()
        } catch (error) {
          if (changed) {
            // Restore only our own still-current preference change, even after cancellation.
            const saved = snapshotLauncherCommandAliases(read())
            if (saved && JSON.stringify(saved) === JSON.stringify(next)) {
              try { await repository.updateSetting(LAUNCHER_COMMAND_ALIAS_SETTING, previous) }
              catch (recovery) { throw new LauncherCommandAliasRecoveryError([error, recovery]) }
              finally { options.changed() }
            }
          }
          throw error
        }
      })
    },
  })
}
