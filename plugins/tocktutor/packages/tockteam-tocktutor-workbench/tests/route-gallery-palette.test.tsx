import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState, useSyncExternalStore } from 'react'
import { TextSelection } from '@milkdown/prose/state'
import { undo as undoProseMirror } from '@milkdown/prose/history'
import { LivePreviewEditor } from '../src/live-preview-editor.tsx'
import type { MarkdownPaletteActions } from '../src/markdown-palette.ts'
import { afterEach, expect, it } from 'vitest'
import { WorkbenchRouteController, TockTutorRouteView, type WorkbenchRouteRemote } from '../src/route.tsx'

const vault = { id: `vault:${'d'.repeat(64)}`, generation: 1 }
const revision = `file:${'c'.repeat(64)}`
const ok = <T,>(value: T) => Promise.resolve({ ok: true as const, value })
afterEach(cleanup)

function fixture(source = '# Lesson\n\n## Concept\n\nKeep this paragraph.\n') {
  const files = new Map([['Notes/Lesson.md', source], ['Notes/Other.md', '# Other\n\nEmbedded content.\n']])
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
  const controller = new WorkbenchRouteController(remote, () => {}, () => new Date(2026, 9, 7), storage)
  return { controller, files, remote, storage, failStorage: (fail: boolean) => { failStorage = fail } }
}

function Harness({ controller }: { controller: WorkbenchRouteController }) {
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  return <TockTutorRouteView snapshot={snapshot} paneController={controller}
    onActivateTab={(pane, path, id) => { void controller.activateTab(pane, path, id) }}
    onAddPane={() => {}} onEdit={source => controller.edit(source)} onFocusPane={id => { void controller.focusPane(id) }}
    onMode={mode => controller.setMode(mode)} onSave={() => { void controller.save() }} onSelect={path => { void controller.select(path) }}
    onMoveCanvas={() => {}} onToggleTask={() => {}}
    onSelectionChange={(start, end) => controller.setSourceEditorSelection(start, end)}
    onSetProperty={(key, value) => controller.setProperty(key, value)}
    onOpenBookmark={id => { void controller.openBookmark(id) }}
    onSettingsChange={change => { controller.updateSettings(change) }}
    onOpenCommandPalette={() => controller.setCommandPaletteOpen(true)} onCloseCommandPalette={() => controller.setCommandPaletteOpen(false)}
    onFocusEditor={() => document.querySelector<HTMLElement>('.cm-content, .ProseMirror')?.focus()} />
}

async function command(controller: WorkbenchRouteController, label: string) {
  act(() => controller.setCommandPaletteOpen(true))
  await act(async () => { fireEvent.click(await screen.findByRole('option', { name: label, exact: true })) })
}

it('toggles and restores per-vault document backlinks from the palette', async () => {
  const { controller, remote, storage } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('reading')
  const view = render(<Harness controller={controller} />)
  try {
    expect(controller.getSnapshot().settings?.backlinksInDocument).toBe(false)
    await command(controller, 'Toggle Backlinks in Document')
    expect(controller.getSnapshot().settings?.backlinksInDocument).toBe(true)
    expect(screen.queryByRole('dialog', { name: 'Command Palette' })).toBeNull()
    view.unmount()
    const restored = new WorkbenchRouteController(remote, () => {}, () => new Date(), storage)
    try {
      await restored.syncLocation('/tocktutor/Notes%2FLesson.md')
      expect(restored.getSnapshot().settings?.backlinksInDocument).toBe(true)
    } finally { await restored.dispose() }
  } finally { view.unmount(); await controller.dispose() }
})

it('adds a normalized tag through the existing list editor without replacing other properties or saving on cancel', async () => {
  const source = '---\naliases: ["Lesson Alias"]\ntags: ["existing"]\n---\n# Lesson\n\nKeep this paragraph.\n'
  const { controller, files } = fixture(source)
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const view = render(<Harness controller={controller} />)
  try {
    await waitFor(() => expect(view.container.querySelector('.cm-content')).toBeTruthy())
    await command(controller, 'Add Tag')
    const dialog = await screen.findByRole('dialog', { name: 'Add Tag', exact: true })
    expect(dialog.className).toContain('[--tt-border:var(--dsw-alias-border-l1)]')
    expect(dialog.className).toContain('[--tt-accent:var(--dsw-alias-brand-primary)]')
    expect(dialog.className).toContain('[&_input:focus-visible]:outline-2')
    const input = within(dialog).getByRole('textbox', { name: 'New tags Value' })
    await waitFor(() => expect(document.activeElement).toBe(input))
    fireEvent.change(input, { target: { value: '#study group' } })
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'Add tags Value' })) })
    await waitFor(() => expect(controller.getSnapshot().source).toContain('study-group'))
    expect(controller.getSnapshot().source).toContain('existing')
    expect(controller.getSnapshot().source).toContain('aliases: ["Lesson Alias"]')
    expect(controller.getSnapshot().source).toContain('# Lesson\n\nKeep this paragraph.\n')
    expect(files.get('Notes/Lesson.md')).toBe(source)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Done', exact: true }))
    await command(controller, 'Add Tag')
    const reopened = await screen.findByRole('dialog', { name: 'Add Tag', exact: true })
    fireEvent.change(within(reopened).getByRole('textbox', { name: 'New tags Value' }), { target: { value: 'unfinished' } })
    fireEvent.keyDown(reopened, { key: 'Escape' })
    expect(controller.getSnapshot().source).not.toContain('unfinished')
    await act(async () => { await controller.save() })
    expect(files.get('Notes/Lesson.md')).toContain('study-group')
  } finally { view.unmount(); await controller.dispose() }
})

it('inserts a selected local embed at the Source cursor and undoes it in one editor step', async () => {
  const { controller, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const before = controller.getSnapshot().source
  const view = render(<Harness controller={controller} />)
  try {
    await waitFor(() => expect(view.container.querySelector('.cm-content')).toBeTruthy())
    act(() => controller.jumpToLine(5))
    await waitFor(() => expect(controller.getSnapshot().selectionStart).toBe(before.indexOf('Keep')))
    const content = view.container.querySelector<HTMLElement>('.cm-content')!
    content.focus()
    await act(async () => { fireEvent.keyDown(content, { code: 'ArrowLeft', key: 'ArrowLeft' }) })
    await waitFor(() => expect(controller.getSnapshot().selectionEnd).toBe(before.indexOf('Keep')))
    await command(controller, 'Add Embed')
    const picker = await screen.findByRole('dialog', { name: 'Add Embed', exact: true })
    expect(within(picker).getByRole('combobox', { name: 'Search Notes and Files' })).toBeTruthy()
    await act(async () => { fireEvent.click(within(picker).getByRole('option', { name: 'Notes/Other.md', exact: true })) })
    await waitFor(() => expect(controller.getSnapshot().source).toBe(before.replace('Keep', '![[Notes/Other.md]]Keep')))
    expect(files.get('Notes/Lesson.md')).toBe(before)
    expect(screen.queryByRole('dialog', { name: 'Add Embed', exact: true })).toBeNull()
    const editor = view.container.querySelector<HTMLElement>('.cm-content')!
    await waitFor(() => expect(document.activeElement).toBe(editor))
    await act(async () => { fireEvent.keyDown(editor, { code: 'KeyZ', ctrlKey: true, key: 'z' }) })
    await waitFor(() => expect(controller.getSnapshot().source).toBe(before))
  } finally { view.unmount(); await controller.dispose() }
})

it('inserts a parsed Live Preview embed in native coordinates, retains heading identity, and rejects stale captures', { timeout: 15_000 }, async () => {
  const source = '---\ntags: ["existing"]\n---\n# Lesson\n\n## \n\n%%\n## Hidden\n%%\n\n## Concept\n\nKeep this paragraph.\n'
  const editorViewRef = { current: null as any }
  const paletteActionsRef = { current: null as MarkdownPaletteActions | null }
  const changes: string[] = []
  function LiveHarness() {
    const [content, setContent] = useState(source)
    const [revision, setRevision] = useState(0)
    return <LivePreviewEditor content={content} editorViewRef={editorViewRef} paletteActionsRef={paletteActionsRef} localEditRevision={revision}
      onMarkdownChange={value => { changes.push(value); setContent(value); setRevision(revision => revision + 1) }} />
  }
  const rendered = render(<LiveHarness />)
  try {
    await waitFor(() => expect(paletteActionsRef.current).toBeTruthy(), { timeout: 5_000 })
    const view = editorViewRef.current
    let paragraph = 0, heading = 0, hidden = 0
    view.state.doc.descendants((node: any, position: number) => {
      if (node.type.name === 'paragraph' && node.textContent === 'Keep this paragraph.') paragraph = position + 1
      if (node.type.name === 'heading' && node.textContent === 'Concept') heading = position + 2
      if (node.type.name === 'heading' && node.textContent === 'Hidden') hidden = position + 2
    })
    act(() => view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, hidden))))
    expect(paletteActionsRef.current!.headingAtCursor()).toBeNull()
    act(() => view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, heading))))
    expect(paletteActionsRef.current!.headingAtCursor()).toEqual({ level: 2, line: 12, text: 'Concept' })
    act(() => view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, paragraph))))
    expect(paletteActionsRef.current!.headingAtCursor()).toBeNull()
    const before = view.state.doc
    const insert = paletteActionsRef.current!.captureInsertion()!
    await act(async () => { expect(insert('![[Notes/Other.md]]')).toBe(true) })
    expect(changes.at(-1)).toContain('![[Notes/Other.md]]Keep this paragraph.')
    let parsed = false
    view.state.doc.descendants((node: any) => { if (node.type.name === 'tocktutor_inline' && node.textContent === '![[Notes/Other.md]]') parsed = true })
    expect(parsed).toBe(true)
    await act(async () => { expect(undoProseMirror(view.state, view.dispatch)).toBe(true) })
    expect(view.state.doc.eq(before)).toBe(true)
    const stale = paletteActionsRef.current!.captureInsertion()!
    await act(async () => { view.dispatch(view.state.tr.insertText('changed')) })
    const changed = view.state.doc
    expect(stale('![[Notes/Other.md]]')).toBe(false)
    expect(view.state.doc.eq(changed)).toBe(true)
    rendered.unmount()
    expect(paletteActionsRef.current).toBeNull()
    expect(stale('![[Notes/Other.md]]')).toBe(false)
  } finally { rendered.unmount() }
})

it('bookmarks the Source heading under the actual caret and restores its exact navigation target', async () => {
  const { controller, remote, storage, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const before = controller.getSnapshot().source
  const rendered = render(<Harness controller={controller} />)
  try {
    await waitFor(() => expect(rendered.container.querySelector('.cm-content')).toBeTruthy())
    act(() => controller.jumpToLine(3))
    await waitFor(() => expect(controller.getSnapshot().selectionStart).toBe(before.indexOf('## Concept')))
    await command(controller, 'Bookmark Heading Under Cursor')
    const dialog = await screen.findByRole('dialog', { name: 'Bookmark Heading', exact: true })
    expect((within(dialog).getByRole('textbox', { name: 'Bookmark Title' }) as HTMLInputElement).value).toBe('Concept')
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'Save', exact: true })) })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Bookmark Heading', exact: true })).toBeNull())
    const bookmark = controller.getSnapshot().bookmarks?.find(item => item.kind === 'heading')
    expect(bookmark).toMatchObject({ kind: 'heading', line: 3, path: 'Notes/Lesson.md', title: 'Concept' })
    expect(controller.getSnapshot().source).toBe(before)
    expect(files.get('Notes/Lesson.md')).toBe(before)
    rendered.unmount()
    const restored = new WorkbenchRouteController(remote, () => {}, () => new Date(), storage)
    try {
      await restored.syncLocation('/tocktutor/Notes%2FOther.md')
      expect(await restored.openBookmark(bookmark!.id)).toBe(true)
      expect(restored.getSnapshot().path).toBe('Notes/Lesson.md')
      expect(restored.getSnapshot().mode).toBe('source')
      expect(restored.getSnapshot().selectionRequest?.from).toBe(before.indexOf('## Concept'))
    } finally { await restored.dispose() }
  } finally { rendered.unmount(); await controller.dispose() }
})

it.each(['reading', 'canvas'] as const)('keeps write commands unavailable in %s while allowing the vault preference', async mode => {
  const { controller, files } = fixture()
  if (mode === 'canvas') files.set('Boards/Map.canvas', '{"nodes":[],"edges":[]}')
  await controller.syncLocation(mode === 'canvas' ? '/tocktutor/Boards%2FMap.canvas' : '/tocktutor/Notes%2FLesson.md')
  if (mode === 'reading') controller.setMode('reading')
  const before = controller.getSnapshot().source
  const rendered = render(<Harness controller={controller} />)
  try {
    act(() => controller.setCommandPaletteOpen(true))
    for (const label of ['Add Tag', 'Add Embed', 'Bookmark Heading Under Cursor']) {
      const option = await screen.findByRole('option', { name: label, exact: true })
      expect(option.getAttribute('aria-disabled')).toBe('true')
      fireEvent.click(option)
    }
    expect(controller.getSnapshot().source).toBe(before)
    expect(screen.getByRole('option', { name: 'Toggle Backlinks in Document', exact: true }).getAttribute('aria-disabled')).not.toBe('true')
  } finally { rendered.unmount(); await controller.dispose() }
})

it('keeps unsupported tag values untouched and denies heading bookmarks in ordinary text', async () => {
  const source = '---\ntags:\n  - {nested: value}\n---\n# Lesson\n\nBody.\n'
  const { controller } = fixture(source)
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const rendered = render(<Harness controller={controller} />)
  try {
    await waitFor(() => expect(rendered.container.querySelector('.cm-content')).toBeTruthy())
    act(() => controller.jumpToLine(7))
    act(() => controller.setCommandPaletteOpen(true))
    expect(screen.getByRole('option', { name: 'Add Tag', exact: true }).getAttribute('aria-disabled')).toBe('true')
    expect(screen.getByRole('option', { name: 'Bookmark Heading Under Cursor', exact: true }).getAttribute('aria-disabled')).toBe('true')
    expect(controller.getSnapshot().source).toBe(source)
  } finally { rendered.unmount(); await controller.dispose() }
})

it('retains the heading bookmark title after storage failure and retries without changing note bytes', async () => {
  const { controller, failStorage, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const before = controller.getSnapshot().source
  const rendered = render(<Harness controller={controller} />)
  try {
    await waitFor(() => expect(rendered.container.querySelector('.cm-content')).toBeTruthy())
    act(() => controller.jumpToLine(3))
    await command(controller, 'Bookmark Heading Under Cursor')
    const dialog = await screen.findByRole('dialog', { name: 'Bookmark Heading', exact: true })
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Bookmark Title' }), { target: { value: 'Study Concept' } })
    failStorage(true)
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'Save', exact: true })) })
    expect(await within(dialog).findByRole('alert')).toHaveProperty('textContent', 'The bookmark could not be saved.')
    expect((within(dialog).getByRole('textbox', { name: 'Bookmark Title' }) as HTMLInputElement).value).toBe('Study Concept')
    expect(controller.getSnapshot().bookmarks).toEqual([])
    failStorage(false)
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'Save', exact: true })) })
    await waitFor(() => expect(controller.getSnapshot().bookmarks?.[0]).toMatchObject({ kind: 'heading', line: 3, title: 'Study Concept' }))
    expect(files.get('Notes/Lesson.md')).toBe(before)
    expect(controller.getSnapshot().source).toBe(before)
  } finally { failStorage(false); rendered.unmount(); await controller.dispose() }
})

it.each(['Add Tag', 'Add Embed', 'Bookmark Heading Under Cursor'])('dismisses the pending %s action on navigation without touching the new note', async label => {
  const { controller, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const rendered = render(<Harness controller={controller} />)
  try {
    await waitFor(() => expect(rendered.container.querySelector('.cm-content')).toBeTruthy())
    act(() => controller.jumpToLine(3))
    await command(controller, label)
    const name = label === 'Bookmark Heading Under Cursor' ? 'Bookmark Heading' : label
    const dialog = await screen.findByRole('dialog', { name, exact: true })
    if (label === 'Add Tag') fireEvent.change(within(dialog).getByRole('textbox', { name: 'New tags Value' }), { target: { value: 'unfinished' } })
    await act(async () => { await controller.select('Notes/Other.md') })
    expect(screen.queryByRole('dialog', { name, exact: true })).toBeNull()
    expect(controller.getSnapshot().source).toBe(files.get('Notes/Other.md'))
    expect(controller.getSnapshot().bookmarks).toEqual([])
  } finally { rendered.unmount(); await controller.dispose() }
})
