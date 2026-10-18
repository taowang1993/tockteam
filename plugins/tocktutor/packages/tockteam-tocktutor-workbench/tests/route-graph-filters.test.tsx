import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { afterEach, expect, it } from 'vitest'
import { createVaultInspection } from '../../tockbot-note-vault/inspection.js'
import { projectGraph } from '../src/graph.ts'
import { LinkedNotePane } from '../src/linked-note-pane.tsx'
import { NoteGraphPanel } from '../src/note-graph.tsx'
import { WorkbenchRouteController, type WorkbenchRouteRemote } from '../src/route.tsx'
import { loadTockTutorSettings, saveTockTutorSettings } from '../src/settings.ts'
import type { VaultGraphRequest, VaultGraphResult } from '../src/types.ts'

const vault = { id: `vault:${'f'.repeat(64)}`, generation: 1 }
const revision = `file:${'a'.repeat(64)}`
const ok = <T,>(value: T) => Promise.resolve({ ok: true as const, value })
const controllers: WorkbenchRouteController[] = []
afterEach(async () => { cleanup(); await Promise.all(controllers.splice(0).map(controller => controller.dispose())) })

function fixture(files = new Map([
  ['Hub.md', '# Hub\n[[Alpha]]\n[[Beta]]\n'],
  ['Alpha.md', '# Alpha\n[[Beta]]\n[[Gamma]]\n'],
  ['Beta.md', '# Beta\n[[Hub]]\n[[Missing]]\n![[pic.png]]\n'],
  ['Gamma.md', '# Gamma\n[[Alpha]]\n'],
  ['Inbound.md', '# Inbound\n[[Hub]]\n'],
  ['Archive/Hidden.md', '# Hidden\n[[Hub]]\n'],
  ['Folder/Nested.md', '# Nested\n[[Alpha]]\n'],
  ['Island.md', '# Island\n'],
  ['pic.png', 'image fixture'],
])) {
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
  const requests: VaultGraphRequest[] = []
  const remote = { $on: () => () => {}, tocktutorWorkbench: {
    currentVault: () => ok({ displayPath: '~/Fixture', generation: 1, name: 'Fixture', vault }),
    listTree: () => ok({ complete: true, cursor: null, entries: entries().map(entry => ({ ...entry, revision, createdAt: 0, modifiedAt: 0 })), generation: 1, scan: { entries: files.size }, truncated: false, truncationReason: null, warnings: [] }),
    openDocument: (path: string) => ok({ content: files.get(path), digest: `sha256:${'a'.repeat(64)}`, generation: 1, path, revision }),
    readDraft: () => ok({ draft: null, generation: 1 }),
    saveDraft: () => ok({ generation: 1 }), clearDraft: () => ok({ generation: 1 }),
    saveDocument: (request: { path: string; content: string }) => { files.set(request.path, request.content); return ok({ generation: 1, path: request.path, revision, status: 'saved' }) },
    outline: ({ path }: { path: string }) => ok({ generation: 1, path, headings: [] }),
    links: ({ path }: { path: string }) => ok({ generation: 1, path, backlinks: [], outgoing: [], outgoingDetails: [], backlinkDetails: [], unlinkedMentions: [], complete: true, truncated: false, warnings: [] }),
    graph: async (request: VaultGraphRequest, signal = new AbortController().signal) => {
      requests.push(request)
      const { expectedVault, ...args } = request
      return ok({ ...await inspection.graph(args, signal), generation: expectedVault.generation } as VaultGraphResult)
    },
  } } as unknown as WorkbenchRouteRemote
  const createController = () => {
    const controller = new WorkbenchRouteController(remote, () => {}, () => new Date(), storage)
    controllers.push(controller)
    return controller
  }
  return { files, storage, remote, requests, createController, controller: createController() }
}

function Graph({ controller, linked }: { controller: WorkbenchRouteController; linked?: string }) {
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  return linked ? <LinkedNotePane controller={controller} id={linked} />
    : <NoteGraphPanel snapshot={snapshot} onLoadGraph={mode => { void controller.loadGraph(mode) }} onSettingsChange={change => { controller.updateSettings(change) }} />
}

function connections(canvas: HTMLElement) { return canvas.querySelectorAll('[data-graph-edge]').length }

it.each(['global', 'local'] as const)('hides notes disconnected by the path filter in %s graph and its accessible list', async mode => {
  const { controller } = fixture(new Map([['A.md', '# A\n[[B]]\n'], ['B.md', '# B\n']]))
  await controller.syncLocation('/tocktutor/A.md')
  await controller.loadGraph(mode)
  render(<Graph controller={controller} />)
  fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Orphans', exact: true }))
  fireEvent.change(screen.getByLabelText('Filter Graph Note Paths'), { target: { value: '  A.MD  ' } })
  expect(screen.queryByLabelText('A.md Graph Node')).toBeNull()
  expect(screen.getByText('Graph Nodes (0)', { selector: 'summary' })).toBeTruthy()
  expect(controller.getSnapshot().graphProjection?.edges).toHaveLength(0)
  expect(controller.getSnapshot().graphLayout).toHaveLength(0)
  expect(screen.getByText('No graph nodes match these filters.')).toBeTruthy()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Orphans', exact: true }))
  expect(screen.getByLabelText('A.md Graph Node')).toBeTruthy()
  expect(screen.getByText('Graph Nodes (1)', { selector: 'summary' })).toBeTruthy()
  expect(connections(screen.getByLabelText(`${mode === 'local' ? 'Local' : 'Global'} Graph Canvas`))).toBe(0)
})

it('toggles neighbor connections without rescanning or changing admitted notes in both Local Graphs', async () => {
  const { controller, requests, createController } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  controller.updateSettings({ graphDepth: 1 })
  await controller.loadGraph('local')
  expect(await controller.openLinkedView(controller.getSnapshot().focusedPaneId, 'graph')).toBe(true)
  const id = controller.getSnapshot().panes.find(pane => pane.linkedView?.kind === 'graph')!.id
  const view = render(<Graph controller={controller} />)
  fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  const raw = controller.getSnapshot().graph
  const requested = requests.length
  fireEvent.click(screen.getByRole('checkbox', { name: 'Neighbor Links', exact: true }))
  expect(connections(screen.getByLabelText('Local Graph Canvas'))).toBe(5)
  expect(screen.getByText('Graph Nodes (5)', { selector: 'summary' })).toBeTruthy()
  expect(controller.getPaneSnapshot(id).graphProjection?.edges).toHaveLength(5)
  expect(controller.getSnapshot().graph).toBe(raw)
  expect(requests).toHaveLength(requested)
  view.rerender(<Graph controller={controller} linked={id} />)
  await waitFor(() => expect(connections(screen.getByLabelText('Local Graph Canvas'))).toBe(5))
  fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  expect(screen.getByRole('checkbox', { name: 'Neighbor Links', exact: true }).getAttribute('aria-checked')).toBe('false')
  fireEvent.click(screen.getByRole('checkbox', { name: 'Neighbor Links', exact: true }))
  expect(connections(screen.getByLabelText('Local Graph Canvas'))).toBe(6)
  expect(controller.getSnapshot().graphProjection?.edges).toHaveLength(6)
  const reopened = createController()
  await reopened.syncLocation('/tocktutor/Hub.md')
  expect(reopened.getSnapshot().settings?.graphIncludeNeighborLinks).toBe(true)
})

it('chooses and remembers incoming links in the main and exact bound Local Graph', async () => {
  const { controller, requests, createController } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  controller.updateSettings({ graphDepth: 1 })
  await controller.loadGraph('local')
  expect(await controller.openLinkedView(controller.getSnapshot().focusedPaneId, 'graph')).toBe(true)
  const linked = controller.getSnapshot().panes.find(pane => pane.linkedView?.kind === 'graph')!
  const owner = { ...linked.linkedView }
  const view = render(<Graph controller={controller} />)
  expect(connections(screen.getByLabelText('Local Graph Canvas'))).toBe(6)
  fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  fireEvent.change(screen.getByLabelText('Local Links'), { target: { value: 'backlinks' } })
  await waitFor(() => expect(screen.queryByLabelText('Alpha.md Graph Node')).toBeNull())
  await waitFor(() => expect(controller.getPaneSnapshot(linked.id).graph?.nodes).toHaveLength(4))
  expect(connections(screen.getByLabelText('Local Graph Canvas'))).toBe(3)
  expect(requests.filter(request => request.scope === 'local').slice(-2).every(request => request.direction === 'backlinks')).toBe(true)
  expect(controller.getSnapshot().panes.find(pane => pane.id === linked.id)?.linkedView).toEqual(owner)
  view.rerender(<Graph controller={controller} linked={linked.id} />)
  await waitFor(() => expect(connections(screen.getByLabelText('Local Graph Canvas'))).toBe(3))
  fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  expect((screen.getByLabelText('Local Links') as HTMLSelectElement).value).toBe('backlinks')
  const reopened = createController()
  await reopened.syncLocation('/tocktutor/Hub.md')
  expect(reopened.getSnapshot().settings?.graphLocalDirection).toBe('backlinks')
})

it.each([
  ['both', 5, 6], ['backlinks', 4, 3], ['outgoing', 3, 3],
] as const)('shows the same bounded nodes, connections and list for %s traversal', async (direction, nodes, edges) => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  controller.updateSettings({ graphDepth: 1 })
  await controller.loadGraph('local')
  render(<Graph controller={controller} />)
  fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  fireEvent.change(screen.getByLabelText('Local Links'), { target: { value: direction } })
  await waitFor(() => expect(controller.getSnapshot().settings?.graphLocalDirection).toBe(direction))
  await waitFor(() => expect(screen.getByLabelText('Local Graph Canvas').querySelectorAll('[aria-label$=" Graph Node"]')).toHaveLength(nodes))
  expect(connections(screen.getByLabelText('Local Graph Canvas'))).toBe(edges)
  expect(controller.getSnapshot().graphProjection?.edges).toHaveLength(edges)
  expect(screen.getByText(`Graph Nodes (${nodes})`, { selector: 'summary' })).toBeTruthy()
  if (direction === 'outgoing') expect(screen.getByLabelText('Local Graph Canvas').textContent).not.toContain('Beta.md links to Hub.md')
})

it('normalizes unknown directions without changing existing depth or editor preferences', () => {
  const { storage } = fixture()
  storage.setItem(`tocktutor.settings.v1.${vault.id}`, JSON.stringify({ graphLocalDirection: 'incoming', graphDepth: 3, spellCheck: false, readableLineLength: false }))
  expect(loadTockTutorSettings(storage, vault.id)).toMatchObject({ graphLocalDirection: 'both', graphDepth: 3, spellCheck: false, readableLineLength: false })
  expect(saveTockTutorSettings(storage, vault.id, { graphLocalDirection: 'outgoing' })).toMatchObject({ graphLocalDirection: 'outgoing', graphDepth: 3, spellCheck: false })
  expect(loadTockTutorSettings(storage, vault.id).graphLocalDirection).toBe('outgoing')
})

it('changes a linked Local Graph direction without reloading or changing Global Graph', async () => {
  const { controller, requests } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  controller.updateSettings({ graphDepth: 1 })
  await controller.loadGraph('global')
  const global = controller.getSnapshot().graph
  expect(await controller.openLinkedView(controller.getSnapshot().focusedPaneId, 'graph')).toBe(true)
  const id = controller.getSnapshot().panes.find(pane => pane.linkedView?.kind === 'graph')!.id
  render(<Graph controller={controller} linked={id} />)
  fireEvent.click(await screen.findByText('Settings', { selector: 'summary' }))
  fireEvent.change(screen.getByLabelText('Local Links'), { target: { value: 'outgoing' } })
  await waitFor(() => expect(controller.getPaneSnapshot(id).graphProjection?.edges).toHaveLength(3))
  expect(connections(screen.getByLabelText('Local Graph Canvas'))).toBe(3)
  expect(controller.getSnapshot().graph).toBe(global)
  expect(requests.filter(request => request.scope === 'global')).toHaveLength(1)
})

it('keeps the linked Local Links control and keyboard focus while its neighborhood reloads', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  controller.updateSettings({ graphDepth: 1 })
  await controller.openLinkedView(controller.getSnapshot().focusedPaneId, 'graph')
  const id = controller.getSnapshot().panes.find(pane => pane.linkedView?.kind === 'graph')!.id
  render(<Graph controller={controller} linked={id} />)
  await screen.findByLabelText('Local Graph Canvas')
  fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  const select = screen.getByLabelText('Local Links')
  const graph = remote.tocktutorWorkbench.graph
  let finish!: () => void
  const waiting = new Promise<void>(resolve => { finish = resolve })
  remote.tocktutorWorkbench.graph = async (request, signal) => { await waiting; return graph(request, signal) }
  select.focus()
  try {
    fireEvent.change(select, { target: { value: 'backlinks' } })
    expect(select.isConnected).toBe(true)
    expect(document.activeElement).toBe(select)
    expect(screen.getByRole('status').textContent).toContain('Loading local graph…')
  } finally { await act(async () => { finish(); await waiting }) }
  await waitFor(() => expect(connections(screen.getByLabelText('Local Graph Canvas'))).toBe(3))
  expect(document.activeElement).toBe(select)
})

it('keeps an in-flight note save intact when Local Links changes', async () => {
  const { controller, remote, files } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  await controller.loadGraph('local')
  controller.edit('# Unsaved Hub\n[[Alpha]]\n')
  const save = remote.tocktutorWorkbench.saveDocument
  let finish!: () => void
  const waiting = new Promise<void>(resolve => { finish = resolve })
  let signal: AbortSignal | undefined
  remote.tocktutorWorkbench.saveDocument = async (request, abort) => { signal = abort; await waiting; return save(request, abort) }
  const pending = controller.save()
  controller.updateSettings({ graphLocalDirection: 'outgoing' })
  expect(signal?.aborted).toBe(false)
  finish()
  expect(await pending).toBe(true)
  expect(files.get('Hub.md')).toBe('# Unsaved Hub\n[[Alpha]]\n')
  expect(controller.getSnapshot().saveStatus).toBe('saved')
})

it.each([
  ['both', 5, 5], ['backlinks', 4, 3], ['outgoing', 3, 2],
] as const)('hides neighbor connections but keeps %s traversal and notes', async (direction, nodes, edges) => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  controller.updateSettings({ graphDepth: 1, graphLocalDirection: direction, graphIncludeNeighborLinks: false })
  expect(await controller.loadGraph('local')).toBe(true)
  render(<Graph controller={controller} />)
  expect(connections(screen.getByLabelText('Local Graph Canvas'))).toBe(edges)
  expect(screen.getByText(`Graph Nodes (${nodes})`, { selector: 'summary' })).toBeTruthy()
  expect(controller.getSnapshot().graphProjection?.nodes).toHaveLength(nodes)
})

it('uses service depths to keep depth-two traversal and return cycles without boundary neighbors', async () => {
  const { remote } = fixture()
  const result = await remote.tocktutorWorkbench.graph({ expectedVault: vault, scope: 'local', path: 'Hub.md', depth: 2, direction: 'outgoing' })
  if (!result.ok) throw new Error('Fixture graph failed')
  const options = { includeOrphans: true, query: '', local: { depth: 2, direction: 'outgoing' as const, includeNeighborLinks: false } }
  const projected = projectGraph(result.value, options)
  expect(projected.nodes.map(node => node.path)).toEqual(['Alpha.md', 'Beta.md', 'Gamma.md', 'Hub.md'])
  expect(projected.edges).toHaveLength(5)
  expect(projected.edges.some(edge => edge.sourcePath === 'Beta.md' && edge.targetPath === 'Hub.md')).toBe(true)
  expect(projected.edges.some(edge => edge.sourcePath === 'Gamma.md' && edge.targetPath === 'Alpha.md')).toBe(false)
  expect(projectGraph(result.value, { ...options, local: { ...options.local, includeNeighborLinks: true } }).edges).toHaveLength(6)
  const both = await remote.tocktutorWorkbench.graph({ expectedVault: vault, scope: 'local', path: 'Hub.md', depth: 2, direction: 'both' })
  if (!both.ok) throw new Error('Fixture graph failed')
  const depthTwo = projectGraph(both.value, { ...options, local: { ...options.local, direction: 'both' } })
  expect(depthTwo.nodes).toHaveLength(7)
  expect(depthTwo.edges).toHaveLength(9)
})

it('defaults missing or malformed Neighbor Links to on and remembers off without unrelated changes', () => {
  const { storage } = fixture()
  expect(loadTockTutorSettings(storage, vault.id).graphIncludeNeighborLinks).toBe(true)
  storage.setItem(`tocktutor.settings.v1.${vault.id}`, JSON.stringify({ graphIncludeNeighborLinks: 'false', graphDepth: 1, spellCheck: false }))
  expect(loadTockTutorSettings(storage, vault.id).graphIncludeNeighborLinks).toBe(true)
  saveTockTutorSettings(storage, vault.id, { graphIncludeNeighborLinks: false })
  expect(loadTockTutorSettings(storage, vault.id)).toMatchObject({ graphIncludeNeighborLinks: false, graphDepth: 1, spellCheck: false })
})

it('keeps the newest main and linked directions when superseded graph replies arrive late', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  controller.updateSettings({ graphDepth: 1 })
  await controller.loadGraph('local')
  await controller.openLinkedView(controller.getSnapshot().focusedPaneId, 'graph')
  const id = controller.getSnapshot().panes.find(pane => pane.linkedView?.kind === 'graph')!.id
  const graph = remote.tocktutorWorkbench.graph
  let finish!: () => void
  let waitingCalls = 0
  const waiting = new Promise<void>(resolve => { finish = resolve })
  remote.tocktutorWorkbench.graph = async (request, signal) => {
    if (request.direction === 'outgoing') { waitingCalls += 1; await waiting }
    return graph(request, new AbortController().signal) // Deliberately late boundary response despite cancellation.
  }
  controller.updateSettings({ graphLocalDirection: 'outgoing' })
  await waitFor(() => expect(waitingCalls).toBe(2))
  controller.updateSettings({ graphLocalDirection: 'backlinks' })
  await waitFor(() => expect(controller.getSnapshot().graphProjection?.edges).toHaveLength(3))
  await waitFor(() => expect(controller.getPaneSnapshot(id).graphProjection?.edges).toHaveLength(3))
  const current = controller.getSnapshot().graph
  const linked = controller.getPaneSnapshot(id).graph
  finish()
  await waiting
  await new Promise(resolve => setTimeout(resolve, 10))
  expect(controller.getSnapshot().graph).toBe(current)
  expect(controller.getPaneSnapshot(id).graph).toBe(linked)
})

it.each([null, -1, 1.5, 4, Number.NaN])('rejects local depth %s and offers a working retry instead of guessing connections', async depth => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  controller.updateSettings({ graphDepth: 1 })
  const graph = remote.tocktutorWorkbench.graph
  remote.tocktutorWorkbench.graph = async (...args) => {
    const result = await graph(...args)
    if (!result.ok) return result
    return ok({ ...result.value, nodes: result.value.nodes.map(node => node.path === 'Alpha.md' ? { ...node, depth } : node) })
  }
  expect(await controller.loadGraph('local')).toBe(false)
  render(<Graph controller={controller} />)
  expect(screen.getByRole('button', { name: 'Retry Graph', exact: true })).toBeTruthy()
  expect(controller.getSnapshot().graph).toBeNull()
  expect(controller.getSnapshot().graphProjection).toBeNull()
  remote.tocktutorWorkbench.graph = graph
  fireEvent.click(screen.getByRole('button', { name: 'Retry Graph', exact: true }))
  await waitFor(() => expect(connections(screen.getByLabelText('Local Graph Canvas'))).toBe(6))
})

it.each(['main', 'linked'] as const)('retains matching notes and explains missing connections for an incomplete %s graph', async pane => {
  const { controller, remote } = fixture(new Map([['A.md', '# A\n[[B]]\n'], ['B.md', '# B\n']]))
  await controller.syncLocation('/tocktutor/A.md')
  const graph = remote.tocktutorWorkbench.graph
  remote.tocktutorWorkbench.graph = async (...args) => {
    const result = await graph(...args)
    return result.ok ? ok({ ...result.value, edges: [], complete: false, truncated: true, truncationReason: 'metadata-limit' }) : result
  }
  controller.updateSettings({ graphIncludeOrphans: false, graphQuery: 'A.md' })
  await controller.loadGraph('local')
  let linked: string | undefined
  if (pane === 'linked') {
    await controller.openLinkedView(controller.getSnapshot().focusedPaneId, 'graph')
    linked = controller.getSnapshot().panes.find(item => item.linkedView?.kind === 'graph')!.id
  }
  render(<Graph controller={controller} linked={linked} />)
  await waitFor(() => expect(screen.getByLabelText('A.md Graph Node')).toBeTruthy())
  expect(screen.getByText('Graph Nodes (1)', { selector: 'summary' })).toBeTruthy()
  const status = screen.getByRole('status')
  expect(status.textContent).toContain('incomplete')
  expect(status.textContent).toContain('Matching notes are kept because some connections may be missing.')
  expect((linked ? controller.getPaneSnapshot(linked) : controller.getSnapshot()).graph?.complete).toBe(false)
})

it('counts self-links as connections after filtering while removing genuinely isolated notes', async () => {
  const { controller } = fixture(new Map([['A.md', '# A\n[[A]]\n[[B]]\n'], ['B.md', '# B\n'], ['Island.md', '# Island\n']]))
  await controller.syncLocation('/tocktutor/A.md')
  controller.updateSettings({ graphIncludeOrphans: false, graphQuery: 'A.md' })
  expect(await controller.loadGraph('global')).toBe(true)
  render(<Graph controller={controller} />)
  expect(screen.getByLabelText('A.md Graph Node')).toBeTruthy()
  expect(screen.queryByLabelText('B.md Graph Node')).toBeNull()
  expect(screen.queryByLabelText('Island.md Graph Node')).toBeNull()
  expect(connections(screen.getByLabelText('Global Graph Canvas'))).toBe(1)
})

it('can show an empty Local Graph without losing its source owner, then restore an isolated source', async () => {
  const { controller } = fixture(new Map([['A.md', '# No Connections\n']]))
  await controller.syncLocation('/tocktutor/A.md')
  await controller.openLinkedView(controller.getSnapshot().focusedPaneId, 'graph')
  const pane = controller.getSnapshot().panes.find(item => item.linkedView?.kind === 'graph')!
  const owner = { ...pane.linkedView }
  controller.updateSettings({ graphIncludeOrphans: false })
  render(<Graph controller={controller} linked={pane.id} />)
  await waitFor(() => expect(screen.getByText('Graph Nodes (0)', { selector: 'summary' })).toBeTruthy())
  expect(screen.getByText('No graph nodes match these filters.')).toBeTruthy()
  expect(controller.getPaneSnapshot(pane.id).path).toBe('A.md')
  expect(controller.getSnapshot().panes.find(item => item.id === pane.id)?.linkedView).toEqual(owner)
  fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Orphans', exact: true }))
  expect(screen.getByLabelText('A.md Graph Node')).toBeTruthy()
})

it.each([
  { complete: false }, { truncated: true }, { truncationReason: 'result-limit' as const }, { cursor: 'more-results' },
])('does not infer isolation from incomplete metadata %j', async metadata => {
  const { remote } = fixture(new Map([['A.md', '# A\n[[B]]\n'], ['B.md', '# B\n']]))
  const result = await remote.tocktutorWorkbench.graph({ expectedVault: vault, scope: 'local', path: 'A.md', depth: 1 })
  if (!result.ok) throw new Error('Fixture graph failed')
  const projected = projectGraph({ ...result.value, ...metadata }, { includeOrphans: false, query: 'A.md' })
  expect(projected.nodes.map(node => node.path)).toEqual(['A.md'])
  expect(projected.edges).toHaveLength(0)
})
