import { contextBridge, ipcRenderer } from 'electron'
import { parseDesktopWindowCommand, parseDesktopWindowCommands, type DesktopWindowCommand } from './desktop-window-commands.ts'
import { isLauncherExtensionId } from './launcher-extension-settings.ts'
import { TRUSTED_SETTINGS_CHANNELS, parseTrustedSettingsId, parseTrustedSettingsUpdate, parseTrustedSettingsSnapshot, parseTrustedSettingsResult } from './trusted-raycast-settings-contract.ts'
import type { TrustedSettingsUpdate } from './trusted-raycast-settings-contract.ts'
import type { TrustedRaycastExtensionId } from './trusted-raycast-descriptors.ts'
import type {
  DesktopBridge,
  DesktopCommand,
  DesktopInfo,
  DesktopRuntimeSnapshot,
  TockTutorDesktopDispatchCompletionRequest,
  TockTutorDesktopDispatchEvent,
  WebClipBlockedNavigation,
} from './contracts.ts'
import type { MarketplaceCommand, MarketplaceSnapshot } from '../plugins/plugin-marketplace/src/protocol.ts'
import type { DesktopCallerOperation } from './host-contract.ts'
import {
  DESKTOP_APP_UPDATE_CHANNELS,
  parseDesktopAppUpdateActionResult,
  parseDesktopAppUpdateState,
} from './desktop-app-update.ts'
import {
  LAUNCHER_WORKBENCH_ROUTE_CHANNEL,
  LAUNCHER_WORKBENCH_ROUTE_READY_CHANNEL,
  parseLauncherDestination,
  parseLauncherWorkbenchRoute,
  parseLauncherThemeSource,
  parseLauncherWindowAcknowledgement,
  type LauncherThemeSource,
} from './launcher-window-contract.ts'
import type { LauncherWorkbenchRoute, TockTeamDestination } from './launcher-navigation.ts'
import {
  LAUNCHER_SETTINGS_IPC_CHANNELS,
} from './launcher-window-contract.ts'
import { parseLauncherLocale } from './launcher-contract.ts'
import {
  parseLauncherSettingUpdateArgs,
  parseLauncherSettingsOperationResult,
  parseLauncherSettingsSnapshot,
} from './launcher-settings-contract.ts'
import {
  LAUNCHER_WINDOW_IPC_CHANNELS,
  assertNoLauncherIpcArguments,
  parseDesktopLauncherState,
} from './launcher-window-contract.ts'

const commandListeners = new Set<(command: DesktopCommand) => void>()
const commandQueue: DesktopCommand[] = []
const routeListeners = new Set<(route: LauncherWorkbenchRoute) => void>()
let pendingRoute: LauncherWorkbenchRoute | undefined
const updateListeners = new Set<(state: ReturnType<typeof parseDesktopAppUpdateState>) => void>()
let pendingUpdate: ReturnType<typeof parseDesktopAppUpdateState> | undefined

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseDesktopCommand(value: unknown): DesktopCommand {
  if (!isRecord(value) || typeof value.type !== 'string') throw new Error('Invalid desktop command')
  const keys = Object.keys(value)
  if (value.type === 'show-settings') {
    if (keys.length === 1 && value.section === undefined) return { type: 'show-settings' }
    if (keys.length === 2 && value.section === 'tocklauncher') return { section: 'tocklauncher', type: 'show-settings' }
    if (keys.length === 3 && value.section === 'tocklauncher' && isLauncherExtensionId(value.extensionId)) return { section: 'tocklauncher', extensionId: value.extensionId, type: 'show-settings' }
    throw new Error('Invalid desktop settings command')
  }
  if (value.type === 'open-paths') {
    if (keys.length !== 2 || !Array.isArray(value.paths) || value.paths.length > 128
      || value.paths.some(path => typeof path !== 'string' || path.length === 0 || path.length > 4_096 || /[\0\r\n]/u.test(path))) throw new Error('Invalid desktop paths command')
    return { paths: [...value.paths] as string[], type: 'open-paths' }
  }
  const commands = new Set([
    'focus-composer', 'new-session', 'toggle-bottom-panel', 'toggle-panel-maximized', 'toggle-pinned-summary',
    'toggle-side-panel', 'toggle-workspace-panel', 'open-browser', 'open-files', 'open-review', 'open-side-chat',
    'open-trajectory', 'toggle-sidebar',
  ])
  if (keys.length !== 1 || !commands.has(value.type)) throw new Error('Invalid desktop command')
  return { type: value.type } as DesktopCommand
}

ipcRenderer.on('desktop:command', (_event, raw: unknown) => {
  let command: DesktopCommand
  try { command = parseDesktopCommand(raw) } catch { return }
  if (commandListeners.size === 0) {
    if (commandQueue.length < 128) commandQueue.push(command)
    return
  }
  for (const listener of commandListeners) listener(command)
})
ipcRenderer.on(LAUNCHER_WORKBENCH_ROUTE_CHANNEL, (_event, raw: unknown) => {
  let route: LauncherWorkbenchRoute
  try { route = parseLauncherWorkbenchRoute(raw) } catch { return }
  if (routeListeners.size === 0) {
    pendingRoute = route
    return
  }
  for (const listener of routeListeners) listener(route)
})
ipcRenderer.on(DESKTOP_APP_UPDATE_CHANNELS.state, (_event, raw: unknown) => {
  let state: ReturnType<typeof parseDesktopAppUpdateState>
  try { state = parseDesktopAppUpdateState(raw) } catch { return }
  pendingUpdate = state
  for (const listener of updateListeners) listener(state)
})

// Appearance can initialize before the main process finishes accepting workbench facts.
const workbenchReady = window.location.protocol === 'http:' || window.location.protocol === 'https:'
  ? ipcRenderer.invoke(LAUNCHER_WORKBENCH_ROUTE_READY_CHANNEL).then(() => undefined)
  : Promise.resolve()
void workbenchReady.catch(() => {})

const bridge: DesktopBridge = Object.freeze({
  windowKind: process.argv.includes('--tockteam-note-popout') ? 'note-popout' : 'workbench',
  ...(process.argv.includes('--tockteam-note-popout') ? {} : { windowCommands: Object.freeze({
    list: async (...args: unknown[]) => {
      assertNoLauncherIpcArguments(args)
      return parseDesktopWindowCommands(await ipcRenderer.invoke('desktop:window-commands:list'))
    },
    run: async (command: DesktopWindowCommand, ...extra: unknown[]) => {
      assertNoLauncherIpcArguments(extra)
      const value: unknown = await ipcRenderer.invoke('desktop:window-commands:run', parseDesktopWindowCommand(command))
      if (typeof value !== 'boolean') throw new Error('Invalid Desktop window command response')
      return value
    },
  }) }),
  chooseWorkspace: async (): Promise<string[]> => {
    return await ipcRenderer.invoke('desktop:choose-workspace') as string[]
  },
  launcher: Object.freeze({
    getState: async (...args: unknown[]) => {
      assertNoLauncherIpcArguments(args)
      return parseDesktopLauncherState(
        await ipcRenderer.invoke(LAUNCHER_WINDOW_IPC_CHANNELS.getState),
      )
    },
    show: async (...args: unknown[]) => {
      assertNoLauncherIpcArguments(args)
      return parseDesktopLauncherState(
        await ipcRenderer.invoke(LAUNCHER_WINDOW_IPC_CHANNELS.show),
      )
    },
    settings: Object.freeze({
      getExtension: async (id: TrustedRaycastExtensionId, ...extra: unknown[]) => {
        assertNoLauncherIpcArguments(extra)
        const extensionId = parseTrustedSettingsId(id)
        const snapshot = parseTrustedSettingsSnapshot(await ipcRenderer.invoke(TRUSTED_SETTINGS_CHANNELS.get, extensionId))
        if (snapshot.extensionId !== extensionId) throw new Error('Extension settings identity mismatch')
        return snapshot
      },
      updateExtension: async (raw: TrustedSettingsUpdate, ...extra: unknown[]) => {
        assertNoLauncherIpcArguments(extra)
        const request = parseTrustedSettingsUpdate(raw)
        const result = parseTrustedSettingsResult(await ipcRenderer.invoke(TRUSTED_SETTINGS_CHANNELS.update, request))
        if (result.ok && result.snapshot.extensionId !== request.extensionId) throw new Error('Extension settings identity mismatch')
        return result
      },
      setExtensionEnabled: async (id: TrustedRaycastExtensionId, enabled: boolean, ...extra: unknown[]) => {
        assertNoLauncherIpcArguments(extra)
        const extensionId = parseTrustedSettingsId(id)
        if (typeof enabled !== 'boolean') throw new Error('Invalid extension enablement')
        const snapshot = parseTrustedSettingsSnapshot(await ipcRenderer.invoke(TRUSTED_SETTINGS_CHANNELS.enable, extensionId, enabled))
        if (snapshot.extensionId !== extensionId) throw new Error('Extension settings identity mismatch')
        return snapshot
      },
      getSnapshot: async (...args: unknown[]) => {
        assertNoLauncherIpcArguments(args)
        return parseLauncherSettingsSnapshot(await ipcRenderer.invoke(LAUNCHER_SETTINGS_IPC_CHANNELS.getSnapshot))
      },
      updateSetting: async (key: string, value: unknown, ...extra: unknown[]) => {
        assertNoLauncherIpcArguments(extra)
        const update = parseLauncherSettingUpdateArgs({ key, value })
        return parseLauncherSettingsOperationResult(await ipcRenderer.invoke(LAUNCHER_SETTINGS_IPC_CHANNELS.updateSetting, update))
      },
      importSettings: async (...args: unknown[]) => {
        assertNoLauncherIpcArguments(args)
        return parseLauncherSettingsOperationResult(await ipcRenderer.invoke(LAUNCHER_SETTINGS_IPC_CHANNELS.importSettings))
      },
      exportSettings: async (...args: unknown[]) => {
        assertNoLauncherIpcArguments(args)
        return parseLauncherSettingsOperationResult(await ipcRenderer.invoke(LAUNCHER_SETTINGS_IPC_CHANNELS.exportSettings))
      },
      resetSettings: async (...args: unknown[]) => {
        assertNoLauncherIpcArguments(args)
        return parseLauncherSettingsOperationResult(await ipcRenderer.invoke(LAUNCHER_SETTINGS_IPC_CHANNELS.resetSettings))
      },
      selectExternalSettings: async (...args: unknown[]) => {
        assertNoLauncherIpcArguments(args)
        return parseLauncherSettingsOperationResult(await ipcRenderer.invoke(LAUNCHER_SETTINGS_IPC_CHANNELS.selectExternalSettings))
      },
      revokeExternalSettings: async (...args: unknown[]) => {
        assertNoLauncherIpcArguments(args)
        return parseLauncherSettingsOperationResult(await ipcRenderer.invoke(LAUNCHER_SETTINGS_IPC_CHANNELS.revokeExternalSettings))
      },
      selectCustomBrowser: async (...args: unknown[]) => {
        assertNoLauncherIpcArguments(args)
        return parseLauncherSettingsOperationResult(await ipcRenderer.invoke(LAUNCHER_SETTINGS_IPC_CHANNELS.selectCustomBrowser))
      },
      revokeCustomBrowser: async (...args: unknown[]) => {
        assertNoLauncherIpcArguments(args)
        return parseLauncherSettingsOperationResult(await ipcRenderer.invoke(LAUNCHER_SETTINGS_IPC_CHANNELS.revokeCustomBrowser))
      },
    }),
  }),
  appUpdate: Object.freeze({
    getState: async (...args: unknown[]) => {
      assertNoLauncherIpcArguments(args)
      return parseDesktopAppUpdateState(
        await ipcRenderer.invoke(DESKTOP_APP_UPDATE_CHANNELS.getState),
      )
    },
    check: async (...args: unknown[]) => {
      assertNoLauncherIpcArguments(args)
      return parseDesktopAppUpdateActionResult(await ipcRenderer.invoke(DESKTOP_APP_UPDATE_CHANNELS.check))
    },
    download: async (...args: unknown[]) => {
      assertNoLauncherIpcArguments(args)
      return parseDesktopAppUpdateActionResult(await ipcRenderer.invoke(DESKTOP_APP_UPDATE_CHANNELS.download))
    },
    install: async (...args: unknown[]) => {
      assertNoLauncherIpcArguments(args)
      return parseDesktopAppUpdateActionResult(await ipcRenderer.invoke(DESKTOP_APP_UPDATE_CHANNELS.install))
    },
    onStateChange: (listener: (state: ReturnType<typeof parseDesktopAppUpdateState>) => void): (() => void) => {
      if (typeof listener !== 'function') throw new Error('Desktop updater listener is invalid')
      updateListeners.add(listener)
      if (pendingUpdate !== undefined) listener(pendingUpdate)
      return () => { updateListeners.delete(listener) }
    },
  }),
  launchOnStart: Object.freeze({
    get: async (...args: unknown[]): Promise<boolean> => {
      assertNoLauncherIpcArguments(args)
      const value = await ipcRenderer.invoke('desktop:launch-on-start:get')
      if (typeof value !== 'boolean') throw new Error('Invalid Launch on Start state')
      return value
    },
    set: async (enabled: boolean, ...extra: unknown[]): Promise<boolean> => {
      assertNoLauncherIpcArguments(extra)
      if (typeof enabled !== 'boolean') throw new Error('Launch on Start must be a boolean')
      const value = await ipcRenderer.invoke('desktop:launch-on-start:set', enabled)
      if (typeof value !== 'boolean') throw new Error('Invalid Launch on Start state')
      return value
    },
  }),
  onboarding: Object.freeze({
    status: async (...args: unknown[]): Promise<boolean> => {
      assertNoLauncherIpcArguments(args)
      const value: unknown = await ipcRenderer.invoke('desktop:onboarding:status')
      if (typeof value !== 'boolean') throw new Error('Invalid Desktop onboarding status')
      return value
    },
    complete: async (...args: unknown[]): Promise<void> => {
      assertNoLauncherIpcArguments(args)
      if (await ipcRenderer.invoke('desktop:onboarding:complete') !== true) throw new Error('Desktop onboarding completion failed')
    },
  }),
  getInfo: async (): Promise<DesktopInfo> => await ipcRenderer.invoke('desktop:get-info') as DesktopInfo,
  getRuntimeSnapshot: async (): Promise<DesktopRuntimeSnapshot> => {
    return await ipcRenderer.invoke('desktop:get-runtime-snapshot') as DesktopRuntimeSnapshot
  },
  revealSavedModelKey: async (ref: string, ...extra: unknown[]): Promise<string | null> => {
    assertNoLauncherIpcArguments(extra)
    if (typeof ref !== 'string' || ref.length > 128 || !/^[A-Z][A-Z0-9_]*_API_KEY$/u.test(ref)) {
      throw new Error('Invalid Models API key reference')
    }
    const value: unknown = await ipcRenderer.invoke('desktop:models:reveal-saved-key', ref)
    if (value !== null && (typeof value !== 'string' || value.length === 0)) throw new Error('Invalid Models API key response')
    return value as string | null
  },
  onCommand: (listener: (command: DesktopCommand) => void): (() => void) => {
    if (typeof listener !== 'function') throw new Error('Desktop command listener is invalid')
    commandListeners.add(listener)
    const queued = commandQueue.splice(0)
    for (const command of queued) listener(command)
    return () => { commandListeners.delete(listener) }
  },
  onRoute: (listener: (route: LauncherWorkbenchRoute) => void): (() => void) => {
    if (typeof listener !== 'function') throw new Error('Desktop route listener is invalid')
    routeListeners.add(listener)
    const queued = pendingRoute
    pendingRoute = undefined
    if (queued !== undefined) listener(queued)
    return () => { routeListeners.delete(listener) }
  },
  syncLauncherLocale: async (locale: import('./launcher-contract.ts').LauncherLocale, ...extra: unknown[]): Promise<void> => {
    assertNoLauncherIpcArguments(extra)
    const parsed = parseLauncherLocale(locale)
    await workbenchReady
    parseLauncherWindowAcknowledgement(await ipcRenderer.invoke(LAUNCHER_WINDOW_IPC_CHANNELS.syncLocale, parsed))
  },
  syncLauncherTheme: async (source: LauncherThemeSource, ...extra: unknown[]): Promise<void> => {
    assertNoLauncherIpcArguments(extra)
    const parsed = parseLauncherThemeSource(source)
    await workbenchReady
    parseLauncherWindowAcknowledgement(await ipcRenderer.invoke(LAUNCHER_WINDOW_IPC_CHANNELS.syncThemeSource, parsed))
  },
  syncWorkbenchDestination: async (destination: TockTeamDestination, ...extra: unknown[]): Promise<void> => {
    assertNoLauncherIpcArguments(extra)
    const parsed = parseLauncherDestination(destination)
    parseLauncherWindowAcknowledgement(await ipcRenderer.invoke('desktop:workbench-destination', parsed))
  },
  openExternal: async (url: string): Promise<void> => {
    await ipcRenderer.invoke('desktop:open-external', url)
  },
  setTockTutorActive: async (active: boolean): Promise<void> => {
    await ipcRenderer.invoke('desktop:set-tocktutor-active', active)
  },
  pluginMarketplace: Object.freeze({
    dispatch: async (command: MarketplaceCommand): Promise<MarketplaceSnapshot> => {
      return await ipcRenderer.invoke('desktop:plugin-marketplace-dispatch', command) as MarketplaceSnapshot
    },
    getSnapshot: async (): Promise<MarketplaceSnapshot> => {
      return await ipcRenderer.invoke('desktop:plugin-marketplace-snapshot') as MarketplaceSnapshot
    },
  }),
  tockTutor: Object.freeze({
    authorize: async (operation: DesktopCallerOperation, expectedVault?: Readonly<{ generation: number; id: string }>) => {
      return await ipcRenderer.invoke('desktop:tocktutor-authorize', { expectedVault, operation }) as { authorization: string }
    },
    cancelDispatch: async () => {
      await ipcRenderer.invoke('desktop:tocktutor-dispatch-cancel')
    },
    completeDispatch: async (request: TockTutorDesktopDispatchCompletionRequest) => {
      return await ipcRenderer.invoke('desktop:tocktutor-dispatch-complete', request) as 'handled' | 'stale' | 'unavailable'
    },
    nextDispatch: async () => {
      return await ipcRenderer.invoke('desktop:tocktutor-dispatch-next') as TockTutorDesktopDispatchEvent | 'stopped' | null
    },
  }),
  webClip: Object.freeze({
    authorizeDocument: async (frameId: number, html: string): Promise<string> => {
      return await ipcRenderer.invoke('desktop:web-clip-authorize-document', { frameId, html }) as string
    },
    onNavigationBlocked: (listener: (navigation: WebClipBlockedNavigation) => void): (() => void) => {
      const wrapped = (_event: Electron.IpcRendererEvent, raw: unknown): void => {
        if (typeof raw !== 'object' || raw === null) return
        const value = raw as Record<string, unknown>
        if (!Number.isSafeInteger(value.frameId) || typeof value.url !== 'string') return
        listener({ frameId: value.frameId as number, url: value.url })
      }
      ipcRenderer.on('desktop:web-clip-navigation-blocked', wrapped)
      return () => { ipcRenderer.removeListener('desktop:web-clip-navigation-blocked', wrapped) }
    },
  }),
})

contextBridge.exposeInMainWorld('dshDesktop', bridge)
