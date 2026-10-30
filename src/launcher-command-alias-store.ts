import { LAUNCHER_COMMAND_ALIAS_SETTING, snapshotLauncherCommandAliases, type LauncherCommandAlias } from './launcher-command-aliases.ts'
import type { LauncherPersistenceRepository } from './launcher-persistence.ts'

type Options = Readonly<{
  run: (operation: () => Promise<void>) => Promise<void>
  signal: () => AbortSignal
  changed: () => void
}>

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
  })
}
