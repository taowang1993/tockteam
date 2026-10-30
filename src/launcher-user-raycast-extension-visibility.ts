import {
  snapshotUserRaycastExtensionVisibilityUpdate,
  type UserRaycastExtensionVisibilityUpdate,
} from './user-raycast-extension-visibility-contract.ts'
import type { UserRaycastStatus } from './user-raycast-contract.ts'

const SAVE_FAILURE = 'Reload the extension details to confirm whether visibility changed.'
type Visibility = Readonly<{ command: string; visible: boolean }>
type Pending = Readonly<{
  token: object
  identity: string
  revision: number
  visible: boolean
}>

function identityOf(state: UserRaycastStatus | undefined): string | undefined {
  if (!state?.installed || state.selectedId === undefined) return
  return JSON.stringify([state.selectedId, state.digest])
}

function anyVisible(roster: readonly Visibility[]): boolean {
  return roster.some(item => item.visible)
}

function sameRoster(left: readonly Visibility[], right: readonly Visibility[]): boolean {
  return left.length === right.length && left.every((row, index) => row.command === right[index]?.command && row.visible === right[index]?.visible)
}

/** Bulk visibility toggle over the current extension command roster. */
export function createUserRaycastExtensionVisibility(
  document: Document,
  onSave: (request: UserRaycastExtensionVisibilityUpdate) => Promise<void>,
  onReload: () => void,
): {
  element: HTMLElement
  update(state: UserRaycastStatus, blocked: boolean): void
  dispose(): void
  focus(): void
} {
  const element = document.createElement('div')
  element.className = 'flex min-w-0 flex-col gap-2'
  element.hidden = true
  const label = document.createElement('label')
  label.className = 'flex min-w-0 items-center gap-2 text-xs text-muted-foreground'
  const checkbox = document.createElement('input')
  checkbox.type = 'checkbox'
  checkbox.className = 'size-4 accent-primary focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
  checkbox.setAttribute('aria-label', 'Show Extension in Launcher')
  const labelText = document.createElement('span')
  labelText.textContent = 'Show Extension in Launcher'
  label.append(checkbox, labelText)
  const help = document.createElement('p')
  help.className = 'm-0 text-xs text-muted-foreground'
  help.textContent = 'Show or hide every compatible command in this extension.'
  const error = document.createElement('p')
  error.className = 'm-0 break-words text-sm text-destructive'
  error.setAttribute('role', 'alert')
  error.hidden = true
  const reload = document.createElement('button')
  reload.type = 'button'
  reload.textContent = 'Reload Details'
  reload.className = 'self-start rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
  reload.hidden = true
  element.append(label, help, error, reload)

  let current: UserRaycastStatus | undefined
  let identity: string | undefined
  let confirmed: readonly Visibility[] = Object.freeze([])
  let revision = 0
  let pending: Pending | undefined
  let blocked = false
  let disposed = false

  const isAvailable = (state: UserRaycastStatus | undefined): boolean => state?.installed === true
    && state.selectedId !== undefined && state.commandVisibility !== undefined && state.commandVisibility.length > 0
  const isRetained = (request: Pending): boolean => !disposed && pending?.token === request.token
    && identity === request.identity && identityOf(current) === request.identity
  const isCurrent = (): boolean => !disposed && !blocked && element.isConnected && !element.hidden
    && isAvailable(current) && identity !== undefined && identityOf(current) === identity
  const syncControls = (): void => {
    checkbox.disabled = blocked || pending !== undefined || !isCurrent()
    reload.hidden = !error.textContent
    reload.disabled = blocked || pending !== undefined || !isCurrent()
  }
  const setConfirmed = (roster: readonly Visibility[]): void => {
    confirmed = Object.freeze(roster.map(row => Object.freeze({ command: row.command, visible: row.visible })))
    revision++
  }
  const retire = (): void => {
    pending = undefined
    identity = identityOf(current)
    confirmed = Object.freeze([])
    revision++
    error.textContent = ''
    error.hidden = true
    checkbox.checked = false
  }

  checkbox.addEventListener('change', () => {
    if (pending !== undefined) {
      checkbox.checked = pending.visible
      return
    }
    if (!isCurrent() || blocked || !checkbox.isConnected) {
      checkbox.checked = anyVisible(confirmed)
      return
    }
    const requestedVisible = checkbox.checked
    if (requestedVisible === anyVisible(confirmed)) {
      checkbox.checked = anyVisible(confirmed)
      return
    }
    const request = snapshotUserRaycastExtensionVisibilityUpdate({
      id: current!.selectedId!,
      digest: current!.digest,
      visible: requestedVisible,
      previousVisibility: confirmed,
    })
    if (!request) {
      checkbox.checked = anyVisible(confirmed)
      error.textContent = SAVE_FAILURE
      error.hidden = false
      syncControls()
      return
    }
    error.textContent = ''
    error.hidden = true
    const operation: Pending = Object.freeze({ token: {}, identity: identity!, revision, visible: requestedVisible })
    pending = operation
    syncControls()
    let saveStarted = false
    void Promise.resolve().then(() => {
      if (!isRetained(operation) || !isCurrent() || revision !== operation.revision) throw Error('The visibility roster changed')
      saveStarted = true
      return onSave(request)
    }).then(() => {
      if (!isRetained(operation) || revision !== operation.revision) return
      setConfirmed(confirmed.map(row => ({ command: row.command, visible: operation.visible })))
      checkbox.checked = anyVisible(confirmed)
    }, () => {
      if (!isRetained(operation) || revision !== operation.revision) return
      checkbox.checked = anyVisible(confirmed)
      if (saveStarted) {
        error.textContent = SAVE_FAILURE
        error.hidden = false
      }
    }).finally(() => {
      if (!isRetained(operation)) return
      pending = undefined
      syncControls()
    })
  })

  reload.addEventListener('click', () => {
    if (disposed || blocked || pending !== undefined || reload.hidden || reload.disabled || !isCurrent()) return
    onReload()
  })

  return {
    element,
    update(next, isBlocked) {
      if (disposed) return
      const previousIdentity = identity
      current = next
      blocked = isBlocked
      const nextIdentity = identityOf(next)
      if (previousIdentity !== nextIdentity) {
        retire()
        identity = nextIdentity
      }

      const roster = next.commandVisibility
      const metadataTemporarilyHidden = roster === undefined && !!next.commandVisibilityError
      if (metadataTemporarilyHidden && identity === nextIdentity && pending !== undefined) {
        element.hidden = true
        checkbox.disabled = true
        syncControls()
        return
      }
      if (!isAvailable(next)) {
        if (!metadataTemporarilyHidden) retire()
        element.hidden = true
        syncControls()
        return
      }

      element.hidden = false
      const nextRoster = roster!.map(row => ({ command: row.command, visible: row.visible }))
      if (!sameRoster(confirmed, nextRoster)) {
        setConfirmed(nextRoster)
        checkbox.checked = anyVisible(confirmed)
      } else if (pending === undefined) {
        checkbox.checked = anyVisible(confirmed)
      }
      syncControls()
    },
    dispose() {
      disposed = true
      current = undefined
      identity = undefined
      pending = undefined
      element.replaceChildren()
    },
    focus() {
      if (!isCurrent() || checkbox.disabled) return
      checkbox.focus()
    },
  }
}
