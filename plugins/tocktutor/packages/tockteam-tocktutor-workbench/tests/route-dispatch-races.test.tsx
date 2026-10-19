import { expect, it } from 'vitest'
import { WorkbenchRouteController, type WorkbenchRouteRemote } from '../src/route.tsx'

const firstVault = { id: `vault:${'a'.repeat(64)}`, generation: 1 }
const secondVault = { id: `vault:${'e'.repeat(64)}`, generation: 2 }
const revision = `file:${'b'.repeat(64)}`
const savedRevision = `file:${'c'.repeat(64)}`

function ok<T>(value: T) {
  return Promise.resolve({ ok: true as const, value })
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => { resolve = done })
  return { promise, resolve }
}

function fixture() {
  let activeVault = firstVault
  const files = new Map([
    ['One.md', '# One\n'],
    ['Two.md', '# Two\n'],
    ['Three.md', '# Three\n'],
    ['Existing.md', '# Existing\n'],
  ])
  const remote = { $on: () => () => {}, tocktutorWorkbench: {
    currentVault: () => ok({ displayPath: '~/Fixture', generation: activeVault.generation, name: 'Fixture', vault: activeVault }),
    listTree: () => ok({ complete: true, cursor: null, entries: [...files].map(([path, content]) => ({ kind: 'document', path, revision, size: content.length })), generation: activeVault.generation, scan: { entries: files.size }, truncated: false, truncationReason: null, warnings: [] }),
    openDocument: (path: string, vault: typeof firstVault) => ok({ content: files.get(path) ?? '', digest: `sha256:${'d'.repeat(64)}`, generation: vault.generation, path, revision }),
    readDraft: ({ expectedVault }: { expectedVault: typeof firstVault }) => ok({ draft: null, generation: expectedVault.generation }),
    saveDraft: ({ expectedVault }: { expectedVault: typeof firstVault }) => ok({ generation: expectedVault.generation }),
    clearDraft: ({ expectedVault }: { expectedVault: typeof firstVault }) => ok({ generation: expectedVault.generation }),
    saveDocument: ({ path, content, expectedVault }: { path: string; content: string; expectedVault: typeof firstVault }) => {
      files.set(path, content)
      return ok({ generation: expectedVault.generation, path, revision: savedRevision, snapshotId: 'saved', status: 'saved' as const })
    },
    createDocument: ({ path, content, expectedVault }: { path: string; content: string; expectedVault: typeof firstVault }) => {
      files.set(path, content)
      return ok({ generation: expectedVault.generation, path, revision: savedRevision, status: 'created' as const })
    },
    outline: ({ path, expectedVault }: { path: string; expectedVault: typeof firstVault }) => ok({ generation: expectedVault.generation, path, headings: [] }),
    links: ({ path, expectedVault }: { path: string; expectedVault: typeof firstVault }) => ok({ generation: expectedVault.generation, path, backlinks: [], outgoing: [], complete: true, truncated: false, warnings: [] }),
  } } as unknown as WorkbenchRouteRemote
  return { controller: new WorkbenchRouteController(remote, () => {}, () => new Date(), null), files, remote, setVault: (vault: typeof firstVault) => { activeVault = vault } }
}

it('does not split the route after a user navigation supersedes a pending split request', async () => {
  const { controller, files, remote } = fixture()
  const saveStarted = deferred<void>()
  const saveResult = deferred<Awaited<ReturnType<typeof remote.tocktutorWorkbench.saveDocument>>>()
  remote.tocktutorWorkbench.saveDocument = async request => {
    saveStarted.resolve()
    const result = await saveResult.promise
    if (result.ok) files.set(request.path, request.content)
    return result
  }

  try {
    await controller.syncLocation('/tocktutor/One.md')
    controller.edit('# Dirty One\n')
    const dispatch = controller.handleDispatch({
      kind: 'protocol',
      operationId: 'split-open',
      request: { action: 'open', file: 'Two.md', paneType: 'split' },
    })
    await saveStarted.promise
    const navigation = controller.select('Three.md')
    saveResult.resolve({ ok: true, value: { generation: firstVault.generation, path: 'One.md', revision: savedRevision, snapshotId: 'saved', status: 'saved' } })

    expect(await navigation).toBe(true)
    expect(await dispatch).toBe('stale')
    expect(controller.getSnapshot().path).toBe('Three.md')
    expect(controller.getSnapshot().panes).toHaveLength(1)
  } finally {
    await controller.dispose()
  }
})

it('keeps a newer editor draft when it supersedes a pending split request', async () => {
  const { controller, files, remote } = fixture()
  const saveStarted = deferred<void>()
  const saveResult = deferred<Awaited<ReturnType<typeof remote.tocktutorWorkbench.saveDocument>>>()
  remote.tocktutorWorkbench.saveDocument = async request => {
    saveStarted.resolve()
    const result = await saveResult.promise
    if (result.ok) files.set(request.path, request.content)
    return result
  }

  try {
    await controller.syncLocation('/tocktutor/One.md')
    controller.edit('# Dirty One\n')
    const dispatch = controller.handleDispatch({
      kind: 'protocol',
      operationId: 'split-open-before-edit',
      request: { action: 'open', file: 'Two.md', paneType: 'split' },
    })
    await saveStarted.promise
    controller.edit('# Newer One\n')
    saveResult.resolve({ ok: true, value: { generation: firstVault.generation, path: 'One.md', revision: savedRevision, snapshotId: 'saved', status: 'saved' } })

    expect(await dispatch).toBe('stale')
    expect(controller.getSnapshot().source).toBe('# Newer One\n')
    expect(controller.getSnapshot().saveStatus).toBe('unsaved')
    expect(controller.getSnapshot().panes).toHaveLength(1)
  } finally {
    await controller.dispose()
  }
})

it('does not split the new vault after a vault switch supersedes a pending split request', async () => {
  const { controller, files, remote, setVault } = fixture()
  const saveStarted = deferred<void>()
  const saveResult = deferred<Awaited<ReturnType<typeof remote.tocktutorWorkbench.saveDocument>>>()
  remote.tocktutorWorkbench.saveDocument = async request => {
    saveStarted.resolve()
    const result = await saveResult.promise
    if (result.ok) files.set(request.path, request.content)
    return result
  }

  try {
    await controller.syncLocation('/tocktutor/One.md')
    controller.edit('# Dirty One\n')
    const dispatch = controller.handleDispatch({
      kind: 'protocol',
      operationId: 'split-open-before-vault-switch',
      request: { action: 'open', file: 'Two.md', paneType: 'split' },
    })
    await saveStarted.promise
    setVault(secondVault)
    await controller.reload()
    saveResult.resolve({ ok: true, value: { generation: firstVault.generation, path: 'One.md', revision: savedRevision, snapshotId: 'saved', status: 'saved' } })

    expect(await dispatch).toBe('stale')
    expect(controller.getSnapshot().vault).toEqual(secondVault)
    expect(controller.getSnapshot().panes).toHaveLength(1)
  } finally {
    saveResult.resolve({ ok: true, value: { generation: firstVault.generation, path: 'One.md', revision: savedRevision, snapshotId: 'saved', status: 'saved' } })
    await controller.dispose()
  }
})

it('does not overwrite an existing note after navigation supersedes the pending read', async () => {
  const { controller, files, remote } = fixture()
  const readStarted = deferred<void>()
  const existingRead = deferred<Awaited<ReturnType<typeof remote.tocktutorWorkbench.openDocument>>>()
  const openDocument = remote.tocktutorWorkbench.openDocument
  remote.tocktutorWorkbench.openDocument = async (path, vault, signal) => {
    if (path === 'Existing.md') {
      readStarted.resolve()
      return existingRead.promise
    }
    return openDocument(path, vault, signal)
  }

  try {
    await controller.syncLocation('/tocktutor/One.md')
    const dispatch = controller.handleDispatch({
      kind: 'protocol',
      operationId: 'overwrite-existing',
      request: { action: 'new', file: 'Existing.md', content: '# Replacement\n', ifExists: 'overwrite' },
    })
    await readStarted.promise
    expect(await controller.select('Three.md')).toBe(true)
    existingRead.resolve({ ok: true, value: { content: files.get('Existing.md')!, digest: `sha256:${'d'.repeat(64)}`, generation: firstVault.generation, path: 'Existing.md', revision } })

    expect(await dispatch).toBe('stale')
    expect(files.get('Existing.md')).toBe('# Existing\n')
    expect(controller.getSnapshot().path).toBe('Three.md')
  } finally {
    await controller.dispose()
  }
})

for (const policy of ['append', 'overwrite'] as const) {
  for (const boundary of ['navigation', 'edit', 'vault switch'] as const) {
    it(`does not ${policy} an existing note after ${boundary} supersedes its read`, async () => {
      const { controller, files, remote, setVault } = fixture()
      const readStarted = deferred<void>()
      const existingRead = deferred<Awaited<ReturnType<typeof remote.tocktutorWorkbench.openDocument>>>()
      const openDocument = remote.tocktutorWorkbench.openDocument
      remote.tocktutorWorkbench.openDocument = async (path, vault, signal) => {
        if (path === 'Existing.md') {
          readStarted.resolve()
          return existingRead.promise
        }
        return openDocument(path, vault, signal)
      }

      try {
        await controller.syncLocation('/tocktutor/One.md')
        const dispatch = controller.handleDispatch({
          kind: 'protocol',
          operationId: `${policy}-${boundary}`,
          request: { action: 'new', file: 'Existing.md', content: '# Replacement\n', ifExists: policy },
        })
        await readStarted.promise
        if (boundary === 'navigation') expect(await controller.select('Three.md')).toBe(true)
        else if (boundary === 'edit') controller.edit('# Newer One\n')
        else {
          setVault(secondVault)
          await controller.reload()
        }
        existingRead.resolve({ ok: true, value: { content: files.get('Existing.md')!, digest: `sha256:${'d'.repeat(64)}`, generation: firstVault.generation, path: 'Existing.md', revision } })

        expect(await dispatch).toBe('stale')
        expect(files.get('Existing.md')).toBe('# Existing\n')
        if (boundary === 'navigation') expect(controller.getSnapshot().path).toBe('Three.md')
        if (boundary === 'edit') {
          expect(controller.getSnapshot().source).toBe('# Newer One\n')
          expect(controller.getSnapshot().saveStatus).toBe('unsaved')
        }
        if (boundary === 'vault switch') expect(controller.getSnapshot().vault).toEqual(secondVault)
      } finally {
        await controller.dispose()
      }
    })
  }
}

for (const policy of ['append', 'overwrite'] as const) {
  it(`still applies the requested ${policy} policy to an existing note`, async () => {
    const { controller, files } = fixture()
    try {
      await controller.syncLocation('/tocktutor/One.md')
      expect(await controller.handleDispatch({
        kind: 'protocol',
        operationId: `valid-${policy}`,
        request: { action: 'new', file: 'Existing.md', content: '# Added\n', ifExists: policy },
      })).toBe('handled')
      expect(files.get('Existing.md')).toBe(policy === 'append' ? '# Existing\n# Added\n' : '# Added\n')
      expect(controller.getSnapshot().path).toBe('Existing.md')
    } finally {
      await controller.dispose()
    }
  })
}
