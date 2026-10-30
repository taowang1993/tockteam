import type { LauncherPersistenceRepository } from './launcher-persistence.ts'
import { LAUNCHER_EXTENSION_APPEARANCES_SETTING, snapshotLauncherExtensionAppearances, type LauncherExtensionAppearance, type LauncherExtensionAppearanceSetting } from './launcher-extension-appearances.ts'
import { snapshotUserRaycastExtensionAppearanceUpdate, type UserRaycastExtensionAppearanceUpdate } from './user-raycast-extension-appearance-contract.ts'

type Options = Readonly<{
  run: (operation: () => Promise<void>) => Promise<void>
  signal: () => AbortSignal
  changed: () => void
  prepare?: (appearance: LauncherExtensionAppearance, isCurrent: () => boolean) => Promise<void>
}>
const equal = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right)

/** Saved appearance is inert metadata; an icon choice never admits extension execution. */
export function createLauncherExtensionAppearanceStore(repository: Pick<LauncherPersistenceRepository, 'getSetting' | 'updateSetting'>, options: Options) {
  const read = (): readonly LauncherExtensionAppearanceSetting[] => {
    const value = snapshotLauncherExtensionAppearances(repository.getSetting<unknown>(LAUNCHER_EXTENSION_APPEARANCES_SETTING, []))
    if (!value) throw Error('Extension icon choices could not be read')
    return value
  }
  return Object.freeze({
    read,
    write: (value: UserRaycastExtensionAppearanceUpdate, isCurrent: () => boolean, previous: readonly LauncherExtensionAppearanceSetting[]): Promise<void> => {
      const request = snapshotUserRaycastExtensionAppearanceUpdate(value), expected = snapshotLauncherExtensionAppearances(previous)
      if (!request || !expected) return Promise.reject(Error('Invalid extension icon choice'))
      const saved = expected.find(row => row.installationId === request.id)
      if (!equal(saved ? { symbol: saved.symbol, tint: saved.tint } : null, request.previousAppearance)) return Promise.reject(Error('The extension icon changed. Reload its details.'))
      const next = snapshotLauncherExtensionAppearances(request.appearance === null
        ? expected.filter(row => row.installationId !== request.id)
        : saved ? expected.map(row => row.installationId === request.id ? { installationId: request.id, ...request.appearance } : row)
          : [...expected, { installationId: request.id, ...request.appearance }])
      if (!next) return Promise.reject(Error('Too many saved extension icon choices'))
      return options.run(async () => {
        const signal = options.signal()
        const current = () => { if (signal.aborted || !isCurrent()) throw Error('The extension icon editor changed. Reload its details.') }
        const check = () => { current(); if (!equal(read(), expected)) throw Error('Extension icon choices changed. Reload their details.') }
        check()
        if (request.appearance !== null && options.prepare) {
          await options.prepare(request.appearance, () => { try { current(); return true } catch { return false } })
          check()
        }
        try { await repository.updateSetting(LAUNCHER_EXTENSION_APPEARANCES_SETTING, next, signal) }
        finally { options.changed() }
        current()
      })
    },
  })
}
