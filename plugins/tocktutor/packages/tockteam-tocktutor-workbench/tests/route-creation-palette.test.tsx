import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { afterEach, expect, it } from 'vitest'

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
import { WorkbenchRouteController, TockTutorRouteView, type WorkbenchRouteRemote } from '../src/route.tsx'

const vault = { id: `vault:${'d'.repeat(64)}`, generation: 1 }
const revision = `file:${'c'.repeat(64)}`
const ok = <T,>(value: T) => Promise.resolve({ ok: true as const, value })

class MemoryStorage {
  readonly values = new Map<string, string>()
  getItem(key: string) { return this.values.get(key) ?? null }
  setItem(key: string, value: string) { this.values.set(key, value) }
  removeItem(key: string) { this.values.delete(key) }
}

afterEach(() => {
  cleanup()
  if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard)
  else Reflect.deleteProperty(navigator, 'clipboard')
})

function fixture(storage: MemoryStorage | null = null) {
  const files = new Map([['Notes/Lesson.md', '# Lesson\n'], ['Notes/Other.md', '# Other\n']])
  const folders = new Set(['Notes'])
  const remote = { $on: () => () => {}, tocktutorWorkbench: {
    currentVault: () => ok({ displayPath: '~/Fixture', generation: 1, name: 'Fixture', vault }),
    listTree: () => ok({ complete: true, cursor: null, entries: [
      ...[...folders].map(path => ({ kind: 'directory', path, modifiedAt: 1, revision })),
      ...[...files].map(([path, content]) => ({ kind: 'document', path, revision, size: content.length })),
    ], generation: 1, scan: { entries: files.size + folders.size }, truncated: false, truncationReason: null, warnings: [] }),
    createFolder: ({ path }: { path: string }) => { if (folders.has(path) || files.has(path)) throw new Error('An entry already exists.'); folders.add(path); return ok({ generation: 1, path, status: 'created' }) },
    createDocument: ({ path, content }: { path: string; content: string }) => { if (files.has(path) || folders.has(path)) throw new Error('An entry already exists.'); files.set(path, content); return ok({ generation: 1, path, revision, status: 'created' }) },
    openDocument: (path: string) => ok({ content: files.get(path), digest: `sha256:${'c'.repeat(64)}`, generation: 1, path, revision }),
    readDraft: () => ok({ draft: null, generation: 1 }),
    saveDraft: () => ok({ generation: 1 }), clearDraft: () => ok({ generation: 1 }),
    outline: ({ path }: { path: string }) => ok({ generation: 1, path, headings: [] }),
    links: ({ path }: { path: string }) => ok({ generation: 1, path, backlinkDetails: [], backlinks: [], outgoing: [], complete: true, truncated: false, warnings: [] }),
  } } as unknown as WorkbenchRouteRemote
  const controller = new WorkbenchRouteController(remote, () => {}, () => new Date(), storage)
  return { controller, files, folders, remote }
}

function Harness({ controller }: { controller: WorkbenchRouteController }) {
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  return <TockTutorRouteView snapshot={snapshot} paneController={controller}
    onActivateTab={(pane, path, id) => { void controller.activateTab(pane, path, id) }}
    onAddPane={() => {}} onEdit={source => controller.edit(source)} onFocusPane={id => { void controller.focusPane(id) }}
    onMode={mode => controller.setMode(mode)} onSave={() => { void controller.save() }} onSelect={path => { void controller.select(path) }}
    onMoveCanvas={() => {}} onCanvasChange={change => { void controller.applyCanvasChange(change) }} onToggleTask={() => {}} onCreateFolder={path => controller.createFolder(path)}
    onCreateCanvas={path => controller.createPaletteDocument('canvas', path)}
    onCreateNoteToRight={path => controller.createPaletteDocument('note-right', path)}
    {...(navigator.clipboard ? { onCopyNoteLink: () => controller.copyNoteLink(text => navigator.clipboard.writeText(text)) } : {})}
    onOpenCommandPalette={() => controller.setCommandPaletteOpen(true)} onCloseCommandPalette={() => controller.setCommandPaletteOpen(false)}
    onFocusEditor={() => document.querySelector<HTMLElement>('.cm-content')?.focus()} />
}

async function command(controller: WorkbenchRouteController, label: string) {
  act(() => controller.setCommandPaletteOpen(true))
  await act(async () => { fireEvent.click(await screen.findByRole('option', { name: label })) })
}

it('creates an empty folder from the palette without saving or replacing the active draft', async () => {
  const { controller, folders, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  controller.edit('# Lesson\n\nKeep this draft.\n')
  const view = render(<Harness controller={controller} />)
  try {
    await command(controller, 'New Folder')
    const dialog = await screen.findByRole('dialog', { name: 'New Folder' })
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Folder Path' }), { target: { value: 'Notes/Research' } })
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'New Folder' })) })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New Folder' })).toBeNull())
    expect(folders.has('Notes/Research')).toBe(true)
    expect(controller.getSnapshot().entries.some(entry => entry.kind === 'directory' && entry.path === 'Notes/Research')).toBe(true)
    expect(controller.getSnapshot().path).toBe('Notes/Lesson.md')
    expect(controller.getSnapshot().source).toContain('Keep this draft.')
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
    expect(files.get('Notes/Lesson.md')).toBe('# Lesson\n')
  } finally { view.unmount(); await controller.dispose() }
})

it('creates and opens a valid empty Canvas while retaining the current unsaved note tab', async () => {
  const { controller, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  controller.edit('# Lesson\n\nRetain my draft.\n')
  const owner = controller.getSnapshot().focusedPaneId
  const view = render(<Harness controller={controller} />)
  try {
    await command(controller, 'New Canvas')
    const dialog = await screen.findByRole('dialog', { name: 'New Canvas' })
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Canvas Path' }), { target: { value: 'Notes/Map.canvas' } })
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'New Canvas' })) })
    await waitFor(() => expect(controller.getSnapshot().path).toBe('Notes/Map.canvas'))
    expect(JSON.parse(files.get('Notes/Map.canvas')!)).toEqual({ nodes: [], edges: [] })
    expect(controller.getSnapshot().documentKind).toBe('canvas')
    expect(controller.getSnapshot().mode).toBe('live-preview')
    expect(screen.getByRole('toolbar', { name: 'Canvas Actions' })).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Add Text Card' }) as HTMLButtonElement).disabled).toBe(false)
    expect(controller.getSnapshot().panes.find(pane => pane.id === owner)!.tabs.map(tab => tab.path)).toEqual(['Notes/Lesson.md', 'Notes/Map.canvas'])
    await act(async () => { await controller.activateTab(owner, 'Notes/Lesson.md') })
    expect(controller.getSnapshot().source).toContain('Retain my draft.')
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
    expect(files.get('Notes/Lesson.md')).toBe('# Lesson\n')
  } finally { view.unmount(); await controller.dispose() }
})

it('opens a newly created Canvas in its board view when the Markdown default is Source', async () => {
  const { controller, files } = fixture(new MemoryStorage())
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  expect(controller.updateSettings({ defaultEditingMode: 'source' })).toBe(true)
  const view = render(<Harness controller={controller} />)
  try {
    await command(controller, 'New Canvas')
    const dialog = await screen.findByRole('dialog', { name: 'New Canvas' })
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Canvas Path' }), { target: { value: 'Notes/Map.canvas' } })
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'New Canvas' })) })
    await waitFor(() => expect(controller.getSnapshot().path).toBe('Notes/Map.canvas'))
    expect(controller.getSnapshot().mode).toBe('reading')
    expect(screen.getByRole('toolbar', { name: 'Canvas Actions' })).toBeTruthy()
    expect(files.get('Notes/Map.canvas')).toBe('{"nodes":[],"edges":[]}\n')
  } finally { view.unmount(); await controller.dispose() }
})

it.each([
  ['Canvas', 'Notes/Map.canvas', '{"nodes":[],"edges":[]}\n', 'toolbar', 'Canvas Actions'],
  ['Base', 'Notes/Tasks.base', 'views:\n  - type: table\n    name: Tasks\n', 'region', 'Executable Base'],
] as const)('opens an existing %s from Files in its native view when the Markdown default is Source', async (_kind, path, content, role, label) => {
  const { controller, files } = fixture(new MemoryStorage())
  files.set(path, content)
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  expect(controller.updateSettings({ defaultEditingMode: 'source' })).toBe(true)
  const view = render(<Harness controller={controller} />)
  try {
    await act(async () => { fireEvent.contextMenu(screen.getByRole('button', { name: path }), { clientX: 12, clientY: 12 }) })
    await act(async () => { fireEvent.click(await screen.findByRole('menuitem', { name: 'Open in New Tab' })) })
    await waitFor(() => expect(controller.getSnapshot().path).toBe(path))
    expect(controller.getSnapshot().mode).toBe('reading')
    expect(screen.getByRole(role, { name: label })).toBeTruthy()
  } finally { view.unmount(); await controller.dispose() }
})

it('creates a new note to the right of the exact owning pane and leaves its draft untouched', async () => {
  const { controller, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  controller.edit('# Lesson\n\nOriginal pane draft.\n')
  const owner = controller.getSnapshot().focusedPaneId
  const tabs = controller.getSnapshot().panes.find(pane => pane.id === owner)!.tabs
  const view = render(<Harness controller={controller} />)
  try {
    await command(controller, 'New Note to the Right')
    const dialog = await screen.findByRole('dialog', { name: 'New Note to the Right' })
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Note Path' }), { target: { value: 'Notes/Companion.md' } })
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'New Note to the Right' })) })
    await waitFor(() => expect(controller.getSnapshot().path).toBe('Notes/Companion.md'))
    const right = controller.getSnapshot().focusedPaneId
    expect(right).not.toBe(owner)
    expect(controller.getSnapshot().layout).toEqual({ axis: 'horizontal', ratio: .5, children: [{ groupId: owner }, { groupId: right }] })
    expect(controller.getSnapshot().panes.find(pane => pane.id === owner)!.tabs).toEqual(tabs)
    expect(files.get('Notes/Companion.md')).toBe('')
    await act(async () => { await controller.focusPane(owner) })
    expect(controller.getSnapshot().source).toContain('Original pane draft.')
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
    expect(files.get('Notes/Lesson.md')).toBe('# Lesson\n')
  } finally { view.unmount(); await controller.dispose() }
})

it('copies a vault-bound note link without saving or changing the current draft', async () => {
  const copied: string[] = []
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (value: string) => { copied.push(value) } } })
  const { controller, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  controller.edit('# Lesson\n\nNot saved.\n')
  const view = render(<Harness controller={controller} />)
  try {
    await command(controller, 'Copy TockTutor Note Link')
    await waitFor(() => expect(copied).toHaveLength(1))
    const link = new URL(copied[0]!)
    expect(link.protocol).toBe('tocktutor:')
    expect(link.hostname).toBe('open')
    expect(link.searchParams.get('vault')).toBe(vault.id)
    expect(link.searchParams.get('file')).toBe('Notes/Lesson.md')
    expect([...link.searchParams.keys()].sort()).toEqual(['file', 'vault'])
    expect(controller.getSnapshot().source).toContain('Not saved.')
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
    expect(files.get('Notes/Lesson.md')).toBe('# Lesson\n')
  } finally { view.unmount(); await controller.dispose() }
})

it.each([['New Folder', 'Folder Path'], ['New Canvas', 'Canvas Path'], ['New Note to the Right', 'Note Path']] as const)('keeps %s drafts open for invalid input and creates nothing on Escape', async (label, field) => {
  const { controller, files, folders } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const view = render(<Harness controller={controller} />)
  try {
    await command(controller, label)
    const dialog = await screen.findByRole('dialog', { name: label })
    const input = within(dialog).getByRole('textbox', { name: field })
    await waitFor(() => expect(document.activeElement).toBe(input))
    fireEvent.change(input, { target: { value: '../Escape' } })
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: label })) })
    expect(within(dialog).getByRole('alert').textContent).toContain('vault-relative')
    expect((input as HTMLInputElement).value).toBe('../Escape')
    fireEvent.keyDown(dialog, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: label })).toBeNull())
    await waitFor(() => expect(document.activeElement?.classList.contains('cm-content')).toBe(true))
    expect(files.size).toBe(2)
    expect([...folders]).toEqual(['Notes'])
  } finally { view.unmount(); await controller.dispose() }
})

it.each(['canvas', 'note-right'] as const)('does not replace an existing file for %s', async kind => {
  const { controller, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  const path = kind === 'canvas' ? 'Notes/Map.canvas' : 'Notes/Other.md'
  if (kind === 'canvas') files.set(path, '{"nodes":[{"id":"keep"}],"edges":[]}')
  const before = files.get(path), panes = controller.getSnapshot().panes
  try {
    expect(await controller.createPaletteDocument(kind, path)).toBe(false)
    expect(files.get(path)).toBe(before)
    expect(controller.getSnapshot().panes).toEqual(panes)
    expect(controller.getSnapshot().path).toBe('Notes/Lesson.md')
  } finally { await controller.dispose() }
})

it.each(['response', 'opening'] as const)('does not redirect navigation during pending %s creation', async stage => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  let release!: () => void, started = false
  const gate = new Promise<void>(resolve => { release = resolve })
  const create = remote.tocktutorWorkbench.createDocument, open = remote.tocktutorWorkbench.openDocument
  if (stage === 'response') remote.tocktutorWorkbench.createDocument = async (...args) => { const result = await create(...args); started = true; await gate; return result }
  else remote.tocktutorWorkbench.openDocument = async (...args) => { if (args[0] === 'New.md') { started = true; await gate }; return open(...args) }
  const initialPanes = controller.getSnapshot().panes.map(pane => pane.id)
  const pending = controller.createPaletteDocument('note-right', 'New.md')
  try {
    await waitFor(() => expect(started).toBe(true))
    await controller.select('Notes/Other.md')
    release()
    expect(await pending).toBe(false)
    expect(controller.getSnapshot().path).toBe('Notes/Other.md')
    expect(controller.getSnapshot().panes.map(pane => pane.id)).toEqual(initialPanes)
  } finally { release(); await pending; await controller.dispose() }
})

it.each(['canvas', 'note-right'] as const)('rejects stale %s receipts without changing tabs', async kind => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  const panes = controller.getSnapshot().panes
  remote.tocktutorWorkbench.createDocument = request => ok({ digest: '', generation: 2, path: request.path, revision, status: 'created' })
  try {
    expect(await controller.createPaletteDocument(kind, kind === 'canvas' ? 'New.canvas' : 'New.md')).toBe(false)
    expect(controller.getSnapshot().panes).toEqual(panes)
    expect(controller.getSnapshot().path).toBe('Notes/Lesson.md')
  } finally { await controller.dispose() }
})

it('leaves the current draft unchanged when copying is denied and disables the command without a clipboard', async () => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.edit('# Lesson\n\nKeep draft.\n')
  try {
    expect(await controller.copyNoteLink(async () => { throw new Error('Denied') })).toBe(false)
    expect(controller.getSnapshot().source).toContain('Keep draft.')
    expect(controller.getSnapshot().message).toContain('could not be copied')
    const view = render(<Harness controller={controller} />)
    act(() => controller.setCommandPaletteOpen(true))
    expect((await screen.findByRole('option', { name: 'Copy TockTutor Note Link' })).getAttribute('aria-disabled')).toBe('true')
    view.unmount()
  } finally { await controller.dispose() }
})
