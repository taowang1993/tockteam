import { lstatSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, isAbsolute } from 'node:path'
import type { BrowserWindow } from 'electron'
import type { FileDialogOptions } from './user-raycast-file-picker.ts'

type Parent = Pick<BrowserWindow, 'getNativeWindowHandle'>
type Properties = Readonly<FileDialogOptions['properties']>
type BeginOpenPanel = (handle: Buffer, flags: number, complete: (result?: unknown) => void) => () => void

/** A cancel request does not release the window's reservation before AppKit completes the sheet. */
export async function runUserRaycastMacFileDialog(
  window: Parent, properties: Properties, signal: AbortSignal, begin: BeginOpenPanel, onCancelFailure: () => void,
): Promise<unknown> {
  signal.throwIfAborted()
  const flags = (properties.includes('openFile') ? 1 : 0) | (properties.includes('openDirectory') ? 2 : 0)
    | (properties.includes('showHiddenFiles') ? 4 : 0) | (properties.includes('multiSelections') ? 8 : 0)
  const result = Promise.withResolvers<unknown>()
  const cancel = begin(window.getNativeWindowHandle(), flags, value => {
    if (value === undefined) result.reject(Error('File selection is unavailable'))
    else result.resolve(value)
  })
  const abort = () => {
    try { cancel() }
    catch {
      // Keep custody even if a diagnostic sink or the cancellation itself fails.
      try { onCancelFailure() } catch { /* The native completion still owns the slot. */ }
    }
  }
  signal.addEventListener('abort', abort, { once: true })
  try {
    if (signal.aborted) abort()
    return await result.promise
  } finally { signal.removeEventListener('abort', abort) }
}

export function showUserRaycastMacFileDialog(
  path: string, window: Parent, properties: Properties, signal: AbortSignal, onCancelFailure: () => void,
): Promise<unknown> {
  return runUserRaycastMacFileDialog(window, properties, signal, (handle, flags, complete) => {
    if (process.platform !== 'darwin' || (process as NodeJS.Process & { type?: string }).type !== 'browser'
      || !isAbsolute(path) || basename(path) !== 'file-dialog-native.node') throw Error('File selection is unavailable')
    let addon
    try {
      const file = lstatSync(path)
      if (file.isFile() && file.size > 0 && file.size <= 1024 * 1024)
        addon = createRequire(import.meta.url)(path) as { abiVersion?: unknown; beginOpenPanel?: BeginOpenPanel }
    } catch { /* Installation details stay in Main. */ }
    if (addon?.abiVersion !== 1 || typeof addon.beginOpenPanel !== 'function') throw Error('File selection is unavailable')
    return addon.beginOpenPanel(handle, flags, complete)
  }, onCancelFailure)
}
