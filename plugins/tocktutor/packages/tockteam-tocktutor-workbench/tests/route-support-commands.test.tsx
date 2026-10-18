import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { TockTutorRouteView, type WorkbenchRouteSnapshot } from '../src/route.tsx'

afterEach(cleanup)
const vault = { id: `vault:${'a'.repeat(64)}`, generation: 1 }
const source = '# Keep this draft\n'

it.each([['Open Help', 'TockTutor Help'], ['Show Release Notes', 'Release Notes']])('opens %s as readable in-app information without saving or editing the note', async (command, title) => {
  const edit = vi.fn(), save = vi.fn(), focus = vi.fn()
  function Harness() {
    const [open, setOpen] = useState(true)
    const snapshot: WorkbenchRouteSnapshot = { commandPaletteOpen: open, dispatchDialog: null, documentKind: 'markdown',
      entries: [], focusedPaneId: 'main', message: '', mode: 'source', path: 'Lesson.md', phase: 'ready', revision: `file:${'b'.repeat(64)}`,
      saveStatus: 'unsaved', searchOpen: false, searchQuery: '', source, vault, warnings: [], panes: [{ id: 'main', activePath: 'Lesson.md', tabs: [{ id: 'note', path: 'Lesson.md', dirty: true }] }] }
    return <TockTutorRouteView snapshot={snapshot} onActivateTab={() => {}} onAddPane={() => {}} onEdit={edit}
      onFocusPane={() => {}} onMode={() => {}} onMoveCanvas={() => {}} onSave={save} onSelect={() => {}} onToggleTask={() => {}}
      onFocusEditor={focus} onCloseCommandPalette={() => setOpen(false)} />
  }
  render(<Harness />)
  fireEvent.change(screen.getByRole('combobox', { name: 'Search Commands' }), { target: { value: command } })
  fireEvent.click(await screen.findByRole('option', { name: command, exact: true }))
  const dialog = await screen.findByRole('dialog', { name: title, exact: true })
  expect(within(dialog).getAllByRole('heading').length).toBeGreaterThan(1)
  expect(dialog.textContent).toContain('TockTutor')
  expect(screen.queryByRole('dialog', { name: 'Command Palette' })).toBeNull()
  fireEvent.keyDown(dialog, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog', { name: title, exact: true })).toBeNull())
  expect(edit).not.toHaveBeenCalled()
  expect(save).not.toHaveBeenCalled()
  await waitFor(() => expect(focus).toHaveBeenCalled())
})
