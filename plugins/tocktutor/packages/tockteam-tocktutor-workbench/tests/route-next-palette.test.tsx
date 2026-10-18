import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { WorkbenchRouteController, TockTutorRouteView, type WorkbenchRouteRemote } from '../src/route.tsx'
import type { TockTutorNativeNoteActions } from '../src/native-actions.ts'

const vault = { id: `vault:${'d'.repeat(64)}`, generation: 1 }
const revision = `file:${'c'.repeat(64)}`
const ok = <T,>(value: T) => Promise.resolve({ ok: true as const, value })
afterEach(cleanup)

function fixture(source = '# Lesson\n\nKeep this paragraph.\n') {
  const files = new Map([['Notes/Lesson.md', source], ['Notes/Other.md', '# Other\n'], ['Notes/Third.md', '# Third\n']])
  const values = new Map<string, string>()
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    removeItem: (key: string) => { values.delete(key) },
    setItem: (key: string, value: string) => { values.set(key, value) },
  }
  const remote = { $on: () => () => {}, tocktutorWorkbench: {
    currentVault: () => ok({ displayPath: '~/Fixture', generation: 1, name: 'Fixture', vault }),
    listTree: () => ok({ complete: true, cursor: null, entries: [...files].map(([path, content]) => ({ kind: 'document', path, revision, size: content.length })), generation: 1, scan: { entries: files.size }, truncated: false, truncationReason: null, warnings: [] }),
    openDocument: (path: string) => ok({ content: files.get(path), digest: `sha256:${'c'.repeat(64)}`, generation: 1, path, revision }),
    readDraft: () => ok({ draft: null, generation: 1 }),
    saveDraft: () => ok({ generation: 1 }), clearDraft: () => ok({ generation: 1 }),
    saveDocument: ({ path, content }: { path: string; content: string }) => { files.set(path, content); return ok({ generation: 1, path, revision, status: 'saved' }) },
    outline: ({ path }: { path: string }) => ok({ generation: 1, path, headings: [] }),
    links: ({ path }: { path: string }) => ok({ generation: 1, path, backlinkDetails: [], backlinks: [], outgoing: [], complete: true, truncated: false, warnings: [] }),
  } } as unknown as WorkbenchRouteRemote
  const controller = new WorkbenchRouteController(remote, () => {}, () => new Date(2026, 9, 7), storage)
  return { controller, files, remote, storage }
}

function Harness({ controller, nativeNoteActions }: { controller: WorkbenchRouteController; nativeNoteActions?: TockTutorNativeNoteActions | null }) {
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  return <TockTutorRouteView snapshot={snapshot} paneController={controller} nativeNoteActions={nativeNoteActions ?? null}
    onActivateTab={(pane, path, id) => { void controller.activateTab(pane, path, id) }}
    onCloseTab={(pane, path, id) => { void controller.closeTab(pane, path, id) }}
    onAddPane={() => {}} onEdit={source => controller.edit(source)} onFocusPane={id => { void controller.focusPane(id) }}
    onMode={mode => controller.setMode(mode)} onSave={() => { void controller.save() }} onSelect={path => { void controller.select(path) }}
    onMoveCanvas={() => {}} onToggleTask={() => {}}
    onSetProperty={(key, value) => controller.setProperty(key, value)}
    onNewTab={() => { controller.newTab() }}
    onOpenCommandPalette={() => controller.setCommandPaletteOpen(true)} onCloseCommandPalette={() => controller.setCommandPaletteOpen(false)}
    onFocusEditor={() => document.querySelector<HTMLElement>('.cm-content, .ProseMirror')?.focus()} />
}

async function command(controller: WorkbenchRouteController, label: string) {
  act(() => controller.setCommandPaletteOpen(true))
  await act(async () => { fireEvent.click(await screen.findByRole('option', { name: label })) })
}

it('adds a note alias without changing tags, other properties, note text, or saved bytes', async () => {
  const source = '---\naliases: ["Lesson Alias"]\ntags: ["existing"]\nstatus: draft\n---\n# Lesson\n\nKeep this paragraph.\n'
  const { controller, files } = fixture(source)
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const view = render(<Harness controller={controller} />)
  try {
    await command(controller, 'Add Alias')
    const dialog = await screen.findByRole('dialog', { name: 'Add Alias' })
    const input = within(dialog).getByRole('textbox', { name: 'New aliases Value' })
    await waitFor(() => expect(document.activeElement).toBe(input))
    fireEvent.change(input, { target: { value: 'Another Name' } })
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'Add aliases Value' })) })
    expect(controller.getSnapshot().source).toContain('Lesson Alias')
    expect(controller.getSnapshot().source).toContain('Another Name')
    expect(controller.getSnapshot().source).toContain('tags: ["existing"]\nstatus: draft')
    expect(controller.getSnapshot().source).toContain('# Lesson\n\nKeep this paragraph.\n')
    expect(files.get('Notes/Lesson.md')).toBe(source)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Done' }))
    await act(async () => { expect(await controller.save()).toBe(true) })
    expect(files.get('Notes/Lesson.md')).toContain('Another Name')
  } finally { view.unmount(); await controller.dispose() }
})

it('opens the current note through its existing optional Desktop owner', async () => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('reading')
  const run = vi.fn()
  const view = render(<Harness controller={controller} nativeNoteActions={{ activePath: 'Notes/Lesson.md', disabled: false, message: 'Ready.', run, vault }} />)
  try {
    await command(controller, 'Open Current Note in New Window')
    expect(run).toHaveBeenCalledExactlyOnceWith('open-window')
    expect(screen.queryByRole('dialog', { name: 'Command Palette' })).toBeNull()
  } finally { view.unmount(); await controller.dispose() }
})

async function openThreeTabs(controller: WorkbenchRouteController) {
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  const paneId = controller.getSnapshot().focusedPaneId
  controller.setMode('source')
  controller.togglePinTab(paneId, 'Notes/Lesson.md')
  await controller.select('Notes/Other.md')
  controller.setMode('source')
  controller.togglePinTab(paneId, 'Notes/Other.md')
  await controller.select('Notes/Third.md')
  controller.setMode('source')
  controller.togglePinTab(paneId, 'Notes/Third.md')
  await controller.activateTab(paneId, 'Notes/Other.md')
  controller.edit('# Other\n\nUnsaved other note.\n')
  await controller.activateTab(paneId, 'Notes/Lesson.md')
  return paneId
}

it('closes other tabs in the active pane after saving them, keeps its active draft, and allows reopening', async () => {
  const { controller, files } = fixture()
  const paneId = await openThreeTabs(controller)
  expect(files.get('Notes/Other.md')).toBe('# Other\n')
  controller.edit('# Lesson\n\nKeep this active draft.\n')
  const active = controller.getSnapshot().panes.find(pane => pane.id === paneId)!.activeTabId
  const view = render(<Harness controller={controller} />)
  try {
    await command(controller, 'Close Other Tabs')
    await waitFor(() => expect(controller.getSnapshot().panes.find(pane => pane.id === paneId)?.tabs.map(tab => tab.path)).toEqual(['Notes/Lesson.md']))
    expect(controller.getSnapshot().panes.find(pane => pane.id === paneId)?.activeTabId).toBe(active)
    expect(controller.getSnapshot().source).toBe('# Lesson\n\nKeep this active draft.\n')
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
    expect(files.get('Notes/Lesson.md')).toBe('# Lesson\n\nKeep this paragraph.\n')
    expect(files.get('Notes/Other.md')).toBe('# Other\n\nUnsaved other note.\n')
    expect(controller.getSnapshot().recentlyClosed?.map(tab => tab.path)).toEqual(['Notes/Third.md', 'Notes/Other.md'])
    await act(async () => { expect(await controller.reopenClosedTab()).toBe(true) })
    expect(controller.getSnapshot().path).toBe('Notes/Third.md')
  } finally { view.unmount(); await controller.dispose() }
})

it.each([
  ['absent', '# Lesson\n', 'aliases'],
  ['scalar', '---\naliases: First Name\ntags: [existing]\n---\n# Lesson\n', 'aliases'],
  ['capitalized', '---\nAliases: [First Name]\n---\n# Lesson\n', 'Aliases'],
] as const)('edits %s aliases with the existing list editor and retains unsubmitted input on dismissal', async (_kind, source, key) => {
  const { controller, files } = fixture(source)
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const view = render(<Harness controller={controller} />)
  try {
    await command(controller, 'Add Alias')
    const dialog = await screen.findByRole('dialog', { name: 'Add Alias' })
    fireEvent.change(within(dialog).getByRole('textbox', { name: `New ${key} Value` }), { target: { value: 'Second Name' } })
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: `Add ${key} Value` })) })
    expect(controller.getSnapshot().source).toContain(`${key}:`)
    expect(controller.getSnapshot().source).toContain('Second Name')
    if (_kind !== 'absent') expect(controller.getSnapshot().source).toContain('First Name')
    const changed = controller.getSnapshot().source
    fireEvent.change(within(dialog).getByRole('textbox', { name: `New ${key} Value` }), { target: { value: 'Unsubmitted Name' } })
    fireEvent.keyDown(dialog, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add Alias' })).toBeNull())
    expect(controller.getSnapshot().source).toBe(changed)
    expect(files.get('Notes/Lesson.md')).toBe(source)
  } finally { view.unmount(); await controller.dispose() }
})

it.each(['reading', 'canvas', 'mixed aliases'] as const)('disables Add Alias for %s without changing source', async kind => {
  const { controller, files } = fixture(kind === 'mixed aliases' ? '---\naliases:\n  - {nested: value}\n---\n# Lesson\n' : '# Lesson\n')
  if (kind === 'canvas') files.set('Map.canvas', '{"nodes":[],"edges":[]}')
  await controller.syncLocation(kind === 'canvas' ? '/tocktutor/Map.canvas' : '/tocktutor/Notes%2FLesson.md')
  controller.setMode(kind === 'reading' ? 'reading' : 'source')
  const before = controller.getSnapshot().source
  const view = render(<Harness controller={controller} />)
  try {
    act(() => controller.setCommandPaletteOpen(true))
    const option = await screen.findByRole('option', { name: 'Add Alias' })
    expect(option.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(option)
    expect(screen.queryByRole('dialog', { name: 'Add Alias' })).toBeNull()
    expect(controller.getSnapshot().source).toBe(before)
  } finally { view.unmount(); await controller.dispose() }
})

it('dismisses Add Alias on navigation without adding its unfinished value to either note', async () => {
  const { controller, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const view = render(<Harness controller={controller} />)
  try {
    await command(controller, 'Add Alias')
    const dialog = await screen.findByRole('dialog', { name: 'Add Alias' })
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'New aliases Value' }), { target: { value: 'Unsubmitted Name' } })
    await act(async () => { await controller.select('Notes/Other.md') })
    expect(screen.queryByRole('dialog', { name: 'Add Alias' })).toBeNull()
    expect(controller.getSnapshot().source).toBe(files.get('Notes/Other.md'))
    expect(files.get('Notes/Lesson.md')).not.toContain('Unsubmitted Name')
  } finally { view.unmount(); await controller.dispose() }
})

it.each(['missing', 'busy', 'wrong path', 'wrong vault', 'wrong generation'] as const)('denies the note-window command with a %s native owner', async reason => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('reading')
  const run = vi.fn()
  const actions = reason === 'missing' ? null : {
    activePath: reason === 'wrong path' ? 'Notes/Other.md' : 'Notes/Lesson.md',
    disabled: reason === 'busy', message: 'Ready.', run,
    vault: reason === 'wrong vault' ? { ...vault, id: `vault:${'a'.repeat(64)}` } : reason === 'wrong generation' ? { ...vault, generation: 2 } : vault,
  }
  const view = render(<Harness controller={controller} nativeNoteActions={actions} />)
  try {
    act(() => controller.setCommandPaletteOpen(true))
    const option = await screen.findByRole('option', { name: 'Open Current Note in New Window' })
    expect(option.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(option)
    expect(run).not.toHaveBeenCalled()
  } finally { view.unmount(); await controller.dispose() }
})

it('keeps all tabs open when a later save fails, retaining saved earlier content and the failing draft', async () => {
  const { controller, remote, files } = fixture()
  const paneId = await openThreeTabs(controller)
  await controller.activateTab(paneId, 'Notes/Third.md')
  controller.edit('# Third\n\nUnsaved third note.\n')
  await controller.activateTab(paneId, 'Notes/Lesson.md')
  const before = controller.getSnapshot().panes.find(pane => pane.id === paneId)!.tabs.map(tab => tab.id)
  const save = remote.tocktutorWorkbench.saveDocument
  remote.tocktutorWorkbench.saveDocument = (request, signal) => request.path === 'Notes/Third.md' ? Promise.reject(new Error('Disk is full.')) : save(request, signal)
  try {
    expect(await controller.closeOtherTabs(paneId, controller.getSnapshot().panes.find(pane => pane.id === paneId)!.activeTabId!)).toBe(false)
    expect(controller.getSnapshot().panes.find(pane => pane.id === paneId)!.tabs.map(tab => tab.id)).toEqual(before)
    expect(controller.getSnapshot().recentlyClosed).toEqual([])
    expect(files.get('Notes/Other.md')).toContain('Unsaved other note.')
    expect(files.get('Notes/Third.md')).toBe('# Third\n')
    expect(controller.getSnapshot().message).toBe('Disk is full.')
    await controller.activateTab(paneId, 'Notes/Third.md')
    expect(controller.getSnapshot().source).toContain('Unsaved third note.')
    expect(controller.getSnapshot().saveStatus).toBe('save-failed')
  } finally { await controller.dispose() }
})

it.each(['active tab', 'new tab', 'other pane', 'disposal'] as const)('keeps the batch open if %s ownership changes during a save', async change => {
  const { controller, remote } = fixture()
  const paneId = await openThreeTabs(controller)
  if (change === 'other pane') { await controller.addPane(); await controller.select('Notes/Third.md'); await controller.focusPane(paneId) }
  const activeTabId = controller.getSnapshot().panes.find(pane => pane.id === paneId)!.activeTabId!
  const ids = controller.getSnapshot().panes.find(pane => pane.id === paneId)!.tabs.map(tab => tab.id)
  const save = remote.tocktutorWorkbench.saveDocument
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  let started = false
  remote.tocktutorWorkbench.saveDocument = async (request, signal) => { started = true; await gate; return save(request, signal) }
  const closing = controller.closeOtherTabs(paneId, activeTabId)
  try {
    await waitFor(() => expect(started).toBe(true))
    if (change === 'active tab') await controller.activateTab(paneId, 'Notes/Third.md')
    else if (change === 'new tab') controller.newTab(paneId)
    else if (change === 'other pane') await controller.focusPane(controller.getSnapshot().panes.find(pane => pane.id !== paneId)!.id)
    else void controller.dispose()
    release()
    expect(await closing).toBe(false)
    expect(controller.getSnapshot().panes.find(pane => pane.id === paneId)!.tabs.map(tab => tab.id)).toEqual(change === 'new tab' ? expect.arrayContaining(ids) : ids)
    expect(controller.getSnapshot().recentlyClosed).toEqual([])
  } finally { release(); await closing; await controller.dispose() }
})

it('preserves edits made to an earlier saved note while a later save is pending', async () => {
  const { controller, remote } = fixture()
  const paneId = await openThreeTabs(controller)
  await controller.activateTab(paneId, 'Notes/Other.md')
  await controller.openLinkedView(paneId, 'properties')
  const propertiesPaneId = controller.getSnapshot().propertiesPaneId!
  await controller.activateTab(paneId, 'Notes/Third.md')
  controller.edit('# Third\n\nUnsaved third note.\n')
  await controller.activateTab(paneId, 'Notes/Lesson.md')
  const ids = controller.getSnapshot().panes.find(pane => pane.id === paneId)!.tabs.map(tab => tab.id)
  const save = remote.tocktutorWorkbench.saveDocument
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  let started = false
  remote.tocktutorWorkbench.saveDocument = async (request, signal) => {
    if (request.path === 'Notes/Third.md') { started = true; await gate }
    return save(request, signal)
  }
  const closing = controller.closeOtherTabs(paneId, controller.getSnapshot().panes.find(pane => pane.id === paneId)!.activeTabId!)
  try {
    await waitFor(() => expect(started).toBe(true))
    // The bound Properties pane can change its inactive source without moving focus.
    expect(controller.bindPropertyActions(propertiesPaneId).set('status', 'newer')).toBe(true)
    release()
    expect(await closing).toBe(false)
    expect(controller.getSnapshot().message).toBe('Other tabs were not closed because a note has newer unsaved changes. Try again.')
    expect(controller.getSnapshot().panes.find(pane => pane.id === paneId)!.tabs.map(tab => tab.id)).toEqual(ids)
    await controller.activateTab(paneId, 'Notes/Other.md')
    expect(controller.getSnapshot().source).toContain('status: newer')
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
  } finally { release(); await closing; await controller.dispose() }
})

it('keeps other panes and their shared unsaved notes untouched while closing the selected pane', async () => {
  const { controller, files } = fixture()
  const paneId = await openThreeTabs(controller)
  await controller.addPane()
  const siblingId = controller.getSnapshot().focusedPaneId
  await controller.select('Notes/Other.md')
  controller.setMode('source')
  const siblingTabs = controller.getSnapshot().panes.find(pane => pane.id === siblingId)!.tabs
  await controller.focusPane(paneId)
  try {
    expect(await controller.closeOtherTabs(paneId, controller.getSnapshot().panes.find(pane => pane.id === paneId)!.activeTabId!)).toBe(true)
    expect(controller.getSnapshot().panes.find(pane => pane.id === paneId)!.tabs.map(tab => tab.path)).toEqual(['Notes/Lesson.md'])
    expect(controller.getSnapshot().panes.find(pane => pane.id === siblingId)!.tabs).toEqual(siblingTabs)
    expect(files.get('Notes/Other.md')).toBe('# Other\n')
    await controller.focusPane(siblingId)
    expect(controller.getSnapshot().source).toContain('Unsaved other note.')
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
  } finally { await controller.dispose() }
})

it('can keep a blank active tab without creating a file or removing it by a null path', async () => {
  const { controller, files } = fixture()
  const paneId = await openThreeTabs(controller)
  controller.newTab(paneId)
  const blank = controller.getSnapshot().panes.find(pane => pane.id === paneId)!.tabs.at(-1)!
  const beforeFiles = [...files.keys()]
  try {
    expect(blank.path).toBeNull()
    expect(await controller.closeOtherTabs(paneId, blank.id!)).toBe(true)
    expect(controller.getSnapshot().panes.find(pane => pane.id === paneId)!.tabs).toEqual([blank])
    expect(controller.getSnapshot().path).toBeNull()
    expect([...files.keys()]).toEqual(beforeFiles)
  } finally { await controller.dispose() }
})

it('keeps a newly edited active draft while another tab finishes saving', async () => {
  const { controller, remote, files } = fixture()
  const paneId = await openThreeTabs(controller)
  const activeId = controller.getSnapshot().panes.find(pane => pane.id === paneId)!.activeTabId!
  const save = remote.tocktutorWorkbench.saveDocument
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  remote.tocktutorWorkbench.saveDocument = async (request, signal) => { await gate; return save(request, signal) }
  const closing = controller.closeOtherTabs(paneId, activeId)
  try {
    controller.edit('# Lesson\n\nTyped while closing.\n')
    release()
    expect(await closing).toBe(true)
    expect(controller.getSnapshot().source).toContain('Typed while closing.')
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
    expect(files.get('Notes/Lesson.md')).not.toContain('Typed while closing.')
  } finally { release(); await closing; await controller.dispose() }
})

it('keeps new vault tabs open when the vault changes during a batch save', async () => {
  const { controller, remote } = fixture()
  const paneId = await openThreeTabs(controller)
  const save = remote.tocktutorWorkbench.saveDocument
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  remote.tocktutorWorkbench.saveDocument = async (request, signal) => { await gate; return save(request, signal) }
  const closing = controller.closeOtherTabs(paneId, controller.getSnapshot().panes.find(pane => pane.id === paneId)!.activeTabId!)
  try {
    remote.tocktutorWorkbench.currentVault = () => ok({ displayPath: '~/NewFixture', generation: 2, name: 'New Fixture', vault: { ...vault, generation: 2 } })
    const tree = remote.tocktutorWorkbench.listTree
    remote.tocktutorWorkbench.listTree = async (...args) => {
      const result = await tree(...args)
      return result.ok ? { ...result, value: { ...result.value, generation: 2 } } : result
    }
    const open = remote.tocktutorWorkbench.openDocument
    remote.tocktutorWorkbench.openDocument = async (...args) => {
      const result = await open(...args)
      return result.ok ? { ...result, value: { ...result.value, generation: 2 } } : result
    }
    remote.tocktutorWorkbench.readDraft = () => ok({ draft: null, generation: 2 })
    await controller.reload()
    expect(controller.getSnapshot().path).toBe('Notes/Lesson.md')
    const tabs = controller.getSnapshot().panes
    release()
    expect(await closing).toBe(false)
    expect(controller.getSnapshot().vault?.generation).toBe(2)
    expect(controller.getSnapshot().panes).toEqual(tabs)
  } finally { release(); await closing; await controller.dispose() }
})

it('keeps all 91 Workbench entries unique and disables bulk closing a single tab', async () => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('reading')
  const view = render(<Harness controller={controller} />)
  try {
    act(() => controller.setCommandPaletteOpen(true))
    const labels = screen.getAllByRole('option').map(option => option.textContent)
    expect(labels).toHaveLength(91)
    expect(new Set(labels).size).toBe(91)
    expect(labels).toEqual(expect.arrayContaining(['Add Alias', 'Open Current Note in New Window', 'Close Other Tabs', 'Add Tag', 'Add Embed', 'Bookmark Block Under Cursor', 'Download Attachments for Current Note', 'Insert New Base', 'Toggle Line Numbers', 'Add Cursor Above', 'Add Cursor Below']))
    expect(screen.getByRole('option', { name: 'Close Other Tabs' }).getAttribute('aria-disabled')).toBe('true')
    expect(await controller.closeOtherTabs('missing-pane', 'missing-tab')).toBe(false)
    expect(await controller.closeOtherTabs(controller.getSnapshot().focusedPaneId, 'wrong-tab')).toBe(false)
  } finally { view.unmount(); await controller.dispose() }
})
