import type { LauncherInternalResultItem } from './launcher-actions.ts'
import { snapshotUserRaycastLauncherPNG } from './user-raycast-launcher-artwork.ts'

export type LauncherExtensionIcon = Readonly<{ installationId: string; imageUrl: string }>
export const LAUNCHER_MAX_EXTENSION_ICONS = 128

/** Prepared display pixels only; these records are never installation or execution authority. */
export function snapshotLauncherExtensionIcons(value: unknown): readonly LauncherExtensionIcon[] | undefined {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > LAUNCHER_MAX_EXTENSION_ICONS
      || Reflect.ownKeys(value).length !== value.length + 1) return
    const result: LauncherExtensionIcon[] = [], seen = new Set<string>()
    for (let index = 0; index < value.length; index++) {
      const entry = Object.getOwnPropertyDescriptor(value, index)
      if (!entry?.enumerable || !Object.hasOwn(entry, 'value')) return
      const item: unknown = entry.value
      if (!item || typeof item !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(item))) return
      const keys = Reflect.ownKeys(item)
      if (keys.length !== 2 || !keys.includes('installationId') || !keys.includes('imageUrl')) return
      const id = Object.getOwnPropertyDescriptor(item, 'installationId'), image = Object.getOwnPropertyDescriptor(item, 'imageUrl')
      if (!id?.enumerable || !image?.enumerable || !Object.hasOwn(id, 'value') || !Object.hasOwn(image, 'value')
        || typeof id.value !== 'string' || !(id.value === 'legacy' || /^[a-f0-9]{64}$/.test(id.value))
        || seen.has(id.value) || typeof image.value !== 'string' || image.value.length > 87500
        || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(image.value)) return
      const png = snapshotUserRaycastLauncherPNG(Buffer.from(image.value.slice(22), 'base64'))
      if (!png || png.readUInt32BE(16) !== 80 || png.readUInt32BE(20) !== 80
        || `data:image/png;base64,${png.toString('base64')}` !== image.value) return
      seen.add(id.value)
      result.push(Object.freeze({ installationId: id.value, imageUrl: image.value }))
    }
    return Object.freeze(result)
  } catch { return }
}

/** An explicit private inheritance marker and exact owned-result shape are both required. */
export function launcherExtensionIconInstallation(item: LauncherInternalResultItem): string | undefined {
  if (item.sourceExtension !== 'User Extensions' || item.inheritsExtensionIcon !== true) return
  return /^user-raycast(?:-fallback)?:(legacy|[a-f0-9]{64}):[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.exec(item.id)?.[1]
}
