import { randomUUID } from 'node:crypto'
import { isUserRaycastMenuTree, validMenuIcon, USER_RAYCAST_MENU_ACTION_LIMIT, type UserRaycastMenuButton } from './user-raycast-menu.ts'
import { userRaycastShortcut } from './user-raycast-shortcut.ts'
import { UserRaycastCommandLaunchError } from './user-raycast-launch.ts'
import { userRaycastMenuActionKeys } from './user-raycast-menu-action-keys.ts'
import { UserRaycastIcon } from './user-raycast-image-constants.ts'
import type { UserRaycastEvent } from './user-raycast-contract.ts'
import type { UserRaycastMessage, UserRaycastOwner } from './user-raycast-manager.ts'

export type UserRaycastMacMenu = { update: (snapshot: string) => void; close: () => void }
export type UserRaycastMacMenuClick = (generation: string, eventId: string, clickType: string) => void
export type UserRaycastMacMenuTracking = (open: boolean) => void
export type UserRaycastMenuOpen = Readonly<{ signal: AbortSignal; commit: () => void }>
export type UserRaycastMacMenuRow = {
  kind: 'item' | 'heading' | 'separator' | 'submenu'; title: string; subtitle: string; tooltip: string; symbol: string
  alternate: boolean; key: string; modifiers: number; eventId: string; children: UserRaycastMacMenuRow[]
}
export type UserRaycastMacMenuSnapshot = { generation: string; title: string; tooltip: string; symbol: string; image: string; loading: boolean; busy: boolean; placeholder: boolean; rows: UserRaycastMacMenuRow[] }
type Node = { type: string; props: Record<string, string | boolean | null>; children: Node[] }
type Current = { owner: UserRaycastOwner; sessionId: string; extensionId: string; revision: number; keys: ReadonlyMap<string, string>; model?: UserRaycastMacMenuSnapshot }
type Prepared = { model: UserRaycastMacMenuSnapshot; keys: ReadonlyMap<string, string>; waiting: Array<{ key: string; clickType: 'left-click' | 'right-click' }>; failed: boolean }
// Closed named symbols, never filenames, URLs, selectors or native roles.
const symbols: Readonly<Record<string, string>> = Object.freeze({ Circle: 'circle', Star: 'star', Checkmark: 'checkmark', XMark: 'xmark', Plus: 'plus', Minus: 'minus', Ellipsis: 'ellipsis',
  ArrowUp: 'arrow.up', ArrowDown: 'arrow.down', ArrowLeft: 'arrow.left', ArrowRight: 'arrow.right', CopyClipboard: 'doc.on.clipboard', Clipboard: 'clipboard',
  Eye: 'eye', EyeDropper: 'eyedropper', Gear: 'gearshape', Clock: 'clock', Bolt: 'bolt', Warning: 'exclamationmark.triangle', Document: 'doc', Folder: 'folder',
  Link: 'link', Trash: 'trash', Heart: 'heart', Sun: 'sun.max', Moon: 'moon', House: 'house', MagnifyingGlass: 'magnifyingglass', ArrowClockwise: 'arrow.clockwise' })
// Saved key names remain valid. SDK aliases share their declared literal value.
// The old Clipboard key keeps its symbol; its SDK value uses the copy symbol.
const sdkSymbols: Readonly<Record<string, string>> = Object.freeze({
  ...Object.fromEntries(Object.entries(symbols).flatMap(([key, image]) => {
    const value = Object.getOwnPropertyDescriptor(UserRaycastIcon, key)?.value as string | undefined
    return value ? [[value, image]] : []
  })),
  [UserRaycastIcon.CopyClipboard]: 'doc.on.clipboard', [UserRaycastIcon.Xmark]: 'xmark',
})
const symbol = (value: unknown): string => {
  if (value == null || value === '') return ''
  if (typeof value !== 'string') throw new Error('This menu icon is unsupported; use a supported named symbol.')
  if (Object.hasOwn(symbols, value)) return symbols[value]!
  if (Object.hasOwn(sdkSymbols, value)) return sdkSymbols[value]!
  throw new Error('This menu icon is unsupported; use a supported named symbol.')
}
function project(root: Node, image: string): UserRaycastMacMenuSnapshot | undefined {
  const menu = root.children[0]
  if (!menu) return
  const visit = (nodes: Node[]): UserRaycastMacMenuRow[] => nodes.flatMap(node => {
    const { type, props } = node, children = visit(node.children)
    const row: UserRaycastMacMenuRow = { kind: type === 'raycast-menu-separator' ? 'separator' : type === 'raycast-menu-submenu' ? 'submenu' : type === 'raycast-menu-section' ? 'heading' : 'item',
      title: String(props.title ?? ''), subtitle: String(props.subtitle ?? ''), tooltip: String(props.tooltip ?? ''), symbol: symbol(props.icon),
      alternate: props.isAlternate === true, eventId: String(props.actionEventId ?? ''), key: '', modifiers: 0, children: type === 'raycast-menu-submenu' ? children : [] }
    if (props.shortcut != null && props.shortcut !== 'null') {
      const shortcut = userRaycastShortcut(props.shortcut, false)
      if (!shortcut) throw new Error('This menu shortcut is unsupported.')
      row.key = shortcut.key; row.modifiers = shortcut.modifiers
    }
    return type === 'raycast-menu-section' ? children.length ? [...(row.title ? [row] : []), ...children] : [] : [row]
  })
  return { generation: randomUUID(), title: String(menu.props.title ?? ''), tooltip: String(menu.props.tooltip ?? ''), symbol: symbol(menu.props.icon), image,
    loading: menu.props.isLoading === true, busy: false, placeholder: false, rows: visit(menu.children) }
}

/** The only native input is an admitted inert tree; callbacks retain their original Host identity. */
export function createUserRaycastDesktopMenu(options: Readonly<{
  createNative: (click: UserRaycastMacMenuClick, tracking: UserRaycastMacMenuTracking) => UserRaycastMacMenu
  icon: () => Buffer
  send: (owner: UserRaycastOwner, event: UserRaycastEvent) => void | Promise<void>
  open?: (opening: UserRaycastMenuOpen) => Promise<void>
  onTracking?: (owner: UserRaycastOwner, sessionId: string, open: boolean) => void
  onError: (error: Error) => void
}>) {
  let native: UserRaycastMacMenu | undefined, cleanupPending = false
  let nativeIdentity: object | undefined, trackingOpen = false
  let current: Current | undefined, prepared: Prepared | undefined
  let published: string | undefined, reopenHint = false, hintShown = false
  let cold: { model: UserRaycastMacMenuSnapshot; starting: boolean; open?: (opening: UserRaycastMenuOpen) => Promise<void>; opening?: { controller: AbortController; committed: boolean } } | undefined
  const pending: Array<{ sessionId: string; revision: number; eventId: string }> = []
  const report = (error: unknown) => { try { options.onError(error instanceof Error ? error : new Error('Menu action failed')) } catch { /* Native callbacks must not throw into AppKit. */ } }
  const fail = (error: unknown) => { try { close() } catch { /* Cleanup custody stays retryable. */ }; report(error) }
  const publish = () => {
    const model = prepared && (trackingOpen || current?.model?.loading) ? prepared.model : current?.model ?? cold?.model
    if (!native || !model) return
    const rows = reopenHint ? [{ kind: 'item', title: 'Reopen the Menu', subtitle: '', tooltip: 'Menu content changed. Reopen the menu and try again.', symbol: '', alternate: false, key: '', modifiers: 0, eventId: '', children: [] }] : model.rows
    const wire = JSON.stringify({ ...model, rows, busy: pending.length + (prepared?.waiting.length ?? 0) >= USER_RAYCAST_MENU_ACTION_LIMIT })
    // Re-publishing identical prepared rows would disable an already tracked native menu.
    if (wire !== published) { native.update(wire); published = wire }
  }
  const changed = () => {
    if (prepared) { prepared.waiting.length = 0; prepared.failed = true }
    // AppKit defers changed rows during tracking. Only a later opening can show this hint.
    reopenHint = true; hintShown = false; publish()
    report(new Error('Menu content changed. Reopen the menu and try again.'))
  }
  const dispatch = (captured: Current, eventId: string, clickType: 'left-click' | 'right-click') => {
    const action = { sessionId: captured.sessionId, revision: captured.revision, eventId }
    pending.push(action)
    try {
      publish()
      const result = options.send(captured.owner, { ...action, kind: 'menuAction', clickType })
      Promise.resolve(result).catch(error => { if (pending.includes(action)) fail(error) })
    } catch (error) { fail(error) }
  }
  const flushPrepared = () => {
    const captured = current, cached = prepared
    if (!captured?.model || captured.model.loading || !cached?.waiting.length || cached.failed) return
    const fresh = new Map([...captured.keys].map(([eventId, key]) => [key, eventId]))
    if (cached.waiting.some(action => !fresh.has(action.key))) { changed(); return }
    const waiting = cached.waiting.splice(0)
    for (const action of waiting) {
      if (current !== captured || cleanupPending) break
      dispatch(captured, fresh.get(action.key)!, action.clickType)
    }
  }
  const endTracking = () => {
    if (!trackingOpen) return
    trackingOpen = false
    try { if (current) options.onTracking?.(current.owner, current.sessionId, false) } catch (error) { report(error) }
  }
  const openCold = () => {
    if (cold && !cold.starting) {
      const identity = nativeIdentity
      const captured = cold, opening = { controller: new AbortController(), committed: false }; captured.starting = true; captured.opening = opening
      const failed = (error: unknown) => {
        if (cold !== captured || nativeIdentity !== identity || captured.opening !== opening) return
        delete captured.opening; captured.starting = false
        if (prepared) prepared.waiting.length = 0
        try { publish() } catch (error) { fail(error); return }
        if (!opening.controller.signal.aborted && !(error instanceof UserRaycastCommandLaunchError && error.code === 'cancelled')) report(error)
      }
      try {
        if (!captured.open) throw new Error('Saved menu launch is unavailable')
        Promise.resolve(captured.open({ signal: opening.controller.signal, commit: () => { opening.committed = true } })).catch(failed)
      } catch (error) { failed(error) }
    }
  }
  const tracking = (identity: object, open: boolean) => {
    if (identity !== nativeIdentity || !(current?.model ?? cold?.model) || cleanupPending || typeof open !== 'boolean') return
    if (trackingOpen === open) return
    trackingOpen = open
    if (open && reopenHint) hintShown = true
    if (current) {
      try {
        options.onTracking?.(current.owner, current.sessionId, open)
        if (!open && reopenHint && hintShown) { reopenHint = false; prepared = undefined }
        publish()
      } catch (error) { fail(error) }
    } else if (!open && cold?.opening && !cold.opening.committed && !prepared?.waiting.length) {
      const opening = cold.opening; delete cold.opening; cold.starting = false; opening.controller.abort()
    } else if (open) openCold()
  }
  const click: UserRaycastMacMenuClick = (generation, eventId, clickType) => {
    try {
      const captured = current
      if (cleanupPending || reopenHint || pending.length + (prepared?.waiting.length ?? 0) >= USER_RAYCAST_MENU_ACTION_LIMIT || clickType !== 'left-click' && clickType !== 'right-click') return
      const owned = (rows: UserRaycastMacMenuRow[]): boolean => rows.some(row => row.kind === 'item' && row.eventId !== '' && row.eventId === eventId || owned(row.children))
      if (prepared?.model.generation === generation && owned(prepared.model.rows) && !prepared.failed) {
        const key = prepared.keys.get(eventId)
        if (!key) { changed(); return }
        prepared.waiting.push({ key, clickType }); publish()
        if (current) flushPrepared(); else openCold()
      } else if (captured?.model?.generation === generation && owned(captured.model.rows)) dispatch(captured, eventId, clickType)
    } catch (error) { fail(error) }
  }
  const close = (sessionId?: string): void => {
    if (sessionId !== undefined && current?.sessionId !== sessionId) return
    // Revoke first; retain the native handle if its cleanup needs a retry.
    pending.length = 0
    prepared = undefined; reopenHint = false; hintShown = false; published = undefined
    const opening = cold?.opening; cold = undefined; opening?.controller.abort()
    nativeIdentity = undefined
    if (current) delete current.model
    endTracking()
    cleanupPending = native !== undefined
    native?.close(); native = undefined; current = undefined; cleanupPending = false
  }
  const ensureNative = () => { if (!native) { published = undefined; const identity = {}; nativeIdentity = identity; native = options.createNative(click, open => tracking(identity, open)) } }
  const placeholder = (): UserRaycastMacMenuRow[] => [{ kind: 'item', title: 'Loading…', subtitle: '', tooltip: '', symbol: '', alternate: false, key: '', modifiers: 0, eventId: '', children: [] }]
  return { close, get sessionId() { return current?.sessionId }, suspend: (sessionId: string, open: (opening: UserRaycastMenuOpen) => Promise<void>): void => {
    if (current?.sessionId !== sessionId) return
    if (cleanupPending || trackingOpen || pending.length) throw new Error('Native menu is not idle')
    const previous = current.model, keys = current.keys
    current = undefined
    if (previous && native) {
      const cachedKeys = new Map<string, string>(); let count = 0
      const retain = (rows: UserRaycastMacMenuRow[]): UserRaycastMacMenuRow[] => rows.map(row => {
        const eventId = row.eventId ? `action-${count++}` : '', key = keys.get(row.eventId)
        if (eventId && key) cachedKeys.set(eventId, key)
        return { ...row, eventId, children: retain(row.children) }
      })
      const model = { ...previous, generation: randomUUID(), loading: false, busy: false, placeholder: false, rows: retain(previous.rows) }
      prepared = { model, keys: cachedKeys, waiting: [], failed: false }
      cold = { model, starting: false, open }
      publish()
    }
  }, restore: (button: UserRaycastMenuButton): void => {
    if (cleanupPending || native || current || cold) throw new Error('Native menu is already owned or awaiting cleanup')
    const root = { type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: button, children: [] }] }
    if (!isUserRaycastMenuTree(root)) throw new Error('Invalid saved menu projection')
    const icon = options.icon(); if (!validMenuIcon(icon)) throw new Error('Approved menu icon is invalid')
    const model = project(root, icon.toString('base64'))!
    model.placeholder = true
    // Prepared before AppKit sizes the first menu; no saved handler ever crosses a restart.
    model.rows = placeholder()
    cold = { model, starting: false, ...(options.open ? { open: options.open } : {}) }; ensureNative(); publish()
  }, accept: (owner: UserRaycastOwner, message: UserRaycastMessage): void => {
    if (message.type !== 'ready' && message.type !== 'patch') {
      if (!current || current.sessionId !== message.sessionId || current.extensionId !== message.extensionId || current.owner.webContentsId !== owner.webContentsId) return
      if (message.type === 'error') { close(message.sessionId); return }
      const action = pending[0]
      if (message.type === 'outcome' && action?.sessionId === message.sessionId && action.revision === message.revision && action.eventId === message.eventId) { pending.shift(); publish() }
      return
    }
    if (cleanupPending) throw new Error('Native menu cleanup is pending')
    if (!Number.isSafeInteger(owner.webContentsId) || !message.sessionId || message.sessionId.length > 128 || !Number.isSafeInteger(message.revision) || message.revision < 0 || !isUserRaycastMenuTree(message.root)) throw new Error('Invalid native menu projection')
    if (current && (current.sessionId !== message.sessionId || current.extensionId !== message.extensionId || current.owner.webContentsId !== owner.webContentsId)) throw new Error('Another native menu is still active')
    if (current && message.revision <= current.revision) return
    let image = current?.model?.image ?? cold?.model.image ?? ''
    if (!image && (message.root as Node).children.length) { const icon = options.icon(); if (!validMenuIcon(icon)) throw new Error('Approved menu icon is invalid'); image = icon.toString('base64') }
    const model = project(message.root as Node, image)
    const wasCold = cold !== undefined
    if (!model) cold?.opening?.controller.abort()
    if (cold?.opening && !cold.opening.committed) cold.opening.controller.abort()
    cold = undefined
    current = { owner: Object.freeze({ ...owner }), sessionId: message.sessionId, extensionId: message.extensionId, revision: message.revision, keys: userRaycastMenuActionKeys(message.root), ...(model ? { model } : {}) }
    if (!model) { prepared = undefined; reopenHint = false; published = undefined; nativeIdentity = undefined; endTracking(); cleanupPending = native !== undefined; native?.close(); native = undefined; cleanupPending = false }
    else {
      ensureNative()
      publish()
      if (wasCold && trackingOpen) options.onTracking?.(current.owner, current.sessionId, true)
      flushPrepared()
    }
  } }
}
