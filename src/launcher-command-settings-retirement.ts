import type { LauncherPersistenceRepository } from './launcher-persistence.ts'
import { LAUNCHER_COMMAND_ALIAS_SETTING, snapshotLauncherCommandAliases, type LauncherCommandAlias } from './launcher-command-aliases.ts'
import { LAUNCHER_COMMAND_VISIBILITY_SETTING, snapshotLauncherExcludedItems } from './launcher-command-visibility-store.ts'
import { LAUNCHER_EXTENSION_APPEARANCES_SETTING, snapshotLauncherExtensionAppearances, type LauncherExtensionAppearanceSetting } from './launcher-extension-appearances.ts'
import { LAUNCHER_COMMAND_SHORTCUT_SETTING, snapshotLauncherCommandShortcuts, type LauncherCommandShortcut } from './launcher-command-shortcuts.ts'

type Snapshot = Readonly<{
  favorites: readonly string[]
  'searchEngine.commandAliases': readonly LauncherCommandAlias[]
  'searchEngine.excludedItems': readonly string[]
  'searchEngine.extensionAppearances': readonly LauncherExtensionAppearanceSetting[]
  'searchEngine.commandShortcuts': readonly LauncherCommandShortcut[]
}>
type Options = Readonly<{
  run: (operation: () => Promise<void>) => Promise<void>
  signal: () => AbortSignal
  changed: () => void
}>
const FIELDS = ['favorites', LAUNCHER_COMMAND_ALIAS_SETTING, LAUNCHER_COMMAND_VISIBILITY_SETTING, LAUNCHER_EXTENSION_APPEARANCES_SETTING, LAUNCHER_COMMAND_SHORTCUT_SETTING] as const
const equal = (left: unknown, right: unknown): boolean => JSON.stringify(left) === JSON.stringify(right)

export const LAUNCHER_COMMAND_SETTINGS_RECOVERY_MESSAGE = 'Extension removal failed, and command display choices could not be restored. Reload the extension details before trying again.'
export class LauncherCommandSettingsRecoveryError extends AggregateError {
  constructor(errors: readonly unknown[]) { super(errors, LAUNCHER_COMMAND_SETTINGS_RECOVERY_MESSAGE) }
}

/** Host-only bounded diagnostics; never format stacks, getters or custom inspection hooks. */
export function formatLauncherCommandSettingsRecoveryError(error: LauncherCommandSettingsRecoveryError): string {
  const messages: string[] = [], seen = new Set<object>()
  const visit = (value: unknown, depth: number): void => {
    if (messages.length >= 8) return
    try {
      if (value === null || typeof value !== 'object') {
        messages.push(typeof value === 'string' ? value.slice(0, 384) : typeof value)
        return
      }
      if (seen.has(value)) { messages.push('Repeated error'); return }
      seen.add(value)
      const message: unknown = Object.getOwnPropertyDescriptor(value, 'message')?.value
      messages.push(typeof message === 'string' ? message.slice(0, 384) : 'Unspecified error')
      if (depth >= 3) return
      const cause = Object.getOwnPropertyDescriptor(value, 'cause')
      if (cause && Object.hasOwn(cause, 'value')) visit(cause.value, depth + 1)
      const nested: unknown = Object.getOwnPropertyDescriptor(value, 'errors')?.value
      if (!Array.isArray(nested)) return
      const length: unknown = Object.getOwnPropertyDescriptor(nested, 'length')?.value
      if (!Number.isSafeInteger(length) || (length as number) < 0) return
      for (let index = 0; index < Math.min(length as number, 8) && messages.length < 8; index++) {
        const child = Object.getOwnPropertyDescriptor(nested, index)
        if (child && Object.hasOwn(child, 'value')) visit(child.value, depth + 1)
      }
    } catch { if (messages.length < 8) messages.push('Unreadable error') }
  }
  visit(error, 0)
  return `Command display recovery: ${messages.join(' | ')}`.replace(/[\u0000-\u001f\u007f-\u009f]/gu, ' ').slice(0, 4096)
}

/** One settings-queue owner retires exact installation references before explicit deletion. */
export function createLauncherCommandSettingsRetirement(repository: Pick<LauncherPersistenceRepository, 'getSetting' | 'updateSettings'>, options: Options) {
  const read = (): Snapshot => {
    const favorites = snapshotLauncherExcludedItems(repository.getSetting<unknown>('favorites', []))
    const aliases = snapshotLauncherCommandAliases(repository.getSetting<unknown>(LAUNCHER_COMMAND_ALIAS_SETTING, []))
    const excluded = snapshotLauncherExcludedItems(repository.getSetting<unknown>(LAUNCHER_COMMAND_VISIBILITY_SETTING, []))
    const appearances = snapshotLauncherExtensionAppearances(repository.getSetting<unknown>(LAUNCHER_EXTENSION_APPEARANCES_SETTING, []))
    const shortcuts = snapshotLauncherCommandShortcuts(repository.getSetting<unknown>(LAUNCHER_COMMAND_SHORTCUT_SETTING, []))
    if (!favorites || !aliases || !excluded || !appearances || !shortcuts) throw Error('Command display choices could not be read before removal')
    return { favorites, [LAUNCHER_COMMAND_ALIAS_SETTING]: aliases, [LAUNCHER_COMMAND_VISIBILITY_SETTING]: excluded, [LAUNCHER_EXTENSION_APPEARANCES_SETTING]: appearances, [LAUNCHER_COMMAND_SHORTCUT_SETTING]: shortcuts }
  }
  const persist = async (patch: Readonly<Record<string, unknown>>, signal?: AbortSignal): Promise<void> => {
    const failures: unknown[] = []
    try { await repository.updateSettings(patch, signal) } catch (error) { failures.push(error) }
    try { options.changed() } catch (error) { failures.push(error) }
    if (failures.length === 1) throw failures[0]
    if (failures.length > 1) throw new AggregateError(failures, 'Command display settings could not be synchronized')
  }
  return Object.freeze({
    retireInstallation: (installationId: string, isCurrent: () => boolean, remove: () => Promise<void>): Promise<void> => {
      if (typeof installationId !== 'string' || installationId !== 'legacy' && !/^[a-f0-9]{64}$/.test(installationId)) return Promise.reject(Error('Invalid command display installation'))
      return options.run(async () => {
        const signal = options.signal()
        const current = () => { if (signal.aborted || !isCurrent()) throw Error('The removal owner changed') }
        current()
        const previous = read(), prefix = `user-raycast:${installationId}:`
        const next: Snapshot = {
          favorites: previous.favorites.filter(id => !id.startsWith(prefix)),
          [LAUNCHER_COMMAND_ALIAS_SETTING]: previous[LAUNCHER_COMMAND_ALIAS_SETTING].filter(alias => alias.installationId !== installationId),
          [LAUNCHER_COMMAND_VISIBILITY_SETTING]: previous[LAUNCHER_COMMAND_VISIBILITY_SETTING].filter(id => !id.startsWith(prefix)),
          [LAUNCHER_EXTENSION_APPEARANCES_SETTING]: previous[LAUNCHER_EXTENSION_APPEARANCES_SETTING].filter(row => row.installationId !== installationId),
          [LAUNCHER_COMMAND_SHORTCUT_SETTING]: previous[LAUNCHER_COMMAND_SHORTCUT_SETTING].filter(row => row.installationId !== installationId),
        }
        const changed = FIELDS.filter(key => !equal(previous[key], next[key]))
        current()
        try {
          if (changed.length) await persist(Object.fromEntries(changed.map(key => [key, next[key]])), signal)
          current()
          await remove()
        } catch (error) {
          if (changed.length) {
            try {
              // Cancellation permits recovery only of fields still equal to our own retirement.
              const saved = read()
              const restore = changed.filter(key => equal(saved[key], next[key]))
              if (restore.length) await persist(Object.fromEntries(restore.map(key => [key, previous[key]])))
            } catch (recovery) { throw new LauncherCommandSettingsRecoveryError([error, recovery]) }
          }
          throw error
        }
      })
    },
  })
}
