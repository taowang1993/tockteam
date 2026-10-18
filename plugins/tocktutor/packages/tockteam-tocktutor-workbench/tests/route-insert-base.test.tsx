import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { EditorView } from '@codemirror/view'
import { undo } from '@codemirror/commands'
import { useSyncExternalStore } from 'react'
import { afterEach, expect, it } from 'vitest'
import { WorkbenchRouteController, TockTutorRouteView, type WorkbenchRouteRemote } from '../src/route.tsx'

const vault = { id: `vault:${'b'.repeat(64)}`, generation: 1 }
const revision = `file:${'c'.repeat(64)}`
const digest = `sha256:${'c'.repeat(64)}`
const path = 'Notes/Lesson.md'
const original = 'one\ntwo\nsix'
const ok = <T,>(value: T) => Promise.resolve({ ok: true as const, value })
afterEach(cleanup)

function fixture() {
  const files = new Map([[path, original], ['Notes/Other.md', '# Other\n']])
  const remote = { $on: () => () => {}, tocktutorWorkbench: {
    currentVault: () => ok({ displayPath: '~/Fixture', generation: 1, name: 'Fixture', vault }),
    listTree: () => ok({ complete: true, cursor: null, entries: [{ kind: 'directory', path: 'Notes', modifiedAt: 1, revision }, ...[...files].map(([path, content]) => ({ kind: 'document', path, revision, size: content.length }))], generation: 1, scan: { entries: files.size + 1 }, truncated: false, truncationReason: null, warnings: [] }),
    createDocument: ({ path, content }: { path: string; content: string }) => { files.set(path, content); return ok({ digest, generation: 1, path, revision, status: 'created' }) },
    openDocument: (path: string) => ok({ content: files.get(path), digest, generation: 1, path, revision }),
    saveDocument: ({ path, content }: { path: string; content: string }) => { files.set(path, content); return ok({ digest, generation: 1, path, revision, status: 'saved' }) },
    readDraft: () => ok({ draft: null, generation: 1 }),
    saveDraft: () => ok({ generation: 1 }), clearDraft: () => ok({ generation: 1 }),
    outline: ({ path }: { path: string }) => ok({ generation: 1, path, headings: [] }),
    links: ({ path }: { path: string }) => ok({ generation: 1, path, backlinkDetails: [], backlinks: [], outgoing: [], complete: true, truncated: false, warnings: [] }),
  } } as unknown as WorkbenchRouteRemote
  const values = new Map<string, string>()
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) }, removeItem: (key: string) => { values.delete(key) } }
  const controller = new WorkbenchRouteController(remote, () => {}, () => new Date(1), storage)
  function Harness() {
    const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
    return <TockTutorRouteView snapshot={snapshot} paneController={controller}
      onActivateTab={(pane, path, id) => { void controller.activateTab(pane, path, id) }} onAddPane={() => {}}
      onEdit={source => controller.edit(source)} onFocusPane={id => { void controller.focusPane(id) }} onMode={mode => controller.setMode(mode)}
      onSave={() => { void controller.save() }} onSelect={path => { void controller.select(path) }} onMoveCanvas={() => {}} onToggleTask={() => {}}
      onOpenCommandPalette={() => controller.setCommandPaletteOpen(true)} onCloseCommandPalette={() => controller.setCommandPaletteOpen(false)}
      onFocusEditor={() => document.querySelector<HTMLElement>('.cm-content')?.focus()} />
  }
  return { controller, files, remote, Harness }
}

async function command(controller: WorkbenchRouteController) {
  act(() => controller.setCommandPaletteOpen(true))
  fireEvent.change(await screen.findByRole('combobox', { name: 'Search Commands' }), { target: { value: 'Insert New Base' } })
  await act(async () => { fireEvent.click(await screen.findByRole('option', { name: 'Insert New Base', exact: true })) })
}

it('creates a separate Base and embeds it without saving or replacing the originating editor, and text undo retains the Base', async () => {
  const { controller, files, Harness } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  const draft = `${original}\nKeep this draft.`
  controller.edit(draft)
  const mounted = render(<Harness />)
  try {
    await waitFor(() => expect(mounted.container.querySelector('.cm-content')).not.toBeNull(), { timeout: 5000 })
    const editor = EditorView.findFromDOM(mounted.container.querySelector('.cm-content')!)!
    const tabs = controller.getSnapshot().panes[0]!.tabs.map(tab => tab.id)
    act(() => editor.dispatch({ selection: { anchor: editor.state.doc.length } }))
    await command(controller)
    await waitFor(() => expect(controller.getSnapshot().source).toBe(`${draft}\n![[Untitled.base]]\n`))
    expect(files.get('Untitled.base')).toBe('views:\n  - type: table\n    name: Table\n')
    expect(files.get(path)).toBe(original)
    expect(controller.getSnapshot().path).toBe(path)
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
    expect(controller.getSnapshot().panes[0]!.tabs.map(tab => tab.id)).toEqual(tabs)
    expect(EditorView.findFromDOM(mounted.container.querySelector('.cm-content')!)).toBe(editor)
    act(() => { expect(undo(editor)).toBe(true) })
    expect(controller.getSnapshot().source).toBe(draft)
    expect(files.has('Untitled.base')).toBe(true)
  } finally { mounted.unmount(); await controller.dispose() }
})

it.each(['selection', 'mode'] as const)('retains the created Base but refuses a delayed embed after its %s changes', async changed => {
  const { controller, files, remote, Harness } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('source')
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const create = remote.tocktutorWorkbench.createDocument
  remote.tocktutorWorkbench.createDocument = async request => { await gate; return await create(request) }
  const mounted = render(<Harness />)
  try {
    await waitFor(() => expect(mounted.container.querySelector('.cm-content')).not.toBeNull())
    const editor = EditorView.findFromDOM(mounted.container.querySelector('.cm-content')!)!
    act(() => editor.dispatch({ selection: { anchor: editor.state.doc.length } }))
    await command(controller)
    act(() => { if (changed === 'selection') editor.dispatch({ selection: { anchor: 0 } }); else controller.setMode('reading') })
    await act(async () => { release() })
    await waitFor(() => expect(controller.getSnapshot().message).toMatch(/created.*(unchanged|untouched)/u))
    expect(controller.getSnapshot().source).toBe(original)
    expect(controller.getSnapshot().path).toBe(path)
    expect(files.get(path)).toBe(original)
    expect(files.has('Untitled.base')).toBe(true)
  } finally { mounted.unmount(); await controller.dispose() }
})

it('inserts a block embed in the native Live Preview editor and keeps its text history', async () => {
  const { controller, files, Harness } = fixture()
  await controller.syncLocation('/tocktutor/Notes%2FLesson.md')
  controller.setMode('live-preview')
  const mounted = render(<Harness />)
  try {
    await waitFor(() => expect(mounted.container.querySelector('.ProseMirror')).not.toBeNull(), { timeout: 5000 })
    const editor = mounted.container.querySelector<HTMLElement>('.ProseMirror')!
    fireEvent.focus(editor)
    await command(controller)
    await waitFor(() => expect(controller.getSnapshot().source).toContain('![[Untitled.base]]'))
    expect(controller.getSnapshot().path).toBe(path)
    expect(files.get(path)).toBe(original)
    expect(mounted.container.querySelector('.ProseMirror')).toBe(editor)
    expect(controller.getSnapshot().source.replace(/!\[\[Untitled\.base\]\]/u, '').replace(/\s+/gu, ' ').trim()).toBe(original.replace(/\s+/gu, ' '))
    const inserted = controller.getSnapshot().source
    fireEvent.keyDown(editor, { key: 'z', code: 'KeyZ', ctrlKey: true })
    await waitFor(() => expect(controller.getSnapshot().source).toBe(original))
    expect(files.has('Untitled.base')).toBe(true)
    fireEvent.keyDown(editor, { key: 'z', code: 'KeyZ', ctrlKey: true, shiftKey: true })
    await waitFor(() => expect(controller.getSnapshot().source).toBe(inserted))
    expect(files.get(path)).toBe(original)
  } finally { mounted.unmount(); await controller.dispose() }
})
