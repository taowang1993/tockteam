import type { LauncherPersistenceRepository } from './launcher-persistence.ts'
import { isLauncherRendererSettingValue, MAX_LAUNCHER_SETTING_VALUE_BYTES } from './launcher-settings-contract.ts'
import { snapshotUserRaycastCommandVisibilityUpdate, type UserRaycastCommandVisibilityUpdate } from './user-raycast-command-visibility-contract.ts'
import { snapshotUserRaycastExtensionVisibilityUpdate, type UserRaycastExtensionVisibilityUpdate } from './user-raycast-extension-visibility-contract.ts'

export const LAUNCHER_COMMAND_VISIBILITY_SETTING = 'searchEngine.excludedItems'

type Options = Readonly<{
  run: (operation: () => Promise<void>) => Promise<void>
  signal: () => AbortSignal
  changed: () => void
}>

/** Retain other providers' exclusion keys without evaluating imported accessors. */
export function snapshotLauncherExcludedItems(value: unknown): readonly string[] | undefined {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > 50_000
      || Reflect.ownKeys(value).length !== value.length + 1) return
    const result: string[] = []
    for (let index = 0; index < value.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, index)
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value') || typeof descriptor.value !== 'string') return
      result.push(descriptor.value)
    }
    if (!isLauncherRendererSettingValue(LAUNCHER_COMMAND_VISIBILITY_SETTING, result)
      || new TextEncoder().encode(JSON.stringify(result)).byteLength > MAX_LAUNCHER_SETTING_VALUE_BYTES) return
    return Object.freeze(result)
  } catch { return }
}

/** A visibility choice changes search presentation, never command enablement or admission. */
export function createLauncherCommandVisibilityStore(repository: Pick<LauncherPersistenceRepository, 'getSetting' | 'updateSetting'>, options: Options) {
  const read = (): readonly string[] => {
    const value = snapshotLauncherExcludedItems(repository.getSetting<unknown>(LAUNCHER_COMMAND_VISIBILITY_SETTING, []))
    if (!value) throw Error('Command visibility could not be read')
    return value
  }
  const save = (next: readonly string[], expected: readonly string[], isCurrent: () => boolean): Promise<void> => options.run(async () => {
    const signal = options.signal()
    const current = () => { if (signal.aborted || !isCurrent()) throw Error('The visibility editor changed. Reload the extension details.') }
    current()
    if (JSON.stringify(read()) !== JSON.stringify(expected)) throw Error('Command visibility changed. Reload the extension details.')
    try { await repository.updateSetting(LAUNCHER_COMMAND_VISIBILITY_SETTING, next, signal) }
    finally { options.changed() }
    current()
  })
  return Object.freeze({
    read,
    write: (value: UserRaycastCommandVisibilityUpdate, isCurrent: () => boolean, previous: readonly string[]): Promise<void> => {
      const request = snapshotUserRaycastCommandVisibilityUpdate(value), expected = snapshotLauncherExcludedItems(previous)
      if (!request || !expected) return Promise.reject(Error('Invalid command visibility'))
      const id = `user-raycast:${request.id}:${request.command}`
      const wasVisible = !expected.includes(id)
      if (wasVisible !== request.previousVisible) return Promise.reject(Error('Command visibility changed. Reload the extension details.'))
      const next = snapshotLauncherExcludedItems(request.visible ? expected.filter(key => key !== id) : expected.includes(id) ? expected : [...expected, id])
      if (!next) return Promise.reject(Error('Too many hidden launcher items'))
      return save(next, expected, isCurrent)
    },
    writeExtension: (value: UserRaycastExtensionVisibilityUpdate, isCurrent: () => boolean, previous: readonly string[]): Promise<void> => {
      const request = snapshotUserRaycastExtensionVisibilityUpdate(value), expected = snapshotLauncherExcludedItems(previous)
      if (!request || !expected) return Promise.reject(Error('Invalid extension visibility'))
      const hidden = new Set(expected), keys = new Set<string>()
      for (const row of request.previousVisibility) {
        const id = `user-raycast:${request.id}:${row.command}`
        const wasVisible = !hidden.has(id)
        if (wasVisible !== row.visible) return Promise.reject(Error('Command visibility changed. Reload the extension details.'))
        keys.add(id)
      }
      const next = snapshotLauncherExcludedItems(request.visible
        ? expected.filter(key => !keys.has(key))
        : [...expected, ...[...keys].filter(key => !hidden.has(key))])
      if (!next) return Promise.reject(Error('Too many hidden launcher items'))
      return save(next, expected, isCurrent)
    },
  })
}
