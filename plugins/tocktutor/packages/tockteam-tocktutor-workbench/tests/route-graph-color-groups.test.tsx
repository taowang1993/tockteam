import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { fixture, Graph, vault } from './graph-preferences-fixture.tsx'
import { loadTockTutorSettings, saveTockTutorSettings, type GraphColorGroup } from '../src/settings.ts'

const dot = (path: string) => screen.getByLabelText(`${path} Graph Node`).querySelector('span')!
function group(index = 0) { return screen.getAllByRole('group', { name: /^Color Group \d+$/u })[index]! }
function add(query: string, color: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Add Group', exact: true }))
  const row = screen.getAllByRole('group', { name: /^Color Group \d+$/u }).at(-1)!
  fireEvent.change(within(row).getByLabelText('Query', { exact: true }), { target: { value: query } })
  fireEvent.change(within(row).getByLabelText('Color', { exact: true }), { target: { value: color } })
  return row
}

it('creates one saved path color group without a new scan, topology, layout or note mutation', async () => {
  const { controller, requests, files, values, createController } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md'); expect(await controller.loadGraph('global')).toBe(true)
  render(<Graph controller={controller} />)
  expect(screen.getByText('Graph Nodes (9)', { selector: 'summary' })).toBeTruthy()
  fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  const before = { layout: controller.getSnapshot().graphLayout, projection: controller.getSnapshot().graphProjection, scans: requests.length, files: [...files] }
  add('path:Archive', '#ff8800')
  expect(dot('Archive/Hidden.md').style.backgroundColor).toBe('rgb(255, 136, 0)')
  expect(screen.getByLabelText('Archive/Hidden.md Graph Node').getAttribute('aria-description')).toContain('path:Archive')
  expect(controller.getSnapshot().graphLayout).toBe(before.layout)
  expect(controller.getSnapshot().graphProjection).toBe(before.projection)
  expect(requests).toHaveLength(before.scans); expect([...files]).toEqual(before.files)
  expect(JSON.parse(values.get(`tocktutor.settings.v1.${vault.id}`)!).graphColorGroups).toHaveLength(1)
  const reopened = createController(); await reopened.syncLocation('/tocktutor/Hub.md')
  expect(reopened.getSnapshot().settings?.graphColorGroups).toEqual(controller.getSnapshot().settings?.graphColorGroups)
})

it('reorders overlapping groups with predictable keyboard focus, recolors and reversibly deletes the winner', async () => {
  const { controller, requests, createController } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md'); await controller.loadGraph('global')
  render(<Graph controller={controller} />); fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  add('path:Archive', '#ff8800'); const second = add('Hidden', '#0066ff')
  expect(dot('Archive/Hidden.md').style.backgroundColor).toBe('rgb(255, 136, 0)')
  const layout = controller.getSnapshot().graphLayout, scans = requests.length
  const up = within(second).getByRole('button', { name: 'Move Up', exact: true }); up.focus(); fireEvent.click(up)
  expect(dot('Archive/Hidden.md').style.backgroundColor).toBe('rgb(0, 102, 255)')
  expect(document.activeElement).toBe(within(group(0)).getByLabelText('Query', { exact: true }))
  expect(controller.getSnapshot().settings?.graphColorGroups.map(item => item.query)).toEqual(['Hidden', 'path:Archive'])
  fireEvent.change(within(group(0)).getByLabelText('Color', { exact: true }), { target: { value: '#000000' } })
  expect(dot('Archive/Hidden.md').style.backgroundColor).toBe('rgb(0, 0, 0)')
  fireEvent.click(within(group(0)).getByRole('button', { name: 'Delete Group', exact: true }))
  expect(dot('Archive/Hidden.md').style.backgroundColor).toBe('rgb(255, 136, 0)')
  fireEvent.click(screen.getByRole('button', { name: 'Undo Delete', exact: true }))
  expect(dot('Archive/Hidden.md').style.backgroundColor).toBe('rgb(0, 0, 0)')
  expect(requests).toHaveLength(scans); expect(controller.getSnapshot().graphLayout).toBe(layout)
  const reopened = createController(); await reopened.syncLocation('/tocktutor/Hub.md')
  expect(reopened.getSnapshot().settings?.graphColorGroups).toEqual(controller.getSnapshot().settings?.graphColorGroups)
})

it('retains malformed query/color drafts and prior colors through disclosure and storage failure', async () => {
  const { controller, storage, values } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md'); await controller.loadGraph('global')
  render(<Graph controller={controller} />); const toggle = screen.getByText('Settings', { selector: 'summary' }); fireEvent.click(toggle)
  add('path:Archive', '#ff8800')
  const raw = values.get(`tocktutor.settings.v1.${vault.id}`)
  const field = within(group()).getByLabelText('Query', { exact: true }) as HTMLInputElement
  fireEvent.change(field, { target: { value: 'path:' } })
  expect(field.getAttribute('aria-invalid')).toBe('true'); expect(dot('Archive/Hidden.md').style.backgroundColor).toBe('rgb(255, 136, 0)')
  expect(values.get(`tocktutor.settings.v1.${vault.id}`)).toBe(raw)
  fireEvent.click(toggle); fireEvent.click(toggle); expect(field.value).toBe('path:')
  fireEvent.change(field, { target: { value: 'path:Archive' } })
  const color = within(group()).getByLabelText('Color', { exact: true }) as HTMLInputElement
  fireEvent.change(color, { target: { value: '#oops' } }); expect(color.getAttribute('aria-invalid')).toBe('true')
  expect(dot('Archive/Hidden.md').style.backgroundColor).toBe('rgb(255, 136, 0)')
  storage.setItem = () => { throw new Error('quota') }
  fireEvent.change(color, { target: { value: '#0066ff' } })
  expect(color.value).toBe('#0066ff'); expect(screen.getByRole('alert').textContent).toContain('could not be remembered')
  expect(dot('Archive/Hidden.md').style.backgroundColor).toBe('rgb(255, 136, 0)')
})

it('keeps the linked source accent, folder fallback and admitted membership while applying groups', async () => {
  const { controller, requests } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md')
  expect(await controller.openLinkedView(controller.getSnapshot().focusedPaneId, 'graph')).toBe(true)
  const id = controller.getSnapshot().panes.find(pane => pane.linkedView?.kind === 'graph')!.id
  const view = render(<Graph controller={controller} linked={id} />)
  await waitFor(() => expect(screen.getByLabelText('Archive/Hidden.md Graph Node')).toBeTruthy())
  fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  const before = controller.getPaneSnapshot(id).graphLayout, scans = requests.length
  add('path:Hub', '#ff8800'); add('path:Archive', '#0066ff')
  expect(dot('Hub.md').style.backgroundColor).toBe('var(--tt-accent)')
  expect(dot('Archive/Hidden.md').style.backgroundColor).toBe('rgb(0, 102, 255)')
  fireEvent.change(screen.getByLabelText('Color Graph Nodes'), { target: { value: 'folder' } })
  expect(dot('Alpha.md').style.backgroundColor).toMatch(/^rgb/u)
  expect(controller.getPaneSnapshot(id).graphLayout).toBe(before); expect(requests).toHaveLength(scans)
  expect(screen.queryByLabelText('Island.md Graph Node')).toBeNull()
  view.unmount()
})

it('keeps empty new groups uncommitted and bounds the editor to sixteen stable records', async () => {
  const { controller, values } = fixture(); await controller.syncLocation('/tocktutor/Hub.md'); await controller.loadGraph('global')
  render(<Graph controller={controller} />); fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  fireEvent.click(screen.getByRole('button', { name: 'Add Group', exact: true }))
  expect(controller.getSnapshot().settings?.graphColorGroups).toEqual([])
  expect(values.has(`tocktutor.settings.v1.${vault.id}`)).toBe(false)
  for (let index = 1; index < 16; index++) fireEvent.click(screen.getByRole('button', { name: 'Add Group', exact: true }))
  expect(screen.getAllByRole('group', { name: /^Color Group \d+$/u })).toHaveLength(16)
  expect((screen.getByRole('button', { name: 'Add Group', exact: true }) as HTMLButtonElement).disabled).toBe(true)
})

it('restores only the deleted group while preserving changes made in another graph panel', async () => {
  const { controller, createController } = fixture()
  await controller.syncLocation('/tocktutor/Hub.md'); await controller.loadGraph('global')
  controller.updateSettings({ graphColorGroups: [
    { id: 'archive', query: 'Archive', color: '#ff8800' },
    { id: 'alpha', query: 'Alpha', color: '#0066ff' },
  ] })
  await controller.openLinkedView(controller.getSnapshot().focusedPaneId, 'graph')
  const linked = controller.getSnapshot().panes.find(pane => pane.linkedView?.kind === 'graph')!.id
  render(<><section aria-label="Main Graph"><Graph controller={controller} /></section><section aria-label="Linked Graph"><Graph controller={controller} linked={linked} /></section></>)
  const main = within(screen.getByRole('region', { name: 'Main Graph', exact: true }))
  const other = within(screen.getByRole('region', { name: 'Linked Graph', exact: true }))
  await waitFor(() => expect(other.getByText('Settings', { selector: 'summary' })).toBeTruthy())
  fireEvent.click(main.getByText('Settings', { selector: 'summary' })); fireEvent.click(other.getByText('Settings', { selector: 'summary' }))
  fireEvent.click(within(main.getAllByRole('group', { name: /^Color Group \d+$/u })[0]!).getByRole('button', { name: 'Delete Group', exact: true }))
  fireEvent.change(other.getByLabelText('Color', { exact: true }), { target: { value: '#00ff00' } })
  fireEvent.click(main.getByRole('button', { name: 'Undo Delete', exact: true }))
  expect(controller.getSnapshot().settings?.graphColorGroups).toEqual([
    { id: 'archive', query: 'Archive', color: '#ff8800' },
    { id: 'alpha', query: 'Alpha', color: '#00ff00' },
  ])
  const reopened = createController(); await reopened.syncLocation('/tocktutor/Hub.md')
  expect(reopened.getSnapshot().settings?.graphColorGroups).toEqual(controller.getSnapshot().settings?.graphColorGroups)
})

it('keeps Undo Delete within the sixteen-row limit including unsaved drafts', async () => {
  const { controller } = fixture(); await controller.syncLocation('/tocktutor/Hub.md'); await controller.loadGraph('global')
  controller.updateSettings({ graphColorGroups: Array.from({ length: 16 }, (_, index) => ({ id: `group-${index}`, query: `path:${index}`, color: '#ff8800' })) })
  render(<Graph controller={controller} />); fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  fireEvent.click(within(group()).getByRole('button', { name: 'Delete Group', exact: true }))
  fireEvent.click(screen.getByRole('button', { name: 'Add Group', exact: true }))
  expect((screen.getByRole('button', { name: 'Undo Delete', exact: true }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Undo Delete', exact: true }))
  expect(screen.getAllByRole('group', { name: /^Color Group \d+$/u })).toHaveLength(16)
  expect(controller.getSnapshot().settings?.graphColorGroups).toHaveLength(15)
  fireEvent.click(within(group(15)).getByRole('button', { name: 'Delete Group', exact: true }))
  fireEvent.click(screen.getByRole('button', { name: 'Undo Delete', exact: true }))
  expect(screen.getAllByRole('group', { name: /^Color Group \d+$/u })).toHaveLength(16)
  expect(controller.getSnapshot().settings?.graphColorGroups).toHaveLength(16)
})

it.each([
  [{ id: 'a', query: '', color: '#ff8800' }], [{ id: 'a', query: 'path:', color: '#ff8800' }],
  [{ id: 'a', query: 'Archive', color: 'orange' }], [{ id: 'a'.repeat(65), query: 'Archive', color: '#ff8800' }],
  [{ id: 'a', query: 'Archive', color: '#ff8800' }, { id: 'a', query: 'Hidden', color: '#0066ff' }],
  Array.from({ length: 17 }, (_, index) => ({ id: String(index), query: 'Archive', color: '#ff8800' })),
])('rejects invalid or over-limit rule changes without changing storage or unrelated preferences', async candidate => {
  const { controller, storage, values } = fixture(); await controller.syncLocation('/tocktutor/Hub.md')
  const good: GraphColorGroup[] = [{ id: 'good', query: 'Archive', color: '#ff8800' }]
  expect(controller.updateSettings({ graphColorGroups: good, lineNumbers: true })).toBe(true)
  const raw = values.get(`tocktutor.settings.v1.${vault.id}`)
  expect(controller.updateSettings({ graphColorGroups: candidate })).toBe(false)
  saveTockTutorSettings(storage, vault.id, { graphColorGroups: candidate })
  expect(values.get(`tocktutor.settings.v1.${vault.id}`)).toBe(raw)
  expect(loadTockTutorSettings(storage, vault.id).lineNumbers).toBe(true)
})

it('treats saved IDs as data rather than inherited error-dictionary properties', async () => {
  const { controller, storage } = fixture()
  storage.setItem(`tocktutor.settings.v1.${vault.id}`, JSON.stringify({ graphColorGroups: [{ id: 'constructor', query: 'Archive', color: '#ff8800' }] }))
  await controller.syncLocation('/tocktutor/Hub.md'); await controller.loadGraph('global')
  render(<Graph controller={controller} />); fireEvent.click(screen.getByText('Settings', { selector: 'summary' }))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(dot('Archive/Hidden.md').style.backgroundColor).toBe('rgb(255, 136, 0)')
})

it('loads only bounded valid saved groups without repairing storage and isolates other vaults', async () => {
  const { controller, storage, values } = fixture()
  const raw = JSON.stringify({ graphColorGroups: [{ id: 'good', query: 'Archive', color: '#ff8800' }, { id: 'bad', query: 'path:', color: '#oops' }, { id: 'good', query: 'Hidden', color: '#0066ff' }], lineNumbers: true })
  storage.setItem(`tocktutor.settings.v1.${vault.id}`, raw)
  await controller.syncLocation('/tocktutor/Hub.md')
  expect(controller.getSnapshot().settings?.graphColorGroups).toEqual([{ id: 'good', query: 'Archive', color: '#ff8800' }])
  expect(values.get(`tocktutor.settings.v1.${vault.id}`)).toBe(raw)
  expect(loadTockTutorSettings(storage, `vault:${'e'.repeat(64)}`).graphColorGroups).toEqual([])
})
