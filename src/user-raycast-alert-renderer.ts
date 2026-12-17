import { bindUserRaycastAlertArtwork } from './user-raycast-alert-art-renderer.ts'

export type UserRaycastAlertAnswer = Readonly<{ confirmed: boolean; remember: boolean }>

/** Bind the static alert document without importing Host, SDK, or Node modules. */
export function bindUserRaycastAlert(document: Document, submit: (answer: UserRaycastAlertAnswer) => void | Promise<void>): () => void {
  const view = document.defaultView
  const dialog = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]')
  const title = document.getElementById('alert-title'), message = document.getElementById('alert-message')
  const primary = document.getElementById('alert-primary'), dismiss = document.getElementById('alert-dismiss')
  const status = document.getElementById('alert-status'), remember = document.getElementById('alert-remember')
  if (!view || !dialog || !title || !message || typeof submit !== 'function'
    || !(primary instanceof view.HTMLButtonElement) || !(dismiss instanceof view.HTMLButtonElement) || !status
    || !['default', 'cancel', 'destructive'].includes(document.body?.dataset.alertPrimaryStyle ?? '')
    || remember !== null && !(remember instanceof view.HTMLInputElement && remember.type === 'checkbox' && dialog.contains(remember))) {
    throw new Error('Alert document is incomplete')
  }
  let disposed = false, submitted = false
  const disposeArtwork = bindUserRaycastAlertArtwork(document, () => !disposed && !submitted)
  const checkbox = remember instanceof view.HTMLInputElement ? remember : undefined
  // Let the keyboard reach the scroll area without changing the initial choice.
  const scrollable = message.scrollHeight > message.clientHeight
  if (scrollable) message.tabIndex = 0
  const controls = (): HTMLElement[] => [
    ...(scrollable ? [message] : []),
    ...[dismiss, primary, ...(checkbox ? [checkbox] : [])].filter(control => !control.disabled),
  ]
  const finish = (confirmed: boolean): void => {
    if (disposed || submitted) return
    submitted = true
    const answer = Object.freeze({ confirmed, remember: checkbox?.checked === true })
    primary.disabled = true; dismiss.disabled = true
    if (checkbox) checkbox.disabled = true
    const showFailure = (): void => { if (!disposed) status.textContent = 'This confirmation is no longer available.' }
    try { void Promise.resolve(submit(answer)).catch(showFailure) } catch { showFailure() }
  }
  const onPrimary = (): void => finish(true)
  const onDismiss = (): void => finish(false)
  const onKeydown = (event: KeyboardEvent): void => {
    if (disposed || submitted) return
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); finish(false); return }
    if (event.key !== 'Tab') return
    const enabled = controls()
    if (!enabled.length) return
    const first = enabled[0]!, last = enabled.at(-1)!, active = document.activeElement
    if (event.shiftKey && (active === first || !dialog.contains(active))) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && (active === last || !dialog.contains(active))) { event.preventDefault(); first.focus() }
  }
  primary.addEventListener('click', onPrimary)
  dismiss.addEventListener('click', onDismiss)
  document.addEventListener('keydown', onKeydown)
  ;(document.body.dataset.alertPrimaryStyle === 'default' ? primary : dismiss).focus()
  return () => {
    if (disposed) return
    disposed = true
    if (scrollable) message.removeAttribute('tabindex')
    disposeArtwork()
    primary.removeEventListener('click', onPrimary)
    dismiss.removeEventListener('click', onDismiss)
    document.removeEventListener('keydown', onKeydown)
  }
}
