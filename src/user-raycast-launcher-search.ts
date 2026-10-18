import type { LauncherActionRecord, LauncherInternalResultItem } from './launcher-actions.ts'
import type { UserRaycastInstallCatalog } from './user-raycast-catalog.ts'
import { setImmediate } from 'node:timers/promises'

export const USER_RAYCAST_SEARCH_SOURCE = 'User Extensions'
export const USER_RAYCAST_SEARCH_HANDLER = 'user-raycast-command'
type CommandTarget = Readonly<{ installationId: string; digest: string; command: string }>

/** Search reads approved installed bytes; an action still re-admits its exact target at use. */
export function createUserRaycastLauncherSearch(catalog: () => UserRaycastInstallCatalog | undefined) {
  let lastError: string | undefined
  let scanSequence = 0
  const resolve = (record: LauncherActionRecord) => {
    if (record.handlerKey !== USER_RAYCAST_SEARCH_HANDLER || record.isDefaultAction !== true || record.acceptsCommandInput !== true) throw new Error('Unknown installed command action')
    let target: CommandTarget
    try {
      const value = JSON.parse(record.argument)
      if (!value || Object.keys(value).sort().join(',') !== 'command,digest,installationId'
        || !(value.installationId === 'legacy' || /^[a-f0-9]{64}$/.test(value.installationId))
        || typeof value.digest !== 'string' || !/^[a-f0-9]{64}$/.test(value.digest)
        || typeof value.command !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(value.command)) throw new Error()
      target = value
    } catch { throw new Error('Invalid installed command action') }
    const { install } = catalog()!.reviewSelection(target.installationId, target.digest)
    const inventory = install.inventory()
    const command = inventory?.enabled && inventory.candidate.digest === target.digest ? inventory.commands.find(command => command.command === target.command && command.launch) : undefined
    if (!command?.launch || !command.mode) throw new Error('Installed command changed or is unavailable')
    return Object.freeze({ install, ...target, launch: command.launch, mode: command.mode })
  }
  return Object.freeze({
    get lastError() { return lastError },
    async loadIndexedItems(signal?: AbortSignal): Promise<readonly LauncherInternalResultItem[]> {
      const sequence = ++scanSequence
      let scanError: string | undefined
      const current = () => { if (signal?.aborted || sequence !== scanSequence) throw new Error('Installed command search was canceled') }
      try {
        current()
        const items: LauncherInternalResultItem[] = []
        for (const entry of catalog()?.iterateEntries() ?? []) {
          if (entry.inventory?.enabled) for (const command of entry.inventory.commands) {
            if (!command.launch) { scanError = 'Some extension commands are unavailable. Review Extensions.'; continue }
            items.push(Object.freeze({
              id: `user-raycast:${entry.id}:${command.command}`,
              name: command.launch.title,
              description: command.launch.subtitle || entry.inventory.candidate.title,
              details: entry.inventory.candidate.title,
              sourceExtension: USER_RAYCAST_SEARCH_SOURCE,
              imageKey: 'ueli-command',
              commandInput: 'command' as const,
              defaultAction: Object.freeze({ argument: JSON.stringify({ installationId: entry.id, digest: command.launch.digest, command: command.command }), description: command.mode === 'menu-bar' ? 'Start Menu and Save Inputs' : 'Open Command', handlerKey: USER_RAYCAST_SEARCH_HANDLER, acceptsCommandInput: true }),
            }))
          }
          await setImmediate()
          current()
        }
        current()
        lastError = scanError
        return Object.freeze(items)
      } catch {
        current()
        lastError = 'Installed commands could not be read. Review Extensions.'
        return Object.freeze([])
      }
    },
    inspect(record: LauncherActionRecord) {
      const target = resolve(record)
      return Object.freeze({ installationId: target.installationId, launch: target.launch, fallback: false, ...(target.mode === 'menu-bar' ? { savesInputs: true as const } : {}) })
    },
    resolve,
  })
}
