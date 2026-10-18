import { Alert } from '@tockteam/ui/alert'
import { Button } from '@tockteam/ui/button'
import { Input } from '@tockteam/ui/input'
import { ArrowUpDown, ArrowUpNarrowWide, ChevronRight, ListCollapse, Search } from 'lucide-react'
import { useId, useRef, useState, type ReactNode } from 'react'
import { isSafeVaultRelativePath } from './session.ts'
import type { VaultLinksResult } from './types.ts'

type Mention = { path: string; line: number; text: string; match: string }

function mentionTitle(path: string): string {
  return path.split('/').pop()!.replace(/\.(?:md|markdown)$/iu, '')
}

function HighlightedMention({ text, match }: Pick<Mention, 'text' | 'match'>): ReactNode {
  const start = match === '' ? -1 : text.indexOf(match)
  if (start < 0) return text
  return <>{text.slice(0, start)}<mark className="bg-[var(--dsw-specific-markdown-highlight)] text-inherit">{text.slice(start, start + match.length)}</mark>{text.slice(start + match.length)}</>
}

function MentionDisclosure({ title, label, count, open, onToggle, children }: {
  title: string; label?: string; count: number; open: boolean; onToggle(): void; children: ReactNode
}): ReactNode {
  const id = useId()
  return <details className="tockteam-details-disclosure min-w-0" open={open}>
    <summary aria-controls={id} aria-expanded={open} aria-label={`${label ?? title} (${String(count)})`} className="flex min-h-7 cursor-pointer list-none items-center gap-1 rounded px-1 text-sm focus-visible:outline-2 focus-visible:outline-[var(--tt-accent)] [&::-webkit-details-marker]:hidden [&_svg]:size-3 [&_svg]:shrink-0" onClick={event => { event.preventDefault(); onToggle() }} role="button">
      <ChevronRight aria-hidden="true" className="tockteam-disclosure-chevron text-[var(--tt-muted)]" />
      <span className="min-w-0 flex-1 truncate">{title}</span>
      <span className="shrink-0 text-xs tabular-nums text-[var(--tt-muted)]">{String(count)}</span>
    </summary>
    <div aria-hidden={!open} id={id} ref={node => { if (node) node.inert = !open }} className="min-w-0">{children}</div>
  </details>
}

function BacklinksList({ links, onSelect }: { links: VaultLinksResult; onSelect(path: string): void }): ReactNode {
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [moreContext, setMoreContext] = useState(true)
  const [descending, setDescending] = useState(false)
  const [sections, setSections] = useState({ linked: true, unlinked: false })
  const [closedGroups, setClosedGroups] = useState<ReadonlySet<string>>(new Set())
  const searchButton = useRef<HTMLButtonElement>(null)
  const linked: Mention[] = links.backlinkDetails.map(link => ({ path: link.sourcePath, line: link.line, text: link.displayText || link.authoredTarget, match: link.displayText || link.authoredTarget }))
  const unlinked: Mention[] = (links.unlinkedMentions ?? []).map(mention => ({ path: mention.sourcePath, line: mention.line, text: mention.snippet || mention.matchedText, match: mention.matchedText }))
  const filter = query.trim().toLocaleLowerCase()
  const groups = (mentions: Mention[]): Array<[string, Mention[]]> => {
    const result = new Map<string, Mention[]>()
    for (const mention of mentions) {
      if (!isSafeVaultRelativePath(mention.path) || (filter && !`${mention.path}\n${mention.text}`.toLocaleLowerCase().includes(filter))) continue
      const entries = result.get(mention.path) ?? []
      entries.push(mention)
      result.set(mention.path, entries)
    }
    return [...result].sort(([a], [b]) => (mentionTitle(a).localeCompare(mentionTitle(b)) || a.localeCompare(b)) * (descending ? -1 : 1))
  }
  const linkedGroups = groups(linked), unlinkedGroups = groups(unlinked)
  const keys = [...linkedGroups.map(([path]) => `linked:${path}`), ...unlinkedGroups.map(([path]) => `unlinked:${path}`)]
  const allCollapsed = keys.length > 0 && keys.every(key => closedGroups.has(key))
  const section = (kind: 'linked' | 'unlinked', entries: Array<[string, Mention[]]>): ReactNode => {
    const name = kind === 'linked' ? 'Linked' : 'Unlinked'
    const count = entries.reduce((sum, [, mentions]) => sum + mentions.length, 0)
    return <MentionDisclosure title={`${name} Mentions`} count={count} open={sections[kind]} onToggle={() => { setSections(previous => ({ ...previous, [kind]: !previous[kind] })) }}>
      <div className="grid min-w-0 gap-1">
        {entries.map(([path, mentions]) => {
          const key = `${kind}:${path}`
          return <MentionDisclosure key={path} title={mentionTitle(path)} label={`Mentions from ${path}`} count={mentions.length} open={!closedGroups.has(key)} onToggle={() => { setClosedGroups(previous => { const next = new Set(previous); if (next.has(key)) next.delete(key); else next.add(key); return next }) }}>
            <div className="grid min-w-0 gap-1 py-0.5">
              {mentions.map((mention, index) => <Button unstyled aria-label={`Open ${name} Mention ${path}`} className="block w-full min-w-0 cursor-pointer rounded border border-[var(--tt-border)] bg-[var(--tt-bg)] px-3 py-2 text-left font-[inherit] text-xs leading-4 text-[var(--tt-text)] hover:bg-[var(--tt-selected)] focus-visible:outline-2 focus-visible:outline-[var(--tt-accent)]" key={`${String(mention.line)}:${String(index)}`} onClick={() => { onSelect(path) }} title={`${path} · line ${String(mention.line)}`} type="button">
                <span className="line-clamp-1 [overflow-wrap:anywhere] data-[context=true]:line-clamp-none" data-context={moreContext}><HighlightedMention text={mention.text} match={mention.match} /></span>
              </Button>)}
            </div>
          </MentionDisclosure>
        })}
        {entries.length === 0 && <span className="px-4 py-1 text-xs text-[var(--tt-muted)]">{filter ? `No matching ${kind} mentions.` : `No ${kind} mentions.`}</span>}
      </div>
    </MentionDisclosure>
  }
  const toolbarClass = 'flex size-7 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-0 text-[var(--tt-muted)] hover:bg-[var(--tt-selected)] focus-visible:outline-2 focus-visible:outline-[var(--tt-accent)] aria-pressed:bg-[var(--tt-selected)] [&_svg]:size-[18px]'
  return <div className="tocktutor-backlinks grid min-w-0 gap-4">
    <div className="flex min-h-8 items-center justify-center gap-1" role="toolbar" aria-label="Backlinks Controls">
      <Button unstyled aria-label={allCollapsed ? 'Expand All' : 'Collapse All'} className={toolbarClass} disabled={keys.length === 0} onClick={() => { setClosedGroups(allCollapsed ? new Set() : new Set(keys)) }} type="button"><ListCollapse aria-hidden="true" data-icon="inline-start" /></Button>
      <Button unstyled aria-label="Show More Context" aria-pressed={moreContext} className={toolbarClass} onClick={() => { setMoreContext(value => !value) }} type="button"><ArrowUpDown aria-hidden="true" data-icon="inline-start" /></Button>
      <Button unstyled aria-label="Reverse File Name Sort" aria-pressed={descending} className={toolbarClass} onClick={() => { setDescending(value => !value) }} title={descending ? 'File Name (Z to A)' : 'File Name (A to Z)'} type="button"><ArrowUpNarrowWide aria-hidden="true" data-icon="inline-start" /></Button>
      <Button unstyled aria-label="Search Backlinks" aria-pressed={searchOpen} className={toolbarClass} onClick={() => { setSearchOpen(value => !value); setQuery('') }} ref={searchButton} type="button"><Search aria-hidden="true" data-icon="inline-start" /></Button>
    </div>
    {searchOpen && <Input aria-label="Filter Backlinks" autoFocus onChange={event => { setQuery(event.target.value); if (event.target.value.trim()) setSections({ linked: true, unlinked: true }) }} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setSearchOpen(false); setQuery(''); searchButton.current?.focus() } }} placeholder="Filter backlinks…" type="search" value={query} />}
    {section('linked', linkedGroups)}
    {section('unlinked', unlinkedGroups)}
    {(links.complete === false || links.truncated) && <Alert unstyled className="text-xs text-[var(--tt-muted)]" role="status">Results are incomplete because the vault scan reached its limit.</Alert>}
  </div>
}

/** Shared mention list for the relationship panel and document footer. */
export function NoteBacklinks(props: {
  links: VaultLinksResult | null | undefined
  loading?: boolean
  onSelect(path: string): void
  onRetry: (() => void) | undefined
}): ReactNode {
  if (props.loading) return <Alert unstyled role="status">Loading backlinks…</Alert>
  if (props.links == null) return <Alert unstyled role="status">Backlinks are unavailable. <Button unstyled className="underline" disabled={props.onRetry === undefined} onClick={props.onRetry} type="button">Retry</Button></Alert>
  return <BacklinksList key={`${String(props.links.generation)}:${props.links.path}`} links={props.links} onSelect={props.onSelect} />
}

export function NoteOutgoingLinks(props: Parameters<typeof NoteBacklinks>[0]): ReactNode {
  if (props.loading) return <Alert unstyled role="status">Loading outgoing links…</Alert>
  if (!props.links) return <Alert unstyled role="status">Outgoing links are unavailable. <Button onClick={props.onRetry} disabled={!props.onRetry} variant="ghost">Retry</Button></Alert>
  return <div className="grid gap-2">
    {props.links.outgoingDetails.map((link, index) => <div key={`${link.line}:${index}`} className="min-w-0 text-xs">
      {link.status === 'resolved' && link.resolvedPath && isSafeVaultRelativePath(link.resolvedPath) && /\.(?:md|markdown|canvas|base)$/iu.test(link.resolvedPath)
        ? <Button unstyled className="w-full truncate rounded p-1 text-left hover:bg-[var(--tt-selected)]" onClick={() => { props.onSelect(link.resolvedPath!) }} type="button">{link.displayText || link.authoredTarget} · {link.resolvedPath}</Button>
        : <span>{link.displayText || link.authoredTarget} · {link.status === 'resolved' ? 'Unsupported Target' : link.status === 'ambiguous' ? 'Ambiguous Target' : 'Unresolved Target'}</span>}
    </div>)}
    {props.links.outgoingDetails.length === 0 && <p>No outgoing links.</p>}
    {(props.links.complete === false || props.links.truncated) && <Alert unstyled role="status">Results are incomplete because the vault scan reached its limit.</Alert>}
  </div>
}
