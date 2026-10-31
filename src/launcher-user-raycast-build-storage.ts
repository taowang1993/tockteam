import { snapshotUserRaycastBuildStoragePage, snapshotUserRaycastBuildStorageMeasurements, snapshotUserRaycastBuildStorageRemoval,
  type UserRaycastBuildStorageListRequest, type UserRaycastBuildStorageMeasureRequest, type UserRaycastBuildStorageRemovalRequest } from './user-raycast-build-storage-contract.ts'
import type { UserRaycastBuildStorageEntry, UserRaycastBuildStoragePage } from './user-raycast-build-storage-controller.ts'
import type { UserRaycastBuildStorageMeasurement } from './user-raycast-build-storage-protocol.ts'

type Api = Readonly<{
  list(request: UserRaycastBuildStorageListRequest): Promise<unknown>
  measure(request: UserRaycastBuildStorageMeasureRequest): Promise<unknown>
  remove(request: UserRaycastBuildStorageRemovalRequest): Promise<unknown>
}>
type Operation = { kind: 'list' | 'measure' | 'remove'; invalidated: boolean; started: boolean }
type Row = { element: HTMLLIElement; title: HTMLElement; detail: HTMLElement; size: HTMLElement; remove: HTMLButtonElement }
const hide = (element: HTMLElement, hidden: boolean) => { element.hidden = hidden; element.style.display = hidden ? 'none' : '' }
function sizeLabel(bytes: number): string {
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
  let unit = 0
  while (bytes >= 1024 && unit < units.length - 1) { bytes /= 1024; unit++ }
  return `${Number(bytes.toFixed(1))} ${units[unit]}`
}

/** Retained management UI; only the Host can authorize removal of an inactive recorded build. */
export function createUserRaycastBuildStorage(document: Document, api: Api, onBusyChange: (busy: boolean) => void) {
  const element = document.createElement('section')
  element.className = 'flex min-w-0 flex-col gap-3 border-t border-border pt-4'; element.setAttribute('aria-label', 'Build Storage')
  const heading = document.createElement('h3')
  heading.className = 'm-0 text-sm font-semibold'; heading.textContent = 'Build Storage'; heading.tabIndex = -1
  const help = document.createElement('p')
  help.className = 'm-0 text-xs text-muted-foreground'
  help.textContent = 'Check recorded extension build files, including while extensions are disabled. TockTeam removes only build files it can verify as inactive. Shared npm and pnpm caches are kept.'
  const controls = document.createElement('div'); controls.className = 'flex flex-wrap gap-2'
  const button = (label: string, action: string) => {
    const control = document.createElement('button')
    control.type = 'button'; control.textContent = label; control.dataset.buildStorageAction = action
    control.className = 'self-start rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
    return control
  }
  const check = button('Check Storage', 'check'), measure = button('Measure Page', 'measure')
  const previous = button('Previous Page', 'previous'), next = button('Next Page', 'next')
  controls.append(check, measure, previous, next)
  const status = document.createElement('p')
  status.className = 'm-0 break-words text-xs text-muted-foreground'; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite')
  const list = document.createElement('ul'); list.className = 'm-0 flex list-none flex-col gap-3 p-0'
  const confirmation = document.createElement('div')
  confirmation.className = 'flex min-w-0 flex-col gap-2 rounded-md border border-border p-3'
  confirmation.setAttribute('role', 'group'); confirmation.setAttribute('aria-label', 'Confirm Build File Removal')
  const confirmationText = document.createElement('p')
  confirmationText.className = 'm-0 break-words text-xs text-foreground'
  const confirmationControls = document.createElement('div'); confirmationControls.className = 'flex flex-wrap gap-2'
  const confirm = button('Remove Build Files', 'confirm'), cancel = button('Cancel', 'cancel')
  confirmationControls.append(confirm, cancel); confirmation.append(confirmationText, confirmationControls)
  element.append(heading, help, controls, status, list)

  const rows = new Map<string, Row>(), measurements = new Map<string, UserRaycastBuildStorageMeasurement>(), removed = new Set<string>(), preserved = new Set<string>()
  let page: UserRaycastBuildStoragePage | undefined, cursors: Array<string | undefined> = [undefined], pageIndex = 0
  let pending: Operation | undefined, selected: string | undefined, blocked = false, disposed = false, needsReload = false
  const current = () => !disposed && !blocked && element.isConnected && !element.closest('[hidden], [inert]')
  const removable = (entry: UserRaycastBuildStorageEntry) => entry.state === 'known' && entry.activity !== 'unknown'
    && measurements.get(entry.id)?.state === 'measured' && !removed.has(entry.id) && !preserved.has(entry.id)
  const feedback = (text: string, error = false) => { status.textContent = text; status.setAttribute('role', error ? 'alert' : 'status') }
  const focus = () => { if (current() && !pending) check.focus() }
  const sync = () => {
    element.setAttribute('aria-busy', String(pending !== undefined))
    const locked = disposed || blocked || pending !== undefined
    check.textContent = page || needsReload ? 'Refresh Storage' : 'Check Storage'; check.disabled = locked
    hide(measure, !page?.entries.some(entry => entry.state === 'known' && !removed.has(entry.id)))
    measure.disabled = locked || needsReload
    hide(previous, pageIndex === 0); previous.disabled = locked
    hide(next, !page?.next); next.disabled = locked || needsReload
    if (selected === undefined) confirmation.remove()
    else if (confirmation.parentElement !== element) element.append(confirmation)
    confirm.disabled = cancel.disabled = locked || needsReload
    for (const entry of page?.entries ?? []) {
      const row = rows.get(entry.id)
      if (row) row.remove.disabled = locked || needsReload || !removable(entry)
    }
  }
  const paintRows = () => {
    const entries = page?.entries.filter(entry => !removed.has(entry.id)) ?? [], ids = new Set(entries.map(entry => entry.id))
    for (const [id, row] of rows) if (!ids.has(id)) { row.element.remove(); rows.delete(id) }
    let previousRow: HTMLElement | undefined
    for (const entry of entries) {
      let row = rows.get(entry.id)
      if (!row) {
        const item = document.createElement('li'), copy = document.createElement('div')
        item.className = 'flex min-w-0 items-start gap-3'; copy.className = 'flex min-w-0 flex-1 flex-col gap-1'
        const title = document.createElement('span'), detail = document.createElement('span'), size = document.createElement('span')
        title.className = 'break-words text-xs text-foreground'; detail.className = size.className = 'break-words text-xs text-muted-foreground'
        const remove = button('Remove', 'remove')
        copy.append(title, detail, size); item.append(copy, remove)
        row = { element: item, title, detail, size, remove }; rows.set(entry.id, row)
        remove.addEventListener('click', () => {
          const chosen = page?.entries.find(value => value.id === entry.id)
          if (!current() || pending || needsReload || !chosen || !removable(chosen) || !remove.isConnected) return
          selected = entry.id
          confirmationText.textContent = `Remove the recorded build files for ${chosen.state === 'known' ? chosen.title : 'this build'}? This cannot be undone. Installed extensions and shared package caches are kept.`
          sync(); cancel.focus()
        })
      }
      row.title.textContent = entry.state === 'known' ? entry.title : 'Unverified Build'
      row.detail.textContent = entry.state === 'known' ? `${entry.command} · ${entry.activity === 'released' ? 'Finished Build' : entry.activity === 'active' ? 'Unreleased Build' : 'Activity Unavailable'}`
        : 'Ownership could not be verified. These files are kept.'
      const size = measurements.get(entry.id)
      row.size.textContent = preserved.has(entry.id) ? 'Removal Limit Reached'
        : size?.state === 'measured' ? `${sizeLabel(size.bytes)} · ${size.files} ${size.files === 1 ? 'File' : 'Files'} · ${size.directories} ${size.directories === 1 ? 'Folder' : 'Folders'}`
        : size?.state === 'limited' ? 'Size Limit Reached' : size?.state === 'unavailable' ? 'Size Unavailable' : 'Size Not Measured'
      hide(row.remove, entry.state !== 'known' || entry.activity === 'unknown')
      row.remove.setAttribute('aria-label', `Remove Build Files for ${entry.state === 'known' ? entry.title : 'Unverified Build'}`)
      const anchor = previousRow ? previousRow.nextSibling : list.firstChild
      if (anchor !== row.element) list.insertBefore(row.element, anchor)
      previousRow = row.element
    }
    sync()
  }
  const run = <T>(kind: Operation['kind'], work: () => Promise<T>, accept: (result: T) => void) => {
    if (!current() || pending) return
    const operation: Operation = { kind, invalidated: false, started: false }
    pending = operation; selected = undefined; feedback(kind === 'remove' ? 'Removing build files…' : kind === 'measure' ? 'Measuring build files…' : 'Checking build storage…')
    sync(); onBusyChange(true)
    void Promise.resolve().then(() => {
      if (pending !== operation || operation.invalidated || !current()) throw Error('Storage view changed')
      operation.started = true; return work()
    }).then(result => {
      if (disposed || pending !== operation) return
      if (operation.invalidated || !current()) { needsReload = true; feedback('Refresh storage to confirm its current state.'); return }
      accept(result)
    }).catch(() => {
      if (disposed || pending !== operation) return
      needsReload = true
      feedback(operation.kind === 'remove' && operation.started ? 'Removal could not be confirmed. Refresh storage before trying again.' : 'Storage could not be checked. Refresh storage to try again.', true)
    }).finally(() => {
      if (disposed || pending !== operation) return
      pending = undefined; sync(); onBusyChange(false)
      if (document.activeElement === document.body || document.activeElement === confirm || document.activeElement === cancel) focus()
    })
  }
  const load = (after: string | undefined, index: number) => {
    const request = after === undefined ? {} : { after }
    run('list', async () => {
      const result = snapshotUserRaycastBuildStoragePage(await api.list(request), request)
      if (!result) throw Error('Invalid storage page')
      return result
    }, result => {
      page = result; pageIndex = index; cursors = cursors.slice(0, index); cursors.push(after)
      measurements.clear(); removed.clear(); preserved.clear(); needsReload = false; paintRows()
      feedback(result.state === 'unavailable' ? 'Build storage is unavailable. Refresh storage to try again.'
        : result.entries.length === 0 ? 'No recorded build files were found.'
        : `${result.entries.length} recorded ${result.entries.length === 1 ? 'build' : 'builds'} on this page.${result.unknownEntries ? ` ${result.unknownEntries} unverified ${result.unknownEntries === 1 ? 'record is' : 'records are'} kept.` : ''}${result.truncated ? ' Some records could not be listed.' : ''}`)
    })
  }
  check.addEventListener('click', () => load(undefined, 0))
  previous.addEventListener('click', () => { if (pageIndex > 0) load(cursors[pageIndex - 1], pageIndex - 1) })
  next.addEventListener('click', () => { if (!needsReload && page?.next) load(page.next, pageIndex + 1) })
  measure.addEventListener('click', () => {
    const ids = page?.entries.filter(entry => entry.state === 'known' && !removed.has(entry.id)).map(entry => entry.id)
    if (needsReload || !ids?.length) return
    const request = { ids }
    run('measure', async () => {
      const result = snapshotUserRaycastBuildStorageMeasurements(await api.measure(request), request)
      if (!result) throw Error('Invalid storage sizes')
      return result
    }, result => { for (const row of result) measurements.set(row.id, row); paintRows(); feedback('Build sizes were checked. Removal checks inactivity again.') })
  })
  cancel.addEventListener('click', () => {
    if (!current() || pending) return
    const control = selected && rows.get(selected)?.remove
    selected = undefined; sync(); if (control) control.focus()
  })
  confirmation.addEventListener('keydown', event => {
    if (event.key === 'Escape' && current() && !pending) { event.preventDefault(); event.stopPropagation(); cancel.click() }
  })
  confirm.addEventListener('click', () => {
    const entry = selected && page?.entries.find(entry => entry.id === selected)
    if (needsReload || !entry || !removable(entry)) return
    const request = { id: entry.id }
    run('remove', async () => {
      const result = snapshotUserRaycastBuildStorageRemoval(await api.remove(request), request)
      if (!result) throw Error('Invalid storage removal')
      return result
    }, result => {
      if (result.state === 'removed') { removed.add(result.id); measurements.delete(result.id); feedback('The recorded build files were removed.') }
      else { preserved.add(result.id); feedback('These build files were kept because removal reached a safety limit.') }
      paintRows()
    })
  })
  sync()
  return { element, focus,
    update(options: Readonly<{ blocked: boolean; visible: boolean }>) {
      if (disposed) return
      blocked = options.blocked
      if (blocked || !options.visible) { selected = undefined; if (pending) pending.invalidated = true }
      hide(element, !options.visible); sync()
    },
    dispose() { if (disposed) return; disposed = true; selected = undefined; pending = undefined; rows.clear(); measurements.clear(); removed.clear(); preserved.clear(); element.replaceChildren(); onBusyChange(false) },
  }
}
