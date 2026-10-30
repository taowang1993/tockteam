import { lstatSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, isAbsolute } from 'node:path'
import { LAUNCHER_EXTENSION_TINTS, snapshotLauncherExtensionAppearance, type LauncherExtensionAppearance } from './launcher-extension-appearances.ts'
import { userRaycastMenuImageData } from './user-raycast-menu-image-data.ts'

const UNAVAILABLE = 'The packaged extension symbol renderer is unavailable.'
const DRAW_FAILED = 'The extension symbol could not be drawn.'
function own(value: unknown, key: string): unknown {
  if (!value || typeof value !== 'object') return
  const descriptor = Object.getOwnPropertyDescriptor(value, key)
  return descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined
}

/** Desktop-only first-party symbol rasterization; implemented through the packaged native bridge. */
export function createLauncherMacSymbolRenderer(path: string): Readonly<{
  render: (appearance: LauncherExtensionAppearance, isCurrent: () => boolean) => Promise<string>
}> {
  if (process.platform !== 'darwin' || (process as NodeJS.Process & { type?: string }).type !== 'browser') throw Error('Extension symbols require Mac Desktop Main.')
  let render: (symbol: string, color: string) => unknown
  try {
    if (!isAbsolute(path) || basename(path) !== 'menu-native.node') throw Error()
    const file = lstatSync(path)
    if (!file.isFile() || file.isSymbolicLink() || file.size <= 0 || file.size > 8 * 1024 * 1024) throw Error()
    const module: unknown = createRequire(import.meta.url)(path)
    const entry = own(module, 'renderLauncherSymbol')
    if (own(module, 'abiVersion') !== 6 || own(module, 'launcherSymbolAbiVersion') !== 1 || typeof entry !== 'function') throw Error()
    render = entry as typeof render
  } catch { throw Error(UNAVAILABLE) }
  return Object.freeze({
    render: async (value: LauncherExtensionAppearance, isCurrent: () => boolean, ...extra: unknown[]): Promise<string> => {
      const appearance = snapshotLauncherExtensionAppearance(value)
      if (extra.length || !appearance || typeof isCurrent !== 'function') throw Error('Invalid extension symbol request.')
      const current = () => {
        try { if (isCurrent()) return } catch { /* Owner failures carry no paths into presentation. */ }
        throw Error('The extension symbol is no longer current.')
      }
      current()
      let result: unknown
      try { result = await render(appearance.symbol, LAUNCHER_EXTENSION_TINTS.find(tint => tint.id === appearance.tint)!.color) }
      catch { throw Error(DRAW_FAILED) }
      current()
      if (!Buffer.isBuffer(result) || result.length < 45 || result.length > 65536) throw Error(DRAW_FAILED)
      const bytes = Buffer.from(result)
      if (bytes.readUInt32BE(16) !== 80 || bytes.readUInt32BE(20) !== 80) throw Error(DRAW_FAILED)
      const image = userRaycastMenuImageData(`data:image/png;base64,${bytes.toString('base64')}`)
      if (!image || image.pixels !== 6400 || !image.encoded.startsWith('data:image/png;base64,')) throw Error(DRAW_FAILED)
      return image.encoded
    },
  })
}
