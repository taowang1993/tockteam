import { Alert } from '@tockteam/ui/alert'
import { Button } from '@tockteam/ui/button'
import { Checkbox } from '@tockteam/ui/checkbox'
import { Input } from '@tockteam/ui/input'
import { Label } from '@tockteam/ui/label'
import { NativeSelect, NativeSelectOption } from '@tockteam/ui/native-select'
import { Tooltip, TooltipContent, TooltipTrigger } from '@tockteam/ui/tooltip'
import type { ReactNode } from 'react'
import { AttachmentPreviewContent } from './attachment-preview.tsx'
import { ExecutableBaseView } from './base-executable-view.tsx'
import { CanvasBoard } from './canvas-board.tsx'
import { BUILTIN_TEMPLATES } from './capture.ts'
import type { Bookmark } from './bookmarks.ts'
import { renderMarkdownHtml } from './rich-markdown.ts'
import type { TockTutorRouteViewProps } from './route.tsx'
import { MAX_PANE_GROUPS } from './session.ts'
import { NoteGraphPanel } from './note-graph.tsx'
import { NoteOutlinePanel } from './note-outline.tsx'
import { NoteBacklinks, NoteOutgoingLinks } from './note-backlinks.tsx'
import { VaultProperties } from './vault-properties.tsx'
import { VaultTags } from './vault-tags.tsx'
import { WorkbenchGlyph } from './workbench-glyph.tsx'

export type WorkbenchUtilityView = 'attachments' | 'backlinks' | 'outgoing-links' | 'bookmarks' | 'extensions' | 'graph' | 'outline' | 'properties' | 'recovery' | 'tags' | 'tools' | 'web' | 'workspace'

const UTILITY_TITLES: Record<WorkbenchUtilityView, string> = {
  attachments: 'Attachments and Embeds',
  extensions: 'Reviews and Actions',
  graph: 'Graph View',
  backlinks: 'Backlinks',
  'outgoing-links': 'Outgoing Links',
  bookmarks: 'Bookmarks',
  outline: 'Outline',
  properties: 'Properties',
  tags: 'Tags',
  recovery: 'File Recovery',
  tools: 'Note Tools',
  web: 'Web Viewer',
  workspace: 'Workspaces and Panes',
}

export type WorkbenchUtilitiesProps = TockTutorRouteViewProps & {
  onClose(): void
  view: WorkbenchUtilityView | null
}

export function WorkbenchBookmarks(props: {
  snapshot: TockTutorRouteViewProps['snapshot']
  onOpenBookmark: TockTutorRouteViewProps['onOpenBookmark']
  onOpenExternalUrl: TockTutorRouteViewProps['onOpenExternalUrl']
  onRemoveBookmark: TockTutorRouteViewProps['onRemoveBookmark']
}): ReactNode {
  const bookmarkRow = (bookmark: Bookmark): ReactNode => (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-1" key={bookmark.id}>
      {bookmark.kind === 'group'
        ? <span className="truncate px-2 py-1.5 text-xs font-medium">{bookmark.title}</span>
        : <Button unstyled className="truncate rounded-md border-0 bg-transparent px-2 py-1.5 text-left text-xs hover:bg-[var(--tt-selected)] focus-visible:bg-[var(--tt-selected)]" disabled={bookmark.kind === 'graph' || (bookmark.kind === 'link' && props.onOpenExternalUrl === undefined)} onClick={() => { props.onOpenBookmark?.(bookmark.id) }} type="button">{bookmark.title} · {bookmark.kind}{bookmark.missing === true ? ' · Missing' : ''}</Button>}
      <Button unstyled aria-label={`Remove Bookmark ${bookmark.title}`} className="rounded border border-[var(--tt-border)] bg-transparent px-2 py-1 text-xs" disabled={!props.onRemoveBookmark} onClick={() => { props.onRemoveBookmark?.(bookmark.id) }} type="button">Remove</Button>
    </div>
  )
  return <section aria-label="Bookmarks" className="grid gap-1 p-2">
    {(props.snapshot.bookmarks ?? []).map(bookmark => bookmark.kind === 'group'
      ? <div aria-label={bookmark.title} className="grid gap-1" key={bookmark.id} role="group">{bookmarkRow(bookmark)}<div className="ml-2 grid gap-1 border-l border-[var(--tt-border)] pl-2">{bookmark.children.map(bookmarkRow)}</div></div>
      : bookmarkRow(bookmark))}
    {(props.snapshot.bookmarks?.length ?? 0) === 0 && <span className="text-xs text-[var(--tt-muted)]">No bookmarks.</span>}
  </section>
}

/** Note information and vault indexes share the existing right-sidebar owner. */
export function WorkbenchSidebarViews(props: TockTutorRouteViewProps & { view: WorkbenchUtilityView | null }): ReactNode {
  const { snapshot, view } = props
  const open = view === 'outline' || view === 'backlinks' || view === 'outgoing-links' || view === 'properties' || view === 'tags'
  const links = snapshot.links?.path === snapshot.path ? snapshot.links : null
  const backlinkLinks = links?.generation === snapshot.vault?.generation ? links : null
  const pane = snapshot.panes.find(candidate => candidate.id === snapshot.focusedPaneId)
  return <div className="flex h-full min-h-0 flex-col [&[hidden]]:hidden" hidden={!open} {...(open ? {} : { inert: '' })}>
    {view !== 'backlinks' && <header className="flex h-10 shrink-0 items-center border-b border-[var(--tt-border)] px-3"><h2 className="m-0 text-sm">{view === 'properties' ? 'All Properties' : view === null ? '' : UTILITY_TITLES[view]}</h2></header>}
    <div className={`min-h-0 flex-1 overflow-auto ${view === 'backlinks' ? 'px-2 pb-3 pt-1 [scrollbar-gutter:stable]' : 'p-3'}`}>
      <section aria-label="Outline" hidden={view !== 'outline'}>{view === 'outline' && <NoteOutlinePanel snapshot={snapshot} onJumpToLine={props.onJumpToLine} />}</section>
      <section aria-label="Backlinks" hidden={view !== 'backlinks'}><NoteBacklinks key={`${snapshot.vault?.id}:${snapshot.vault?.generation}:${snapshot.focusedPaneId}:${pane?.activeTabId ?? ''}:${snapshot.path}`} links={backlinkLinks} loading={snapshot.linksLoading === true} onRetry={props.onLoadRelationships} onSelect={props.onSelect} /></section>
      <section aria-label="Outgoing Links" hidden={view !== 'outgoing-links'}><NoteOutgoingLinks links={links} loading={snapshot.linksLoading === true} onRetry={props.onLoadRelationships} onSelect={props.onSelect} /></section>
      <section aria-label="Tags" hidden={view !== 'tags'}><VaultTags key={snapshot.vault?.id ?? 'inactive'} tags={snapshot.facets?.tags ?? []} onSearch={tag => { props.onOpenSearch?.(); props.onSearchChange?.(`tag:${tag}`); props.onSearchMode?.('query'); props.onRunSearch?.() }} /></section>
      <section aria-label="All Properties" hidden={view !== 'properties'}><VaultProperties key={snapshot.vault?.id ?? 'inactive'} properties={snapshot.facets?.properties ?? []} onSearch={key => { props.onOpenSearch?.(); props.onSearchChange?.(`[${key}]`); props.onRunSearch?.() }} /></section>
    </div>
  </div>
}

export function WorkbenchUtilities(props: WorkbenchUtilitiesProps): ReactNode {
  const { snapshot } = props
  const open = props.view !== null && props.view !== 'recovery'
  return (
        <aside
          aria-hidden={!open}
          aria-label="Workbench Utilities"
          className={`tocktutor-right-panel invisible grid min-h-0 min-w-0 w-0 translate-x-6 auto-rows-max grid-rows-[40px] overflow-x-hidden overflow-y-auto border-l border-[var(--tt-border)] bg-[var(--tt-panel)] data-[open=false]:border-l-0 opacity-0 shadow-none transition-[width,opacity,transform,visibility] [transition-duration:420ms,300ms,460ms,0s] [transition-timing-function:cubic-bezier(.16,1,.3,1),cubic-bezier(.16,1,.3,1),cubic-bezier(.16,1,.3,1),linear] [transition-delay:0s,0s,0s,420ms] pointer-events-none data-[open=true]:visible data-[open=true]:w-[min(300px,calc(100vw-262px))] data-[open=true]:translate-x-0 data-[open=true]:opacity-100 data-[open=true]:[transition-delay:0s] data-[open=true]:pointer-events-auto [&>:not(.tocktutor-assistant-resize)]:min-w-[min(300px,calc(100vw-262px))] ${props.view === 'graph' ? 'z-20 !absolute !inset-y-0 !right-0 !left-[var(--tocktutor-sidebar-width)] !h-auto !w-auto !translate-x-0 !visible !overflow-hidden !border-l-0 !opacity-100 !pointer-events-auto [&>:not(.tocktutor-assistant-resize)]:min-w-0' : ''}`}
          data-open={open}
          data-view={props.view ?? undefined}
          {...(open ? {} : { inert: '' })}
        >
          <header className="flex items-center justify-between border-b border-[var(--tt-border)] px-3">
            <h2 className="m-0 text-sm">{props.view === null ? 'Note Tools' : UTILITY_TITLES[props.view]}</h2>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button unstyled aria-label="Close Utility Panel" className="border-0 bg-transparent p-[5px]" onClick={props.onClose} type="button"><WorkbenchGlyph kind="close" /></Button>
              </TooltipTrigger>
              <TooltipContent>Close Utility Panel</TooltipContent>
            </Tooltip>
          </header>
          <section aria-label="Web Viewer" className="min-h-80 p-3" hidden={props.view !== 'web'}>
            <div className="flex min-h-72 flex-col">{props.webViewerPanel ?? <Alert unstyled role="status">Web Viewer is unavailable.</Alert>}</div>
          </section>
          <div className="absolute inset-x-0 top-10 bottom-0" hidden={props.view !== 'graph'}>
            <NoteGraphPanel {...props} />
          </div>
          <section aria-label="Resolved Embeds" className="p-3" hidden={props.view !== 'attachments'}>
            <h2 className="m-0 text-sm">Resolved Embeds</h2>
            <div className="mt-2 grid gap-2">
              {(snapshot.embeds ?? []).map((embed, index) => (
                <article className="overflow-auto rounded border border-[var(--tt-border)] p-2" key={`${embed.target.path}-${String(index)}`}>
                  <strong className="block truncate text-xs">{embed.target.path}{embed.target.fragment === null ? '' : `#${embed.target.fragment}`}</strong>
                  {embed.target.kind === 'media' && embed.mimeType?.startsWith('image/') && <img alt={embed.target.display ?? embed.target.path} className="mt-1 max-h-48 max-w-full" src={`data:${embed.mimeType};base64,${embed.content}`} />}
                  {embed.target.kind === 'media' && embed.mimeType?.startsWith('audio/') && <audio aria-label={embed.target.display ?? embed.target.path} className="mt-1 w-full" controls src={`data:${embed.mimeType};base64,${embed.content}`} />}
                  {embed.target.kind === 'media' && embed.mimeType?.startsWith('video/') && <video aria-label={embed.target.display ?? embed.target.path} className="mt-1 max-h-48 max-w-full" controls src={`data:${embed.mimeType};base64,${embed.content}`} />}
                  {embed.target.kind === 'media' && embed.mimeType === 'application/pdf' && <iframe className="mt-1 h-48 w-full" sandbox="" src={`data:${embed.mimeType};base64,${embed.content}`} title={embed.target.path} />}
                  {embed.target.kind === 'note' && <div className="prose text-xs" dangerouslySetInnerHTML={{ __html: renderMarkdownHtml(embed.content, { resolvedEmbeds: snapshot.embeds ?? [], resolvedEmbedParentPath: embed.target.path }) }} />}
                  {embed.target.kind === 'canvas' && <CanvasBoard disabled onChange={() => {}} revision="embedded" source={embed.content} />}
                  {embed.target.kind === 'base' && <ExecutableBaseView files={snapshot.baseFiles ?? []} source={embed.content} />}
                </article>
              ))}
              {(snapshot.embeds?.length ?? 0) === 0 && <span className="text-xs text-[var(--tt-muted)]">No resolved embeds.</span>}
            </div>
          </section>
          <section aria-label="Attachments" className="border-t border-[var(--tt-border)] p-3" hidden={props.view !== 'attachments'}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="m-0 text-sm">Attachments</h2>
              <Label unstyled className="cursor-pointer rounded border border-[var(--tt-border)] px-2 py-1 text-xs">Add Files
                <Input unstyled accept="image/*,audio/*,video/*,application/pdf" className="sr-only" multiple onChange={event => {
                  if (event.target.files !== null) props.onAttachFiles?.(event.target.files)
                  event.target.value = ''
                }} type="file" />
              </Label>
            </div>
            <div className="mt-2 grid gap-1">
              {snapshot.entries.filter(entry => entry.kind === 'attachment').map(entry => <Button unstyled className="truncate rounded-md border-0 bg-transparent px-2 py-1.5 text-left text-xs hover:bg-[var(--tt-selected)] focus-visible:bg-[var(--tt-selected)]" key={entry.path} onClick={() => { props.onPreviewAttachment?.(entry.path) }} type="button">{entry.path}</Button>)}
            </div>
            {snapshot.attachmentPreview !== null && snapshot.attachmentPreview !== undefined && (
              <div className="mt-2 rounded border border-[var(--tt-border)] p-2">
                <div className="flex justify-between gap-2"><strong className="truncate text-xs">{snapshot.attachmentPreview.path}</strong><Button unstyled aria-label="Close Attachment Preview" className="border-0 bg-transparent" onClick={props.onCloseAttachmentPreview} type="button"><WorkbenchGlyph kind="close" /></Button></div>
                <AttachmentPreviewContent key={`${snapshot.attachmentPreview.path}:${snapshot.attachmentPreview.digest}`} preview={snapshot.attachmentPreview} />
              </div>
            )}
          </section>
          <section aria-label="Note Composer and Format Converter" className="p-3" hidden={props.view !== 'tools'}>
            <h2 className="m-0 text-sm">Note Composer and Format Converter</h2>
            <div className="mt-2 flex gap-1">
              <Button unstyled className="rounded border border-[var(--tt-border)] bg-transparent px-2 py-1 text-xs" disabled={snapshot.documentKind !== 'markdown' || snapshot.mode === 'reading' || (snapshot.selectionEnd ?? 0) <= (snapshot.selectionStart ?? 0)} onClick={props.onExtractSelection} type="button">Extract Selection</Button>
              <Button unstyled className="rounded border border-[var(--tt-border)] bg-transparent px-2 py-1 text-xs" disabled={snapshot.documentKind !== 'markdown' || snapshot.mode === 'reading'} onClick={props.onConvertActiveNote} type="button">Convert Formats</Button>
            </div>
          </section>
          <section aria-label="Templates and Journals" className="border-t border-[var(--tt-border)] p-3" hidden={props.view !== 'tools'}>
            <h2 className="m-0 text-sm">Templates and Journals</h2>
            <div className="mt-2 grid grid-cols-2 gap-1">
              {(Object.keys(BUILTIN_TEMPLATES) as Array<keyof typeof BUILTIN_TEMPLATES>).map(name => <Button unstyled className="rounded-md border-0 bg-transparent px-2 py-1.5 text-left text-xs hover:bg-[var(--tt-selected)] focus-visible:bg-[var(--tt-selected)]" key={name} onClick={() => { props.onCreateBuiltinTemplate?.(name) }} type="button">{name}</Button>)}
              <Button unstyled className="rounded-md border-0 bg-transparent px-2 py-1.5 text-left text-xs hover:bg-[var(--tt-selected)] focus-visible:bg-[var(--tt-selected)]" disabled={snapshot.documentKind !== 'markdown' || snapshot.mode === 'reading'} onClick={() => { props.onInsertCurrentDateTime?.('date') }} type="button">Insert Current Date</Button>
              <Button unstyled className="rounded-md border-0 bg-transparent px-2 py-1.5 text-left text-xs hover:bg-[var(--tt-selected)] focus-visible:bg-[var(--tt-selected)]" disabled={snapshot.documentKind !== 'markdown' || snapshot.mode === 'reading'} onClick={() => { props.onInsertCurrentDateTime?.('time') }} type="button">Insert Current Time</Button>
            </div>
          </section>
          <section aria-label="Capture Organization" className="border-t border-[var(--tt-border)] p-3" hidden={props.view !== 'tools'}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="m-0 text-sm">Capture Organization</h2>
              <Button unstyled className="rounded border border-[var(--tt-border)] bg-transparent px-2 py-1 text-xs" disabled={snapshot.path === null || !/^Inbox\/.+\.md$/iu.test(snapshot.path)} onClick={props.onPrepareOrganization} type="button">Prepare Review</Button>
            </div>
            {snapshot.organizationProposal !== null && snapshot.organizationProposal !== undefined && (
              <div className="mt-2 rounded border border-[var(--tt-border)] p-2 text-xs">
                <strong className="block">{snapshot.organizationProposal.title}</strong>
                <span className="block truncate">{snapshot.organizationProposal.destination}</span>
                <pre className="max-h-32 overflow-auto whitespace-pre-wrap">{snapshot.organizationProposal.content}</pre>
                <div className="flex justify-end gap-1">
                  <Button unstyled className="rounded border border-[var(--tt-border)] bg-transparent px-2 py-1" onClick={props.onCancelOrganization} type="button">Cancel</Button>
                  <Button unstyled className="rounded border border-[var(--tt-border)] bg-transparent px-2 py-1" onClick={props.onApplyOrganization} type="button">Approve and Create</Button>
                </div>
              </div>
            )}
          </section>
          <section aria-label="TockTutor Settings" className="p-3" hidden={props.view !== 'workspace'}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="m-0 text-sm">Settings and Workspaces</h2>
              <Button unstyled className="rounded border border-[var(--tt-border)] bg-transparent px-2 py-1 text-xs" disabled={snapshot.settings === undefined} onClick={props.onSaveWorkspace} type="button">Save Workspace</Button>
            </div>
            <div className="mt-2 grid gap-2 text-xs">
              <Label unstyled className="flex items-center justify-between gap-2">Backlinks in Document<Checkbox checked={snapshot.settings?.backlinksInDocument ?? false} disabled={snapshot.settings === undefined} onCheckedChange={checked => { props.onSettingsChange?.({ backlinksInDocument: checked === true }) }} /></Label>
              <Label unstyled className="grid gap-1">Default Editing Mode
                <NativeSelect unstyled className="rounded border border-[var(--tt-border)] bg-transparent p-1" disabled={snapshot.settings === undefined} onChange={event => { props.onSettingsChange?.({ defaultEditingMode: event.target.value === 'source' ? 'source' : 'live-preview' }) }} value={snapshot.settings?.defaultEditingMode ?? 'live-preview'}>
                  <NativeSelectOption value="live-preview">Live Preview</NativeSelectOption>
                  <NativeSelectOption value="source">Source</NativeSelectOption>
                </NativeSelect>
              </Label>
            </div>
            <div className="mt-2 grid gap-1">
              {(snapshot.workspaces ?? []).map(workspace => (
                <Button unstyled className="rounded-md border-0 bg-transparent px-2 py-1.5 text-left text-xs hover:bg-[var(--tt-selected)] focus-visible:bg-[var(--tt-selected)]" key={workspace.id} onClick={() => { props.onLoadWorkspace?.(workspace.id) }} type="button">Load {workspace.name}</Button>
              ))}
              {(snapshot.workspaces?.length ?? 0) === 0 && <span className="text-xs text-[var(--tt-muted)]">No saved workspaces.</span>}
            </div>
          </section>
          <section aria-label="Pane Groups" className="tocktutor-pane-groups border-t border-[var(--tt-border)] p-3" hidden={props.view !== 'workspace'}>
            <div className="tocktutor-pane-heading flex items-center justify-between">
              <h2 className="m-0 text-sm">Pane Groups</h2>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex">
                    <Button unstyled aria-label="Add Pane" className="size-[26px] rounded border border-[var(--tt-border)] bg-transparent" disabled={snapshot.panes.length >= MAX_PANE_GROUPS} onClick={props.onAddPane} type="button"><WorkbenchGlyph kind="new" /></Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>Add Pane</TooltipContent>
              </Tooltip>
            </div>
            <div className="tocktutor-pane-list mt-2 grid grid-cols-2 gap-1.5">
              {snapshot.panes.map((pane, index) => (
                <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] overflow-hidden rounded-[5px] border border-[var(--tt-border)]" key={pane.id}>
                  <Button
                    unstyled
                    aria-label={`Pane ${String(index + 1)}${pane.activePath === null ? '' : ` ${pane.activePath}`}`}
                    aria-pressed={pane.id === snapshot.focusedPaneId}
                    className="min-w-0 overflow-hidden rounded-l-[4px] border-0 bg-transparent p-1.5 text-left aria-pressed:bg-[var(--tt-selected)] aria-pressed:text-[var(--tt-text)] [&_small]:block [&_small]:truncate [&_small]:text-xs [&_small]:text-[var(--tt-muted)] [&_span]:block [&_span]:truncate"
                    onClick={() => { props.onFocusPane(pane.id) }}
                    title={pane.activePath ?? `Pane ${String(index + 1)}`}
                    type="button"
                  >
                    <span>Pane {String(index + 1)}</span><small>{pane.activePath ?? 'Empty'}</small>
                  </Button>
                  <Button
                    unstyled
                    aria-label={`Close Pane ${String(index + 1)}`}
                    className="flex size-7 items-center justify-center self-start rounded border-0 bg-transparent p-1 text-[var(--tt-muted)] hover:bg-[var(--tt-selected)] hover:text-[var(--tt-text)] disabled:cursor-not-allowed disabled:opacity-40"
                    disabled={snapshot.panes.length <= 1}
                    onClick={() => { props.onClosePane?.(pane.id) }}
                    title={snapshot.panes.length <= 1 ? 'Keep at least one pane' : 'Close Pane'}
                    type="button"
                  ><WorkbenchGlyph kind="close" /></Button>
                </div>
              ))}
            </div>
          </section>
          <section aria-label="Shared Review Panel" className="tocktutor-review p-3" hidden={props.view !== 'extensions'}>
            <header><h2 className="m-0 text-sm">Reviews</h2></header>
            <div className="tocktutor-review-content min-h-0 overflow-auto text-xs text-[var(--tt-muted)]">{props.reviewPanel ?? <Alert unstyled role="status">No review workflow is active.</Alert>}</div>
          </section>
          <section aria-label="Native Actions" className="tocktutor-native-actions border-t border-[var(--tt-border)] p-3" hidden={props.view !== 'extensions'}>
            <header><h2 className="m-0 text-sm">Native Actions</h2></header>
            <div className="tocktutor-native-actions-content min-h-0 overflow-auto text-xs text-[var(--tt-muted)]">{props.nativeActions ?? <Alert unstyled role="status">No native actions are available.</Alert>}</div>
          </section>
        </aside>
  )
}
