import { createUserRaycastDesktopMenu, type UserRaycastMenuOpen } from './user-raycast-desktop-menu.ts'
import type { SavedMenuDirectoryWalk } from './user-raycast-owned-directory.ts'
import type { UserRaycastInstallCatalog } from './user-raycast-catalog.ts'
import { USER_RAYCAST_SAVED_MENU_RESTORE_LIMIT, type UserRaycastSavedMenuBatchReader } from './user-raycast-bundle-files.ts'
import type { UserRaycastMenuCommand } from './user-raycast-command-owner.ts'
import type { UserRaycastSavedMenu } from './user-raycast-menu-state.ts'
import type { UserRaycastOwner, UserRaycastMessage } from './user-raycast-manager.ts'

type Controller = ReturnType<typeof createUserRaycastDesktopMenu>
type Entry = { target: UserRaycastMenuCommand; menu: Controller; reopening?: object; retiringSession?: string; restoring?: number }
type StagedButton = { entry: Entry; id: string; saved: UserRaycastSavedMenu; show: ReturnType<Controller['prepareRestore']> }
type ReadRecords = () => readonly UserRaycastSavedMenu[] | undefined
type MenuOptions = Parameters<typeof createUserRaycastDesktopMenu>[0]
const limit = USER_RAYCAST_SAVED_MENU_RESTORE_LIMIT
const buttonsPerTurn = 8
const betweenGroupsMs = 8

/** Desktop-only native custody. Cold buttons contain no session, revision or callback handles. */
export function createUserRaycastDesktopMenus(options: Readonly<{
  catalog: UserRaycastInstallCatalog
  readDiscoveryBatch?: UserRaycastSavedMenuBatchReader
  readSavedMenuBatch?: UserRaycastSavedMenuBatchReader
  getSavedMenuDirectoryWalk?: () => SavedMenuDirectoryWalk | undefined
  createNative: MenuOptions['createNative']
  icon: (bytes: Buffer) => Buffer
  open: (target: UserRaycastMenuCommand, saved: UserRaycastSavedMenu, opening: UserRaycastMenuOpen) => Promise<void>
  send: MenuOptions['send']
  onTracking: NonNullable<MenuOptions['onTracking']>
  onError: MenuOptions['onError']
}>) {
  const entries = new Set<Entry>()
  let restoration = 0
  let wake: (() => void) | undefined
  const invalidate = () => {
    restoration++
    wake?.()
    return restoration
  }
  const pause = () => new Promise<void>(resolve => {
    const resume = () => { clearTimeout(timer); wake = undefined; resolve() }
    const timer = setTimeout(resume, betweenGroupsMs)
    wake = resume
  })
  let pendingRead: Promise<void> | undefined
  // Discovery and final authentication share one worker slot, even across superseding restores.
  const trackRead = async <T>(read: Promise<T>): Promise<T> => {
    const draining = read.then(() => {}, () => {})
    pendingRead = draining
    try { return await read }
    finally { if (pendingRead === draining) pendingRead = undefined }
  }
  async function* discover(current: () => boolean) {
    if (!options.readDiscoveryBatch) { yield* options.catalog.iterateSavedMenuSnapshots(); return }
    for (const ids of options.catalog.savedMenuDiscoveryGroups()) {
      if (pendingRead) await pendingRead
      if (!current()) return
      const group = await trackRead(options.catalog.discoverSavedMenuGroup(ids, options.readDiscoveryBatch, current))
      if (!current()) return
      yield* group
    }
  }
  const matches = (entry: Entry, target: UserRaycastMenuCommand) => entry.target.install.sameInstallation(target.install)
    && entry.target.command === target.command && entry.target.digest === target.digest
  const openSaved = (target: UserRaycastMenuCommand, saved: UserRaycastSavedMenu) =>
    (opening: UserRaycastMenuOpen) => options.open(target, saved, opening)
  const create = (target: UserRaycastMenuCommand, preparedIcon?: Buffer): Entry => {
    if (entries.size >= limit) throw new Error('Too many native extension menus')
    // This bounded authenticated read is only for a new button, never a row/loading patch.
    const icon = preparedIcon ?? options.icon(target.install.menuIcon(target.command, target.digest))
    const entry = { target, menu: createUserRaycastDesktopMenu({ createNative: options.createNative, icon: () => icon,
      send: options.send, onTracking: options.onTracking, onError: options.onError,
    }) }
    entries.add(entry)
    return entry
  }
  const dispose = (entry: Entry) => {
    delete entry.restoring
    delete entry.reopening
    entry.menu.close()
    entries.delete(entry)
  }
  const failedButton = (entry: Entry | undefined, error: unknown) => {
    if (entry) try { dispose(entry) } catch { /* Failed native teardown retains custody. */ }
    options.onError(error instanceof Error ? error : new Error('Saved extension menus are unavailable'))
  }
  // Check every delayed button before drawing any of its group. Never cache a read across turns.
  const refreshGroup = (buttons: StagedButton[], recheck: Map<string, ReadRecords>) => {
    const records = new Map<string, readonly UserRaycastSavedMenu[]>()
    for (const item of buttons) {
      const { id, saved } = item
      const group = records.get(id) ?? recheck.get(id)?.()
      if (!group) return false
      records.set(id, group)
      const latest = group.find(r => r.command === saved.command && r.digest === saved.digest)
      if (!latest?.button) { dispose(item.entry); continue }
      if (JSON.stringify(latest.launch) !== JSON.stringify(saved.launch)) return false
      item.saved = latest
    }
    return true
  }
  const release = (owns: (entry: Entry) => boolean) => {
    let failure: unknown
    for (const entry of entries) if (owns(entry)) {
      try { dispose(entry) } catch (error) { failure ??= error }
    }
    if (failure) throw failure
  }
  return {
    restore: async (isCurrent: () => boolean = () => true): Promise<boolean> => {
      const generation = invalidate(), current = () => generation === restoration && isCurrent()
      const prepared: Array<{ id: string; target: UserRaycastMenuCommand; saved: UserRaycastSavedMenu; icon: Buffer }> = []
      // Keep the entire authenticated batch private until discovery has finished.
      await new Promise<void>(resolve => setImmediate(resolve))
      if (!current()) return false
      for await (const item of discover(current)) {
        if (!current()) return false
        if (item.snapshot?.enabled && item.snapshot.candidate.extensionId !== 'color-picker') try {
          if (item.snapshot.error) throw item.snapshot.error
          const install = options.catalog.installation(item.id)
          let icon: Buffer | undefined
          for (const saved of item.snapshot.records) {
            if (!saved.button) continue
            const target = Object.freeze({ install, command: saved.command, digest: saved.digest, launch: saved.launch })
            if ([...entries].some(entry => matches(entry, target))) continue
            if (prepared.length >= limit) throw new Error('Too many native extension menus')
            if (!item.snapshot.icon) throw new Error('Saved menu icon changed')
            icon ??= options.icon(item.snapshot.icon)
            prepared.push({ id: item.id, target, saved, icon })
          }
        } catch (error) { options.onError(error instanceof Error ? error : new Error('Saved extension menus are unavailable')) }
        await new Promise<void>(resolve => setImmediate(resolve))
        if (!current()) return false
      }
      if (!current()) return false
      // Only button-bearing targets need a second fresh byte read. Native workers
      // may yield while those bytes stay private. Final admission and controller creation never yield.
      const byInstallation = new Map<string, typeof prepared>()
      const verified: typeof prepared = []
      const recheck = new Map<string, ReadRecords>()
      for (const item of prepared) {
        const existing = byInstallation.get(item.id)
        if (existing) existing.push(item)
        else byInstallation.set(item.id, [item])
      }
      const visit = (id: string, snapshot: ReturnType<UserRaycastInstallCatalog['savedMenuSnapshot']>): boolean => {
        if (!snapshot?.enabled) return false
        if (snapshot.error) throw snapshot.error
        if (snapshot.readCurrentRecords) recheck.set(id, snapshot.readCurrentRecords)
        for (const item of byInstallation.get(id)!) {
          if (snapshot.candidate.digest !== item.target.digest) return false
          const saved = snapshot.records.find(saved => saved.command === item.target.command && saved.digest === item.target.digest)
          if (!saved?.button) continue
          if (JSON.stringify(saved.launch) !== JSON.stringify(item.saved.launch)) return false
          verified.push({ ...item, saved })
        }
        return true
      }
      let valid: boolean
      if (options.readSavedMenuBatch) {
        // A superseding restore drains the prior native group before acquiring its slot.
        if (pendingRead) { await pendingRead; if (!current()) return false }
        const walk = byInstallation.size > 1 ? options.getSavedMenuDirectoryWalk?.() : undefined
        const prepared = options.catalog.prepareFinalSavedMenuSnapshots([...byInstallation.keys()], options.readSavedMenuBatch, current, walk)
        const finish = typeof prepared === 'function' ? prepared : await trackRead(prepared)
        if (!current()) return false
        valid = finish(visit)
      } else valid = options.catalog.visitFinalSavedMenuSnapshots([...byInstallation.keys()], visit)
      if (!valid || !current()) return false
      let completed = false
      try {
        const buttons: StagedButton[] = []
        for (const item of verified) {
          if (!current()) return false
          if ([...entries].some(entry => matches(entry, item.target))) continue
          let entry: Entry | undefined
          try {
            entry = create(item.target, item.icon)
            entry.restoring = generation
            buttons.push({ entry, id: item.id, saved: item.saved, show: entry.menu.prepareRestore(item.saved.button!) })
          } catch (error) { failedButton(entry, error) }
        }
        for (let offset = 0; offset < buttons.length; offset += buttonsPerTurn) {
          if (!current()) return false
          const group = buttons.slice(offset, offset + buttonsPerTurn).filter(b => b.entry.restoring === generation)
          if (offset && !refreshGroup(group, recheck)) return false
          for (const { entry, saved, show } of group) {
            if (!current()) return false
            if (entry.restoring !== generation) continue
            try { show(saved.button, openSaved(entry.target, saved)) } catch (error) { failedButton(entry, error) }
          }
          if (offset + buttonsPerTurn < buttons.length) {
            // A native update can start another restore before there is a timer to wake.
            if (!current()) return false
            await pause()
          }
        }
        completed = current()
        return completed
      } finally {
        // Undo only this unfinished restore. A live session may have adopted a handle during a break.
        if (completed) {
          for (const entry of entries) if (entry.restoring === generation) delete entry.restoring
        } else release(entry => entry.restoring === generation)
      }
    },
    accept: (owner: UserRaycastOwner, message: UserRaycastMessage, target: UserRaycastMenuCommand): void => {
      let entry = [...entries].find(entry => matches(entry, target))
      if (!entry && message.type !== 'ready' && message.type !== 'patch') return
      entry ??= create(target)
      entry.menu.accept(owner, message)
      if (message.type === 'ready' || message.type === 'patch') { entry.target = target; delete entry.retiringSession; delete entry.restoring }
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
      invalidate()
      release(entry => sessionId === undefined || entry.menu.sessionId === sessionId || entry.retiringSession === sessionId)
    },
  }
}
