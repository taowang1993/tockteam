import { hasUserRaycastItemIcon, userRaycastItemIconContent, USER_RAYCAST_ITEM_ICON_FIELDS } from './user-raycast-item-icon.ts'
import { isUserRaycastGridImageProjection } from './user-raycast-grid-content.ts'
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
type MenuItem = { label?: string; enabled?: boolean; type?: 'separator'; submenu?: MenuItem[]; click?: () => void }
export const USER_RAYCAST_MENU_ACTION_LIMIT = 32
export type UserRaycastMenuButton = Readonly<{ title: string; tooltip: string; icon: string } & Partial<Record<typeof USER_RAYCAST_ITEM_ICON_FIELDS[number], string | boolean>>>

export function validMenuIcon(bytes: Buffer | undefined): bytes is Buffer {
  return !!bytes && bytes.length >= 24 && bytes.length <= 1024 * 1024
    && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
    && bytes.readUInt32BE(16) > 0 && bytes.readUInt32BE(16) <= 1024
    && bytes.readUInt32BE(20) > 0 && bytes.readUInt32BE(20) <= 1024
}

const menuProperties: Readonly<Record<string, readonly string[]>> = {
  'raycast-menu-bar': ['title', 'tooltip', 'icon', 'isLoading', ...USER_RAYCAST_ITEM_ICON_FIELDS],
  'raycast-menu-item': ['title', 'subtitle', 'tooltip', 'icon', 'shortcut', 'isAlternate', 'actionEventId', ...USER_RAYCAST_ITEM_ICON_FIELDS],
  'raycast-menu-section': ['title'],
  'raycast-menu-submenu': ['title', 'tooltip', 'icon', ...USER_RAYCAST_ITEM_ICON_FIELDS],
  'raycast-menu-separator': [],
}
const menuRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)
  && [Object.prototype, null].includes(Object.getPrototypeOf(value)) && Reflect.ownKeys(value).length <= 64
  && Reflect.ownKeys(value).every(key => { const descriptor = Object.getOwnPropertyDescriptor(value, key)!; return typeof key === 'string' && descriptor.enumerable && Object.hasOwn(descriptor, 'value') })

const menuChildren = (value: unknown): value is unknown[] => Array.isArray(value) && Object.getPrototypeOf(value) === Array.prototype && value.length <= 512
  && Reflect.ownKeys(value).length === value.length + 1 && Array.from({ length: value.length }, (_, index) => Object.getOwnPropertyDescriptor(value, index))
    .every(descriptor => descriptor?.enumerable && Object.hasOwn(descriptor, 'value'))

/** Complements the shared frame gate; native rendering and activation remain separate. */
export function isUserRaycastMenuTree(value: unknown): boolean {
  if (!menuRecord(value) || Object.keys(value).sort().join(',') !== 'children,props,type' || value.type !== 'root' || !menuRecord(value.props) || !menuChildren(value.children) || value.children.length > 1) return false
  let count = 0, items = 0, bytes = 0, artworkBytes = 0
  const handles = new Set<string>()
  const visit = (raw: unknown, depth: number, submenus: number): boolean => {
    if (!menuRecord(raw) || Object.keys(raw).sort().join(',') !== 'children,props,type' || typeof raw.type !== 'string' || !Object.hasOwn(menuProperties, raw.type)
      || !menuRecord(raw.props) || !menuChildren(raw.children) || depth > 16 || ++count > 512 || raw.children.length > 512) return false
    const { type, props, children } = raw
    if (type === 'raycast-menu-bar' && depth !== 0 || type === 'raycast-menu-item' && (++items > 256 || children.length !== 0)
      || type === 'raycast-menu-separator' && children.length !== 0 || type === 'raycast-menu-submenu' && ++submenus > 8) return false
    if ((type === 'raycast-menu-item' || type === 'raycast-menu-submenu') && typeof props.title !== 'string') return false
    if (hasUserRaycastItemIcon(props) && (props.icon != null && props.icon !== '' || !isUserRaycastGridImageProjection(userRaycastItemIconContent(props)))) return false
    for (const [key, entry] of Object.entries(props)) {
      if (!menuProperties[type]!.includes(key)) return false
      if (USER_RAYCAST_ITEM_ICON_FIELDS.includes(key)) {
        if (typeof entry === 'string' && (artworkBytes += new TextEncoder().encode(entry).byteLength) > 256 * 1024) return false
        continue
      }
      if (entry === null) { if (key === 'actionEventId') return false; continue }
      if (key === 'isLoading' || key === 'isAlternate') { if (typeof entry !== 'boolean') return false; continue }
      const limit = key === 'tooltip' ? 4096 : key === 'shortcut' ? 2048 : key === 'icon' ? 16384 : 512
      if (typeof entry !== 'string' || !entry.isWellFormed() || entry.includes('\0')) return false
      const size = new TextEncoder().encode(entry).byteLength
      if (size > limit || (bytes += size) > 65536) return false
      if (key === 'actionEventId') { if (!/^action-(?:0|[1-9]\d{0,15})$/.test(entry) || handles.has(entry)) return false; handles.add(entry) }
      if (key === 'shortcut') {
        try { const shortcut: unknown = JSON.parse(entry); if (shortcut !== null && !menuRecord(shortcut)) return false }
        catch { return false }
      }
    }
    return children.every(child => visit(child, depth + 1, submenus))
  }
  return value.children.length === 0 || visit(value.children[0], 0, 0) && (value.children[0] as Record<string, unknown>).type === 'raycast-menu-bar'
}

/** Loading keeps the previous settled button; null hides it without changing activation. */
export function userRaycastMenuButton(root: unknown): UserRaycastMenuButton | null | undefined {
  if (!isUserRaycastMenuTree(root)) throw new Error('Invalid saved menu projection')
  const menu = (root as Node).children[0]
  if (!menu) return null
  if (menu.props.isLoading === true || USER_RAYCAST_ITEM_ICON_FIELDS.some(key => key.includes('State') && menu.props[key] === 'loading')) return undefined
  return Object.freeze({ title: String(menu.props.title ?? ''), tooltip: String(menu.props.tooltip ?? ''), icon: String(menu.props.icon ?? ''),
    ...Object.fromEntries(USER_RAYCAST_ITEM_ICON_FIELDS.filter(key => Object.hasOwn(menu.props, key)).map(key => [key, menu.props[key]])) })
}

/** Optional artwork work keeps the command alive without disabling its actions. Input is an admitted tree. */
export function userRaycastMenuLoading(root: unknown): boolean {
  const visit = (node: Node): boolean => node.props.isLoading === true
    || USER_RAYCAST_ITEM_ICON_FIELDS.some(key => key.includes('State') && node.props[key] === 'loading') || node.children.some(visit)
  return visit(root as Node)
}

/** Only the pinned saved-color actions are exposed; Pick Color needs a native helper we do not support. */
export function colorPickerMenu(root: unknown, invoke: (eventId: string) => void): MenuItem[] {
  const menu = (root as Node | undefined)?.children?.find(node => node.type === 'raycast-menu-bar')
  const items: MenuItem[] = [{ label: 'Pick Color (Unsupported)', enabled: false }]
  for (const title of ['Favorites', 'Recent Colors']) {
    const section = menu?.children?.find(node => node.type === 'raycast-menu-section' && node.props.title === title)
    const saved = (section?.children ?? []).slice(0, 9).flatMap(node => {
      const label = node.props.title, eventId = node.props.actionEventId
      return node.type === 'raycast-menu-item' && typeof label === 'string' && /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6,8})$/i.test(label)
        && typeof eventId === 'string' && eventId.length > 0 && eventId.length <= 128
        ? [{ label, click: () => invoke(eventId) }] : []
    })
    items.push({ label: title, submenu: saved.length ? saved : [{ label: 'No Saved Colors', enabled: false }] })
  }
  return items
}
