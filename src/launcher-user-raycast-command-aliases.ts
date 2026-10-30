import type { UserRaycastStatus } from './user-raycast-contract.ts'
import { snapshotUserRaycastCommandAliasUpdate, type UserRaycastCommandAliasUpdate } from './user-raycast-command-alias-contract.ts'

const FAILURE = 'Nickname could not be saved. Your changes are still here.'
const CONFLICT = 'This nickname changed. Reload it before saving.'
let instances = 0

type Row = {
  key: string
  id: string
  digest: string
  command: string
  savedAlias: string
  baselineAlias: string
  section: HTMLElement
  title: HTMLElement
  form: HTMLFormElement
  input: HTMLInputElement
  save: HTMLButtonElement
  clear: HTMLButtonElement
  reload: HTMLButtonElement
  error: HTMLElement
  draftVersion: number
  conflict: boolean
  pending?: { token: object; alias: string; version: number }
}

function rowKey(id: string, digest: string, command: string): string {
  return JSON.stringify([id, digest, command])
}

/** Per-command nickname editor; requests stay bound to the selected installation snapshot. */
export function createUserRaycastCommandAliases(
  document: Document,
  onSave: (request: UserRaycastCommandAliasUpdate) => Promise<void>,
  onReload: () => void,
): { element: HTMLElement; update(state: UserRaycastStatus, blocked: boolean): void; dispose(): void } {
  const prefix = `user-raycast-alias-${++instances}`
  const element = document.createElement('section')
  element.className = 'flex min-w-0 flex-col gap-3 border-t border-border pt-4'
  element.hidden = true
  element.setAttribute('aria-label', 'Command Nicknames')
  const heading = document.createElement('h3')
  heading.className = 'm-0 text-sm font-semibold'
  heading.textContent = 'Command Nicknames'
  const help = document.createElement('p')
  help.className = 'm-0 text-xs text-muted-foreground'
  help.textContent = 'Use a nickname to find a command without changing its name.'
  const error = document.createElement('p')
  error.className = 'm-0 break-words text-sm text-destructive'
  error.setAttribute('role', 'alert')
  error.hidden = true
  const reloadAll = document.createElement('button')
  reloadAll.type = 'button'
  reloadAll.textContent = 'Reload Nicknames'
  reloadAll.className = 'self-start rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
  const list = document.createElement('div')
  list.className = 'flex min-w-0 flex-col gap-4'
  const rows = new Map<string, Row>()
  let current: UserRaycastStatus | undefined
  let blocked = false
  let disposed = false
  element.append(heading, help, error, list, reloadAll)

  const isRetainedRow = (row: Row): boolean => !disposed && rows.get(row.key) === row
    && current?.selectedId === row.id && current.digest === row.digest
  const isCurrentRow = (row: Row): boolean => isRetainedRow(row) && element.isConnected && !element.hidden
    && !list.hidden && row.section.isConnected
  const refreshDisabled = (row: Row): void => {
    const disabled = blocked || row.pending !== undefined || row.conflict || !isCurrentRow(row)
    row.input.disabled = blocked || !isCurrentRow(row)
    row.save.disabled = disabled
    row.clear.disabled = disabled
    row.reload.disabled = blocked || !row.conflict || !isCurrentRow(row)
    row.section.setAttribute('aria-busy', String(row.pending !== undefined))
  }

  const createRow = (key: string, id: string, digest: string, command: string, title: string, alias: string): Row => {
    const section = document.createElement('div')
    section.className = 'flex min-w-0 flex-col gap-2'
    const titleNode = document.createElement('h4')
    titleNode.className = 'm-0 break-words text-sm font-medium'
    titleNode.textContent = title
    const label = document.createElement('label')
    label.className = 'flex min-w-0 flex-col gap-1 text-xs text-muted-foreground'
    const input = document.createElement('input')
    input.type = 'text'
    input.maxLength = 64
    input.className = 'box-border h-9 min-w-0 rounded-md border border-input bg-background px-3 font-[family-name:inherit] text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
    input.id = `${prefix}-${rows.size}-${command}`
    input.value = alias
    input.setAttribute('aria-label', `Nickname for ${title}`)
    const hint = document.createElement('span')
    hint.className = 'text-xs text-muted-foreground'
    hint.textContent = 'Leave empty to remove the nickname.'
    const actions = document.createElement('div')
    actions.className = 'flex flex-wrap items-center gap-2'
    const buttonClass = 'rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
    const save = document.createElement('button')
    save.type = 'submit'
    save.textContent = 'Save Nickname'
    save.className = buttonClass
    const clear = document.createElement('button')
    clear.type = 'button'
    clear.textContent = 'Clear Nickname'
    clear.className = buttonClass
    const reload = document.createElement('button')
    reload.type = 'button'
    reload.textContent = 'Reload Nickname'
    reload.className = buttonClass
    reload.hidden = true
    const rowError = document.createElement('p')
    rowError.className = 'm-0 break-words text-sm text-destructive'
    rowError.setAttribute('role', 'alert')
    rowError.hidden = true
    const form = document.createElement('form')
    form.className = 'flex min-w-0 flex-col gap-2'
    label.append(document.createTextNode('Nickname'), input, hint)
    actions.append(save, clear, reload)
    form.append(label, actions, rowError)
    section.append(titleNode, form)
    const row: Row = {
      key, id, digest, command, savedAlias: alias, baselineAlias: alias, section, title: titleNode, form, input,
      save, clear, reload, error: rowError, draftVersion: 0, conflict: false,
    }

    const submit = (requestedAlias = input.value.trim()): void => {
      if (!isCurrentRow(row) || blocked || row.pending || row.conflict) return
      const request = snapshotUserRaycastCommandAliasUpdate({
        id: row.id, digest: row.digest, command: row.command, alias: requestedAlias, previousAlias: row.baselineAlias,
      })
      if (!request) {
        row.error.textContent = FAILURE
        row.error.hidden = false
        return
      }
      row.error.textContent = ''
      row.error.hidden = true
      const token = {}
      const version = row.draftVersion
      row.pending = { token, alias: request.alias, version }
      refreshDisabled(row)
      void Promise.resolve().then(() => {
        if (!isCurrentRow(row) || blocked || row.pending?.token !== token) throw Error('The nickname editor changed')
        return onSave(request)
      }).then(() => {
        if (!isRetainedRow(row) || row.pending?.token !== token) return
        if (!row.conflict) {
          row.savedAlias = request.alias
          row.baselineAlias = request.alias
          if (row.draftVersion === version) row.input.value = request.alias
        }
      }, () => {
        if (!isRetainedRow(row) || row.pending?.token !== token) return
        row.error.textContent = FAILURE
        row.error.hidden = false
      }).finally(() => {
        if (!isRetainedRow(row) || row.pending?.token !== token) return
        delete row.pending
        refreshDisabled(row)
      })
    }

    input.addEventListener('input', () => {
      if (!isCurrentRow(row) || blocked || input.disabled) return
      row.draftVersion++
      row.error.textContent = ''
      row.error.hidden = true
      refreshDisabled(row)
    })
    form.addEventListener('submit', event => { event.preventDefault(); submit() })
    clear.addEventListener('click', () => { if (clear.isConnected) submit('') })
    reload.addEventListener('click', () => {
      if (!isCurrentRow(row) || blocked || !row.conflict) return
      row.baselineAlias = row.savedAlias
      row.input.value = row.savedAlias
      row.conflict = false
      row.draftVersion++
      row.error.textContent = ''
      row.error.hidden = true
      row.reload.hidden = true
      refreshDisabled(row)
      row.input.focus()
    })
    return row
  }

  reloadAll.addEventListener('click', () => {
    if (!disposed && !blocked && element.isConnected && !element.hidden) onReload()
  })

  return {
    element,
    update(next, pending) {
      if (disposed) return
      const focused = list.contains(document.activeElement) ? document.activeElement as HTMLElement : undefined
      current = next
      blocked = pending
      const hasAliasData = next.commandAliases !== undefined || next.commandAliasError !== undefined
      const available = next.installed && next.selectedId !== undefined && hasAliasData
      element.hidden = !available
      reloadAll.disabled = pending || !available
      list.hidden = next.commandAliases === undefined
      error.hidden = !next.commandAliasError
      if (error.textContent !== (next.commandAliasError ?? '')) error.textContent = next.commandAliasError ?? ''
      if (!available) {
        for (const row of rows.values()) row.section.remove()
        rows.clear()
        return
      }
      const identity = next.selectedId!
      if (next.commandAliases === undefined) {
        for (const [key, row] of rows) {
          if (row.id !== identity || row.digest !== next.digest) { row.section.remove(); rows.delete(key) }
          else refreshDisabled(row)
        }
        return
      }
      const aliases = next.commandAliases ?? []
      const retained = new Set<string>()
      for (const [index, setting] of aliases.entries()) {
        const key = rowKey(identity, next.digest, setting.command)
        retained.add(key)
        let row = rows.get(key)
        if (!row) {
          row = createRow(key, identity, next.digest, setting.command, setting.title, setting.alias)
          rows.set(key, row)
        } else {
          row.title.textContent = setting.title
          row.input.setAttribute('aria-label', `Nickname for ${setting.title}`)
          if (row.pending && setting.alias === row.pending.alias) {
            row.savedAlias = setting.alias
            row.baselineAlias = setting.alias
            row.conflict = false
            if (row.draftVersion === row.pending.version) row.input.value = setting.alias
          } else if (setting.alias !== row.savedAlias) {
            const dirty = row.input.value !== row.baselineAlias
            row.savedAlias = setting.alias
            if (dirty) {
              row.conflict = true
              row.reload.hidden = false
              row.error.textContent = CONFLICT
              row.error.hidden = false
            } else {
              row.baselineAlias = setting.alias
              row.input.value = setting.alias
              row.conflict = false
              row.reload.hidden = true
              if (row.error.textContent === CONFLICT) { row.error.textContent = ''; row.error.hidden = true }
            }
          }
        }
        row.section.dataset.command = setting.command
        row.input.setAttribute('aria-describedby', `${prefix}-hint-${index} ${prefix}-error-${index}`)
        const hint = row.form.querySelector('span')!
        hint.id = `${prefix}-hint-${index}`
        row.error.id = `${prefix}-error-${index}`
        row.error.hidden = !row.error.textContent
        row.reload.hidden = !row.conflict
        if (list.children[index] !== row.section) list.insertBefore(row.section, list.children[index] ?? null)
        refreshDisabled(row)
      }
      for (const [key, row] of rows) if (!retained.has(key)) { row.section.remove(); rows.delete(key) }
      if (focused?.isConnected && list.contains(focused) && document.activeElement === document.body) focused.focus()
    },
    dispose() {
      disposed = true
      current = undefined
      rows.clear()
      list.replaceChildren()
    },
  }
}
