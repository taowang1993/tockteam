import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { TockTutorPaletteOwnerProps } from '@tockteam/desktop/client'
import { TOCKTUTOR_PALETTE_COMMANDS_SLOT } from '../src/native-actions.ts'
import { TockTutorRoute, TockTutorRouteView, WorkbenchRouteController, type WorkbenchRouteRemote } from '../src/route.tsx'

const vault = { id: `vault:${'e'.repeat(64)}`, generation: 1 }
const revision = `file:${'a'.repeat(64)}`
const ok = <T,>(value: T) => Promise.resolve({ ok: true as const, value })
afterEach(cleanup)

function fixture() {
  const files = new Map([['One.md', '# One\n'], ['Two.md', '# Two\n']])
  const values = new Map<string, string>()
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) }, removeItem: (key: string) => { values.delete(key) } }
  const remote = { $on: () => () => {}, tocktutorWorkbench: {
    currentVault: () => ok({ displayPath: '~/Fixture', generation: 1, name: 'Fixture', vault }),
    listTree: () => ok({ complete: true, cursor: null, entries: [...files.keys()].map(path => ({ kind: 'document', path, revision, size: 10 })), generation: 1, scan: { entries: files.size }, truncated: false, truncationReason: null, warnings: [] }),
    openDocument: (path: string) => ok({ content: files.get(path), digest: `sha256:${'a'.repeat(64)}`, generation: 1, path, revision }),
    readDraft: () => ok({ draft: null, generation: 1 }),
    saveDraft: () => ok({ generation: 1 }), clearDraft: () => ok({ generation: 1 }),
    saveDocument: ({ path, content }: { path: string; content: string }) => { files.set(path, content); return ok({ generation: 1, path, revision, status: 'saved' }) },
    createDocument: ({ path, content }: { path: string; content: string }) => { files.set(path, content); return ok({ generation: 1, path, revision, status: 'created' }) },
    outline: ({ path }: { path: string }) => ok({ generation: 1, path, headings: [] }),
    links: ({ path }: { path: string }) => ok({ generation: 1, path, backlinks: [], outgoing: [], complete: true, truncated: false, warnings: [] }),
  } } as unknown as WorkbenchRouteRemote
  const controller = new WorkbenchRouteController(remote, () => {}, () => new Date(), storage)
  return { files, remote, storage, controller }
}

it('opens and restores independent empty tabs without creating files or discarding another note draft', async () => {
  const { files, controller, remote, storage } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  expect(controller.getSnapshot().path).toBe('One.md')
  const pane = controller.getSnapshot().focusedPaneId
  controller.edit('# Unsaved One\n')
  expect(controller.newTab()).toBe(true)
  const first = controller.getSnapshot().panes[0]!.activeTabId!
  expect(controller.newTab()).toBe(true)
  const second = controller.getSnapshot().panes[0]!.activeTabId!
  expect(first).not.toBe(second)
  expect(controller.getSnapshot().path).toBeNull()
  expect(controller.getSnapshot().panes[0]!.tabs.map(tab => tab.path)).toEqual(['One.md', null, null])
  expect([...files.keys()]).toEqual(['One.md', 'Two.md'])
  expect(files.get('One.md')).toBe('# One\n')
  expect(await controller.activateTab(pane, '', first)).toBe(true)
  expect(controller.getSnapshot().panes[0]!.activeTabId).toBe(first)
  expect(await controller.select('Two.md')).toBe(true)
  expect(controller.getSnapshot().panes[0]!.tabs.map(tab => tab.path)).toEqual(['One.md', 'Two.md', null])
  expect(await controller.activateTab(pane, '', second)).toBe(true)
  expect(await controller.closeTab(pane, '', second)).toBe(true)
  expect(controller.getSnapshot().path).toBe('Two.md')
  expect(await controller.activateTab(pane, 'One.md')).toBe(true)
  expect(controller.getSnapshot().source).toBe('# Unsaved One\n')
  expect(controller.newTab()).toBe(true)
  const savedId = controller.getSnapshot().panes[0]!.activeTabId
  await controller.dispose()
  const restored = new WorkbenchRouteController(remote, () => {}, () => new Date(), storage)
  try {
    await restored.syncLocation('/tocktutor')
    expect(restored.getSnapshot().panes[0]!.activeTabId).toBe(savedId)
    expect(restored.getSnapshot().path).toBeNull()
    expect(restored.getSnapshot().panes[0]!.tabs.filter(tab => tab.path === null)).toHaveLength(1)
  } finally { await restored.dispose() }
})

it('the New Tab button opens a start page and Create Note fills that tab only after confirmation', async () => {
  const { files, controller } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  function Harness() {
    const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
    return <TockTutorRouteView snapshot={snapshot} paneController={controller}
      onActivateTab={(pane, path, id) => { void controller.activateTab(pane, path, id) }}
      onCloseTab={(pane, path, id) => { void controller.closeTab(pane, path, id) }}
      onAddPane={() => {}} onNewTab={() => { controller.newTab() }}
      onNewNote={() => { void controller.handleDispatch({ action: 'new', kind: 'quick-action', operationId: 'create-from-blank' }) }}
      onSubmitDispatch={draft => { void controller.submitDispatchDialog(draft) }}
      onCancelDispatch={() => controller.cancelDispatchDialog()}
      onOpenSearch={() => controller.openSearch('')}
      onEdit={source => controller.edit(source)} onFocusPane={id => { void controller.focusPane(id) }}
      onMode={mode => controller.setMode(mode)} onSave={() => { void controller.save() }}
      onSelect={path => { void controller.select(path) }} onMoveCanvas={() => {}} onToggleTask={() => {}} />
  }
  const view = render(<Harness />)
  try {
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'New Tab', exact: true })) })
    const blankId = controller.getSnapshot().panes[0]!.activeTabId
    expect(screen.getByRole('tab', { name: 'New Tab', exact: true }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('heading', { name: 'No File Is Open' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Open Note', exact: true })).toBeTruthy()
    expect([...files.keys()]).toEqual(['One.md', 'Two.md'])
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Create Note', exact: true })) })
    const dialog = await screen.findByRole('dialog', { name: 'New Note', exact: true })
    const input = within(dialog).getByRole('textbox', { name: 'New Note Path' })
    await waitFor(() => expect(document.activeElement).toBe(input))
    expect([...files.keys()]).toEqual(['One.md', 'Two.md'])
    fireEvent.change(input, { target: { value: 'New.md' } })
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'Create', exact: true })) })
    await waitFor(() => expect(controller.getSnapshot().path).toBe('New.md'))
    expect(controller.getSnapshot().panes[0]!.tabs.map(tab => tab.path)).toEqual(['One.md', 'New.md'])
    expect(controller.getSnapshot().panes[0]!.activeTabId).toBe(blankId)
    expect(files.get('New.md')).toBe('')
  } finally { view.unmount(); await controller.dispose() }
})

it('the New Tab keyboard shortcut opens empty tabs only while TockTutor owns the active route', async () => {
  const { files, remote } = fixture()
  const navigate = () => {}
  const location = { hash: '', pathname: '/tocktutor/One.md', search: '' }
  const view = render(<TockTutorRoute remote={remote} navigate={navigate} location={location} renderSlot={() => null} />)
  await screen.findByRole('tab', { name: 'One.md', exact: true })
  await act(async () => { fireEvent.keyDown(view.container.firstElementChild!, { ctrlKey: true, key: 't' }) })
  expect(await screen.findByRole('heading', { name: 'No File Is Open' })).toBeTruthy()
  await act(async () => { fireEvent.keyDown(view.container.firstElementChild!, { ctrlKey: true, key: 't' }) })
  expect(screen.getAllByRole('tab', { name: 'New Tab', exact: true })).toHaveLength(2)
  expect([...files.keys()]).toEqual(['One.md', 'Two.md'])
  view.rerender(<TockTutorRoute active={false} remote={remote} navigate={navigate} location={location} renderSlot={() => null} />)
  await act(async () => { fireEvent.keyDown(view.container.firstElementChild!, { ctrlKey: true, key: 't' }) })
  view.rerender(<TockTutorRoute remote={remote} navigate={navigate} location={location} renderSlot={() => null} />)
  await screen.findByRole('tab', { name: 'One.md', exact: true })
  expect(screen.getAllByRole('tab', { name: 'New Tab', exact: true })).toHaveLength(2)
})

it('removes disposed shared controls without letting an old provider remove its replacement', async () => {
  const { remote } = fixture()
  const navigate = () => {}
  const newest = vi.fn()
  let publish: TockTutorPaletteOwnerProps['publishCommands'] | undefined
  const view = render(<TockTutorRoute remote={remote} navigate={navigate} location={{ hash: '', pathname: '/tocktutor/One.md', search: '' }} renderSlot={(name, owner) => {
    if (name === TOCKTUTOR_PALETTE_COMMANDS_SLOT) publish = (owner as TockTutorPaletteOwnerProps).publishCommands
    return null
  }} />)
  await screen.findByRole('tab', { name: 'One.md', exact: true })
  let stopOld!: () => void, stopNew!: () => void
  act(() => {
    stopOld = publish!('fixture', [{ label: 'Old Shared Control', run: () => {} }])
    stopNew = publish!('fixture', [{ label: 'New Shared Control', run: newest }])
  })
  act(() => { stopOld() })
  await act(async () => { fireEvent.keyDown(view.container.firstElementChild!, { ctrlKey: true, key: 'p' }) })
  expect(screen.queryByRole('option', { name: 'Old Shared Control', exact: true })).toBeNull()
  fireEvent.click(screen.getByRole('option', { name: 'New Shared Control', exact: true }))
  expect(newest).toHaveBeenCalledOnce()
  await act(async () => { fireEvent.keyDown(view.container.firstElementChild!, { ctrlKey: true, key: 'p' }) })
  act(() => { stopNew() })
  expect(screen.queryByRole('option', { name: 'New Shared Control', exact: true })).toBeNull()
})

it('opening a blank tab cancels a late document load instead of filling the new start page', async () => {
  const { remote, controller } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  const open = remote.tocktutorWorkbench.openDocument
  let finish: ((value: Awaited<ReturnType<typeof open>>) => void) | undefined
  remote.tocktutorWorkbench.openDocument = (...args) => args[0] === 'Two.md' ? new Promise(resolve => { finish = resolve }) : open(...args)
  try {
    const pending = controller.select('Two.md')
    await waitFor(() => expect(finish).toBeTruthy())
    expect(controller.newTab()).toBe(true)
    const id = controller.getSnapshot().panes[0]!.activeTabId
    finish!(await open('Two.md', vault))
    expect(await pending).toBe(false)
    expect(controller.getSnapshot().path).toBeNull()
    expect(controller.getSnapshot().panes[0]!.activeTabId).toBe(id)
  } finally { await controller.dispose() }
})


