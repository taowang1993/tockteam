import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { afterEach, expect, it } from 'vitest'
import { WorkbenchRouteController, TockTutorRouteView, type WorkbenchRouteRemote } from '../src/route.tsx'
import { loadTockTutorSettings, type KeyValueStorage } from '../src/settings.ts'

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
  const files = new Map([['Notes/Lesson.md', '# Lesson\n\nBody.\n'], ['Notes/Other.md', '# Other\n'], ['Notes/Third.md', '# Third\n']])
  const drafts = new Map<string, { content: string; path: string; revision: string }>()
  const remote = { $on: () => () => {}, tocktutorWorkbench: {
    currentVault: () => ok({ displayPath: '~/Fixture', generation: 1, name: 'Fixture', vault }),
    listTree: () => ok({ complete: true, cursor: null, entries: [
      { kind: 'directory', path: 'Notes', modifiedAt: 1, revision },
      ...[...files].map(([path, content]) => ({ kind: 'document', path, revision, size: content.length })),
    ], generation: 1, scan: { entries: files.size + 1 }, truncated: false, truncationReason: null, warnings: [] }),
    createDocument: ({ path, content }: { path: string; content: string }) => { if (files.has(path)) throw new Error('An entry already exists.'); files.set(path, content); return ok({ digest, generation: 1, path, revision, status: 'created' }) },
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
    onActivateTab={(pane, path, id) => { void controller.activateTab(pane, path, id) }}
    onAddPane={() => {}} onEdit={source => controller.edit(source)} onFocusPane={id => { void controller.focusPane(id) }}
    onMode={mode => controller.setMode(mode)} onSave={() => { void controller.save() }} onSelect={path => { void controller.select(path) }}
    onMoveCanvas={() => {}} onToggleTask={() => {}} onCreateNoteInCurrentTab={path => controller.createPaletteDocument('note-current', path)} onSettingsChange={change => { controller.updateSettings(change) }}
    onOpenCommandPalette={() => controller.setCommandPaletteOpen(true)} onCloseCommandPalette={() => controller.setCommandPaletteOpen(false)}
    onFocusEditor={() => document.querySelector<HTMLElement>('.cm-content')?.focus()} />
}

async function command(controller: WorkbenchRouteController, label: string) {
  act(() => controller.setCommandPaletteOpen(true))
  await act(async () => { fireEvent.click(await screen.findByRole('option', { name: label })) })
}

it('toggles spelling assistance from the palette, retains an unsaved note, and remembers the choice when reopened', async () => {
  const { controller, makeController, files, storage } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  controller.edit('# Lesson\n\nKeep my draft.\n')
  const view = render(<Harness controller={controller} />)
  try {
    await waitFor(() => expect(view.container.querySelector('.cm-content')?.getAttribute('spellcheck')).toBe('true'))
    await command(controller, 'Toggle Spellcheck')
    await waitFor(() => expect(view.container.querySelector('.cm-content')?.getAttribute('spellcheck')).toBe('false'))
    expect(loadTockTutorSettings(storage, vault.id).spellCheck).toBe(false)
    expect(controller.getSnapshot().source).toContain('Keep my draft.')
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
    expect(files.get('Notes/Lesson.md')).toBe('# Lesson\n\nBody.\n')
  } finally { view.unmount(); await controller.dispose() }
  const reopened = makeController()
  try {
    await reopened.syncLocation('/tocktutor/Notes%2FLesson.md')
    expect(reopened.getSnapshot().settings?.spellCheck).toBe(false)
  } finally { await reopened.dispose() }
})

it('toggles readable line length across modes without altering the note, and persists separately per vault', async () => {
  const { controller, storage, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const view = render(<Harness controller={controller} />)
  try {
    expect(view.container.querySelector('.tocktutor-editor-body')?.getAttribute('data-readable-line-length')).toBe('true')
    await command(controller, 'Toggle Readable Line Length')
    expect(view.container.querySelector('.tocktutor-editor-body')?.getAttribute('data-readable-line-length')).toBe('false')
    expect(loadTockTutorSettings(storage, vault.id).readableLineLength).toBe(false)
    expect(loadTockTutorSettings(storage, `vault:${'d'.repeat(64)}`).readableLineLength).toBe(true)
    act(() => controller.setMode('reading'))
    expect(view.container.querySelector('.tocktutor-editor-body')?.getAttribute('data-readable-line-length')).toBe('false')
    await command(controller, 'Toggle Readable Line Length')
    expect(view.container.querySelector('.tocktutor-editor-body')?.getAttribute('data-readable-line-length')).toBe('true')
    expect(controller.getSnapshot().saveStatus).toBe('saved')
    expect(files.get('Notes/Lesson.md')).toBe('# Lesson\n\nBody.\n')
  } finally { view.unmount(); await controller.dispose() }
})

it('creates a note in the exact current tab after safely saving its draft, without opening a pane or another tab', async () => {
  const { controller, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.togglePinTab('pane-1', 'Notes/Lesson.md')
  controller.edit('# Lesson\n\nKeep this saved draft.\n')
  const id = controller.getSnapshot().panes[0]!.activeTabId
  const view = render(<Harness controller={controller} />)
  try {
    await command(controller, 'New Note in Current Tab')
    const dialog = await screen.findByRole('dialog', { name: 'New Note in Current Tab' })
    fireEvent.change(screen.getByLabelText('Note Path'), { target: { value: 'Notes/Created.md' } })
    await act(async () => { fireEvent.submit(dialog.querySelector('form')!) })
    await waitFor(() => expect(controller.getSnapshot().path).toBe('Notes/Created.md'))
    expect(files.get('Notes/Lesson.md')).toBe('# Lesson\n\nKeep this saved draft.\n')
    expect(files.get('Notes/Created.md')).toBe('')
    expect(controller.getSnapshot().panes).toHaveLength(1)
    expect(controller.getSnapshot().panes[0]!.tabs).toEqual([{ id, path: 'Notes/Created.md', dirty: false, mode: 'live-preview', pinned: true }])
  } finally { view.unmount(); await controller.dispose() }
})

it('focuses the previously visited valid note rather than the final displayed tab and preserves its unsaved work', async () => {
  const { controller, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  await controller.openSidebarNote({ path: 'Notes/Other.md', vault }, 'tab')
  await controller.openSidebarNote({ path: 'Notes/Third.md', vault }, 'tab')
  await controller.activateTab('pane-1', 'Notes/Lesson.md')
  controller.edit('# Lesson\n\nDo not save my draft.\n')
  const view = render(<Harness controller={controller} />)
  try {
    await command(controller, 'Focus on Last Note')
    await waitFor(() => expect(controller.getSnapshot().path).toBe('Notes/Third.md'))
    await command(controller, 'Focus on Last Note')
    await waitFor(() => expect(controller.getSnapshot().path).toBe('Notes/Lesson.md'))
    expect(controller.getSnapshot().source).toContain('Do not save my draft.')
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
    expect(files.get('Notes/Lesson.md')).toBe('# Lesson\n\nBody.\n')
  } finally { view.unmount(); await controller.dispose() }
})

it('does not claim a preference was saved when browser storage is full', async () => {
  const { controller, storage } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  storage.fail = true
  try {
    expect(controller.updateSettings({ spellCheck: false, readableLineLength: false })).toBe(false)
    expect(controller.getSnapshot().settings?.spellCheck).toBe(true)
    expect(controller.getSnapshot().message).toContain('could not be remembered')
    expect(loadTockTutorSettings(storage, vault.id).spellCheck).toBe(true)
  } finally { await controller.dispose() }
})

it.each(['failure', 'newer-edit'] as const)('does not create a current-tab note after a %s during saving', async reason => {
  const { controller, remote, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.edit('# Lesson\n\nOriginal draft.\n')
  const save = remote.tocktutorWorkbench.saveDocument
  remote.tocktutorWorkbench.saveDocument = async (...args) => {
    if (reason === 'failure') throw new Error('Save conflict')
    const result = await save(...args)
    controller.edit('# Lesson\n\nNewer draft.\n')
    return result
  }
  try {
    expect(await controller.createPaletteDocument('note-current', 'Notes/New.md')).toBe(false)
    expect(files.has('Notes/New.md')).toBe(false)
    expect(controller.getSnapshot().path).toBe('Notes/Lesson.md')
    expect(controller.getSnapshot().source).toContain(reason === 'failure' ? 'Original draft.' : 'Newer draft.')
  } finally { await controller.dispose() }
})

it.each(['creation', 'open'] as const)('leaves the original current tab untouched if its draft changes during %s', async stage => {
  const { controller, remote, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  let release!: () => void, started = false
  const gate = new Promise<void>(resolve => { release = resolve })
  const create = remote.tocktutorWorkbench.createDocument, open = remote.tocktutorWorkbench.openDocument
  if (stage === 'creation') remote.tocktutorWorkbench.createDocument = async (...args) => { const result = await create(...args); started = true; await gate; return result }
  else remote.tocktutorWorkbench.openDocument = async (...args) => { const result = await open(...args); if (args[0] === 'Notes/New.md') { started = true; await gate }; return result }
  const pending = controller.createPaletteDocument('note-current', 'Notes/New.md')
  try {
    await waitFor(() => expect(started).toBe(true))
    controller.edit('# Lesson\n\nNewer draft.\n')
    release()
    expect(await pending).toBe(false)
    expect(files.get('Notes/New.md')).toBe('')
    expect(controller.getSnapshot().path).toBe('Notes/Lesson.md')
    expect(controller.getSnapshot().source).toContain('Newer draft.')
    expect(controller.getSnapshot().panes[0]!.tabs).toHaveLength(1)
  } finally { release(); await pending; await controller.dispose() }
})

it('rejects invalid paths and collisions and fills a blank current tab without adding another', async () => {
  const { controller, files } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  try {
    expect(await controller.createPaletteDocument('note-current', '../Escape.md')).toBe(false)
    expect(await controller.createPaletteDocument('note-current', 'Notes/Lesson.md')).toBe(false)
    expect(controller.newTab()).toBe(true)
    const blankId = controller.getSnapshot().panes[0]!.activeTabId
    expect(await controller.createPaletteDocument('note-current', 'Notes/New.md')).toBe(true)
    expect(controller.getSnapshot().panes[0]!.activeTabId).toBe(blankId)
    expect(controller.getSnapshot().panes[0]!.tabs).toHaveLength(2)
    expect(files.get('Notes/New.md')).toBe('')
  } finally { await controller.dispose() }
})

it('last-note focus follows the previous pane and skips closed notes, blank tabs, and another vault', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  try {
    expect(controller.canFocusLastNote()).toBe(false)
    await controller.openSidebarNote({ path: 'Notes/Other.md', vault }, 'right')
    expect(await controller.focusLastNote()).toBe(true)
    expect(controller.getSnapshot().focusedPaneId).toBe('pane-1')
    expect(controller.getSnapshot().path).toBe('Notes/Lesson.md')
    const otherPane = controller.getSnapshot().panes.find(pane => pane.id !== 'pane-1')!
    expect(await controller.closePane(otherPane.id)).toBe(true)
    expect(controller.canFocusLastNote()).toBe(false)
    controller.newTab()
    expect(await controller.focusLastNote()).toBe(true)
    expect(controller.getSnapshot().path).toBe('Notes/Lesson.md')
    remote.tocktutorWorkbench.currentVault = () => ok({ displayPath: '~/Second', name: 'Second', generation: 2, vault: { id: `vault:${'d'.repeat(64)}`, generation: 2 } })
    await controller.reload()
    expect(controller.canFocusLastNote()).toBe(false)
    expect(await controller.focusLastNote()).toBe(false)
  } finally { await controller.dispose() }
})
