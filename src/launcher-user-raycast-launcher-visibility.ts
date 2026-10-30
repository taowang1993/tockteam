import {
  snapshotUserRaycastLauncherVisibilityUpdate,
  type UserRaycastLauncherVisibilityUpdate,
} from './user-raycast-launcher-visibility-contract.ts'
import type { UserRaycastStatus } from './user-raycast-contract.ts'

const SAVE_FAILURE = 'Reload the extension details to confirm whether visibility changed.'
type Pending = Readonly<{ token: object; revision: number; visible: boolean }>

/** Controls whether installed extension commands appear in launcher search. */
export function createUserRaycastLauncherVisibility(
  document: Document,
  onSave: (request: UserRaycastLauncherVisibilityUpdate) => Promise<void>,
  onReload: () => void,
): {
  element: HTMLElement
  update(state: UserRaycastStatus, blocked: boolean): void
  dispose(): void
  focus(): void
} {
  const element = document.createElement('section')
  element.className = 'flex min-w-0 flex-col gap-3 border-t border-border pt-4'
  element.hidden = true
  element.setAttribute('aria-label', 'Launcher Visibility')
  const heading = document.createElement('h3')
  heading.className = 'm-0 text-sm font-semibold'
  heading.textContent = 'Launcher Visibility'
  const label = document.createElement('label')
  label.className = 'flex min-w-0 items-center gap-2 text-xs text-muted-foreground'
  const checkbox = document.createElement('input')
  checkbox.type = 'checkbox'
  checkbox.className = 'size-4 accent-primary focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
  checkbox.setAttribute('aria-label', 'Show Installed Extension Commands')
  const labelText = document.createElement('span')
  labelText.textContent = 'Show Installed Extension Commands'
  label.append(checkbox, labelText)
  const help = document.createElement('p')
  help.className = 'm-0 text-xs text-muted-foreground'
  help.textContent = 'Hiding these commands also hides their saved text actions. Your extension settings and individual choices are kept.'
  const metadataError = document.createElement('p')
  metadataError.className = 'm-0 break-words text-sm text-destructive'
  metadataError.setAttribute('role', 'alert')
  metadataError.hidden = true
  const saveError = document.createElement('p')
  saveError.className = 'm-0 break-words text-sm text-destructive'
  saveError.setAttribute('role', 'alert')
  saveError.hidden = true
  const reload = document.createElement('button')
  reload.type = 'button'
  reload.textContent = 'Reload Details'
  reload.className = 'self-start rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
  reload.hidden = true
  element.append(heading, label, help, metadataError, saveError, reload)

  let current: UserRaycastStatus | undefined
  let confirmedVisible: boolean | undefined
  let revision = 0
  let pending: Pending | undefined
  let blocked = false
  let disposed = false

  const hasValue = (state: UserRaycastStatus | undefined): state is UserRaycastStatus & { launcherCommandsVisible: boolean } =>
    typeof state?.launcherCommandsVisible === 'boolean'
  const isCurrent = (): boolean => !disposed && !blocked && element.isConnected && !element.hidden && hasValue(current)
  const isRetained = (operation: Pending): boolean => !disposed && pending?.token === operation.token
  const syncControls = (): void => {
    const metadataErrorVisible = !!current?.launcherVisibilityError
    const available = hasValue(current) || metadataErrorVisible
    element.hidden = !available
    label.hidden = !hasValue(current)
    checkbox.disabled = blocked || pending !== undefined || !isCurrent()
    metadataError.textContent = current?.launcherVisibilityError ?? ''
    metadataError.hidden = !metadataError.textContent
    saveError.hidden = !saveError.textContent
    reload.hidden = !metadataErrorVisible && !saveError.textContent
    reload.disabled = blocked || pending !== undefined || !element.isConnected || element.hidden
  }

  checkbox.addEventListener('change', () => {
    if (pending !== undefined) {
      checkbox.checked = pending.visible
      return
    }
    if (!isCurrent() || blocked || !checkbox.isConnected || confirmedVisible === undefined) {
      if (confirmedVisible !== undefined) checkbox.checked = confirmedVisible
      return
    }
    const visible = checkbox.checked
    if (visible === confirmedVisible) {
      checkbox.checked = confirmedVisible
      return
    }
    const request = snapshotUserRaycastLauncherVisibilityUpdate({ visible, previousVisible: confirmedVisible })
    if (!request) {
      checkbox.checked = confirmedVisible
      saveError.textContent = SAVE_FAILURE
      saveError.hidden = false
      syncControls()
      return
    }
    saveError.textContent = ''
    saveError.hidden = true
    const operation: Pending = Object.freeze({ token: {}, revision, visible })
    pending = operation
    syncControls()
    let saveStarted = false
    void Promise.resolve().then(() => {
      if (!isRetained(operation) || !isCurrent() || revision !== operation.revision) throw Error('Launcher visibility changed')
      saveStarted = true
      return onSave(request)
    }).then(() => {
      if (!isRetained(operation) || revision !== operation.revision) return
      confirmedVisible = visible
      revision++
      checkbox.checked = visible
      saveError.textContent = ''
      saveError.hidden = true
    }, () => {
      if (!isRetained(operation) || revision !== operation.revision) return
      if (confirmedVisible !== undefined) checkbox.checked = confirmedVisible
      if (saveStarted) {
        saveError.textContent = SAVE_FAILURE
        saveError.hidden = false
      }
    }).finally(() => {
      if (!isRetained(operation)) return
      pending = undefined
      syncControls()
    })
  })

  reload.addEventListener('click', () => {
    if (disposed || blocked || pending !== undefined || reload.hidden || reload.disabled || !element.isConnected || element.hidden) return
    onReload()
  })

  return {
    element,
    update(next, isBlocked) {
      if (disposed) return
      const state = next
      current = state
      blocked = isBlocked
      if (hasValue(state)) {
        if (confirmedVisible !== state.launcherCommandsVisible) {
          confirmedVisible = state.launcherCommandsVisible
          revision++
          checkbox.checked = confirmedVisible
          saveError.textContent = ''
          saveError.hidden = true
        } else if (pending === undefined) {
          checkbox.checked = confirmedVisible
        }
      } else if (!state.launcherVisibilityError) {
        confirmedVisible = undefined
        revision++
        pending = undefined
        checkbox.checked = false
        saveError.textContent = ''
        saveError.hidden = true
      }
      syncControls()
    },
    dispose() {
      disposed = true
      current = undefined
      confirmedVisible = undefined
      pending = undefined
      element.replaceChildren()
    },
    focus() {
      if (disposed || blocked || !element.isConnected || element.hidden) return
      if (hasValue(current) && !checkbox.disabled) checkbox.focus()
      else if (!reload.disabled && !reload.hidden) reload.focus()
    },
  }
}
