import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { expect, it } from 'vitest'
import { TockTutorRouteView } from '../src/route.tsx'
import { fixture } from './graph-preferences-fixture.tsx'

function Harness({ controller }: ReturnType<typeof fixture>) {
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  return <TockTutorRouteView snapshot={snapshot} paneController={controller}
    onActivateTab={(pane, path, id) => { void controller.activateTab(pane, path, id) }}
    onAddPane={() => {}}
    onEdit={source => controller.edit(source)}
    onFocusPane={id => { void controller.focusPane(id) }}
    onMode={mode => controller.setMode(mode)}
    onSave={() => { void controller.save() }}
    onSelect={path => { void controller.select(path) }}
    onMoveCanvas={() => {}}
    onToggleTask={() => {}}
    onCreateNoteInCurrentTab={path => controller.createPaletteDocument('note-current', path)}
    onSettingsChange={change => { controller.updateSettings(change) }}
    onOpenCommandPalette={() => controller.setCommandPaletteOpen(true)}
    onCloseCommandPalette={() => controller.setCommandPaletteOpen(false)}
    onFocusEditor={() => document.querySelector<HTMLElement>('.cm-content')?.focus()}
    onLoadGraph={mode => { void controller.loadGraph(mode) }} />
}

it('loads and renders the graph when opened from Workspace', async () => {
  const state = fixture()
  await state.controller.syncLocation('/tocktutor/Hub.md')
  state.controller.setMode('reading')
  render(<Harness {...state} />)

  fireEvent.pointerDown(screen.getByRole('button', { name: 'Workspace', exact: true }), { button: 0, ctrlKey: false })
  fireEvent.click(screen.getByRole('menuitem', { name: 'Graph View', exact: true }))

  await waitFor(() => expect(screen.getByLabelText('Workbench Utilities').getAttribute('data-view')).toBe('graph'))
  expect(state.requests).toHaveLength(1)
  expect(await screen.findByLabelText('Hub.md Graph Node')).toBeTruthy()
})
