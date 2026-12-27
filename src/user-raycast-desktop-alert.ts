import { randomUUID } from 'node:crypto'
import { isAbsolute } from 'node:path'
import type { BrowserWindowConstructorOptions } from 'electron'
import { applyLauncherSessionPolicy } from './launcher-security.ts'
import { parseLauncherThemeProjection, type LauncherThemeProjection } from './launcher-theme.ts'
import { snapshotUserRaycastAlertRequest } from './user-raycast-alert-contract.ts'
import { snapshotUserRaycastAlertChoice, USER_RAYCAST_ALERT_CHOICE_CHANNEL, type UserRaycastAlertChoice } from './user-raycast-alert-choice.ts'
import { USER_RAYCAST_ALERT_LIMIT, type UserRaycastAlertPresentation, type UserRaycastAlertPresenter } from './user-raycast-alert-presentation.ts'
import { userRaycastAlertDocument, USER_RAYCAST_ALERT_DOCUMENT_HEIGHT, USER_RAYCAST_ALERT_DOCUMENT_WIDTH } from './user-raycast-alert-document.ts'
import { snapshotUserRaycastAlertArtwork, type UserRaycastAlertArtwork } from './user-raycast-alert-artwork-contract.ts'

type Listener = (...args: any[]) => void
type Events = { on: (event: string, listener: Listener) => unknown; removeListener: (event: string, listener: Listener) => unknown }
export type UserRaycastAlertWindow = Events & {
  isDestroyed: () => boolean; isVisible: () => boolean; destroy: () => void; show: () => void; showInactive: () => void; focus: () => void;
  getContentSize: () => number[]; setContentSize: (width: number, height: number) => void;
  loadURL: (url: string) => Promise<unknown>; removeMenu: () => void;
  webContents: Events & { isDestroyed: () => boolean; mainFrame: unknown; getURL: () => string;
    setWindowOpenHandler: (handler: () => { action: 'deny' }) => void; session: Parameters<typeof applyLauncherSessionPolicy>[0] }
}
export type UserRaycastAlertDesktopOwner = Readonly<{
  current: () => boolean; workArea: Readonly<{ x: number; y: number; width: number; height: number }>;
  parent?: BrowserWindowConstructorOptions['parent']; retain: () => () => void; watch?: (invalidate: () => void) => () => void;
}>
type Owned = UserRaycastAlertPresentation & { start: () => void; started: boolean; failedCleanup: boolean }

/** One shared Desktop queue, with early cleanup custody and no renderer-facing native API. */
export function createUserRaycastDesktopAlerts(options: {
  preloadPath: string; theme: () => LauncherThemeProjection; createWindow: (options: BrowserWindowConstructorOptions) => UserRaycastAlertWindow;
  captureOwner: (owner: Parameters<UserRaycastAlertPresenter>[0], menu: boolean, inactive: boolean, request: Parameters<UserRaycastAlertPresenter>[1]) => UserRaycastAlertDesktopOwner;
}) {
  if (!isAbsolute(options.preloadPath)) throw Error('Confirmation preload must be absolute')
  const queue: Owned[] = []
  const pump = (): void => { const entry = queue[0]; if (entry && !entry.started) { entry.started = true; entry.start() } }
  return {
    present: async (...[owner, value, isCurrent, signal, menu = false, inactive = false]: [...Parameters<UserRaycastAlertPresenter>, boolean?, boolean?]): Promise<UserRaycastAlertPresentation> => {
      if (menu && inactive) throw Error('An inactive confirmation requires a launcher owner')
      const captured = options.captureOwner(owner, menu, inactive, value), current = () => !signal.aborted && isCurrent() && captured.current()
      if (!current()) throw Error('Confirmation owner is no longer current')
      if (queue.some(entry => entry.failedCleanup)) throw Error('Previous confirmation cleanup must be retried')
      if (queue.length >= USER_RAYCAST_ALERT_LIMIT) throw Error('Desktop confirmations are busy')
      const { origin: _origin, resolveArtwork, ...display } = value, request = snapshotUserRaycastAlertRequest(display), theme = parseLauncherThemeProjection(options.theme())
      if (resolveArtwork !== undefined && (typeof resolveArtwork !== 'function' || request.icon === undefined)) throw Error('Invalid confirmation artwork resolver')
      const documentURL = (icon: UserRaycastAlertArtwork | undefined): string => `data:text/html;charset=utf-8,${encodeURIComponent(userRaycastAlertDocument(request, theme, icon))}`
      let url = resolveArtwork === undefined ? documentURL(request.icon === undefined ? undefined : snapshotUserRaycastAlertArtwork(request.icon)) : undefined
      const area = captured.workArea
      if (![area.x, area.y, area.width, area.height].every(Number.isFinite) || area.width <= 0 || area.height <= 0) throw Error('Confirmation display is unavailable')
      if (menu && captured.parent !== undefined) throw Error('A menu confirmation cannot borrow a launcher window')
      const width = Math.max(1, Math.min(USER_RAYCAST_ALERT_DOCUMENT_WIDTH, Math.floor(area.width))), height = Math.max(1, Math.min(USER_RAYCAST_ALERT_DOCUMENT_HEIGHT, Math.floor(area.height)))
      const release = captured.retain()
      let window: UserRaycastAlertWindow
      try {
        if (!current()) throw Error('Confirmation owner is no longer current')
        window = options.createWindow({
          x: Math.round(area.x + (area.width - width) / 2), y: Math.round(area.y + (area.height - height) / 2), width, height,
          title: 'TockLauncher Confirmation', ...(captured.parent ? { parent: captured.parent, modal: !inactive } : {}),
          show: false, focusable: !inactive, frame: false, transparent: true, alwaysOnTop: true, skipTaskbar: true,
          resizable: false, minimizable: false, maximizable: false, fullscreenable: false, hasShadow: false,
          webPreferences: { preload: options.preloadPath, sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true, webviewTag: false, javascript: true, spellcheck: false, partition: `tockteam-user-raycast-alert-${randomUUID()}` },
        })
      } catch (error) { release(); throw error }
      const result = Promise.withResolvers<UserRaycastAlertChoice>(), closed = Promise.withResolvers<void>(), cancelled = Promise.withResolvers<never>()
      void result.promise.catch(() => {}); void cancelled.promise.catch(() => {})
      let ended = false, stopping = false, shown = false, frame: unknown, selected: UserRaycastAlertChoice | undefined
      let closing: Promise<void> | undefined, unwatch: (() => void) | undefined
      const listeners: Array<[Events, string, Listener]> = []
      const listen = (target: Events, event: string, listener: Listener): void => { target.on(event, listener); listeners.push([target, event, listener]) }
      const abort = (): void => { stopping = true; result.reject(Error('Confirmation owner is no longer current')); cancelled.reject(Error('Confirmation cancelled')) }
      const finish = (): void => {
        if (ended || !window.isDestroyed()) return
        if (!stopping && shown && current()) selected = Object.freeze({ confirmed: false, remember: false })
        unwatch?.(); unwatch = undefined; release()
        ended = true; signal.removeEventListener('abort', abort)
        for (const [target, event, listener] of listeners) target.removeListener(event, listener)
        const index = queue.indexOf(presentation); if (index >= 0) queue.splice(index, 1)
        closed.resolve()
        if (selected && current()) result.resolve(selected); else result.reject(Error('Confirmation closed without a current answer'))
        cancelled.reject(Error('Confirmation closed')); pump()
      }
      const close = (): Promise<void> => {
        if (ended) return Promise.resolve()
        if (closing) return closing
        stopping = true; cancelled.reject(Error('Confirmation closed'))
        if (!selected) result.reject(Error('Confirmation cancelled'))
        closing = Promise.resolve().then(() => {
          if (!window.isDestroyed()) window.destroy()
          if (!window.isDestroyed()) throw Error('Confirmation window cleanup could not be confirmed')
          finish()
        }).catch(error => { presentation.failedCleanup = true; result.reject(error); throw error }).finally(() => { closing = undefined })
        return closing
      }
      const presentation: Owned = { result: result.promise, closed: closed.promise, close, failedCleanup: false, started: false, start: () => {
        void Promise.resolve().then(async () => {
          if (stopping || !current()) throw Error('Confirmation owner is no longer current')
          applyLauncherSessionPolicy(window.webContents.session); window.removeMenu()
          window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
          const deny = (event: { preventDefault: () => void }): void => event.preventDefault()
          listen(window.webContents, 'will-navigate', deny); listen(window.webContents, 'will-redirect', deny); listen(window.webContents, 'will-attach-webview', deny)
          listen(window.webContents, 'render-process-gone', () => { if (!stopping) abort() })
          listen(window.webContents, 'destroyed', () => {
            // Native close may destroy webContents before it emits BrowserWindow.closed.
            void Promise.resolve().then(() => { if (!ended && !stopping) { if (window.isDestroyed()) finish(); else abort() } })
          })
          listen(window.webContents, 'ipc-message', (event: { senderFrame?: unknown }, channel: string, ...args: unknown[]) => {
            if (channel !== USER_RAYCAST_ALERT_CHOICE_CHANNEL) return
            if (ended || stopping || selected) return
            try {
              if (!shown || !current() || window.isDestroyed() || window.webContents.isDestroyed() || !window.isVisible()
                || event.senderFrame !== frame || window.webContents.mainFrame !== frame || (frame as { url?: unknown } | undefined)?.url !== url
                || window.webContents.getURL() !== url || args.length !== 1) throw Error('Unowned confirmation answer')
              selected = snapshotUserRaycastAlertChoice(args[0], request.rememberUserChoice)
              void close().catch(error => result.reject(error))
            } catch (error) { result.reject(error) }
          })
          if (resolveArtwork) {
            const artwork = await Promise.race([resolveArtwork(theme.mode), cancelled.promise])
            if (stopping || !current() || window.isDestroyed()) throw Error('Confirmation owner is no longer current')
            url = documentURL(snapshotUserRaycastAlertArtwork(artwork))
          }
          if (url === undefined || stopping || !current()) throw Error('Confirmation document is unavailable')
          await Promise.race([window.loadURL(url), cancelled.promise])
          if (stopping || !current() || window.isDestroyed() || window.webContents.isDestroyed() || window.webContents.getURL() !== url) throw Error('Confirmation owner is no longer current')
          frame = window.webContents.mainFrame
          if (!frame || (frame as { url?: unknown }).url !== url) throw Error('Confirmation document is unavailable')
          // The initial about:blank frame may be replaced by the data document.
          shown = true
          if (inactive) window.showInactive()
          else {
            window.show()
            // AppKit can shrink a frameless window when it becomes a sheet.
            // Measure after attachment and reuse the work-area limit, never a fixed title bar offset.
            if (captured.parent && current() && !window.isDestroyed()) {
              const [actualWidth, actualHeight] = window.getContentSize()
              if (actualWidth !== width || actualHeight !== height) window.setContentSize(width, height)
            }
            if (!window.isDestroyed() && current()) window.focus()
          }
          if (!window.isVisible() || !current()) throw Error('Confirmation could not be shown')
        }).catch(error => result.reject(error))
      } }
      listen(window, 'closed', finish)
      queue.push(presentation)
      signal.addEventListener('abort', abort, { once: true })
      try { unwatch = captured.watch?.(abort) } catch (error) { result.reject(error); abort() }
      if (signal.aborted) abort()
      pump()
      return presentation
    },
  }
}
