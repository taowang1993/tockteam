import { lstatSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, isAbsolute } from 'node:path'
import type { UserRaycastMacMenu, UserRaycastMacMenuClick, UserRaycastMacMenuTracking } from './user-raycast-desktop-menu.ts'

/** Only Desktop Main may load this packaged first-party bridge; there is no standalone-app fallback. */
export function createUserRaycastMacMenu(path: string, click: UserRaycastMacMenuClick, tracking: UserRaycastMacMenuTracking): UserRaycastMacMenu {
  if (process.platform !== 'darwin' || (process as NodeJS.Process & { type?: string }).type !== 'browser') throw new Error('Native extension menus require macOS Desktop Main')
  if (!isAbsolute(path) || basename(path) !== 'menu-native.node') throw new Error('The packaged native menu is unavailable')
  try {
    const file = lstatSync(path)
    if (!file.isFile() || file.isSymbolicLink() || file.size <= 0 || file.size > 8 * 1024 * 1024) throw new Error()
    const module = createRequire(import.meta.url)(path) as { abiVersion?: unknown; create?: unknown }
    if (module.abiVersion !== 5 || typeof module.create !== 'function') throw new Error()
    return module.create(click, tracking) as UserRaycastMacMenu
  } catch { throw new Error('The packaged native menu could not be loaded.') }
}
