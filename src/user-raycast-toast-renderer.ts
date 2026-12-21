import type { UserRaycastMessage } from './user-raycast-manager.ts'
import type { UserRaycastToastAction } from './user-raycast-toast-contract.ts'
import { USER_RAYCAST_TOAST_LIMIT, USER_RAYCAST_TOAST_VISIBLE_MS } from './user-raycast-toast-contract.ts'

type Frame = UserRaycastMessage & { toastId: string; toastRevision: number }
export type UserRaycastToastClock = Readonly<{ now: () => number; setTimer: (callback: () => void, delay: number) => number; clearTimer: (timer: number) => void }>
type Row = { frame: Frame; card: HTMLElement; title: HTMLElement; message: HTMLElement; status: HTMLElement; actions: HTMLElement; dismiss: HTMLButtonElement; dismissing?: Frame; resumeFocus?: HTMLButtonElement; controls: Map<string, HTMLButtonElement>; hovered: boolean; remaining: number; startedAt?: number; timer?: number; expiryFailed: boolean }
/** Inert owned Toast rows; all callbacks return through the existing accepted-action channel. */
export function createUserRaycastToasts(document: Document, options: {
  run: (frame: Frame, action: UserRaycastToastAction, current: () => boolean) => Promise<void>;
  dismiss: (frame: Frame, current: () => boolean) => Promise<void>;
  restoreFocus: () => void;
  decorate: (button: HTMLButtonElement, action: UserRaycastToastAction) => void;
  error: (error: unknown) => void;
  clock?: UserRaycastToastClock;
}) {
  const window = document.defaultView!
  const clock = options.clock ?? { now: () => window.performance.now(), setTimer: (callback: () => void, delay: number) => window.setTimeout(callback, delay), clearTimer: (timer: number) => window.clearTimeout(timer) }
  const element = document.createElement('section')
  element.setAttribute('aria-label', 'Extension Notifications'); element.hidden = true
  element.className = 'sticky bottom-0 z-20 flex max-h-44 min-h-0 min-w-0 shrink-0 flex-col gap-1.5 overflow-y-auto'
  const rows = new Map<string, Row>()
  const pending = new Map<string, { eventId: string }>()
  let blocked = false, disposed = false
  const pause = (row: Row): void => {
    if (row.timer === undefined) return
    clock.clearTimer(row.timer); delete row.timer
    row.remaining = Math.max(0, row.remaining - Math.max(0, clock.now() - row.startedAt!)); delete row.startedAt
  }
  const paused = (row: Row): boolean => disposed || blocked || document.hidden || row.frame.style === 'animated' || row.hovered || row.card.contains(document.activeElement)
    || pending.has(row.frame.toastId) || row.dismissing !== undefined || row.expiryFailed || !row.card.isConnected || !!row.card.closest('[hidden], [inert], [aria-hidden="true"]')
  const schedule = (row: Row): void => {
    if (rows.get(row.frame.toastId) !== row || paused(row)) { pause(row); return }
    if (row.timer !== undefined) return
    const frame = row.frame
    row.startedAt = clock.now()
    const timer = clock.setTimer(() => {
      if (rows.get(frame.toastId) !== row || row.frame !== frame || row.timer !== timer) return
      delete row.timer; delete row.startedAt; row.remaining = 0
      if (!paused(row)) requestDismiss(row, true)
    }, row.remaining)
    row.timer = timer
  }
  // Chromium blurs a focused button as soon as it is disabled. Keep focus
  // inside the notification while its action or dismissal is pending.
  const setDisabled = (row: Row, button: HTMLButtonElement, busy: boolean): void => {
    if (busy && !blocked && document.activeElement === button) {
      row.resumeFocus = button
      row.card.tabIndex = -1
      row.card.focus({ preventScroll: true })
    }
    button.disabled = blocked || busy
  }
  const available = (): void => {
    for (const row of rows.values()) {
      const dismissing = row.dismissing !== undefined
      setDisabled(row, row.dismiss, dismissing)
      const busy = dismissing || pending.has(row.frame.toastId) || pending.size >= USER_RAYCAST_TOAST_LIMIT
      for (const control of row.controls.values()) setDisabled(row, control, busy)
      if (row.resumeFocus) {
        const target = row.card.contains(row.resumeFocus) ? row.resumeFocus : row.dismiss
        const retained = !blocked && document.activeElement === row.card
        if (!retained || !target.disabled) {
          delete row.resumeFocus
          if (retained) target.focus({ preventScroll: true })
          row.card.removeAttribute('tabindex')
        }
      }
      schedule(row)
    }
  }
  const requestDismiss = (row: Row, automatic = false): void => {
    const accepted = row.frame
    if (disposed || blocked || rows.get(accepted.toastId) !== row || row.dismissing || !row.dismiss.isConnected || row.dismiss.closest('[hidden], [inert], [aria-hidden="true"]')) return
    pause(row); row.dismissing = accepted; available()
    const current = () => rows.get(accepted.toastId)?.frame === accepted && row.dismiss.isConnected
    void Promise.resolve().then(() => {
      if (current()) return options.dismiss(accepted, current)
      if (row.dismissing === accepted) { delete row.dismissing; available() }
    }).catch(error => {
      if (rows.get(accepted.toastId) !== row || row.dismissing !== accepted) return
      delete row.dismissing; if (automatic) row.expiryFailed = true
      available(); options.error(error)
    })
  }
  const clear = (): void => { for (const row of rows.values()) { pause(row); row.dismiss.disabled = true; for (const control of row.controls.values()) control.disabled = true }; rows.clear(); pending.clear(); element.replaceChildren(); element.hidden = true }
  const remove = (row: Row): void => {
    const focused = row.card.contains(document.activeElement)
    pause(row)
    row.dismiss.disabled = true; for (const control of row.controls.values()) control.disabled = true
    row.card.remove(); rows.delete(row.frame.toastId); element.hidden = rows.size === 0
    if (focused) options.restoreFocus()
  }
  const dismissed = (frame: UserRaycastMessage): void => {
    const row = rows.get(frame.toastId!)
    if (!row || row.frame.sessionId !== frame.sessionId) return
    if (row.dismissing?.toastRevision === frame.toastRevision) delete row.dismissing
    if (frame.disposition === 'dismissed' && row.frame.toastRevision === frame.toastRevision) remove(row)
    available()
  }
  const complete = (eventId: string): boolean => {
    const entry = [...pending].find(([, action]) => action.eventId === eventId)
    if (!entry) return false
    pending.delete(entry[0]); available(); return true
  }
  const update = (frame: Frame): 'applied' | 'discarded' => {
    if (disposed) return 'discarded'
    let row = rows.get(frame.toastId)
    if (row && (row.frame.sessionId !== frame.sessionId || frame.toastRevision <= row.frame.toastRevision)) return 'discarded'
    if (frame.toastOperation === 'hide') {
      if (!row) return 'discarded'
      remove(row); return 'applied'
    }
    if (!row) {
      if (frame.toastOperation !== 'show' || rows.size >= USER_RAYCAST_TOAST_LIMIT) return 'discarded'
      const card = document.createElement('article'), title = document.createElement('p'), message = document.createElement('p'), status = document.createElement('span'), actions = document.createElement('div'), dismiss = document.createElement('button')
      card.dataset.toastId = frame.toastId; card.className = 'relative flex min-w-0 shrink-0 flex-col gap-1 rounded-md border border-border bg-overlay py-2 pr-24 pl-3 text-foreground'
      card.setAttribute('aria-live', 'polite'); card.setAttribute('aria-atomic', 'true')
      const heading = document.createElement('div')
      heading.className = 'flex min-w-0 items-baseline gap-2'
      title.className = 'm-0 min-w-0 whitespace-pre-wrap break-words text-sm font-medium'
      message.className = 'm-0 whitespace-pre-wrap break-words text-xs text-muted-foreground'
      status.className = 'inline-flex shrink-0 items-center text-xs text-muted-foreground'; actions.className = 'mt-1 flex flex-wrap gap-2'
      dismiss.type = 'button'; dismiss.textContent = 'Dismiss'; dismiss.setAttribute('aria-label', 'Dismiss Notification'); dismiss.dataset.toastDismiss = ''
      dismiss.className = 'absolute top-2 right-3 rounded-md border border-border bg-surface px-2 py-1 text-xs hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
      dismiss.addEventListener('click', () => {
        const currentRow = rows.get(frame.toastId)
        if (currentRow) requestDismiss(currentRow)
      })
      card.addEventListener('mouseenter', () => { const current = rows.get(frame.toastId); if (current?.card === card) { current.hovered = true; schedule(current) } })
      card.addEventListener('mouseleave', () => { const current = rows.get(frame.toastId); if (current?.card === card) { current.hovered = false; schedule(current) } })
      card.addEventListener('focusin', () => { const current = rows.get(frame.toastId); if (current?.card === card) schedule(current) })
      card.addEventListener('focusout', () => queueMicrotask(() => { const current = rows.get(frame.toastId); if (current?.card === card) schedule(current) }))
      heading.append(status, title)
      card.append(heading, message, actions, dismiss); row = { frame, card, title, message, status, actions, dismiss, controls: new Map(), hovered: false, remaining: USER_RAYCAST_TOAST_VISIBLE_MS, expiryFailed: false }; rows.set(frame.toastId, row); element.append(card)
    }
    pause(row); row.remaining = USER_RAYCAST_TOAST_VISIBLE_MS; row.expiryFailed = false
    row.frame = frame; row.title.textContent = frame.title ?? ''; row.message.textContent = frame.message ?? ''; row.message.hidden = !frame.message
    row.card.dataset.toastStyle = frame.style; row.card.setAttribute('role', frame.style === 'failure' ? 'alert' : 'status')
    row.status.textContent = frame.style === 'animated' ? 'Working' : frame.style === 'failure' ? 'Error' : 'Success'
    if (frame.style === 'animated') {
      const indicator = document.createElement('span'); indicator.setAttribute('aria-hidden', 'true'); indicator.dataset.toastWorking = ''
      indicator.className = 'mr-1 inline-block size-3 rounded-full border-2 border-current border-r-transparent align-middle motion-safe:animate-spin'
      row.status.prepend(indicator)
    }
    for (const role of ['primaryAction', 'secondaryAction'] as const) {
      const action = frame[role]; let control = row.controls.get(role)
      if (!action) {
        if (control === document.activeElement) row.dismiss.focus()
        control?.remove(); row.controls.delete(role)
        continue
      }
      if (!control) {
        control = document.createElement('button'); control.type = 'button'; control.dataset.toastAction = role; control.className = 'rounded-md border border-border px-3 py-1.5 text-sm focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
        control.addEventListener('click', () => {
          const currentRow = rows.get(frame.toastId), accepted = currentRow?.frame, action = accepted?.[role]
          if (blocked || !accepted || !action || currentRow.dismissing || pending.has(accepted.toastId) || pending.size >= USER_RAYCAST_TOAST_LIMIT || !control!.isConnected || control!.closest('[hidden], [inert], [aria-hidden="true"]')) return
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
  document.addEventListener('visibilitychange', available)
  return { element, update, dismissed, clear, complete, expire: () => { for (const row of rows.values()) remove(row) }, setBlocked: (value: boolean) => { blocked = value; available() }, dispose: () => { disposed = true; clear(); document.removeEventListener('visibilitychange', available) } }
}
