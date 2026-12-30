import type { LauncherActionOwner, LauncherActionStore, LauncherInternalResultItem } from './launcher-actions.ts'
import { LauncherActionExpiredError } from './launcher-actions.ts'
import {
  LAUNCHER_IPC_CHANNELS,
  LAUNCHER_SURFACE_IPC_CHANNELS,
  parseLauncherCancelActionArgs,
  parseLauncherInvokeActionArgs,
  parseLauncherSearchArgs,
  type LauncherInvokeResult,
  type LauncherSearchResponse,
  type LauncherSurfaceSettings,
} from './launcher-contract.ts'
import type { LauncherCoreSearchSection, LauncherCoreStatus, LauncherSearchOptions } from './launcher-core-search.ts'
import type { LauncherIpcGuard, LauncherIpcMain } from './launcher-window-ipc.ts'
import { registerLauncherOwnedIpcHandlers } from './launcher-window-ipc.ts'
import { LinearRegistrationRequiredError, type UserRaycastRootCommandInfo } from './user-raycast-contract.ts'

export type LauncherSearchProvider = (
  searchTerm: string,
  options: LauncherSearchOptions,
) => Promise<Readonly<{
  after: readonly LauncherInternalResultItem[]
  before: readonly LauncherInternalResultItem[]
  sections: readonly LauncherCoreSearchSection[]
  status: LauncherCoreStatus
}>>

type LauncherActions = Pick<LauncherActionStore, 'cancel' | 'invoke' | 'publish'>
export type LauncherSearchIpcRegistration = (() => void) & Readonly<{
  supersedeSearch: (owner: LauncherActionOwner) => void
}>

type LauncherSearchIpcArgs = Readonly<{
  actions: LauncherActions
  guard: LauncherIpcGuard
  ipcMain: LauncherIpcMain
  search: LauncherSearchProvider
  allowPublication?: (owner: LauncherActionOwner) => boolean
  onPublished?: (owner: LauncherActionOwner, resultSetId: string, items: readonly LauncherInternalResultItem[]) => void
  commandInfo?: (input: Readonly<{ actionId: string; resultSetId: string; owner: LauncherActionOwner }>) => UserRaycastRootCommandInfo
  surface?: Readonly<{
    getLocalExtensionSettings?: () => unknown
    getSettings: () => LauncherSurfaceSettings
    recordSearch: (query: string) => Promise<LauncherSurfaceSettings> | LauncherSurfaceSettings
  }>
}>

function senderId(event: unknown, owner: LauncherActionOwner): number {
  const sender = (event as { sender?: unknown } | null)?.sender
  if (typeof sender !== 'object' || sender === null) throw new Error('Launcher IPC sender is unavailable')
  return owner.webContentsId
}

function assertNoArguments(channel: string, args: readonly unknown[]): void {
  if (args.length !== 0) throw new Error(`${channel} does not accept arguments`)
}

function operationFailure(): Error {
  return new Error('TockLauncher operation failed')
}

export function registerLauncherIpcHandlers(args: LauncherSearchIpcArgs): LauncherSearchIpcRegistration {
  const latestSearchTokens = new Map<number, object>()
  let disposed = false
  const assertActiveOwner = (event: unknown): LauncherActionOwner => {
    if (disposed) throw operationFailure()
    return args.guard.assert(event, 'launcher')
  }
  const registrations: Array<[string, (...args: any[]) => unknown]> = [
    [LAUNCHER_IPC_CHANNELS.commandInfo, (event: unknown, input: unknown, ...extra: unknown[]) => {
      const owner = assertActiveOwner(event)
      assertNoArguments(LAUNCHER_IPC_CHANNELS.commandInfo, extra)
      const request = parseLauncherCancelActionArgs(input)
      try {
        if (!args.commandInfo) throw operationFailure()
        return args.commandInfo({ ...request, owner })
      } catch { throw operationFailure() }
    }],
    [
      LAUNCHER_IPC_CHANNELS.search,
      async (event: unknown, input: unknown, ...extra: unknown[]): Promise<LauncherSearchResponse> => {
        const owner = assertActiveOwner(event)
        assertNoArguments(LAUNCHER_IPC_CHANNELS.search, extra)
        const request = parseLauncherSearchArgs(input)
        const token = Object.freeze({})
        const id = senderId(event, owner)
        latestSearchTokens.set(id, token)
        let result
        try {
          result = await args.search(request.searchTerm, {
            fuzziness: request.fuzziness,
            maxSearchResultItems: request.maxSearchResultItems,
            searchEngineId: request.searchEngineId,
          })
        } catch { throw operationFailure() }
        if (latestSearchTokens.get(id) !== token) throw new Error('TockLauncher search was superseded')
        const activeOwner = assertActiveOwner(event)
        if (activeOwner.webContentsId !== owner.webContentsId) {
          throw new Error('TockLauncher search owner changed')
        }
        const beforeCount = result.before.length
        const internalItems = result.sections.flatMap(section => section.items)
        const legacyItems = [...result.before, ...result.after]
        if (internalItems.length !== legacyItems.length || internalItems.some((item, index) => item.id !== legacyItems[index]?.id)) {
          throw operationFailure()
        }
        let published
        try {
          if (args.allowPublication && !args.allowPublication(activeOwner)) throw operationFailure()
          published = args.actions.publish({
            items: internalItems,
            owner: activeOwner,
          })
        } catch { throw operationFailure() }
        let sectionOffset = 0
        const sections = result.sections.map(section => {
          const items = published.items.slice(sectionOffset, sectionOffset + section.items.length)
          sectionOffset += section.items.length
          return Object.freeze({ id: section.id, items: Object.freeze(items) })
        })
        if (sectionOffset !== published.items.length || published.items.length !== result.before.length + result.after.length) {
          throw operationFailure()
        }
        try { args.onPublished?.(activeOwner, published.resultSetId, internalItems) }
        catch { /* Image observation cannot change search or action publication. */ }
        return Object.freeze({
          after: Object.freeze(published.items.slice(beforeCount)),
          before: Object.freeze(published.items.slice(0, beforeCount)),
          resultSetId: published.resultSetId,
          sections: Object.freeze(sections),
          status: result.status,
        })
      },
    ],
    [
      LAUNCHER_IPC_CHANNELS.cancelAction,
      async (event: unknown, input: unknown, ...extra: unknown[]): Promise<Readonly<{ ok: true }>> => {
        const owner = assertActiveOwner(event)
        assertNoArguments(LAUNCHER_IPC_CHANNELS.cancelAction, extra)
        const { actionId, resultSetId } = parseLauncherCancelActionArgs(input)
        try {
          return await args.actions.cancel({ actionId, owner, resultSetId })
        } catch { throw operationFailure() }
      },
    ],
    [
      LAUNCHER_IPC_CHANNELS.invokeAction,
      async (event: unknown, input: unknown, ...extra: unknown[]): Promise<LauncherInvokeResult> => {
        const owner = assertActiveOwner(event)
        assertNoArguments(LAUNCHER_IPC_CHANNELS.invokeAction, extra)
        // Fence searches already waiting in main before consuming the action. The action store
        // also rejects publication while the consumed action remains active.
        latestSearchTokens.set(senderId(event, owner), Object.freeze({}))
        const { actionId, commandInput } = parseLauncherInvokeActionArgs(input)
        try {
          return await args.actions.invoke({ actionId, owner, ...(commandInput ? { commandInput } : {}) })
        } catch (error) {
          if (error instanceof LauncherActionExpiredError) return Object.freeze({ ok: false as const, reason: 'expired' as const })
          if (error instanceof LinearRegistrationRequiredError) return Object.freeze({ ok: false,
            reason: error.action ? 'linear-action-registration-required' : 'linear-registration-required' } as const)
          throw operationFailure()
        }
      },
    ],
  ]
  if (args.surface !== undefined) {
    registrations.push(
      [LAUNCHER_SURFACE_IPC_CHANNELS.getLocalExtensionSettings, (event: unknown, ...rawArgs: unknown[]): unknown => {
        assertActiveOwner(event)
        assertNoArguments(LAUNCHER_SURFACE_IPC_CHANNELS.getLocalExtensionSettings, rawArgs)
        try {
          if (args.surface!.getLocalExtensionSettings === undefined) throw new Error('Local extension settings are unavailable')
          return args.surface!.getLocalExtensionSettings()
        } catch { throw operationFailure() }
      }],
      [LAUNCHER_SURFACE_IPC_CHANNELS.getSettings, (event: unknown, ...rawArgs: unknown[]): LauncherSurfaceSettings => {
        assertActiveOwner(event)
        assertNoArguments(LAUNCHER_SURFACE_IPC_CHANNELS.getSettings, rawArgs)
        try { return args.surface!.getSettings() }
        catch { throw operationFailure() }
      }],
      [LAUNCHER_SURFACE_IPC_CHANNELS.recordSearch, async (event: unknown, rawQuery: unknown, ...extra: unknown[]): Promise<LauncherSurfaceSettings> => {
        assertActiveOwner(event)
        assertNoArguments(LAUNCHER_SURFACE_IPC_CHANNELS.recordSearch, extra)
        if (typeof rawQuery !== 'string' || rawQuery.length > 512 || /[\0\r\n]/u.test(rawQuery)) throw new Error('Invalid launcher search history query')
        try { return await args.surface!.recordSearch(rawQuery) }
        catch { throw operationFailure() }
      }],
    )
  }
  const dispose = registerLauncherOwnedIpcHandlers(args.ipcMain, registrations)
  return Object.freeze(Object.assign(() => {
    if (disposed) return
    disposed = true
    latestSearchTokens.clear()
    dispose()
  }, {
    // Host-only: a shortcut may replace root results without issuing a renderer search.
    supersedeSearch: (owner: LauncherActionOwner): void => {
      if (disposed) throw Error('TockLauncher search is closed')
      if (owner.role !== 'launcher' || !Number.isSafeInteger(owner.webContentsId) || owner.webContentsId <= 0) throw Error('Invalid launcher search owner')
      latestSearchTokens.delete(owner.webContentsId)
    },
  }))
}
