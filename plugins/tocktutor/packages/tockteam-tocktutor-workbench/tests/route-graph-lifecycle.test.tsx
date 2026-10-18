import { act, render, screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { fixture, Graph } from './graph-preferences-fixture.tsx'

it('retargets an open Local Graph when Files opens another note', async () => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  await controller.loadGraph('local')
  render(<Graph controller={controller} />)
  await act(async () => { expect(await controller.select('Island.md')).toBe(true) })
  await waitFor(() => expect(controller.getSnapshot().graph?.path).toBe('Island.md'))
  expect(screen.getByLabelText('Island.md Graph Node')).toBeTruthy()
  expect(screen.queryByLabelText('Hub.md Graph Node')).toBeNull()
})

it('waits for one Local Graph request when opening a node in Local Graph mode', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  await controller.loadGraph('local')

  const graph = remote.tocktutorWorkbench.graph
  const requested: Parameters<typeof graph>[0][] = []
  let finish!: () => void
  let started!: () => void
  const waiting = new Promise<void>(resolve => { finish = resolve })
  const requestStarted = new Promise<void>(resolve => { started = resolve })
  remote.tocktutorWorkbench.graph = async (request, signal) => {
    if (request.path === 'Island.md') {
      requested.push(request)
      started()
      await waiting
    }
    return graph(request, signal)
  }

  let settled = false
  const opening = controller.openGraphNode('Island.md', 'local').then(result => {
    settled = true
    return result
  })
  try {
    await requestStarted
    await waitFor(() => expect(controller.getSnapshot().path).toBe('Island.md'))
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(requested).toHaveLength(1)
    expect(settled).toBe(false)

    finish()
    expect(await opening).toBe(true)
    expect(requested).toHaveLength(1)
    expect(controller.getSnapshot().graph?.path).toBe('Island.md')
  } finally {
    finish()
  }
})

it('refreshes a bound Local Graph when a different note changes its neighborhood', async () => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  const owner = controller.getSnapshot().focusedPaneId
  controller.togglePinTab(owner, 'Hub.md')
  await controller.openLinkedView(owner, 'graph')
  const linked = controller.getSnapshot().panes.find(pane => pane.linkedView?.kind === 'graph')!.id
  await controller.select('Alpha.md')
  render(<Graph controller={controller} linked={linked} />)
  await waitFor(() => expect(controller.getPaneSnapshot(linked).graph?.path).toBe('Hub.md'))
  expect(screen.queryByLabelText('Island.md Graph Node')).toBeNull()
  await act(async () => {
    controller.edit('# Alpha\n[[Island]]\n')
    expect(await controller.save()).toBe(true)
  })
  await waitFor(() => expect(screen.getByLabelText('Island.md Graph Node')).toBeTruthy())
  expect(controller.getPaneSnapshot(linked).path).toBe('Hub.md')
  expect(controller.getSnapshot().path).toBe('Alpha.md')
})

it('withdraws the previous Local Graph when its editor opens a blank tab', async () => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  await controller.loadGraph('local')
  expect(controller.newTab()).toBe(true)
  expect(controller.getSnapshot().path).toBeNull()
  expect(controller.getSnapshot().graph).toBeNull()
  expect(controller.getSnapshot().graphLayout).toHaveLength(0)
})

it('keeps a saved Local Graph available while an unsaved draft changes during loading', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  const graph = remote.tocktutorWorkbench.graph
  let finish!: () => void
  const waiting = new Promise<void>(resolve => { finish = resolve })
  remote.tocktutorWorkbench.graph = async (request, signal) => { await waiting; return graph(request, signal) }
  const loading = controller.loadGraph('local')
  controller.edit('# Unsaved Hub\n')
  finish()
  expect(await loading).toBe(true)
  expect(controller.getSnapshot().graph?.path).toBe('Hub.md')
  expect(controller.getSnapshot().graph?.edges.some(edge => edge.sourcePath === 'Hub.md' && edge.targetPath === 'Alpha.md')).toBe(true)
  expect(controller.getSnapshot().source).toBe('# Unsaved Hub\n')
  expect(controller.getSnapshot().saveStatus).toBe('unsaved')
})

it('keeps a linked saved graph available while its owner draft changes during loading', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  await controller.openLinkedView(controller.getSnapshot().focusedPaneId, 'graph')
  const linked = controller.getSnapshot().panes.find(pane => pane.linkedView?.kind === 'graph')!.id
  const graph = remote.tocktutorWorkbench.graph
  let finish!: () => void, started!: () => void
  const waiting = new Promise<void>(resolve => { finish = resolve })
  const requested = new Promise<void>(resolve => { started = resolve })
  remote.tocktutorWorkbench.graph = async (request, signal) => { started(); await waiting; return graph(request, signal) }
  const loading = controller.loadLinkedView(linked)
  await requested
  controller.edit('# Unsaved Hub\n')
  finish()
  expect(await loading).toBe(true)
  expect(controller.getPaneSnapshot(linked).linkedError).toBeNull()
  expect(controller.getPaneSnapshot(linked).graph?.edges.some(edge => edge.sourcePath === 'Hub.md' && edge.targetPath === 'Alpha.md')).toBe(true)
  expect(controller.getSnapshot().source).toBe('# Unsaved Hub\n')
  expect(controller.getSnapshot().saveStatus).toBe('unsaved')
})
