import { createHash } from 'node:crypto'
import { isUserRaycastMenuTree } from './user-raycast-menu.ts'
import { userRaycastShortcut } from './user-raycast-shortcut.ts'

type Node = { type: string; props: Record<string, string | boolean | null>; children: Node[] }
type Action = { eventId: string; key: string; match: string; alternate: boolean; primary?: string }

// For untitled controls the subtitle or tooltip can be the only name AppKit exposes.
function fallbackName(props: Node['props']): string {
  if (String(props.title ?? '').trim()) return ''
  return String(props.subtitle ?? '').trim() || String(props.tooltip ?? '').trim()
}

/** Host-only semantic identity. No callback ID, render tree or session survives in a key. */
export function userRaycastMenuActionKeys(root: unknown): ReadonlyMap<string, string> {
  if (!isUserRaycastMenuTree(root)) throw new Error('Invalid menu action tree')
  const actions: Action[] = [], counts = new Map<string, number>()
  const key = (parts: unknown[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex')
  const visit = (nodes: Node[], path: ReadonlyArray<readonly [string, string]>, parentNames: string[]): void => {
    let primary: { key: string; name: string } | undefined
    for (const node of nodes) {
      const { type, props } = node
      if (type === 'raycast-menu-section' || type === 'raycast-menu-submenu') {
        visit(node.children, [...path, [type, String(props.title ?? '')]], [...parentNames, fallbackName(props)])
        primary = undefined; continue
      }
      if (type !== 'raycast-menu-item') { primary = undefined; continue }
      let shortcut: readonly [string, number] = ['', 0]
      if (props.shortcut != null && props.shortcut !== 'null') {
        const normalized = userRaycastShortcut(props.shortcut, false)
        if (!normalized) throw new Error('This menu shortcut is unsupported.')
        shortcut = [normalized.key, normalized.modifiers]
      }
      const alternate = props.isAlternate === true
      const identity = key([path, String(props.title ?? ''), shortcut, alternate, alternate ? primary?.key ?? null : null])
      // A changed name can veto a replay, but different hints must never disambiguate duplicate rows.
      const name = fallbackName(props)
      const names = [...parentNames, name, alternate ? primary?.name ?? '' : '']
      const match = names.some(Boolean) ? key([identity, names]) : identity
      counts.set(identity, (counts.get(identity) ?? 0) + 1)
      actions.push({ eventId: String(props.actionEventId ?? ''), key: identity, match, alternate, ...(alternate && primary ? { primary: primary.key } : {}) })
      if (!alternate) primary = { key: identity, name }
    }
  }
  const menu = (root as Node).children[0]
  if (menu) visit(menu.children, [], [])
  return new Map(actions.filter(action => action.eventId && counts.get(action.key) === 1
    && (!action.alternate || action.primary !== undefined && counts.get(action.primary) === 1)).map(action => [action.eventId, action.match]))
}
