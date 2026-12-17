import type { UserRaycastStatus } from './user-raycast-contract.ts'
import { normalizeLauncherCommandAccelerator } from './launcher-command-shortcuts.ts'
import { snapshotUserRaycastCommandShortcutUpdate, type UserRaycastCommandShortcutUpdate } from './user-raycast-command-shortcut-contract.ts'
import { createUserRaycastShortcutRecorder, type UserRaycastShortcutRecordingBridge } from './launcher-user-raycast-shortcut-recorder.ts'

const FAILURE = 'Shortcut could not be saved. Your changes are still here.'
const CONFLICT = 'This shortcut changed. Reload it before saving.'
let instances = 0

type Row = {
  key: string; id: string; digest: string; command: string; canAssign: boolean
  saved: string; baseline: string; version: number; conflict: boolean
  section: HTMLElement; title: HTMLElement; status: HTMLElement; form: HTMLFormElement; input: HTMLInputElement
  save: HTMLButtonElement; clear: HTMLButtonElement; reload: HTMLButtonElement; error: HTMLElement
  record: HTMLButtonElement; recordHint: HTMLElement
  pending?: { token: object; accelerator: string; version: number }
}

const rowKey = (id: string, digest: string, command: string) => JSON.stringify([id, digest, command])
const STATUS: Readonly<Record<string, string>> = Object.freeze({
  unassigned: 'Not Set', registered: 'Active', unavailable: 'Unavailable', inactive: 'Inactive', paused: 'Paused',
})

export function createUserRaycastCommandShortcuts(
  document: Document,
  onSave: (request: UserRaycastCommandShortcutUpdate) => Promise<void>,
  onReload: () => void,
  options: Readonly<{ recording?: UserRaycastShortcutRecordingBridge; onRecordingChange?: (active: boolean) => void }> = {},
): { element: HTMLElement; update(state: UserRaycastStatus, blocked: boolean): void; cancelRecording(): void; dispose(): void } {
  const prefix = `user-raycast-shortcut-${++instances}`
  const element = document.createElement('section')
  element.className = 'flex min-w-0 flex-col gap-3 border-t border-border pt-4'
  element.hidden = true
  element.setAttribute('aria-label', 'Command Shortcuts')
  const heading = document.createElement('h3'); heading.className = 'm-0 text-sm font-semibold'; heading.textContent = 'Command Shortcuts'
  const help = document.createElement('p'); help.className = 'm-0 text-xs text-muted-foreground'
  let instructions = 'Assign a shortcut to open an installed command.'
  const error = document.createElement('p'); error.className = 'm-0 break-words text-sm text-destructive'; error.setAttribute('role', 'alert'); error.hidden = true
  const reloadAll = document.createElement('button'); reloadAll.type = 'button'; reloadAll.textContent = 'Reload Shortcuts'
  reloadAll.className = 'self-start rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
  const list = document.createElement('div'); list.className = 'flex min-w-0 flex-col gap-4'
  const rows = new Map<string, Row>()
  let current: UserRaycastStatus | undefined, blocked = false, disposed = false, recordingBusy = false
  let recorder: ReturnType<typeof createUserRaycastShortcutRecorder> | undefined
  element.append(heading, help, error, list, reloadAll)

  const retained = (row: Row) => !disposed && rows.get(row.key) === row && current?.selectedId === row.id && current.digest === row.digest
  const visible = (row: Row) => retained(row) && element.isConnected && !element.hidden && !list.hidden && row.section.isConnected
  const clearRecordHint = (row: Row) => { row.recordHint.textContent = ''; row.recordHint.hidden = true }
  const refresh = (row: Row) => {
    const connected = visible(row), pending = row.pending !== undefined, recording = recorder?.state(), own = recording?.key === row.key
    row.input.disabled = blocked || !!recording || !connected || !row.canAssign
    row.save.disabled = blocked || !!recording || !connected || !row.canAssign || pending || row.conflict || normalizeLauncherCommandAccelerator(row.input.value.trim()) === undefined && row.input.value.trim() !== ''
    row.clear.disabled = blocked || !!recording || !connected || pending || row.conflict || row.saved === '' && row.input.value.trim() === ''
    row.reload.disabled = blocked || !!recording || !connected || !row.conflict
    row.record.hidden = !options.recording
    row.record.disabled = !recorder || !connected || (own ? recording.phase === 'finishing' : blocked || !!recording || pending || row.conflict || !row.canAssign)
    row.record.textContent = own ? (recording.phase === 'finishing' ? 'Finishing Recording' : 'Cancel Recording') : 'Record Shortcut'
    row.record.setAttribute('aria-label', `${row.record.textContent} for ${row.title.textContent ?? row.command}`)
    row.record.toggleAttribute('data-shortcut-record-cancel', !!own)
    if (own) { row.recordHint.textContent = recording.hint; row.recordHint.hidden = false }
    row.section.setAttribute('aria-busy', String(pending || own))
  }
  const createRow = (key: string, id: string, digest: string, setting: NonNullable<UserRaycastStatus['commandShortcuts']>[number]) => {
    const section = document.createElement('div'); section.className = 'flex min-w-0 flex-col gap-2'
    const title = document.createElement('h4'); title.className = 'm-0 break-words text-sm font-medium'; title.textContent = setting.title
    const status = document.createElement('p'); status.className = 'm-0 text-xs text-muted-foreground'
    const form = document.createElement('form'); form.className = 'flex min-w-0 flex-col gap-2'
    const label = document.createElement('label'); label.className = 'flex min-w-0 flex-col gap-1 text-xs text-muted-foreground'; label.append(document.createTextNode('Shortcut'))
    const input = document.createElement('input'); input.type = 'text'; input.maxLength = 64; input.autocomplete = 'off'; input.spellcheck = false
    input.className = 'box-border h-9 min-w-0 rounded-md border border-input bg-background px-3 font-[family-name:inherit] text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
    input.id = `${prefix}-${rows.size}-${setting.command}`; input.value = setting.accelerator; input.setAttribute('aria-label', `Shortcut for ${setting.title}`); label.append(input)
    const buttons = document.createElement('div'); buttons.className = 'flex flex-wrap items-center gap-2'
    const buttonClass = 'rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
    const save = document.createElement('button'); save.type = 'submit'; save.textContent = 'Save Shortcut'; save.className = buttonClass
    const clear = document.createElement('button'); clear.type = 'button'; clear.textContent = 'Clear Shortcut'; clear.className = buttonClass
    const reload = document.createElement('button'); reload.type = 'button'; reload.textContent = 'Reload Shortcut'; reload.className = buttonClass; reload.hidden = true
    const record = document.createElement('button'); record.type = 'button'; record.textContent = 'Record Shortcut'; record.className = buttonClass
    const recordHint = document.createElement('p'); recordHint.className = 'm-0 text-xs text-muted-foreground'; recordHint.hidden = true
    recordHint.id = `${input.id}-recording`; recordHint.setAttribute('role', 'status'); recordHint.setAttribute('aria-live', 'polite'); recordHint.setAttribute('aria-atomic', 'true')
    record.setAttribute('aria-describedby', recordHint.id)
    const rowError = document.createElement('p'); rowError.className = 'm-0 break-words text-sm text-destructive'; rowError.setAttribute('role', 'alert'); rowError.hidden = true
    buttons.append(record, save, clear, reload); form.append(label, buttons, recordHint, rowError); section.append(title, status, form)
    const row: Row = { key, id, digest, command: setting.command, canAssign: setting.canAssign, saved: setting.accelerator,
      baseline: setting.accelerator, version: 0, conflict: false, section, title, status, form, input, save, clear, reload, record, recordHint, error: rowError }

    const submit = (raw = input.value.trim()) => {
      if (!visible(row) || blocked || recorder?.active || row.pending || row.conflict) return
      const accelerator = raw === '' ? '' : normalizeLauncherCommandAccelerator(raw)
      if (accelerator === undefined) {
        row.error.textContent = 'Enter a valid shortcut, such as Command+Shift+K.'; row.error.hidden = false; refresh(row); return
      }
      const request = snapshotUserRaycastCommandShortcutUpdate({ id: row.id, digest: row.digest, command: row.command,
        accelerator, previousAccelerator: row.baseline })
      if (!request) return
      clearRecordHint(row)
      row.error.textContent = ''; row.error.hidden = true
      const token = {}, version = row.version
      row.pending = { token, accelerator: request.accelerator, version }; refresh(row)
      void Promise.resolve().then(() => {
        if (!visible(row) || blocked || row.pending?.token !== token) throw Error('The shortcut editor changed')
        return onSave(request)
      }).then(() => {
        if (!retained(row) || row.pending?.token !== token) return
        if (!row.conflict) {
          row.saved = request.accelerator; row.baseline = request.accelerator
          if (row.version === version) row.input.value = request.accelerator
        }
      }, () => {
        if (!retained(row) || row.pending?.token !== token) return
        row.error.textContent = FAILURE; row.error.hidden = false
      }).finally(() => {
        if (!retained(row) || row.pending?.token !== token) return
        delete row.pending; refresh(row)
      })
    }
    input.addEventListener('input', () => {
      if (!visible(row) || blocked || input.disabled) return
      row.version++; row.error.textContent = ''; row.error.hidden = true; clearRecordHint(row); refresh(row)
    })
    record.addEventListener('click', () => {
      if (!visible(row) || !recorder || record.disabled) return
      if (recorder.state()?.key === row.key) { recorder.cancel(); return }
      if (blocked || row.pending || row.conflict || !row.canAssign || recorder.active) return
      const baseline = row.baseline
      row.error.textContent = ''; row.error.hidden = true
      record.focus()
      recorder.start({ key: row.key, id: row.id, digest: row.digest, command: row.command, previousAccelerator: baseline,
        isCurrent: () => visible(row) && !blocked && !row.pending && !row.conflict && row.canAssign && row.baseline === baseline,
        isCancelTarget: target => target === record,
        draft: accelerator => { if (visible(row) && row.baseline === baseline) { row.input.value = accelerator; row.version++; refresh(row); row.input.focus() } },
        message: (message, failed) => {
          if (!retained(row)) return
          if (failed) { row.error.textContent = message; row.error.hidden = false; clearRecordHint(row) }
          else { row.recordHint.textContent = message; row.recordHint.hidden = false }
        },
      })
    })
    form.addEventListener('submit', event => { event.preventDefault(); submit() })
    clear.addEventListener('click', () => { if (clear.isConnected) submit('') })
    reload.addEventListener('click', () => {
      if (!visible(row) || blocked || recorder?.active || !row.conflict) return
      clearRecordHint(row)
      row.baseline = row.saved; row.input.value = row.saved; row.conflict = false; row.version++
      row.error.textContent = ''; row.error.hidden = true; row.reload.hidden = true; refresh(row); row.input.focus()
    })
    return row
  }

  const recordingChanged = () => {
    for (const row of rows.values()) refresh(row)
    reloadAll.disabled = blocked || recorder?.active === true || !current?.installed || !!element.hidden
    const active = recorder?.active === true
    if (recordingBusy !== active) { recordingBusy = active; options.onRecordingChange?.(active) }
  }
  if (options.recording) {
    try { recorder = createUserRaycastShortcutRecorder(document, options.recording, recordingChanged) }
    catch { instructions = 'Recording is unavailable. You can still type and save a shortcut.' }
  }
  reloadAll.addEventListener('click', () => { if (!disposed && !blocked && !recorder?.active && element.isConnected && !element.hidden) onReload() })
  return {
    element,
    update(next, pending) {
      if (disposed) return
      const focused = list.contains(document.activeElement) ? document.activeElement as HTMLElement : undefined
      current = next; blocked = pending
      const hasData = next.commandShortcuts !== undefined || next.commandShortcutError !== undefined
      const available = next.installed && next.selectedId !== undefined && hasData
      element.hidden = !available; reloadAll.disabled = pending || !available || recorder?.active === true
      help.textContent = next.commandShortcuts?.some(row => row.status === 'unavailable')
        ? instructions + ' After you release a shortcut in another app, select Reload Shortcuts.'
        : instructions
      list.hidden = next.commandShortcuts === undefined
      error.textContent = next.commandShortcutError ?? ''; error.hidden = !next.commandShortcutError
      if (!available) { recorder?.cancel(); for (const row of rows.values()) row.section.remove(); rows.clear(); return }
      if (next.commandShortcuts === undefined) {
        for (const [key, row] of rows) {
          if (row.id !== next.selectedId || row.digest !== next.digest) { row.section.remove(); rows.delete(key) }
          else refresh(row)
        }
        recorder?.revalidate(); return
      }
      const retainedKeys = new Set<string>()
      for (const [index, setting] of next.commandShortcuts.entries()) {
        const key = rowKey(next.selectedId!, next.digest, setting.command); retainedKeys.add(key)
        let row = rows.get(key)
        if (!row) { row = createRow(key, next.selectedId!, next.digest, setting); rows.set(key, row) }
        else {
          row.title.textContent = setting.title; row.input.setAttribute('aria-label', `Shortcut for ${setting.title}`); row.canAssign = setting.canAssign
          if (row.pending && setting.accelerator === row.pending.accelerator) {
            row.saved = setting.accelerator; row.baseline = setting.accelerator; row.conflict = false
            if (row.version === row.pending.version) row.input.value = setting.accelerator
          } else if (setting.accelerator !== row.saved) {
            clearRecordHint(row)
            const dirty = row.input.value.trim() !== row.baseline
            row.saved = setting.accelerator
            if (dirty) { row.conflict = true; row.reload.hidden = false; row.error.textContent = CONFLICT; row.error.hidden = false }
            else { row.baseline = setting.accelerator; row.input.value = setting.accelerator; row.conflict = false
              row.reload.hidden = true; if (row.error.textContent === CONFLICT) { row.error.textContent = ''; row.error.hidden = true } }
          }
        }
        row.status.textContent = setting.status ? (STATUS[setting.status] ?? 'Status Pending') : 'Status Pending'
        row.section.dataset.command = setting.command
        row.error.hidden = !row.error.textContent; row.reload.hidden = !row.conflict
        if (list.children[index] !== row.section) list.insertBefore(row.section, list.children[index] ?? null)
        refresh(row)
      }
      for (const [key, row] of rows) if (!retainedKeys.has(key)) { row.section.remove(); rows.delete(key) }
      recorder?.revalidate()
      if (focused?.isConnected && list.contains(focused) && document.activeElement === document.body) focused.focus()
    },
    cancelRecording() { recorder?.cancel() },
    dispose() { disposed = true; recorder?.dispose(); current = undefined; rows.clear(); list.replaceChildren() },
  }
}
