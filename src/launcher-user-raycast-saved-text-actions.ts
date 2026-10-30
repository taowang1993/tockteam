import { snapshotUserRaycastSavedTextActions, snapshotUserRaycastSavedTextActionRemoval, type UserRaycastSavedTextAction, type UserRaycastSavedTextActionRemoval } from './user-raycast-saved-text-actions-contract.ts'
import type { UserRaycastStatus } from './user-raycast-contract.ts'

const SAVE_FAILURE = 'Reload the extension details to confirm whether the saved action was removed.'
type Row = { element: HTMLLIElement; title: HTMLElement; extension: HTMLElement; unavailable: HTMLElement; remove: HTMLButtonElement }
type Pending = Readonly<{ token: object; revision: number; key: string; focused: boolean; control: HTMLButtonElement }>
const keyOf = (action: Readonly<{ installationId: string; command: string }>) => `${action.installationId}:${action.command}`
const choicesOf = (actions: readonly UserRaycastSavedTextAction[]) => actions.map(({ installationId, command }) => ({ installationId, command }))

/** Saved choices remain removable independently of installed command search or execution. */
export function createUserRaycastSavedTextActions(document: Document, onRemove: (request: UserRaycastSavedTextActionRemoval) => Promise<void>, onReload: () => void) {
  const element = document.createElement('section')
  element.className = 'flex min-w-0 flex-col gap-3 border-t border-border pt-4'
  element.setAttribute('aria-label', 'Saved Text Actions'); element.hidden = true
  const heading = document.createElement('h3')
  heading.className = 'm-0 text-sm font-semibold'; heading.textContent = 'Saved Text Actions'; heading.tabIndex = -1
  const help = document.createElement('p')
  help.className = 'm-0 text-xs text-muted-foreground'
  help.textContent = 'Manage the commands chosen for Use Search Text With, including actions hidden from search or no longer available.'
  const list = document.createElement('ul')
  list.className = 'm-0 flex list-none flex-col gap-2 p-0'
  const empty = document.createElement('p')
  empty.className = 'm-0 text-xs text-muted-foreground'; empty.textContent = 'No text actions have been saved.'
  const metadataError = document.createElement('p'), saveError = document.createElement('p')
  for (const error of [metadataError, saveError]) {
    error.className = 'm-0 break-words text-sm text-destructive'; error.setAttribute('role', 'alert'); error.hidden = true
  }
  const reload = document.createElement('button')
  reload.type = 'button'; reload.textContent = 'Reload Details'; reload.hidden = true
  reload.className = 'self-start rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
  element.append(heading, help, list, empty, metadataError, saveError, reload)

  const rows = new Map<string, Row>()
  let confirmed: readonly UserRaycastSavedTextAction[] | undefined
  let known = false, blocked = false, disposed = false, revision = 0
  let pending: Pending | undefined
  const current = () => !disposed && !blocked && known && !element.hidden && element.isConnected
  const retained = (operation: Pending) => !disposed && pending?.token === operation.token
  const focus = () => {
    if (disposed || blocked || pending || element.hidden || !element.isConnected) return
    if (!known) { if (!reload.hidden && !reload.disabled) reload.focus(); return }
    const first = confirmed?.[0] && rows.get(keyOf(confirmed[0]))
    if (first && !first.remove.disabled) first.remove.focus(); else heading.focus()
  }
  const sync = () => {
    element.hidden = !known && !metadataError.textContent
    list.hidden = !known
    empty.hidden = !known || confirmed?.length !== 0
    metadataError.hidden = !metadataError.textContent
    saveError.hidden = !saveError.textContent
    reload.hidden = !metadataError.textContent && !saveError.textContent
    reload.disabled = disposed || blocked || pending !== undefined || !element.isConnected || element.hidden
    for (const row of rows.values()) row.remove.disabled = !current() || pending !== undefined
  }
  const paintRows = () => {
    const keys = new Set(confirmed?.map(keyOf))
    for (const [key, row] of rows) if (!keys.has(key)) { row.element.remove(); rows.delete(key) }
    let previous: HTMLElement | undefined
    for (const action of confirmed ?? []) {
      const key = keyOf(action)
      let row = rows.get(key)
      if (!row) {
        const item = document.createElement('li'), copy = document.createElement('div')
        item.className = 'flex min-w-0 items-center gap-3'
        copy.className = 'flex min-w-0 flex-1 flex-col gap-1'
        const title = document.createElement('span'), extension = document.createElement('span'), unavailable = document.createElement('span')
        title.className = 'break-words text-xs text-foreground'
        extension.className = unavailable.className = 'break-words text-xs text-muted-foreground'
        unavailable.textContent = 'Unavailable'
        copy.append(title, extension, unavailable)
        const remove = document.createElement('button')
        remove.type = 'button'; remove.textContent = 'Remove'
        remove.className = 'shrink-0 rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
        item.append(copy, remove)
        row = { element: item, title, extension, unavailable, remove }
        rows.set(key, row)
        remove.addEventListener('click', () => {
          if (!current() || pending || !remove.isConnected || remove.disabled || !confirmed) return
          const request = snapshotUserRaycastSavedTextActionRemoval({ installationId: action.installationId, command: action.command, previousChoices: choicesOf(confirmed) })
          if (!request) return
          const operation: Pending = Object.freeze({ token: {}, revision, key, focused: document.activeElement === remove, control: remove })
          pending = operation; saveError.textContent = ''; sync()
          let started = false
          void Promise.resolve().then(() => {
            if (!retained(operation) || !current() || revision !== operation.revision) throw Error('Saved text actions changed')
            started = true
            return onRemove(request)
          }).then(() => {
            if (!retained(operation) || revision !== operation.revision) return
            confirmed = confirmed?.filter(value => keyOf(value) !== operation.key)
            revision++; paintRows(); saveError.textContent = ''
          }, () => {
            if (retained(operation) && revision === operation.revision && started) saveError.textContent = SAVE_FAILURE
          }).finally(() => {
            if (!retained(operation)) return
            pending = undefined; sync()
            if (operation.focused && (document.activeElement === document.body || document.activeElement === operation.control)) focus()
          })
        })
      }
      row.title.textContent = action.title; row.extension.textContent = action.extensionTitle
      row.unavailable.hidden = action.available; row.remove.setAttribute('aria-label', `Remove ${action.title}`)
      const next = previous ? previous.nextSibling : list.firstChild
      if (next !== row.element) list.insertBefore(row.element, next)
      previous = row.element
    }
  }
  reload.addEventListener('click', () => { if (!disposed && !blocked && !pending && !reload.hidden && !reload.disabled && element.isConnected && !element.hidden) onReload() })
  return {
    element, focus,
    update(state: UserRaycastStatus, isBlocked: boolean) {
      if (disposed) return
      blocked = isBlocked
      const next = snapshotUserRaycastSavedTextActions(state.savedTextActions)
      known = next !== undefined && !state.savedTextActionError
      metadataError.textContent = state.savedTextActionError ?? ''
      if (known && next) {
        if (JSON.stringify(choicesOf(next)) !== JSON.stringify(confirmed && choicesOf(confirmed))) {
          revision++; saveError.textContent = ''
        }
        confirmed = next; paintRows()
      } else if (!state.savedTextActionError) {
        confirmed = undefined; revision++; pending = undefined; saveError.textContent = ''; paintRows()
      }
      sync()
    },
    dispose() { disposed = true; confirmed = undefined; pending = undefined; rows.clear(); element.replaceChildren() },
  }
}
