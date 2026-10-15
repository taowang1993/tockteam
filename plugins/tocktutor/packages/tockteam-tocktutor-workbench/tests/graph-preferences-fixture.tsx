import { cleanup } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { afterEach } from 'vitest'
import { createVaultInspection } from '../../tockbot-note-vault/inspection.js'
import { LinkedNotePane } from '../src/linked-note-pane.tsx'
import { NoteGraphPanel } from '../src/note-graph.tsx'
import { WorkbenchRouteController, type WorkbenchRouteRemote } from '../src/route.tsx'
import type { VaultGraphRequest, VaultGraphResult } from '../src/types.ts'

export const vault = { id: `vault:${'f'.repeat(64)}`, generation: 1 }
const revision = `file:${'a'.repeat(64)}`
const ok = <T,>(value: T) => Promise.resolve({ ok: true as const, value })
const controllers: WorkbenchRouteController[] = []
afterEach(async () => { cleanup(); await Promise.all(controllers.splice(0).map(controller => controller.dispose())) })

export function fixture() {
  const files = new Map([
    ['Hub.md', '# Hub\n[[Alpha]]\n[[Beta]]\n'], ['Alpha.md', '# Alpha\n[[Beta]]\n[[Gamma]]\n'],
    ['Beta.md', '# Beta\n[[Hub]]\n'], ['Gamma.md', '# Gamma\n[[Alpha]]\n'],
    ['Inbound.md', '# Inbound\n[[Hub]]\n'], ['Archive/Hidden.md', '# Hidden\n[[Hub]]\n'],
    ['Folder/Nested.md', '# Nested\n[[Alpha]]\n'], ['Island.md', '# Island\n'],
    ['Research Notes/Topic.md', '# Topic\n[[Hub]]\n'],
  ])
  const entries = () => [...files].map(([path, content]) => ({ path, size: content.length, createdMs: 0, modifiedMs: 0, kind: 'document' as const })).sort((left, right) => left.path.localeCompare(right.path))
  const inspection = createVaultInspection({
    list: async () => ({ entries: entries(), cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }),
    read: async path => ({ path, content: files.get(path)! }),
  }, { maxReadBytes: 65_536, maxSearchBytes: 1_048_576, maxSearchEntries: 1_000, maxSearchFileBytes: 65_536, maxSearchResults: 1_000 })
  const values = new Map<string, string>()
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) }, removeItem: (key: string) => { values.delete(key) } }
  const requests: VaultGraphRequest[] = []
  const remote = { $on: () => () => {}, tocktutorWorkbench: {
    currentVault: () => ok({ displayPath: '~/Fixture', generation: vault.generation, name: 'Fixture', vault }),
    listTree: () => ok({ complete: true, cursor: null, entries: entries().map(entry => ({ ...entry, revision, createdAt: 0, modifiedAt: 0 })), generation: 1, scan: { entries: files.size }, truncated: false, truncationReason: null, warnings: [] }),
    openDocument: (path: string) => ok({ content: files.get(path), digest: `sha256:${'a'.repeat(64)}`, generation: 1, path, revision }),
    readDraft: () => ok({ draft: null, generation: 1 }), saveDraft: () => ok({ generation: 1 }), clearDraft: () => ok({ generation: 1 }),
    saveDocument: (request: { path: string; content: string }) => { files.set(request.path, request.content); return ok({ generation: 1, path: request.path, revision, status: 'saved' }) },
    outline: ({ path }: { path: string }) => ok({ generation: 1, path, headings: [] }),
    links: ({ path }: { path: string }) => ok({ generation: 1, path, backlinks: [], outgoing: [], outgoingDetails: [], backlinkDetails: [], unlinkedMentions: [], complete: true, truncated: false, warnings: [] }),
    graph: async (request: VaultGraphRequest, signal = new AbortController().signal) => {
      requests.push(request)
      const { expectedVault, ...args } = request
      return ok({ ...await inspection.graph(args, signal), generation: expectedVault.generation } as VaultGraphResult)
    },
  } } as unknown as WorkbenchRouteRemote
  const createController = () => { const controller = new WorkbenchRouteController(remote, () => {}, () => new Date(), storage); controllers.push(controller); return controller }
  return { files, storage, values, remote, requests, createController, controller: createController() }
}

export function Graph({ controller, linked }: { controller: WorkbenchRouteController; linked?: string }) {
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  return linked ? <LinkedNotePane controller={controller} id={linked} />
    : <NoteGraphPanel snapshot={snapshot} onLoadGraph={mode => { void controller.loadGraph(mode) }} onSettingsChange={change => controller.updateSettings(change)} />
}
