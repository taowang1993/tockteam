import {
  LAUNCHER_IPC_CHANNELS,
  LAUNCHER_SURFACE_IPC_CHANNELS,
  parseLauncherCancelActionArgs,
  parseLauncherLocale,
  parseLauncherInvokeActionArgs,
  parseLauncherInvokeResult,
  parseLauncherSuccessResult,
  parseLauncherSearchArgs,
  parseLauncherSearchResponse,
  parseLauncherSurfaceSettings,
  type LauncherInvokeResult,
  type LauncherSearchResponse,
} from './launcher-contract.ts'
import {
  LAUNCHER_WINDOW_IPC_CHANNELS,
  parseLauncherWindowAcknowledgement,
  parseLauncherThemeProjection,
  type LauncherThemeProjection,
} from './launcher-window-contract.ts'
import { isLauncherExtensionId } from './launcher-extension-settings.ts'
import { LAUNCHER_RESULT_IMAGES_IPC, snapshotLauncherResultImagePatch, type LauncherResultImagePatch } from './launcher-result-images-contract.ts'
import type { LauncherSearchOptions } from './launcher-core-search.ts'
import { parseLauncherLocalExtensionSettings, type LauncherLocalExtensionSettings } from './launcher-local-extension-contract.ts'
import { TRUSTED_RAYCAST_IPC_CHANNELS, TRUSTED_RAYCAST_TRUST_IPC_CHANNELS, isTrustedRaycastFirstUseRequest, type TrustedRaycastFirstUseRequest, isTrustedRaycastTrustAction, isTrustedRaycastTrustResult, isTrustedRaycastTrustStateEnvelope, isTrustedRaycastViewEvent, isTrustedRaycastViewMessage, type TrustedRaycastTrustAction, type TrustedRaycastTrustResult, type TrustedRaycastTrustState, type TrustedRaycastViewEvent, type TrustedRaycastViewMessage } from './trusted-raycast-contract.ts'
import { getTrustedRaycastDescriptor, type TrustedRaycastExtensionId } from './trusted-raycast-descriptors.ts'
import { USER_RAYCAST_IPC, isUserRaycastCandidate, isUserRaycastStatus, isUserRaycastApproval, isUserRaycastMutation, isUserRaycastEvent, isUserRaycastSourceCandidate, isUserRaycastSourceSelection, isUserRaycastViewMessage, snapshotUserRaycastOpenRequest, snapshotUserRaycastSelection, snapshotUserRaycastMutation, type UserRaycastSelection, type UserRaycastOpenRequest, type UserRaycastEvent, type UserRaycastMutation, type UserRaycastStatus } from './user-raycast-contract.ts'
import type { UserRaycastCandidate } from './user-raycast-install.ts'
import { snapshotUserRaycastRootCommandInfo, type UserRaycastRootInput, type UserRaycastRootCommandInfo } from './user-raycast-contract.ts'
import type { UserRaycastSourceCandidate } from './user-raycast-registry.ts'
import type { UserRaycastMessage } from './user-raycast-manager.ts'
import { USER_RAYCAST_PREFERENCE_IPC, snapshotUserRaycastPreferencePick, snapshotUserRaycastPreferencePicked, snapshotUserRaycastPreferenceRequest, snapshotUserRaycastPreferenceUpdate, snapshotUserRaycastPreferenceView, type UserRaycastPreferencePick, type UserRaycastPreferencePicked, type UserRaycastPreferenceRequest, type UserRaycastPreferenceUpdate, type UserRaycastPreferenceView } from './user-raycast-preference-contract.ts'
import { snapshotUserRaycastPreferenceDismiss, snapshotUserRaycastPreferencePresented, snapshotUserRaycastPreferenceViewEvent, type UserRaycastPreferenceDismiss, type UserRaycastPreferencePresented, type UserRaycastPreferenceViewEvent } from './user-raycast-preference-contract.ts'
import { USER_RAYCAST_COMMAND_ALIAS_IPC, snapshotUserRaycastCommandAliasUpdate, type UserRaycastCommandAliasUpdate } from './user-raycast-command-alias-contract.ts'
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
import { LAUNCHER_COMMAND_SHORTCUT_IPC, snapshotLauncherCommandShortcutRequest, snapshotLauncherCommandShortcutViewEvent, type LauncherCommandShortcutOpenFrame, type LauncherCommandShortcutRequest, type LauncherCommandShortcutViewEvent } from './launcher-command-shortcut-contract.ts'
import { USER_RAYCAST_COMMAND_SHORTCUT_IPC, snapshotUserRaycastCommandShortcutUpdate, type UserRaycastCommandShortcutUpdate } from './user-raycast-command-shortcut-contract.ts'
import { USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC, snapshotUserRaycastCommandShortcutRecordingAck, snapshotUserRaycastCommandShortcutRecordingEnd, snapshotUserRaycastCommandShortcutRecordingLease, snapshotUserRaycastCommandShortcutRecordingStart, snapshotUserRaycastCommandShortcutRecordingView, type UserRaycastCommandShortcutRecordingAck, type UserRaycastCommandShortcutRecordingEnd, type UserRaycastCommandShortcutRecordingLease, type UserRaycastCommandShortcutRecordingStart, type UserRaycastCommandShortcutRecordingView } from './user-raycast-command-shortcut-recording-contract.ts'

type IpcInvoker = Readonly<{
  invoke: (channel: string, args?: unknown) => Promise<unknown>
  on?: (channel: string, listener: (...args: any[]) => void) => unknown
  removeListener?: (channel: string, listener: (...args: any[]) => void) => unknown
}>

export type LauncherPreloadBridge = Readonly<{
  dismiss: (...args: unknown[]) => Promise<void>
  getLocalExtensionSettings: (...args: unknown[]) => Promise<LauncherLocalExtensionSettings>
  getSurfaceSettings: (...args: unknown[]) => Promise<import('./launcher-contract.ts').LauncherSurfaceSettings>
  getTheme: (...args: unknown[]) => Promise<LauncherThemeProjection>
  cancelAction: (actionId: string, resultSetId: string) => Promise<Readonly<{ ok: true }>>
  invokeAction: (actionId: string, commandInput?: UserRaycastRootInput) => Promise<LauncherInvokeResult>
  commandInfo: (actionId: string, resultSetId: string) => Promise<UserRaycastRootCommandInfo>
  onLocale: (listener: (locale: import('./launcher-contract.ts').LauncherLocale) => void) => () => void
  onRefreshSearch: (listener: () => void) => () => void
  onTheme: (listener: (projection: LauncherThemeProjection) => void) => () => void
  onResultImages: (listener: (patch: LauncherResultImagePatch) => void) => () => void
  openSettings: (...args: unknown[]) => Promise<void>
  recordSearch: (query: string) => Promise<import('./launcher-contract.ts').LauncherSurfaceSettings>
  search: (searchTerm: string, options: LauncherSearchOptions) => Promise<LauncherSearchResponse>
  onTrustedRaycastView: (listener: (message: TrustedRaycastViewMessage) => void) => () => void
  getTrustedRaycastTrust: (extensionId: TrustedRaycastExtensionId) => Promise<TrustedRaycastTrustState>
  trustedRaycastFirstUse: (request: TrustedRaycastFirstUseRequest) => Promise<TrustedRaycastTrustResult>
  trustedRaycastTrustAction: (extensionId: TrustedRaycastExtensionId, action: TrustedRaycastTrustAction) => Promise<TrustedRaycastTrustResult>
  trustedRaycastEvent: (event: TrustedRaycastViewEvent) => Promise<Readonly<{ ok: true }>>
  trustedRaycastClose: () => Promise<Readonly<{ ok: true }>>
  userRaycastState: () => Promise<UserRaycastStatus>
  userRaycastCommandAliasUpdate: (request: UserRaycastCommandAliasUpdate) => Promise<UserRaycastStatus>
  userRaycastCommandVisibilityUpdate: (request: UserRaycastCommandVisibilityUpdate) => Promise<UserRaycastStatus>
  userRaycastExtensionVisibilityUpdate: (request: UserRaycastExtensionVisibilityUpdate) => Promise<UserRaycastStatus>
  userRaycastLauncherVisibilityUpdate: (request: UserRaycastLauncherVisibilityUpdate) => Promise<UserRaycastStatus>
  userRaycastSavedTextActionRemove: (request: UserRaycastSavedTextActionRemoval) => Promise<UserRaycastStatus>
  userRaycastExtensionAppearanceUpdate: (request: UserRaycastExtensionAppearanceUpdate) => Promise<UserRaycastStatus>
  userRaycastSymbolCatalog: (request: UserRaycastSymbolCatalogRequest) => Promise<UserRaycastSymbolCatalogPage>
  userRaycastSymbolPreview: (appearance: LauncherExtensionAppearance) => Promise<UserRaycastSymbolPreview>
  userRaycastBuildStorageList: (request: UserRaycastBuildStorageListRequest) => Promise<UserRaycastBuildStoragePage>
  userRaycastBuildStorageMeasure: (request: UserRaycastBuildStorageMeasureRequest) => Promise<readonly UserRaycastBuildStorageMeasurement[]>
  userRaycastBuildStorageRemove: (request: UserRaycastBuildStorageRemovalRequest) => Promise<UserRaycastBuildStorageRemoval>
  commandShortcutRefresh: (request: LauncherCommandShortcutRequest) => Promise<LauncherCommandShortcutOpenFrame>
  commandShortcutDismiss: (request: LauncherCommandShortcutRequest) => Promise<void>
  onCommandShortcutView: (listener: (event: LauncherCommandShortcutViewEvent) => void) => () => void
  userRaycastCommandShortcutUpdate: (request: UserRaycastCommandShortcutUpdate) => Promise<UserRaycastStatus>
  userRaycastChoose: () => Promise<UserRaycastCandidate | undefined>
  userRaycastSourcePrepare: (selection: Readonly<{ extensionId: string; command: string }>) => Promise<UserRaycastSourceCandidate>
  userRaycastSourceBuild: (digest: string) => Promise<UserRaycastStatus>
  userRaycastApprove: (digest: string) => Promise<UserRaycastStatus>
  userRaycastSelect: (selection: UserRaycastSelection) => Promise<UserRaycastStatus>
  userRaycastMutate: (action: UserRaycastMutation, selection?: UserRaycastSelection, command?: string) => Promise<UserRaycastStatus>
  userRaycastOpen: (request?: UserRaycastOpenRequest) => Promise<void>
  userRaycastEvent: (event: UserRaycastEvent) => Promise<void>
  userRaycastClose: () => Promise<void>
  userRaycastPreferencesGet: (request: UserRaycastPreferenceRequest) => Promise<UserRaycastPreferenceView>
  userRaycastPreferencesUpdate: (request: UserRaycastPreferenceUpdate) => Promise<UserRaycastPreferenceView>
  userRaycastPreferencesPick: (request: UserRaycastPreferencePick) => Promise<UserRaycastPreferencePicked>
  userRaycastPreferencesPresented: (request: UserRaycastPreferencePresented) => Promise<void>
  userRaycastPreferencesDismiss: (request: UserRaycastPreferenceDismiss) => Promise<void>
  onUserRaycastPreferencesView: (listener: (message: UserRaycastPreferenceViewEvent) => void) => () => void
  onUserRaycastView: (listener: (message: UserRaycastMessage) => void) => () => void
  userRaycastCommandShortcutRecordingBegin: (request: UserRaycastCommandShortcutRecordingStart) => Promise<UserRaycastCommandShortcutRecordingLease>
  userRaycastCommandShortcutRecordingEnd: (request: UserRaycastCommandShortcutRecordingEnd) => Promise<void>
  userRaycastCommandShortcutRecordingAck: (request: UserRaycastCommandShortcutRecordingAck) => Promise<void>
  onUserRaycastCommandShortcutRecordingView: (listener: (message: UserRaycastCommandShortcutRecordingView) => void) => () => void
}>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function assertArity(method: string, args: readonly unknown[], expected: number): void {
  if (args.length !== expected) throw new Error(`TockLauncher ${method} does not accept these arguments`)
}

export function createLauncherPreloadBridge(ipcRenderer: IpcInvoker): LauncherPreloadBridge {
  const localeListeners = new Set<(locale: import('./launcher-contract.ts').LauncherLocale) => void>()
  const themeListeners = new Set<(projection: LauncherThemeProjection) => void>()
  const refreshSearchListeners = new Set<() => void>()
  const resultImageListeners = new Set<(patch: LauncherResultImagePatch) => void>()
  const trustedRaycastListeners = new Set<(message: TrustedRaycastViewMessage) => void>()
  const userRaycastListeners = new Set<(message: UserRaycastMessage) => void>()
  const preferenceListeners = new Set<(message: UserRaycastPreferenceViewEvent) => void>()
  const commandShortcutListeners = new Set<(event: LauncherCommandShortcutViewEvent) => void>()
  const shortcutRecordingListeners = new Set<(message: UserRaycastCommandShortcutRecordingView) => void>()
  let receiveShortcutRecordingView: ((event: unknown, raw: unknown, ...extra: unknown[]) => void) | undefined
  let latestPreferenceView: UserRaycastPreferenceViewEvent | undefined
  let latestCommandShortcutView: LauncherCommandShortcutViewEvent | undefined
  let latestLocale: import('./launcher-contract.ts').LauncherLocale | undefined
  let latestTheme: LauncherThemeProjection | undefined
  const receiveLocale = (_event: unknown, raw: unknown): void => {
    let locale: import('./launcher-contract.ts').LauncherLocale
    try { locale = parseLauncherLocale(raw) } catch { return }
    latestLocale = locale
    for (const listener of localeListeners) listener(locale)
  }
  const receiveTheme = (_event: unknown, raw: unknown): void => {
    let projection: LauncherThemeProjection
    try {
      projection = parseLauncherThemeProjection(raw)
    } catch {
      return
    }
    if (latestTheme !== undefined && projection.revision < latestTheme.revision) return
    latestTheme = projection
    for (const listener of themeListeners) listener(projection)
  }
  ipcRenderer.on?.(LAUNCHER_WINDOW_IPC_CHANNELS.locale, receiveLocale)
  ipcRenderer.on?.(LAUNCHER_WINDOW_IPC_CHANNELS.theme, receiveTheme)
  ipcRenderer.on?.(LAUNCHER_WINDOW_IPC_CHANNELS.refreshSearch, (_event: unknown, ...args: unknown[]) => {
    if (args.length !== 0) return
    for (const listener of refreshSearchListeners) {
      try { listener() } catch { /* Keep other listeners available. */ }
    }
  })
  ipcRenderer.on?.(LAUNCHER_RESULT_IMAGES_IPC, (_event: unknown, raw: unknown, ...extra: unknown[]) => {
    if (extra.length !== 0) return
    const patch = snapshotLauncherResultImagePatch(raw)
    if (!patch) return
    for (const listener of resultImageListeners) {
      try { listener(patch) } catch { /* One view cannot prevent another from observing current images. */ }
    }
  })
  const receiveTrustedRaycast = (_event: unknown, raw: unknown): void => {
    if (!isTrustedRaycastViewMessage(raw)) return
    for (const listener of trustedRaycastListeners) listener(raw)
  }
  ipcRenderer.on?.(TRUSTED_RAYCAST_IPC_CHANNELS.open, receiveTrustedRaycast)
  ipcRenderer.on?.(TRUSTED_RAYCAST_IPC_CHANNELS.patch, receiveTrustedRaycast)
  ipcRenderer.on?.(TRUSTED_RAYCAST_IPC_CHANNELS.error, receiveTrustedRaycast)
  ipcRenderer.on?.(USER_RAYCAST_IPC.view, (_event: unknown, raw: unknown) => {
    if (!isUserRaycastViewMessage(raw)) return
    for (const listener of userRaycastListeners) listener(raw)
  })
  ipcRenderer.on?.(USER_RAYCAST_PREFERENCE_IPC.view, (_event: unknown, raw: unknown) => {
    let message: UserRaycastPreferenceViewEvent
    try { message = snapshotUserRaycastPreferenceViewEvent(raw) } catch { return }
    latestPreferenceView = message
    for (const listener of preferenceListeners) { try { listener(message) } catch { /* One view cannot prevent another subscriber from observing revocation. */ } }
  })
  ipcRenderer.on?.(LAUNCHER_COMMAND_SHORTCUT_IPC.view, (_event: unknown, raw: unknown, ...extra: unknown[]) => {
    if (extra.length !== 0) return
    const event = snapshotLauncherCommandShortcutViewEvent(raw)
    if (!event) return
    if (event.type === 'open') latestCommandShortcutView = event
    else if (latestCommandShortcutView?.type === 'open') {
      if (latestCommandShortcutView.intentId === event.intentId) latestCommandShortcutView = undefined
    } else latestCommandShortcutView = event
    for (const listener of commandShortcutListeners) {
      try { listener(event) } catch { /* A broken view cannot prevent another from receiving the current frame. */ }
    }
  })
  const acknowledge = async (channel: string, args?: unknown): Promise<void> => {
    const result = await ipcRenderer.invoke(channel, args)
    if (!isRecord(result) || ![Object.prototype, null].includes(Object.getPrototypeOf(result)) || Reflect.ownKeys(result).length !== 1
      || Object.getOwnPropertyDescriptor(result, 'ok')?.enumerable !== true || Object.getOwnPropertyDescriptor(result, 'ok')?.value !== true) throw new Error('Invalid extension acknowledgement')
  }
  return Object.freeze({
    dismiss: async (...args: unknown[]): Promise<void> => {
      assertArity('dismiss', args, 0)
      parseLauncherWindowAcknowledgement(await ipcRenderer.invoke(LAUNCHER_WINDOW_IPC_CHANNELS.dismiss))
    },
    getLocalExtensionSettings: async (...args: unknown[]): Promise<LauncherLocalExtensionSettings> => {
      assertArity('getLocalExtensionSettings', args, 0)
      return parseLauncherLocalExtensionSettings(await ipcRenderer.invoke(LAUNCHER_SURFACE_IPC_CHANNELS.getLocalExtensionSettings))
    },
    getSurfaceSettings: async (...args: unknown[]): Promise<import('./launcher-contract.ts').LauncherSurfaceSettings> => {
      assertArity('getSurfaceSettings', args, 0)
      return parseLauncherSurfaceSettings(await ipcRenderer.invoke(LAUNCHER_SURFACE_IPC_CHANNELS.getSettings))
    },
    getTheme: async (...args: unknown[]): Promise<LauncherThemeProjection> => {
      assertArity('getTheme', args, 0)
      return parseLauncherThemeProjection(await ipcRenderer.invoke(LAUNCHER_WINDOW_IPC_CHANNELS.getThemeSource))
    },
    cancelAction: async (actionId: unknown, resultSetId: unknown, ...extra: unknown[]): Promise<Readonly<{ ok: true }>> => {
      assertArity('cancelAction', [actionId, resultSetId, ...extra], 2)
      const input = parseLauncherCancelActionArgs({ actionId, resultSetId })
      return parseLauncherSuccessResult(await ipcRenderer.invoke(LAUNCHER_IPC_CHANNELS.cancelAction, input))
    },
    commandInfo: async (actionId: string, resultSetId: string, ...extra: unknown[]): Promise<UserRaycastRootCommandInfo> => {
      assertArity('commandInfo', [actionId, resultSetId, ...extra], 2)
      const input = parseLauncherCancelActionArgs({ actionId, resultSetId })
      const info = snapshotUserRaycastRootCommandInfo(await ipcRenderer.invoke(LAUNCHER_IPC_CHANNELS.commandInfo, input))
      if (!info) throw new Error('Invalid launcher command details')
      return info
    },
    invokeAction: async (actionId: unknown, commandInput: UserRaycastRootInput | undefined = undefined, ...extra: unknown[]): Promise<LauncherInvokeResult> => {
      assertArity('invokeAction', [actionId, ...(commandInput === undefined ? [] : [commandInput]), ...extra], commandInput === undefined ? 1 : 2)
      const input = parseLauncherInvokeActionArgs({ actionId, ...(commandInput === undefined ? {} : { commandInput }) })
      return parseLauncherInvokeResult(await ipcRenderer.invoke(LAUNCHER_IPC_CHANNELS.invokeAction, input))
    },
    onLocale: (listener: (locale: import('./launcher-contract.ts').LauncherLocale) => void): (() => void) => {
      if (typeof listener !== 'function') throw new Error('TockLauncher locale listener is invalid')
      localeListeners.add(listener)
      if (latestLocale !== undefined) listener(latestLocale)
      return () => { localeListeners.delete(listener) }
    },
    onTheme: (listener: (projection: LauncherThemeProjection) => void): (() => void) => {
      if (typeof listener !== 'function') throw new Error('TockLauncher theme listener is invalid')
      themeListeners.add(listener)
      if (latestTheme !== undefined) listener(latestTheme)
      return () => { themeListeners.delete(listener) }
    },
    onRefreshSearch: (listener: () => void): (() => void) => {
      if (typeof listener !== 'function') throw new Error('TockLauncher search refresh listener is invalid')
      refreshSearchListeners.add(listener)
      return () => { refreshSearchListeners.delete(listener) }
    },
    onResultImages: (listener: (patch: LauncherResultImagePatch) => void): (() => void) => {
      if (typeof listener !== 'function') throw new Error('TockLauncher result image listener is invalid')
      resultImageListeners.add(listener)
      return () => { resultImageListeners.delete(listener) }
    },
    openSettings: async (...args: unknown[]): Promise<void> => {
      if (args.length > 1 || (args.length === 1 && !isLauncherExtensionId(args[0]))) throw new Error('Invalid extension settings destination')
      parseLauncherWindowAcknowledgement(await ipcRenderer.invoke(LAUNCHER_WINDOW_IPC_CHANNELS.openSettings, ...args))
    },
    recordSearch: async (query: unknown, ...extra: unknown[]): Promise<import('./launcher-contract.ts').LauncherSurfaceSettings> => {
      assertArity('recordSearch', [query, ...extra], 1)
      if (typeof query !== 'string') throw new Error('TockLauncher search history query is invalid')
      return parseLauncherSurfaceSettings(await ipcRenderer.invoke(LAUNCHER_SURFACE_IPC_CHANNELS.recordSearch, query))
    },
    onTrustedRaycastView: (listener: (message: TrustedRaycastViewMessage) => void): (() => void) => {
      if (typeof listener !== 'function') throw new Error('Trusted Translate view listener is invalid')
      trustedRaycastListeners.add(listener)
      return () => { trustedRaycastListeners.delete(listener) }
    },
    getTrustedRaycastTrust: async (extensionId: TrustedRaycastExtensionId, ...extra: unknown[]): Promise<TrustedRaycastTrustState> => {
      assertArity('getTrustedRaycastTrust', [extensionId, ...extra], 1)
      if (getTrustedRaycastDescriptor(extensionId) === undefined) throw new Error('Invalid Trusted Extensions state identity')
      const envelope = await ipcRenderer.invoke(TRUSTED_RAYCAST_TRUST_IPC_CHANNELS.state, extensionId)
      if (!isTrustedRaycastTrustStateEnvelope(envelope) || envelope.extensionId !== extensionId) throw new Error('Invalid Trusted Extensions state')
      return envelope.state
    },
    trustedRaycastFirstUse: async (request: TrustedRaycastFirstUseRequest, ...extra: unknown[]): Promise<TrustedRaycastTrustResult> => {
      assertArity('trustedRaycastFirstUse', [request, ...extra], 1)
      if (!isTrustedRaycastFirstUseRequest(request)) throw new Error('Invalid extension approval')
      const result = await ipcRenderer.invoke(TRUSTED_RAYCAST_TRUST_IPC_CHANNELS.firstUse, request)
      if (!isTrustedRaycastTrustResult(result) || result.extensionId !== request.extensionId) throw new Error('Invalid extension approval result')
      return result
    },
    trustedRaycastTrustAction: async (extensionId: TrustedRaycastExtensionId, action: unknown, ...extra: unknown[]): Promise<TrustedRaycastTrustResult> => {
      assertArity('trustedRaycastTrustAction', [extensionId, action, ...extra], 2)
      if (getTrustedRaycastDescriptor(extensionId) === undefined || !isTrustedRaycastTrustAction(action)) throw new Error('Invalid Trusted Extensions action')
      const result = await ipcRenderer.invoke(TRUSTED_RAYCAST_TRUST_IPC_CHANNELS.action, { extensionId, action })
      if (!isTrustedRaycastTrustResult(result) || result.extensionId !== extensionId) throw new Error('Invalid Trusted Extensions action result')
      return result
    },
    trustedRaycastEvent: async (event: TrustedRaycastViewEvent, ...extra: unknown[]): Promise<Readonly<{ ok: true }>> => {
      assertArity('trustedRaycastEvent', [event, ...extra], 1)
      if (!isTrustedRaycastViewEvent(event)) throw new Error('Trusted Translate view event is invalid')
      const result = await ipcRenderer.invoke(TRUSTED_RAYCAST_IPC_CHANNELS.event, event)
      if (!isRecord(result) || Object.keys(result).length !== 1 || result.ok !== true) throw new Error('Invalid Trusted Translate event acknowledgement')
      return Object.freeze({ ok: true })
    },
    trustedRaycastClose: async (...args: unknown[]): Promise<Readonly<{ ok: true }>> => {
      assertArity('trustedRaycastClose', args, 0)
      const result = await ipcRenderer.invoke(TRUSTED_RAYCAST_IPC_CHANNELS.close)
      if (!isRecord(result) || Object.keys(result).length !== 1 || result.ok !== true) throw new Error('Invalid Trusted Translate close acknowledgement')
      return Object.freeze({ ok: true })
    },
    userRaycastState: async (...args: unknown[]): Promise<UserRaycastStatus> => {
      assertArity('userRaycastState', args, 0)
      const result = await ipcRenderer.invoke(USER_RAYCAST_IPC.state)
      if (!isUserRaycastStatus(result)) throw new Error('Invalid extension state')
      return result
    },
    userRaycastSavedTextActionRemove: async (value: UserRaycastSavedTextActionRemoval, ...extra: unknown[]): Promise<UserRaycastStatus> => {
      const request = snapshotUserRaycastSavedTextActionRemoval(value)
      if (extra.length || !request) throw Error('Invalid saved text-action removal')
      let result: unknown
      try { result = await ipcRenderer.invoke(USER_RAYCAST_SAVED_TEXT_ACTION_REMOVE_IPC, request) }
      catch { throw Error('Saved text-action removal could not be confirmed. Reload the extension details and try again.') }
      const expected = request.previousChoices.filter(choice => choice.installationId !== request.installationId || choice.command !== request.command)
      if (!isUserRaycastStatus(result) || JSON.stringify(result.savedTextActions?.map(({ installationId, command }) => ({ installationId, command }))) !== JSON.stringify(expected)) throw Error('Invalid saved text-action removal confirmation')
      return result
    },
    userRaycastLauncherVisibilityUpdate: async (value: UserRaycastLauncherVisibilityUpdate, ...extra: unknown[]): Promise<UserRaycastStatus> => {
      const request = snapshotUserRaycastLauncherVisibilityUpdate(value)
      if (extra.length || !request) throw Error('Invalid launcher visibility update')
      let result: unknown
      try { result = await ipcRenderer.invoke(USER_RAYCAST_LAUNCHER_VISIBILITY_IPC, request) }
      catch { throw Error('Launcher visibility could not be confirmed. Reload the extension details and try again.') }
      if (!isUserRaycastStatus(result) || result.launcherCommandsVisible !== request.visible) throw Error('Invalid launcher visibility confirmation')
      return result
    },
    userRaycastExtensionVisibilityUpdate: async (value: UserRaycastExtensionVisibilityUpdate, ...extra: unknown[]): Promise<UserRaycastStatus> => {
      const request = snapshotUserRaycastExtensionVisibilityUpdate(value)
      if (extra.length || !request) throw Error('Invalid extension visibility update')
      const result = await ipcRenderer.invoke(USER_RAYCAST_EXTENSION_VISIBILITY_IPC, request)
      if (!isUserRaycastStatus(result) || result.selectedId !== request.id || result.digest !== request.digest
        || result.commandVisibility?.length !== request.previousVisibility.length
        || !result.commandVisibility.every((command, index) => command.command === request.previousVisibility[index]?.command && command.visible === request.visible)) throw Error('Invalid extension visibility confirmation')
      return result
    },
    userRaycastCommandVisibilityUpdate: async (value: UserRaycastCommandVisibilityUpdate, ...extra: unknown[]): Promise<UserRaycastStatus> => {
      const request = snapshotUserRaycastCommandVisibilityUpdate(value)
      if (extra.length || !request) throw Error('Invalid command visibility update')
      const result = await ipcRenderer.invoke(USER_RAYCAST_COMMAND_VISIBILITY_IPC, request)
      if (!isUserRaycastStatus(result) || result.selectedId !== request.id || result.digest !== request.digest
        || result.commandVisibility?.find(command => command.command === request.command)?.visible !== request.visible) throw Error('Invalid command visibility confirmation')
      return result
    },
    userRaycastCommandAliasUpdate: async (value: UserRaycastCommandAliasUpdate, ...extra: unknown[]): Promise<UserRaycastStatus> => {
      const request = snapshotUserRaycastCommandAliasUpdate(value)
      if (extra.length || !request) throw Error('Invalid command nickname update')
      const result = await ipcRenderer.invoke(USER_RAYCAST_COMMAND_ALIAS_IPC, request)
      if (!isUserRaycastStatus(result) || result.selectedId !== request.id || result.digest !== request.digest
        || result.commandAliases?.find(command => command.command === request.command)?.alias !== request.alias) throw Error('Invalid command nickname confirmation')
      return result
    },
    userRaycastCommandShortcutUpdate: async (value: UserRaycastCommandShortcutUpdate, ...extra: unknown[]): Promise<UserRaycastStatus> => {
      const request = snapshotUserRaycastCommandShortcutUpdate(value)
      if (extra.length || !request) throw Error('Invalid command shortcut update')
      let result: unknown
      try { result = await ipcRenderer.invoke(USER_RAYCAST_COMMAND_SHORTCUT_IPC, request) }
      catch { throw Error('Command shortcut could not be confirmed. Reload the extension details and try again.') }
      if (!isUserRaycastStatus(result) || result.selectedId !== request.id || result.digest !== request.digest
        || !Object.hasOwn(result, 'commandShortcuts') || !Array.isArray(result.commandShortcuts)) throw Error('Invalid command shortcut confirmation')
      const confirmed = result.commandShortcuts.find(row => row.command === request.command)
      if (confirmed ? confirmed.accelerator !== request.accelerator : request.accelerator !== '') throw Error('Invalid command shortcut confirmation')
      return result
    },
    userRaycastCommandShortcutRecordingBegin: async (value: UserRaycastCommandShortcutRecordingStart, ...extra: unknown[]): Promise<UserRaycastCommandShortcutRecordingLease> => {
      const request = snapshotUserRaycastCommandShortcutRecordingStart(value)
      if (extra.length || !request) throw Error('Invalid command shortcut recording request')
      let raw: unknown
      try { raw = await ipcRenderer.invoke(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.begin, request) }
      catch { throw Error('Command shortcut recording could not be started. Try again.') }
      const lease = snapshotUserRaycastCommandShortcutRecordingLease(raw)
      const now = lease ? Date.now() : 0
      const matches = lease !== undefined && lease.requestId === request.requestId && lease.id === request.id
        && lease.digest === request.digest && lease.command === request.command && lease.previousAccelerator === request.previousAccelerator
        && now < lease.expiresAt && lease.expiresAt <= now + 30_000
      if (!matches) {
        if (lease?.requestId === request.requestId) {
          const cancel = snapshotUserRaycastCommandShortcutRecordingEnd({ type: 'cancel', requestId: lease.requestId, nonce: lease.nonce })
          if (cancel) {
            try { void Promise.resolve(ipcRenderer.invoke(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.end, cancel)).catch(() => {}) }
            catch { /* A best-effort lease withdrawal cannot replace the confirmation error. */ }
          }
        }
        throw Error('Command shortcut recording could not be confirmed. Reload the extension details and try again.')
      }
      return lease
    },
    userRaycastCommandShortcutRecordingEnd: async (value: UserRaycastCommandShortcutRecordingEnd, ...extra: unknown[]): Promise<void> => {
      const request = snapshotUserRaycastCommandShortcutRecordingEnd(value)
      if (extra.length || !request) throw Error('Invalid command shortcut recording end')
      try {
        const result = await ipcRenderer.invoke(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.end, request)
        if (result !== undefined) throw Error()
      } catch { throw Error('Command shortcut recording could not be ended. Reload the extension details and try again.') }
    },
    userRaycastCommandShortcutRecordingAck: async (value: UserRaycastCommandShortcutRecordingAck, ...extra: unknown[]): Promise<void> => {
      const request = snapshotUserRaycastCommandShortcutRecordingAck(value)
      if (extra.length || !request) throw Error('Invalid command shortcut recording acknowledgement')
      try {
        const result = await ipcRenderer.invoke(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.ack, request)
        if (result !== undefined) throw Error()
      } catch { throw Error('Command shortcut recording acknowledgement could not be confirmed. Reload the extension details and try again.') }
    },
    userRaycastBuildStorageList: async (...args: unknown[]): Promise<UserRaycastBuildStoragePage> => {
      assertArity('userRaycastBuildStorageList', args, 1)
      const request = snapshotUserRaycastBuildStorageListRequest(args[0])
      if (!request) throw Error('Invalid build storage request')
      let raw: unknown
      try { raw = await ipcRenderer.invoke(USER_RAYCAST_BUILD_STORAGE_IPC.list, request) }
      catch { throw Error('Build storage could not be read. Try again.') }
      const page = snapshotUserRaycastBuildStoragePage(raw, request)
      if (!page) throw Error('Invalid build storage confirmation')
      return page
    },
    userRaycastBuildStorageMeasure: async (...args: unknown[]): Promise<readonly UserRaycastBuildStorageMeasurement[]> => {
      assertArity('userRaycastBuildStorageMeasure', args, 1)
      const request = snapshotUserRaycastBuildStorageMeasureRequest(args[0])
      if (!request) throw Error('Invalid build storage request')
      let raw: unknown
      try { raw = await ipcRenderer.invoke(USER_RAYCAST_BUILD_STORAGE_IPC.measure, request) }
      catch { throw Error('Build storage could not be measured. Try again.') }
      const measurements = snapshotUserRaycastBuildStorageMeasurements(raw, request)
      if (!measurements) throw Error('Invalid build storage confirmation')
      return measurements
    },
    userRaycastBuildStorageRemove: async (...args: unknown[]): Promise<UserRaycastBuildStorageRemoval> => {
      assertArity('userRaycastBuildStorageRemove', args, 1)
      const request = snapshotUserRaycastBuildStorageRemovalRequest(args[0])
      if (!request) throw Error('Invalid build storage request')
      let raw: unknown
      try { raw = await ipcRenderer.invoke(USER_RAYCAST_BUILD_STORAGE_IPC.remove, request) }
      catch { throw Error('Build storage removal could not be confirmed. Reload its details and try again.') }
      const removal = snapshotUserRaycastBuildStorageRemoval(raw, request)
      if (!removal) throw Error('Invalid build storage confirmation')
      return removal
    },
    userRaycastSymbolCatalog: async (value: UserRaycastSymbolCatalogRequest, ...extra: unknown[]): Promise<UserRaycastSymbolCatalogPage> => {
      const request = snapshotUserRaycastSymbolCatalogRequest(value)
      if (extra.length || !request) throw Error('Invalid symbol catalog request')
      let result: unknown
      try { result = await ipcRenderer.invoke(USER_RAYCAST_SYMBOL_PICKER_IPC.catalog, request) }
      catch { throw Error('Symbol choices could not be read. Try again.') }
      const page = snapshotUserRaycastSymbolCatalogPage(result)
      if (!page || JSON.stringify(page.request) !== JSON.stringify(request)) throw Error('Invalid symbol catalog confirmation')
      return page
    },
    userRaycastSymbolPreview: async (value: LauncherExtensionAppearance, ...extra: unknown[]): Promise<UserRaycastSymbolPreview> => {
      const appearance = snapshotLauncherExtensionAppearance(value)
      if (extra.length || !appearance) throw Error('Invalid symbol preview request')
      let result: unknown
      try { result = await ipcRenderer.invoke(USER_RAYCAST_SYMBOL_PICKER_IPC.preview, appearance) }
      catch { throw Error('The icon preview could not be prepared. Try another symbol.') }
      const preview = snapshotUserRaycastSymbolPreview(result)
      if (!preview || JSON.stringify(preview.appearance) !== JSON.stringify(appearance)) throw Error('Invalid symbol preview confirmation')
      return preview
    },
    commandShortcutRefresh: async (value: LauncherCommandShortcutRequest, ...extra: unknown[]): Promise<LauncherCommandShortcutOpenFrame> => {
      const request = snapshotLauncherCommandShortcutRequest(value)
      if (extra.length || !request) throw Error('Invalid command shortcut refresh request')
      const response = snapshotLauncherCommandShortcutViewEvent(await ipcRenderer.invoke(LAUNCHER_COMMAND_SHORTCUT_IPC.refresh, request))
      if (!response || response.type !== 'open' || response.activation !== 'review'
        || response.intentId !== request.intentId || response.resultSetId === request.resultSetId) throw Error('Invalid command shortcut refresh confirmation')
      if (latestCommandShortcutView?.type === 'open' && latestCommandShortcutView.intentId === request.intentId
        && latestCommandShortcutView.resultSetId === request.resultSetId) latestCommandShortcutView = response
      return response
    },
    commandShortcutDismiss: async (value: LauncherCommandShortcutRequest, ...extra: unknown[]): Promise<void> => {
      const request = snapshotLauncherCommandShortcutRequest(value)
      if (extra.length || !request) throw Error('Invalid command shortcut dismiss request')
      await acknowledge(LAUNCHER_COMMAND_SHORTCUT_IPC.dismiss, request)
    },
    userRaycastExtensionAppearanceUpdate: async (value: UserRaycastExtensionAppearanceUpdate, ...extra: unknown[]): Promise<UserRaycastStatus> => {
      const request = snapshotUserRaycastExtensionAppearanceUpdate(value)
      if (extra.length || !request) throw Error('Invalid extension icon update')
      let result: unknown
      try { result = await ipcRenderer.invoke(USER_RAYCAST_EXTENSION_APPEARANCE_IPC, request) }
      catch { throw Error('The extension icon could not be confirmed. Reload its details and try again.') }
      if (!isUserRaycastStatus(result) || result.selectedId !== request.id || result.digest !== request.digest || !Object.hasOwn(result, 'extensionAppearance')
        || JSON.stringify(result.extensionAppearance) !== JSON.stringify(request.appearance)) throw Error('Invalid extension icon confirmation')
      return result
    },
    userRaycastChoose: async (...args: unknown[]): Promise<UserRaycastCandidate | undefined> => {
      assertArity('userRaycastChoose', args, 0)
      const result = await ipcRenderer.invoke(USER_RAYCAST_IPC.choose)
      if (result !== undefined && !isUserRaycastCandidate(result)) throw new Error('Invalid selected extension')
      return result
    },
    userRaycastSourcePrepare: async (selection: Readonly<{ extensionId: string; command: string }>, ...extra: unknown[]): Promise<UserRaycastSourceCandidate> => {
      assertArity('userRaycastSourcePrepare', [selection, ...extra], 1)
      if (!isUserRaycastSourceSelection(selection)) throw new Error('Invalid public source selection')
      const result = await ipcRenderer.invoke(USER_RAYCAST_IPC.sourcePrepare, selection)
      if (!isUserRaycastSourceCandidate(result)) throw new Error('Invalid public source result')
      return result
    },
    userRaycastSourceBuild: async (digest: string, ...extra: unknown[]): Promise<UserRaycastStatus> => {
      assertArity('userRaycastSourceBuild', [digest, ...extra], 1)
      if (!isUserRaycastApproval({ digest })) throw new Error('Invalid public source digest')
      const result = await ipcRenderer.invoke(USER_RAYCAST_IPC.sourceBuild, { digest })
      if (!isUserRaycastStatus(result)) throw new Error('Invalid public source build result')
      return result
    },
    userRaycastApprove: async (digest: string, ...extra: unknown[]): Promise<UserRaycastStatus> => {
      assertArity('userRaycastApprove', [digest, ...extra], 1)
      if (!isUserRaycastApproval({ digest })) throw new Error('Invalid extension digest')
      const result = await ipcRenderer.invoke(USER_RAYCAST_IPC.approve, { digest })
      if (!isUserRaycastStatus(result)) throw new Error('Invalid extension approval')
      return result
    },
    userRaycastSelect: async (value: UserRaycastSelection, ...extra: unknown[]): Promise<UserRaycastStatus> => {
      assertArity('userRaycastSelect', [value, ...extra], 1)
      const selection = snapshotUserRaycastSelection(value)
      if (!selection) throw new Error('Invalid installation selection')
      const result = await ipcRenderer.invoke(USER_RAYCAST_IPC.select, selection)
      if (!isUserRaycastStatus(result) || result.selectedId !== selection.id || result.digest !== selection.digest) throw new Error('Invalid installation selection result')
      return result
    },
    userRaycastMutate: async (action: UserRaycastMutation, value?: UserRaycastSelection, command?: string, ...extra: unknown[]): Promise<UserRaycastStatus> => {
      if (extra.length || !isUserRaycastMutation(action)) throw new Error('Invalid extension action')
      const selection = value === undefined ? undefined : snapshotUserRaycastSelection(value)
      if (value !== undefined && !selection) throw new Error('Invalid installation selection')
      const request = selection ? snapshotUserRaycastMutation({ action, ...selection, ...(command === undefined ? {} : { command }) }) : undefined
      if (selection && !request || !request && (command !== undefined || !['enable', 'disable', 'remove', 'recover'].includes(action))) throw new Error('Invalid extension command action')
      const result = await ipcRenderer.invoke(USER_RAYCAST_IPC.mutate, request ?? action)
      if (!isUserRaycastStatus(result)) throw new Error('Invalid extension result')
      return result
    },
    userRaycastOpen: async (...args: unknown[]): Promise<void> => {
      const request = args.length === 1 ? snapshotUserRaycastOpenRequest(args[0]) : undefined
      if (args.length > 1 || args.length === 1 && !request) throw new Error('Invalid extension launch arguments')
      await acknowledge(USER_RAYCAST_IPC.open, request)
    },
    userRaycastEvent: async (event: UserRaycastEvent, ...extra: unknown[]): Promise<void> => {
      assertArity('userRaycastEvent', [event, ...extra], 1)
      if (!isUserRaycastEvent(event)) throw new Error('Invalid extension event')
      await acknowledge(USER_RAYCAST_IPC.event, event)
    },
    userRaycastClose: async (...args: unknown[]): Promise<void> => { assertArity('userRaycastClose', args, 0); await acknowledge(USER_RAYCAST_IPC.close) },
    userRaycastPreferencesGet: async (value: UserRaycastPreferenceRequest, ...extra: unknown[]): Promise<UserRaycastPreferenceView> => {
      assertArity('userRaycastPreferencesGet', [value, ...extra], 1)
      const request = snapshotUserRaycastPreferenceRequest(value), result = snapshotUserRaycastPreferenceView(await ipcRenderer.invoke(USER_RAYCAST_PREFERENCE_IPC.get, request))
      if (result.id !== request.id || result.digest !== request.digest || result.command !== request.command) throw Error('Extension preference identity changed')
      return result
    },
    userRaycastPreferencesUpdate: async (value: UserRaycastPreferenceUpdate, ...extra: unknown[]): Promise<UserRaycastPreferenceView> => {
      assertArity('userRaycastPreferencesUpdate', [value, ...extra], 1)
      const request = snapshotUserRaycastPreferenceUpdate(value), result = snapshotUserRaycastPreferenceView(await ipcRenderer.invoke(USER_RAYCAST_PREFERENCE_IPC.update, request))
      if (result.id !== request.id || result.digest !== request.digest || result.command !== request.command) throw Error('Extension preference identity changed')
      return result
    },
    userRaycastPreferencesPick: async (value: UserRaycastPreferencePick, ...extra: unknown[]): Promise<UserRaycastPreferencePicked> => {
      assertArity('userRaycastPreferencesPick', [value, ...extra], 1)
      const request = snapshotUserRaycastPreferencePick(value), result = snapshotUserRaycastPreferencePicked(await ipcRenderer.invoke(USER_RAYCAST_PREFERENCE_IPC.pick, request))
      if (result.id !== request.id || result.digest !== request.digest || result.command !== request.command || result.revision !== request.revision || result.name !== request.name) throw Error('Preference chooser identity changed')
      return result
    },
    userRaycastPreferencesPresented: async (value: UserRaycastPreferencePresented, ...extra: unknown[]): Promise<void> => {
      assertArity('userRaycastPreferencesPresented', [value, ...extra], 1)
      await acknowledge(USER_RAYCAST_PREFERENCE_IPC.applied, snapshotUserRaycastPreferencePresented(value))
    },
    userRaycastPreferencesDismiss: async (value: UserRaycastPreferenceDismiss, ...extra: unknown[]): Promise<void> => {
      assertArity('userRaycastPreferencesDismiss', [value, ...extra], 1)
      await acknowledge(USER_RAYCAST_PREFERENCE_IPC.dismiss, snapshotUserRaycastPreferenceDismiss(value))
    },
    onUserRaycastPreferencesView: (listener: (message: UserRaycastPreferenceViewEvent) => void, ...extra: unknown[]): (() => void) => {
      assertArity('onUserRaycastPreferencesView', [listener, ...extra], 1)
      if (typeof listener !== 'function') throw Error('Invalid extension preference listener')
      preferenceListeners.add(listener)
      const pending = latestPreferenceView
      if (pending) queueMicrotask(() => {
        if (preferenceListeners.has(listener) && latestPreferenceView === pending) { try { listener(pending) } catch { /* Match live delivery isolation. */ } }
      })
      return () => { preferenceListeners.delete(listener) }
    },
    onUserRaycastCommandShortcutRecordingView: (listener: (message: UserRaycastCommandShortcutRecordingView) => void, ...extra: unknown[]): (() => void) => {
      assertArity('onUserRaycastCommandShortcutRecordingView', [listener, ...extra], 1)
      if (typeof listener !== 'function') throw Error('Invalid command shortcut recording listener')
      shortcutRecordingListeners.add(listener)
      if (!receiveShortcutRecordingView) {
        const receive = (_event: unknown, raw: unknown, ...unexpected: unknown[]): void => {
          if (receiveShortcutRecordingView !== receive || unexpected.length) return
          const message = snapshotUserRaycastCommandShortcutRecordingView(raw)
          if (!message) return
          for (const subscribed of shortcutRecordingListeners) {
            try { subscribed(message) } catch { /* A broken listener cannot block another from observing lease revocation. */ }
          }
        }
        receiveShortcutRecordingView = receive
        try { ipcRenderer.on?.(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.view, receive) }
        catch {
          shortcutRecordingListeners.delete(listener); receiveShortcutRecordingView = undefined
          throw Error('Command shortcut recording notifications are unavailable.')
        }
      }
      let subscribed = true
      return () => {
        if (!subscribed) return
        subscribed = false
        shortcutRecordingListeners.delete(listener)
        if (shortcutRecordingListeners.size === 0 && receiveShortcutRecordingView) {
          const receive = receiveShortcutRecordingView
          receiveShortcutRecordingView = undefined
          try { ipcRenderer.removeListener?.(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.view, receive) } catch { /* The set fence remains active if removal fails. */ }
        }
      }
    },
    onCommandShortcutView: (listener: (event: LauncherCommandShortcutViewEvent) => void, ...extra: unknown[]): (() => void) => {
      assertArity('onCommandShortcutView', [listener, ...extra], 1)
      if (typeof listener !== 'function') throw Error('Invalid command shortcut view listener')
      commandShortcutListeners.add(listener)
      const pending = latestCommandShortcutView
      if (pending) {
        try { listener(pending) } catch { /* Match live delivery isolation. */ }
      }
      return () => { commandShortcutListeners.delete(listener) }
    },
    onUserRaycastView: (listener: (message: UserRaycastMessage) => void): (() => void) => {
      if (typeof listener !== 'function') throw new Error('Invalid extension view listener')
      userRaycastListeners.add(listener)
      return () => { userRaycastListeners.delete(listener) }
    },
    search: async (searchTerm: unknown, options: unknown, ...extra: unknown[]): Promise<LauncherSearchResponse> => {
      assertArity('search', [searchTerm, options, ...extra], 2)
      const optionRecord = isRecord(options) ? options : {}
      if (Object.prototype.hasOwnProperty.call(optionRecord, 'searchTerm')) {
        throw new Error('TockLauncher search options must not include searchTerm')
      }
      const input = parseLauncherSearchArgs({ ...optionRecord, searchTerm })
      return parseLauncherSearchResponse(await ipcRenderer.invoke(LAUNCHER_IPC_CHANNELS.search, input))
    },
  })
}
