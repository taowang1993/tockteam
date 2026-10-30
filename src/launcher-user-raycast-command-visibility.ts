import {
  snapshotUserRaycastCommandVisibilityUpdate,
  type UserRaycastCommandVisibilitySetting,
  type UserRaycastCommandVisibilityUpdate,
} from './user-raycast-command-visibility-contract.ts'
import type { UserRaycastStatus } from './user-raycast-contract.ts'

const SAVE_FAILURE = 'Reload the extension details to confirm whether visibility changed.'

type Row = {
  key: string
  id: string
  digest: string
  command: string
  confirmedVisible: boolean
  confirmedVersion: number
  section: HTMLElement
  title: HTMLElement
  checkbox: HTMLInputElement
  error: HTMLElement
  pending?: { token: object; visible: boolean; version: number }
}

let instances = 0

function rowKey(id: string, digest: string, command: string): string {
  return JSON.stringify([id, digest, command])
}

/** Edits inert per-command visibility metadata without changing extension enablement. */
export function createUserRaycastCommandVisibility(
  document: Document,
  onSave: (request: UserRaycastCommandVisibilityUpdate) => Promise<void>,
  onReload: () => void,
  extensionControl?: HTMLElement,
): {
  element: HTMLElement
  update(state: UserRaycastStatus, blocked: boolean): void
  dispose(): void
  focus(): void
} {
  const prefix = `user-raycast-visibility-${++instances}`
  const element = document.createElement('section')
  element.className = 'flex min-w-0 flex-col gap-3 border-t border-border pt-4'
  element.hidden = true
  element.setAttribute('aria-label', 'Command Visibility')
  const heading = document.createElement('h3')
  heading.className = 'm-0 text-sm font-semibold'
  heading.textContent = 'Command Visibility'
  const help = document.createElement('p')
  help.className = 'm-0 text-xs text-muted-foreground'
  help.textContent = 'Visibility changes preserve saved choices and the extension’s enabled setting.'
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
  const list = document.createElement('div')
  list.className = 'flex min-w-0 flex-col gap-4'
  const rows = new Map<string, Row>()
  let current: UserRaycastStatus | undefined
  let blocked = false
  let disposed = false
  element.append(heading, help, ...(extensionControl ? [extensionControl] : []), metadataError, saveError, list, reload)

  const isRetainedRow = (row: Row): boolean => !disposed && rows.get(row.key) === row
    && current?.selectedId === row.id && current.digest === row.digest
  const isCurrentRow = (row: Row): boolean => isRetainedRow(row) && element.isConnected && !element.hidden
    && !list.hidden && row.section.isConnected
  const setChecked = (row: Row, visible: boolean): void => { row.checkbox.checked = visible }
  const refreshDisabled = (row: Row): void => {
    row.checkbox.disabled = blocked || row.pending !== undefined || !isCurrentRow(row)
    row.section.setAttribute('aria-busy', String(row.pending !== undefined))
  }
  const hasPending = (): boolean => [...rows.values()].some(row => row.pending !== undefined)
  const refreshReload = (): void => {
    const available = current?.installed === true && current.selectedId !== undefined
      && (current.commandVisibility !== undefined || current.commandVisibilityError !== undefined)
    reload.hidden = !current?.commandVisibilityError && !saveError.textContent
    reload.disabled = blocked || !available || hasPending()
  }

  const createRow = (key: string, id: string, digest: string, setting: UserRaycastCommandVisibilitySetting): Row => {
    const section = document.createElement('div')
    section.className = 'flex min-w-0 flex-col gap-2'
    const title = document.createElement('h4')
    title.className = 'm-0 break-words text-sm font-medium'
    title.textContent = setting.title
    const label = document.createElement('label')
    label.className = 'flex min-w-0 items-center gap-2 text-xs text-muted-foreground'
    const checkbox = document.createElement('input')
    checkbox.type = 'checkbox'
    checkbox.className = 'size-4 accent-primary focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
    checkbox.checked = setting.visible
    checkbox.setAttribute('aria-label', `Show ${setting.title} in Launcher`)
    const labelText = document.createElement('span')
    labelText.textContent = 'Show in Launcher'
    const rowError = document.createElement('p')
    rowError.className = 'm-0 break-words text-sm text-destructive'
    rowError.setAttribute('role', 'alert')
    rowError.hidden = true
    label.append(checkbox, labelText)
    section.append(title, label, rowError)
    const row: Row = {
      key, id, digest, command: setting.command, confirmedVisible: setting.visible, confirmedVersion: 0,
      section, title, checkbox, error: rowError,
    }

    checkbox.addEventListener('change', () => {
      if (!isCurrentRow(row) || blocked || row.pending !== undefined || !checkbox.isConnected) {
        setChecked(row, row.confirmedVisible)
        return
      }
      const request = snapshotUserRaycastCommandVisibilityUpdate({
        id: row.id,
        digest: row.digest,
        command: row.command,
        visible: checkbox.checked,
        previousVisible: row.confirmedVisible,
      })
      if (!request) {
        setChecked(row, row.confirmedVisible)
        row.error.textContent = SAVE_FAILURE
        row.error.hidden = false
        saveError.textContent = SAVE_FAILURE
        saveError.hidden = false
        reload.hidden = false
        return
      }
      row.error.textContent = ''
      row.error.hidden = true
      saveError.textContent = ''
      saveError.hidden = true
      const token = {}
      const pending = { token, visible: request.visible, version: row.confirmedVersion }
      row.pending = pending
      refreshDisabled(row)
      refreshReload()
      let saveStarted = false
      void Promise.resolve().then(() => {
        if (!isCurrentRow(row) || blocked || row.pending?.token !== token) throw Error('The visibility setting changed')
        saveStarted = true
        return onSave(request)
      }).then(() => {
        if (!isRetainedRow(row) || row.pending?.token !== token || row.confirmedVersion !== pending.version) return
        row.confirmedVisible = request.visible
        row.confirmedVersion++
        setChecked(row, request.visible)
      }, () => {
        if (!isRetainedRow(row) || row.pending?.token !== token) return
        if (!saveStarted) {
          setChecked(row, row.confirmedVisible)
          return
        }
        if (row.confirmedVersion !== pending.version) return
        setChecked(row, row.confirmedVisible)
        row.error.textContent = SAVE_FAILURE
        row.error.hidden = false
        saveError.textContent = SAVE_FAILURE
        saveError.hidden = false
        reload.hidden = false
      }).finally(() => {
        if (!isRetainedRow(row) || row.pending?.token !== token) return
        delete row.pending
        refreshDisabled(row)
        refreshReload()
      })
    })
    return row
  }

  reload.addEventListener('click', () => {
    if (disposed || blocked || hasPending() || reload.disabled || reload.hidden || !element.isConnected || element.hidden) return
    onReload()
  })

  return {
    element,
    update(next, pending) {
      if (disposed) return
      const focused = list.contains(document.activeElement) ? document.activeElement as HTMLElement : undefined
      if (current !== undefined && (current.selectedId !== next.selectedId || current.digest !== next.digest)) {
        saveError.textContent = ''
        saveError.hidden = true
      }
      current = next
      blocked = pending
      const state = next
      const hasMetadata = state.commandVisibility !== undefined || state.commandVisibilityError !== undefined
      const available = state.installed && state.selectedId !== undefined && hasMetadata
      element.hidden = !available
      list.hidden = state.commandVisibility === undefined
      metadataError.textContent = state.commandVisibilityError ?? ''
      metadataError.hidden = !state.commandVisibilityError
      saveError.hidden = !saveError.textContent
      if (!available) {
        for (const row of rows.values()) row.section.remove()
        rows.clear()
        refreshReload()
        return
      }
      const identity = state.selectedId!
      if (state.commandVisibility === undefined) {
        for (const [key, row] of rows) {
          if (row.id !== identity || row.digest !== state.digest) {
            row.section.remove()
            rows.delete(key)
          } else refreshDisabled(row)
        }
        refreshReload()
        return
      }

      const retained = new Set<string>()
      for (const [index, setting] of state.commandVisibility.entries()) {
        const key = rowKey(identity, state.digest, setting.command)
        retained.add(key)
        let row = rows.get(key)
        if (!row) {
          row = createRow(key, identity, state.digest, setting)
          rows.set(key, row)
        } else {
          row.title.textContent = setting.title
          row.checkbox.setAttribute('aria-label', `Show ${setting.title} in Launcher`)
          if (setting.visible !== row.confirmedVisible) {
            row.confirmedVisible = setting.visible
            row.confirmedVersion++
            setChecked(row, setting.visible)
          } else if (row.pending === undefined) {
            setChecked(row, setting.visible)
          }
          row.error.hidden = !row.error.textContent
        }
        row.section.dataset.command = setting.command
        row.checkbox.setAttribute('aria-describedby', `${prefix}-error-${index}`)
        row.error.id = `${prefix}-error-${index}`
        if (list.children[index] !== row.section) list.insertBefore(row.section, list.children[index] ?? null)
        refreshDisabled(row)
      }
      for (const [key, row] of rows) if (!retained.has(key)) { row.section.remove(); rows.delete(key) }
      refreshReload()
      if (focused?.isConnected && list.contains(focused) && document.activeElement === document.body) focused.focus()
    },
    dispose() {
      disposed = true
      current = undefined
      rows.clear()
      list.replaceChildren()
    },
    focus() {
      if (disposed || !element.isConnected || element.hidden) return
      const first = list.querySelector<HTMLInputElement>('input[type="checkbox"]')
      if (first && !first.disabled) first.focus()
      else if (!reload.disabled && !reload.hidden) reload.focus()
    },
  }
}
