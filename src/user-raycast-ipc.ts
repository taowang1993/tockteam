import { USER_RAYCAST_IPC, isUserRaycastApproval, isUserRaycastCandidate, isUserRaycastEvent, isUserRaycastMutation, isUserRaycastSourceCandidate, isUserRaycastSourceSelection, isUserRaycastStatus, snapshotUserRaycastOpenRequest, snapshotUserRaycastSelection, snapshotUserRaycastMutation, type UserRaycastSelection, type UserRaycastOpenRequest, type UserRaycastEvent, type UserRaycastMutation, type UserRaycastStatus } from './user-raycast-contract.ts'
import type { UserRaycastCandidate } from './user-raycast-install.ts'
import type { UserRaycastSourceCandidate } from './user-raycast-registry.ts'
import type { UserRaycastOwner } from './user-raycast-manager.ts'
import type { LauncherIpcGuard, LauncherIpcMain, LauncherIpcHandler } from './launcher-window-ipc.ts'
import { registerLauncherOwnedIpcHandlers } from './launcher-window-ipc.ts'
import { USER_RAYCAST_PREFERENCE_IPC, snapshotUserRaycastPreferencePick, snapshotUserRaycastPreferencePicked, snapshotUserRaycastPreferenceRequest, snapshotUserRaycastPreferenceUpdate, snapshotUserRaycastPreferenceView, type UserRaycastPreferencePick, type UserRaycastPreferencePicked, type UserRaycastPreferenceRequest, type UserRaycastPreferenceUpdate, type UserRaycastPreferenceView } from './user-raycast-preference-contract.ts'
import { snapshotUserRaycastPreferenceDismiss, snapshotUserRaycastPreferencePresented, type UserRaycastPreferenceDismiss, type UserRaycastPreferencePresented } from './user-raycast-preference-contract.ts'
import { USER_RAYCAST_COMMAND_ALIAS_IPC, snapshotUserRaycastCommandAliasUpdate, type UserRaycastCommandAliasUpdate } from './user-raycast-command-alias-contract.ts'
import { USER_RAYCAST_COMMAND_SHORTCUT_IPC, snapshotUserRaycastCommandShortcutUpdate, type UserRaycastCommandShortcutUpdate } from './user-raycast-command-shortcut-contract.ts'
import { USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC, snapshotUserRaycastCommandShortcutRecordingStart, snapshotUserRaycastCommandShortcutRecordingLease,
  snapshotUserRaycastCommandShortcutRecordingEnd, snapshotUserRaycastCommandShortcutRecordingAck,
  type UserRaycastCommandShortcutRecordingStart, type UserRaycastCommandShortcutRecordingLease,
  type UserRaycastCommandShortcutRecordingEnd, type UserRaycastCommandShortcutRecordingAck } from './user-raycast-command-shortcut-recording-contract.ts'
import { LauncherCommandSettingsRecoveryError, LAUNCHER_COMMAND_SETTINGS_RECOVERY_MESSAGE } from './launcher-command-settings-retirement.ts'
import { USER_RAYCAST_COMMAND_VISIBILITY_IPC, snapshotUserRaycastCommandVisibilityUpdate, type UserRaycastCommandVisibilityUpdate } from './user-raycast-command-visibility-contract.ts'
import { USER_RAYCAST_EXTENSION_VISIBILITY_IPC, snapshotUserRaycastExtensionVisibilityUpdate, type UserRaycastExtensionVisibilityUpdate } from './user-raycast-extension-visibility-contract.ts'
import { USER_RAYCAST_LAUNCHER_VISIBILITY_IPC, snapshotUserRaycastLauncherVisibilityUpdate, type UserRaycastLauncherVisibilityUpdate } from './user-raycast-launcher-visibility-contract.ts'
import { USER_RAYCAST_SAVED_TEXT_ACTION_REMOVE_IPC, snapshotUserRaycastSavedTextActionRemoval, type UserRaycastSavedTextActionRemoval } from './user-raycast-saved-text-actions-contract.ts'
import { USER_RAYCAST_EXTENSION_APPEARANCE_IPC, snapshotUserRaycastExtensionAppearanceUpdate, type UserRaycastExtensionAppearanceUpdate } from './user-raycast-extension-appearance-contract.ts'
import { snapshotLauncherExtensionAppearance, type LauncherExtensionAppearance } from './launcher-extension-appearances.ts'
import { USER_RAYCAST_SYMBOL_PICKER_IPC, snapshotUserRaycastSymbolCatalogRequest, snapshotUserRaycastSymbolCatalogPage, snapshotUserRaycastSymbolPreview, type UserRaycastSymbolCatalogRequest, type UserRaycastSymbolCatalogPage, type UserRaycastSymbolPreview } from './user-raycast-symbol-picker-contract.ts'
import { USER_RAYCAST_BUILD_STORAGE_IPC, snapshotUserRaycastBuildStorageListRequest, snapshotUserRaycastBuildStorageMeasureRequest, snapshotUserRaycastBuildStorageRemovalRequest,
  snapshotUserRaycastBuildStoragePage, snapshotUserRaycastBuildStorageMeasurements, snapshotUserRaycastBuildStorageRemoval,
  type UserRaycastBuildStorageListRequest, type UserRaycastBuildStorageMeasureRequest, type UserRaycastBuildStorageRemovalRequest } from './user-raycast-build-storage-contract.ts'
import type { UserRaycastBuildStoragePage, UserRaycastBuildStorageRemoval } from './user-raycast-build-storage-controller.ts'
import type { UserRaycastBuildStorageMeasurement } from './user-raycast-build-storage-protocol.ts'

export function registerUserRaycastIpcHandlers(args: Readonly<{
  guard: LauncherIpcGuard
  ipcMain: LauncherIpcMain
  getState: (isCurrent: () => boolean) => UserRaycastStatus | Promise<UserRaycastStatus>
  choose: (owner: UserRaycastOwner) => Promise<UserRaycastCandidate | undefined>
  sourcePrepare: (owner: UserRaycastOwner, selection: Readonly<{ extensionId: string; command: string }>) => Promise<UserRaycastSourceCandidate>
  sourceBuild: (owner: UserRaycastOwner, digest: string, isCurrent: () => boolean) => Promise<UserRaycastStatus>
  approve: (owner: UserRaycastOwner, digest: string, isCurrent: () => boolean) => Promise<UserRaycastStatus>
  select?: (owner: UserRaycastOwner, selection: UserRaycastSelection) => Promise<UserRaycastStatus>
  mutate: (action: UserRaycastMutation, selection: UserRaycastSelection | undefined, owner: UserRaycastOwner, command?: string) => Promise<UserRaycastStatus> | UserRaycastStatus
  open: (owner: UserRaycastOwner, request?: UserRaycastOpenRequest) => Promise<void>
  send: (owner: UserRaycastOwner, event: UserRaycastEvent) => void | Promise<void>
  close: (owner: UserRaycastOwner) => Promise<void>
  commandAliasUpdate?: (owner: UserRaycastOwner, request: UserRaycastCommandAliasUpdate, isCurrent: () => boolean) => Promise<UserRaycastStatus>
  commandShortcutUpdate?: (owner: UserRaycastOwner, request: UserRaycastCommandShortcutUpdate, isCurrent: () => boolean) => Promise<UserRaycastStatus>
  commandShortcutRecordingBegin?: (owner: UserRaycastOwner, request: UserRaycastCommandShortcutRecordingStart, isCurrent: () => boolean) => Promise<UserRaycastCommandShortcutRecordingLease>
  commandShortcutRecordingEnd?: (owner: UserRaycastOwner, request: UserRaycastCommandShortcutRecordingEnd, isCurrent: () => boolean) => void | Promise<void>
  commandShortcutRecordingAck?: (owner: UserRaycastOwner, request: UserRaycastCommandShortcutRecordingAck, isCurrent: () => boolean) => void | Promise<void>
  commandShortcutRecordingDisposed?: () => void
  commandVisibilityUpdate?: (owner: UserRaycastOwner, request: UserRaycastCommandVisibilityUpdate, isCurrent: () => boolean) => Promise<UserRaycastStatus>
  extensionVisibilityUpdate?: (owner: UserRaycastOwner, request: UserRaycastExtensionVisibilityUpdate, isCurrent: () => boolean) => Promise<UserRaycastStatus>
  launcherVisibilityUpdate?: (owner: UserRaycastOwner, request: UserRaycastLauncherVisibilityUpdate, isCurrent: () => boolean) => Promise<UserRaycastStatus>
  savedTextActionRemove?: (owner: UserRaycastOwner, request: UserRaycastSavedTextActionRemoval, isCurrent: () => boolean) => Promise<UserRaycastStatus>
  extensionAppearanceUpdate?: (owner: UserRaycastOwner, request: UserRaycastExtensionAppearanceUpdate, isCurrent: () => boolean) => Promise<UserRaycastStatus>
  symbolCatalog?: (owner: UserRaycastOwner, request: UserRaycastSymbolCatalogRequest, isCurrent: () => boolean) => Promise<UserRaycastSymbolCatalogPage>
  symbolPreview?: (owner: UserRaycastOwner, appearance: LauncherExtensionAppearance, isCurrent: () => boolean) => Promise<UserRaycastSymbolPreview>
  buildStorageList?: (owner: UserRaycastOwner, request: UserRaycastBuildStorageListRequest, isCurrent: () => boolean) => Promise<UserRaycastBuildStoragePage>
  buildStorageMeasure?: (owner: UserRaycastOwner, request: UserRaycastBuildStorageMeasureRequest, isCurrent: () => boolean) => Promise<readonly UserRaycastBuildStorageMeasurement[]>
  buildStorageRemove?: (owner: UserRaycastOwner, request: UserRaycastBuildStorageRemovalRequest, isCurrent: () => boolean) => Promise<UserRaycastBuildStorageRemoval>
  buildStorageDisposed?: () => void
  reportCommandSettingsError?: (error: LauncherCommandSettingsRecoveryError) => void
  preferencesGet?: (owner: UserRaycastOwner, request: UserRaycastPreferenceRequest) => UserRaycastPreferenceView
  preferencesUpdate?: (owner: UserRaycastOwner, request: UserRaycastPreferenceUpdate) => Promise<UserRaycastPreferenceView>
  preferencesPick?: (owner: UserRaycastOwner, request: UserRaycastPreferencePick) => Promise<UserRaycastPreferencePicked>
  preferencesTarget?: (owner: UserRaycastOwner, request: UserRaycastPreferenceRequest) => boolean
  preferencesPresented?: (owner: UserRaycastOwner, request: UserRaycastPreferencePresented) => void
  preferencesDismiss?: (owner: UserRaycastOwner, request: UserRaycastPreferenceDismiss) => void | Promise<void>
}>): () => void {
  let disposed = false
  const noArgs = (name: string, extra: unknown[]): void => { if (extra.length) throw new Error(`${name} accepts no arguments`) }
  const assertOwner = (event: unknown, owner: UserRaycastOwner): void => {
    if (disposed) throw Error('Extension IPC is unavailable')
    if (args.guard.assert(event, 'launcher').webContentsId !== owner.webContentsId) throw new Error('Extension owner changed')
  }
  const recordingOwner = (event: unknown): UserRaycastOwner => {
    if (disposed) throw Error('Extension IPC is unavailable')
    return args.guard.assert(event, 'launcher')
  }
  const recordingCurrent = (event: unknown, owner: UserRaycastOwner) => () => { try { assertOwner(event, owner); return true } catch { return false } }
  const readState = async (event: unknown, owner: UserRaycastOwner): Promise<UserRaycastStatus> => {
    const isCurrent = () => { try { assertOwner(event, owner); return true } catch { return false } }
    let result: UserRaycastStatus
    try { result = await args.getState(isCurrent) }
    catch { assertOwner(event, owner); throw new Error('Installed extension details could not be read. Review or recover this installation.') }
    assertOwner(event, owner)
    if (!isUserRaycastStatus(result)) throw new Error('Invalid extension state')
    return result
  }
  const preferenceTarget = async (event: unknown, owner: UserRaycastOwner, request: UserRaycastPreferenceRequest): Promise<boolean> => {
    const state = await readState(event, owner)
    assertOwner(event, owner)
    if (state.installed && state.selectedId === request.id && state.digest === request.digest) return true
    try { return args.preferencesTarget?.(owner, request) === true } catch { return false }
  }
  const dispose = registerLauncherOwnedIpcHandlers(args.ipcMain, [
    [USER_RAYCAST_BUILD_STORAGE_IPC.list, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'), request = snapshotUserRaycastBuildStorageListRequest(raw)
      assertOwner(event, owner)
      if (extra.length || !request || !args.buildStorageList) throw Error('Invalid build storage request')
      const isCurrent = () => { try { assertOwner(event, owner); return true } catch { return false } }
      let result: unknown
      try { result = await args.buildStorageList(owner, request, isCurrent) }
      catch { assertOwner(event, owner); throw Error('Build storage could not be read. Try again.') }
      assertOwner(event, owner)
      const page = snapshotUserRaycastBuildStoragePage(result, request)
      if (!page) throw Error('Invalid build storage confirmation')
      return page
    }],
    [USER_RAYCAST_BUILD_STORAGE_IPC.measure, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'), request = snapshotUserRaycastBuildStorageMeasureRequest(raw)
      assertOwner(event, owner)
      if (extra.length || !request || !args.buildStorageMeasure) throw Error('Invalid build storage request')
      const isCurrent = () => { try { assertOwner(event, owner); return true } catch { return false } }
      let result: unknown
      try { result = await args.buildStorageMeasure(owner, request, isCurrent) }
      catch { assertOwner(event, owner); throw Error('Build storage could not be measured. Try again.') }
      assertOwner(event, owner)
      const measurements = snapshotUserRaycastBuildStorageMeasurements(result, request)
      if (!measurements) throw Error('Invalid build storage confirmation')
      return measurements
    }],
    [USER_RAYCAST_BUILD_STORAGE_IPC.remove, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'), request = snapshotUserRaycastBuildStorageRemovalRequest(raw)
      assertOwner(event, owner)
      if (extra.length || !request || !args.buildStorageRemove) throw Error('Invalid build storage request')
      const isCurrent = () => { try { assertOwner(event, owner); return true } catch { return false } }
      let result: unknown
      try { result = await args.buildStorageRemove(owner, request, isCurrent) }
      catch { assertOwner(event, owner); throw Error('Build storage removal could not be confirmed. Reload its details and try again.') }
      assertOwner(event, owner)
      const removal = snapshotUserRaycastBuildStorageRemoval(result, request)
      if (!removal) throw Error('Invalid build storage confirmation')
      return removal
    }],
    [USER_RAYCAST_SYMBOL_PICKER_IPC.catalog, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'), request = snapshotUserRaycastSymbolCatalogRequest(raw)
      if (extra.length || !request || !args.symbolCatalog) throw Error('Invalid symbol catalog request')
      const isCurrent = () => { try { assertOwner(event, owner); return true } catch { return false } }
      let result: UserRaycastSymbolCatalogPage
      try { result = await args.symbolCatalog(owner, request, isCurrent) }
      catch { assertOwner(event, owner); throw Error('Symbol choices could not be read. Try again.') }
      assertOwner(event, owner)
      const page = snapshotUserRaycastSymbolCatalogPage(result)
      if (!page || JSON.stringify(page.request) !== JSON.stringify(request)) throw Error('Symbol choices changed before confirmation')
      return page
    }],
    [USER_RAYCAST_SYMBOL_PICKER_IPC.preview, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'), appearance = snapshotLauncherExtensionAppearance(raw)
      if (extra.length || !appearance || !args.symbolPreview) throw Error('Invalid symbol preview request')
      const isCurrent = () => { try { assertOwner(event, owner); return true } catch { return false } }
      let result: UserRaycastSymbolPreview
      try { result = await args.symbolPreview(owner, appearance, isCurrent) }
      catch { assertOwner(event, owner); throw Error('The icon preview could not be prepared. Try another symbol.') }
      assertOwner(event, owner)
      const preview = snapshotUserRaycastSymbolPreview(result)
      if (!preview || JSON.stringify(preview.appearance) !== JSON.stringify(appearance)) throw Error('The icon preview changed before confirmation')
      return preview
    }],
    [USER_RAYCAST_EXTENSION_APPEARANCE_IPC, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'), request = snapshotUserRaycastExtensionAppearanceUpdate(raw)
      if (extra.length || !request || !args.extensionAppearanceUpdate) throw Error('Invalid extension icon update')
      const state = await readState(event, owner)
      if (!state.installed || state.selectedId !== request.id || state.digest !== request.digest || !Object.hasOwn(state, 'extensionAppearance')
        || JSON.stringify(state.extensionAppearance) !== JSON.stringify(request.previousAppearance)) throw Error('The extension icon changed. Reload its details.')
      const isCurrent = () => { try { assertOwner(event, owner); return true } catch { return false } }
      let next: UserRaycastStatus
      try { next = await args.extensionAppearanceUpdate(owner, request, isCurrent) }
      catch { assertOwner(event, owner); throw Error('The extension icon could not be confirmed. Reload its details and try again.') }
      assertOwner(event, owner)
      if (!isUserRaycastStatus(next) || next.selectedId !== request.id || next.digest !== request.digest || !Object.hasOwn(next, 'extensionAppearance')
        || JSON.stringify(next.extensionAppearance) !== JSON.stringify(request.appearance)) throw Error('The extension icon changed before confirmation')
      return next
    }],
    [USER_RAYCAST_SAVED_TEXT_ACTION_REMOVE_IPC, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'), request = snapshotUserRaycastSavedTextActionRemoval(raw)
      if (extra.length || !request || !args.savedTextActionRemove) throw Error('Invalid saved text-action removal')
      const state = await readState(event, owner)
      const choices = state.savedTextActions?.map(({ installationId, command }) => ({ installationId, command }))
      if (JSON.stringify(choices) !== JSON.stringify(request.previousChoices)) throw Error('Saved text actions changed. Reload their details.')
      const isCurrent = () => { try { assertOwner(event, owner); return true } catch { return false } }
      let next: UserRaycastStatus
      try { next = await args.savedTextActionRemove(owner, request, isCurrent) }
      catch { assertOwner(event, owner); throw Error('Saved text-action removal could not be confirmed. Reload the extension details and try again.') }
      assertOwner(event, owner)
      const expected = request.previousChoices.filter(choice => choice.installationId !== request.installationId || choice.command !== request.command)
      if (!isUserRaycastStatus(next) || JSON.stringify(next.savedTextActions?.map(({ installationId, command }) => ({ installationId, command }))) !== JSON.stringify(expected)) throw Error('Saved text actions changed before confirmation')
      return next
    }],
    [USER_RAYCAST_LAUNCHER_VISIBILITY_IPC, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'), request = snapshotUserRaycastLauncherVisibilityUpdate(raw)
      if (extra.length || !request || !args.launcherVisibilityUpdate) throw Error('Invalid launcher visibility update')
      const state = await readState(event, owner)
      if (state.launcherCommandsVisible !== request.previousVisible) throw Error('Launcher visibility changed. Reload the extension details.')
      const isCurrent = () => { try { assertOwner(event, owner); return true } catch { return false } }
      let next: UserRaycastStatus
      try { next = await args.launcherVisibilityUpdate(owner, request, isCurrent) }
      catch { assertOwner(event, owner); throw Error('Launcher visibility could not be confirmed. Reload the extension details and try again.') }
      assertOwner(event, owner)
      if (!isUserRaycastStatus(next) || next.launcherCommandsVisible !== request.visible) throw Error('Launcher visibility changed before confirmation')
      return next
    }],
    [USER_RAYCAST_EXTENSION_VISIBILITY_IPC, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'), request = snapshotUserRaycastExtensionVisibilityUpdate(raw)
      if (extra.length || !request || !args.extensionVisibilityUpdate) throw Error('Invalid extension visibility update')
      const state = await readState(event, owner)
      if (!state.installed || state.selectedId !== request.id || state.digest !== request.digest
        || state.commandVisibility?.length !== request.previousVisibility.length
        || !state.commandVisibility.every((command, index) => command.command === request.previousVisibility[index]?.command && command.visible === request.previousVisibility[index]?.visible)) throw Error('The command list or visibility changed. Reload the extension details.')
      const isCurrent = () => { try { assertOwner(event, owner); return true } catch { return false } }
      let next: UserRaycastStatus
      try { next = await args.extensionVisibilityUpdate(owner, request, isCurrent) }
      catch { assertOwner(event, owner); throw Error('Extension visibility could not be saved. Reload the extension details and try again.') }
      assertOwner(event, owner)
      if (!isUserRaycastStatus(next) || next.selectedId !== request.id || next.digest !== request.digest
        || next.commandVisibility?.length !== request.previousVisibility.length
        || !next.commandVisibility.every((command, index) => command.command === request.previousVisibility[index]?.command && command.visible === request.visible)) throw Error('Extension visibility changed before confirmation')
      return next
    }],
    [USER_RAYCAST_COMMAND_VISIBILITY_IPC, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'), request = snapshotUserRaycastCommandVisibilityUpdate(raw)
      if (extra.length || !request || !args.commandVisibilityUpdate) throw Error('Invalid command visibility update')
      const state = await readState(event, owner)
      if (!state.installed || state.selectedId !== request.id || state.digest !== request.digest
        || state.commandVisibility?.find(command => command.command === request.command)?.visible !== request.previousVisible) throw Error('The command visibility changed. Reload the extension details.')
      const isCurrent = () => { try { assertOwner(event, owner); return true } catch { return false } }
      let next: UserRaycastStatus
      try { next = await args.commandVisibilityUpdate(owner, request, isCurrent) }
      catch { assertOwner(event, owner); throw Error('Command visibility could not be saved. Reload the extension details and try again.') }
      assertOwner(event, owner)
      if (!isUserRaycastStatus(next) || next.selectedId !== request.id || next.digest !== request.digest
        || next.commandVisibility?.find(command => command.command === request.command)?.visible !== request.visible) throw Error('Command visibility changed before confirmation')
      return next
    }],
    [USER_RAYCAST_COMMAND_ALIAS_IPC, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'), request = snapshotUserRaycastCommandAliasUpdate(raw)
      if (extra.length || !request || !args.commandAliasUpdate) throw Error('Invalid command nickname update')
      const state = await readState(event, owner)
      if (!state.installed || state.selectedId !== request.id || state.digest !== request.digest
        || !state.commandAliases?.some(command => command.command === request.command)) throw Error('The installed command changed. Reload its nickname.')
      const isCurrent = () => { try { assertOwner(event, owner); return true } catch { return false } }
      let next: UserRaycastStatus
      try { next = await args.commandAliasUpdate(owner, request, isCurrent) }
      catch { assertOwner(event, owner); throw Error('Command nickname could not be saved. Reload the extension details and try again.') }
      assertOwner(event, owner)
      if (!isUserRaycastStatus(next) || next.selectedId !== request.id || next.digest !== request.digest
        || next.commandAliases?.find(command => command.command === request.command)?.alias !== request.alias) throw Error('Command nickname changed before confirmation')
      return next
    }],
    [USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.begin, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = recordingOwner(event), request = snapshotUserRaycastCommandShortcutRecordingStart(raw)
      if (extra.length || !request || !args.commandShortcutRecordingBegin) throw Error('Invalid shortcut recording request')
      let value: unknown
      try { value = await args.commandShortcutRecordingBegin(owner, request, recordingCurrent(event, owner)) }
      catch { assertOwner(event, owner); throw Error('Command shortcut recording could not be started. Try again.') }
      assertOwner(event, owner)
      const lease = snapshotUserRaycastCommandShortcutRecordingLease(value)
      if (!lease || !(['requestId', 'id', 'digest', 'command', 'previousAccelerator'] as const).every(key => lease[key] === request[key])) {
        if (lease?.requestId === request.requestId && args.commandShortcutRecordingEnd) {
          const cancel = snapshotUserRaycastCommandShortcutRecordingEnd({ type: 'cancel', requestId: request.requestId, nonce: lease.nonce })!
          try { void Promise.resolve(args.commandShortcutRecordingEnd(owner, cancel, recordingCurrent(event, owner))).catch(() => {}) }
          catch { /* Withdrawing this lease must not replace the confirmation error. */ }
        }
        throw Error('Shortcut recording changed before confirmation')
      }
      return lease
    }],
    [USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.end, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = recordingOwner(event), request = snapshotUserRaycastCommandShortcutRecordingEnd(raw)
      if (extra.length || !request || !args.commandShortcutRecordingEnd) throw Error('Invalid shortcut recording completion')
      let result: unknown
      try { result = await args.commandShortcutRecordingEnd(owner, request, recordingCurrent(event, owner)) }
      catch { assertOwner(event, owner); throw Error('Command shortcut recording could not be ended. Try again.') }
      assertOwner(event, owner)
      if (result !== undefined) throw Error('Invalid shortcut recording completion confirmation')
    }],
    [USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.ack, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = recordingOwner(event), request = snapshotUserRaycastCommandShortcutRecordingAck(raw)
      if (extra.length || !request || !args.commandShortcutRecordingAck) throw Error('Invalid shortcut recording acknowledgement')
      let result: unknown
      try { result = await args.commandShortcutRecordingAck(owner, request, recordingCurrent(event, owner)) }
      catch { assertOwner(event, owner); throw Error('Command shortcut recording acknowledgement could not be confirmed. Try again.') }
      assertOwner(event, owner)
      if (result !== undefined) throw Error('Invalid shortcut recording acknowledgement confirmation')
    }],
    [USER_RAYCAST_COMMAND_SHORTCUT_IPC, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'), request = snapshotUserRaycastCommandShortcutUpdate(raw)
      if (extra.length || !request || !args.commandShortcutUpdate) throw Error('Invalid command shortcut update')
      const state = await readState(event, owner), command = state.commandShortcuts?.find(command => command.command === request.command)
      if (!state.installed || state.selectedId !== request.id || state.digest !== request.digest || !command
        || command.accelerator !== request.previousAccelerator || request.accelerator && !command.canAssign) throw Error('The command shortcut changed. Reload the extension details.')
      const isCurrent = () => { try { assertOwner(event, owner); return true } catch { return false } }
      let next: UserRaycastStatus
      try { next = await args.commandShortcutUpdate(owner, request, isCurrent) }
      catch { assertOwner(event, owner); throw Error('Command shortcut could not be saved. Reload the extension details and try again.') }
      assertOwner(event, owner)
      if (!isUserRaycastStatus(next) || next.selectedId !== request.id || next.digest !== request.digest || !next.commandShortcuts
        || (next.commandShortcuts.find(command => command.command === request.command)?.accelerator ?? '') !== request.accelerator) throw Error('Command shortcut changed before confirmation')
      return next
    }],
    ...(['applied', 'dismiss'] as const).map((kind): [string, LauncherIpcHandler] => [USER_RAYCAST_PREFERENCE_IPC[kind], async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher')
      if (extra.length) throw Error('Invalid extension preference presentation')
      const request = kind === 'applied' ? snapshotUserRaycastPreferencePresented(raw) : snapshotUserRaycastPreferenceDismiss(raw)
      try {
        if (kind === 'applied') {
          if (!args.preferencesPresented) throw Error('Unavailable')
          args.preferencesPresented(owner, request as UserRaycastPreferencePresented)
        } else {
          if (!args.preferencesDismiss) throw Error('Unavailable')
          await args.preferencesDismiss(owner, request)
        }
      } catch { throw Error('Extension preference presentation could not be confirmed') }
      if (args.guard.assert(event, 'launcher').webContentsId !== owner.webContentsId) throw Error('Extension preference owner changed')
      return Object.freeze({ ok: true as const })
    }]),
    ...(['get', 'update'] as const).map((kind): [string, LauncherIpcHandler] => [USER_RAYCAST_PREFERENCE_IPC[kind], async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher')
      if (extra.length) throw Error('Invalid extension preference request')
      const request = kind === 'get' ? snapshotUserRaycastPreferenceRequest(raw) : snapshotUserRaycastPreferenceUpdate(raw)
      if (!await preferenceTarget(event, owner, request)) throw Error('The installed selection changed. Reopen its settings.')
      assertOwner(event, owner)
      let result: UserRaycastPreferenceView
      try {
        result = kind === 'get' ? args.preferencesGet!(owner, request) : await args.preferencesUpdate!(owner, request as UserRaycastPreferenceUpdate)
      } catch { throw Error('Extension preferences could not be read or saved. Reopen their settings and try again.') }
      if (args.guard.assert(event, 'launcher').webContentsId !== owner.webContentsId) throw Error('Extension preference owner changed')
      const next = snapshotUserRaycastPreferenceView(result)
      if (!await preferenceTarget(event, owner, request) || next.id !== request.id || next.digest !== request.digest || next.command !== request.command) throw Error('Extension preference identity changed')
      assertOwner(event, owner)
      return next
    }]),
    [USER_RAYCAST_PREFERENCE_IPC.pick, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher')
      if (extra.length) throw Error('Invalid preference chooser request')
      const request = snapshotUserRaycastPreferencePick(raw)
      if (!await preferenceTarget(event, owner, request)) throw Error('The installed selection changed. Reopen its settings.')
      assertOwner(event, owner)
      let result: UserRaycastPreferencePicked
      try { result = await args.preferencesPick!(owner, request) }
      catch { throw Error('The file, folder or application could not be chosen. Your changes are still here.') }
      if (args.guard.assert(event, 'launcher').webContentsId !== owner.webContentsId) throw Error('Preference chooser owner changed')
      const next = snapshotUserRaycastPreferencePicked(result)
      if (!await preferenceTarget(event, owner, request) || next.id !== request.id
        || next.digest !== request.digest || next.command !== request.command || next.revision !== request.revision || next.name !== request.name) throw Error('Preference chooser identity changed')
      assertOwner(event, owner)
      return next
    }],
    [USER_RAYCAST_IPC.state, (event: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'); noArgs('Extension state', extra)
      return readState(event, owner)
    }],
    [USER_RAYCAST_IPC.choose, async (event: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'); noArgs('Choose extension', extra)
      const result = await args.choose(owner)
      const current = args.guard.assert(event, 'launcher')
      if (current.webContentsId !== owner.webContentsId) throw new Error('Extension owner changed')
      if (result !== undefined && !isUserRaycastCandidate(result)) throw new Error('Invalid chosen extension')
      return result
    }],
    [USER_RAYCAST_IPC.sourcePrepare, async (event: unknown, selection: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher')
      if (extra.length || !isUserRaycastSourceSelection(selection)) throw new Error('Invalid public source selection')
      const result = await args.sourcePrepare(owner, selection)
      if (args.guard.assert(event, 'launcher').webContentsId !== owner.webContentsId || !isUserRaycastSourceCandidate(result)) throw new Error('Invalid public source result or owner')
      return result
    }],
    [USER_RAYCAST_IPC.sourceBuild, async (event: unknown, request: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher')
      if (extra.length || !isUserRaycastApproval(request)) throw new Error('Public source digest must be reviewed again')
      const digest = request.digest, state = await readState(event, owner)
      assertOwner(event, owner)
      if (state.sourceCandidate?.digest !== digest) throw new Error('Public source digest must be reviewed again')
      const isCurrent = () => { try { assertOwner(event, owner); return true } catch { return false } }
      const result = await args.sourceBuild(owner, digest, isCurrent)
      assertOwner(event, owner)
      if (!isUserRaycastStatus(result)) throw new Error('Invalid public source build result or owner')
      return result
    }],
    [USER_RAYCAST_IPC.approve, async (event: unknown, request: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher')
      if (extra.length || !isUserRaycastApproval(request)) throw new Error('Extension digest must be reviewed again')
      const digest = request.digest, state = await readState(event, owner)
      assertOwner(event, owner)
      if (state.candidate?.digest !== digest) throw new Error('Extension digest must be reviewed again')
      const isCurrent = () => { try { assertOwner(event, owner); return true } catch { return false } }
      const result = await args.approve(owner, digest, isCurrent)
      assertOwner(event, owner)
      if (!isUserRaycastStatus(result)) throw new Error('Invalid extension approval result')
      return result
    }],
    [USER_RAYCAST_IPC.select, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'), selection = snapshotUserRaycastSelection(raw)
      if (extra.length || !selection || !args.select) throw new Error('Invalid or changed installation selection')
      const state = await readState(event, owner)
      assertOwner(event, owner)
      if (!state.installations?.some(entry => entry.id === selection.id && entry.digest === selection.digest)) throw new Error('Invalid or changed installation selection')
      let result: UserRaycastStatus
      try { result = await args.select(owner, selection) }
      catch { throw new Error('Could not finish switching extensions. Refresh the list and try again.') }
      if (args.guard.assert(event, 'launcher').webContentsId !== owner.webContentsId || !isUserRaycastStatus(result) || result.selectedId !== selection.id || result.digest !== selection.digest) throw new Error('Installation selection or owner changed')
      return result
    }],
    [USER_RAYCAST_IPC.mutate, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'), request = snapshotUserRaycastMutation(raw)
      const action = request?.action ?? raw, selection = request ? snapshotUserRaycastSelection({ id: request.id, digest: request.digest }) : undefined
      if (extra.length || !isUserRaycastMutation(action) || !request && !['enable', 'disable', 'remove', 'recover'].includes(action)) throw new Error('Invalid extension action')
      const state = await readState(event, owner)
      assertOwner(event, owner)
      if (state.selectedId === undefined ? selection !== undefined : !selection || selection.id !== state.selectedId || selection.digest !== state.digest) throw new Error('The installed selection changed. Refresh it again.')
      let result: UserRaycastStatus
      try { result = await args.mutate(action, selection, owner, request?.command) }
      catch (error) {
        if (error instanceof LauncherCommandSettingsRecoveryError) {
          try { args.reportCommandSettingsError?.(error) } catch { /* Diagnostics cannot replace the original owned failure. */ }
        }
        assertOwner(event, owner)
        if (error instanceof LauncherCommandSettingsRecoveryError) throw Error(LAUNCHER_COMMAND_SETTINGS_RECOVERY_MESSAGE)
        throw new Error('The extension change could not be completed. Refresh the list and try again.')
      }
      if (args.guard.assert(event, 'launcher').webContentsId !== owner.webContentsId || !isUserRaycastStatus(result)) throw new Error('Invalid extension result or owner')
      return result
    }],
    [USER_RAYCAST_IPC.open, async (event: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher')
      const request = extra.length === 1 ? snapshotUserRaycastOpenRequest(extra[0]) : undefined
      if (extra.length > 1 || extra.length === 1 && !request) throw new Error('Invalid extension launch arguments')
      const state = await readState(event, owner)
      assertOwner(event, owner)
      if (state.selectedId !== undefined && request?.installationId !== state.selectedId) throw new Error('The installed selection changed. Review its inputs again.')
      if (!state.installed || !state.enabled) throw new Error('Extension is not approved and enabled')
      if (request && request.digest !== state.digest) throw new Error('The installed command changed. Review its inputs again.')
      await args.open(owner, request)
      try { if (args.guard.assert(event, 'launcher').webContentsId !== owner.webContentsId) throw new Error('Extension owner changed') }
      catch (error) { await args.close(owner); throw error }
      return Object.freeze({ ok: true as const })
    }],
    [USER_RAYCAST_IPC.event, async (event: unknown, raw: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher')
      if (extra.length || !isUserRaycastEvent(raw) || typeof raw.sessionId !== 'string') throw new Error('Invalid extension event')
      await args.send(owner, raw)
      try { if (args.guard.assert(event, 'launcher').webContentsId !== owner.webContentsId) throw new Error('Extension owner changed') }
      catch (error) { await args.close(owner); throw error }
      return Object.freeze({ ok: true as const })
    }],
    [USER_RAYCAST_IPC.close, async (event: unknown, ...extra: unknown[]) => {
      const owner = args.guard.assert(event, 'launcher'); noArgs('Close extension', extra)
      await args.close(owner)
      return Object.freeze({ ok: true as const })
    }],
  ])
  return () => {
    if (disposed) return
    disposed = true
    const errors: unknown[] = []
    try { args.buildStorageDisposed?.() } catch (error) { errors.push(error) }
    try { args.commandShortcutRecordingDisposed?.() } catch (error) { errors.push(error) }
    try { dispose() } catch (error) { errors.push(error) }
    if (errors.length === 1) throw errors[0]
    if (errors.length) throw new AggregateError(errors, 'Extension IPC cleanup could not be confirmed')
  }
}
