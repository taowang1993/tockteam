import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState, useSyncExternalStore } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WorkbenchRouteController, TockTutorRouteView, type TockTutorRouteViewProps, type WorkbenchRouteSnapshot, type WorkbenchRouteRemote } from '../src/route.tsx'

const vault = { generation: 1, id: `vault:${'a'.repeat(64)}` }
const path = 'Lessons/中文 #1.md'
const tabs = [path, 'Two.md', 'Three.md'].map(path => ({ dirty: false, path }))
const snapshot: WorkbenchRouteSnapshot = {
  commandPaletteOpen: true, dispatchDialog: null, documentKind: 'markdown',
  entries: [{ kind: 'directory', path: 'Lessons' }, ...tabs.map(({ path }) => ({ kind: 'document' as const, path }))],
  focusedPaneId: 'main', message: '', mode: 'source', panes: [{ activePath: path, id: 'main', tabs }],
  path, phase: 'ready', revision: `file:${'b'.repeat(64)}`, saveStatus: 'saved',
  searchOpen: false, searchQuery: '', source: '# Lesson\n', vault, warnings: [],
}

afterEach(cleanup)

function view(state: WorkbenchRouteSnapshot, props: Partial<TockTutorRouteViewProps> = {}) {
  return <TockTutorRouteView snapshot={state} onActivateTab={() => {}} onAddPane={() => {}}
    onEdit={() => {}} onFocusPane={() => {}} onMode={() => {}} onMoveCanvas={() => {}}
    onSave={() => {}} onSelect={() => {}} onToggleTask={() => {}} {...props} />
}

function mount(overrides: Partial<WorkbenchRouteSnapshot> = {}, props: Partial<TockTutorRouteViewProps> = {}) {
  function Harness() {
    const [open, setOpen] = useState(true)
    return view({ ...snapshot, ...overrides, commandPaletteOpen: open }, {
      ...props, onCloseCommandPalette: () => { setOpen(false); props.onCloseCommandPalette?.() },
    })
  }
  return render(<Harness />)
}

async function command(label: string) {
  fireEvent.change(screen.getByRole('combobox', { name: 'Search Commands' }), { target: { value: label } })
  return await screen.findByRole('option', { name: label, exact: true })
}

async function select(label: string) {
  fireEvent.click(await command(label))
}

describe('existing actions in the command palette', () => {
  it('lists navigation actions alphabetically and filters them without duplicates', async () => {
    mount({}, { onCloseTab: vi.fn(), onCopyGraphPath: vi.fn(), onRevealFile: vi.fn(() => true) })
    const labels = screen.getAllByRole('option').map(option => option.textContent!)
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b)))
    expect(new Set(labels).size).toBe(labels.length)
    expect(labels).toEqual(expect.arrayContaining([
      'Close Current Tab', 'Go to Next Tab', 'Go to Previous Tab', 'Go to Last Tab',
      'Go to Tab #1', 'Go to Tab #2', 'Go to Tab #3', 'Show File Explorer',
      'Reveal Current Note in Navigation', 'Copy Relative Path', 'Toggle Left Sidebar', 'Toggle Right Sidebar',
    ]))
    await command('Copy Relative Path')
    await waitFor(() => expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual(['Copy Relative Path']))
  })

  it.each([
    ['Go to Next Tab', 0, 'Two.md'], ['Go to Next Tab', 2, path],
    ['Go to Previous Tab', 0, 'Three.md'], ['Go to Previous Tab', 1, path],
    ['Go to Last Tab', 0, 'Three.md'], ['Go to Tab #1', 2, path],
    ['Go to Tab #2', 0, 'Two.md'], ['Go to Tab #3', 0, 'Three.md'],
  ] as const)('activates %s within the focused pane (index %s)', async (label, index, target) => {
    const onActivateTab = vi.fn()
    const activePath = tabs[index]!.path
    mount({ path: activePath, focusedPaneId: 'right', panes: [
      { activePath: 'Other.md', id: 'left', tabs: [{ dirty: false, path: 'Other.md' }] },
      { activePath, id: 'right', tabs },
    ] }, { onActivateTab })
    const input = screen.getByRole('combobox', { name: 'Search Commands' })
    await command(label)
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    await waitFor(() => expect(screen.getByRole('option', { name: label, exact: true }).getAttribute('aria-selected')).toBe('true'))
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onActivateTab).toHaveBeenCalledExactlyOnceWith('right', target)
    expect(screen.queryByRole('dialog', { name: 'Command Palette' })).toBeNull()
  })

  it.each(['empty', 'linked', 'missing slot'] as const)('disables unavailable tab selection: %s', async unavailable => {
    const onActivateTab = vi.fn()
    mount({ panes: [{ activePath: unavailable === 'empty' ? null : path, id: 'main',
      tabs: unavailable === 'empty' ? [] : tabs.slice(0, 1),
      ...(unavailable === 'linked' ? { linkedView: { kind: 'outline' as const, pinned: false, sourceGroupId: 'source', sourceTabId: 'tab' } } : {}),
    }] }, { onActivateTab })
    const item = await command('Go to Tab #2')
    expect(item.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(item)
    expect(onActivateTab).not.toHaveBeenCalled()
  })

  it('closes only the current real tab through its existing callback', async () => {
    const onCloseTab = vi.fn()
    mount({}, { onCloseTab })
    await select('Close Current Tab')
    expect(onCloseTab).toHaveBeenCalledExactlyOnceWith('main', path)
  })

  it('copies the exact vault-relative Unicode path', async () => {
    const onCopyGraphPath = vi.fn()
    mount({}, { onCopyGraphPath })
    await select('Copy Relative Path')
    expect(onCopyGraphPath).toHaveBeenCalledExactlyOnceWith(path)
  })

  it.each(['Close Current Tab', 'Copy Relative Path', 'Reveal Current Note in Navigation'])('disables %s without its owner callback', async label => {
    mount()
    expect((await command(label)).getAttribute('aria-disabled')).toBe('true')
  })

  it('opens Files and reveals the current row without selecting a different note', async () => {
    const onSelect = vi.fn(), onRevealFile = vi.fn(() => true)
    mount({}, { onSelect, onRevealFile })
    await select('Reveal Current Note in Navigation')
    const row = await screen.findByRole('button', { name: path, exact: true })
    await waitFor(() => expect(document.activeElement).toBe(row))
    expect(onRevealFile).toHaveBeenCalledOnce()
    expect(onSelect).not.toHaveBeenCalled()
    expect(screen.getByRole('navigation', { name: 'Vault Notes' })).toBeTruthy()
  })

  it('shows the file explorer from the search sidebar', async () => {
    mount({ searchOpen: true, searchPresentation: 'sidebar', searchQuery: 'lesson' })
    await select('Show File Explorer')
    expect(screen.getByRole('navigation', { name: 'Vault Notes' })).toBeTruthy()
    expect(screen.queryByRole('complementary', { name: 'Vault Search' })).toBeNull()
  })

  it('toggles the left sidebar without replacing its remembered view', async () => {
    mount()
    await select('Toggle Left Sidebar')
    expect(screen.getByRole('button', { name: 'Toggle Files Sidebar' }).getAttribute('aria-expanded')).toBe('false')
  })

  it('opens the existing right sidebar rather than a new panel', async () => {
    mount()
    await select('Toggle Right Sidebar')
    expect(screen.getByRole('button', { name: 'Toggle Right Sidebar' }).getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByLabelText('Right Sidebar').getAttribute('data-view')).toBe('assistant')
  })

  it.each([
    ['Add Property', 'Add Property'], ['Rename Note…', 'Rename Note'],
    ['Move Note…', 'Move Note'], ['Bookmark Note…', 'Bookmark Note'],
  ])('hands keyboard focus to the existing %s dialog', async (label, title) => {
    const onSetProperty = vi.fn(() => false), onRenameTitle = vi.fn(async () => false)
    const onMoveNote = vi.fn(async () => false), onAddBookmark = vi.fn(() => false)
    mount({}, { onSetProperty, onRenameTitle, onMoveNote, onAddBookmark })
    const item = await command(label)
    item.focus()
    fireEvent.keyDown(item, { key: 'Enter' })
    const dialog = await screen.findByRole('dialog', { name: title, exact: true })
    const input = label === 'Bookmark Note…' ? within(dialog).getByRole('textbox', { name: 'Bookmark Title' }) : within(dialog).getAllByRole('textbox')[0]!
    await waitFor(() => expect(document.activeElement).toBe(input))
    expect(screen.queryByRole('dialog', { name: 'Command Palette' })).toBeNull()
    fireEvent.change(input, { target: { value: 'Changed' } })
    fireEvent.submit(input.closest('form')!)
    await screen.findByRole('alert')
    expect((input as HTMLInputElement).value).toBe('Changed')
  })

  it('edits an existing bookmark instead of creating a duplicate', async () => {
    const onEditBookmark = vi.fn(() => true), onAddBookmark = vi.fn(() => true)
    mount({ bookmarks: [{ id: 'saved', kind: 'note', path, title: 'Saved' }] }, { onEditBookmark, onAddBookmark })
    await select('Edit Bookmark…')
    const input = within(screen.getByRole('dialog', { name: 'Edit Bookmark' })).getByRole('textbox', { name: 'Bookmark Title' })
    fireEvent.change(input, { target: { value: 'Edited' } })
    fireEvent.submit(input.closest('form')!)
    await waitFor(() => expect(onEditBookmark).toHaveBeenCalledExactlyOnceWith('saved', 'Edited', null))
    expect(onAddBookmark).not.toHaveBeenCalled()
  })

  it('opens Merge review without preparing or applying a merge on selection', async () => {
    const onPrepareNoteMerge = vi.fn()
    mount({}, { onPrepareNoteMerge })
    await select('Merge Entire Note With…')
    expect(await screen.findByRole('dialog', { name: 'Merge Entire Note With', exact: true })).toBeTruthy()
    expect(onPrepareNoteMerge).not.toHaveBeenCalled()
  })

  it('moves the current note to recoverable trash through the existing callback', async () => {
    const onTrashCurrent = vi.fn()
    mount({}, { onTrashCurrent })
    await select('Move Note to Trash')
    expect(onTrashCurrent).toHaveBeenCalledOnce()
  })

  it.each([
    ['Copy Absolute Path', 'copy-absolute'], ['Open in Default App', 'open-default'], ['Reveal in Finder', 'reveal'],
  ] as const)('uses the published Desktop contribution for %s', async (label, action) => {
    const run = vi.fn()
    mount({}, { nativeNoteActions: { activePath: path, disabled: false, message: 'Ready.', run, vault } })
    await select(label)
    expect(run).toHaveBeenCalledExactlyOnceWith(action)
  })

  it.each(['missing', 'busy', 'wrong path', 'wrong vault', 'wrong generation', 'unavailable document'] as const)('does not invoke Desktop actions with %s', async unavailable => {
    const run = vi.fn()
    mount(unavailable === 'unavailable document' ? { documentUnavailable: true } : {}, { nativeNoteActions: unavailable === 'missing' ? null : {
      activePath: unavailable === 'wrong path' ? 'Other.md' : path,
      disabled: unavailable === 'busy', message: 'Ready.', run,
      vault: unavailable === 'wrong vault' ? { ...vault, id: `vault:${'c'.repeat(64)}` } : unavailable === 'wrong generation' ? { ...vault, generation: 2 } : vault,
    } })
    for (const label of ['Copy Absolute Path', 'Open in Default App', 'Reveal in Finder']) {
      const item = await command(label)
      expect(item.getAttribute('aria-disabled')).toBe('true')
      fireEvent.click(item)
    }
    expect(run).not.toHaveBeenCalled()
  })

  it('routes optional shared controls to their actual owners and keeps missing owners disabled', async () => {
    const settings = vi.fn(), zoom = vi.fn()
    mount({}, { sharedCommands: [{ handoff: true, label: 'Open Settings', run: settings }, { label: 'Zoom In', run: zoom }, { label: 'Close Window', run: undefined }] })
    expect(screen.getByRole('option', { name: 'Close Window', exact: true }).getAttribute('aria-disabled')).toBe('true')
    await select('Open Settings')
    expect(settings).toHaveBeenCalledOnce()
    cleanup()
    mount({}, { sharedCommands: [{ label: 'Zoom In', run: zoom }] })
    await select('Zoom In')
    expect(zoom).toHaveBeenCalledOnce()
  })

  it('opens the existing Vault Switcher without creating or changing a vault', async () => {
    const create = vi.fn()
    mount({}, { onCreateManagedVault: create })
    await select('Manage Vaults')
    expect(await screen.findByRole('dialog', { name: 'Vault Switcher' })).toBeTruthy()
    expect(create).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Close', exact: true }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Vault Switcher' })).toBeNull())
  })

  it('keeps all 91 commands discoverable, including the 30 original entries', () => {
    mount()
    const labels = screen.getAllByRole('option').map(item => item.textContent)
    expect(labels).toHaveLength(91)
    expect(new Set(labels).size).toBe(91)
    expect(labels).toEqual(expect.arrayContaining(['New Note', 'Search Notes', 'Bold Text', 'Go Back', 'Graph View', 'Copy Absolute Path', 'Open Sandbox Vault', 'Go to Tab #3', 'New Folder', 'New Canvas', 'New Tab', 'Open Help', 'Show Release Notes', 'Clear Note Properties']))
  })

  it('hands Find to the note-local strip without restoring focus to the old opener', async () => {
    mount()
    await select('Find in Current Note…')
    const input = await screen.findByRole('searchbox', { name: 'Find in Note' })
    await waitFor(() => expect(document.activeElement).toBe(input))
    fireEvent.change(input, { target: { value: 'Lesson' } })
    await waitFor(() => expect(screen.getByRole('search', { name: 'Find in Note' }).textContent).toContain('1 / 1'))
  })

  it.each(['Add Property', 'Rename Note…', 'Move Note…', 'Merge Entire Note With…', 'Find in Current Note…'])('disables %s for an unavailable document', async label => {
    mount({ documentUnavailable: true }, { onSetProperty: () => true, onRenameTitle: async () => true, onMoveNote: () => true, onPrepareNoteMerge: vi.fn() })
    const item = await command(label)
    expect(item.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(item)
    expect(screen.getByRole('dialog', { name: 'Command Palette' })).toBeTruthy()
  })

  it.each(['path', 'vault', 'pane'] as const)('closes a pending note dialog when its %s owner changes', async change => {
    const onRenameTitle = vi.fn(async () => true)
    const mounted = render(view(snapshot, { onRenameTitle }))
    await select('Rename Note…')
    await screen.findByRole('dialog', { name: 'Rename Note' })
    const next = { ...snapshot, commandPaletteOpen: false,
      ...(change === 'path' ? { path: 'Two.md' } : change === 'vault' ? { vault: { ...vault, generation: 2 } } : { focusedPaneId: 'other' }),
    }
    mounted.rerender(view(next, { onRenameTitle }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Rename Note' })).toBeNull())
    expect(onRenameTitle).not.toHaveBeenCalled()
  })
})

function controllerFixture() {
  const revision = `file:${'b'.repeat(64)}`
  const files = new Map([[path, '# Lesson\n'], ['Two.md', '# Two\n'], ['Three.md', '# Three\n']])
  let activeVault = vault
  const values = new Map<string, string>()
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) }, removeItem: (key: string) => { values.delete(key) } }
  const ok = <T,>(value: T) => Promise.resolve({ ok: true as const, value })
  const remote = { $on: () => () => {}, tocktutorWorkbench: {
    currentVault: () => ok({ displayPath: '~/Fixture', generation: activeVault.generation, name: 'Fixture', vault: activeVault }),
    listTree: () => ok({ complete: true, cursor: null, entries: [...files.keys()].map(path => ({ kind: 'document', path, revision, size: files.get(path)!.length, createdAt: 1, modifiedAt: 1 })), generation: activeVault.generation, scan: { entries: files.size }, truncated: false, truncationReason: null, warnings: [] }),
    openDocument: (path: string) => ok({ content: files.get(path), digest: `sha256:${'a'.repeat(64)}`, generation: activeVault.generation, path, revision }),
    readDraft: () => ok({ draft: null, generation: activeVault.generation }),
    saveDraft: () => ok({ generation: activeVault.generation }), clearDraft: () => ok({ generation: activeVault.generation }),
    saveDocument: (request: { path: string; content: string }) => { files.set(request.path, request.content); return ok({ generation: activeVault.generation, path: request.path, revision, status: 'saved' }) },
    createDocument: (request: { path: string; content: string }) => { files.set(request.path, request.content); return ok({ generation: activeVault.generation, path: request.path, revision, status: 'created' }) },
    duplicateDocument: (request: { fromPath: string; toPath: string }) => { files.set(request.toPath, files.get(request.fromPath)!); return ok({ fromPath: request.fromPath, path: request.toPath, generation: activeVault.generation, revision, status: 'duplicated' }) },
    openSandboxVault: () => { activeVault = { generation: 2, id: `vault:${'c'.repeat(64)}` }; return ok(activeVault) },
    links: ({ path }: { path: string }) => ok({ generation: activeVault.generation, path, backlinkDetails: [], backlinks: [], outgoing: [], outgoingDetails: [], unlinkedMentions: [], complete: true, truncated: false, warnings: [] }),
    outline: ({ path }: { path: string }) => ok({ generation: activeVault.generation, path, headings: [] }),
    graph: ({ path }: { path: string }) => ok({ generation: activeVault.generation, path, nodes: [{ path, depth: 0 }], edges: [], orphans: [], missing: [], complete: true, truncated: false, warnings: [] }),
  } } as unknown as WorkbenchRouteRemote
  const controller = new WorkbenchRouteController(remote, () => {}, () => new Date('2026-10-05T12:00:00'), storage)
  function Harness() {
    const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
    return view(state, { paneController: controller, onCloseCommandPalette: () => controller.setCommandPaletteOpen(false),
      onActivateTab: (id, path) => { void controller.activateTab(id, path) }, onCloseTab: (id, path) => { void controller.closeTab(id, path) },
      onFocusPane: id => { void controller.focusPane(id) }, onEdit: text => controller.edit(text), onMode: mode => controller.setMode(mode),
      onSetProperty: (key, value) => controller.setProperty(key, value), onNewBase: folder => { void controller.createBase(folder) },
    })
  }
  return { files, controller, Harness }
}

it('opens Find in the focused real child editor, not the root or its sibling', async () => {
  const { controller, Harness } = controllerFixture()
  await controller.syncLocation(`/tocktutor/${encodeURIComponent(path)}`)
  const first = controller.getSnapshot().focusedPaneId
  await controller.splitPane(first, 'horizontal')
  await controller.select('Two.md')
  controller.setMode('source')
  controller.setCommandPaletteOpen(true)
  const mounted = render(<Harness />)
  try {
    await select('Find in Current Note…')
    const strip = await screen.findByRole('search', { name: 'Find in Note' })
    expect(strip.closest('[data-pane-id]')?.getAttribute('data-pane-id')).toBe(controller.getSnapshot().focusedPaneId)
    const input = within(strip).getByRole('searchbox')
    await waitFor(() => expect(document.activeElement).toBe(input))
    fireEvent.change(input, { target: { value: 'Two' } })
    await waitFor(() => expect(strip.textContent).toContain('1 / 1'))
    expect(screen.getAllByRole('search', { name: 'Find in Note' })).toHaveLength(1)
  } finally { mounted.unmount(); await controller.dispose() }
})

it.each([
  ['New Base', 'Untitled.base'], ['Open Today\'s Daily Note', 'Journals/2026-10-05.md'],
  ['Duplicate Current Note', 'Lessons/中文 #1 Copy.md'],
])('runs the existing %s controller workflow and opens its resulting file', async (label, createdPath) => {
  const { controller, files, Harness } = controllerFixture()
  await controller.syncLocation(`/tocktutor/${encodeURIComponent(path)}`)
  controller.setMode('source')
  controller.edit('# Saved Before Action\n')
  controller.setCommandPaletteOpen(true)
  const mounted = render(<Harness />)
  try {
    await select(label)
    await waitFor(() => expect(controller.getSnapshot().path).toBe(createdPath))
    expect(files.has(createdPath)).toBe(true)
    expect(files.get(path)).toBe('# Saved Before Action\n')
    if (label === 'Duplicate Current Note') expect(files.get(createdPath)).toBe('# Saved Before Action\n')
  } finally { mounted.unmount(); await controller.dispose() }
})

it('saves all drafts before opening the existing sandbox vault', async () => {
  const { controller, files, Harness } = controllerFixture()
  await controller.syncLocation(`/tocktutor/${encodeURIComponent(path)}`)
  controller.setMode('source'); controller.edit('# Preserve Before Switching\n'); controller.setCommandPaletteOpen(true)
  const mounted = render(<Harness />)
  try {
    await select('Open Sandbox Vault')
    await waitFor(() => expect(controller.getSnapshot().vault?.generation).toBe(2))
    expect(files.get(path)).toBe('# Preserve Before Switching\n')
  } finally { mounted.unmount(); await controller.dispose() }
})

it.each([
  ['Open Backlinks for Current Note', 'backlinks'], ['Open Outgoing Links for Current Note', 'outgoing-links'],
  ['Open Outline for Current Note', 'outline'], ['Open Local Graph', 'graph'],
] as const)('opens the existing note-bound %s view', async (label, kind) => {
  const { controller, Harness } = controllerFixture()
  await controller.syncLocation(`/tocktutor/${encodeURIComponent(path)}`)
  const source = controller.getSnapshot().focusedPaneId
  controller.setCommandPaletteOpen(true)
  const mounted = render(<Harness />)
  try {
    await select(label)
    await waitFor(() => expect(controller.getSnapshot().panes.some(pane => pane.linkedView?.kind === kind)).toBe(true))
    const linked = controller.getSnapshot().panes.find(pane => pane.linkedView?.kind === kind)!
    expect(linked.linkedView?.sourceGroupId).toBe(source)
    expect(linked.activePath).toBe(path)
  } finally { mounted.unmount(); await controller.dispose() }
})
