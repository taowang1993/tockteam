import { LAUNCHER_COMMAND_SHORTCUT_SETTING, snapshotLauncherCommandShortcuts, type LauncherCommandShortcut } from './launcher-command-shortcuts.ts'
import type { LauncherPersistenceRepository } from './launcher-persistence.ts'

type Options = Readonly<{
  run: (operation: () => Promise<void>) => Promise<void>
  signal: () => AbortSignal
  changed: () => void
}>

/** Save choices through the settings owner; a stored binding grants no launch authority. */
export function createLauncherCommandShortcutStore(repository: Pick<LauncherPersistenceRepository, 'getSetting' | 'updateSetting'>, options: Options) {
  const read = () => repository.getSetting<unknown>(LAUNCHER_COMMAND_SHORTCUT_SETTING, [])
  return Object.freeze({
    read,
    write: (shortcuts: readonly LauncherCommandShortcut[], isCurrent: () => boolean, previous: readonly LauncherCommandShortcut[]): Promise<void> => {
      const next = snapshotLauncherCommandShortcuts(shortcuts), expected = snapshotLauncherCommandShortcuts(previous)
      if (!next || !expected) return Promise.reject(Error('Invalid command shortcuts'))
      return options.run(async () => {
        const signal = options.signal()
        const current = () => { if (signal.aborted || !isCurrent()) throw Error('The shortcut editor changed. Reload the extension details.') }
        current()
        const saved = snapshotLauncherCommandShortcuts(read())
        if (!saved || JSON.stringify(saved) !== JSON.stringify(expected)) throw Error('Command shortcuts changed. Reload them before saving.')
        try { await repository.updateSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, next, signal) }
        finally { options.changed() }
        current()
      })
    },
  })
}
