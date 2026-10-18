import type { UserRaycastMessage } from './user-raycast-manager.ts'
import type { UserRaycastToastAction } from './user-raycast-toast-contract.ts'
import { USER_RAYCAST_TOAST_LIMIT } from './user-raycast-toast-contract.ts'

type Frame = UserRaycastMessage & { toastId: string; toastRevision: number }
/** Inert owned Toast rows; all callbacks return through the existing accepted-action channel. */
export function createUserRaycastToasts(document: Document, options: {
  run: (frame: Frame, action: UserRaycastToastAction, current: () => boolean) => Promise<void>;
  decorate: (button: HTMLButtonElement, action: UserRaycastToastAction) => void;
  error: (error: unknown) => void;
}) {
  const element = document.createElement('section')
  element.setAttribute('aria-label', 'Extension Notifications'); element.hidden = true
  element.className = 'sticky bottom-0 z-20 flex min-w-0 flex-col gap-2 bg-background py-2'
  const rows = new Map<string, { frame: Frame; card: HTMLElement; title: HTMLElement; message: HTMLElement; status: HTMLElement; actions: HTMLElement; controls: Map<string, HTMLButtonElement> }>()
  const pending = new Map<string, { eventId: string }>()
  let blocked = false
  const available = () => { for (const row of rows.values()) for (const control of row.controls.values()) control.disabled = blocked || pending.has(row.frame.toastId) || pending.size >= USER_RAYCAST_TOAST_LIMIT }
  const clear = (): void => { for (const row of rows.values()) for (const control of row.controls.values()) control.disabled = true; rows.clear(); pending.clear(); element.replaceChildren(); element.hidden = true }
  const complete = (eventId: string): boolean => {
    const entry = [...pending].find(([, action]) => action.eventId === eventId)
    if (!entry) return false
    pending.delete(entry[0]); available(); return true
  }
  const update = (frame: Frame): 'applied' | 'discarded' => {
    let row = rows.get(frame.toastId)
    if (row && (row.frame.sessionId !== frame.sessionId || frame.toastRevision <= row.frame.toastRevision)) return 'discarded'
    if (frame.toastOperation === 'hide') {
      if (!row) return 'discarded'
      for (const control of row.controls.values()) control.disabled = true
      row.card.remove(); rows.delete(frame.toastId); element.hidden = rows.size === 0; return 'applied'
    }
    if (!row) {
      if (frame.toastOperation !== 'show' || rows.size >= USER_RAYCAST_TOAST_LIMIT) return 'discarded'
      const card = document.createElement('article'), title = document.createElement('p'), message = document.createElement('p'), status = document.createElement('span'), actions = document.createElement('div')
      card.dataset.toastId = frame.toastId; card.className = 'flex min-w-0 flex-col gap-2 rounded-md border border-border bg-popover p-3 text-popover-foreground shadow-sm'
      card.setAttribute('aria-live', 'polite'); card.setAttribute('aria-atomic', 'true')
      title.className = 'm-0 whitespace-pre-wrap break-words text-sm font-medium'
      message.className = 'm-0 whitespace-pre-wrap break-words text-sm text-muted-foreground'
      status.className = 'text-xs text-muted-foreground'; actions.className = 'flex flex-wrap gap-2'
      card.append(status, title, message, actions); row = { frame, card, title, message, status, actions, controls: new Map() }; rows.set(frame.toastId, row); element.append(card)
    }
    row.frame = frame; row.title.textContent = frame.title ?? ''; row.message.textContent = frame.message ?? ''; row.message.hidden = !frame.message
    row.card.dataset.toastStyle = frame.style; row.card.setAttribute('role', frame.style === 'failure' ? 'alert' : 'status')
    row.status.textContent = frame.style === 'animated' ? 'Working' : frame.style === 'failure' ? 'Error' : 'Success'
    for (const role of ['primaryAction', 'secondaryAction'] as const) {
      const action = frame[role]; let control = row.controls.get(role)
      if (!action) { control?.remove(); row.controls.delete(role); continue }
      if (!control) {
        control = document.createElement('button'); control.type = 'button'; control.className = 'rounded-md border border-border px-3 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
        control.addEventListener('click', () => {
          const currentRow = rows.get(frame.toastId), accepted = currentRow?.frame, action = accepted?.[role]
          if (blocked || !accepted || !action || pending.has(accepted.toastId) || pending.size >= USER_RAYCAST_TOAST_LIMIT || !control!.isConnected || control!.closest('[hidden], [inert], [aria-hidden="true"]')) return
          const current = () => rows.get(accepted.toastId)?.frame === accepted && control!.isConnected
          const entry = { eventId: action.eventId }; pending.set(accepted.toastId, entry); available()
          void Promise.resolve().then(() => { if (pending.get(accepted.toastId) === entry) return options.run(accepted, action, current) }).catch(error => {
            if (pending.get(accepted.toastId) !== entry) return
            pending.delete(accepted.toastId); available(); options.error(error)
          })
        })
        row.controls.set(role, control); row.actions.append(control)
      }
      control.textContent = action.title; control.removeAttribute('aria-keyshortcuts'); control.removeAttribute('aria-label'); options.decorate(control, action)
    }
    row.actions.hidden = row.controls.size === 0; element.hidden = false; available()
    return 'applied'
  }
  return { element, update, clear, complete, setBlocked: (value: boolean) => { blocked = value; available() } }
}
