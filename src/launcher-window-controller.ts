import type { Rectangle } from 'electron'
import {
  LAUNCHER_WINDOW_IPC_CHANNELS,
  type DesktopLauncherState,
  type LauncherLocale,
  type LauncherShortcutState,
} from './launcher-window-contract.ts'
import type { LauncherThemeProjection } from './launcher-theme.ts'

export const LAUNCHER_WORK_AREA_MARGIN = 16
export const LAUNCHER_TOP_FACTOR = 0.12

export const TOCKLAUNCHER_WINDOW_SIZE = Object.freeze({
  height: 475,
  width: 750,
})

function requireLauncherCleanup(errors: readonly unknown[]): void {
  if (errors.length === 1) throw errors[0]
  if (errors.length) throw new AggregateError(errors, 'Launcher cleanup could not be confirmed')
}

export function resolveLauncherDisplayWorkArea(
  displays: readonly Readonly<{ id: number; workArea: Rectangle }>[],
  primaryId: number,
  cursorWorkArea: Rectangle,
  preferExtended: boolean,
  requireExtended = false,
): Rectangle {
  if (!preferExtended) return cursorWorkArea
  const extended = displays.find(display => display.id !== primaryId)
  if (extended === undefined && requireExtended) throw new Error('TockLauncher smoke requires a connected extended display')
  return extended?.workArea ?? cursorWorkArea
}

type LauncherWebContents = Readonly<{
  id: number
  on: (...args: any[]) => unknown
  send: (channel: string, payload?: unknown) => void
}>

export type LauncherOverlayWindow = Readonly<{
  destroy: () => void
  focus: () => void
  hide: () => void
  isDestroyed: () => boolean
  isFocused: () => boolean
  isVisible: () => boolean
  loadURL: (url: string) => Promise<void>
  once: (event: 'closed', listener: () => void) => unknown
  on: {
    (event: 'blur', listener: () => void): unknown
    (event: 'hide', listener: () => void): unknown
  }
  setAlwaysOnTop: (alwaysOnTop: boolean) => void
  setBounds: (bounds: Rectangle) => void
  setVisibleOnAllWorkspaces: (
    visible: boolean,
    options?: Readonly<{
      skipTransformProcessType?: boolean
      visibleOnFullScreen?: boolean
    }>,
  ) => void
  show: () => void
  showInactive?: () => void
  webContents: LauncherWebContents
}>

type LauncherGlobalShortcut = Readonly<{
  register: (accelerator: string, callback: () => void) => boolean
  unregister: (accelerator: string) => void
}>

const DEFAULT_HIDE_WINDOW_ON = Object.freeze(['blur', 'afterInvocation'])
const DISPOSED_SHORTCUT_MESSAGE = 'The launcher is unavailable. Use the TockLauncher button in the TockTeam navigation bar.'

export function resolveLauncherShortcut(platform: NodeJS.Platform): string {
  return platform === 'darwin' ? 'Option+Space' : 'Alt+Space'
}

export function resolveLauncherBounds(workArea: Rectangle): Rectangle {
  const width = Math.max(1, Math.min(
    TOCKLAUNCHER_WINDOW_SIZE.width,
    workArea.width - (LAUNCHER_WORK_AREA_MARGIN * 2),
  ))
  const height = Math.max(1, Math.min(
    TOCKLAUNCHER_WINDOW_SIZE.height,
    workArea.height - (LAUNCHER_WORK_AREA_MARGIN * 2),
  ))
  const x = workArea.x + Math.floor((workArea.width - width) / 2)
  const minimumY = workArea.y + LAUNCHER_WORK_AREA_MARGIN
  const maximumY = Math.max(
    minimumY,
    workArea.y + workArea.height - height - LAUNCHER_WORK_AREA_MARGIN,
  )
  const preferredY = workArea.y + Math.floor(workArea.height * LAUNCHER_TOP_FACTOR)
  const y = Math.max(minimumY, Math.min(preferredY, maximumY))
  return { height, width, x, y }
}

export class LauncherOverlayController {
  private readonly args: Readonly<{
    beforeShow?: () => Promise<void>
    createWindow: () => LauncherOverlayWindow
    focusApp?: () => void | Promise<void>
    getDisplayWorkArea: () => Rectangle
    getHideWindowOn?: () => readonly string[]
    globalShortcut: LauncherGlobalShortcut
    loadWindow: (window: LauncherOverlayWindow) => Promise<void>
    platform: NodeJS.Platform
    showInactive?: boolean
    hiddenProof?: boolean
    registerWindow: (
      role: 'launcher',
      window: LauncherOverlayWindow,
    ) => void | (() => void)
    onWindowCleared?: (window: LauncherOverlayWindow, webContentsId: number) => void
    onWindowHidden?: (window: LauncherOverlayWindow, webContentsId: number) => void
    onWindowBlurred?: (window: LauncherOverlayWindow, webContentsId: number) => void
    getLocale?: () => LauncherLocale
    getThemeProjection?: () => LauncherThemeProjection
  }>
  private window: LauncherOverlayWindow | null = null
  private readonly windowOwners = new WeakMap<LauncherOverlayWindow, number>()
  private windowDisposer: (() => void) | undefined
  private windowPromise: Promise<LauncherOverlayWindow> | null = null
  private togglePromise: Promise<void> = Promise.resolve()
  private pendingLoad: { window: LauncherOverlayWindow; reject: (error: Error) => void } | undefined
  private ownsShortcut = false
  private shortcutEnabled = true
  private shortcutPaused = false
  private shortcutRegistration: object | undefined
  private shortcutState: LauncherShortcutState
  private disposed = false
  private visibilityEpoch = 0
  private readonly dialogHolds = new Set<symbol>()
  private readonly windowPreferences = {
    alwaysOnTop: true,
    visibleOnAllWorkspaces: true,
  }

  constructor(args: Readonly<{
    beforeShow?: () => Promise<void>
    createWindow: () => LauncherOverlayWindow
    focusApp?: () => void | Promise<void>
    getDisplayWorkArea: () => Rectangle
    getHideWindowOn?: () => readonly string[]
    globalShortcut: LauncherGlobalShortcut
    loadWindow: (window: LauncherOverlayWindow) => Promise<void>
    platform: NodeJS.Platform
    showInactive?: boolean
    hiddenProof?: boolean
    registerWindow: (
      role: 'launcher',
      window: LauncherOverlayWindow,
    ) => void | (() => void)
    onWindowCleared?: (window: LauncherOverlayWindow, webContentsId: number) => void
    onWindowHidden?: (window: LauncherOverlayWindow, webContentsId: number) => void
    onWindowBlurred?: (window: LauncherOverlayWindow, webContentsId: number) => void
    getLocale?: () => LauncherLocale
    getThemeProjection?: () => LauncherThemeProjection
  }>) {
    this.args = args
    this.shortcutState = Object.freeze({
      accelerator: resolveLauncherShortcut(args.platform),
      message: null,
      status: 'unavailable',
    })
  }

  registerShortcut(): LauncherShortcutState {
    const accelerator = resolveLauncherShortcut(this.args.platform)
    if (this.disposed) {
      this.shortcutState = Object.freeze({
        accelerator,
        message: DISPOSED_SHORTCUT_MESSAGE,
        status: 'unavailable',
      })
      this.releaseShortcut()
      return this.shortcutState
    }
    if (!this.shortcutEnabled || this.shortcutPaused) {
      this.shortcutState = Object.freeze({
        accelerator,
        message: !this.shortcutEnabled
          ? `${accelerator} is disabled. Use the TockLauncher button in the TockTeam navigation bar.`
          : `${accelerator} is paused while recording a shortcut.`,
        status: 'unavailable',
      })
      this.releaseShortcut()
      return this.shortcutState
    }
    if (this.ownsShortcut && this.shortcutRegistration) return this.shortcutState
    this.releaseShortcut()

    const registration = {}
    const isCurrent = () => !this.disposed && !this.shortcutPaused && this.shortcutEnabled
      && this.ownsShortcut && this.shortcutRegistration === registration
    let registered = false
    try {
      registered = this.args.globalShortcut.register(accelerator, () => {
        if (!isCurrent()) return
        void this.toggle(isCurrent).catch(() => {})
      })
    } catch {
      registered = false
    }
    this.ownsShortcut = registered
    this.shortcutRegistration = registered ? registration : undefined
    this.shortcutState = Object.freeze({
      accelerator,
      message: registered
        ? null
        : `${accelerator} is unavailable. Use the TockLauncher button in the TockTeam navigation bar.`,
      status: registered ? 'registered' : 'unavailable',
    })
    return this.shortcutState
  }

  getState(): DesktopLauncherState {
    const window = this.liveWindow()
    return Object.freeze({
      shortcut: this.shortcutState,
      visible: window?.isVisible() === true,
    })
  }

  /** Load an owned command host without opening or refocusing the launcher. */
  async prepare(isCurrent: () => boolean = () => true): Promise<LauncherOverlayWindow | undefined> {
    this.assertUsable()
    if (!isCurrent()) return
    const epoch = this.visibilityEpoch
    const window = await this.getOrCreateWindow()
    this.assertUsable()
    if (epoch !== this.visibilityEpoch || !isCurrent()) return
    if (this.window !== window || window.isDestroyed()) throw new Error('Launcher window is unavailable')
    this.assertHiddenProofWindow(window)
    return window
  }

  async show(isCurrent: () => boolean = () => true, options: Readonly<{ focusSearch?: boolean }> = {}): Promise<void> {
    this.assertUsable()
    if (!isCurrent()) return
    const epoch = this.visibilityEpoch
    const window = await this.getOrCreateWindow()
    this.assertUsable()
    if (epoch !== this.visibilityEpoch || !isCurrent()) return
    this.assertHiddenProofWindow(window)
    if (this.args.hiddenProof !== true && (!window.isVisible() || !window.isFocused()) && this.args.beforeShow !== undefined) await this.args.beforeShow()
    this.assertUsable()
    if (epoch !== this.visibilityEpoch || !isCurrent()) return
    if (this.window !== window || window.isDestroyed()) {
      throw new Error('Launcher window is unavailable')
    }
    window.setBounds(resolveLauncherBounds(this.args.getDisplayWorkArea()))
    if (this.args.hiddenProof === true) {
      this.assertHiddenProofWindow(window)
    } else if (this.args.showInactive === true) {
      if (window.showInactive === undefined) throw new Error('Inactive visual proof requires showInactive support')
      window.showInactive()
    } else {
      if (this.args.platform === 'darwin') await this.args.focusApp?.()
      this.assertUsable()
      if (epoch !== this.visibilityEpoch || this.window !== window || window.isDestroyed() || !isCurrent()) return
      window.show()
      window.focus()
    }
    this.sendTheme()
    this.sendLocale()
    if (options.focusSearch !== false) window.webContents.send(LAUNCHER_WINDOW_IPC_CHANNELS.focusSearch)
  }

  /** Apply lifecycle preferences immediately to a live overlay and future windows. */
  applyWindowPreferences(preferences: Readonly<{
    alwaysOnTop: boolean
    visibleOnAllWorkspaces: boolean
  }>): void {
    if (typeof preferences.alwaysOnTop !== 'boolean' || typeof preferences.visibleOnAllWorkspaces !== 'boolean') {
      throw new Error('Invalid TockLauncher window preferences')
    }
    this.windowPreferences.alwaysOnTop = preferences.alwaysOnTop
    this.windowPreferences.visibleOnAllWorkspaces = preferences.visibleOnAllWorkspaces
    const window = this.liveWindow()
    if (window === null) return
    window.setAlwaysOnTop(preferences.alwaysOnTop)
    this.applyWorkspaceVisibility(window)
  }

  setShortcutEnabled(enabled: boolean): void {
    if (typeof enabled !== 'boolean') throw new Error('TockLauncher shortcut state must be a boolean')
    this.shortcutEnabled = enabled
    this.registerShortcut()
  }

  /** A recording pause is independent of the user's saved shortcut preference. */
  setShortcutPaused(paused: boolean): void {
    if (typeof paused !== 'boolean') throw new Error('TockLauncher shortcut pause must be a boolean')
    this.shortcutPaused = paused
    this.registerShortcut()
  }

  hideAfterInvocation(ownerWebContentsId: number): void {
    const window = this.liveWindow()
    if (window === null || window.webContents.id !== ownerWebContentsId) return
    if (this.shouldHideOn('afterInvocation')) this.hide()
  }

  sendTheme(projection?: LauncherThemeProjection): void {
    const window = this.liveWindow()
    if (window === null) return
    const next = projection ?? this.args.getThemeProjection?.()
    if (next === undefined) return
    window.webContents.send(LAUNCHER_WINDOW_IPC_CHANNELS.theme, next)
  }

  sendLocale(locale?: LauncherLocale): void {
    const window = this.liveWindow()
    if (window === null) return
    const next = locale ?? this.args.getLocale?.()
    if (next === undefined) return
    window.webContents.send(LAUNCHER_WINDOW_IPC_CHANNELS.locale, next)
  }

  toggle(isCurrent: () => boolean = () => true): Promise<void> {
    const operation = this.togglePromise.then(async () => {
      this.assertUsable()
      if (!isCurrent()) return
      const currentWindow = this.liveWindow()
      if (currentWindow !== null) this.assertHiddenProofWindow(currentWindow)
      if (currentWindow?.isVisible()) {
        this.hide()
        return
      }
      await this.show(isCurrent)
    })
    this.togglePromise = operation.catch(() => {})
    return operation
  }

  hide(): void {
    const window = this.liveWindow()
    if (window && this.dialogHolds.size > 0) return
    this.visibilityEpoch++
    window?.hide()
  }

  canHideForOwner(webContentsId: number): boolean {
    const window = this.liveWindow()
    return !this.disposed && Number.isSafeInteger(webContentsId) && webContentsId > 0
      && window !== null && window.webContents.id === webContentsId && this.dialogHolds.size === 0
  }

  /** A command may hide only its captured launcher, and only when no owned dialog needs it. */
  hideForOwner(webContentsId: number): void {
    this.assertUsable()
    const window = this.liveWindow()
    if (!window || !this.canHideForOwner(webContentsId)) throw Error('Launcher window owner is unavailable or held')
    this.visibilityEpoch++
    window.hide()
    if (this.liveWindow() !== window || window.isVisible()) throw Error('Launcher window changed or could not be hidden')
  }

  /** Keep this exact command window behind an owned dialog; destruction still cancels its owner. */
  retainForDialog(ownerWebContentsId: number): () => void {
    this.assertUsable()
    const window = this.liveWindow()
    if (!Number.isSafeInteger(ownerWebContentsId) || !window || window.webContents.id !== ownerWebContentsId) throw Error('Dialog owner is unavailable')
    const token = Symbol()
    this.dialogHolds.add(token)
    return () => { if (this.window === window) this.dialogHolds.delete(token) }
  }

  /** Destroy the overlay while retaining the app-lifetime shortcut registration. */
  destroyWindow(): void {
    const window = this.window
    if (window === null) return
    this.destroyOwnedWindow(window)
  }

  dispose(): void {
    this.disposed = true
    const errors: unknown[] = []
    try { this.registerShortcut() } catch (error) { errors.push(error) }
    try { this.destroyWindow() } catch (error) { errors.push(error) }
    requireLauncherCleanup(errors)
  }

  private destroyOwnedWindow(window: LauncherOverlayWindow): void {
    const errors: unknown[] = []
    try { this.clearWindow(window) } catch (error) { errors.push(error) }
    try { if (!window.isDestroyed()) window.destroy() } catch (error) { errors.push(error) }
    requireLauncherCleanup(errors)
  }

  private releaseShortcut(): void {
    // Revoke callbacks before native cleanup; retain ownership if unregister throws.
    this.shortcutRegistration = undefined
    if (!this.ownsShortcut) return
    this.args.globalShortcut.unregister(this.shortcutState.accelerator)
    this.ownsShortcut = false
  }

  private assertUsable(): void {
    if (this.disposed) throw new Error('Launcher controller is disposed')
  }

  private assertHiddenProofWindow(window: LauncherOverlayWindow): void {
    if (this.args.hiddenProof === true && (this.window !== window || window.isDestroyed() || window.isVisible() !== false || window.isFocused() !== false)) {
      throw new Error('Hidden verification requires an invisible, unfocused launcher window')
    }
  }

  private liveWindow(): LauncherOverlayWindow | null {
    if (this.window?.isDestroyed()) {
      this.clearWindow(this.window)
    }
    return this.window
  }

  private shouldHideOn(reason: string): boolean {
    return (this.args.getHideWindowOn?.() ?? DEFAULT_HIDE_WINDOW_ON).includes(reason)
  }

  private applyWorkspaceVisibility(window: LauncherOverlayWindow): void {
    window.setVisibleOnAllWorkspaces(
      this.windowPreferences.visibleOnAllWorkspaces,
      this.windowPreferences.visibleOnAllWorkspaces && this.args.platform === 'darwin'
        ? { skipTransformProcessType: true, visibleOnFullScreen: true }
        : undefined,
    )
  }

  private attachWindow(window: LauncherOverlayWindow): void {
    const webContentsId = this.windowOwners.get(window)!
    window.once('closed', () => { this.clearWindow(window) })
    window.on('blur', () => {
      try { if (!this.disposed && this.window === window) this.args.onWindowBlurred?.(window, webContentsId) }
      finally { if (!this.disposed && this.window === window && this.shouldHideOn('blur')) this.hide() }
    })
    window.on('hide', () => {
      if (this.window === window) this.args.onWindowHidden?.(window, webContentsId)
    })
    window.webContents.on('did-start-navigation', (_event: unknown, _url: string, isInPlace: boolean, isMainFrame: boolean) => {
      if (this.window === window && isMainFrame && !isInPlace) this.args.onWindowCleared?.(window, webContentsId)
    })
    window.webContents.on('destroyed', () => { this.clearWindow(window) })
    window.webContents.on('render-process-gone', () => {
      if (this.window !== window) return
      this.destroyOwnedWindow(window)
    })
  }

  private clearWindow(window: LauncherOverlayWindow): void {
    if (this.window !== window) return
    this.visibilityEpoch++
    this.window = null
    this.dialogHolds.clear()
    const dispose = this.windowDisposer
    this.windowDisposer = undefined
    const pendingLoad = this.pendingLoad
    if (pendingLoad?.window === window) {
      this.pendingLoad = undefined
      pendingLoad.reject(new Error('Launcher window was destroyed while loading'))
    }
    const errors: unknown[] = []
    try { dispose?.() } catch (error) { errors.push(error) }
    try { this.args.onWindowCleared?.(window, this.windowOwners.get(window)!) } catch (error) { errors.push(error) }
    requireLauncherCleanup(errors)
  }

  private async getOrCreateWindow(): Promise<LauncherOverlayWindow> {
    if (this.windowPromise !== null) return await this.windowPromise
    const currentWindow = this.liveWindow()
    if (currentWindow !== null) return currentWindow

    const promise = (async (): Promise<LauncherOverlayWindow> => {
      this.assertUsable()
      const window = this.args.createWindow()
      try {
        this.windowOwners.set(window, window.webContents.id)
        window.setAlwaysOnTop(this.windowPreferences.alwaysOnTop)
        this.applyWorkspaceVisibility(window)
        this.window = window
        this.windowDisposer = this.args.registerWindow('launcher', window) ?? undefined
        this.attachWindow(window)
        let rejectLoad!: (error: Error) => void
        const loadFailure = new Promise<never>((_resolve, reject) => {
          rejectLoad = reject
        })
        this.pendingLoad = { window, reject: rejectLoad }
        try {
          await Promise.race([this.args.loadWindow(window), loadFailure])
        } finally {
          if (this.pendingLoad?.window === window) this.pendingLoad = undefined
        }
        this.assertUsable()
        if (this.window !== window || window.isDestroyed()) {
          throw new Error('Launcher window was destroyed while loading')
        }
        this.sendTheme()
        this.sendLocale()
        return window
      } catch (error) {
        try { this.destroyOwnedWindow(window) }
        catch (cleanupError) { throw new AggregateError([error, cleanupError], 'Launcher window loading and cleanup failed') }
        throw error
      }
    })()
    this.windowPromise = promise
    try {
      return await promise
    } finally {
      if (this.windowPromise === promise) this.windowPromise = null
    }
  }
}
