import { createHash } from 'node:crypto'
import { isUserRaycastMenuTree } from './user-raycast-menu.ts'
import { userRaycastShortcut } from './user-raycast-shortcut.ts'

type Node = { type: string; props: Record<string, string | boolean | null>; children: Node[] }
type Action = { eventId: string; key: string; alternate: boolean; primary?: string }

/** Host-only semantic identity. No callback ID, render tree or session survives in a key. */
export function userRaycastMenuActionKeys(root: unknown): ReadonlyMap<string, string> {
  if (!isUserRaycastMenuTree(root)) throw new Error('Invalid menu action tree')
  const actions: Action[] = [], counts = new Map<string, number>()
  const key = (parts: unknown[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex')
  const visit = (nodes: Node[], path: ReadonlyArray<readonly [string, string]>): void => {
    let primary: string | undefined
    for (const node of nodes) {
      const { type, props } = node
      if (type === 'raycast-menu-section' || type === 'raycast-menu-submenu') {
        visit(node.children, [...path, [type, String(props.title ?? '')]]); primary = undefined; continue
      }
      if (type !== 'raycast-menu-item') { primary = undefined; continue }
      let shortcut: readonly [string, number] = ['', 0]
      if (props.shortcut != null && props.shortcut !== 'null') {
        const normalized = userRaycastShortcut(props.shortcut, false)
        if (!normalized) throw new Error('This menu shortcut is unsupported.')
        shortcut = [normalized.key, normalized.modifiers]
      }
      const alternate = props.isAlternate === true
      const identity = key([path, String(props.title ?? ''), shortcut, alternate, alternate ? primary ?? null : null])
      counts.set(identity, (counts.get(identity) ?? 0) + 1)
      actions.push({ eventId: String(props.actionEventId ?? ''), key: identity, alternate, ...(alternate && primary ? { primary } : {}) })
      if (!alternate) primary = identity
    }
  }
  const menu = (root as Node).children[0]
  if (menu) visit(menu.children, [])
  return new Map(actions.filter(action => action.eventId && counts.get(action.key) === 1
    && (!action.alternate || action.primary !== undefined && counts.get(action.primary) === 1)).map(action => [action.eventId, action.key]))
}
