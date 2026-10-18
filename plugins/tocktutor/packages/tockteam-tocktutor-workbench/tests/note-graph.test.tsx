import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useState, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NoteGraphPanel } from '../src/note-graph.tsx'
import type { WorkbenchRouteSnapshot } from '../src/route.tsx'

function snapshot(change: Partial<WorkbenchRouteSnapshot> = {}): WorkbenchRouteSnapshot {
  return {
    graph: { edges: [], path: 'Notes/One.md' },
    graphLayout: [{ depth: 0, path: 'Notes/One.md', x: 0, y: 0 }],
    graphMode: 'global',
    path: 'Notes/One.md',
    settings: { graphDepth: 2, graphIncludeOrphans: true, graphIncludeTags: false, graphIncludeAttachments: false, graphQuery: '', graphGroupBy: 'none', graphColorBy: 'none' },
    ...change,
  } as WorkbenchRouteSnapshot
}

afterEach(cleanup)

describe('Graph Toolbar', () => {
  it('declares borderless controls over the same semantic fill as the sidebar', () => {
    render(<NoteGraphPanel snapshot={snapshot()} />)
    const toolbar = screen.getByLabelText('Graph Toolbar')
    // Declaration regression only; the Electron proof checks actual painted borders and colors.
    expect(toolbar.classList.contains('border-0')).toBe(true)
    expect(toolbar.classList.contains('bg-[var(--tockteam-shell-chrome,var(--tt-panel))]')).toBe(true)
    const controls = [
      within(toolbar).getByRole('button', { name: 'Global', exact: true }),
      within(toolbar).getByRole('button', { name: 'Local', exact: true }),
      within(toolbar).getByText('Settings', { selector: 'summary' }),
    ]
    for (const control of controls) {
      expect(control.classList.contains('border-0')).toBe(true)
      expect(control.classList.contains('bg-transparent')).toBe(true)
    }
    expect(controls[0]!.classList.contains('aria-pressed:font-semibold')).toBe(true)
    expect(controls[0]!.getAttribute('aria-pressed')).toBe('true')
    expect(controls[1]!.getAttribute('aria-pressed')).toBe('false')
  })

  it('retains scope selection, unavailable local scope, and linked local-only controls', () => {
    function Graph(): ReactNode {
      const [graphMode, setGraphMode] = useState<'global' | 'local'>('global')
      return <NoteGraphPanel snapshot={snapshot({ graphMode })} onLoadGraph={setGraphMode} />
    }
    const view = render(<Graph />)
    fireEvent.click(screen.getByRole('button', { name: 'Local', exact: true }))
    expect(screen.getByRole('button', { name: 'Local', exact: true }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Global', exact: true }).getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: 'Global', exact: true }))
    expect(screen.getByRole('button', { name: 'Global', exact: true }).getAttribute('aria-pressed')).toBe('true')

    const onLoadGraph = vi.fn()
    view.rerender(<NoteGraphPanel snapshot={snapshot({ path: null })} onLoadGraph={onLoadGraph} />)
    expect((screen.getByRole('button', { name: 'Local', exact: true }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Local', exact: true }))
    expect(onLoadGraph).not.toHaveBeenCalled()

    view.rerender(<NoteGraphPanel snapshot={snapshot({ path: 'Library.base' })} onLoadGraph={onLoadGraph} />)
    expect((screen.getByRole('button', { name: 'Local', exact: true }) as HTMLButtonElement).disabled).toBe(true)
    view.rerender(<NoteGraphPanel snapshot={snapshot({ path: 'Board.canvas' })} onLoadGraph={onLoadGraph} />)
    expect((screen.getByRole('button', { name: 'Local', exact: true }) as HTMLButtonElement).disabled).toBe(false)

    view.rerender(<NoteGraphPanel localOnly snapshot={snapshot({ graphMode: 'local' })} />)
    expect(screen.queryByRole('button', { name: 'Global', exact: true })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Local', exact: true })).toBeNull()
    expect(screen.getByText('Settings', { selector: 'summary' })).toBeTruthy()
  })

  it('retains settings changes, zoom, pan, and reset', () => {
    const onSettingsChange = vi.fn()
    render(<NoteGraphPanel snapshot={snapshot()} onSettingsChange={onSettingsChange} />)
    const settings = screen.getByText('Settings', { selector: 'summary' })
    fireEvent.click(settings)
    expect(settings.closest('details')!.open).toBe(true)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Orphans' }))
    fireEvent.change(screen.getByLabelText('Filter Graph Note Paths'), { target: { value: 'One' } })
    fireEvent.change(screen.getByLabelText('Group Graph Nodes'), { target: { value: 'folder' } })
    expect(onSettingsChange).toHaveBeenCalledWith({ graphIncludeOrphans: false })
    expect(onSettingsChange).toHaveBeenCalledWith({ graphQuery: 'One' })
    expect(onSettingsChange).toHaveBeenCalledWith({ graphGroupBy: 'folder' })
    const layer = screen.getByLabelText('Global Graph Canvas').querySelector<HTMLElement>('[data-graph-layer]')!
    fireEvent.click(screen.getByRole('button', { name: 'Zoom Graph In' }))
    fireEvent.click(screen.getByRole('button', { name: 'Pan Graph Right' }))
    expect(layer.style.transform).toBe('translate(20px, 0px) scale(1.25)')
    fireEvent.click(screen.getByRole('button', { name: 'Reset Graph Viewport' }))
    expect(layer.style.transform).toBe('translate(0px, 0px) scale(1)')
    fireEvent.click(settings)
    expect(settings.closest('details')!.open).toBe(false)
  })

  it('keeps tag and attachment nodes visible without offering unavailable note actions', () => {
    const open = vi.fn(), copy = vi.fn()
    render(<NoteGraphPanel snapshot={snapshot({ graphLayout: [
      { path: 'Notes/One.md', depth: null, x: 0, y: 0 },
      { path: 'tag:review', depth: null, x: 30, y: 30 },
      { path: 'pic.png', depth: null, x: 60, y: 60 },
    ] })} onOpenGraphNode={open} onCopyGraphPath={copy} />)
    for (const path of ['tag:review', 'pic.png']) {
      const node = screen.getByRole('button', { name: `${path} Graph Node` }) as HTMLButtonElement
      expect(node.disabled).toBe(true)
      fireEvent.click(node)
    }
    expect(open).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('Graph Nodes (3)', { selector: 'summary' }))
    for (const path of ['tag:review', 'pic.png']) {
      expect((screen.getByRole('button', { name: `Open Note ${path}` }) as HTMLButtonElement).disabled).toBe(true)
      expect((screen.getByRole('button', { name: `Open Local Graph ${path}` }) as HTMLButtonElement).disabled).toBe(true)
      fireEvent.click(screen.getByRole('button', { name: `Copy Graph Path ${path}` }))
      expect(copy).toHaveBeenLastCalledWith(path)
    }
    fireEvent.click(screen.getByRole('button', { name: 'Notes/One.md Graph Node' }))
    expect(open).toHaveBeenCalledWith('Notes/One.md', 'note')
    fireEvent.click(screen.getByRole('button', { name: 'Open Local Graph Notes/One.md' }))
    expect(open).toHaveBeenCalledWith('Notes/One.md', 'local')
  })
})
