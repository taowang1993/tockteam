import type { UserRaycastRefreshSetting, UserRaycastSelection, UserRaycastStatus } from './user-raycast-contract.ts'

let instances = 0
const intervalText = (milliseconds: number): string => {
  for (const [unit, size] of [['Day', 86_400_000], ['Hour', 3_600_000], ['Minute', 60_000], ['Second', 1000]] as const) {
    if (milliseconds % size === 0) { const count = milliseconds / size; return `${count} ${unit}${count === 1 ? '' : 's'}` }
  }
  return String(milliseconds / 1000) + ' Seconds'
}

/** Management controls carry only the rendered installation/command identity, never saved inputs. */
export function createUserRaycastRefreshSettings(document: Document, onChange: (selection: UserRaycastSelection, command: string, enabled: boolean) => void, onReload: () => void) {
  const element = document.createElement('section'), prefix = `user-raycast-refresh-${++instances}`
  element.className = 'flex min-w-0 flex-col gap-3 border-t border-border pt-4'; element.hidden = true; element.setAttribute('aria-label', 'Background Refresh')
  const heading = document.createElement('h3'); heading.textContent = 'Background Refresh'; heading.className = 'm-0 text-sm font-semibold'
  const help = document.createElement('p'); help.className = 'm-0 text-xs text-muted-foreground'; help.textContent = 'Choose Off to keep a command’s first run from turning background refresh on.'
  const error = document.createElement('p'); error.className = 'm-0 break-words text-sm text-destructive'; error.setAttribute('role', 'alert'); error.hidden = true
  const reload = document.createElement('button'); reload.type = 'button'; reload.textContent = 'Reload Details'
  reload.className = 'self-start rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
  const list = document.createElement('div'); list.className = 'flex min-w-0 flex-col gap-4'
  element.append(heading, help, error, list, reload)
  type Row = { key: string; selection: UserRaycastSelection; setting: UserRaycastRefreshSetting; element: HTMLElement; select: HTMLSelectElement; title: HTMLElement; on: HTMLOptionElement; details: HTMLElement; hint: HTMLElement; error: HTMLElement; pending?: 'on' | 'off' }
  const rows = new Map<string, Row>()
  let state: UserRaycastStatus | undefined, blocked = false, disposed = false
  reload.addEventListener('click', () => { if (!disposed && !blocked && element.isConnected && !element.hidden) onReload() })
  const value = (row: Row) => row.pending ?? (!row.setting.configured ? 'default' : row.setting.enabled ? 'on' : 'off')
  const createRow = (key: string, selection: UserRaycastSelection, setting: UserRaycastRefreshSetting): Row => {
    const group = document.createElement('div'); group.className = 'flex min-w-0 flex-col gap-1'
    const label = document.createElement('label'); label.className = 'flex min-w-0 flex-wrap items-center justify-between gap-2 text-sm'
    const title = document.createElement('span'); title.className = 'min-w-0 break-words font-medium'
    const select = document.createElement('select'); select.dataset.userRaycastRefreshCommand = setting.command
    select.className = 'box-border h-9 max-w-full rounded-md border border-input bg-background px-3 font-[family-name:inherit] text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
    const option = (value: string, text: string) => { const node = document.createElement('option'); node.value = value; node.textContent = text; select.append(node); return node }
    option('default', 'Off Until the First Run').disabled = true
    const on = option('on', 'On'); option('off', 'Off')
    const details = document.createElement('p'); details.className = 'm-0 text-xs text-muted-foreground'
    const hint = document.createElement('p'); hint.className = 'm-0 break-words text-xs text-muted-foreground'; hint.id = `${prefix}-${setting.command}-hint`
    const failure = document.createElement('p'); failure.className = 'm-0 break-words text-sm text-destructive'; failure.id = `${prefix}-${setting.command}-error`; failure.setAttribute('role', 'status')
    select.setAttribute('aria-describedby', `${hint.id} ${failure.id}`)
    label.append(title, select); group.append(label, details, hint, failure)
    const row: Row = { key, selection, setting, element: group, select, title, on, details, hint, error: failure }
    select.addEventListener('change', () => {
      const selected = select.value
      if (disposed || blocked || !select.isConnected || rows.get(key) !== row || state?.selectedId !== selection.id || state.digest !== selection.digest
        || !['on', 'off'].includes(selected) || selected === 'on' && (!state.enabled || row.setting.requiresManualRun)) { select.value = value(row); return }
      row.pending = selected as 'on' | 'off'
      onChange(selection, row.setting.command, selected === 'on')
    })
    return row
  }
  return {
    element,
    focus() { if (!disposed && element.isConnected && !element.hidden) reload.focus() },
    update(next: UserRaycastStatus, pending: boolean) {
      if (disposed) return
      const focused = list.contains(document.activeElement) ? document.activeElement as HTMLElement : undefined
      state = next; blocked = pending
      reload.disabled = pending
      const settings = next.installed && next.selectedId !== undefined ? next.backgroundRefresh ?? [] : []
      element.hidden = !next.installed || next.selectedId === undefined || !settings.length && !next.backgroundRefreshError
      element.setAttribute('aria-busy', String(pending))
      error.hidden = !next.backgroundRefreshError; if (error.textContent !== (next.backgroundRefreshError ?? '')) error.textContent = next.backgroundRefreshError ?? ''
      const keys = new Set<string>()
      for (const [index, setting] of settings.entries()) {
        const key = JSON.stringify([next.selectedId, next.digest, setting.command]); keys.add(key)
        const row = rows.get(key) ?? createRow(key, Object.freeze({ id: next.selectedId!, digest: next.digest }), setting)
        rows.set(key, row); row.setting = setting
        if (!pending) delete row.pending
        row.title.textContent = setting.title; row.select.setAttribute('aria-label', `Background Refresh for ${setting.title}`)
        row.select.disabled = pending; row.on.disabled = !next.enabled || setting.requiresManualRun; row.select.value = value(row)
        row.details.replaceChildren(document.createTextNode(`Interval: ${intervalText(setting.interval)} · Last Refresh: `))
        if (setting.lastRun === undefined) row.details.append(document.createTextNode('Never'))
        else { const time = document.createElement('time'), date = new Date(setting.lastRun); time.dateTime = date.toISOString(); time.textContent = date.toLocaleString(); row.details.append(time) }
        row.hint.textContent = setting.requiresManualRun ? 'Run this command once to save its inputs before turning refresh on.' : !next.enabled ? 'Enable the extension to turn background refresh on. You can still choose Off.' : ''
        row.hint.hidden = !row.hint.textContent; if (row.error.textContent !== (setting.lastError ?? '')) row.error.textContent = setting.lastError ?? ''; row.error.hidden = !setting.lastError
        if (list.children[index] !== row.element) list.insertBefore(row.element, list.children[index] ?? null)
      }
      for (const [key, row] of rows) if (!keys.has(key)) { row.element.remove(); rows.delete(key) }
      if (focused?.isConnected && list.contains(focused) && document.activeElement === document.body) focused.focus()
    },
    dispose() { disposed = true; rows.clear(); list.replaceChildren() },
  }
}
