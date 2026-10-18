import type { BrowserWindow, WebContents } from 'electron'

/** Finite operations on the existing Desktop window owner; no menu or focus dispatch. */
export const DESKTOP_WINDOW_COMMANDS = Object.freeze(['zoom-in', 'zoom-out', 'reset-zoom', 'minimize', 'toggle-maximize', 'toggle-full-screen', 'close'] as const)
export type DesktopWindowCommand = typeof DESKTOP_WINDOW_COMMANDS[number]

type WindowOwner = Pick<BrowserWindow, 'isDestroyed' | 'isVisible' | 'isMinimizable' | 'isMaximizable' | 'isFullScreenable' | 'isClosable' | 'isMaximized' | 'isFullScreen' | 'minimize' | 'maximize' | 'unmaximize' | 'setFullScreen' | 'close'> & {
  webContents: Pick<WebContents, 'isDestroyed' | 'getZoomLevel' | 'setZoomLevel'>
}

export function getDesktopWindowCommands(window: WindowOwner | null | undefined): readonly DesktopWindowCommand[] {
  if (!window || window.isDestroyed() || !window.isVisible() || window.webContents.isDestroyed()) return []
  return DESKTOP_WINDOW_COMMANDS.filter(command => {
    switch (command) {
      case 'minimize': return window.isMinimizable()
      case 'toggle-maximize': return window.isMaximizable()
      case 'toggle-full-screen': return window.isFullScreenable()
      case 'close': return window.isClosable()
      default: return true
    }
  })
}

export function runDesktopWindowCommand(window: WindowOwner | null | undefined, command: DesktopWindowCommand): boolean {
  if (!window || !getDesktopWindowCommands(window).includes(command)) return false
  switch (command) {
    case 'zoom-in':
    case 'zoom-out':
    case 'reset-zoom': {
      const level = command === 'reset-zoom' ? 0 : window.webContents.getZoomLevel() + (command === 'zoom-in' ? 0.5 : -0.5)
      if (!Number.isFinite(level)) return false
      window.webContents.setZoomLevel(Math.max(-8, Math.min(9, level)))
      break
    }
    case 'minimize': window.minimize(); break
    case 'toggle-maximize': window.isMaximized() ? window.unmaximize() : window.maximize(); break
    case 'toggle-full-screen': window.setFullScreen(!window.isFullScreen()); break
    case 'close': window.close(); break
  }
  return true
}

export function parseDesktopWindowCommand(value: unknown): DesktopWindowCommand {
  if (typeof value !== 'string' || !DESKTOP_WINDOW_COMMANDS.includes(value as DesktopWindowCommand)) throw new Error('Invalid Desktop window command')
  return value as DesktopWindowCommand
}

export function parseDesktopWindowCommands(value: unknown): readonly DesktopWindowCommand[] {
  if (!Array.isArray(value) || value.length > 7 || new Set(value).size !== value.length) throw new Error('Invalid Desktop window command availability')
  return Array.from(value, parseDesktopWindowCommand)
}
