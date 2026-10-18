import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { WorkbenchRouteController, TockTutorRouteView, type WorkbenchRouteRemote } from '../src/route.tsx'

const vault = { id: `vault:${'b'.repeat(64)}`, generation: 1 }
const revision = `file:${'a'.repeat(64)}`
const ok = <T,>(value: T) => Promise.resolve({ ok: true as const, value })
afterEach(cleanup)
function fixture() {
  const files = new Map([['One.md', '# One\n'], ['Two.md', '# Two\n'], ['Templates/Outline.md', '## {{title}}\n{{date}}\n'], ['Other.md', '# Not a Template\n']])
  const values = new Map<string, string>()
  let fail = false
  const storage = { getItem: (key: string) => values.get(key) ?? null, removeItem: (key: string) => { values.delete(key) }, setItem: (key: string, value: string) => { if (fail) throw new Error('Full'); values.set(key, value) } }
  const remote = { $on: () => () => {}, tocktutorWorkbench: {
    currentVault: () => ok({ displayPath: '~/Fixture', generation: 1, name: 'Fixture', vault }),
    listTree: () => ok({ complete: true, cursor: null, entries: [...files.keys()].map(path => ({ kind: 'document', path, revision, size: files.get(path)!.length })), generation: 1, scan: { entries: files.size }, truncated: false, truncationReason: null, warnings: [] }),
    openDocument: (path: string) => ok({ content: files.get(path), digest: `sha256:${'a'.repeat(64)}`, generation: 1, path, revision }),
    readDraft: () => ok({ draft: null, generation: 1 }), saveDraft: () => ok({ generation: 1 }), clearDraft: () => ok({ generation: 1 }),
    saveDocument: ({ path, content }: { path: string; content: string }) => { files.set(path, content); return ok({ generation: 1, path, revision, status: 'saved' }) },
    outline: ({ path }: { path: string }) => ok({ generation: 1, path, headings: [] }),
    links: ({ path }: { path: string }) => ok({ generation: 1, path, backlinks: [], outgoing: [], complete: true, truncated: false, warnings: [] }),
    search: ({ query }: { query: string }) => ok({ query, complete: true, cursor: null, generation: 1, matches: [], scan: { bytes: 0, documents: 0, entries: 0 }, truncated: false, truncationReason: null, warnings: [] }),
  } } as unknown as WorkbenchRouteRemote
  const controller = new WorkbenchRouteController(remote, () => {}, () => new Date(2026, 9, 5, 8, 9), storage)
  return { controller, files, remote, storage, failStorage: (value: boolean) => { fail = value } }
}

function Harness({ controller }: { controller: WorkbenchRouteController }) {
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  return <TockTutorRouteView snapshot={snapshot} paneController={controller}
    onActivateTab={(pane, path, id) => { void controller.activateTab(pane, path, id) }}
    onAddPane={() => {}} onEdit={source => controller.edit(source)} onFocusPane={id => { void controller.focusPane(id) }}
    onMode={mode => controller.setMode(mode)} onSave={() => { void controller.save() }} onSelect={path => { void controller.select(path) }}
    onMoveCanvas={() => {}} onToggleTask={() => {}}
    onInsertTemplate={(path, insert) => controller.insertTemplate(path, insert)}
    onBookmarkAllTabs={title => controller.bookmarkAllTabs(title)} onBookmarkSearch={(title, query) => controller.bookmarkSearch(title, query)}
    onOpenCommandPalette={() => controller.setCommandPaletteOpen(true)} onCloseCommandPalette={() => controller.setCommandPaletteOpen(false)}
    onFocusEditor={() => document.querySelector<HTMLElement>('.tocktutor-source-editor .cm-content')?.focus()} />
}

it('inserts an expanded configured-folder template in source or live preview without opening the template as a tab', async () => {
  const { controller, files } = fixture()
  try {
    await controller.syncLocation('/tocktutor/One.md')
    controller.setMode('source')
    controller.setSelection(6, 6)
    expect(await controller.insertTemplate('Other.md')).toBe(false)
    expect(await controller.insertTemplate('Templates/Outline.md')).toBe(true)
    expect(controller.getSnapshot().source).toBe('# One\n## One\n2026-10-05\n')
    expect(controller.getSnapshot().panes[0]!.tabs.map(tab => tab.path)).toEqual(['One.md'])
    expect(files.get('Templates/Outline.md')).toBe('## {{title}}\n{{date}}\n')
    controller.setMode('live-preview')
    const insert = vi.fn(() => true)
    expect(await controller.insertTemplate('Templates/Outline.md', insert)).toBe(true)
    expect(insert).toHaveBeenCalledWith('## One\n2026-10-05\n')
    controller.setMode('reading')
    expect(await controller.insertTemplate('Templates/Outline.md', insert)).toBe(false)
    expect(insert).toHaveBeenCalledTimes(1)
  } finally { await controller.dispose() }
})

it('late template reads cannot insert into another tab or mode', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  const open = remote.tocktutorWorkbench.openDocument
  let finish: ((value: Awaited<ReturnType<typeof open>>) => void) | undefined
  remote.tocktutorWorkbench.openDocument = (...args) => args[0] === 'Templates/Outline.md' ? new Promise(resolve => { finish = resolve }) : open(...args)
  const insert = vi.fn(() => true)
  try {
    const pending = controller.insertTemplate('Templates/Outline.md', insert)
    await waitFor(() => expect(finish).toBeTruthy())
    controller.newTab()
    finish!(await open('Templates/Outline.md', vault))
    expect(await pending).toBe(false)
    expect(insert).not.toHaveBeenCalled()
    expect(controller.getSnapshot().path).toBeNull()
    await controller.select('One.md')
    controller.setMode('source')
    finish = undefined
    const rebound = controller.insertTemplate('Templates/Outline.md', insert)
    await waitFor(() => expect(finish).toBeTruthy())
    controller.newTab()
    await controller.select('One.md')
    controller.setMode('source')
    finish!(await open('Templates/Outline.md', vault))
    expect(await rebound).toBe(false)
    expect(insert).not.toHaveBeenCalled()
  } finally { await controller.dispose() }
})

it('bookmarks all unique real file tabs as one persistent group, excluding empty and linked tabs', async () => {
  const { controller, remote, storage } = fixture()
  try {
    await controller.syncLocation('/tocktutor/One.md')
    controller.newTab()
    await controller.select('Two.md')
    controller.newTab()
    expect(controller.bookmarkAllTabs('Reading List')).toBe(true)
    const group = controller.getSnapshot().bookmarks[0]!
    expect(group.kind).toBe('group')
    if (group.kind !== 'group') throw new Error('Expected a group')
    expect(group.title).toBe('Reading List')
    expect(group.children.map(child => child.kind === 'note' ? child.path : null)).toEqual(['One.md', 'Two.md'])
    await controller.dispose()
    const restored = new WorkbenchRouteController(remote, () => {}, () => new Date(), storage)
    try { await restored.syncLocation('/tocktutor'); expect(restored.getSnapshot().bookmarks).toEqual([group]) } finally { await restored.dispose() }
  } finally { await controller.dispose() }
})

it('saved searches reopen the exact query and failed saves never publish partial groups or searches', async () => {
  const { controller, failStorage } = fixture()
  try {
    await controller.syncLocation('/tocktutor/One.md')
    controller.openSearch('tag:review path:Notes')
    expect(controller.bookmarkSearch('Review')).toBe(true)
    const bookmark = controller.getSnapshot().bookmarks[0]!
    controller.openSearch('different')
    expect(await controller.openBookmark(bookmark.id)).toBe(true)
    expect(controller.getSnapshot().searchQuery).toBe('tag:review path:Notes')
    failStorage(true)
    expect(controller.bookmarkAllTabs('Cannot Save')).toBe(false)
    expect(controller.bookmarkSearch('Cannot Save')).toBe(false)
    expect(controller.getSnapshot().bookmarks).toEqual([bookmark])
    failStorage(false)
    expect(controller.bookmarkAllTabs('')).toBe(false)
    expect(controller.bookmarkSearch('Empty Query', '')).toBe(false)
  } finally { await controller.dispose() }
})

it('the palette chooses a template and Source Editor can undo its insertion as one local change', async () => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  controller.setMode('source')
  const view = render(<Harness controller={controller} />)
  try {
    await waitFor(() => expect(view.container.querySelector('.tocktutor-source-editor .cm-content')).toBeTruthy())
    act(() => controller.setCommandPaletteOpen(true))
    await act(async () => { fireEvent.click(screen.getByRole('option', { name: 'Insert Template', exact: true })) })
    const picker = await screen.findByRole('dialog', { name: 'Insert Template', exact: true })
    expect(within(picker).queryByRole('option', { name: 'Other.md', exact: true })).toBeNull()
    await act(async () => { fireEvent.click(within(picker).getByRole('option', { name: 'Templates/Outline.md', exact: true })) })
    await waitFor(() => expect(controller.getSnapshot().source).toContain('## One\n2026-10-05\n'))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Insert Template', exact: true })).toBeNull())
    const editor = await within(await screen.findByLabelText('Markdown Source', { exact: true })).findByRole('textbox')
    await waitFor(() => expect(document.activeElement).toBe(editor))
    await act(async () => { fireEvent.keyDown(editor, { code: 'KeyZ', ctrlKey: true, key: 'z' }) })
    await waitFor(() => expect(controller.getSnapshot().source).toBe('# One\n'))
  } finally { view.unmount(); await controller.dispose() }
})

it('bulk bookmark dialogs keep their typed names after a failed save and retry using existing bookmark storage', async () => {
  const { controller, failStorage } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  controller.setCommandPaletteOpen(true)
  const view = render(<Harness controller={controller} />)
  try {
    await act(async () => { fireEvent.click(screen.getByRole('option', { name: 'Bookmark All Tabs', exact: true })) })
    const dialog = await screen.findByRole('dialog', { name: 'Bookmark All Tabs', exact: true })
    const input = within(dialog).getByRole('textbox', { name: 'Bookmark Group Name' })
    await waitFor(() => expect(document.activeElement).toBe(input))
    fireEvent.change(input, { target: { value: 'Keep This Name' } })
    failStorage(true)
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'Bookmark All Tabs', exact: true })) })
    expect(await within(dialog).findByRole('alert')).toBeTruthy()
    expect((input as HTMLInputElement).value).toBe('Keep This Name')
    expect(controller.getSnapshot().bookmarks).toHaveLength(0)
    failStorage(false)
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'Bookmark All Tabs', exact: true })) })
    await waitFor(() => expect(controller.getSnapshot().bookmarks[0]?.title).toBe('Keep This Name'))
    expect(screen.queryByRole('dialog', { name: 'Bookmark All Tabs', exact: true })).toBeNull()
  } finally { view.unmount(); await controller.dispose() }
})

