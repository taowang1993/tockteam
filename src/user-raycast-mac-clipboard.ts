import { lstatSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, isAbsolute } from 'node:path'

/** A fixed first-party Main bridge, never an extension-supplied module or clipboard format. */
export function writeUserRaycastMacClipboard(path: string, wire: string): boolean {
  if (process.platform !== 'darwin' || (process as NodeJS.Process & { type?: string }).type !== 'browser') throw Error('Clipboard writes require macOS Desktop Main')
  if (!isAbsolute(path) || basename(path) !== 'clipboard-native.node') throw Error('The packaged Clipboard bridge is unavailable')
  try {
    const file = lstatSync(path)
    if (!file.isFile() || file.size <= 0 || file.size > 8 * 1024 * 1024) throw Error()
    const module = createRequire(import.meta.url)(path) as { abiVersion?: unknown; write?: unknown }
    if (module.abiVersion !== 1 || typeof module.write !== 'function') throw Error()
    return module.write(wire) === true
  } catch { throw Error('Clipboard write was not accepted') }
}
