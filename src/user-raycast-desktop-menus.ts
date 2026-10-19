import { createUserRaycastDesktopMenu, type UserRaycastMenuOpen } from './user-raycast-desktop-menu.ts'
import type { UserRaycastInstallCatalog } from './user-raycast-catalog.ts'
import type { UserRaycastMenuCommand } from './user-raycast-command-owner.ts'
import type { UserRaycastSavedMenu } from './user-raycast-menu-state.ts'
import type { UserRaycastOwner, UserRaycastMessage } from './user-raycast-manager.ts'

type Controller = ReturnType<typeof createUserRaycastDesktopMenu>
type Entry = { target: UserRaycastMenuCommand; menu: Controller; reopening?: object; retiringSession?: string }
type MenuOptions = Parameters<typeof createUserRaycastDesktopMenu>[0]
const limit = 64

/** Desktop-only native custody. Cold buttons contain no session, revision or callback handles. */
export function createUserRaycastDesktopMenus(options: Readonly<{
  catalog: UserRaycastInstallCatalog
  createNative: MenuOptions['createNative']
  icon: (bytes: Buffer) => Buffer
  open: (target: UserRaycastMenuCommand, saved: UserRaycastSavedMenu, opening: UserRaycastMenuOpen) => Promise<void>
  send: MenuOptions['send']
  onTracking: NonNullable<MenuOptions['onTracking']>
  onError: MenuOptions['onError']
}>) {
  const entries = new Set<Entry>()
  const matches = (entry: Entry, target: UserRaycastMenuCommand) => entry.target.install.sameInstallation(target.install)
    && entry.target.command === target.command && entry.target.digest === target.digest
  const create = (target: UserRaycastMenuCommand, saved?: UserRaycastSavedMenu, preparedIcon?: Buffer): Entry => {
    if (entries.size >= limit) throw new Error('Too many native extension menus')
    // This bounded authenticated read is only for a new button, never a row/loading patch.
    const icon = preparedIcon ?? options.icon(target.install.menuIcon(target.command, target.digest))
    const entry = { target, menu: createUserRaycastDesktopMenu({ createNative: options.createNative, icon: () => icon,
      send: options.send, onTracking: options.onTracking, onError: options.onError,
      ...(saved ? { open: (opening: UserRaycastMenuOpen) => options.open(target, saved, opening) } : {}),
    }) }
    entries.add(entry)
    try { if (saved?.button) entry.menu.restore(saved.button) }
    catch (error) { try { entry.menu.close(); entries.delete(entry) } catch { /* Failed native teardown retains custody. */ }; throw error }
    return entry
  }
  return {
    restore: (): void => {
      // Inventory and saved records are inert; neither discovery nor restoration activates code.
      for (const item of [...options.catalog.iterateMenuEntries()]) {
        if (!item.inventory?.enabled || item.inventory.candidate.extensionId === 'color-picker') continue
        try {
          const install = options.catalog.installation(item.id)
          let icon: Buffer | undefined
          for (const saved of install.menuRecords()) {
            if (!saved.button) continue
            const target = Object.freeze({ install, command: saved.command, digest: saved.digest, launch: saved.launch })
            if (![...entries].some(entry => matches(entry, target))) {
              // Every admitted command uses this installation's same pinned artwork.
              icon ??= options.icon(install.menuIcon(saved.command, saved.digest))
              create(target, saved, icon)
            }
          }
        } catch (error) { options.onError(error instanceof Error ? error : new Error('Saved extension menus are unavailable')) }
      }
    },
    accept: (owner: UserRaycastOwner, message: UserRaycastMessage, target: UserRaycastMenuCommand): void => {
      let entry = [...entries].find(entry => matches(entry, target))
      if (!entry && message.type !== 'ready' && message.type !== 'patch') return
      entry ??= create(target)
      entry.menu.accept(owner, message)
      if (message.type === 'ready' || message.type === 'patch') { entry.target = target; delete entry.retiringSession }
    },
    suspend: (sessionId: string): void => {
      const entry = [...entries].find(entry => entry.menu.sessionId === sessionId)
      if (!entry) return
      const target = entry.target, saved = target.install.menuRecords().find(saved => saved.command === target.command && saved.digest === target.digest && JSON.stringify(saved.launch) === JSON.stringify(target.launch))
      if (!saved) { entry.menu.close(); entries.delete(entry); return }
      const identity = {}; entry.reopening = identity; entry.retiringSession = sessionId
      entry.menu.suspend(sessionId, opening => {
        if (opening.signal.aborted || !entries.has(entry) || entry.reopening !== identity) throw new Error('Saved menu opening was cancelled')
        // Admit immediately for FIFO ordering; CommandOwner keeps the retiring slot
        // until full cleanup, so this cannot start a child before that slot is released.
        return options.open(target, saved, opening)
      })
    },
    close: (sessionId?: string): void => {
      let failure: unknown
      for (const entry of entries) {
        if (sessionId !== undefined && entry.menu.sessionId !== sessionId && entry.retiringSession !== sessionId) continue
        delete entry.reopening
        try { entry.menu.close(); entries.delete(entry) } catch (error) { failure ??= error }
      }
      if (failure) throw failure
    },
  }
}
