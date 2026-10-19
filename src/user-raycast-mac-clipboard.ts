import { lstatSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, isAbsolute } from 'node:path'

export type PreparedClipboardBridge = Readonly<{
  prepare: (wire: string) => Promise<unknown>
  write: (prepared: unknown) => boolean
  discard: (prepared: unknown) => void
}>

/** Preparation grants no publication authority; recheck the original owner after every wait. */
export async function publishPreparedUserRaycastClipboard(wire: string, isCurrent: () => boolean, bridge: PreparedClipboardBridge): Promise<boolean> {
  const current = (): void => { if (!isCurrent()) throw Error('Clipboard write is no longer current') }
  current()
  const prepared = await bridge.prepare(wire)
  try {
    current()
    if (bridge.write(prepared) !== true) throw Error('Clipboard write was not accepted')
    current()
    return true
  } finally { bridge.discard(prepared) }
}

/** A fixed first-party Main bridge, never an extension-supplied module or clipboard format. */
export function userRaycastMacClipboardBridge(path: string): PreparedClipboardBridge {
  if (process.platform !== 'darwin' || (process as NodeJS.Process & { type?: string }).type !== 'browser') throw Error('Clipboard writes require macOS Desktop Main')
  if (!isAbsolute(path) || basename(path) !== 'clipboard-native.node') throw Error('The packaged Clipboard bridge is unavailable')
  try {
    const file = lstatSync(path)
    if (!file.isFile() || file.size <= 0 || file.size > 8 * 1024 * 1024) throw Error()
    const module = createRequire(import.meta.url)(path) as Partial<PreparedClipboardBridge> & { abiVersion?: unknown }
    if (module.abiVersion !== 2 || typeof module.prepare !== 'function' || typeof module.write !== 'function' || typeof module.discard !== 'function') throw Error()
    return module as PreparedClipboardBridge
  } catch { throw Error('Clipboard write was not accepted') }
}

export function writeUserRaycastMacClipboard(path: string, wire: string, isCurrent: () => boolean): Promise<boolean> {
  return publishPreparedUserRaycastClipboard(wire, isCurrent, userRaycastMacClipboardBridge(path))
}
