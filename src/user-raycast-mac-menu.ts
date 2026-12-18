import type { SavedMenuDirectoryWalk } from './user-raycast-owned-directory.ts'
import { lstatSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, isAbsolute } from 'node:path'
import { normalizeLauncherCommandAccelerator } from './launcher-command-shortcuts.ts'
import type { UserRaycastSavedMenuBatchReader } from './user-raycast-bundle-files.ts'
import type { UserRaycastMacMenu, UserRaycastMacMenuClick, UserRaycastMacMenuTracking } from './user-raycast-desktop-menu.ts'

function assertMacMenuPath(path: string): void {
  if (process.platform !== 'darwin' || (process as NodeJS.Process & { type?: string }).type !== 'browser') throw new Error('Native extension menus require macOS Desktop Main')
  if (!isAbsolute(path) || basename(path) !== 'menu-native.node') throw new Error('The packaged native menu is unavailable')
}

type MenuBridge = {
  create: (click: UserRaycastMacMenuClick, tracking: UserRaycastMacMenuTracking) => UserRaycastMacMenu
}
function loadMacMenu(path: string): MenuBridge {
  const file = lstatSync(path)
  if (!file.isFile() || file.isSymbolicLink() || file.size <= 0 || file.size > 8 * 1024 * 1024) throw new Error()
  const module = createRequire(import.meta.url)(path) as MenuBridge & { abiVersion?: unknown }
  if (module.abiVersion !== 6 || typeof module.create !== 'function') throw new Error()
  return module
}

/** A shared Electron registration can succeed while an exclusive Mac hot key prevents delivery. */
export function canRegisterMacCommandShortcut(path: string, accelerator: string): boolean {
  assertMacMenuPath(path)
  if (normalizeLauncherCommandAccelerator(accelerator) !== accelerator) return false
  const probe = Object.getOwnPropertyDescriptor(loadMacMenu(path), 'canRegisterCommandShortcut')?.value
  if (typeof probe !== 'function') throw Error('Mac shortcut availability is unknown')
  return probe(accelerator) === true
}

/** Only Desktop Main may load this packaged first-party bridge; there is no standalone-app fallback. */
export function createUserRaycastMacMenu(path: string, click: UserRaycastMacMenuClick, tracking: UserRaycastMacMenuTracking): UserRaycastMacMenu {
  assertMacMenuPath(path)
  try { return loadMacMenu(path).create(click, tracking) }
  catch { throw new Error('The packaged native menu could not be loaded.') }
}

/** Resolve the optional ABI 6 operation once per restore. Never retry a refused walk. */
export function getMacSavedMenuDirectoryWalk(path: string): SavedMenuDirectoryWalk | undefined {
  assertMacMenuPath(path)
  const walk = Object.getOwnPropertyDescriptor(loadMacMenu(path), 'walkSavedMenuDirectory')
  if (!walk) return
  if (typeof walk.value !== 'function') throw new Error('The saved menu directory checker is unavailable')
  return walk.value as SavedMenuDirectoryWalk
}

/** Older bridges can use the checked TypeScript reader. A failed native read must fail closed. */
export function readUserRaycastMacMenuBatch(path: string, jobs: Parameters<UserRaycastSavedMenuBatchReader>[0]): ReturnType<UserRaycastSavedMenuBatchReader> {
  assertMacMenuPath(path)
  const bridge = loadMacMenu(path)
  const starter = Object.getOwnPropertyDescriptor(bridge, 'startSavedMenuBatch')
  const reader = starter ?? Object.getOwnPropertyDescriptor(bridge, 'readSavedMenuBatchWithRevisionCheck')
    ?? Object.getOwnPropertyDescriptor(bridge, 'readSavedMenuBatch')
  if (!reader) return
  if (typeof reader.value !== 'function') throw new Error('The packaged saved menu reader is unavailable')
  const batch = (reader.value as UserRaycastSavedMenuBatchReader)(jobs)
  if ((typeof batch === 'function') !== !!starter) throw new Error('The packaged saved menu reader returned an invalid batch')
  return batch
}
