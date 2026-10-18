import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NoteBacklinks, NoteOutgoingLinks } from '../src/note-backlinks.tsx'
import type { VaultLinksResult } from '../src/types.ts'

const links: VaultLinksResult = {
  path: 'Note.md', generation: 1, complete: true, cursor: null,
  backlinks: ['Studies/Zebra.md', 'Studies/Alpha.md'], outgoing: [], outgoingDetails: [],
  backlinkDetails: [
    { sourcePath: 'Studies/Zebra.md', line: 4, authoredTarget: 'Note', displayText: 'Note', normalizedTarget: 'Note', resolvedPath: 'Note.md', fragment: null, status: 'resolved', kind: 'wiki' },
    { sourcePath: 'Studies/Zebra.md', line: 7, authoredTarget: 'Note', displayText: 'Note', normalizedTarget: 'Note', resolvedPath: 'Note.md', fragment: null, status: 'resolved', kind: 'wiki' },
    { sourcePath: 'Studies/Alpha.md', line: 3, authoredTarget: 'Note', displayText: 'Note', normalizedTarget: 'Note', resolvedPath: 'Note.md', fragment: null, status: 'resolved', kind: 'wiki' },
  ],
  unlinkedMentions: [{ sourcePath: 'Mention.md', line: 3, identifierKind: 'basename', matchedText: 'Note', snippet: 'Note is our shared Markdown rendering note.' }],
  scan: { bytes: 128, entries: 3, files: 3 }, tagRelations: [], truncated: false, truncationReason: null, warnings: [],
}

afterEach(cleanup)

describe('Backlinks', () => {
  it('shows a compact toolbar and groups mentions by note with counts, highlights and source navigation', () => {
    const onSelect = vi.fn()
    render(<NoteBacklinks links={links} onSelect={onSelect} onRetry={undefined} />)
    const toolbar = screen.getByRole('toolbar', { name: 'Backlinks Controls' })
    expect(within(toolbar).getAllByRole('button')).toHaveLength(4)
    expect(within(toolbar).getByRole('button', { name: 'Collapse All' })).toBeDefined()
    const zebra = screen.getByRole('button', { name: 'Mentions from Studies/Zebra.md (2)' })
    expect(zebra.textContent).toContain('Zebra')
    expect(zebra.textContent).not.toContain('.md')
    expect(zebra.getAttribute('aria-expanded')).toBe('true')
    const mentions = screen.getAllByRole('button', { name: 'Open Linked Mention Studies/Zebra.md' })
    expect(mentions).toHaveLength(2)
    expect(mentions[0]!.querySelector('mark')?.textContent).toBe('Note')
    fireEvent.click(mentions[0]!)
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('Studies/Zebra.md')
    expect(screen.getByRole('button', { name: 'Unlinked Mentions (1)' }).getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: 'Unlinked Mentions (1)' }))
    const unlinked = screen.getByRole('button', { name: 'Open Unlinked Mention Mention.md' })
    expect(unlinked.querySelector('mark')?.textContent).toBe('Note')
    expect(unlinked.textContent).toBe('Note is our shared Markdown rendering note.')
    fireEvent.click(unlinked)
    expect(onSelect).toHaveBeenLastCalledWith('Mention.md')
  })

  it('sorts by displayed file name rather than folder and reverses without losing disclosure state', () => {
    const sortedLinks = { ...links, backlinks: ['A/Zebra.md', 'Z/Alpha.md'], backlinkDetails: links.backlinkDetails.map(link => ({ ...link, sourcePath: link.sourcePath.endsWith('Zebra.md') ? 'A/Zebra.md' : 'Z/Alpha.md' })) }
    render(<NoteBacklinks links={sortedLinks} onSelect={vi.fn()} onRetry={undefined} />)
    const groupNames = () => screen.getAllByRole('button', { name: /^Mentions from/ }).map(button => button.getAttribute('aria-label'))
    expect(groupNames()).toEqual(['Mentions from Z/Alpha.md (1)', 'Mentions from A/Zebra.md (2)'])
    fireEvent.click(screen.getByRole('button', { name: 'Mentions from A/Zebra.md (2)' }))
    fireEvent.click(screen.getByRole('button', { name: 'Reverse File Name Sort' }))
    expect(groupNames()).toEqual(['Mentions from A/Zebra.md (2)', 'Mentions from Z/Alpha.md (1)'])
    expect(screen.getByRole('button', { name: 'Mentions from A/Zebra.md (2)' }).getAttribute('aria-expanded')).toBe('false')
  })

  it('filters names and preview text, keeps disclosures operable, and returns focus on Escape', () => {
    render(<NoteBacklinks links={links} onSelect={vi.fn()} onRetry={undefined} />)
    fireEvent.click(screen.getByRole('button', { name: 'Search Backlinks' }))
    const input = screen.getByRole('searchbox', { name: 'Filter Backlinks' })
    fireEvent.change(input, { target: { value: 'markdown' } })
    expect(screen.queryByRole('button', { name: 'Mentions from Studies/Zebra.md (2)' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Unlinked Mentions (1)' }).getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Unlinked Mentions (1)' }))
    expect(screen.getByRole('button', { name: 'Unlinked Mentions (1)' }).getAttribute('aria-expanded')).toBe('false')
    fireEvent.change(input, { target: { value: 'STUDIES/zebra' } })
    expect(screen.getByRole('button', { name: 'Mentions from Studies/Zebra.md (2)' })).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Mentions from Studies/Alpha.md (1)' })).toBeNull()
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByRole('searchbox')).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Search Backlinks' }))
    expect(screen.getByRole('button', { name: 'Linked Mentions (3)' })).toBeDefined()
  })

  it('collapses and expands note groups without closing sections or discarding their content', () => {
    render(<NoteBacklinks links={links} onSelect={vi.fn()} onRetry={undefined} />)
    fireEvent.click(screen.getByRole('button', { name: 'Collapse All' }))
    const zebra = screen.getByRole('button', { name: 'Mentions from Studies/Zebra.md (2)' })
    expect(zebra.getAttribute('aria-expanded')).toBe('false')
    const content = document.getElementById(zebra.getAttribute('aria-controls')!)!
    expect(content.inert).toBe(true)
    expect(content.getAttribute('aria-hidden')).toBe('true')
    expect(content.textContent).toBe('NoteNote')
    expect(screen.queryByRole('button', { name: 'Open Linked Mention Studies/Zebra.md' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Linked Mentions (3)' }).getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Unlinked Mentions (1)' }))
    expect(screen.queryByRole('button', { name: 'Open Unlinked Mention Mention.md' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Expand All' }))
    expect(content.inert).toBe(false)
    expect(screen.getAllByRole('button', { name: 'Open Linked Mention Studies/Zebra.md' })).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Open Unlinked Mention Mention.md' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Show More Context' }))
    expect(screen.getByRole('button', { name: 'Show More Context' }).getAttribute('aria-pressed')).toBe('false')
  })

  it('resets filter and disclosures when the bound note or vault generation changes', () => {
    const { rerender } = render(<NoteBacklinks links={links} onSelect={vi.fn()} onRetry={undefined} />)
    fireEvent.click(screen.getByRole('button', { name: 'Collapse All' }))
    fireEvent.click(screen.getByRole('button', { name: 'Search Backlinks' }))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'no results' } })
    expect(screen.getByText('No matching linked mentions.')).toBeDefined()
    rerender(<NoteBacklinks links={{ ...links, path: 'Next.md' }} onSelect={vi.fn()} onRetry={undefined} />)
    expect(screen.queryByRole('searchbox')).toBeNull()
    expect(screen.getByRole('button', { name: 'Mentions from Studies/Zebra.md (2)' }).getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Collapse All' }))
    rerender(<NoteBacklinks links={{ ...links, path: 'Next.md', generation: 2 }} onSelect={vi.fn()} onRetry={undefined} />)
    expect(screen.getByRole('button', { name: 'Mentions from Studies/Zebra.md (2)' }).getAttribute('aria-expanded')).toBe('true')
  })

  it('keeps unavailable, loading, empty and incomplete-result feedback explicit', () => {
    const onRetry = vi.fn()
    const { rerender } = render(<NoteBacklinks links={null} onSelect={vi.fn()} onRetry={onRetry} />)
    expect(screen.getByRole('status').textContent).toContain('unavailable')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledOnce()
    rerender(<NoteBacklinks links={null} loading onSelect={vi.fn()} onRetry={undefined} />)
    expect(screen.getByRole('status').textContent).toContain('Loading backlinks')
    rerender(<NoteBacklinks links={{ ...links, backlinkDetails: [], unlinkedMentions: [], complete: false }} onSelect={vi.fn()} onRetry={undefined} />)
    expect((screen.getByRole('button', { name: 'Collapse All' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText('No linked mentions.')).toBeDefined()
    expect(screen.getByRole('status').textContent).toContain('Results are incomplete')
    fireEvent.click(screen.getByRole('button', { name: 'Unlinked Mentions (0)' }))
    expect(screen.getByText('No unlinked mentions.')).toBeDefined()
  })

  it('keeps preview markup inert and never exposes unsafe source navigation or invented highlights', () => {
    const onSelect = vi.fn()
    const snippet = '<img src=x onerror=alert(1)> Note <script>danger()</script>'
    render(<NoteBacklinks links={{ ...links, backlinkDetails: [{ ...links.backlinkDetails[0]!, sourcePath: '../Outside.md' }], unlinkedMentions: [{ ...links.unlinkedMentions![0]!, matchedText: 'Missing', snippet }] }} onSelect={onSelect} onRetry={undefined} />)
    expect(screen.queryByRole('button', { name: /Outside/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Unlinked Mentions (1)' }))
    const preview = screen.getByRole('button', { name: 'Open Unlinked Mention Mention.md' })
    expect(preview.textContent).toBe(snippet)
    expect(preview.querySelector('img,script,mark')).toBeNull()
    fireEvent.click(preview)
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('Mention.md')
  })

  it('retains outgoing-link resolution and safe navigation independently of Backlinks', () => {
    const onSelect = vi.fn()
    render(<NoteOutgoingLinks links={{ ...links, outgoingDetails: [{ ...links.backlinkDetails[0]!, sourcePath: 'Note.md', resolvedPath: 'Destination.md' }, { ...links.backlinkDetails[0]!, status: 'unresolved', resolvedPath: null }] }} onSelect={onSelect} onRetry={undefined} />)
    fireEvent.click(screen.getByRole('button', { name: 'Note · Destination.md' }))
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('Destination.md')
    expect(screen.getByText('Note · Unresolved Target')).toBeDefined()
    expect(screen.queryByRole('toolbar')).toBeNull()
  })
})
