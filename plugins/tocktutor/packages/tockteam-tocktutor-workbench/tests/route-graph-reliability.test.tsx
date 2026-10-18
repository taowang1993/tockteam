import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { createVaultInspection } from '../../tockbot-note-vault/inspection.js'
import { MAX_GRAPH_PAGES } from '../src/graph.ts'
import { NoteGraphPanel } from '../src/note-graph.tsx'
import { WorkbenchRouteController, type WorkbenchRouteRemote } from '../src/route.tsx'
import type { VaultGraphResult } from '../src/types.ts'

const vault = { id: `vault:${'f'.repeat(64)}`, generation: 1 }
const revision = `file:${'a'.repeat(64)}`
const ok = <T,>(value: T) => Promise.resolve({ ok: true as const, value })
const controllers: WorkbenchRouteController[] = []
afterEach(async () => { cleanup(); await Promise.all(controllers.splice(0).map(controller => controller.dispose())) })

// Exercise the actual combined-stream inspector, not a stub which returns all
// nodes and links in one page and conceals the original regression.
function fixture(files = new Map([['One.md', '# One\n[[Two]]\n'], ['Two.md', '# Two\n']])) {
  const entries = () => [...files].map(([path, content]) => ({
    path, size: new TextEncoder().encode(content).length, createdMs: 0, modifiedMs: 0,
    ...(path.endsWith('.png') ? { kind: 'attachment' as const, mediaKind: 'image' as const } : { kind: 'document' as const }),
  })).sort((left, right) => left.path.localeCompare(right.path))
  const inspection = createVaultInspection({
    list: async () => ({ entries: entries(), cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }),
    read: async path => ({ path, content: files.get(path)! }),
  }, { maxReadBytes: 65_536, maxSearchBytes: 1_048_576, maxSearchEntries: 1_000, maxSearchFileBytes: 65_536, maxSearchResults: 1_000 })
  const values = new Map<string, string>()
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) }, removeItem: (key: string) => { values.delete(key) } }
  let listener: (event: unknown) => void = () => {}
  const remote = { $on: (_name: string, callback: (event: unknown) => void) => { listener = callback; return () => { listener = () => {} } }, tocktutorWorkbench: {
    currentVault: () => ok({ displayPath: '~/Fixture', generation: 1, name: 'Fixture', vault }),
    listTree: () => ok({ complete: true, cursor: null, entries: entries().map(entry => ({ ...entry, revision, createdAt: 0, modifiedAt: 0 })), generation: 1, scan: { entries: files.size }, truncated: false, truncationReason: null, warnings: [] }),
    openDocument: (path: string) => ok({ content: files.get(path), digest: `sha256:${'a'.repeat(64)}`, generation: 1, path, revision }),
    readDraft: () => ok({ draft: null, generation: 1 }),
    saveDraft: () => ok({ generation: 1 }), clearDraft: () => ok({ generation: 1 }),
    saveDocument: (request: { path: string; content: string }) => { files.set(request.path, request.content); return ok({ generation: 1, path: request.path, revision, status: 'saved' }) },
    outline: ({ path }: { path: string }) => ok({ generation: 1, path, headings: [] }),
    links: ({ path }: { path: string }) => ok({ generation: 1, path, backlinks: [], outgoing: [], outgoingDetails: [], backlinkDetails: [], unlinkedMentions: [], complete: true, truncated: false, warnings: [] }),
    graph: async (request: Parameters<WorkbenchRouteRemote['tocktutorWorkbench']['graph']>[0], signal = new AbortController().signal) => {
      const { expectedVault, ...args } = request
      return ok({ ...await inspection.graph(args, signal), generation: expectedVault.generation } as VaultGraphResult)
    },
  } } as unknown as WorkbenchRouteRemote
  const controller = new WorkbenchRouteController(remote, () => {}, () => new Date(), storage)
  controllers.push(controller)
  return { files, remote, controller, emit: (event: unknown) => { listener(event) } }
}

function Graph({ controller }: { controller: WorkbenchRouteController }) {
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  return <NoteGraphPanel snapshot={snapshot} onLoadGraph={mode => { void controller.loadGraph(mode) }} onSettingsChange={change => { controller.updateSettings(change) }} />
}

it('renders every link in a bounded 180-note graph even when links arrive after the node page', async () => {
  const files = new Map(Array.from({ length: 180 }, (_, index) => [
    `N${String(index).padStart(3, '0')}.md`, `# ${index}\n[[N${String((index + 1) % 180).padStart(3, '0')}]]\n`,
  ]))
  const { controller } = fixture(files)
  await controller.syncLocation('/tocktutor/N000.md')
  render(<Graph controller={controller} />)
  await act(async () => { expect(await controller.loadGraph('global')).toBe(true) })
  expect(controller.getSnapshot().graph?.nodes).toHaveLength(180)
  expect(controller.getSnapshot().graph?.complete).toBe(true)
  expect(controller.getSnapshot().graph?.edges).toHaveLength(180)
  expect(screen.getByLabelText('Global Graph Canvas').querySelectorAll('[data-graph-edge]')).toHaveLength(180)
})

it('applies Tags, Attachments and Orphans directly from their visible controls', async () => {
  const { controller } = fixture(new Map([
    ['One.md', '# One\n[[Two]] ![[pic.png]]\n#review\n'], ['Two.md', '# Two\n'],
    ['Orphan.md', '# Alone\n'], ['pic.png', 'image fixture'],
  ]))
  await controller.syncLocation('/tocktutor/One.md')
  await controller.loadGraph('global')
  render(<Graph controller={controller} />)
  fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  expect(screen.queryByLabelText('tag:review Graph Node')).toBeNull()
  expect(screen.queryByLabelText('pic.png Graph Node')).toBeNull()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Tags', exact: true }))
  await waitFor(() => expect(screen.getByLabelText('tag:review Graph Node')).toBeTruthy())
  fireEvent.click(screen.getByRole('checkbox', { name: 'Attachments', exact: true }))
  await waitFor(() => expect(screen.getByLabelText('pic.png Graph Node')).toBeTruthy())
  expect(screen.getByLabelText('Orphan.md Graph Node')).toBeTruthy()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Orphans', exact: true }))
  expect(screen.queryByLabelText('Orphan.md Graph Node')).toBeNull()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Orphans', exact: true }))
  expect(screen.getByLabelText('Orphan.md Graph Node')).toBeTruthy()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Tags', exact: true }))
  await waitFor(() => expect(screen.queryByLabelText('tag:review Graph Node')).toBeNull())
})

it('updates Local Depth immediately for the active graph and its separately bound linked graph', async () => {
  const { controller } = fixture(new Map([
    ['One.md', '# One\n[[Two]]\n'], ['Two.md', '# Two\n[[Three]]\n'], ['Three.md', '# Three\n'],
  ]))
  await controller.syncLocation('/tocktutor/One.md')
  controller.updateSettings({ graphDepth: 1 })
  await controller.loadGraph('local')
  const source = controller.getSnapshot().focusedPaneId
  expect(await controller.openLinkedView(source, 'graph')).toBe(true)
  const linked = controller.getSnapshot().panes.find(pane => pane.linkedView?.kind === 'graph')!.id
  render(<Graph controller={controller} />)
  fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  expect(screen.queryByLabelText('Three.md Graph Node')).toBeNull()
  fireEvent.change(screen.getByLabelText('Local Depth'), { target: { value: '2' } })
  await waitFor(() => expect(screen.getByLabelText('Three.md Graph Node')).toBeTruthy())
  await waitFor(() => expect(controller.getPaneSnapshot(linked).graphLayout?.map(node => node.path)).toContain('Three.md'))
  expect(controller.getPaneSnapshot(linked).graph?.path).toBe('One.md')
})

it('changing graph settings does not cancel a pending note navigation', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  await controller.loadGraph('global')
  const open = remote.tocktutorWorkbench.openDocument
  let finish!: () => void
  const waiting = new Promise<void>(resolve => { finish = resolve })
  remote.tocktutorWorkbench.openDocument = async (...args) => { await waiting; return open(...args) }
  const navigation = controller.select('Two.md')
  controller.updateSettings({ graphIncludeTags: true })
  finish()
  expect(await navigation).toBe(true)
  expect(controller.getSnapshot().path).toBe('Two.md')
})

it('shows loading until all pages finish and offers retry instead of publishing a failed node-only page', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  const graph = remote.tocktutorWorkbench.graph
  let finish!: () => void
  let fail = true
  const waiting = new Promise<void>(resolve => { finish = resolve })
  remote.tocktutorWorkbench.graph = async (...args) => { await waiting; if (fail) throw new Error('fixture graph unavailable'); return graph(...args) }
  render(<Graph controller={controller} />)
  let loading!: Promise<boolean>
  act(() => { loading = controller.loadGraph('global') })
  expect(screen.getByRole('status').textContent).toContain('Loading Graph')
  expect(screen.getByRole('region', { name: 'Graph View' }).getAttribute('aria-busy')).toBe('true')
  await act(async () => { finish(); expect(await loading).toBe(false) })
  expect(screen.getByRole('status').textContent).toContain('Graph could not be loaded.')
  expect(controller.getSnapshot().graph).toBeNull()
  fail = false
  fireEvent.click(screen.getByRole('button', { name: 'Retry Graph', exact: true }))
  await waitFor(() => expect(screen.getByLabelText('Global Graph Canvas')).toBeTruthy())
  expect(screen.queryByRole('status')).toBeNull()
})

it('keeps larger graphs bounded while retaining links between selected notes and visibly identifying partial output', async () => {
  const files = new Map(Array.from({ length: 200 }, (_, index) => [
    `N${String(index).padStart(3, '0')}.md`, `# ${index}\n[[N${String((index + 1) % 200).padStart(3, '0')}]]\n`,
  ]))
  const { controller } = fixture(files)
  await controller.syncLocation('/tocktutor/N000.md')
  render(<Graph controller={controller} />)
  await act(async () => { expect(await controller.loadGraph('global')).toBe(true) })
  const graph = controller.getSnapshot().graph!
  expect(graph.nodes).toHaveLength(180)
  expect(graph.edges).toHaveLength(179)
  expect(graph.complete).toBe(false)
  expect(graph.truncated).toBe(true)
  expect(screen.getByRole('status').textContent).toContain('incomplete')
})

it('does not offer unsupported tag or attachment changes for Local Graph', async () => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  await controller.loadGraph('local')
  render(<Graph controller={controller} />)
  fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  expect((screen.getByRole('checkbox', { name: 'Tags', exact: true }) as HTMLButtonElement).disabled).toBe(true)
  expect((screen.getByRole('checkbox', { name: 'Attachments', exact: true }) as HTMLButtonElement).disabled).toBe(true)
  expect(screen.getByText('Tags and attachments are available in Global Graph.')).toBeTruthy()
})

it('stops at the page ceiling and never labels a capped graph complete', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  const original = await remote.tocktutorWorkbench.graph({ expectedVault: vault, scope: 'global' })
  if (!original.ok) throw new Error('Fixture graph failed')
  let calls = 0
  remote.tocktutorWorkbench.graph = () => ok({ ...original.value, cursor: `page-${++calls}`, complete: false, truncated: true, truncationReason: 'result-limit' })
  expect(await controller.loadGraph('global')).toBe(true)
  expect(calls).toBe(MAX_GRAPH_PAGES)
  expect(controller.getSnapshot().graph?.nodes).toHaveLength(2)
  expect(controller.getSnapshot().graph?.edges).toHaveLength(1)
  expect(controller.getSnapshot().graph?.complete).toBe(false)
  expect(controller.getSnapshot().graph?.truncated).toBe(true)
})

it('rejects a non-advancing cursor rather than showing an apparently complete node-only graph', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  const original = await remote.tocktutorWorkbench.graph({ expectedVault: vault, scope: 'global' })
  if (!original.ok) throw new Error('Fixture graph failed')
  let calls = 0
  remote.tocktutorWorkbench.graph = () => { calls += 1; return ok({ ...original.value, cursor: 'same-page', complete: false, truncated: true }) }
  expect(await controller.loadGraph('global')).toBe(false)
  expect(calls).toBe(2)
  expect(controller.getSnapshot().graph).toBeNull()
  expect(controller.getSnapshot().graphLoading).toBe(false)
  expect(controller.getSnapshot().graphError).toContain('could not be loaded')
})

it('does not replace a newer graph with a superseded response', async () => {
  const { controller, remote } = fixture(new Map([['One.md', '# One\n#review\n'], ['Two.md', '# Two\n']]))
  await controller.syncLocation('/tocktutor/One.md')
  const graph = remote.tocktutorWorkbench.graph
  let finish!: () => void
  const waiting = new Promise<void>(resolve => { finish = resolve })
  remote.tocktutorWorkbench.graph = async (request, signal) => { if (!request.includeTags) await waiting; return graph(request, signal) }
  const old = controller.loadGraph('global')
  controller.updateSettings({ graphIncludeTags: true })
  await waitFor(() => expect(controller.getSnapshot().graph?.nodes.some(node => node.path === 'tag:review')).toBe(true))
  const current = controller.getSnapshot().graph
  finish()
  expect(await old).toBe(false)
  expect(controller.getSnapshot().graph).toBe(current)
  expect(controller.getSnapshot().graphLoading).toBe(false)
})

it('discards a late Local Graph after navigation while loading the new note graph', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  const graph = remote.tocktutorWorkbench.graph
  const response = await graph({ expectedVault: vault, scope: 'local', path: 'One.md' })
  let finish!: () => void
  remote.tocktutorWorkbench.graph = (request, signal) => request.path === 'One.md'
    ? new Promise(resolve => { finish = () => { resolve(response) } }) : graph(request, signal)
  const pending = controller.loadGraph('local')
  expect(await controller.select('Two.md')).toBe(true)
  finish()
  expect(await pending).toBe(false)
  expect(controller.getSnapshot().path).toBe('Two.md')
  await waitFor(() => expect(controller.getSnapshot().graph?.path).toBe('Two.md'))
})

it('discards a graph response after the active vault is reloaded', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  const response = await remote.tocktutorWorkbench.graph({ expectedVault: vault, scope: 'global' })
  let finish!: () => void
  remote.tocktutorWorkbench.graph = () => new Promise(resolve => { finish = () => { resolve(response) } })
  const pending = controller.loadGraph('global')
  await controller.reload()
  finish()
  expect(await pending).toBe(false)
  expect(controller.getSnapshot().graph).toBeNull()
  expect(controller.getSnapshot().graphLoading).toBe(false)
})

it('keeps a separately bound linked graph on its newest depth despite a late prior response', async () => {
  const { controller, remote } = fixture(new Map([['One.md', '# One\n[[Two]]\n'], ['Two.md', '# Two\n[[Three]]\n'], ['Three.md', '# Three\n']]))
  await controller.syncLocation('/tocktutor/One.md')
  controller.updateSettings({ graphDepth: 1 })
  expect(await controller.openLinkedView(controller.getSnapshot().focusedPaneId, 'graph')).toBe(true)
  const pane = controller.getSnapshot().panes.find(item => item.linkedView?.kind === 'graph')!.id
  const graph = remote.tocktutorWorkbench.graph
  let finish!: () => void
  const waiting = new Promise<void>(resolve => { finish = resolve })
  remote.tocktutorWorkbench.graph = async (request, signal) => { if (request.depth === 1) await waiting; return graph(request, signal) }
  const old = controller.loadLinkedView(pane)
  await waitFor(() => expect(controller.getPaneSnapshot(pane).linkedLoading).toBe(true))
  controller.updateSettings({ graphDepth: 2 })
  await waitFor(() => expect(controller.getPaneSnapshot(pane).graph?.nodes.map(node => node.path)).toContain('Three.md'))
  const current = controller.getPaneSnapshot(pane).graph
  finish()
  expect(await old).toBe(false)
  expect(controller.getPaneSnapshot(pane).graph).toBe(current)
  expect(controller.getPaneSnapshot(pane).linkedLoading).toBe(false)
})

it('keeps collected links within the 512-link drawing budget and marks excess links partial', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  const response = await remote.tocktutorWorkbench.graph({ expectedVault: vault, scope: 'global' })
  if (!response.ok) throw new Error('Fixture graph failed')
  let page = 0
  remote.tocktutorWorkbench.graph = () => {
    const index = page++
    return ok({ ...response.value, edges: Array.from({ length: 120 }, (_, edge) => ({ ...response.value.edges[0]!, line: index * 120 + edge + 1 })),
      cursor: page < 5 ? `page-${page}` : null, complete: page === 5, truncated: page !== 5 })
  }
  expect(await controller.loadGraph('global')).toBe(true)
  expect(controller.getSnapshot().graph?.edges).toHaveLength(512)
  expect(controller.getSnapshot().graph?.complete).toBe(false)
  expect(controller.getSnapshot().graph?.truncated).toBe(true)
})

it('changing graph settings leaves an in-flight note save intact', async () => {
  const { controller, remote, files } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  await controller.loadGraph('global')
  controller.edit('# Saved Note\n[[Two]]\n')
  const save = remote.tocktutorWorkbench.saveDocument
  let finish!: () => void
  const waiting = new Promise<void>(resolve => { finish = resolve })
  let signal: AbortSignal | undefined
  remote.tocktutorWorkbench.saveDocument = async (request, abort) => { signal = abort; await waiting; return save(request, abort) }
  const pending = controller.save()
  controller.updateSettings({ graphIncludeTags: true })
  expect(signal?.aborted).toBe(false)
  finish()
  expect(await pending).toBe(true)
  expect(files.get('One.md')).toBe('# Saved Note\n[[Two]]\n')
  expect(controller.getSnapshot().saveStatus).toBe('saved')
})

it.each(['global', 'local'] as const)('refreshes an open %s graph after saving changed links', async mode => {
  const { controller } = fixture(new Map([
    ['One.md', '# One\n[[Two]]\n'], ['Two.md', '# Two\n'], ['Three.md', '# Three\n'],
  ]))
  await controller.syncLocation('/tocktutor/One.md')
  await controller.loadGraph(mode)
  render(<Graph controller={controller} />)
  controller.edit('# One\n[[Three]]\n')
  expect(await controller.save()).toBe(true)
  await waitFor(() => {
    const graph = screen.getByLabelText(`${mode === 'global' ? 'Global' : 'Local'} Graph Canvas`)
    expect(graph.textContent).toContain('One.md links to Three.md')
    expect(graph.textContent).not.toContain('One.md links to Two.md')
  })
  expect(controller.getSnapshot().path).toBe('One.md')
  expect(controller.getSnapshot().saveStatus).toBe('saved')
})

it.each(['global', 'local'] as const)('refreshes an open %s graph after another note changes on disk', async mode => {
  const { controller, files, emit } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  await controller.loadGraph(mode)
  files.set('Two.md', '# Two\n[[One]]\n')
  emit({ kind: 'entry', action: 'updated', path: 'Two.md', vault })
  await waitFor(() => expect(controller.getSnapshot().graph?.edges.some(edge => edge.sourcePath === 'Two.md' && edge.targetPath === 'One.md')).toBe(true))
})

it('supersedes a pending graph when saved vault contents change', async () => {
  const { controller, remote, files, emit } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  const graph = remote.tocktutorWorkbench.graph
  const response = await graph({ expectedVault: vault, scope: 'global' })
  let finish!: () => void
  remote.tocktutorWorkbench.graph = () => new Promise(resolve => { finish = () => resolve(response) })
  const pending = controller.loadGraph('global')
  remote.tocktutorWorkbench.graph = graph
  files.set('Two.md', '# Two\n[[One]]\n')
  emit({ kind: 'entry', action: 'updated', path: 'Two.md', vault })
  await waitFor(() => expect(controller.getSnapshot().graph?.edges).toHaveLength(2))
  const current = controller.getSnapshot().graph
  finish()
  expect(await pending).toBe(false)
  expect(controller.getSnapshot().graph).toBe(current)
})

it('does not scan an unopened graph when a note is saved', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  remote.tocktutorWorkbench.graph = () => { throw new Error('An unopened graph must not scan') }
  controller.edit('# Saved One\n[[Two]]\n')
  expect(await controller.save()).toBe(true)
  expect(controller.getSnapshot().graph).toBeNull()
  expect(controller.getSnapshot().graphError).toBeNull()
})

it('renders distinct links on the same source line without duplicate identities', async () => {
  const { controller } = fixture(new Map([
    ['One.md', '# One\n[[Two#First]] [[Two#Second]] [Two](Two.md)\n'],
    ['Two.md', '# Two\n## First\n## Second\n'],
  ]))
  await controller.syncLocation('/tocktutor/One.md')
  await controller.loadGraph('global')
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    render(<Graph controller={controller} />)
    expect(screen.getByLabelText('Global Graph Canvas').querySelectorAll('[data-graph-edge]')).toHaveLength(3)
    act(() => { controller.updateSettings({ graphQuery: 'One.md' }) })
    expect(screen.getByLabelText('Global Graph Canvas').querySelectorAll('[data-graph-edge]')).toHaveLength(0)
    act(() => { controller.updateSettings({ graphQuery: '' }) })
    expect(screen.getByLabelText('Global Graph Canvas').querySelectorAll('[data-graph-edge]')).toHaveLength(3)
    expect(errors).not.toHaveBeenCalled()
  } finally { errors.mockRestore() }
})

it('does not publish a pending graph after controller disposal', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  const response = await remote.tocktutorWorkbench.graph({ expectedVault: vault, scope: 'global' })
  let finish!: () => void
  let signal: AbortSignal | undefined
  remote.tocktutorWorkbench.graph = (_request, abort) => { signal = abort; return new Promise(resolve => { finish = () => { resolve(response) } }) }
  const pending = controller.loadGraph('global')
  await controller.dispose()
  expect(signal?.aborted).toBe(true)
  finish()
  expect(await pending).toBe(false)
  expect(controller.getSnapshot().graph).toBeNull()
})
