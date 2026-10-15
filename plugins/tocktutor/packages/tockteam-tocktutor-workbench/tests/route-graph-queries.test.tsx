import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { compileGraphQuery, projectGraph } from '../src/graph.ts'
import { fixture, Graph, vault } from './graph-preferences-fixture.tsx'

it('filters by path query and removes only post-filter orphans without another scan', async () => {
  const { controller, requests } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  expect(await controller.loadGraph('global')).toBe(true)
  expect(controller.getSnapshot().graphProjection?.nodes.some(node => node.path === 'Folder/Nested.md')).toBe(true)
  render(<Graph controller={controller} />)
  fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  const scans = requests.length
  fireEvent.change(screen.getByLabelText('Filter Graph Note Paths'), { target: { value: 'path:Folder' } })
  expect(screen.getByLabelText('Folder/Nested.md Graph Node')).toBeTruthy()
  expect(screen.getByText('Graph Nodes (1)', { selector: 'summary' })).toBeTruthy()
  expect(controller.getSnapshot().graphProjection?.edges).toHaveLength(0)
  fireEvent.click(screen.getByRole('checkbox', { name: 'Orphans', exact: true }))
  expect(screen.getByText('Graph Nodes (0)', { selector: 'summary' })).toBeTruthy()
  expect(requests).toHaveLength(scans)
})

it('retains invalid query drafts and the last applied graph across disclosure and loading', async () => {
  const { controller, values } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md'); await controller.loadGraph('global')
  render(<Graph controller={controller} />)
  const toggle = screen.getByText('Settings', { selector: 'summary' }); fireEvent.click(toggle)
  const field = screen.getByLabelText('Filter Graph Note Paths') as HTMLInputElement
  fireEvent.change(field, { target: { value: 'path:Folder' } })
  const layout = controller.getSnapshot().graphLayout, stored = values.get(`tocktutor.settings.v1.${vault.id}`)
  fireEvent.change(field, { target: { value: 'path:' } })
  expect(field.value).toBe('path:')
  expect(field.getAttribute('aria-invalid')).toBe('true')
  expect(screen.getByRole('alert').textContent).toContain('Enter a path')
  expect(controller.getSnapshot().settings?.graphQuery).toBe('path:Folder')
  expect(controller.getSnapshot().graphLayout).toBe(layout)
  expect(values.get(`tocktutor.settings.v1.${vault.id}`)).toBe(stored)
  fireEvent.click(toggle); fireEvent.click(toggle)
  expect(field.value).toBe('path:')
  expect(controller.updateSettings({ graphQuery: 'path:"' })).toBe(false)
})

it('keeps the previous filter and input when storage cannot remember a valid query', async () => {
  const { controller, storage } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md'); await controller.loadGraph('global')
  render(<Graph controller={controller} />); fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  storage.setItem = () => { throw new Error('quota') }
  const field = screen.getByLabelText('Filter Graph Note Paths') as HTMLInputElement
  fireEvent.change(field, { target: { value: 'path:Folder' } })
  expect(controller.getSnapshot().settings?.graphQuery).toBe('')
  expect(field.value).toBe('path:Folder')
  expect(screen.getByRole('alert').textContent).toContain('could not be remembered')
  expect(screen.getByText('Graph Nodes (9)', { selector: 'summary' })).toBeTruthy()
})

it('explains a restored malformed path query without repairing storage or hiding all notes', async () => {
  const { controller, storage, values } = fixture()
  const key = `tocktutor.settings.v1.${vault.id}`, raw = JSON.stringify({ graphQuery: 'path:"unfinished' }); storage.setItem(key, raw)
  await controller.syncLocation('/tocktutor/Hub.md'); expect(await controller.loadGraph('global')).toBe(true)
  render(<Graph controller={controller} />); fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  expect(screen.getByRole('alert').textContent).toContain('all paths')
  expect(screen.getByText('Graph Nodes (9)', { selector: 'summary' })).toBeTruthy()
  expect(values.get(key)).toBe(raw)
})

it('applies the same filter in a linked graph without replacing its invalid draft or focused field', async () => {
  const { controller, requests, files } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  expect(await controller.openLinkedView(controller.getSnapshot().focusedPaneId, 'graph')).toBe(true)
  const linked = controller.getSnapshot().panes.find(pane => pane.linkedView?.kind === 'graph')!.id
  await controller.loadLinkedView(linked)
  render(<Graph controller={controller} linked={linked} />)
  await waitFor(() => expect(screen.getByLabelText('Archive/Hidden.md Graph Node')).toBeTruthy())
  fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  const field = screen.getByLabelText('Filter Graph Note Paths') as HTMLInputElement
  const saved = files.get('Hub.md'), scans = requests.length
  field.focus(); fireEvent.change(field, { target: { value: 'path:Archive' } })
  expect(screen.getByLabelText('Archive/Hidden.md Graph Node')).toBeTruthy()
  expect(screen.getByText('Graph Nodes (1)', { selector: 'summary' })).toBeTruthy()
  expect(document.activeElement).toBe(field)
  fireEvent.change(field, { target: { value: 'path:' } })
  expect(field.value).toBe('path:'); expect(document.activeElement).toBe(field)
  expect(controller.getSnapshot().settings?.graphQuery).toBe('path:Archive')
  expect(requests).toHaveLength(scans); expect(files.get('Hub.md')).toBe(saved)
})

it('dismisses settings with Escape or outside interaction without losing an invalid draft', async () => {
  const { controller } = fixture(); await controller.syncLocation('/tocktutor/Hub.md'); await controller.loadGraph('global')
  const view = render(<><button>Outside</button><Graph controller={controller} /></>)
  const trigger = screen.getByText('Settings', { selector: 'summary' })
  fireEvent.click(trigger)
  const field = screen.getByLabelText('Filter Graph Note Paths') as HTMLInputElement
  field.focus(); fireEvent.change(field, { target: { value: 'path:' } })
  fireEvent.keyDown(field, { key: 'Escape' })
  expect(trigger.closest('details')?.open).toBe(false); expect(document.activeElement).toBe(trigger)
  fireEvent.click(trigger); expect(field.value).toBe('path:')
  fireEvent.pointerDown(screen.getByText('Outside')); expect(trigger.closest('details')?.open).toBe(false)
  view.unmount()
})

it('remembers the valid filter on reopen without converting unsupported commands or writing on load', async () => {
  const { controller, createController, values } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  expect(controller.updateSettings({ graphQuery: 'path:"Research Notes"' })).toBe(true)
  const raw = values.get(`tocktutor.settings.v1.${vault.id}`)
  const reopened = createController(); await reopened.syncLocation('/tocktutor/Hub.md'); await reopened.loadGraph('global')
  render(<Graph controller={reopened} />)
  expect(screen.getByLabelText('Research Notes/Topic.md Graph Node')).toBeTruthy()
  expect(values.get(`tocktutor.settings.v1.${vault.id}`)).toBe(raw)
})

it.each([
  ['PATH:folder', 'Folder/Nested.md', true], ['path:"Research Notes"', 'Research Notes/Topic.md', true],
  ['Research Notes', 'Research Notes/Topic.md', true], ['tag:review', 'tag:review', true],
  ['file:Hub', 'Hub.md', false], ['path:"Quote\\\"Here"', 'Quote"Here.md', true],
  ['path:"Back\\\\Slash"', 'Back\\Slash', true], ['', 'anything', true],
])('matches %s using the bounded shared path grammar', (query, path, match) => {
  const compiled = compileGraphQuery(query); expect(compiled.error).toBeNull(); expect(compiled.matches(path)).toBe(match)
})

it.each(['path:', 'path:"', 'path:Research Notes', 'path:A OR path:B', 'path:""', 'x'.repeat(1001)])('rejects an invalid expression without changing settings', async query => {
  const { controller } = fixture(); await controller.syncLocation('/tocktutor/Hub.md')
  expect(compileGraphQuery(query).error).toBeTruthy()
  expect(controller.updateSettings({ graphQuery: query })).toBe(false)
  expect(controller.getSnapshot().settings?.graphQuery).toBe('')
})

it('retains capped candidates instead of claiming post-query isolation', async () => {
  const { controller } = fixture(); await controller.syncLocation('/tocktutor/Hub.md'); await controller.loadGraph('global')
  const graph = controller.getSnapshot().graph!
  expect(projectGraph({ ...graph, complete: false, truncated: true }, { query: 'path:Folder', includeOrphans: false }).nodes.map(n => n.path)).toEqual(['Folder/Nested.md'])
})
