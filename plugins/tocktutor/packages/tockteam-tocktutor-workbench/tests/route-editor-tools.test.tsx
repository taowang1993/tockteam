import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { EditorView } from '@codemirror/view'
import { undo } from '@codemirror/commands'
import { useSyncExternalStore } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { WorkbenchRouteController, TockTutorRouteView, type WorkbenchRouteRemote } from '../src/route.tsx'
import { loadTockTutorSettings, saveTockTutorSettings, type KeyValueStorage } from '../src/settings.ts'

const vault = { id: `vault:${'b'.repeat(64)}`, generation: 1 }
const revision = `file:${'c'.repeat(64)}`
const digest = `sha256:${'c'.repeat(64)}`
const ok = <T,>(value: T) => Promise.resolve({ ok: true as const, value })
afterEach(cleanup)
class MemoryStorage implements KeyValueStorage {
  readonly values = new Map<string, string>()
  fail = false
  getItem(key: string) { return this.values.get(key) ?? null }
  setItem(key: string, value: string) { if (this.fail) throw new Error('Storage full'); this.values.set(key, value) }
  removeItem(key: string) { this.values.delete(key) }
}
function fixture(storage = new MemoryStorage()) {
  const files = new Map([['Notes/Lesson.md', 'one\ntwo\nsix'], ['Notes/Other.md', '# Other\n'], ['Notes/Third.md', '# Third\n']])
  const drafts = new Map<string, { content: string; path: string; revision: string }>()
  const remote = { $on: () => () => {}, tocktutorWorkbench: {
    currentVault: () => ok({ displayPath: '~/Fixture', generation: 1, name: 'Fixture', vault }),
    listTree: () => ok({ complete: true, cursor: null, entries: [{ kind: 'directory', path: 'Notes', modifiedAt: 1, revision }, ...[...files].map(([path, content]) => ({ kind: 'document', path, revision, size: content.length }))], generation: 1, scan: { entries: files.size + 1 }, truncated: false, truncationReason: null, warnings: [] }),
    createDocument: ({ path, content }: { path: string; content: string }) => { if (files.has(path)) throw new Error('Exists'); files.set(path, content); return ok({ digest, generation: 1, path, revision, status: 'created' }) },
    openDocument: (path: string) => { if (!files.has(path)) throw new Error('Missing note'); return ok({ content: files.get(path), digest, generation: 1, path, revision }) },
    saveDocument: ({ path, content }: { path: string; content: string }) => { files.set(path, content); return ok({ digest, generation: 1, path, revision, status: 'saved' }) },
    readDraft: (path: string) => ok({ draft: drafts.has(path) ? { ...drafts.get(path), updatedAt: 1 } : null, generation: 1 }),
    saveDraft: (request: { content: string; path: string; revision: string }) => { drafts.set(request.path, request); return ok({ generation: 1 }) },
    clearDraft: (request: { path: string }) => { drafts.delete(request.path); return ok({ generation: 1 }) },
    outline: ({ path }: { path: string }) => ok({ generation: 1, path, headings: [] }),
    links: ({ path }: { path: string }) => ok({ generation: 1, path, backlinkDetails: [], backlinks: [], outgoing: [], complete: true, truncated: false, warnings: [] }),
  } } as unknown as WorkbenchRouteRemote
  const makeController = () => new WorkbenchRouteController(remote, () => {}, () => new Date(1), storage)
  return { controller: makeController(), makeController, files, remote, storage }
}
function Harness({ controller }: { controller: WorkbenchRouteController }) {
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  return <TockTutorRouteView snapshot={snapshot} paneController={controller}
    onActivateTab={(pane, path, id) => { void controller.activateTab(pane, path, id) }} onAddPane={() => {}} onEdit={source => controller.edit(source)} onFocusPane={id => { void controller.focusPane(id) }}
    onMode={mode => controller.setMode(mode)} onSave={() => { void controller.save() }} onSelect={path => { void controller.select(path) }} onMoveCanvas={() => {}} onToggleTask={() => {}}
    onSettingsChange={change => { controller.updateSettings(change) }} onNewTab={() => { controller.newTab() }}
    onOpenCommandPalette={() => controller.setCommandPaletteOpen(true)} onCloseCommandPalette={() => controller.setCommandPaletteOpen(false)} onFocusEditor={() => document.querySelector<HTMLElement>('.cm-content')?.focus()} />
}
async function command(controller: WorkbenchRouteController, label: string) {
  act(() => controller.setCommandPaletteOpen(true))
  await act(async () => { fireEvent.click(await screen.findByRole('option', { name: label })) })
}

it('remembers line numbers per vault without changing the active draft or editor', async () => {
  const { controller, makeController, storage, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  controller.edit('one\ntwo\nsix\nKeep this draft.')
  const rendered = render(<Harness controller={controller} />)
  try {
    await waitFor(() => expect(rendered.container.querySelector('.cm-content')).not.toBeNull(), { timeout: 5000 })
    const native = EditorView.findFromDOM(rendered.container.querySelector('.cm-content')!)
    await command(controller, 'Toggle Line Numbers')
    await waitFor(() => expect(rendered.container.querySelector('.cm-lineNumbers')).not.toBeNull())
    expect(EditorView.findFromDOM(rendered.container.querySelector('.cm-content')!)).toBe(native)
    expect(loadTockTutorSettings(storage, vault.id).lineNumbers).toBe(true)
    expect(loadTockTutorSettings(storage, `vault:${'a'.repeat(64)}`).lineNumbers).toBe(false)
    expect(controller.getSnapshot().source).toContain('Keep this draft.')
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
    expect(files.get('Notes/Lesson.md')).toBe('one\ntwo\nsix')
  } finally { rendered.unmount(); await controller.dispose() }
  const reopened = makeController()
  try { await reopened.syncLocation('/tocktutor/Notes%2FLesson.md'); expect(reopened.getSnapshot().settings?.lineNumbers).toBe(true) }
  finally { await reopened.dispose() }
})

it('changes only the default for new tabs while retaining existing modes, drafts, and the preferred editing mode', async () => {
  const { controller, storage, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.updateSettings({ defaultEditingMode: 'source' })
  controller.setMode('source')
  controller.edit('one\ntwo\nsix\nUnsaved draft.')
  const rendered = render(<Harness controller={controller} />)
  try {
    await command(controller, 'Toggle Default Mode for New Tabs')
    expect(controller.getSnapshot().mode).toBe('source')
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
    expect(controller.getSnapshot().settings?.defaultEditingMode).toBe('source')
    expect(loadTockTutorSettings(storage, vault.id).defaultViewMode).toBe('reading')
    await act(async () => { expect(await controller.openSidebarNote({ path: 'Notes/Other.md', vault }, 'tab')).toBe(true) })
    expect(controller.getSnapshot().mode).toBe('reading')
    await command(controller, 'Toggle Default Mode for New Tabs')
    expect(controller.getSnapshot().mode).toBe('reading')
    await act(async () => { expect(await controller.openSidebarNote({ path: 'Notes/Third.md', vault }, 'tab')).toBe(true) })
    expect(controller.getSnapshot().mode).toBe('source')
    await act(async () => { await controller.activateTab('pane-1', 'Notes/Other.md') })
    expect(controller.getSnapshot().mode).toBe('reading')
    await act(async () => { await controller.activateTab('pane-1', 'Notes/Lesson.md') })
    expect(controller.getSnapshot().mode).toBe('source')
    expect(controller.getSnapshot().source).toContain('Unsaved draft.')
    expect(files.get('Notes/Lesson.md')).toBe('one\ntwo\nsix')
  } finally { rendered.unmount(); await controller.dispose() }
})

it('honors the mode captured by an existing blank tab rather than a later default change', async () => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  try {
    expect(controller.updateSettings({ defaultViewMode: 'reading', defaultEditingMode: 'source' })).toBe(true)
    expect(controller.newTab()).toBe(true)
    const blank = controller.getSnapshot().panes[0]!.tabs.at(-1)!
    expect(blank.path).toBeNull(); expect(blank.mode).toBe('reading')
    expect(controller.updateSettings({ defaultViewMode: 'editing' })).toBe(true)
    expect(await controller.select('Notes/Other.md')).toBe(true)
    expect(controller.getSnapshot().mode).toBe('reading')
    expect(controller.getSnapshot().panes[0]!.activeTabId).toBe(blank.id)
  } finally { await controller.dispose() }
})

it('applies the default to explicitly new note tabs and current blank-tab creation', async () => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  try {
    expect(controller.updateSettings({ defaultViewMode: 'reading' })).toBe(true)
    expect(await controller.select('Notes/Other.md', true, undefined, true, true)).toBe(true)
    expect(controller.getSnapshot().mode).toBe('reading')
    expect(controller.newTab()).toBe(true)
    expect(await controller.createPaletteDocument('note-current', 'Notes/New.md')).toBe(true)
    expect(controller.getSnapshot().mode).toBe('reading')
  } finally { await controller.dispose() }
})

it.each([{ lineNumbers: true }, { defaultViewMode: 'reading' as const }])('retains the previous editor preference when storage fails: %j', async change => {
  const { controller, storage } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  storage.fail = true
  try {
    expect(controller.updateSettings(change)).toBe(false)
    expect(controller.getSnapshot().settings?.lineNumbers).toBe(false)
    expect(controller.getSnapshot().settings?.defaultViewMode).toBe('editing')
    expect(controller.getSnapshot().message).toContain('could not be remembered')
  } finally { await controller.dispose() }
})

it.each([{ lineNumbers: true }, { defaultViewMode: 'reading' as const }])('does not cancel an in-flight note opening when a view-only preference changes: %j', async change => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  const open = remote.tocktutorWorkbench.openDocument
  let finish: (() => void) | undefined
  remote.tocktutorWorkbench.openDocument = (path, expectedVault, signal) => path === 'Notes/Other.md'
    ? new Promise<Awaited<ReturnType<typeof open>>>(resolve => { finish = () => { void open(path, expectedVault, signal).then(resolve) } })
    : open(path, expectedVault, signal)
  const opening = controller.select('Notes/Other.md')
  try {
    await waitFor(() => expect(finish).toBeTypeOf('function'))
    expect(controller.updateSettings(change)).toBe(true)
    finish!()
    expect(await opening).toBe(true)
    expect(controller.getSnapshot().path).toBe('Notes/Other.md')
  } finally { await controller.dispose() }
})

it('normalizes malformed new preferences without discarding existing vault settings', () => {
  const storage = new MemoryStorage()
  storage.setItem(`tocktutor.settings.v1.${vault.id}`, JSON.stringify({ defaultEditingMode: 'source', lineNumbers: 'yes', defaultViewMode: 'wrong', graphLocalDirection: 'outgoing' }))
  expect(loadTockTutorSettings(storage, vault.id)).toMatchObject({ lineNumbers: false, defaultViewMode: 'editing', defaultEditingMode: 'source', graphLocalDirection: 'outgoing' })
  saveTockTutorSettings(storage, vault.id, { defaultViewMode: 'reading', lineNumbers: true })
  expect(loadTockTutorSettings(storage, vault.id)).toMatchObject({ defaultViewMode: 'reading', lineNumbers: true, defaultEditingMode: 'source', graphLocalDirection: 'outgoing' })
})

it('adds Source cursors from the real palette without changing note text until typing, and undo restores all lines', async () => {
  const { controller, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const rendered = render(<Harness controller={controller} />)
  try {
    await waitFor(() => expect(rendered.container.querySelector('.cm-content')).not.toBeNull(), { timeout: 5000 })
    const native = EditorView.findFromDOM(rendered.container.querySelector('.cm-content')!)!
    act(() => native.dispatch({ selection: { anchor: 4 } }))
    await command(controller, 'Add Cursor Above')
    await waitFor(() => expect(native.state.selection.ranges.map(range => range.head)).toEqual([0, 4]))
    await command(controller, 'Add Cursor Below')
    await waitFor(() => expect(native.state.selection.ranges.map(range => native.state.doc.lineAt(range.head).number)).toEqual([1, 2, 3]))
    expect(controller.getSnapshot().saveStatus).toBe('saved')
    act(() => native.dispatch(native.state.replaceSelection('X')))
    expect(controller.getSnapshot().source).toBe('Xone\nXtwo\nsixX')
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
    expect(files.get('Notes/Lesson.md')).toBe('one\ntwo\nsix')
    act(() => { expect(undo(native)).toBe(true) })
    expect(controller.getSnapshot().source).toBe('one\ntwo\nsix')
  } finally { rendered.unmount(); await controller.dispose() }
})

it('adds cursors only to the focused Source pane, leaving the other editor unchanged', async () => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  await controller.openSidebarNote({ path: 'Notes/Other.md', vault }, 'right')
  controller.setMode('source')
  const rendered = render(<Harness controller={controller} />)
  try {
    await waitFor(() => expect(rendered.container.querySelectorAll('.cm-content')).toHaveLength(2), { timeout: 5000 })
    const natives = [...rendered.container.querySelectorAll<HTMLElement>('.cm-content')].map(element => EditorView.findFromDOM(element)!)
    const old = natives.find(native => native.state.doc.toString() === 'one\ntwo\nsix')!
    const focused = natives.find(native => native !== old)!
    const selection = old.state.selection
    await command(controller, 'Add Cursor Below')
    await waitFor(() => expect(focused.state.selection.ranges).toHaveLength(2))
    expect(old.state.selection.eq(selection)).toBe(true)
    expect(old.state.doc.toString()).toBe('one\ntwo\nsix')
    expect(controller.getSnapshot().saveStatus).toBe('saved')
  } finally { rendered.unmount(); await controller.dispose() }
})

it('ignores a queued Source cursor command after the editor owner changes mode', async () => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const rendered = render(<Harness controller={controller} />)
  const frames = new Map<number, FrameRequestCallback>()
  let nextFrame = 1
  let request: ReturnType<typeof vi.spyOn> | undefined, cancel: ReturnType<typeof vi.spyOn> | undefined
  try {
    await waitFor(() => expect(rendered.container.querySelector('.cm-content')).not.toBeNull(), { timeout: 5000 })
    const native = EditorView.findFromDOM(rendered.container.querySelector<HTMLElement>('.cm-content')!)!
    const selection = native.state.selection
    request = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(callback => { const id = nextFrame++; frames.set(id, callback); return id })
    cancel = vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(id => { frames.delete(id) })
    await command(controller, 'Add Cursor Below')
    expect(native.state.selection.ranges).toHaveLength(1)
    act(() => controller.setMode('reading'))
    act(() => { for (const callback of frames.values()) callback(0) })
    expect(native.state.selection.eq(selection)).toBe(true)
    expect(controller.getSnapshot().source).toBe('one\ntwo\nsix')
    expect(controller.getSnapshot().saveStatus).toBe('saved')
  } finally { request?.mockRestore(); cancel?.mockRestore(); rendered.unmount(); await controller.dispose() }
})

it.each(['reading', 'live-preview'] as const)('keeps Source cursor commands disabled in %s', async mode => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode(mode)
  const rendered = render(<Harness controller={controller} />)
  try {
    act(() => controller.setCommandPaletteOpen(true))
    for (const label of ['Add Cursor Above', 'Add Cursor Below']) expect((await screen.findByRole('option', { name: label })).getAttribute('aria-disabled')).toBe('true')
    expect(controller.getSnapshot().source).toBe('one\ntwo\nsix')
  } finally { rendered.unmount(); await controller.dispose() }
})
