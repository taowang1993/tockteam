import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { EditorView } from '@codemirror/view'
import { undo, redo } from '@codemirror/commands'
import { clearFrontmatterProperties } from '../src/properties.ts'
import { findMarkdownBlock } from '../src/markdown-palette.ts'
import { useSyncExternalStore } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { WorkbenchRouteController, TockTutorRouteView, type WorkbenchRouteRemote } from '../src/route.tsx'
import type { TockTutorNativeNoteActions } from '../src/native-actions.ts'

const vault = { id: `vault:${'d'.repeat(64)}`, generation: 1 }
const revision = `file:${'c'.repeat(64)}`
const ok = <T,>(value: T) => Promise.resolve({ ok: true as const, value })
afterEach(cleanup)

function fixture(source = '---\naliases: [Lesson]\ntags: [study]\n---\n# Lesson\n\nKeep this paragraph.\n\nAnother paragraph.\n') {
  const files = new Map([['Notes/Lesson.md', source], ['Notes/Other.md', '# Other\n']])
  const values = new Map<string, string>()
  let failStorage = false
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    removeItem: (key: string) => { values.delete(key) },
    setItem: (key: string, value: string) => { if (failStorage) throw new Error('Storage is full'); values.set(key, value) },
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
  const controller = new WorkbenchRouteController(remote, () => {}, () => new Date(2026, 9, 8), storage)
  return { controller, files, remote, storage, failStorage: (fail: boolean) => { failStorage = fail } }
}

function Harness({ controller, nativeNoteActions }: { controller: WorkbenchRouteController; nativeNoteActions?: TockTutorNativeNoteActions }) {
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  return <TockTutorRouteView snapshot={snapshot} paneController={controller} nativeNoteActions={nativeNoteActions}
    onActivateTab={(pane, path, id) => { void controller.activateTab(pane, path, id) }}
    onAddPane={() => {}} onEdit={source => controller.edit(source)} onFocusPane={id => { void controller.focusPane(id) }}
    onMode={mode => controller.setMode(mode)} onSave={() => { void controller.save() }} onSelect={path => { void controller.select(path) }}
    onMoveCanvas={() => {}} onToggleTask={() => {}}
    onSelectionChange={(start, end) => controller.setSourceEditorSelection(start, end)}
    onSetProperty={(key, value) => controller.setProperty(key, value)}
    onOpenBookmark={id => { void controller.openBookmark(id) }}
    onOpenCommandPalette={() => controller.setCommandPaletteOpen(true)} onCloseCommandPalette={() => controller.setCommandPaletteOpen(false)}
    onFocusEditor={() => document.querySelector<HTMLElement>('.cm-content, .ProseMirror')?.focus()} />
}

async function command(controller: WorkbenchRouteController, label: string) {
  act(() => controller.setCommandPaletteOpen(true))
  fireEvent.change(await screen.findByRole('combobox', { name: 'Search Commands' }), { target: { value: label } })
  await act(async () => { fireEvent.click(await screen.findByRole('option', { name: label, exact: true })) })
}

it('opens the existing folder picker from the palette without changing the current draft or tab', async () => {
  const { controller, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  controller.edit(controller.getSnapshot().source + '\nUnsaved work.\n')
  const before = controller.getSnapshot()
  const open = vi.fn()
  const nativeNoteActions = { activePath: 'Notes/Lesson.md', disabled: false, message: 'Ready.', run: vi.fn(), vault,
    vaultPicker: { disabled: false, open },
  } as TockTutorNativeNoteActions
  const view = render(<Harness controller={controller} nativeNoteActions={nativeNoteActions} />)
  try {
    await command(controller, 'Open Folder as Vault')
    expect(open).toHaveBeenCalledOnce()
    expect(controller.getSnapshot().source).toBe(before.source)
    expect(controller.getSnapshot().panes).toEqual(before.panes)
    expect(files.get('Notes/Lesson.md')).not.toContain('Unsaved work.')
    expect(screen.queryByRole('dialog', { name: 'Command Palette' })).toBeNull()
  } finally { view.unmount(); await controller.dispose() }
})

it.each(['source', 'live-preview'] as const)('confirms property cleanup in %s without saving, replacing the editor, or losing native undo', async mode => {
  const { controller, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode(mode)
  const draft = controller.getSnapshot().source + '\nKeep this unsaved work.\n'
  controller.edit(draft)
  const view = render(<Harness controller={controller} />)
  try {
    const selector = mode === 'source' ? '.cm-content' : '.ProseMirror'
    await waitFor(() => expect(view.container.querySelector(selector)).not.toBeNull(), { timeout: 5000 })
    const editor = view.container.querySelector<HTMLElement>(selector)!
    const tabs = controller.getSnapshot().panes[0]!.tabs.map(tab => tab.id)
    await command(controller, 'Clear Note Properties')
    expect(await screen.findByRole('dialog', { name: 'Clear Note Properties' })).toBeDefined()
    expect(controller.getSnapshot().source).toBe(draft)
    fireEvent.click(screen.getByRole('button', { name: 'Cancel', exact: true }))
    expect(controller.getSnapshot().source).toBe(draft)
    await command(controller, 'Clear Note Properties')
    fireEvent.click(await screen.findByRole('button', { name: 'Clear Properties', exact: true }))
    const cleared = clearFrontmatterProperties(draft)
    await waitFor(() => expect(controller.getSnapshot().source).toBe(cleared))
    expect(view.container.querySelector(selector)).toBe(editor)
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
    expect(files.get('Notes/Lesson.md')).not.toContain('Keep this unsaved work.')
    expect(controller.getSnapshot().panes[0]!.tabs.map(tab => tab.id)).toEqual(tabs)
    if (mode === 'source') act(() => { expect(undo(EditorView.findFromDOM(editor)!)).toBe(true) })
    else fireEvent.keyDown(editor, { key: 'z', code: 'KeyZ', ctrlKey: true })
    await waitFor(() => expect(controller.getSnapshot().source).toBe(draft))
    if (mode === 'source') act(() => { expect(redo(EditorView.findFromDOM(editor)!)).toBe(true) })
    else fireEvent.keyDown(editor, { key: 'z', code: 'KeyZ', ctrlKey: true, shiftKey: true })
    await waitFor(() => expect(controller.getSnapshot().source).toBe(cleared))
  } finally { view.unmount(); await controller.dispose() }
}, 15_000)

it('bookmarks the current block, keeps native undo, and revisits its stable ID after content moves', async () => {
  const { controller, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const original = controller.getSnapshot().source
  const view = render(<Harness controller={controller} />)
  try {
    await waitFor(() => expect(view.container.querySelector('.cm-content')).not.toBeNull())
    const editor = EditorView.findFromDOM(view.container.querySelector('.cm-content')!)!
    act(() => editor.dispatch({ selection: { anchor: original.indexOf('Keep this paragraph.') + 5 } }))
    await command(controller, 'Bookmark Block Under Cursor')
    expect(await screen.findByRole('dialog', { name: 'Bookmark Block' })).toBeDefined()
    expect(controller.getSnapshot().source).toBe(original)
    expect(screen.getByRole('textbox', { name: 'Bookmark Title' }).getAttribute('value')).toBe('Keep this paragraph.')
    fireEvent.click(screen.getByRole('button', { name: 'Save', exact: true }))
    await waitFor(() => expect(controller.getSnapshot().bookmarks?.some(bookmark => bookmark.kind === 'block')).toBe(true))
    const bookmark = controller.getSnapshot().bookmarks!.find(bookmark => bookmark.kind === 'block')!
    if (bookmark.kind !== 'block') throw new Error('Expected a block bookmark')
    const authored = controller.getSnapshot().source
    expect(authored).toBe(original.replace('Keep this paragraph.', `Keep this paragraph. ^${bookmark.blockId}`))
    expect(files.get('Notes/Lesson.md')).toBe(original)
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
    act(() => { expect(undo(editor)).toBe(true) })
    expect(controller.getSnapshot().source).toBe(original)
    expect(await controller.openBookmark(bookmark.id)).toBe(false)
    expect(controller.getSnapshot().message).toMatch(/block.*(missing|not found)/iu)
    act(() => { expect(redo(editor)).toBe(true) })
    const moved = authored.replace('# Lesson\n', '# Lesson\n\nA newly inserted paragraph.\n')
    act(() => controller.edit(moved))
    await act(async () => {
      expect(await controller.select('Notes/Other.md'), controller.getSnapshot().message).toBe(true)
      expect(await controller.openBookmark(bookmark.id), controller.getSnapshot().message).toBe(true)
    })
    const found = findMarkdownBlock(moved, bookmark.blockId)!
    await waitFor(() => {
      const current = EditorView.findFromDOM(view.container.querySelector('.cm-content')!)!
      expect(current.state.selection.main.from).toBe(found.from)
      expect(current.state.selection.main.to).toBe(found.to)
    })
    expect(controller.getSnapshot().source.slice(controller.getSnapshot().selectionStart, controller.getSnapshot().selectionEnd)).toBe(`Keep this paragraph. ^${bookmark.blockId}`)
  } finally { view.unmount(); await controller.dispose() }
})

it('bookmarks the native Live Preview block without rewriting the rest of the note and retains exact undo', async () => {
  const { controller, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('live-preview')
  const original = controller.getSnapshot().source
  const view = render(<Harness controller={controller} />)
  try {
    await waitFor(() => expect(view.container.querySelector('.ProseMirror')).not.toBeNull(), { timeout: 5000 })
    const editor = view.container.querySelector<HTMLElement>('.ProseMirror')!
    await command(controller, 'Bookmark Block Under Cursor')
    expect(await screen.findByRole('dialog', { name: 'Bookmark Block' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Save', exact: true }))
    await waitFor(() => expect(controller.getSnapshot().bookmarks?.some(bookmark => bookmark.kind === 'block')).toBe(true))
    const bookmark = controller.getSnapshot().bookmarks!.find(bookmark => bookmark.kind === 'block')!
    if (bookmark.kind !== 'block') throw new Error('Expected a block bookmark')
    expect(controller.getSnapshot().source).toBe(original.replace('# Lesson', `# Lesson ^${bookmark.blockId}`))
    expect(view.container.querySelector('.ProseMirror')).toBe(editor)
    expect(files.get('Notes/Lesson.md')).toBe(original)
    fireEvent.keyDown(editor, { key: 'z', code: 'KeyZ', ctrlKey: true })
    await waitFor(() => expect(controller.getSnapshot().source).toBe(original))
  } finally { view.unmount(); await controller.dispose() }
}, 15_000)

it('rolls back a staged bookmark when the native cursor changes before confirmation', async () => {
  const { controller, storage } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const original = controller.getSnapshot().source
  const view = render(<Harness controller={controller} />)
  try {
    await waitFor(() => expect(view.container.querySelector('.cm-content')).not.toBeNull())
    const editor = EditorView.findFromDOM(view.container.querySelector('.cm-content')!)!
    act(() => editor.dispatch({ selection: { anchor: original.indexOf('Keep this paragraph.') } }))
    await command(controller, 'Bookmark Block Under Cursor')
    act(() => editor.dispatch({ selection: { anchor: original.length } }))
    fireEvent.click(await screen.findByRole('button', { name: 'Save', exact: true }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('could not be saved'))
    expect(controller.getSnapshot().source).toBe(original)
    expect(controller.getSnapshot().bookmarks).toEqual([])
    expect(JSON.parse(storage.getItem(`tocktutor.bookmarks.v1.${vault.id}`)!)).toEqual([])
  } finally { view.unmount(); await controller.dispose() }
})

it('does not add an ID or bookmark when bookmark storage fails', async () => {
  const owner = fixture()
  await owner.controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  owner.controller.setMode('source')
  const original = owner.controller.getSnapshot().source
  const view = render(<Harness controller={owner.controller} />)
  try {
    await waitFor(() => expect(view.container.querySelector('.cm-content')).not.toBeNull())
    const editor = EditorView.findFromDOM(view.container.querySelector('.cm-content')!)!
    act(() => editor.dispatch({ selection: { anchor: original.indexOf('Keep this paragraph.') } }))
    await command(owner.controller, 'Bookmark Block Under Cursor')
    owner.failStorage(true)
    fireEvent.click(await screen.findByRole('button', { name: 'Save', exact: true }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('could not be saved'))
    expect(owner.controller.getSnapshot().source).toBe(original)
    expect(owner.controller.getSnapshot().bookmarks).toEqual([])
  } finally { owner.failStorage(false); view.unmount(); await owner.controller.dispose() }
})

it('refuses property cleanup after the note changes while confirmation is open', async () => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const view = render(<Harness controller={controller} />)
  try {
    await waitFor(() => expect(view.container.querySelector('.cm-content')).not.toBeNull())
    await command(controller, 'Clear Note Properties')
    act(() => controller.edit(controller.getSnapshot().source + '\nAn external edit.\n'))
    const edited = controller.getSnapshot().source
    expect(screen.queryByRole('button', { name: 'Clear Properties', exact: true })).toBeNull()
    expect(controller.getSnapshot().source).toBe(edited)
  } finally { view.unmount(); await controller.dispose() }
})

