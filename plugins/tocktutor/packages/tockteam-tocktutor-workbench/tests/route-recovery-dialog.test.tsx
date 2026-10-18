import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState, useSyncExternalStore } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { TockTutorRouteView, WorkbenchRouteController, type WorkbenchRouteRemote, type WorkbenchRouteSnapshot } from '../src/route.tsx'

const snapshot: WorkbenchRouteSnapshot = {
  dispatchDialog: null, documentKind: 'markdown', entries: [], focusedPaneId: 'main', message: '',
  mode: 'reading', panes: [{ activePath: 'Note.md', id: 'main', tabs: [] }], path: 'Note.md', phase: 'ready',
  revision: `file:${'a'.repeat(64)}`, saveStatus: 'saved', searchOpen: false, searchQuery: '',
  source: '# Current note\n', vault: { generation: 1, id: `vault:${'a'.repeat(64)}` }, warnings: [],
}

afterEach(cleanup)

it('opens File Recovery from Workspace as a modal without replacing the right sidebar', async () => {
  const onPanePanel = vi.fn()
  function Harness() {
    const [recoveryOpen, setRecoveryOpen] = useState(false)
    return <TockTutorRouteView
      onActivateTab={() => {}} onAddPane={() => {}} onEdit={() => {}} onFocusPane={() => {}}
      onMode={() => {}} onMoveCanvas={() => {}} onSave={() => {}} onSelect={() => {}} onToggleTask={() => {}}
      onOpenRecovery={() => { setRecoveryOpen(true) }} onCloseRecovery={() => { setRecoveryOpen(false) }}
      onPanePanel={onPanePanel} panePanel="outline" snapshot={{ ...snapshot, recoveryOpen }}
    />
  }
  render(<Harness />)
  const workspace = screen.getByRole('button', { name: 'Workspace', exact: true })
  workspace.focus()
  fireEvent.pointerDown(workspace, { button: 0, ctrlKey: false })
  fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Recovery', exact: true }), { key: 'ArrowRight' })
  fireEvent.click(await screen.findByRole('menuitem', { name: 'File Recovery', exact: true }))
  const dialog = await screen.findByRole('dialog', { name: 'File Recovery', exact: true })
  expect(dialog.getAttribute('aria-modal')).toBe('true')
  expect(within(dialog).getByRole('region', { name: 'Selected Snapshot Content' }).textContent).toContain('Select a snapshot')
  expect(onPanePanel).not.toHaveBeenCalled()
  expect(document.querySelector('[aria-label="Right Sidebar"]')?.getAttribute('data-view')).toBe('outline')
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'File Recovery' })).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(workspace))
})

it('opens File Recovery from Command Palette and returns focus to its stable opener', async () => {
  const onPanePanel = vi.fn()
  function Harness() {
    const [recoveryOpen, setRecoveryOpen] = useState(false)
    const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)
    return <>
      <button onClick={() => { setCommandPaletteOpen(true) }} type="button">Open Commands</button>
      <TockTutorRouteView
        onActivateTab={() => {}} onAddPane={() => {}} onEdit={() => {}} onFocusPane={() => {}}
        onMode={() => {}} onMoveCanvas={() => {}} onSave={() => {}} onSelect={() => {}} onToggleTask={() => {}}
        onCloseCommandPalette={() => { setCommandPaletteOpen(false) }}
        onOpenRecovery={() => { setRecoveryOpen(true) }} onCloseRecovery={() => { setRecoveryOpen(false) }}
        onPanePanel={onPanePanel} panePanel="outline" snapshot={{ ...snapshot, commandPaletteOpen, recoveryOpen }}
      />
    </>
  }
  render(<Harness />)
  const opener = screen.getByRole('button', { name: 'Open Commands' })
  opener.focus()
  fireEvent.click(opener)
  const query = await screen.findByRole('combobox', { name: 'Search Commands' })
  fireEvent.change(query, { target: { value: 'File Recovery' } })
  fireEvent.click(await screen.findByRole('option', { name: 'File Recovery', exact: true }))
  const dialog = await screen.findByRole('dialog', { name: 'File Recovery', exact: true })
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Command Palette', exact: true })).toBeNull())
  expect(onPanePanel).not.toHaveBeenCalled()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Close File Recovery' }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'File Recovery' })).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(opener))
})

it('never portals recovery from an inactive or pane-only view and does not steal focus when hidden', async () => {
  const onFocusEditor = vi.fn()
  const view = (active: boolean, paneOnly = false) => <TockTutorRouteView
    active={active} paneOnly={paneOnly} snapshot={{ ...snapshot, recoveryOpen: true }}
    onActivateTab={() => {}} onAddPane={() => {}} onEdit={() => {}} onFocusPane={() => {}}
    onMode={() => {}} onMoveCanvas={() => {}} onSave={() => {}} onSelect={() => {}} onToggleTask={() => {}}
    onFocusEditor={onFocusEditor}
  />
  const rendered = render(view(false))
  expect(screen.queryByRole('dialog', { name: 'File Recovery' })).toBeNull()
  rendered.rerender(view(true, true))
  expect(screen.queryByRole('dialog', { name: 'File Recovery' })).toBeNull()
  rendered.rerender(view(true))
  await screen.findByRole('dialog', { name: 'File Recovery' })
  rendered.rerender(view(false))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'File Recovery' })).toBeNull())
  // Radix restores focus after the unmount completes, not during render.
  await new Promise(resolve => { setTimeout(resolve, 20) })
  expect(onFocusEditor).not.toHaveBeenCalled()
})

it('refreshes the clicked file in the dialog without saving or replacing another pane’s draft', async () => {
  const vault = snapshot.vault!
  const revision = snapshot.revision!
  const files = new Map([['A.md', '# A\n'], ['B.md', '# B\n']])
  const listed: string[] = []
  const saved: string[] = []
  const entry = { createdAt: 1, digest: `sha256:${'b'.repeat(64)}`, id: 'b-snapshot', path: 'B.md', reason: 'save', size: 4 }
  const ok = <T,>(value: T) => Promise.resolve({ ok: true as const, value })
  const remote = { $on: () => () => {}, tocktutorWorkbench: {
    currentVault: () => ok({ displayPath: '~/Fixture', generation: 1, name: 'Fixture', vault }),
    listTree: () => ok({ complete: true, cursor: null, entries: [...files.keys()].map(path => ({ kind: 'document', path, revision, size: 4, createdAt: 1, modifiedAt: 1 })), generation: 1, scan: { entries: files.size }, truncated: false, truncationReason: null, warnings: [] }),
    openDocument: (path: string) => ok({ content: files.get(path), digest: `sha256:${'a'.repeat(64)}`, generation: 1, path, revision }),
    readDraft: () => ok({ draft: null, generation: 1 }), saveDraft: () => ok({ generation: 1 }), clearDraft: () => ok({ generation: 1 }),
    saveDocument: (request: { path: string; content: string }) => { saved.push(request.path); return ok({ generation: 1, path: request.path, revision, status: 'saved' }) },
    listTrash: () => ok({ entries: [], generation: 1 }),
    listSnapshots: (request: { path: string }) => { listed.push(request.path); return ok({ generation: 1, snapshots: [entry] }) },
    readSnapshot: () => ok({ content: '# Before B\n', generation: 1, snapshot: entry }),
  } } as unknown as WorkbenchRouteRemote
  const controller = new WorkbenchRouteController(remote, () => {})
  await controller.syncLocation('/tocktutor/A.md')
  controller.setMode('source')
  controller.edit('Dirty A')
  function Harness() {
    const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
    return <TockTutorRouteView snapshot={state} paneController={controller}
      onActivateTab={() => {}} onAddPane={() => {}} onEdit={text => { controller.edit(text) }} onFocusPane={() => {}}
      onMode={mode => { controller.setMode(mode) }} onMoveCanvas={() => {}} onSave={() => {}} onSelect={() => {}} onToggleTask={() => {}}
      onReadSnapshot={id => { void controller.readRecoverySnapshot(id) }}
    />
  }
  const rendered = render(<Harness />)
  try {
    const row = screen.getByRole('button', { name: 'B.md', exact: true })
    fireEvent.contextMenu(row)
    fireEvent.click(await screen.findByRole('menuitem', { name: 'File Recovery', exact: true }))
    const dialog = await screen.findByRole('dialog', { name: 'File Recovery', exact: true })
    expect(within(dialog).getByText('B.md', { selector: 'h3' })).toBeTruthy()
    fireEvent.click(await within(dialog).findByRole('option', { name: /Snapshot 1/u }))
    await waitFor(() => expect(within(dialog).getByLabelText('Snapshot Preview').textContent).toBe('# Before B\n'))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Refresh Recovery' }))
    await waitFor(() => expect(listed).toEqual(['B.md', 'B.md']))
    expect(controller.getRecoverySnapshot().path).toBe('B.md')
    expect(controller.getSnapshot().path).toBe('A.md')
    expect(controller.getSnapshot().source).toBe('Dirty A')
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
    expect(controller.getSnapshot().panes).toHaveLength(1)
    expect(saved).toEqual([])
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close File Recovery' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'File Recovery' })).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(row))
    expect(controller.getRecoverySnapshot().path).toBe('A.md')
  } finally {
    rendered.unmount()
    await act(async () => { await controller.dispose() })
  }
})

it('omits manual snapshot controls and never offers an overwrite of an unsaved note', () => {
  const onCaptureSnapshot = vi.fn(), onClearSnapshots = vi.fn(), onRestoreSnapshotOverwrite = vi.fn()
  const entry = { createdAt: 1, digest: `sha256:${'a'.repeat(64)}`, id: 'snapshot', path: 'Note.md', reason: 'manual', size: 9 }
  const view = (saveStatus: WorkbenchRouteSnapshot['saveStatus']) => <TockTutorRouteView
    snapshot={{ ...snapshot, recoveryOpen: true, saveStatus, snapshots: [entry], selectedSnapshot: { content: '# Before\n', generation: 1, snapshot: entry } }}
    onActivateTab={() => {}} onAddPane={() => {}} onEdit={() => {}} onFocusPane={() => {}}
    onMode={() => {}} onMoveCanvas={() => {}} onSave={() => {}} onSelect={() => {}} onToggleTask={() => {}}
    onCaptureSnapshot={onCaptureSnapshot} onClearSnapshots={onClearSnapshots} onRestoreSnapshotOverwrite={onRestoreSnapshotOverwrite}
  />
  const rendered = render(view('unsaved'))
  const dialog = screen.getByRole('dialog', { name: 'File Recovery' })
  const overwrite = within(dialog).getByRole('button', { name: 'Restore Original' })
  expect(overwrite.hasAttribute('disabled')).toBe(true)
  expect(within(dialog).getByText('Save this note before restoring the original.')).toBeTruthy()
  fireEvent.click(overwrite)
  expect(onRestoreSnapshotOverwrite).not.toHaveBeenCalled()
  expect(within(dialog).queryByRole('button', { name: 'Capture', exact: true })).toBeNull()
  expect(within(dialog).queryByRole('button', { name: 'Clear', exact: true })).toBeNull()
  expect(onCaptureSnapshot).not.toHaveBeenCalled()
  expect(onClearSnapshots).not.toHaveBeenCalled()
  rendered.rerender(view('saved'))
  expect(overwrite.hasAttribute('disabled')).toBe(false)
  fireEvent.click(overwrite)
  expect(onRestoreSnapshotOverwrite).toHaveBeenCalledExactlyOnceWith(entry.id)
})

it('opens File Recovery for a selected vault with no active note so Trash remains recoverable', () => {
  const onRestoreTrash = vi.fn()
  render(<TockTutorRouteView
    snapshot={{ ...snapshot, phase: 'empty', path: null, source: '', revision: null, saveStatus: 'saved', recoveryOpen: true,
      trash: [{ deletedAt: 1, id: 'deleted-note', kind: 'document', originalPath: 'Last Note.md', size: 4 }] }}
    onActivateTab={() => {}} onAddPane={() => {}} onEdit={() => {}} onFocusPane={() => {}}
    onMode={() => {}} onMoveCanvas={() => {}} onSave={() => {}} onSelect={() => {}} onToggleTask={() => {}}
    onRestoreTrash={onRestoreTrash}
  />)
  const dialog = screen.getByRole('dialog', { name: 'File Recovery' })
  expect(within(dialog).getByText('No File Selected')).toBeTruthy()
  expect(within(dialog).queryByRole('button', { name: 'Capture', exact: true })).toBeNull()
  expect(within(dialog).queryByRole('button', { name: 'Clear', exact: true })).toBeNull()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Restore Trash Entry 1' }))
  expect(onRestoreTrash).toHaveBeenCalledExactlyOnceWith('deleted-note')
})

it('shows recovery loading failures inside the dialog instead of an inaccessible background status', () => {
  render(<TockTutorRouteView
    snapshot={{ ...snapshot, recoveryOpen: true, message: 'Recovery data could not be loaded.' }}
    onActivateTab={() => {}} onAddPane={() => {}} onEdit={() => {}} onFocusPane={() => {}}
    onMode={() => {}} onMoveCanvas={() => {}} onSave={() => {}} onSelect={() => {}} onToggleTask={() => {}}
  />)
  const dialog = screen.getByRole('dialog', { name: 'File Recovery' })
  expect(within(dialog).getByRole('alert').textContent).toBe('Recovery data could not be loaded.')
})
