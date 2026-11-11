import type { BrowserWindowConstructorOptions } from 'electron'
import { applyLauncherSessionPolicy } from './launcher-security.ts'
import type { LauncherThemeProjection } from './launcher-theme.ts'
import { USER_RAYCAST_HUD_READING_MS, type UserRaycastHudPresentation, type UserRaycastHudPresenter } from './user-raycast-hud-contract.ts'
import { userRaycastHudDocument, HUD_DOCUMENT_WIDTH, HUD_DOCUMENT_HEIGHT } from './user-raycast-hud-document.ts'

type Listener = (...args: any[]) => void
type Events = { on: (event: string, listener: Listener) => unknown; removeListener: (event: string, listener: Listener) => unknown }
export type UserRaycastHudWindow = Events & {
  isDestroyed: () => boolean; isVisible: () => boolean; destroy: () => void; showInactive: () => void;
  loadURL: (url: string) => Promise<unknown>; removeMenu: () => void; setIgnoreMouseEvents: (ignore: boolean) => void;
  webContents: Events & { isDestroyed: () => boolean; setWindowOpenHandler: (handler: () => { action: 'deny' }) => void;
    session: Parameters<typeof applyLauncherSessionPolicy>[0] }
}
export type UserRaycastHudOwner = Readonly<{ current: () => boolean; hide: () => void; workArea: Readonly<{ x: number; y: number; width: number; height: number }> }>
type OwnedPresentation = UserRaycastHudPresentation & { failedCleanup: boolean }

/** Main-only passive windows. Every created window is handed to the existing HUD session before load. */
export function createUserRaycastDesktopHud(options: {
  captureOwner: (owner: Parameters<UserRaycastHudPresenter>[0], menu: boolean, inactive: boolean) => UserRaycastHudOwner;
  theme: () => LauncherThemeProjection; createWindow: (options: BrowserWindowConstructorOptions) => UserRaycastHudWindow;
}) {
  let active: OwnedPresentation | undefined
  return {
    present: async (...[owner, request, isCurrent, signal, applyCloseOptions, menu = false, inactive = false]: [...Parameters<UserRaycastHudPresenter>, boolean?, boolean?]): Promise<UserRaycastHudPresentation> => {
      const captured = options.captureOwner(owner, menu, inactive)
      const current = () => !signal.aborted && isCurrent() && captured.current()
      if (!current()) throw Error('HUD owner is no longer current')
      const area = captured.workArea
      if (![area.x, area.y, area.width, area.height].every(Number.isFinite) || area.width <= 0 || area.height <= 0) throw Error('HUD display is unavailable')
      const html = userRaycastHudDocument(request.title, options.theme())
      while (active) {
        if (active.failedCleanup) throw Error('Previous HUD cleanup must be retried')
        await active.close()
      }
      if (!current()) throw Error('HUD owner is no longer current')
      const width = Math.max(1, Math.min(HUD_DOCUMENT_WIDTH, Math.floor(area.width))), height = Math.max(1, Math.min(HUD_DOCUMENT_HEIGHT, Math.floor(area.height)))
      const window = options.createWindow({
        x: Math.round(area.x + (area.width - width) / 2), y: Math.round(area.y + (area.height - height) / 2), width, height,
        title: 'TockLauncher Notification', show: false, focusable: false, frame: false, transparent: true, type: 'panel',
        alwaysOnTop: true, skipTaskbar: true, resizable: false, minimizable: false, maximizable: false, fullscreenable: false, hasShadow: false,
        webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true, webviewTag: false, javascript: false, spellcheck: false, partition: 'tockteam-user-raycast-hud' },
      })
      const shown = Promise.withResolvers<void>(), closed = Promise.withResolvers<void>(), cancelled = Promise.withResolvers<never>()
      // Retain original rejections for the owning session while preventing an early native failure from becoming unhandled.
      void shown.promise.catch(() => {}); void closed.promise.catch(() => {}); void cancelled.promise.catch(() => {})
      let ended = false, stopping = false, closing: Promise<void> | undefined
      const listeners: Array<[Events, string, Listener]> = []
      const listen = (target: Events, event: string, listener: Listener) => { target.on(event, listener); listeners.push([target, event, listener]) }
      const finish = () => {
        if (ended) return
        ended = true; signal.removeEventListener('abort', abort)
        for (const [target, event, listener] of listeners) target.removeListener(event, listener)
        if (active === presentation) active = undefined
        closed.resolve(); shown.reject(Error('HUD closed before presentation')); cancelled.reject(Error('HUD closed'))
      }
      const close = (): Promise<void> => {
        if (ended) return Promise.resolve()
        if (closing) return closing
        stopping = true; shown.reject(Error('HUD closed before presentation')); cancelled.reject(Error('HUD closed'))
        closing = Promise.resolve().then(() => {
          if (!window.isDestroyed()) window.destroy()
          if (!window.isDestroyed()) throw Error('HUD window cleanup could not be confirmed')
          finish()
        }).catch(error => { presentation.failedCleanup = true; closed.reject(error); throw error }).finally(() => { closing = undefined })
        return closing
      }
      const abort = () => { stopping = true; shown.reject(Error('HUD owner is no longer current')); cancelled.reject(Error('HUD cancelled')) }
      const gone = () => { abort(); closed.reject(Error('HUD renderer is unavailable')) }
      const presentation: OwnedPresentation = { shown: shown.promise, readingMs: USER_RAYCAST_HUD_READING_MS, closed: closed.promise, close, failedCleanup: false }
      active = presentation
      listen(window, 'closed', finish)
      signal.addEventListener('abort', abort, { once: true })
      // Start only after returning cleanup custody; cancellation also interrupts a hung load or renderer receipt.
      void Promise.resolve().then(async () => {
        if (stopping || !current()) throw Error('HUD owner is no longer current')
        applyLauncherSessionPolicy(window.webContents.session)
        window.removeMenu(); window.setIgnoreMouseEvents(true)
        window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
        const deny = (event: { preventDefault: () => void }) => event.preventDefault()
        listen(window.webContents, 'will-navigate', deny); listen(window.webContents, 'will-redirect', deny); listen(window.webContents, 'will-attach-webview', deny)
        listen(window.webContents, 'render-process-gone', gone); listen(window.webContents, 'destroyed', gone)
        await Promise.race([window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`), cancelled.promise])
        if (stopping || !current() || window.isDestroyed() || window.webContents.isDestroyed()) throw Error('HUD owner is no longer current')
        await Promise.race([applyCloseOptions(), cancelled.promise])
        if (stopping || !current() || window.isDestroyed() || window.webContents.isDestroyed()) throw Error('HUD owner is no longer current')
        window.showInactive()
        if (!window.isVisible() || !current()) throw Error('HUD could not be shown')
        captured.hide()
        if (!current()) throw Error('HUD owner is no longer current')
        shown.resolve()
      }).catch(error => shown.reject(error))
      if (signal.aborted) abort()
      return presentation
    },
  }
}
