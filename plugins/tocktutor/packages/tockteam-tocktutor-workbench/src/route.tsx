import { Alert } from '@tockteam/ui/alert'
import { Button } from '@tockteam/ui/button'
import { Checkbox } from '@tockteam/ui/checkbox'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@tockteam/ui/command'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@tockteam/ui/dialog'
import type { EditorView } from '@codemirror/view'
import { isolateHistory } from '@codemirror/commands'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from '@tockteam/ui/dropdown-menu'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@tockteam/ui/empty'
import { Input } from '@tockteam/ui/input'
import { Label } from '@tockteam/ui/label'
import { NativeSelect, NativeSelectOption } from '@tockteam/ui/native-select'
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from '@tockteam/ui/popover'
import { Textarea } from '@tockteam/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@tockteam/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@tockteam/ui/tooltip'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import {
  Archive,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Merge,
  ChevronLeft,
  ChevronRight,
  CirclePlus,
  Clipboard,
  CodeXml,
  FileClock,
  FileSearch,
  FileText,
  FileDown,
  ExternalLink,
  FolderTree,
  FolderOpen,
  Globe2,
  Link,
  Link2,
  ListTree,
  MessageSquare,
  Network,
  PanelsTopLeft,
  Paperclip,
  PenLine,
  Pencil,
  PictureInPicture2,
  Plus,
  Replace,
  Search,
  SlidersHorizontal,
  SquareSplitHorizontal,
  SquareSplitVertical,
  Tags,
  Trash2,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { TockTutorPaletteCommand, TockTutorPaletteOwnerProps, TockTutorRouteOwnerProps } from '@tockteam/desktop/client'
import type { PropsRenderSlots } from '@deepseek-ai/dsh-client-ui-slots'
import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol'

import { TOCKTUTOR_ASSISTANT_PANEL_SLOT } from './assistant-panel.ts'
import type { WorkbenchQuickAnswerState, WorkbenchSearchIntelligenceRemote, WorkbenchSearchIntelligenceResult } from './search-intelligence.ts'
import { ExecutableBaseView, type ExecutableBaseCopyRequest, type ExecutableBaseExportRequest } from './base-executable-view.tsx'
import { executableBasePropertyIdentity, type ExecutableBaseFrontmatterEditRequest } from './base-edit.ts'
import { parseExecutableBase } from './base-parser.ts'
import { newBaseNotePath } from './base-note.ts'
import { BaseNewNoteDialog, type BaseNewNoteRequest } from './base-new-note-dialog.tsx'
import { MAX_EXECUTABLE_BASE_FILES, MAX_EXECUTABLE_BASE_FILE_BYTES, MAX_EXECUTABLE_BASE_TOTAL_BYTES, type BaseHydratedFile } from './base-query.ts'
import { CanvasBoard } from './canvas-board.tsx'
import type { CanvasChange } from './canvas-change.ts'
import {
  TOCKTUTOR_NATIVE_ACTIONS_SLOT,
  TOCKTUTOR_PALETTE_COMMANDS_SLOT,
  TOCKTUTOR_VAULT_ACTIONS_SLOT,
  type TockTutorNativeActionsDispatchEvent,
  type TockTutorNativeActionsDispatchResult,
  type TockTutorNativeActionsOwnerProps,
  type TockTutorNativeNoteActions,
  type TockTutorVaultActionsOwnerProps,
} from './native-actions.ts'
import { tockTutorNoteLink } from './note-link.ts'
import { TOCKTUTOR_REVIEW_PANEL_SLOT } from './review-panel.ts'
import { TOCKTUTOR_WEB_VIEWER_PANEL_SLOT } from './web-viewer-panel.ts'
import { LivePreviewView, RichReadingView, type ReadingLinkResult } from './editor-surface.tsx'
import { PropertyListEditor } from './live-preview-editor.tsx'
import { blockAtMarkdownCursor, findMarkdownBlock, headingAtMarkdownCursor, markdownHeadings, vaultEmbedMarkdown, withMarkdownBlockId, type MarkdownPaletteActions, type MarkdownPaletteBlock, type MarkdownPaletteHeading } from './markdown-palette.ts'
import { MAX_EDITOR_SEARCH_QUERY_LENGTH, type EditorSearchAction, type EditorSearchRequest, type EditorSearchState } from './editor-search.ts'
import { SourceEditor, type SourceEditorCursorDirection, type SourceEditorSelectionRequest } from './source-editor.tsx'
import { AttachmentPreviewDialog, attachmentPreviewDataUrl } from './attachment-preview.tsx'
import { AttachmentDownloadDialog } from './attachment-download-dialog.tsx'
import { REMOTE_ATTACHMENT_LIMITS, downloadedAttachmentName, fetchReviewedAttachment, replaceReviewedAttachmentUrls, reviewRemoteAttachments, type AttachmentDownloadResult, type RemoteAttachmentReview } from './remote-attachments.ts'
import { WorkbenchBookmarks, WorkbenchSidebarViews, WorkbenchUtilities, type WorkbenchUtilityView } from './utility-panel.tsx'
import { FileRecoveryDialog } from './file-recovery-dialog.tsx'
import { LinkedNotePane, LINKED_VIEW_TITLES } from './linked-note-pane.tsx'
import { PaneLayoutView, paneLayoutEntries } from './pane-layout.tsx'
import { adjacentTab, tabArguments, PaneTabs } from './pane-tabs.tsx'
import { NoteBacklinks } from './note-backlinks.tsx'
import { WorkbenchVaultDialog } from './vault-dialog.tsx'
import { WorkbenchGlyph } from './workbench-glyph.tsx'
import { TockTutorSupportDialog, type TockTutorSupportPage } from './support-dialog.tsx'
import {
  parseCanvasDocument,
  updateCanvasNodePosition,
} from './canvas.ts'
import {
  projectLivePreview,
  replaceLivePreviewLine,
} from './live-preview.ts'
import { renderMarkdownHtml } from './rich-markdown.ts'
import { clearFrontmatterProperties, isValidPropertyName, parseFrontmatterProperties, removeFrontmatterProperty, renameFrontmatterProperty, setFrontmatterProperty, preparePropertyTypeChange, obsidianPropertyType, type EditablePropertyType, type PropertyValue } from './properties.ts'
import { addBookmark, editBookmark as updateBookmark, getBookmark, loadBookmarks, remapBookmarks, removeBookmark as removeStoredBookmark, saveBookmarks, type Bookmark as TockTutorBookmark } from './bookmarks.ts'
import { compileGraphQuery, layoutGraph, loadGraphPages, projectGraph, type GraphPosition, type GraphProjection } from './graph.ts'
import { BUILTIN_TEMPLATES, buildCaptureNote, buildJournalNote, expandTemplate, uniqueNotePath } from './capture.ts'
import { buildOrganizationProposal, type OrganizationProposal } from './organize.ts'
import { convertMarkdownFormats, extractSelectionToNote } from './composer.ts'
import { previewNoteMerge, type NoteMergePreview, type PreparedNoteMerge } from './merge-preview.ts'
import { SidebarNoteMenu, type NoteMenuAnchor, type SidebarNoteAction } from './sidebar-note-menu.tsx'
import { NoteMergeReview, MergeRecoveryDialog } from './merge-review.tsx'
import { appendAttachmentMarkdown, attachmentTargetPath, isSupportedAttachment } from './attachments.ts'
import { markdownLinkHref, resolveMarkdownLink, SlashWriteUncertainError, type SlashLinkContext } from './markdown-links.ts'
import { collectEmbedTargets, resolveEmbedGraph, type EmbedTarget } from './embeds.ts'
import {
  createNamedWorkspace,
  isValidGraphColorGroups,
  loadTockTutorSettings,
  loadWorkbenchState,
  saveTockTutorSettings,
  saveWorkbenchState,
  type KeyValueStorage,
  type NamedWorkspace,
  type TockTutorSettings,
} from './settings.ts'
import {
  applyEditorCommand,
  resolvePlatformEditorCommand,
  type EditorCommandId,
} from './editor-commands.ts'
import {
  editorStatusLabel,
  resolveEditorShortcut,
  toggleMarkdownTask,
  type EditorStatus,
} from './markdown.ts'
import {
  addPaneGroup,
  openLinkedPane, syncLinkedViews, unlinkPane, toggleLinkedPanePin,
  LINKED_VIEW_KINDS, type LinkedView, type LinkedViewKind,
  splitPaneGroup,
  resizePaneSplit,
  type PaneLayout,
  closeNoteTab,
  closePaneGroup,
  createWorkbenchSession,
  focusPaneGroup,
  isSafeVaultRelativePath,
  markTabDirty,
  MAX_NOTE_TABS,
  MAX_PANE_GROUPS,
  moveNoteTab,
  openBlankTab,
  openNoteTab,
  renameNoteTabPath,
  mergeNoteTabPath,
  setActiveNoteTab,
  setNoteTabMode,
  setTabPinned,
  hydrateWorkbenchSession,
  type NoteTab,
  type WorkbenchSession,
} from './session.ts'
import { isNoteVaultChangeEvent, type NoteVaultEventRemote } from './vault-events.ts'
import type {
  ActiveVaultResult,
  AttachmentPreviewResult,
  CreateDocumentRequest,
  CreateFolderRequest,
  CreateFolderResult,
  CreateManagedVaultRequest,
  CaptureSnapshotRequest,
  DraftMutationResult,
  DraftRequest,
  DraftResult,
  ListSnapshotsRequest,
  ListTrashRequest,
  ListTreeRequest,
  NoteVaultChangeEvent,
  OpenDocumentResult,
  ObsidianPropertyTypes,
  ObsidianPropertyRegistry,
  SetObsidianPropertyTypeRequest,
  ReadSnapshotRequest,
  RenameDocumentRequest,
  RenameDocumentResult,
  RestoreSnapshotOverwriteRequest,
  RestoreSnapshotRequest,
  RestoreTrashRequest,
  SaveDocumentRequest,
  SaveDraftRequest,
  SnapshotContentResult,
  SnapshotInfo,
  SnapshotMutationResult,
  RestoreTrashResult,
  StoreAttachmentRequest,
  StoreAttachmentResult,
  TrashEntryInfo,
  TrashEntryRequest,
  TrashMutationResult,
  VaultFacetsRequest,
  VaultFacetsResult,
  VaultGenerationRequest,
  VaultGraphRequest,
  VaultGraphResult,
  VaultHeading,
  VaultLinksRequest,
  VaultLinksResult,
  VaultOutlineRequest,
  VaultOutlineResult,
  VaultReference,
  VaultSearchMatch,
  VaultSearchRequest,
  VaultSearchResult,
  VaultTreeEntry,
  VaultTreePage,
  WriteDocumentResult,
} from './types.ts'

const ROUTE_PREFIX = '/tocktutor'
const TREE_LIMIT = 200
const EMPTY_OBSIDIAN_TYPES: ObsidianPropertyTypes = Object.freeze({})
const MAX_TREE_PAGES = 100
const MAX_TREE_CURSOR_LENGTH = 4_096
const DEFAULT_SIDEBAR_WIDTH = 280
const COLLAPSED_TITLEBAR_SIDEBAR_WIDTH = 84
const MIN_SIDEBAR_WIDTH = 180
const MAX_SIDEBAR_WIDTH = 480
const DEFAULT_ASSISTANT_PANEL_WIDTH = 300
const MIN_ASSISTANT_PANEL_WIDTH = 240
const MAX_ASSISTANT_PANEL_WIDTH = 720
const clampAssistantPanelWidth = (width: number): number => Math.min(
  MAX_ASSISTANT_PANEL_WIDTH,
  Math.max(MIN_ASSISTANT_PANEL_WIDTH, width),
)
const RIGHT_SIDEBAR_VIEWS = [
  ['backlinks', 'Backlinks', Link2],
  ['outgoing-links', 'Outgoing Links', ArrowUpRight],
  ['tags', 'Tags', Tags],
  ['properties', 'All Properties', Archive],
  ['outline', 'Outline', ListTree],
  ['file-properties', 'File Properties', FileText],
  ['assistant', 'Assistant', MessageSquare],
] as const
const WORKSPACE_VIEWS = [
  ['graph', 'Graph View', Network],
  ['web', 'Web Viewer', Globe2],
  ['attachments', 'Attachments and Embeds', Paperclip],
  ['tools', 'Note Tools', Wrench],
  ['workspace', 'Workspaces and Panes', PanelsTopLeft],
  ['extensions', 'Reviews and Actions', MessageSquare],
] as const
type RightSidebarView = typeof RIGHT_SIDEBAR_VIEWS[number][0]
type WorkbenchNavigationView = WorkbenchUtilityView | 'assistant' | 'file-properties' | 'merge-recovery'

export const MAX_ROUTE_SOURCE_BYTES = 2_000_000

export interface WorkbenchRouteRemote extends NoteVaultEventRemote {
  tocktutorAssistant?: WorkbenchSearchIntelligenceRemote | undefined
  tocktutorWorkbench: {
    previewMergeLinks?(request: import('./types.ts').MergeLinkPreviewRequest, signal?: AbortSignal): Promise<RemoteResult<import('./types.ts').MergeLinkPreviewResult>>
    prepareMerge?(request: import('./types.ts').PrepareMergeRequest, signal?: AbortSignal): Promise<RemoteResult<import('./types.ts').PreparedMergeResult>>
    applyMerge?(request: import('./types.ts').ApplyMergeRequest, signal?: AbortSignal): Promise<RemoteResult<import('./types.ts').MergeResult>>
    listMerges?(request: import('./types.ts').MergeListRequest, signal?: AbortSignal): Promise<RemoteResult<import('./types.ts').MergeListResult>>
    recoverMerge?(request: import('./types.ts').MergeRequest, signal?: AbortSignal): Promise<RemoteResult<import('./types.ts').MergeResult>>
    currentVault(signal?: AbortSignal): Promise<RemoteResult<ActiveVaultResult>>
    getObsidianPropertyTypes?(expectedVault: VaultReference, signal?: AbortSignal): Promise<RemoteResult<ObsidianPropertyTypes>>
    getObsidianPropertyRegistry?(expectedVault: VaultReference, signal?: AbortSignal): Promise<RemoteResult<ObsidianPropertyRegistry>>
    setObsidianPropertyType?(request: SetObsidianPropertyTypeRequest, signal?: AbortSignal): Promise<RemoteResult<ObsidianPropertyRegistry>>
    createManagedVault(request: CreateManagedVaultRequest, signal?: AbortSignal): Promise<RemoteResult<VaultReference>>
    openSandboxVault(request: VaultGenerationRequest, signal?: AbortSignal): Promise<RemoteResult<VaultReference>>
    listTree(request: ListTreeRequest, signal?: AbortSignal): Promise<RemoteResult<VaultTreePage>>
    createFolder?(request: CreateFolderRequest, signal?: AbortSignal): Promise<RemoteResult<CreateFolderResult>>
    createDocument(
      request: CreateDocumentRequest,
      signal?: AbortSignal,
    ): Promise<RemoteResult<WriteDocumentResult>>
    openDocument(
      path: string,
      expectedVault: VaultReference,
      signal?: AbortSignal,
    ): Promise<RemoteResult<OpenDocumentResult>>
    duplicateDocument?(request: RenameDocumentRequest, signal?: AbortSignal): Promise<RemoteResult<import('./types.ts').DuplicateDocumentResult>>
    renameDocument(
      request: RenameDocumentRequest,
      signal?: AbortSignal,
    ): Promise<RemoteResult<RenameDocumentResult>>
    saveDocument(
      request: SaveDocumentRequest,
      signal?: AbortSignal,
    ): Promise<RemoteResult<WriteDocumentResult>>
    readDraft(request: DraftRequest, signal?: AbortSignal): Promise<RemoteResult<DraftResult>>
    saveDraft(request: SaveDraftRequest, signal?: AbortSignal): Promise<RemoteResult<DraftMutationResult>>
    clearDraft(request: DraftRequest, signal?: AbortSignal): Promise<RemoteResult<DraftMutationResult>>
    captureSnapshot(request: CaptureSnapshotRequest, signal?: AbortSignal): Promise<RemoteResult<SnapshotMutationResult>>
    clearSnapshots(request: ListSnapshotsRequest, signal?: AbortSignal): Promise<RemoteResult<SnapshotMutationResult>>
    listSnapshots(request: ListSnapshotsRequest, signal?: AbortSignal): Promise<RemoteResult<{ generation: number; snapshots: SnapshotInfo[] }>>
    readSnapshot(request: ReadSnapshotRequest, signal?: AbortSignal): Promise<RemoteResult<SnapshotContentResult>>
    restoreSnapshot(request: RestoreSnapshotOverwriteRequest, signal?: AbortSignal): Promise<RemoteResult<WriteDocumentResult>>
    restoreSnapshotAsNew(request: RestoreSnapshotRequest, signal?: AbortSignal): Promise<RemoteResult<WriteDocumentResult>>
    trashEntry(request: TrashEntryRequest, signal?: AbortSignal): Promise<RemoteResult<TrashMutationResult>>
    listTrash(request: ListTrashRequest, signal?: AbortSignal): Promise<RemoteResult<{ entries: TrashEntryInfo[]; generation: number }>>
    restoreTrash(request: RestoreTrashRequest, signal?: AbortSignal): Promise<RemoteResult<RestoreTrashResult>>
    search(request: VaultSearchRequest, signal?: AbortSignal): Promise<RemoteResult<VaultSearchResult>>
    outline(request: VaultOutlineRequest, signal?: AbortSignal): Promise<RemoteResult<VaultOutlineResult>>
    links(request: VaultLinksRequest, signal?: AbortSignal): Promise<RemoteResult<VaultLinksResult>>
    facets(request: VaultFacetsRequest, signal?: AbortSignal): Promise<RemoteResult<VaultFacetsResult>>
    previewAttachment(path: string, expectedVault: VaultReference, signal?: AbortSignal): Promise<RemoteResult<AttachmentPreviewResult>>
    storeAttachment(request: StoreAttachmentRequest, signal?: AbortSignal): Promise<RemoteResult<StoreAttachmentResult>>
    graph(request: VaultGraphRequest, signal?: AbortSignal): Promise<RemoteResult<VaultGraphResult>>
  }
}

export interface NoteTarget { path: string; vault: VaultReference }

export type RoutePhase = 'loading' | 'inactive' | 'ready' | 'error'
export type RouteEditorMode = 'source' | 'live-preview' | 'reading'
export type RouteDocumentKind = 'markdown' | 'canvas' | 'base'

export interface RouteTabSummary {
  dirty: boolean
  id?: string
  mode?: RouteEditorMode
  path: string | null
  pinned?: boolean
}

export interface RoutePaneSummary {
  linkedView?: LinkedView
  activeTabId?: string | null
  activePath: string | null
  id: string
  tabs: readonly RouteTabSummary[]
}

export interface ResolvedEmbed {
  content: string
  depth?: number
  mimeType?: string
  parentPath?: string
  target: EmbedTarget
}

export interface WorkbenchSearchPreview {
  content: string
  generation: number
  line: number | null
  lineEnd: number | null
  path: string
  revision: string
}

export interface WorkbenchRouteSnapshot {
  localEditRevision?: number | undefined
  mergeRecoveryPending?: boolean
  linkedLoading?: boolean
  linkedError?: string | null
  layout?: PaneLayout
  propertiesPaneId?: string | undefined
  editorReset?: number
  attachmentPreview?: AttachmentPreviewResult | null
  attachmentPreviewPath?: string | null
  attachmentPreviewStatus?: 'idle' | 'loading' | 'ready' | 'error'
  attachmentPreviewError?: string | null
  baseFiles?: readonly BaseHydratedFile[]
  baseStatus?: 'loading' | 'ready' | 'error'
  bookmarks?: readonly TockTutorBookmark[]
  canGoBack?: boolean
  canGoForward?: boolean
  commandPaletteOpen?: boolean
  dispatchDialog: 'capture' | 'new' | null
  documentUnavailable?: boolean
  documentKind: RouteDocumentKind | null
  draftRecovered?: boolean
  embeds?: readonly ResolvedEmbed[]
  entries: readonly VaultTreeEntry[]
  treeComplete?: boolean
  facets?: VaultFacetsResult | null
  facetsStatus?: 'idle' | 'loading' | 'ready' | 'error'
  focusedPaneId: string
  focusMode?: boolean
  graph?: VaultGraphResult | null
  graphProjection?: Readonly<GraphProjection> | null
  graphError?: string | null
  graphLayout?: readonly GraphPosition[]
  graphLoading?: boolean
  graphMode?: 'global' | 'local'
  links?: VaultLinksResult | null
  linksLoading?: boolean
  message: string
  mode: RouteEditorMode
  organizationProposal?: OrganizationProposal | null
  outline?: VaultOutlineResult | null
  path: string | null
  phase: RoutePhase
  recentlyClosed?: readonly RouteTabSummary[]
  recoveryOpen?: boolean
  revision: string | null
  saveStatus: EditorStatus
  searchActiveIndex?: number | null
  searchAnswer?: WorkbenchQuickAnswerState
  searchError?: string | null
  searchIntelligenceStatus?: WorkbenchSearchIntelligenceResult['status'] | null
  searchIntelligenceProvider?: string | null
  searchIntelligenceModel?: string | null
  searchLoading?: boolean
  searchMatches?: readonly VaultSearchMatch[]
  searchMode?: 'query' | 'related'
  searchPreview?: WorkbenchSearchPreview | null
  searchPreviewError?: string | null
  searchPreviewLoading?: boolean
  searchCursor?: string | null
  searchTitleOnly?: boolean
  searchDirectory?: string
  searchModifiedFrom?: number | null
  searchModifiedTo?: number | null
  searchPresentation?: 'dialog' | 'sidebar'
  searchOpen: boolean
  searchQuery: string
  selectedSnapshot?: SnapshotContentResult | null
  selectionEnd?: number
  selectionRequest?: SourceEditorSelectionRequest | null
  selectionStart?: number
  settings?: TockTutorSettings
  snapshots?: readonly SnapshotInfo[]
  source: string
  trash?: readonly TrashEntryInfo[]
  panes: readonly RoutePaneSummary[]
  vault: VaultReference | null
  vaultDisplayPath?: string | null
  vaultName?: string | null
  warnings: readonly string[]
  workspaces?: readonly NamedWorkspace[]
}

interface PendingNativeDispatch {
  kind: 'capture' | 'new'
  operationId: string
  resolve(result: TockTutorNativeActionsDispatchResult): void
  revision: number
  submitting: boolean
  vault: VaultReference
}

interface RecoveryIdentity {
  paneId: string
  path: string | null
  revision: string | null
  source: string
  vault: VaultReference
}

export interface NativeDispatchDraft {
  path?: string
  text?: string
  title?: string
}

class RemoteCallError extends Error {
  constructor(readonly code: string, message: string) {
    super(message)
  }
}

function remoteValue<T>(result: RemoteResult<T>): T {
  if (result.ok) return result.value
  throw new RemoteCallError(result.error.code, result.error.message)
}

const ROUTE_FLUSH_TIMEOUT_MS = 1_000
const FINAL_DRAFT_ATTEMPTS = 3

type TrackedRouteFlushOutcome =
  | { kind: 'fulfilled' }
  | { error: unknown; kind: 'rejected' }

interface TrackedRouteFlush {
  outcome: TrackedRouteFlushOutcome | null
  promise: Promise<void>
}

const pendingTockTutorRouteFlushes = new Set<TrackedRouteFlush>()

export class TockTutorRouteFlushTimeoutError extends Error {
  constructor(readonly timeoutMs: number) {
    super(`TockTutor route cleanup timed out after ${timeoutMs}ms.`)
    this.name = 'TockTutorRouteFlushTimeoutError'
  }
}

/** Track async route cleanup until its owning client observes the outcome. */
export function trackTockTutorRouteFlush(flush: PromiseLike<void> | void): void {
  const tracked: TrackedRouteFlush = { outcome: null, promise: Promise.resolve(flush) }
  pendingTockTutorRouteFlushes.add(tracked)
  void tracked.promise.then(
    () => { tracked.outcome = { kind: 'fulfilled' } },
    error => { tracked.outcome = { error, kind: 'rejected' } },
  )
}

/** Await route cleanup without allowing a stuck transport to block unload forever. */
export async function waitForTockTutorRouteFlushes(timeoutMs = ROUTE_FLUSH_TIMEOUT_MS): Promise<void> {
  const boundedTimeout = Number.isFinite(timeoutMs) ? Math.max(0, timeoutMs) : ROUTE_FLUSH_TIMEOUT_MS
  const deadline = Date.now() + boundedTimeout
  while (pendingTockTutorRouteFlushes.size > 0) {
    const pending = [...pendingTockTutorRouteFlushes]
    const settled = pending.every(flush => flush.outcome !== null)
    if (settled) {
      const failure = pending.find(flush => flush.outcome?.kind === 'rejected')?.outcome
      for (const flush of pending) pendingTockTutorRouteFlushes.delete(flush)
      if (failure?.kind === 'rejected') throw failure.error
      continue
    }
    const remaining = deadline - Date.now()
    if (remaining <= 0) throw new TockTutorRouteFlushTimeoutError(boundedTimeout)
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const result = await Promise.race([
        Promise.all(pending.map(flush => flush.promise.then(
          () => ({ kind: 'fulfilled' as const }),
          error => ({ error, kind: 'rejected' as const }),
        ))).then(outcomes => ({ kind: 'settled' as const, outcomes })),
        new Promise<{ kind: 'timeout' }>(resolve => {
          timer = setTimeout(() => { resolve({ kind: 'timeout' }) }, remaining)
        }),
      ])
      if (result.kind === 'timeout') throw new TockTutorRouteFlushTimeoutError(boundedTimeout)
      const failure = result.outcomes.find(outcome => outcome.kind === 'rejected')
      for (const flush of pending) pendingTockTutorRouteFlushes.delete(flush)
      if (failure?.kind === 'rejected') throw failure.error
    } finally {
      if (timer !== undefined) clearTimeout(timer)
    }
  }
}

function sameVault(left: VaultReference | null, right: VaultReference): boolean {
  return left !== null && left.id === right.id && left.generation === right.generation
}

function protocolFileTarget(file: string): { path: string; fragment?: string } | null {
  const marker = file.indexOf('#')
  const path = marker < 0 ? file : file.slice(0, marker)
  const fragment = marker < 0 ? undefined : file.slice(marker)
  if (!isSafeVaultRelativePath(path) || (fragment !== undefined && (fragment.length < 2 || fragment.length > 512))) return null
  return fragment === undefined ? { path } : { fragment, path }
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
}

function targetLine(source: string, fragment: string): number | null {
  const block = fragment.startsWith('#^') ? fragment.slice(2) : ''
  const heading = fragment.startsWith('#') && !fragment.startsWith('#^') ? fragment.slice(1).trim() : ''
  const lines = source.split(/\n/u)
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]!.replace(/\r$/u, '')
    if (block !== '' && new RegExp(`(?:^|\\s)\\^${escapeRegex(block)}(?:$|\\s)`, 'u').test(line)) return index + 1
    if (heading !== '' && new RegExp(`^#{1,6}\\s+${escapeRegex(heading)}\\s*$`, 'iu').test(line)) return index + 1
  }
  return null
}

function validActiveVault(value: ActiveVaultResult): boolean {
  if (!Number.isSafeInteger(value?.generation) || value.generation < 0) return false
  if (value.vault === null) return value.name === null && value.displayPath === null
  return value.vault.generation === value.generation
    && typeof value.name === 'string' && value.name.length > 0 && value.name.length <= 255
    && typeof value.displayPath === 'string' && value.displayPath.length > 0 && value.displayPath.length <= 32_768
}

interface LoadedTree {
  entries: readonly VaultTreeEntry[]
  truncated: boolean
  warnings: readonly string[]
}

function validTreeEntry(value: unknown): value is VaultTreeEntry {
  if (typeof value !== 'object' || value === null) return false
  const entry = value as Partial<VaultTreeEntry>
  return typeof entry.path === 'string'
    && entry.path.length > 0
    && entry.path.length <= MAX_TREE_CURSOR_LENGTH
    && isSafeVaultRelativePath(entry.path)
    && (entry.kind === 'directory' || entry.kind === 'document' || entry.kind === 'attachment')
}

function validTreePage(value: unknown): value is VaultTreePage {
  if (typeof value !== 'object' || value === null) return false
  const page = value as VaultTreePage
  if (!Number.isSafeInteger(page.generation) || page.generation < 0
    || typeof page.complete !== 'boolean'
    || typeof page.truncated !== 'boolean'
    || page.complete !== !page.truncated
    || !Array.isArray(page.entries) || page.entries.length > TREE_LIMIT
    || !page.entries.every(entry => validTreeEntry(entry))
    || typeof page.scan !== 'object' || page.scan === null
    || !Number.isSafeInteger(page.scan.entries) || page.scan.entries < 0
    || !Array.isArray(page.warnings) || page.warnings.length > 100
    || !page.warnings.every(warning => typeof warning === 'string' && warning.length <= MAX_TREE_CURSOR_LENGTH)) return false
  if (page.cursor !== null && (typeof page.cursor !== 'string' || page.cursor.length === 0 || page.cursor.length > MAX_TREE_CURSOR_LENGTH)) return false
  if (page.truncated !== (page.truncationReason !== null)) return false
  if (page.complete && page.cursor !== null) return false
  if (!page.complete && page.truncationReason === 'result-limit' && page.cursor === null) return false
  return page.truncationReason === null
    || page.truncationReason === 'depth-limit'
    || page.truncationReason === 'entry-limit'
    || page.truncationReason === 'result-limit'
}

// CodeMirror normalizes line endings; route selections address the authored source.
function authoredSourceOffset(source: string, offset: number): number {
  let position = offset
  for (const match of source.matchAll(/\r\n/gu)) {
    if (match.index >= position) break
    position += 1
  }
  return position
}

function recentSearchMatches(entries: readonly VaultTreeEntry[]): readonly VaultSearchMatch[] {
  return Object.freeze(entries
    .filter((entry): entry is Extract<VaultTreeEntry, { kind: 'document' }> => entry.kind === 'document' && /\.(?:markdown|md)$/iu.test(entry.path))
    .toSorted((left, right) => right.modifiedAt - left.modifiedAt || left.path.localeCompare(right.path))
    .slice(0, 100)
    .map(entry => ({ kind: 'path' as const, line: null, path: entry.path, preview: 'Recently modified note.' })))
}

function compareSearchMatches(left: VaultSearchMatch, right: VaultSearchMatch): number {
  return (right.score ?? 0) - (left.score ?? 0)
    || left.path.localeCompare(right.path)
    || (left.line ?? -1) - (right.line ?? -1)
    || (left.lineEnd ?? -1) - (right.lineEnd ?? -1)
    || left.kind.localeCompare(right.kind)
    || (left.operator ?? '').localeCompare(right.operator ?? '')
    || (left.provenance ?? '').localeCompare(right.provenance ?? '')
    || left.preview.localeCompare(right.preview)
    || (left.revision ?? '').localeCompare(right.revision ?? '')
}

function validSearchResult(value: VaultSearchResult, vault: VaultReference): boolean {
  const ids = new Set<string>()
  return value?.generation === vault.generation
    && typeof value.query === 'string'
    && (value.cursor === null || typeof value.cursor === 'string')
    && (value.cursor === null || value.cursor.length > 0 && value.cursor.length <= 4_096)
    && Array.isArray(value.matches)
    && value.matches.length <= 100
    && value.matches.every(match => isSafeVaultRelativePath(match.path)
      && (match.id === undefined || typeof match.id === 'string' && match.id.length > 0 && match.id.length <= 128 && !ids.has(match.id) && (ids.add(match.id), true))
      && (match.revision === undefined || typeof match.revision === 'string' && match.revision.length > 0 && match.revision.length <= 4_096)
      && typeof match.preview === 'string'
      && match.preview.length <= 4_096
      && (match.line === null || Number.isSafeInteger(match.line) && match.line >= 1)
      && (match.lineEnd === undefined || match.lineEnd === null || Number.isSafeInteger(match.lineEnd) && match.lineEnd >= 1)
      && (match.line === null || match.lineEnd === undefined || match.lineEnd === null || match.lineEnd >= match.line)
      && (match.score === undefined || Number.isFinite(match.score)))
}

function validEntryRevision(value: unknown): value is string {
  return typeof value === 'string' && /^(?:entry|file):[0-9a-f]{64}$/u.test(value)
}

function validTrashEntryInfo(value: unknown): value is TrashEntryInfo {
  if (typeof value !== 'object' || value === null) return false
  const entry = value as unknown as Record<string, unknown>
  return Number.isSafeInteger(entry.createdAt)
    && typeof entry.id === 'string' && entry.id.length > 0 && entry.id.length <= 255
    && (entry.kind === 'attachment' || entry.kind === 'document' || entry.kind === 'folder')
    && typeof entry.originalPath === 'string'
    && isSafeVaultRelativePath(entry.originalPath)
}

function validTrashMutationResult(
  value: unknown,
  vault: VaultReference,
  originalPath: string,
): value is TrashMutationResult {
  if (!validTrashEntryInfo(value) || typeof value !== 'object' || value === null) return false
  const result = value as unknown as Record<string, unknown>
  return result.generation === vault.generation
    && result.originalPath === originalPath
    && validEntryRevision(result.revision)
    && result.status === 'trashed'
}

function validRestoreTrashResult(
  value: unknown,
  vault: VaultReference,
  entry: TrashEntryInfo,
): value is RestoreTrashResult {
  if (!validTrashEntryInfo(value) || typeof value !== 'object' || value === null) return false
  const result = value as unknown as Record<string, unknown>
  return result.generation === vault.generation
    && result.id === entry.id
    && result.kind === entry.kind
    && result.originalPath === entry.originalPath
    && result.path === entry.originalPath
    && validEntryRevision(result.revision)
    && result.status === 'restored'
}

function documentKind(path: string): RouteDocumentKind | null {
  if (!isSafeVaultRelativePath(path)) return null
  if (/\.(?:markdown|md)$/iu.test(path)) return 'markdown'
  if (/\.canvas$/iu.test(path)) return 'canvas'
  if (/\.base$/iu.test(path)) return 'base'
  return null
}

function supportedDocument(path: string): boolean {
  return documentKind(path) !== null
}

function routeModeFromSession(mode: 'reading' | 'source' | 'wysiwyg'): RouteEditorMode {
  return mode === 'wysiwyg' ? 'live-preview' : mode
}

function sessionModeFromRoute(mode: RouteEditorMode): 'reading' | 'source' | 'wysiwyg' {
  return mode === 'live-preview' ? 'wysiwyg' : mode
}

function boundedSource(source: string): boolean {
  return new TextEncoder().encode(source).byteLength <= MAX_ROUTE_SOURCE_BYTES
}

function embedTargetSources(source: string, sourcePath?: string): readonly string[] {
  try { return Object.freeze(collectEmbedTargets(source, sourcePath).map(target => target.source)) } catch { return Object.freeze([]) }
}

function sameStrings(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index])
}

function defaultWorkbenchStorage(): KeyValueStorage | null {
  try {
    return typeof globalThis.localStorage === 'undefined' ? null : globalThis.localStorage
  } catch {
    return null
  }
}

export function pathFromTockTutorLocation(pathname: string): string | null {
  if (pathname === ROUTE_PREFIX || pathname === `${ROUTE_PREFIX}/`) return null
  if (!pathname.startsWith(`${ROUTE_PREFIX}/`)) return null
  try {
    const path = pathname.slice(ROUTE_PREFIX.length + 1)
      .split('/')
      .map(segment => decodeURIComponent(segment))
      .join('/')
    return supportedDocument(path) ? path : null
  } catch {
    return null
  }
}

function routeForPath(path: string): string {
  return `${ROUTE_PREFIX}/${path.split('/').map(segment => encodeURIComponent(segment)).join('/')}`
}

function initialSnapshot(): WorkbenchRouteSnapshot {
  return Object.freeze({
    attachmentPreview: null,
    attachmentPreviewPath: null,
    attachmentPreviewStatus: 'idle',
    attachmentPreviewError: null,
    baseFiles: Object.freeze([]),
    baseStatus: 'ready',
    bookmarks: Object.freeze([]),
    canGoBack: false,
    canGoForward: false,
    commandPaletteOpen: false,
    dispatchDialog: null,
    documentKind: null,
    draftRecovered: false,
    embeds: Object.freeze([]),
    entries: Object.freeze([]),
    treeComplete: false,
    facets: null,
    facetsStatus: 'idle',
    focusedPaneId: 'pane-1',
    focusMode: false,
    graph: null,
    graphProjection: null,
    graphError: null,
    graphLayout: Object.freeze([]),
    graphLoading: false,
    graphMode: 'global',
    links: null,
    message: 'Loading the active vault.',
    outline: null,
    mode: 'live-preview',
    organizationProposal: null,
    path: null,
    phase: 'loading',
    recentlyClosed: Object.freeze([]),
    recoveryOpen: false,
    revision: null,
    saveStatus: 'saved',
    searchActiveIndex: null,
    searchAnswer: { status: 'idle' as const, answer: '', citations: [] },
    searchError: null,
    searchIntelligenceStatus: null,
    searchIntelligenceProvider: null,
    searchIntelligenceModel: null,
    searchLoading: false,
    searchMatches: Object.freeze([]),
    searchMode: 'query',
    searchPreview: null,
    searchPreviewError: null,
    searchPreviewLoading: false,
    searchCursor: null,
    searchTitleOnly: false,
    searchDirectory: '',
    searchModifiedFrom: null,
    searchModifiedTo: null,
    searchOpen: false,
    searchQuery: '',
    selectedSnapshot: null,
    selectionEnd: 0,
    selectionRequest: null,
    selectionStart: 0,
    snapshots: Object.freeze([]),
    source: '',
    trash: Object.freeze([]),
    panes: Object.freeze([Object.freeze({
      activePath: null,
      id: 'pane-1',
      tabs: Object.freeze([]),
    })]),
    vault: null,
    vaultDisplayPath: null,
    vaultName: null,
    warnings: Object.freeze([]),
    workspaces: Object.freeze([]),
  })
}

/** Bounded route state machine shared by the React contribution and focused tests. */
const DOCUMENT_FIELDS = ['source', 'revision', 'saveStatus', 'documentKind', 'documentUnavailable', 'draftRecovered', 'embeds', 'links', 'linksLoading', 'outline', 'baseFiles', 'baseStatus', 'message'] as const
const VIEW_FIELDS = ['mode', 'selectionStart', 'selectionEnd', 'selectionRequest', 'editorReset', 'localEditRevision'] as const
interface RouteDocument {
  key: string
  vault: VaultReference
  path: string
  state: Partial<WorkbenchRouteSnapshot>
  epoch: number
  durableEpoch?: number
  hydratedEpoch?: number | undefined
  hydratedRevision?: string | null | undefined
  hydration?: { epoch: number; revision: string | null | undefined; promise: Promise<void> } | undefined
  relationshipsAbort?: AbortController | undefined
  embedsAbort?: AbortController | undefined
  baseAbort?: AbortController | undefined
  baseEdits: Map<Promise<boolean>, AbortController>
  saving: Promise<boolean> | null
  saveAbort: AbortController | null
  draftTimer: ReturnType<typeof setTimeout> | null
  draftFlight: Promise<void> | null
}

export class WorkbenchRouteController {
  private snapshot = initialSnapshot()
  private readonly documents = new Map<string, RouteDocument>()
  private readonly documentLoads = new Map<string, { abort: AbortController; promise: Promise<RouteDocument | undefined> }>()
  private readonly documentSelections = new Map<string, number>()
  private readonly linkedLoads = new Map<string, { abort: AbortController; lifetime: number | undefined; state: Partial<WorkbenchRouteSnapshot> }>()
  private readonly paneViews = new Map<string, Partial<WorkbenchRouteSnapshot>>()
  private readonly paneLifetimes = new Map<string, { owner: string; epoch: number }>()
  private paneLifetime = 0
  private readonly listeners = new Set<() => void>()
  private disposal: Promise<void> | null = null
  private vaultGeneration = 0
  private propertyTypes: { vault: VaultReference; values: ObsidianPropertyTypes } | null = null
  private propertyTypesAbort: AbortController | null = null
  private propertyTypesRevision: string | null | undefined
  private propertyTypeWrite: AbortController | null = null
  private facetsAbort: AbortController | null = null
  private graphAbort: AbortController | null = null
  private graphResult: Promise<boolean> | null = null
  private readonly propertyInputDrafts = new Map<string, Map<string, string>>()
  private shellSession: WorkbenchSession = createWorkbenchSession(ROUTE_PREFIX, null, 'pane-1')
  private readonly recentlyClosed: RouteTabSummary[] = []
  private noteFocusHistory: Array<NoteTarget & { paneId: string; tabId: string }> = []
  private readonly historyBack: string[] = []
  private readonly historyForward: string[] = []
  private bookmarks: TockTutorBookmark[] = []
  private workspaces: NamedWorkspace[] = []
  private operation = 0
  private recoveryTarget: NoteTarget | null = null
  private recoveryOperation = 0
  private recoveryAbort: AbortController | null = null
  private embedTargets: readonly string[] = Object.freeze([])
  private selectionRequestId = 0
  private treeComplete = false
  private treeAbort: AbortController | null = null
  private treeGeneration = 0
  private attachmentPreviewAbort: AbortController | null = null
  private attachmentDownloadAbort: AbortController | null = null
  private dispatchRevision = 0
  private operationAbort: AbortController | null = null
  private mergeReviewAbort: AbortController | null = null
  private pendingMerge: { vault: VaultReference; paths: Set<string> } | null = null
  private sidebarSearchAbort: AbortController | null = null
  private sidebarSearchOperation = 0
  private searchTimer: ReturnType<typeof setTimeout> | null = null
  private searchPreviewAbort: AbortController | null = null
  private searchPreviewOperation = 0
  private eventDispose: (() => void) | null = null
  private pendingDispatch: PendingNativeDispatch | null = null
  private pendingRename: { fromPath: string; toPath: string; vault: VaultReference } | null = null
  private pathname = ROUTE_PREFIX
  private started = false
  private disposed = false

  constructor(
    private readonly remote: WorkbenchRouteRemote,
    private readonly navigate: TockTutorRouteOwnerProps['navigate'],
    private readonly now: () => Date = () => new Date(),
    private readonly storage: KeyValueStorage | null = defaultWorkbenchStorage(),
  ) {}

  getSnapshot = (): WorkbenchRouteSnapshot => this.snapshot

  getObsidianPropertyTypes = (): ObsidianPropertyTypes => this.propertyTypes && sameVault(this.snapshot.vault, this.propertyTypes.vault)
    ? this.propertyTypes.values : EMPTY_OBSIDIAN_TYPES

  async handleDispatch(
    event: TockTutorNativeActionsDispatchEvent,
  ): Promise<TockTutorNativeActionsDispatchResult> {
    const vault = this.snapshot.vault
    if (this.disposed || this.snapshot.phase !== 'ready' || vault === null) return 'stale'
    const revision = this.dispatchRevision
    if (event.operationId.length === 0 || event.operationId.length > 256
      || /[\u0000-\u001f\u007f]/u.test(event.operationId)) return 'failed'
    if (event.kind === 'quick-action') {
      if (event.action === 'new' || event.action === 'capture') {
        return await this.openDispatchDialog(event.action, event.operationId, revision, vault)
      }
      if (event.action === 'search') {
        this.openSearch('')
        return 'handled'
      }
    }
    const request = event.kind === 'protocol'
      ? event.request
      : event.action === 'daily' ? { action: 'daily' as const } : undefined
    if (request === undefined) return 'failed'
    if (request.action === 'choose-vault' || request.vault !== undefined || request.clipboard === true || request.paneType === 'window') return 'failed'
    if (request.vaultId !== undefined
      && (!/^vault:[0-9a-f]{64}$/u.test(request.vaultId)
        || request.vaultGeneration !== vault.generation
        || request.vaultId !== vault.id)) return 'stale'
    if (request.action === 'search') {
      if (request.query !== undefined && request.query.length > 1_000) return 'failed'
      this.openSearch(request.query ?? '')
      return 'handled'
    }
    if (request.paneType === 'split') {
      if (!await this.prepareDispatchPane(revision, vault)) return this.dispatchCurrent(revision, vault) ? 'failed' : 'stale'
    }
    if (request.action === 'open') {
      if (request.file === undefined) {
        if (this.snapshot.saveStatus !== 'saved' && !await this.save()) return 'failed'
        if (!this.dispatchCurrent(revision, vault)) return 'stale'
        this.navigate(ROUTE_PREFIX)
        return 'handled'
      }
      const target = protocolFileTarget(request.file)
      if (target === null) return 'failed'
      const opened = await this.select(target.path, true, revision)
      if (!this.dispatchCurrent(revision, vault)) return 'stale'
      if (!opened) return 'failed'
      if (target.fragment !== undefined) {
        const line = targetLine(this.snapshot.source, target.fragment)
        if (line !== null) this.jumpToLine(line)
      }
      return 'handled'
    }
    if (request.action === 'daily') {
      const journal = buildJournalNote({
        folder: this.snapshot.settings?.journalFolder ?? 'Journals',
        now: this.now(),
      })
      const path = journal.path
      const exists = this.snapshot.path === path || this.snapshot.entries.some(entry => entry.path === path)
      if (exists && request.ifExists === undefined) {
        if (request.content !== undefined) return 'failed'
        if (request.silent === true) return 'handled'
        const opened = await this.select(path, true, revision)
        if (!this.dispatchCurrent(revision, vault)) return 'stale'
        return opened ? 'handled' : 'failed'
      }
      return await this.createDispatchedDocument(
        path,
        request.content ?? journal.content,
        request.silent === true,
        revision,
        vault,
        request.ifExists,
      )
    }
    if (request.action === 'unique') {
      const existing = new Set(this.snapshot.entries.filter(entry => entry.kind === 'document').map(entry => entry.path))
      if (this.snapshot.path !== null) existing.add(this.snapshot.path)
      return await this.createDispatchedDocument(
        uniqueNotePath(this.now(), existing),
        request.content ?? '',
        request.silent === true,
        revision,
        vault,
      )
    }
    if (request.action !== 'new') return 'failed'
    const path = request.file ?? (request.name === undefined
      ? undefined
      : /\.md$/iu.test(request.name) ? request.name : `${request.name}.md`)
    if (path === undefined || !isSafeVaultRelativePath(path) || !/\.md$/iu.test(path)) return 'failed'
    return await this.createDispatchedDocument(
      path,
      request.content ?? '',
      request.silent === true,
      revision,
      vault,
      request.ifExists,
    )
  }

  private async prepareDispatchPane(revision: number, vault: VaultReference): Promise<boolean> {
    if (this.snapshot.panes.length >= MAX_PANE_GROUPS) return false
    if (this.snapshot.saveStatus !== 'saved' && !await this.save()) return false
    if (!this.dispatchCurrent(revision, vault)) return false
    const used = new Set(this.snapshot.panes.map(pane => pane.id))
    const id = Array.from({ length: MAX_PANE_GROUPS }, (_, index) => `pane-${String(index + 1)}`)
      .find(candidate => !used.has(candidate))
    if (id === undefined) return false
    this.shellSession = addPaneGroup(this.shellSession, id).session
    this.syncShell()
    return true
  }

  private async createDispatchedDocument(
    path: string,
    content: string,
    silent: boolean,
    revision: number,
    vault: VaultReference,
    ifExists?: 'prepend' | 'append' | 'overwrite',
  ): Promise<TockTutorNativeActionsDispatchResult> {
    if (!isSafeVaultRelativePath(path) || !/\.md$/iu.test(path) || !boundedSource(content)) return 'failed'
    const previousPath = this.snapshot.path
    const recoveryWasOpen = this.snapshot.recoveryOpen === true
    if (recoveryWasOpen) {
      this.cancelRecoveryOperations()
      this.update({ selectedSnapshot: null, snapshots: Object.freeze([]) })
    }
    if (this.snapshot.saveStatus !== 'saved' && !await this.save()) return 'failed'
    if (!this.dispatchCurrent(revision, vault)) return 'stale'
    const failureFallback = `${path} could not be ${ifExists === undefined ? 'created' : 'updated'}.`
    try {
      let result: WriteDocumentResult
      let operation = 'created'
      if (ifExists !== undefined) {
        const existingResult = await this.remote.tocktutorWorkbench.openDocument(path, vault)
        if (!this.dispatchCurrent(revision, vault)) return 'stale'
        let existing: OpenDocumentResult | null = null
        try { existing = remoteValue(existingResult) } catch (error) {
          if (!(error instanceof RemoteCallError) || error.code !== 'not-found') throw error
        }
        if (existing !== null) {
          if (existing.generation !== vault.generation || existing.path !== path) return 'stale'
          const merged = ifExists === 'overwrite' ? content
            : content === '' ? existing.content
              : ifExists === 'prepend' ? `${content}${content.endsWith('\n') || existing.content.startsWith('\n') ? '' : '\n'}${existing.content}`
                : `${existing.content}${existing.content.endsWith('\n') || content.startsWith('\n') ? '' : '\n'}${content}`
          if (!boundedSource(merged)) return 'failed'
          result = remoteValue(await this.remote.tocktutorWorkbench.saveDocument({
            content: merged,
            expectedRevision: existing.revision,
            expectedVault: vault,
            path,
          }))
          operation = 'updated'
          content = merged
        } else {
          result = remoteValue(await this.remote.tocktutorWorkbench.createDocument({ content, expectedVault: vault, path }))
        }
      } else {
        result = remoteValue(await this.remote.tocktutorWorkbench.createDocument({ content, expectedVault: vault, path }))
      }
      if (!this.dispatchCurrent(revision, vault)) return 'stale'
      if (result.generation !== vault.generation || result.path !== path
        || (operation === 'created' ? result.status !== 'created' : result.status !== 'saved')) return 'failed'
      // Keep the bounded tree snapshot in sync before recording the new tab. Workspace
      // restore filters persisted tabs against this snapshot, so a just-created note
      // must be visible before another pane or workspace can capture it.
      if (!await this.refreshTree(vault)) return this.dispatchCurrent(revision, vault) ? 'failed' : 'stale'
      if (!this.dispatchCurrent(revision, vault)) return 'stale'
      if (silent) return 'handled'
      this.update({
        documentKind: 'markdown',
        message: `${path} ${operation}.`,
        mode: this.defaultNewTabMode(),
        path,
        revision: result.revision,
        saveStatus: 'saved',
        source: content,
      })
      this.recordOpen(path, true, previousPath)
      this.navigate(routeForPath(path))
      if (recoveryWasOpen) void this.setRecoveryOpen(true)
      return 'handled'
    } catch (error) {
      if (this.dispatchCurrent(revision, vault) && !this.operationAbort?.signal.aborted) {
        this.update({ message: this.failureMessage(error, failureFallback) })
      }
      return this.dispatchCurrent(revision, vault) ? 'failed' : 'stale'
    }
  }

  private openDispatchDialog(
    kind: 'capture' | 'new',
    operationId: string,
    revision: number,
    vault: VaultReference,
  ): Promise<TockTutorNativeActionsDispatchResult> {
    this.settlePendingDispatch('stale')
    this.update({ dispatchDialog: kind })
    return new Promise(resolve => {
      this.pendingDispatch = { kind, operationId, resolve, revision, submitting: false, vault }
    })
  }

  async submitDispatchDialog(draft: NativeDispatchDraft): Promise<void> {
    const pending = this.pendingDispatch
    if (pending === null || pending.submitting) return
    pending.submitting = true
    let path: string
    let content: string
    if (pending.kind === 'new') {
      path = draft.path?.trim() ?? ''
      content = ''
    } else {
      const title = draft.title?.trim() ?? ''
      const text = draft.text ?? ''
      if (title.length === 0 || title.length > 200 || text.length > 100_000) {
        this.settlePendingDispatch('failed')
        return
      }
      try {
        const capture = buildCaptureNote({
          body: text,
          existing: new Set(this.snapshot.entries.filter(entry => entry.kind === 'document').map(entry => entry.path)),
          now: this.now(),
          title,
        })
        path = capture.path
        content = capture.content
      } catch {
        this.settlePendingDispatch('failed')
        return
      }
    }
    const result = await this.createDispatchedDocument(
      path,
      content,
      false,
      pending.revision,
      pending.vault,
    )
    if (this.pendingDispatch === pending) this.settlePendingDispatch(result)
  }

  cancelDispatchDialog(): void {
    this.settlePendingDispatch('failed')
  }

  private searchMatchIndex(match: VaultSearchMatch): number {
    return (this.snapshot.searchMatches ?? []).findIndex(candidate => candidate.id !== undefined && match.id !== undefined
      ? candidate.id === match.id
      : candidate.path === match.path
        && candidate.kind === match.kind
        && candidate.line === match.line
        && candidate.preview === match.preview)
  }

  setSearchActiveIndex(index: number): boolean {
    const matches = this.snapshot.searchMatches ?? []
    if (!Number.isSafeInteger(index) || index < 0 || index >= matches.length) return false
    this.cancelSearchPreview()
    this.update({ searchActiveIndex: index, searchPreview: null, searchPreviewError: null, searchPreviewLoading: false })
    void this.previewSearchMatch(index)
    return true
  }

  moveSearchActive(delta: number): boolean {
    const matches = this.snapshot.searchMatches ?? []
    if (matches.length === 0 || !Number.isSafeInteger(delta) || delta === 0) return false
    const current = this.snapshot.searchActiveIndex ?? 0
    const next = (current + delta % matches.length + matches.length) % matches.length
    return this.setSearchActiveIndex(next)
  }

  async openSearchMatch(match: VaultSearchMatch, newTab = false): Promise<boolean> {
    const index = this.searchMatchIndex(match)
    if (index < 0 || !validSearchResult({
      cursor: null,
      generation: this.snapshot.vault?.generation ?? -1,
      matches: [match],
      query: this.snapshot.searchQuery.trim(),
      scan: { bytes: 0, entries: 0, files: 0 },
      truncated: false,
      truncationReason: null,
      warnings: [],
    }, this.snapshot.vault ?? { generation: -1, id: '' })) return false
    this.cancelSearchPreview()
    this.update({ searchActiveIndex: index, searchPreview: null, searchPreviewLoading: false })
    const opened = await this.select(match.path, true, undefined, true, newTab)
    if (!opened) return false
    if (match.line !== null) this.jumpToMatch(match.line, match.lineEnd ?? match.line)
    return true
  }

  async previewSearchMatch(matchOrIndex: VaultSearchMatch | number): Promise<boolean> {
    const index = typeof matchOrIndex === 'number'
      ? matchOrIndex
      : this.searchMatchIndex(matchOrIndex)
    const match = this.snapshot.searchMatches?.[index]
    const vault = this.snapshot.vault
    if (match === undefined || vault === null || !this.snapshot.searchOpen) return false
    this.update({ searchActiveIndex: index, searchPreview: null, searchPreviewError: null, searchPreviewLoading: true })
    const operation = this.nextSearchPreviewOperation()
    try {
      const opened = remoteValue(await this.remote.tocktutorWorkbench.openDocument(match.path, vault, operation.signal))
      if (!this.currentSearchPreview(operation.id, vault, match.path)) return false
      if (opened.generation !== vault.generation
        || opened.path !== match.path
        || (match.revision !== undefined && opened.revision !== match.revision)
        || typeof opened.revision !== 'string'
        || !boundedSource(opened.content)) {
        this.update({ searchPreviewError: 'Preview is no longer current.', searchPreviewLoading: false })
        return false
      }
      this.update({
        searchPreview: Object.freeze({
          content: opened.content,
          generation: opened.generation,
          line: match.line,
          lineEnd: match.lineEnd ?? match.line,
          path: opened.path,
          revision: opened.revision,
        }),
        searchPreviewError: null,
        searchPreviewLoading: false,
      })
      return true
    } catch {
      if (this.currentSearchPreview(operation.id, vault, match.path)) {
        this.update({ searchPreviewError: 'Preview could not be loaded.', searchPreviewLoading: false })
      }
      return false
    }
  }

  hideSearchPreview(): void {
    this.cancelSearchPreview()
    this.update({ searchPreview: null, searchPreviewError: null, searchPreviewLoading: false })
  }

  setSearchQuery(query: string): void {
    if (query.length > 1_000) return
    this.nextSearchRequest()
    const trimmed = query.trim()
    this.update({
      searchActiveIndex: null,
      searchAnswer: { status: 'idle', answer: '', citations: [] },
      searchError: null,
      searchIntelligenceStatus: null,
      searchLoading: trimmed !== '' && this.snapshot.vault !== null,
      searchMatches: trimmed === '' ? recentSearchMatches(this.snapshot.entries) : Object.freeze([]),
      searchCursor: null,
      searchPreview: null,
      searchPreviewError: null,
      searchPreviewLoading: false,
      searchQuery: query,
    })
    this.scheduleSearch()
  }

  private async loadRecentSearch(vault: VaultReference): Promise<void> {
    const operation = this.nextOperation()
    const treeGeneration = this.treeGeneration
    const initialEntries = this.snapshot.entries
    const entriesByPath = new Map(initialEntries.map(entry => [entry.path, entry]))
    const cursors = new Set<string>()
    let cursor: string | null = null
    try {
      for (let pageIndex = 0; pageIndex < 100; pageIndex += 1) {
        const page: VaultTreePage = remoteValue(await this.remote.tocktutorWorkbench.listTree({
          expectedVault: vault,
          limit: 200,
          ...(cursor === null ? {} : { cursor }),
        }, operation.signal))
        if (!this.current(operation.id, vault) || treeGeneration !== this.treeGeneration || page.generation !== vault.generation) return
        if (this.snapshot.entries !== initialEntries) break
        for (const entry of page.entries) entriesByPath.set(entry.path, entry)
        if (page.cursor === null) break
        if (cursors.has(page.cursor)) return
        cursors.add(page.cursor)
        cursor = page.cursor
      }
      if (this.current(operation.id, vault) && treeGeneration === this.treeGeneration && this.snapshot.searchOpen && this.snapshot.searchQuery.trim() === '') {
        // A tree already pending when search began can publish without changing its generation.
        const nextEntries = this.snapshot.entries === initialEntries
          ? Object.freeze([...entriesByPath.values()])
          : this.snapshot.entries
        this.update({ entries: nextEntries, searchMatches: recentSearchMatches(nextEntries) })
      }
    } catch {
      // The initial bounded tree page remains a valid recent-notes fallback.
    }
  }

  closeSearch(): void {
    this.nextSearchRequest()
    this.update({ searchActiveIndex: null, searchAnswer: { status: 'idle', answer: '', citations: [] }, searchDirectory: '', searchIntelligenceStatus: null, searchLoading: false, searchMatches: Object.freeze([]), searchCursor: null, searchModifiedFrom: null, searchModifiedTo: null, searchOpen: false, searchPreview: null, searchPreviewError: null, searchPreviewLoading: false, searchQuery: '', searchTitleOnly: false })
  }

  openSidebarSearch(): void {
    if (this.snapshot.searchOpen && this.snapshot.searchPresentation === 'sidebar') return
    this.update({ searchMode: 'query', searchDirectory: '', searchModifiedFrom: null, searchModifiedTo: null, searchTitleOnly: false })
    this.openSearch(this.snapshot.searchQuery, 'sidebar')
  }

  openSearch(query: string, presentation: 'dialog' | 'sidebar' = 'dialog'): void {
    if (query.length > 1_000) return
    if (presentation === 'sidebar' && this.snapshot.searchOpen && this.snapshot.searchPresentation !== 'sidebar') this.nextOperation()
    this.update({ searchPresentation: presentation })
    this.nextSearchRequest()
    const trimmed = query.trim()
    this.update({
      searchActiveIndex: null,
      searchAnswer: { status: 'idle', answer: '', citations: [] },
      searchError: null,
      searchIntelligenceStatus: null,
      searchLoading: trimmed !== '' && this.snapshot.vault !== null,
      searchMatches: trimmed === '' ? recentSearchMatches(this.snapshot.entries) : Object.freeze([]),
      searchCursor: null,
      searchOpen: true,
      searchPresentation: presentation,
      searchPreview: null,
      searchPreviewError: null,
      searchPreviewLoading: false,
      searchQuery: query,
    })
    if (trimmed === '' && this.snapshot.vault !== null && presentation === 'dialog') void this.loadRecentSearch(this.snapshot.vault)
    else this.scheduleSearch()
  }

  setSearchMode(mode: 'query' | 'related'): void {
    this.nextOperation()
    const trimmed = this.snapshot.searchQuery.trim()
    this.update({
      searchActiveIndex: null,
      searchAnswer: { status: 'idle', answer: '', citations: [] },
      searchError: null,
      searchIntelligenceStatus: null,
      searchLoading: trimmed !== '' && this.snapshot.vault !== null,
      searchMatches: trimmed === '' ? recentSearchMatches(this.snapshot.entries) : Object.freeze([]),
      searchCursor: null,
      searchMode: mode,
      searchPreview: null,
      searchPreviewError: null,
      searchPreviewLoading: false,
    })
    this.scheduleSearch()
  }

  setSearchFilters(filters: { directory?: string; modifiedFrom?: number | null; modifiedTo?: number | null; titleOnly?: boolean }): void {
    this.nextOperation()
    const trimmed = this.snapshot.searchQuery.trim()
    this.update({
      searchActiveIndex: null,
      searchAnswer: { status: 'idle', answer: '', citations: [] },
      searchDirectory: filters.directory ?? '',
      searchError: null,
      searchIntelligenceStatus: null,
      searchLoading: trimmed !== '' && this.snapshot.vault !== null,
      searchMatches: trimmed === '' ? recentSearchMatches(this.snapshot.entries) : Object.freeze([]),
      searchCursor: null,
      searchModifiedFrom: filters.modifiedFrom ?? null,
      searchModifiedTo: filters.modifiedTo ?? null,
      searchPreview: null,
      searchPreviewError: null,
      searchPreviewLoading: false,
      searchTitleOnly: filters.titleOnly === true,
    })
    this.scheduleSearch()
  }

  private scheduleSearch(): void {
    if (this.searchTimer !== null) clearTimeout(this.searchTimer)
    this.searchTimer = null
    if (this.snapshot.searchQuery.trim() === '' || this.snapshot.vault === null || !this.snapshot.searchOpen) return
    const query = this.snapshot.searchQuery.trim()
    this.searchTimer = setTimeout(() => {
      this.searchTimer = null
      if (this.snapshot.searchOpen && this.snapshot.searchQuery.trim() === query) void this.runSearch()
    }, 200)
  }

  async runSearch(): Promise<boolean> {
    if (this.searchTimer !== null) clearTimeout(this.searchTimer)
    this.searchTimer = null
    const vault = this.snapshot.vault
    const query = this.snapshot.searchQuery.trim()
    if (vault === null || query.length === 0 || query.length > 1_000) {
      this.update({ searchError: null, searchLoading: false, searchMatches: query.length === 0 ? recentSearchMatches(this.snapshot.entries) : Object.freeze([]) })
      return false
    }
    const mode = this.snapshot.searchMode ?? 'query'
    const operation = this.nextSearchRequest()
    this.update({ searchAnswer: { status: 'idle', answer: '', citations: [] }, searchError: null, searchIntelligenceStatus: null, searchLoading: true, searchMatches: Object.freeze([]) })
    try {
      const result = remoteValue(await this.remote.tocktutorWorkbench.search({
        ...(this.snapshot.searchDirectory === undefined || this.snapshot.searchDirectory === '' ? {} : { directory: this.snapshot.searchDirectory }),
        ...(this.snapshot.searchModifiedFrom === undefined || this.snapshot.searchModifiedFrom === null ? {} : { modifiedFrom: this.snapshot.searchModifiedFrom }),
        ...(this.snapshot.searchModifiedTo === undefined || this.snapshot.searchModifiedTo === null ? {} : { modifiedTo: this.snapshot.searchModifiedTo }),
        ...(this.snapshot.searchTitleOnly === true ? { titleOnly: true } : {}),
        expectedVault: vault,
        limit: 100,
        mode,
        query,
      }, operation.signal))
      if (!this.currentSearchRequest(operation, vault)) return false
      if (!validSearchResult(result, vault) || result.query !== query) {
        this.update({ message: 'Search returned an invalid result.', searchError: 'Search returned an invalid result.', searchLoading: false })
        return false
      }
      const matches = Object.freeze(result.matches.map(match => Object.freeze({ ...match })))
      this.update({
        message: result.truncated ? 'Search returned a bounded partial result.' : `${String(result.matches.length)} search results.`,
        searchActiveIndex: matches.length > 0 ? 0 : null,
        searchError: null,
        searchIntelligenceStatus: null,
        searchLoading: false,
        searchMatches: matches,
        searchPreview: null,
        searchPreviewError: null,
        searchPreviewLoading: false,
        searchCursor: result.cursor,
      })
      if (this.snapshot.searchPresentation === 'sidebar') return true
      await this.enhanceSearch(operation, vault, query, mode)
      if (!this.currentSearchRequest(operation, vault)) return false
      const enhancedMatches = this.snapshot.searchMatches ?? matches
      if (enhancedMatches.length > 0 && this.snapshot.searchActiveIndex === null) void this.previewSearchMatch(0)
      else if (matches.length > 0 && this.snapshot.searchPreview === null) void this.previewSearchMatch(0)
      return true
    } catch {
      if (this.currentSearchRequest(operation, vault) && !operation.signal.aborted) {
        this.update({ message: 'Search could not be completed.', searchError: 'Search could not be completed.', searchLoading: false })
      }
      return false
    }
  }

  private async enhanceSearch(
    operation: { id: number; signal: AbortSignal },
    vault: VaultReference,
    query: string,
    mode: 'query' | 'related',
  ): Promise<void> {
    const intelligence = this.remote.tocktutorAssistant
    if (intelligence?.searchIntelligence === undefined) return
    let automatic = false
    if (intelligence.currentSettings !== undefined) {
      try {
        const settings = remoteValue(await intelligence.currentSettings(operation.signal))
        automatic = settings.aiSearch === 'automatic'
        this.update({ searchIntelligenceProvider: settings.provider, searchIntelligenceModel: settings.model })
      } catch { return }
    }
    if (mode !== 'related' && !automatic) return
    const localMatches = this.snapshot.searchMatches ?? []
    try {
      const result = remoteValue(await intelligence.searchIntelligence({
        query,
        vaultGeneration: vault.generation,
        mode: 'related',
        ...(this.snapshot.searchDirectory ? { directory: this.snapshot.searchDirectory } : {}),
        ...(this.snapshot.searchModifiedFrom == null ? {} : { modifiedFrom: this.snapshot.searchModifiedFrom }),
        ...(this.snapshot.searchModifiedTo == null ? {} : { modifiedTo: this.snapshot.searchModifiedTo }),
        ...(this.snapshot.searchTitleOnly ? { titleOnly: true } : {}),
      }, operation.signal))
      if (!this.current(operation.id, vault)) return
      this.update({ searchIntelligenceStatus: result.status })
      if (result.status === 'applied' && result.matches.length > 0 && validSearchResult({
        cursor: null,
        generation: vault.generation,
        matches: result.matches,
        query,
        scan: { bytes: 0, entries: 0, files: 0 },
        truncated: false,
        truncationReason: null,
        warnings: [],
      }, vault)) {
        const merged = new Map<string, VaultSearchMatch>()
        for (const match of [...localMatches, ...result.matches]) {
          const identity = JSON.stringify([
            match.path,
            match.kind,
            match.line,
            match.lineEnd ?? null,
            match.operator ?? null,
            match.preview,
            match.provenance ?? null,
            match.revision ?? null,
          ])
          const previous = merged.get(identity)
          if (previous === undefined || (match.score ?? 0) > (previous.score ?? 0)) merged.set(identity, match)
        }
        const matches = Object.freeze([...merged.values()]
          .toSorted(compareSearchMatches)
          .map(match => Object.freeze({ ...match })))
        this.update({
          message: `${String(matches.length)} related search results.`,
          searchActiveIndex: matches.length > 0 ? 0 : null,
          searchMatches: matches,
        })
      }
    } catch {
      if (this.current(operation.id, vault) && !operation.signal.aborted) this.update({ searchIntelligenceStatus: 'error' })
    }
  }

  async runQuickAnswer(): Promise<boolean> {
    const intelligence = this.remote.tocktutorAssistant
    const vault = this.snapshot.vault
    const query = this.snapshot.searchQuery.trim()
    if (intelligence?.quickAnswer === undefined || vault === null || query === '' || !this.snapshot.searchOpen) {
      this.update({ searchAnswer: { status: intelligence?.quickAnswer === undefined ? 'unavailable' : 'no-evidence', answer: '', citations: [] } })
      return false
    }
    const mode = this.snapshot.searchMode ?? 'query'
    const matches = (this.snapshot.searchMatches ?? []).slice(0, 20)
    if (matches.length === 0) {
      this.update({ searchAnswer: { status: 'no-evidence', answer: '', citations: [] } })
      return false
    }
    const operation = this.nextOperation()
    const candidates = matches.map((match, index) => ({
      id: `qa-${String(index + 1)}`,
      ...(match.revision === undefined ? {} : { revision: match.revision }),
      path: match.path,
      line: match.line,
      ...(match.lineEnd === undefined ? {} : { lineEnd: match.lineEnd }),
      preview: match.preview,
    }))
    this.update({ searchAnswer: { status: 'thinking', answer: '', citations: [] } })
    try {
      const result = remoteValue(await intelligence.quickAnswer({
        mode,
        query,
        vaultGeneration: vault.generation,
        ...(this.snapshot.searchDirectory ? { directory: this.snapshot.searchDirectory } : {}),
        ...(this.snapshot.searchModifiedFrom == null ? {} : { modifiedFrom: this.snapshot.searchModifiedFrom }),
        ...(this.snapshot.searchModifiedTo == null ? {} : { modifiedTo: this.snapshot.searchModifiedTo }),
        ...(this.snapshot.searchTitleOnly ? { titleOnly: true } : {}),
        candidates,
      }, operation.signal))
      if (!this.current(operation.id, vault)) return false
      const status = result.status === 'provider-unavailable' || result.status === 'disabled' ? 'unavailable' : result.status
      this.update({ searchAnswer: { status, answer: result.answer, citations: result.citations } })
      return result.status === 'completed'
    } catch {
      if (this.current(operation.id, vault) && !operation.signal.aborted) this.update({ searchAnswer: { status: 'error', answer: '', citations: [] } })
      return false
    }
  }

  cancelQuickAnswer(): void {
    if (this.snapshot.searchAnswer?.status !== 'thinking') return
    this.nextOperation()
    this.update({ searchAnswer: { status: 'cancelled', answer: '', citations: [] } })
  }

  retryQuickAnswer(): Promise<boolean> {
    return this.runQuickAnswer()
  }

  async loadMoreSearch(): Promise<boolean> {
    const vault = this.snapshot.vault
    const cursor = this.snapshot.searchCursor
    const query = this.snapshot.searchQuery.trim()
    if (vault === null || cursor === null || query.length === 0) return false
    const mode = this.snapshot.searchMode ?? 'query'
    const operation = this.nextSearchRequest()
    this.update({ searchError: null, searchLoading: true })
    try {
      const result = remoteValue(await this.remote.tocktutorWorkbench.search({
        ...(cursor === null ? {} : { cursor }),
        ...(this.snapshot.searchDirectory === undefined || this.snapshot.searchDirectory === '' ? {} : { directory: this.snapshot.searchDirectory }),
        ...(this.snapshot.searchModifiedFrom === undefined || this.snapshot.searchModifiedFrom === null ? {} : { modifiedFrom: this.snapshot.searchModifiedFrom }),
        ...(this.snapshot.searchModifiedTo === undefined || this.snapshot.searchModifiedTo === null ? {} : { modifiedTo: this.snapshot.searchModifiedTo }),
        ...(this.snapshot.searchTitleOnly === true ? { titleOnly: true } : {}),
        expectedVault: vault,
        limit: 100,
        mode,
        query,
      }, operation.signal))
      if (!this.currentSearchRequest(operation, vault) || operation.signal.aborted) return false
      if (!validSearchResult(result, vault) || result.query !== query || result.cursor === cursor) {
        this.update({ message: 'Search returned an invalid result.', searchError: 'Search returned an invalid result.', searchLoading: false })
        return false
      }
      const existing = this.snapshot.searchMatches ?? []
      const seen = new Set(existing.map(match => match.id ?? `${match.path}:${match.kind}:${String(match.line)}:${match.preview}`))
      const additions = result.matches.filter(match => {
        const id = match.id ?? `${match.path}:${match.kind}:${String(match.line)}:${match.preview}`
        if (seen.has(id)) return false
        seen.add(id)
        return true
      })
      this.update({
        message: result.truncated ? 'Search returned a bounded partial result.' : `${String(existing.length + additions.length)} search results.`,
        searchActiveIndex: this.snapshot.searchActiveIndex ?? (existing.length + additions.length > 0 ? 0 : null),
        searchError: null,
        searchLoading: false,
        searchMatches: Object.freeze([...existing, ...additions].map(match => Object.freeze({ ...match }))),
        searchCursor: result.cursor,
      })
      return true
    } catch {
      if (this.currentSearchRequest(operation, vault) && !operation.signal.aborted) {
        this.update({ message: 'Search could not be completed.', searchError: 'Search could not be completed.', searchLoading: false })
      }
      return false
    }
  }

  getPropertySuggestions = () => ({
    names: [...new Set([...(this.snapshot.facets?.properties.map(item => item.key) ?? []), ...Object.keys(this.getObsidianPropertyTypes())])].filter(isValidPropertyName),
    tags: this.snapshot.facets?.tags.map(item => item.tag) ?? [],
    status: this.snapshot.facetsStatus ?? 'idle',
    incomplete: this.snapshot.facets?.complete === false || this.snapshot.facets?.truncated === true,
    onRetry: () => { void this.loadFacets() },
  })

  async loadFacets(): Promise<boolean> {
    const vault = this.snapshot.vault
    if (vault === null || this.disposed) return false
    this.facetsAbort?.abort()
    const abort = new AbortController()
    this.facetsAbort = abort
    const current = (): boolean => !this.disposed && !abort.signal.aborted && this.facetsAbort === abort && sameVault(this.snapshot.vault, vault)
    this.update({ facets: null, facetsStatus: 'loading' })
    try {
      const facets = remoteValue(await this.remote.tocktutorWorkbench.facets({ expectedVault: vault, limit: 1_000 }, abort.signal))
      if (!current()) return false
      if (facets.generation !== vault.generation
        || !Array.isArray(facets.tags) || !Array.isArray(facets.properties)
        || facets.tags.length > 1_000 || facets.properties.length > 1_000
        || facets.tags.some(item => typeof item.tag !== 'string')
        || facets.properties.some(item => typeof item.key !== 'string')) throw new Error('Invalid suggestions')
      this.update({ facets, facetsStatus: 'ready' })
      return true
    } catch {
      if (current()) this.update({ facets: null, facetsStatus: 'error' })
      return false
    }
  }

  private refreshLocalGraph(): void {
    if (this.snapshot.graphMode !== 'local') return
    if (this.snapshot.path !== null && ['markdown', 'canvas'].includes(documentKind(this.snapshot.path) ?? '')) {
      void this.loadGraph('local')
      return
    }
    this.graphAbort?.abort()
    this.graphAbort = null
    this.graphResult = null
    this.update({ graph: null, graphProjection: null, graphError: null, graphLayout: Object.freeze([]), graphLoading: false })
  }

  private graphView(graph: VaultGraphResult): Pick<WorkbenchRouteSnapshot, 'graphProjection' | 'graphLayout'> {
    const settings = this.snapshot.settings
    const graphProjection = Object.freeze(projectGraph(graph, {
      includeOrphans: settings?.graphIncludeOrphans ?? true,
      query: settings?.graphQuery ?? '',
      ...(graph.path !== null ? { local: { depth: settings?.graphDepth ?? 2, direction: settings?.graphLocalDirection ?? 'both', includeNeighborLinks: settings?.graphIncludeNeighborLinks ?? true } } : {}),
    }))
    return { graphProjection, graphLayout: Object.freeze(layoutGraph(graphProjection, {
      centerForce: 0.1, iterations: 32, linkDistance: 120, linkForce: 0.08, repelForce: 1_800,
    }).map(node => Object.freeze(node))) }
  }

  loadGraph(mode: 'global' | 'local'): Promise<boolean> {
    this.graphResult = this.loadGraphResult(mode)
    return this.graphResult
  }

  private async loadGraphResult(mode: 'global' | 'local'): Promise<boolean> {
    const vault = this.snapshot.vault
    const path = mode === 'local' ? this.snapshot.path : null
    if (this.disposed || this.snapshot.phase !== 'ready' || vault === null || (mode === 'local' && path === null)) return false
    const pane = this.snapshot.focusedPaneId, lifetime = this.paneLifetimeFor(pane)
    const document = this.activeDocument()
    this.graphAbort?.abort()
    const abort = new AbortController()
    this.graphAbort = abort
    const current = (): boolean => !this.disposed && !abort.signal.aborted && this.graphAbort === abort && sameVault(this.snapshot.vault, vault)
      && (mode === 'global' || this.snapshot.path === path && this.snapshot.focusedPaneId === pane && this.paneLifetimeFor(pane) === lifetime
        && (!document || this.documentCurrent(document)))
    this.update({ graph: null, graphProjection: null, graphError: null, graphLayout: Object.freeze([]), graphLoading: true, graphMode: mode })
    try {
      const graph = await loadGraphPages({
        ...(mode === 'local'
          ? { depth: this.snapshot.settings?.graphDepth ?? 2, direction: this.snapshot.settings?.graphLocalDirection ?? 'both', path: path!, scope: 'local' }
          : {
              includeAttachments: this.snapshot.settings?.graphIncludeAttachments ?? false,
              includeTags: this.snapshot.settings?.graphIncludeTags ?? false,
              scope: 'global',
            }),
        expectedVault: vault,
      }, abort.signal, async (request, signal) => remoteValue(await this.remote.tocktutorWorkbench.graph(request, signal)))
      if (!current()) return false
      this.update({ graph, ...this.graphView(graph) })
      return true
    } catch {
      if (current()) this.update({ graphError: 'Graph could not be loaded. Retry to refresh the map.' })
      return false
    } finally {
      if (this.graphAbort === abort) { this.graphAbort = null; this.update({ graphLoading: false }) }
    }
  }

  async openGraphNode(path: string, mode: 'local' | 'note'): Promise<boolean> {
    const previousResult = this.graphResult
    if (!await this.select(path)) return false
    if (mode === 'note') return true
    // Selecting another note already starts its Local Graph.
    if (this.snapshot.graphMode === 'local' && this.snapshot.path === path && this.graphResult !== previousResult && this.graphResult) return await this.graphResult
    return await this.loadGraph('local')
  }

  slashLinkContext(pane = this.snapshot.focusedPaneId): SlashLinkContext | undefined {
    const { vault, path, source, revision, mode } = this.snapshot
    if (!vault || !path || pane !== this.snapshot.focusedPaneId || mode !== 'live-preview' || this.snapshot.documentKind !== 'markdown' || this.snapshot.documentUnavailable) return undefined
    const lifetime = this.paneLifetimeFor(pane), operation = this.operation
    const isCurrent = (): boolean => !this.disposed && sameVault(this.snapshot.vault, vault) && this.snapshot.path === path
      && this.snapshot.focusedPaneId === pane && this.paneLifetimeFor(pane) === lifetime && this.operation === operation
      && this.snapshot.source === source && this.snapshot.revision === revision && this.snapshot.mode === mode && !this.snapshot.documentUnavailable
    return {
      sourcePath: path, entries: this.snapshot.entries, isCurrent,
      reportUnlinked: result => {
        if (result.writtenPath && !this.disposed) this.update({ message: `${result.writtenPath} retained in its vault; the source was left untouched. Use an existing-file link to insert it.` })
      },
      resolve: async (request, signal) => {
        if (!isCurrent() || signal.aborted) throw new Error('The source note changed. Reopen the command.')
        if (request.kind === 'new-note' || request.kind === 'upload') {
          let destination: string, dataBase64 = ''
          if (request.kind === 'new-note') {
            destination = request.path
            markdownLinkHref(path, destination) // Validate decoded vault identities before I/O.
            const folder = destination.split('/').slice(0, -1).join('/')
            if (!/\.md$/iu.test(destination) || destination.split('/').at(-1)!.length > 255
              || (folder && !this.snapshot.entries.some(entry => entry.kind === 'directory' && entry.path === folder))) throw new Error('Choose an existing folder and a valid Markdown filename.')
            if (this.snapshot.entries.some(entry => entry.path.toLocaleLowerCase() === destination.toLocaleLowerCase())) throw new Error('A file with that name already exists.')
          } else {
            if (request.file.size > 25 * 1024 * 1024) throw new Error('Choose a file no larger than 25 MiB.')
            destination = attachmentTargetPath(this.snapshot.settings?.attachmentFolder ?? 'Attachments', request.file.name, new Set(this.snapshot.entries.map(entry => entry.path)))
            markdownLinkHref(path, destination)
            const bytes = new Uint8Array(await request.file.arrayBuffer())
            if (bytes.byteLength !== request.file.size) throw new Error('The file changed while reading it.')
            let binary = ''
            for (let offset = 0; offset < bytes.length; offset += 32_768) binary += String.fromCharCode(...bytes.subarray(offset, offset + 32_768))
            dataBase64 = btoa(binary)
          }
          if (!isCurrent() || signal.aborted) throw new Error('The source note changed. Reopen the command.')
          try {
            // Once sent, retain the receipt even if the form closes; cancellation cannot undo a filesystem write.
            const written = request.kind === 'new-note'
              ? remoteValue(await this.remote.tocktutorWorkbench.createDocument({ content: '', expectedVault: vault, path: destination }))
              : remoteValue(await this.remote.tocktutorWorkbench.storeAttachment({ dataBase64, expectedVault: vault, path: destination }))
            if (written.status !== (request.kind === 'new-note' ? 'created' : 'stored') || written.path !== destination || written.generation !== vault.generation) throw new Error('Invalid write receipt.')
            await this.refreshTree(vault, true)
            return { href: markdownLinkHref(path, destination), label: request.kind === 'new-note' ? noteTitle(destination) : destination.split('/').at(-1)!, writtenPath: destination }
          } catch (error) {
            await this.refreshTree(vault, true)
            if (error instanceof RemoteCallError && error.code === 'exists') throw new Error('A file with that name already exists.')
            const uncertain = new SlashWriteUncertainError(destination)
            if (!this.disposed) this.update({ message: uncertain.message })
            throw uncertain
          }
        }
        if (request.kind === 'attachment') {
          if (!isSupportedAttachment(request.path)) throw new Error('Attachment type is unsupported.')
          const preview = remoteValue(await this.remote.tocktutorWorkbench.previewAttachment(request.path, vault, signal))
          if (!isCurrent() || signal.aborted) throw new Error('The source note changed. Reopen the command.')
          if (preview.path !== request.path || preview.generation !== vault.generation) throw new Error('That attachment is unavailable.')
          return { href: markdownLinkHref(path, preview.path), label: preview.path.split('/').at(-1)! }
        }
        const opened = remoteValue(await this.remote.tocktutorWorkbench.openDocument(request.path, vault, signal))
        if (!isCurrent() || signal.aborted) throw new Error('The source note changed. Reopen the command.')
        if (opened.path !== request.path || opened.generation !== vault.generation || !/\.(?:md|markdown)$/iu.test(request.path)) throw new Error('That note is unavailable.')
        return { href: markdownLinkHref(path, opened.path), label: noteTitle(opened.path) }
      },
    }
  }

  async openInternalLink(target: string, kind?: 'markdown'): Promise<ReadingLinkResult | null> {
    const vault = this.snapshot.vault
    const path = this.snapshot.path
    if (vault === null || path === null || this.snapshot.documentKind !== 'markdown'
      || target.length === 0 || target.length > 4_096 || /[\u0000-\u001f\u007f]/u.test(target)) return null
    if (kind === 'markdown') {
      const resolved = resolveMarkdownLink(path, target)
      if (!resolved) return null
      const entry = this.snapshot.entries.find(entry => entry.path === resolved.path)
      if (entry?.kind === 'attachment') return await this.previewAttachment(resolved.path) ? { fragment: resolved.fragment } : null
      if (entry?.kind !== 'document' || !/\.(?:md|markdown)$/iu.test(resolved.path) || !await this.select(resolved.path)) return null
      this.setMode('reading')
      return { fragment: resolved.fragment }
    }
    let links = this.snapshot.links
    if (links === null || links === undefined || links.path !== path || links.generation !== vault.generation) {
      if (!await this.loadRelationships()) return null
      links = this.snapshot.links
    }
    if (links === null || links === undefined) return null
    const record = links.outgoingDetails.find(candidate => candidate.kind === 'wiki' && candidate.authoredTarget === target)
    if (record?.status !== 'resolved' || record.resolvedPath === null) return null
    if (!await this.select(record.resolvedPath)) return null
    this.setMode('reading')
    return { fragment: record.fragment }
  }

  async openSmartView(kind: 'recent' | 'tasks' | 'journals' | 'favorites' | 'collections' | 'tags'): Promise<boolean> {
    this.openSearch('')
    if (kind === 'recent') {
      this.update({ searchMatches: recentSearchMatches(this.snapshot.entries) })
      return true
    }
    if (kind === 'tags') return await this.loadFacets()
    const query = kind === 'tasks' ? 'task:todo'
      : kind === 'journals' ? 'path:Journals'
        : kind === 'favorites' ? '[favorite:true]'
          : '[kind:collection]'
    this.setSearchQuery(query)
    this.setSearchMode('query')
    return await this.runSearch()
  }

  private documentCurrent(document: RouteDocument, epoch = document.epoch): boolean {
    return !this.disposed && sameVault(this.snapshot.vault, document.vault)
      && this.documents.get(document.key) === document && document.epoch === epoch
  }

  private publishDocument(document: RouteDocument, change: Partial<WorkbenchRouteSnapshot>): void {
    if (!this.documentCurrent(document)) return
    document.state = { ...document.state, ...change }
    if (this.activeDocument() === document) this.update(change)
    else this.update({})
  }

  private hydrateDocument(document: RouteDocument): Promise<void> {
    const epoch = document.epoch
    const revision = document.state.revision
    if (!this.documentCurrent(document) || (document.hydratedEpoch === epoch && document.hydratedRevision === revision)) return Promise.resolve()
    if (document.hydration?.epoch === epoch && document.hydration.revision === revision) return document.hydration.promise
    const promise = Promise.all(document.state.documentKind === 'markdown'
      ? [this.loadRelationships(document), this.loadEmbeds(document)]
      : document.state.documentKind === 'base' ? [this.hydrateBaseRows(document.path)] : []).then(results => {
        if (document.hydration?.promise === promise && this.documentCurrent(document, epoch) && document.state.revision === revision && results.every(Boolean)) { document.hydratedEpoch = epoch; document.hydratedRevision = revision }
      }).finally(() => { if (document.hydration?.promise === promise) document.hydration = undefined })
    document.hydration = { epoch, revision, promise }
    return promise
  }

  async loadRelationships(document = this.activeDocument()): Promise<boolean> {
    if (!document || document.state.documentKind !== 'markdown' || !this.documentCurrent(document)) return false
    const { vault, path, epoch } = document
    const revision = document.state.revision
    document.relationshipsAbort?.abort()
    const abort = new AbortController()
    document.relationshipsAbort = abort
    this.publishDocument(document, { links: null, linksLoading: true, outline: null })
    try {
      const [outlineResult, linksResult] = await Promise.all([
        this.remote.tocktutorWorkbench.outline({ expectedVault: vault, includeFootnotes: true, path }, abort.signal),
        this.remote.tocktutorWorkbench.links({ expectedVault: vault, includeUnlinked: true, path }, abort.signal),
      ])
      const outline = remoteValue(outlineResult)
      const links = remoteValue(linksResult)
      if (!this.documentCurrent(document, epoch) || document.state.revision !== revision || abort.signal.aborted
        || outline.generation !== vault.generation || links.generation !== vault.generation
        || outline.path !== path || links.path !== path || !Array.isArray(outline.headings)
        || !Array.isArray(links.backlinkDetails) || !Array.isArray(links.outgoingDetails)) return false
      this.publishDocument(document, { links, outline })
      return true
    } catch { return false }
    finally {
      if (document.relationshipsAbort === abort) {
        document.relationshipsAbort = undefined
        this.publishDocument(document, { linksLoading: false })
      }
    }
  }

  private jumpToMatch(line: number, lineEnd: number): boolean {
    if (!Number.isSafeInteger(line) || line < 1 || !Number.isSafeInteger(lineEnd) || lineEnd < line || this.snapshot.path === null) return false
    const lines = this.snapshot.source.replace(/\r\n?/gu, '\n').split('\n')
    if (line > lines.length) return false
    const start = lines.slice(0, line - 1).reduce((offset, current) => offset + current.length + 1, 0)
    const endLine = Math.min(lineEnd, lines.length)
    const end = start + lines.slice(line - 1, endLine).reduce((offset, current, index) => offset + current.length + (index + line < endLine ? 1 : 0), 0)
    this.setMode('source')
    this.setSelection(authoredSourceOffset(this.snapshot.source, start), authoredSourceOffset(this.snapshot.source, end))
    this.update({ selectionRequest: Object.freeze({ from: start, id: this.selectionRequestId += 1, to: end }) })
    return true
  }

  jumpToLine(line: number): boolean {
    return this.jumpToMatch(line, line)
  }

  private settlePendingDispatch(result: TockTutorNativeActionsDispatchResult): void {
    const pending = this.pendingDispatch
    if (pending === null) return
    this.pendingDispatch = null
    this.update({ dispatchDialog: null })
    pending.resolve(result)
  }

  private dispatchCurrent(revision: number, vault: VaultReference): boolean {
    return !this.disposed && revision === this.dispatchRevision && sameVault(this.snapshot.vault, vault)
  }

  private invalidateDispatch(): void {
    this.dispatchRevision += 1
    this.settlePendingDispatch('stale')
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private documentKey(vault: VaultReference, path: string): string {
    return JSON.stringify([vault.id, vault.generation, path])
  }

  private activeDocument(): RouteDocument | undefined {
    const { vault, path } = this.snapshot
    return vault && path ? this.documents.get(this.documentKey(vault, path)) : undefined
  }

  private update(change: Partial<WorkbenchRouteSnapshot>): void {
    if (this.disposed) return
    this.snapshot = Object.freeze({ ...this.snapshot, ...change })
    const { vault, path } = this.snapshot
    if (vault && path && this.snapshot.revision !== null) {
      const key = this.documentKey(vault, path)
      let document = this.documents.get(key)
      if (!document) {
        document = { key, vault, path, state: {}, epoch: 0, baseEdits: new Map(), saving: null, saveAbort: null, draftTimer: null, draftFlight: null }
        this.documents.set(key, document)
      }
      const state = { ...document.state }
      for (const field of DOCUMENT_FIELDS) Object.assign(state, { [field]: this.snapshot[field] })
      if (state.source !== document.state.source) document.epoch += 1
      document.state = state
      const view = { ...this.paneViews.get(this.snapshot.focusedPaneId) }
      for (const field of VIEW_FIELDS) Object.assign(view, { [field]: this.snapshot[field] })
      this.paneViews.set(this.snapshot.focusedPaneId, view)
    }
    this.rememberNoteFocus()
    for (const listener of this.listeners) listener()
  }

  private focusTargetCurrent(target: NoteTarget & { paneId: string; tabId: string }): boolean {
    const pane = this.pane(target.paneId)
    return this.noteTargetCurrent(target) && !pane?.linkedView
      && pane?.tabs.some(tab => tab.id === target.tabId && tab.path === target.path) === true
  }

  private rememberNoteFocus(): void {
    this.noteFocusHistory = this.noteFocusHistory.filter(target => this.focusTargetCurrent(target))
    const { vault, path, focusedPaneId: paneId, revision } = this.snapshot
    const pane = this.pane(paneId), tab = pane?.tabs.find(tab => tab.id === pane.activeTabId)
    if (!vault || !path || !revision || !tab?.id || tab.path !== path || documentKind(path) !== 'markdown' || pane?.linkedView) return
    const target = { vault, path, paneId, tabId: tab.id }
    if (!this.focusTargetCurrent(target)) return
    this.noteFocusHistory = [...this.noteFocusHistory.filter(other => other.paneId !== paneId || other.tabId !== tab.id), target]
      .slice(-MAX_PANE_GROUPS * MAX_NOTE_TABS)
  }

  private lastNoteTarget(): (NoteTarget & { paneId: string; tabId: string }) | undefined {
    const pane = this.pane()
    return this.noteFocusHistory.findLast(target => this.focusTargetCurrent(target)
      && !(target.paneId === pane?.id && target.tabId === pane.activeTabId && target.path === this.snapshot.path))
  }

  canFocusLastNote(): boolean { return this.lastNoteTarget() !== undefined }

  async focusLastNote(): Promise<boolean> {
    const target = this.lastNoteTarget()
    return !!target && this.activateTab(target.paneId, target.path, target.tabId, () => this.focusTargetCurrent(target))
  }

  getPaneSnapshot(id: string): WorkbenchRouteSnapshot {
    const pane = this.pane(id)
    const path = pane?.activePath ?? null
    const document = path && this.snapshot.vault ? this.documents.get(this.documentKey(this.snapshot.vault, path)) : undefined
    const mode = pane?.tabs.find(tab => pane.activeTabId === undefined ? tab.path === path : tab.id === pane.activeTabId)?.mode ?? 'live-preview'
    const empty = pane?.linkedView ? initialSnapshot() : null
    return { ...this.snapshot, ...(empty ? { ...Object.fromEntries(DOCUMENT_FIELDS.map(field => [field, empty[field]])), graph: null, graphProjection: null, graphError: null, graphLayout: [], graphLoading: false, graphMode: 'local' as const } : {}), source: '', revision: null, documentKind: null, documentUnavailable: false, saveStatus: 'saved',
      ...document?.state, ...this.paneViews.get(id), ...(pane?.linkedView ? this.linkedLoads.get(id)?.state : {}), localEditRevision: this.paneViews.get(id)?.localEditRevision ?? 0, mode, path, focusedPaneId: id }
  }

  paneLifetimeFor(id: string): number | undefined { return this.paneLifetimes.get(id)?.epoch }

  nativeNoteOwnerKey(): string {
    const group = this.shellSession.groups.find(group => group.id === this.snapshot.focusedPaneId)
    return `${group?.id ?? ''}:${group?.activeTabId ?? ''}:${this.paneLifetimeFor(this.snapshot.focusedPaneId) ?? ''}`
  }

  bindPaneEdit(id: string): (source: string) => boolean {
    const snapshot = this.getPaneSnapshot(id)
    const document = snapshot.vault && snapshot.path ? this.documents.get(this.documentKey(snapshot.vault, snapshot.path)) : undefined
    const lifetime = this.paneLifetimes.get(id)?.epoch
    let epoch = document?.epoch
    return source => {
      if (!document || this.disposed || !sameVault(this.snapshot.vault, document.vault)
        || this.paneLifetimes.get(id)?.epoch !== lifetime
        || this.pane(id)?.activePath !== document.path || this.documents.get(document.key) !== document) return false
      if (document.epoch !== epoch) {
        const editorReset = (this.paneViews.get(id)?.editorReset ?? 0) + 1
        this.paneViews.set(id, { ...this.paneViews.get(id), editorReset })
        document.state = { ...document.state, message: 'This pane changed in another view. The stale edit was not applied; retry against the current text.' }
        if (this.activeDocument() === document) this.update({ ...document.state, ...(this.snapshot.focusedPaneId === id ? { editorReset } : {}) })
        else this.update({})
        return false
      }
      if (!boundedSource(source)) return false
      if (document.state.source === source) return true
      if (this.activeDocument() === document) this.edit(source, id)
      else {
        document.state = { ...document.state, source, saveStatus: 'unsaved', message: 'Unsaved changes.' }
        document.epoch += 1
        this.markDocumentDirty(document.path, true)
        this.scheduleDocumentDraft(document)
      }
      epoch = document.epoch
      return true
    }
  }

  private markDocumentDirty(path: string, dirty: boolean): void {
    const group = this.shellSession.groups.find(group => group.tabs.some(tab => tab.path === path))
    if (group) this.shellSession = markTabDirty(this.shellSession, group.id, path, dirty)
    this.syncShell()
  }

  noteTargetCurrent(target: NoteTarget): boolean {
    return !this.disposed && this.snapshot.phase === 'ready' && sameVault(this.snapshot.vault, target.vault)
      && isSafeVaultRelativePath(target.path) && supportedDocument(target.path)
      && (!this.treeComplete || this.snapshot.entries.some(entry => entry.kind === 'document' && entry.path === target.path))
      && this.documents.get(this.documentKey(target.vault, target.path))?.state.documentUnavailable !== true
  }

  private async withNoteDocument(target: NoteTarget, run: (document: RouteDocument) => Promise<boolean>): Promise<boolean> {
    if (!this.noteTargetCurrent(target)) return false
    const key = this.documentKey(target.vault, target.path)
    this.documentSelections.set(key, (this.documentSelections.get(key) ?? 0) + 1)
    try {
      const document = this.documents.get(key) ?? await this.loadPaneDocument(target.vault, target.path)
      return !!document && this.noteTargetCurrent(target) && this.documentCurrent(document) && await run(document)
    } finally {
      const count = (this.documentSelections.get(key) ?? 1) - 1
      if (count > 0) this.documentSelections.set(key, count)
      else this.documentSelections.delete(key)
      this.pruneDocuments()
    }
  }

  private defaultNewTabMode(): RouteEditorMode {
    return this.snapshot.settings?.defaultViewMode === 'reading' ? 'reading' : this.snapshot.settings?.defaultEditingMode ?? 'live-preview'
  }

  async openSidebarNote(target: NoteTarget, placement: 'tab' | 'right' | 'current', ownerCurrent: () => boolean = () => true): Promise<boolean> {
    if (!ownerCurrent()) return false
    const owner = this.snapshot.focusedPaneId, lifetime = this.paneLifetimeFor(owner)
    return this.withNoteDocument(target, async document => {
      if (!ownerCurrent() || this.snapshot.focusedPaneId !== owner || this.paneLifetimeFor(owner) !== lifetime) return false
      let groupId = owner
      const group = this.shellSession.groups.find(group => group.id === owner && !group.linkedView)
      if (!group) return false
      if (placement === 'right') {
        if (this.shellSession.groups.length >= MAX_PANE_GROUPS) return false
        const added = splitPaneGroup(this.shellSession, owner, 'horizontal')
        this.shellSession = added.session
        groupId = added.groupId
        // The split helper clones the source tab; this command opens the clicked note instead.
        const created = this.shellSession.groups.find(group => group.id === groupId)!
        created.tabs = []; created.activeTabId = null
      } else if (group.tabs.length >= MAX_NOTE_TABS && !group.tabs.some(tab => tab.path === target.path) && !(placement === 'current' && group.activeTabId)) {
        this.update({ message: `This pane is limited to ${String(MAX_NOTE_TABS)} note tabs.` })
        return false
      }
      const active = group.tabs.find(tab => tab.id === group.activeTabId)
      const requestedMode = placement === 'current' && active?.path === null ? routeModeFromSession(active.mode) : this.defaultNewTabMode()
      const mode = documentKind(target.path) !== 'markdown' && requestedMode === 'source' ? 'reading' : requestedMode
      this.shellSession = openNoteTab(this.shellSession, groupId, target.path, { mode: sessionModeFromRoute(mode), lastEditingMode: this.snapshot.settings?.defaultEditingMode === 'source' ? 'source' : 'wysiwyg',
        ...(placement === 'current' ? { replaceActive: 'always' as const, pinned: active?.pinned === true } : {}) })
      this.cancelRecoveryOperations()
      this.syncShell({ ...document.state, path: target.path, mode: routeModeFromSession(this.shellSession.groups.find(group => group.id === groupId)!.tabs.find(tab => tab.path === target.path)!.mode),
        recoveryOpen: false, selectedSnapshot: null, snapshots: [], selectionStart: 0, selectionEnd: 0, selectionRequest: null })
      this.markDocumentDirty(target.path, document.state.saveStatus !== 'saved')
      this.navigate(routeForPath(target.path))
      return true
    })
  }

  async withNoteTarget(target: NoteTarget, save: boolean, run: (signal: AbortSignal) => Promise<void>): Promise<boolean> {
    return this.withNoteDocument(target, async document => {
      if (save && !await this.saveDocumentRecord(document)) return false
      if (!this.documentCurrent(document) || !this.noteTargetCurrent(target)) return false
      const epoch = document.epoch, revision = document.state.revision, abort = new AbortController()
      const signal = this.operationAbort ? AbortSignal.any([abort.signal, this.operationAbort.signal]) : abort.signal
      const current = (): boolean => this.documentCurrent(document, epoch) && this.noteTargetCurrent(target) && document.state.revision === revision
      const unsubscribe = this.subscribe(() => { if (!current()) abort.abort() })
      try { signal.throwIfAborted(); await run(signal); return !signal.aborted && current() }
      finally { unsubscribe(); abort.abort() }
    })
  }

  async duplicateNote(target: NoteTarget): Promise<boolean> {
    const duplicate = this.remote.tocktutorWorkbench.duplicateDocument
    if (!duplicate) return false
    return this.withNoteDocument(target, async document => {
      if (!await this.saveDocumentRecord(document) || !this.documentCurrent(document) || !document.state.revision) return false
      const { epoch } = document, revision = document.state.revision
      const stem = target.path.replace(/\.(?:md|markdown|canvas|base)$/iu, '')
      const extension = target.path.slice(stem.length)
      const operation = this.nextOperation()
      try {
        for (let index = 1; index <= 100; index++) {
          if (!this.current(operation.id, target.vault) || !this.documentCurrent(document, epoch) || document.state.revision !== revision) return false
          const path = `${stem} Copy${index === 1 ? '' : ` ${index}`}${extension}`
          try {
            const result = remoteValue(await duplicate.call(this.remote.tocktutorWorkbench, { expectedVault: target.vault, expectedRevision: revision, fromPath: target.path, toPath: path }, operation.signal))
            if (!this.current(operation.id, target.vault) || result.status !== 'duplicated' || result.fromPath !== target.path || result.path !== path || result.generation !== target.vault.generation) return false
            await this.refreshTree(target.vault)
            if (this.current(operation.id, target.vault)) await this.openSidebarNote({ path, vault: target.vault }, 'tab')
            return true
          } catch (error) {
            if (!(error instanceof RemoteCallError) || error.code !== 'exists') throw error
          }
        }
        this.update({ message: 'No available copy name was found. Rename an existing copy and try again.' })
      } catch (error) {
        if (this.current(operation.id, target.vault)) this.update({ message: this.failureMessage(error, 'The note could not be duplicated. Check the folder before retrying.') })
      }
      return false
    })
  }

  async splitPane(id: string, axis: 'horizontal' | 'vertical'): Promise<boolean> {
    if (!this.pane(id)?.activePath || this.shellSession.groups.length >= MAX_PANE_GROUPS) return false
    const added = splitPaneGroup(this.shellSession, id, axis)
    this.shellSession = focusPaneGroup(added.session, this.snapshot.focusedPaneId)
    this.syncShell()
    return this.focusPane(added.groupId)
  }

  async openLinkedView(id: string, kind: LinkedViewKind): Promise<boolean> {
    if (this.disposed || this.snapshot.phase !== 'ready' || this.getPaneSnapshot(id).documentKind !== 'markdown' || this.pane(id)?.linkedView) return false
    const added = openLinkedPane(this.shellSession, id, kind)
    if (added.groupId === id) return false
    this.shellSession = added.session
    this.syncShell()
    const lifetime = this.paneLifetimeFor(added.groupId)
    await this.loadLinkedView(added.groupId)
    return !this.disposed && this.paneLifetimeFor(added.groupId) === lifetime
  }

  selectPropertiesPane(id: string): void {
    if (this.disposed || this.pane(id)?.linkedView?.kind !== 'properties') return
    this.shellSession.propertiesGroupId = id
    this.syncShell()
  }

  unlinkLinkedView(id: string): void {
    this.shellSession = unlinkPane(this.shellSession, id)
    this.syncShell()
  }

  toggleLinkedPin(id: string): void {
    this.shellSession = toggleLinkedPanePin(this.shellSession, id)
    this.syncShell()
  }

  getPropertyDrafts(id: string): Map<string, string> {
    const { vault, path } = this.getPaneSnapshot(id)
    if (!vault || !path) return new Map()
    // Input drafts belong to a vault/note, not a view or editing mode.
    const key = JSON.stringify([vault.id, path])
    let drafts = this.propertyInputDrafts.get(key)
    if (!drafts) { drafts = new Map(); this.propertyInputDrafts.set(key, drafts) }
    return drafts
  }

  bindPropertyActions(id: string) {
    const edit = this.bindPaneEdit(id)
    const lifetime = this.paneLifetimeFor(id)
    const change = (transform: (source: string) => string): boolean => {
      const snapshot = this.getPaneSnapshot(id)
      if (this.paneLifetimeFor(id) !== lifetime || snapshot.documentKind !== 'markdown' || snapshot.documentUnavailable
        || (!this.pane(id)?.linkedView && snapshot.mode === 'reading')) return false
      try { return edit(transform(snapshot.source)) } catch { return false }
    }
    return {
      set: (key: string, value: PropertyValue) => change(source => setFrontmatterProperty(source, key, value)),
      rename: (from: string, to: string) => change(source => renameFrontmatterProperty(source, from, to)),
      remove: (key: string) => change(source => removeFrontmatterProperty(source, key)),
      changeType: this.remote.tocktutorWorkbench?.setObsidianPropertyType
        ? (key: string, target: EditablePropertyType, allowLossy: boolean) => {
          if (this.paneLifetimeFor(id) !== lifetime) return Promise.reject(new Error('The note changed.'))
          return this.changePropertyType(id, key, target, allowLossy)
        } : undefined,
    }
  }

  async loadPropertyTypes(): Promise<boolean> {
    const vault = this.snapshot.vault
    if (!vault || this.disposed) return false
    this.propertyTypesAbort?.abort()
    const abort = new AbortController()
    this.propertyTypesAbort = abort
    const current = () => !this.disposed && !abort.signal.aborted && this.propertyTypesAbort === abort && sameVault(this.snapshot.vault, vault)
    try {
      if (this.remote.tocktutorWorkbench.getObsidianPropertyRegistry) {
        const result = remoteValue(await this.remote.tocktutorWorkbench.getObsidianPropertyRegistry(vault, abort.signal))
        if (!current()) return false
        if (result.generation !== vault.generation || !(result.revision === null || /^file:[0-9a-f]{64}$/u.test(result.revision))) throw new Error('Invalid property settings')
        this.propertyTypesRevision = result.revision
        this.propertyTypes = { vault, values: Object.freeze({ ...result.types }) }
      } else if (this.remote.tocktutorWorkbench.getObsidianPropertyTypes) {
        const values = remoteValue(await this.remote.tocktutorWorkbench.getObsidianPropertyTypes(vault, abort.signal))
        if (!current()) return false
        this.propertyTypes = { vault, values: Object.freeze({ ...values }) }
      } else return false
      this.update({})
      return true
    } catch {
      if (current()) this.propertyTypesRevision = undefined
      return false
    }
  }

  async changePropertyType(id: string, key: string, target: EditablePropertyType, allowLossy = false): Promise<boolean> {
    const initial = this.getPaneSnapshot(id), lifetime = this.paneLifetimeFor(id)
    if (!initial.vault || !initial.path || initial.documentKind !== 'markdown' || initial.documentUnavailable) throw new Error('Open a Markdown note before changing its property type.')
    const vault = initial.vault
    if (!this.pane(id)?.linkedView && initial.mode === 'reading') throw new Error('Switch to an editing mode before changing this type.')
    if (this.propertyTypeWrite) throw new Error('Wait for the current type change to finish.')
    const proposal = preparePropertyTypeChange(initial.source, key, target)
    if (!proposal.ok) throw new Error(proposal.message)
    if (proposal.lossy && !allowLossy) throw new Error('Confirm the value conversion before changing this type.')
    const setter = this.remote.tocktutorWorkbench.setObsidianPropertyType
    if (!setter) throw new Error('Remembered property types are unavailable.')
    const edit = this.bindPaneEdit(id), abort = new AbortController()
    this.propertyTypeWrite = abort
    const current = () => !this.disposed && !abort.signal.aborted && this.paneLifetimeFor(id) === lifetime
      && sameVault(this.snapshot.vault, vault) && this.getPaneSnapshot(id).path === initial.path && this.getPaneSnapshot(id).source === initial.source
      && this.getPaneSnapshot(id).localEditRevision === initial.localEditRevision
    try {
      if (this.propertyTypesRevision === undefined && !await this.loadPropertyTypes()) throw new Error('Property settings could not be read. Your note is unchanged; retry after correcting the settings.')
      if (!current()) throw new Error('The note changed. Your original values were not converted.')
      const expectedRevision = this.propertyTypesRevision ?? null
      if (proposal.nextSource !== initial.source) {
        const recovery = remoteValue(await this.remote.tocktutorWorkbench.captureSnapshot({ expectedVault: initial.vault, path: initial.path, content: initial.source, reason: 'manual' }, abort.signal))
        if (!current() || recovery.generation !== initial.vault.generation || recovery.snapshot?.path !== initial.path) throw new Error('A recovery copy could not be verified. Your original note is unchanged.')
      }
      if (!current()) throw new Error('The note changed. Your original values were not converted.')
      const saved = remoteValue(await this.remote.tocktutorWorkbench.setObsidianPropertyType!({ expectedVault: initial.vault, expectedRevision, key, type: obsidianPropertyType(key, target) }, abort.signal))
      if (saved.generation !== initial.vault.generation || !saved.revision || !/^file:[0-9a-f]{64}$/u.test(saved.revision)
        || saved.types[key] !== obsidianPropertyType(key, target)) throw new Error('The saved type could not be verified. Your original note is unchanged; reload before retrying.')
      if (sameVault(this.snapshot.vault, initial.vault)) {
        this.propertyTypesRevision = saved.revision
        this.propertyTypes = { vault: initial.vault, values: Object.freeze({ ...saved.types }) }
        this.update({})
      }
      if (!current() || !edit(proposal.nextSource)) throw new Error('The note changed while its type was remembered. Your original values were not converted; reload the settings before retrying.')
      return true
    } catch (error) {
      this.propertyTypesRevision = undefined
      throw error
    } finally { if (this.propertyTypeWrite === abort) this.propertyTypeWrite = null }
  }

  bindLinkedProperty(id: string): (key: string, value: PropertyValue) => boolean {
    const set = this.bindPropertyActions(id).set
    return (key, value) => !!this.pane(id)?.linkedView && set(key, value)
  }

  async saveLinkedView(id: string): Promise<boolean> {
    const snapshot = this.getPaneSnapshot(id)
    const lifetime = this.paneLifetimeFor(id)
    if (!this.pane(id)?.linkedView || !snapshot.vault || !snapshot.path || snapshot.documentUnavailable) return false
    const document = this.documents.get(this.documentKey(snapshot.vault, snapshot.path))
    if (!document) return false
    const saved = await this.saveDocumentRecord(document)
    return saved && this.documentCurrent(document) && this.paneLifetimeFor(id) === lifetime
  }

  async navigateLinkedView(id: string, path: string): Promise<boolean> {
    const pane = this.pane(id)
    const linked = pane?.linkedView
    const vault = this.snapshot.vault
    const lifetime = this.paneLifetimeFor(id)
    const ownerCurrent = (): boolean => !this.disposed && this.paneLifetimeFor(id) === lifetime && vault !== null && sameVault(this.snapshot.vault, vault)
    if (!linked || !vault || !isSafeVaultRelativePath(path) || !supportedDocument(path)) return false
    let target = linked.sourceGroupId ? this.shellSession.groups.find(group => group.id === linked.sourceGroupId && !group.linkedView) : this.shellSession.groups.find(group => group.id === this.snapshot.focusedPaneId && !group.linkedView)
    const sourceTab = target?.tabs.find(tab => tab.id === linked.sourceTabId)
    if (linked.sourceGroupId && !sourceTab) return false
    if (!target) {
      if (this.shellSession.groups.length >= MAX_PANE_GROUPS) return false
      const added = addPaneGroup(this.shellSession)
      this.shellSession = added.session
      this.syncShell()
      target = this.shellSession.groups.find(group => group.id === added.groupId)
    }
    if (!target || !await this.focusPane(target.id, sourceTab?.path ?? undefined, ownerCurrent)) return false
    if (this.disposed || this.paneLifetimeFor(id) !== lifetime || !sameVault(this.snapshot.vault, vault)) return false
    if (!await this.select(path, true, undefined, true, false, false, ownerCurrent)) return false
    return true
  }

  async loadLinkedView(id: string): Promise<boolean> {
    const pane = this.pane(id)
    const path = pane?.activePath
    const vault = this.snapshot.vault
    if (!pane?.linkedView || !path || !vault || this.disposed) return false
    this.linkedLoads.get(id)?.abort.abort()
    const load = { abort: new AbortController(), lifetime: this.paneLifetimeFor(id), state: { linkedLoading: true, linkedError: null, graph: null, graphProjection: null, graphLayout: [] } as Partial<WorkbenchRouteSnapshot> }
    this.linkedLoads.set(id, load)
    const current = (): boolean => !this.disposed && !load.abort.signal.aborted && this.linkedLoads.get(id) === load && this.paneLifetimeFor(id) === load.lifetime && sameVault(this.snapshot.vault, vault) && this.pane(id)?.activePath === path
    this.update({})
    try {
      const retained = this.documents.get(this.documentKey(vault, path))
      if (retained?.state.documentUnavailable && retained.state.saveStatus !== 'saved') {
        const opened = remoteValue(await this.remote.tocktutorWorkbench.openDocument(path, vault, load.abort.signal))
        if (!current()) return false
        if (opened.path !== path || opened.generation !== vault.generation) throw new Error('This note is unavailable.')
        this.publishDocument(retained, { documentUnavailable: false })
      }
      const document = await this.loadPaneDocument(vault, path, false, this.operation)
      if (!current()) return false
      if (!document || document.state.documentUnavailable) throw new Error('This note is unavailable. Any local draft has been retained.')
      if (document.state.documentKind !== 'markdown') throw new Error('Open a Markdown note to use this linked view.')
      if (pane.linkedView.kind === 'graph') {
        const graph = remoteValue(await this.remote.tocktutorWorkbench.graph({ expectedVault: vault, path, scope: 'local', direction: this.snapshot.settings?.graphLocalDirection ?? 'both', depth: this.snapshot.settings?.graphDepth ?? 2, limit: 180 }, load.abort.signal))
        if (!current()) return false
        if (!this.documentCurrent(document)) throw new Error('This note changed while its graph was loading. Retry against the current note.')
        if (graph.generation !== vault.generation || graph.path !== path) throw new Error('The graph response no longer matches this note.')
        load.state = { ...load.state, graph, ...this.graphView(graph), graphMode: 'local' }
      } else if (pane.linkedView.kind === 'backlinks' || pane.linkedView.kind === 'outgoing-links') {
        await this.hydrateDocument(document)
        if (current() && !document.state.links) throw new Error('Relationships are unavailable.')
      }
      return current()
    } catch (error) {
      if (current()) load.state = { ...load.state, linkedError: this.failureMessage(error, 'This linked view is unavailable.') }
      return false
    } finally {
      if (current()) { load.state = { ...load.state, linkedLoading: false }; this.update({}) }
    }
  }

  resizeSplit(path: readonly number[], ratio: number): void {
    this.shellSession = resizePaneSplit(this.shellSession, path, ratio)
    this.syncShell()
  }

  private shellPanes(): readonly RoutePaneSummary[] {
    return Object.freeze(this.shellSession.groups.map(group => Object.freeze({
      ...(group.linkedView ? { linkedView: Object.freeze({ ...group.linkedView }) } : {}),
      activeTabId: group.activeTabId,
      activePath: group.linkedView?.path ?? group.tabs.find(tab => tab.id === group.activeTabId)?.path ?? null,
      id: group.id,
      tabs: Object.freeze(group.tabs.map(tab => Object.freeze({
        id: tab.id,
        dirty: tab.dirty,
        mode: routeModeFromSession(tab.mode),
        path: tab.path,
        pinned: tab.pinned,
      }))),
    })))
  }

  private syncShell(change: Partial<WorkbenchRouteSnapshot> = {}): void {
    syncLinkedViews(this.shellSession)
    for (const group of this.shellSession.groups) {
      const tab = group.tabs.find(tab => tab.id === group.activeTabId)
      const owner = JSON.stringify([this.shellSession.vault, tab?.id, tab?.path, group.linkedView])
      if (this.paneLifetimes.get(group.id)?.owner !== owner) this.paneLifetimes.set(group.id, { owner, epoch: ++this.paneLifetime })
    }
    for (const id of this.paneLifetimes.keys()) {
      if (!this.shellSession.groups.some(group => group.id === id)) { this.paneLifetimes.delete(id); this.paneViews.delete(id) }
    }
    for (const [id, load] of this.linkedLoads) {
      if (load.lifetime !== this.paneLifetimeFor(id)) { load.abort.abort(); this.linkedLoads.delete(id) }
    }
    this.update({
      layout: this.shellSession.layout,
      propertiesPaneId: this.shellSession.propertiesGroupId,
      canGoBack: this.historyBack.length > 0,
      canGoForward: this.historyForward.length > 0,
      focusedPaneId: this.shellSession.focusedGroupId,
      panes: this.shellPanes(),
      recentlyClosed: Object.freeze(this.recentlyClosed.map(tab => Object.freeze({ ...tab }))),
      workspaces: Object.freeze(this.workspaces.map(workspace => Object.freeze({ ...workspace }))),
      ...change,
    })
    this.pruneDocuments()
    const vaultId = this.shellSession.vault?.id
    if (this.storage !== null && vaultId !== undefined) {
      saveWorkbenchState(this.storage, vaultId, {
        focusMode: this.snapshot.focusMode === true,
        session: this.shellSession,
        workspaces: this.workspaces,
      })
    }
  }

  private pruneDocuments(): void {
    for (const [key, document] of this.documents) {
      const referenced = sameVault(this.shellSession.vault, document.vault) && this.shellSession.groups.some(group => group.linkedView?.path === document.path || group.tabs.some(tab => tab.path === document.path))
      if (!referenced && !(this.recoveryTarget?.path === document.path && sameVault(this.recoveryTarget.vault, document.vault)) && (document.state.saveStatus === 'saved' || document.durableEpoch === document.epoch)
        && !this.documentLoads.has(key) && !this.documentSelections.has(key)
        && !document.saving && document.baseEdits.size === 0 && !document.draftFlight && document.draftTimer === null) {
        document.relationshipsAbort?.abort()
        document.embedsAbort?.abort()
        document.baseAbort?.abort()
        this.documents.delete(key)
      }
    }
  }

  private pane(id = this.snapshot.focusedPaneId): RoutePaneSummary | undefined {
    return this.snapshot.panes.find(candidate => candidate.id === id)
  }

  private recordOpen(
    path: string,
    recordHistory = true,
    previous = this.snapshot.path,
  ): void {
    if (recordHistory && previous !== null && previous !== path) {
      this.historyBack.push(previous)
      if (this.historyBack.length > MAX_NOTE_TABS * MAX_PANE_GROUPS) this.historyBack.shift()
      this.historyForward.length = 0
    }
    this.shellSession = openNoteTab(
      this.shellSession,
      this.shellSession.focusedGroupId,
      path,
      { mode: sessionModeFromRoute(this.snapshot.mode), lastEditingMode: this.snapshot.settings?.defaultEditingMode === 'source' ? 'source' : 'wysiwyg', replaceActive: true },
    )
    this.shellSession = markTabDirty(this.shellSession, this.shellSession.focusedGroupId, path, false)
    this.syncShell()
  }

  private recordDirty(dirty: boolean): void {
    const path = this.snapshot.path
    if (path === null) return
    this.markDocumentDirty(path, dirty)
  }

  private scheduleDocumentDraft(document: RouteDocument): void {
    if (this.disposed) return
    if (document.draftTimer !== null) clearTimeout(document.draftTimer)
    document.draftTimer = setTimeout(() => {
      document.draftTimer = null
      void this.flushDocumentDraft(document).catch(error => {
        if (!this.disposed && this.activeDocument() === document) this.update({ message: this.failureMessage(error, 'Draft recovery failed.') })
      })
    }, 400)
  }

  private flushDocumentDraft(document: RouteDocument): Promise<void> {
    if (document.draftTimer !== null) clearTimeout(document.draftTimer)
    document.draftTimer = null
    const previous = document.draftFlight ?? Promise.resolve()
    const flight = previous.catch(() => undefined).then(async () => {
      if (document.state.saveStatus === 'saved') return
      const source = document.state.source ?? ''
      const epoch = document.epoch
      const revision = document.state.revision
      let error: unknown
      for (let attempt = 0; attempt < FINAL_DRAFT_ATTEMPTS; attempt += 1) {
        try {
          remoteValue(await this.remote.tocktutorWorkbench.saveDraft({ content: source, expectedVault: document.vault, path: document.path, ...(revision == null ? {} : { revision }) }))
          document.durableEpoch = epoch
          return
        } catch (caught) { error = caught }
      }
      throw error
    })
    document.draftFlight = flight
    void flight.finally(() => { if (document.draftFlight === flight) document.draftFlight = null; this.pruneDocuments() }).catch(() => undefined)
    return flight
  }

  private scheduleDraft(): void {
    const document = this.activeDocument()
    if (document) this.scheduleDocumentDraft(document)
  }

  private async flushPendingDraft(): Promise<void> {
    const results = await Promise.allSettled([...this.documents.values()].map(document => this.flushDocumentDraft(document)))
    const failed = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected')
    if (failed.length === 1) throw failed[0]!.reason
    if (failed.length) throw new AggregateError(failed.map(result => result.reason), 'The latest TockTutor drafts could not all be saved.')
  }

  private clearDocument(): void {
    this.invalidateDispatch()
    this.nextOperation()
    this.embedTargets = Object.freeze([])
    this.update({
      baseFiles: Object.freeze([]),
      baseStatus: 'ready',
      documentKind: null,
      draftRecovered: false,
      embeds: Object.freeze([]),
      links: null,
      message: 'Select a note from the vault.',
      organizationProposal: null,
      outline: null,
      path: null,
      recoveryOpen: false,
      revision: null,
      saveStatus: 'saved',
      selectedSnapshot: null,
      selectionEnd: 0,
      selectionRequest: null,
      selectionStart: 0,
      snapshots: Object.freeze([]),
      source: '',
      trash: Object.freeze([]),
    })
    this.refreshLocalGraph()
  }

  getRecoverySnapshot(): WorkbenchRouteSnapshot {
    const target = this.recoveryTarget
    const document = target && this.documents.get(this.documentKey(target.vault, target.path))
    return target && sameVault(this.snapshot.vault, target.vault) ? { ...this.snapshot, ...document?.state, path: target.path } : this.snapshot
  }

  async openNoteRecovery(target: NoteTarget): Promise<boolean> {
    return this.withNoteDocument(target, async () => {
      this.recoveryTarget = target
      await this.setRecoveryOpen(true)
      return this.noteTargetCurrent(target)
    })
  }

  private recoveryIdentity(): RecoveryIdentity | null {
    const snapshot = this.getRecoverySnapshot()
    const vault = snapshot.vault
    if (vault === null) return null
    return {
      paneId: snapshot.focusedPaneId,
      path: snapshot.path,
      revision: snapshot.revision,
      source: snapshot.source,
      vault,
    }
  }

  private cancelRecoveryOperations(): void {
    this.recoveryAbort?.abort()
    this.recoveryAbort = null
    this.recoveryOperation += 1
  }

  private nextRecoveryOperation(): { id: number; signal: AbortSignal } {
    this.cancelRecoveryOperations()
    const abort = new AbortController()
    this.recoveryAbort = abort
    return { id: this.recoveryOperation, signal: abort.signal }
  }

  private recoveryIdentityMatches(identity: RecoveryIdentity, requireRevision = true): boolean {
    const snapshot = this.getRecoverySnapshot()
    return !this.disposed
      && sameVault(snapshot.vault, identity.vault)
      && snapshot.focusedPaneId === identity.paneId
      && snapshot.path === identity.path
      && snapshot.source === identity.source
      && (!requireRevision || snapshot.revision === identity.revision)
  }

  private recoveryCurrent(id: number, identity: RecoveryIdentity): boolean {
    return this.recoveryOperation === id
      && this.recoveryAbort?.signal.aborted === false
      && this.recoveryIdentityMatches(identity)
  }

  private cancelSearchPreview(): void {
    this.searchPreviewAbort?.abort()
    this.searchPreviewAbort = null
    this.searchPreviewOperation += 1
  }

  private nextSearchPreviewOperation(): { id: number; signal: AbortSignal } {
    this.cancelSearchPreview()
    this.searchPreviewAbort = new AbortController()
    return { id: this.searchPreviewOperation, signal: this.searchPreviewAbort.signal }
  }

  private currentSearchPreview(id: number, vault: VaultReference, path: string): boolean {
    const active = this.snapshot.searchActiveIndex
    return !this.disposed
      && id === this.searchPreviewOperation
      && this.searchPreviewAbort?.signal.aborted === false
      && sameVault(this.snapshot.vault, vault)
      && this.snapshot.searchOpen
      && active !== null && active !== undefined
      && this.snapshot.searchMatches?.[active]?.path === path
  }

  private nextSearchRequest(): { id: number; signal: AbortSignal; sidebar: boolean } {
    this.sidebarSearchAbort?.abort()
    if (this.snapshot.searchPresentation !== 'sidebar') return { ...this.nextOperation(), sidebar: false }
    if (this.searchTimer !== null) clearTimeout(this.searchTimer)
    this.searchTimer = null
    this.cancelSearchPreview()
    this.sidebarSearchAbort = new AbortController()
    return { id: ++this.sidebarSearchOperation, signal: this.sidebarSearchAbort.signal, sidebar: true }
  }

  private currentSearchRequest(operation: { id: number; signal: AbortSignal; sidebar: boolean }, vault: VaultReference): boolean {
    return !this.disposed && !operation.signal.aborted && sameVault(this.snapshot.vault, vault)
      && (operation.sidebar ? operation.id === this.sidebarSearchOperation : this.current(operation.id, vault))
  }

  private nextOperation(): { id: number; signal: AbortSignal } {
    if (this.snapshot.searchPresentation !== 'sidebar') {
      if (this.searchTimer !== null) clearTimeout(this.searchTimer)
      this.searchTimer = null
    }
    this.cancelSearchPreview()
    this.cancelRecoveryOperations()
    this.operationAbort?.abort()
    this.operationAbort = new AbortController()
    this.operation += 1
    return { id: this.operation, signal: this.operationAbort.signal }
  }

  private cancelTreeRefresh(): void {
    this.treeAbort?.abort()
    this.treeAbort = null
    this.treeGeneration += 1
  }

  private cancelEmbedOperation(): void {
    this.activeDocument()?.embedsAbort?.abort()
  }

  private current(id: number, vault?: VaultReference): boolean {
    return !this.disposed
      && id === this.operation
      && (vault === undefined || sameVault(this.snapshot.vault, vault))
  }

  async syncLocation(pathname: string): Promise<void> {
    this.pathname = pathname
    if (!this.started) {
      this.started = true
      await this.reload()
      return
    }
    const path = pathFromTockTutorLocation(pathname)
    if (this.snapshot.phase !== 'ready' || path === this.snapshot.path) return
    if (path !== null) {
      await this.select(path, false)
      return
    }
    if (this.snapshot.saveStatus !== 'saved' && !await this.save()) {
      if (this.snapshot.path !== null) this.navigate(routeForPath(this.snapshot.path), 'replace')
      return
    }
    this.shellSession = setActiveNoteTab(
      this.shellSession,
      this.shellSession.focusedGroupId,
      null,
    )
    this.syncShell()
    this.clearDocument()
  }

  async reload(): Promise<void> {
    this.closeAttachmentPreview()
    try { await this.flushPendingDraft() } catch (error) {
      this.update({ message: this.failureMessage(error, 'Unresolved drafts prevent changing vaults.') })
      return
    }
    if (this.disposed) return
    this.treeComplete = false
    this.propertyTypes = null
    this.propertyTypesRevision = undefined
    this.propertyTypeWrite?.abort()
    this.propertyTypesAbort?.abort()
    this.propertyTypesAbort = null
    this.facetsAbort?.abort()
    this.facetsAbort = null
    this.graphAbort?.abort()
    this.graphAbort = null
    this.graphResult = null
    this.cancelTreeRefresh()
    for (const load of this.linkedLoads.values()) load.abort.abort()
    this.linkedLoads.clear()
    for (const load of this.documentLoads.values()) load.abort.abort()
    this.documentLoads.clear()
    for (const document of this.documents.values()) {
      document.relationshipsAbort?.abort()
      document.embedsAbort?.abort()
      document.baseAbort?.abort()
      document.hydration = undefined
      document.hydratedEpoch = undefined
    }
    this.sidebarSearchAbort?.abort()
    if (this.searchTimer !== null) clearTimeout(this.searchTimer)
    this.searchTimer = null
    this.invalidateDispatch()
    const operation = this.nextOperation()
    this.eventDispose ??= this.remote.$on('note-vault/change', event => { this.onVaultChange(event) })
    this.shellSession = createWorkbenchSession(ROUTE_PREFIX, null, 'pane-1')
    this.bookmarks = []
    this.vaultGeneration = 0
    this.recentlyClosed.length = 0
    this.historyBack.length = 0
    this.historyForward.length = 0
    this.update({
      baseFiles: Object.freeze([]),
      bookmarks: Object.freeze([]),
      canGoBack: false,
      canGoForward: false,
      dispatchDialog: null,
      documentKind: null,
      draftRecovered: false,
      embeds: Object.freeze([]),
      entries: Object.freeze([]),
      treeComplete: false,
      facets: null,
      facetsStatus: 'idle',
      focusedPaneId: 'pane-1',
      graph: null,
      graphProjection: null,
      graphError: null,
      graphLayout: Object.freeze([]),
      graphLoading: false,
      graphMode: 'global',
      links: null,
      message: 'Loading the active vault.',
      organizationProposal: null,
      outline: null,
      path: null,
      phase: 'loading',
      recentlyClosed: Object.freeze([]),
      recoveryOpen: false,
      revision: null,
      saveStatus: 'saved',
      searchAnswer: { status: 'idle', answer: '', citations: [] },
      searchError: null,
      searchIntelligenceStatus: null,
      searchLoading: false,
      searchMatches: Object.freeze([]),
      searchMode: 'query',
      searchCursor: null,
      searchOpen: false,
      searchQuery: '',
      selectedSnapshot: null,
      selectionEnd: 0,
      selectionRequest: null,
      selectionStart: 0,
      snapshots: Object.freeze([]),
      source: '',
      trash: Object.freeze([]),
      panes: this.shellPanes(),
      vault: null,
      vaultDisplayPath: null,
      vaultName: null,
      warnings: Object.freeze([]),
      mergeRecoveryPending: false,
    })
    try {
      const activeVault = remoteValue(await this.remote.tocktutorWorkbench.currentVault(operation.signal))
      if (!this.current(operation.id) || !validActiveVault(activeVault)) return
      this.vaultGeneration = activeVault.generation
      const vault = activeVault.vault
      if (vault === null || activeVault.name === null) {
        this.update({ message: 'No active TockTutor vault is available.', phase: 'inactive' })
        return
      }
      const requestCurrent = (): boolean => this.current(operation.id) && !operation.signal.aborted
        && (this.snapshot.vault === null || sameVault(this.snapshot.vault, vault))
      const tree = await this.loadTreePages(vault, operation.signal, requestCurrent)
      if (tree === null || !requestCurrent()) return
      this.treeComplete = !tree.truncated && tree.warnings.length === 0
      const openable = new Set(tree.entries.filter(entry => entry.kind === 'document' && supportedDocument(entry.path)).map(entry => entry.path))
      let settings: TockTutorSettings | undefined
      let restoredFocusMode = false
      if (this.storage === null) {
        this.shellSession = createWorkbenchSession(ROUTE_PREFIX, vault, 'pane-1')
        this.bookmarks = []
        this.workspaces = []
      } else {
        const restored = loadWorkbenchState(this.storage, vault.id)
        this.shellSession = hydrateWorkbenchSession({
          ...restored.session,
          vault,
          groups: restored.session.groups.map(group => ({
            ...group,
            tabs: group.tabs.filter(tab => tab.path === null || (supportedDocument(tab.path) && (tree.truncated || openable.has(tab.path)))),
          })),
        })
        this.bookmarks = loadBookmarks(this.storage, vault.id)
        this.workspaces = restored.workspaces
        restoredFocusMode = restored.focusMode
        settings = loadTockTutorSettings(this.storage, vault.id)
      }
      this.update({
        bookmarks: Object.freeze(this.bookmarks.map(bookmark => Object.freeze({ ...bookmark }))),
        entries: Object.freeze(tree.entries.toSorted((left, right) => left.path.localeCompare(right.path))),
        treeComplete: this.treeComplete,
        layout: this.shellSession.layout,
        focusedPaneId: this.shellSession.focusedGroupId,
        focusMode: restoredFocusMode,
        message: tree.truncated ? 'The vault tree is truncated to a bounded result.' : 'Vault ready.',
        panes: this.shellPanes(),
        phase: 'ready',
        ...(settings === undefined ? {} : { settings }),
        vault,
        vaultDisplayPath: activeVault.displayPath,
        vaultName: activeVault.name,
        warnings: tree.warnings,
        workspaces: Object.freeze(this.workspaces.map(workspace => Object.freeze({ ...workspace }))),
      })
      this.syncShell()
      void this.loadPropertyTypes()
      const path = pathFromTockTutorLocation(this.pathname) ?? this.pane()?.activePath ?? null
      if (path !== null && !this.pane()?.linkedView) await this.select(path, false, undefined, true, false, true)
      await Promise.all(this.shellSession.groups.map(group => {
        const path = group.linkedView?.path ?? group.tabs.find(tab => tab.id === group.activeTabId)?.path
        return path ? this.loadPaneDocument(vault, path, path !== this.snapshot.path) : Promise.resolve()
      }))
      if (this.remote.tocktutorWorkbench.listMerges && this.operationAbort && !this.operationAbort.signal.aborted) {
        try { await this.listMergeRecovery(this.operationAbort.signal) }
        catch { if (!this.disposed && sameVault(this.snapshot.vault, vault)) this.update({ mergeRecoveryPending: true }) }
      }
    } catch (error) {
      if (!this.current(operation.id) || operation.signal.aborted) return
      this.update({ message: this.failureMessage(error, 'The vault could not be loaded.'), phase: 'error' })
    }
  }

  private loadPaneDocument(vault: VaultReference, path: string, refresh = false, backgroundOperation?: number): Promise<RouteDocument | undefined> {
    const key = this.documentKey(vault, path)
    const previous = this.documents.get(key)
    refresh ||= previous?.state.documentUnavailable === true
    if (previous?.state.revision != null && (!refresh || previous.state.saveStatus !== 'saved')) {
      if (refresh) this.publishDocument(previous, { message: 'External Change: Your local draft remains unsaved.' })
      void this.hydrateDocument(previous)
      return Promise.resolve(previous)
    }
    const pending = this.documentLoads.get(key)
    if (pending && !refresh) return pending.promise
    // An event describes a newer disk state, not another consumer of the old read.
    pending?.abort.abort()
    const abort = new AbortController()
    const epoch = previous?.epoch
    const current = (): boolean => !this.disposed && !abort.signal.aborted && sameVault(this.snapshot.vault, vault)
      && this.documents.get(key) === previous && previous?.epoch === epoch
      && (previous === undefined || previous.state.saveStatus === 'saved')
    const promise = (async (): Promise<RouteDocument | undefined> => {
      try {
        const opened = remoteValue(await this.remote.tocktutorWorkbench.openDocument(path, vault, abort.signal))
        if (!current() || opened.path !== path || opened.generation !== vault.generation || !boundedSource(opened.content)) return undefined
        let content = opened.content
        if (documentKind(path) === 'markdown') {
          try {
            const draft = remoteValue(await this.remote.tocktutorWorkbench.readDraft({ expectedVault: vault, path }, abort.signal))
            if (!current() || draft.generation !== vault.generation) return undefined
            if (draft.draft && (draft.draft.revision === undefined || draft.draft.revision === opened.revision) && boundedSource(draft.draft.content)) content = draft.draft.content
          } catch { if (!current()) return undefined }
        }
        if (!current()) return undefined
        const document: RouteDocument = previous ?? { key, vault, path, state: {}, epoch: 0, baseEdits: new Map(), saving: null, saveAbort: null, draftTimer: null, draftFlight: null }
        document.relationshipsAbort?.abort()
        document.embedsAbort?.abort()
        document.baseAbort?.abort()
        document.hydration = undefined
        if (document.state.source !== content || document.state.revision !== opened.revision) document.epoch += 1
        const recovered = content !== opened.content
        if (recovered) document.durableEpoch = document.epoch
        document.state = { source: content, documentUnavailable: false, revision: opened.revision, documentKind: documentKind(path), draftRecovered: recovered, saveStatus: recovered ? 'unsaved' : 'saved', embeds: [], links: null, outline: null, baseFiles: [], baseStatus: 'loading', message: recovered ? `${path} opened with its recovered draft.` : `${path} opened.` }
        document.hydratedEpoch = undefined
        this.documents.set(key, document)
        if (this.activeDocument() === document) this.update(document.state)
        this.markDocumentDirty(path, recovered)
        void this.hydrateDocument(document)
        return document
      } catch (error) {
        if (current()) {
          if (previous && this.shellSession.groups.some(group => group.linkedView?.path === path)) this.publishDocument(previous, { documentUnavailable: true })
          const message = this.failureMessage(error, `${path} could not be loaded.`)
          if (backgroundOperation === undefined) this.update({ message })
          else this.update({ warnings: Object.freeze([...this.snapshot.warnings, message].slice(-32)) })
        }
        return undefined
      }
    })()
    const flight = { abort, promise }
    this.documentLoads.set(key, flight)
    void promise.finally(() => {
      if (this.documentLoads.get(key) === flight) this.documentLoads.delete(key)
      this.pruneDocuments()
    })
    return promise
  }

  private invalidateLinkedPath(path: string): void {
    const vault = this.snapshot.vault
    if (!vault) return
    const key = this.documentKey(vault, path)
    this.documentLoads.get(key)?.abort.abort()
    this.documentLoads.delete(key)
    const document = this.documents.get(key)
    if (document) {
      document.relationshipsAbort?.abort()
      document.hydratedEpoch = undefined
      document.hydration = undefined
      this.publishDocument(document, { documentUnavailable: true, links: null, outline: null })
    }
    for (const pane of this.snapshot.panes) {
      if (!pane.linkedView || pane.activePath !== path) continue
      this.linkedLoads.get(pane.id)?.abort.abort()
      this.linkedLoads.set(pane.id, { abort: new AbortController(), lifetime: this.paneLifetimeFor(pane.id), state: { linkedLoading: false, linkedError: 'This note is unavailable. Any local draft has been retained.', graph: null, graphProjection: null, graphLayout: [] } })
    }
    this.update({})
  }

  private refreshBases(vault: VaultReference): void {
    for (const document of this.documents.values()) {
      if (!sameVault(document.vault, vault) || document.state.documentKind !== 'base' || document.state.documentUnavailable) continue
      document.baseAbort?.abort()
      document.hydratedEpoch = undefined
      document.hydration = undefined
      void this.hydrateDocument(document)
    }
  }

  private refreshEmbeds(vault: VaultReference): void {
    const paths = new Set(this.shellSession.groups.flatMap(group => group.tabs.map(tab => tab.path)))
    for (const document of this.documents.values()) {
      if (!paths.has(document.path) || !sameVault(document.vault, vault) || document.state.documentKind !== 'markdown' || document.state.documentUnavailable) continue
      if (this.pendingRename?.fromPath === document.path && sameVault(this.pendingRename.vault, vault)) continue
      this.publishDocument(document, { embeds: Object.freeze([]) })
      void this.loadEmbeds(document)
    }
  }

  private refreshRelationships(vault: VaultReference): void {
    if (this.snapshot.graph || this.snapshot.graphLoading) void this.loadGraph(this.snapshot.graphMode ?? 'global')
    for (const pane of this.snapshot.panes) {
      if (pane.linkedView?.kind === 'graph') void this.loadLinkedView(pane.id)
    }
    // Cache validity is vault-wide; live query ownership stays with each represented document.
    const paths = new Set(this.snapshot.panes.filter(pane => pane.linkedView).map(pane => pane.activePath))
    const active = this.snapshot.settings?.backlinksInDocument ? this.activeDocument() : undefined
    for (const document of this.documents.values()) {
      if (!sameVault(document.vault, vault) || document.state.documentKind !== 'markdown' || document.state.documentUnavailable) continue
      if (this.pendingRename?.fromPath === document.path && sameVault(this.pendingRename.vault, vault)) continue
      document.hydratedEpoch = undefined
      document.hydration = undefined
      if (paths.has(document.path) || document === active) {
        document.relationshipsAbort?.abort()
        this.publishDocument(document, { links: null, linksLoading: false })
        void this.hydrateDocument(document)
      }
    }
  }

  private onVaultChange(value: NoteVaultChangeEvent): void {
    if (!isNoteVaultChangeEvent(value)) return
    if (value.kind === 'vault') {
      const changed = value.action === 'deactivated'
        ? sameVault(this.snapshot.vault, value.vault)
        : !sameVault(this.snapshot.vault, value.vault)
      if (changed) void this.reload()
      return
    }
    if (!sameVault(this.snapshot.vault, value.vault)) return
    // Every inventory change can affect aliases or referrers, including unopened notes.
    this.mergeReviewAbort?.abort(new Error('The vault changed. Create a new merge review.'))
    // Owned merge publications settle as one authoritative result, like an owned rename.
    if (this.pendingMerge && sameVault(this.pendingMerge.vault, value.vault)
      && (value.kind === 'tree' || this.pendingMerge.paths.has(value.path) || ('fromPath' in value && this.pendingMerge.paths.has(value.fromPath)))) return
    if (value.kind === 'entry'
      && value.action === 'moved'
      && this.pendingRename !== null
      && sameVault(this.pendingRename.vault, value.vault)
      && value.fromPath === this.pendingRename.fromPath
      && value.path === this.pendingRename.toPath) return
    if (value.kind === 'entry' && value.action === 'moved' && supportedDocument(value.path)
      && this.shellSession.groups.some(group => group.linkedView?.path === value.fromPath)) {
      const document = this.documents.get(this.documentKey(value.vault, value.fromPath))
      if (!document || (document.state.saveStatus === 'saved' && !document.saving && !document.draftFlight)) {
        this.shellSession = renameNoteTabPath(this.shellSession, value.fromPath, value.path)
        this.workspaces = this.workspaces.map(workspace => ({ ...workspace, session: renameNoteTabPath(workspace.session, value.fromPath, value.path) }))
        this.syncShell()
      } else {
        // An external move cannot safely migrate an in-flight save or recovery draft.
        this.invalidateLinkedPath(value.fromPath)
      }
    }
    if (value.kind === 'entry' && value.action === 'trashed') this.invalidateLinkedPath(value.fromPath)
    this.refreshRelationships(value.vault)
    if (value.kind === 'tree') {
      void this.refreshTree(value.vault, true)
      return
    }
    // Watcher echoes can precede the move result and its referrer rewrites.
    // Refresh the tree, but let the owned rename reconcile these document paths.
    if (this.pendingRename && sameVault(this.pendingRename.vault, value.vault)
      && (value.path === this.pendingRename.fromPath || value.path === this.pendingRename.toPath)) {
      void this.refreshTree(value.vault, true)
      return
    }
    for (const document of this.documents.values()) {
      if (sameVault(document.vault, value.vault) && document.path !== this.snapshot.path
        && (document.path === value.path || ('fromPath' in value && document.path === value.fromPath))) {
        void this.loadPaneDocument(value.vault, document.path, true, this.operation)
      }
    }
    const selected = this.snapshot.path
    if (selected !== null
      && this.snapshot.saveStatus !== 'saved'
      && (value.path === selected || ('fromPath' in value && value.fromPath === selected))) {
      this.update({ message: 'External Change: The active file changed on disk. Your local draft remains unsaved.' })
      void this.refreshTree(value.vault, true)
      return
    }
    if (selected !== null
      && this.snapshot.saveStatus === 'saved'
      && (value.path === selected || ('fromPath' in value && value.fromPath === selected))) {
      const nextPath = value.path === selected ? selected : value.path
      if (supportedDocument(nextPath)) {
        if (nextPath === selected && !('fromPath' in value)) {
          void this.loadPaneDocument(value.vault, selected, true, this.operation)
          return
        }
        void this.select(nextPath, false, undefined, true, false, true)
      } else {
        const closed = closeNoteTab(this.shellSession, this.shellSession.focusedGroupId, selected)
        this.shellSession = closed.session
        this.syncShell()
        this.clearDocument()
        this.navigate(ROUTE_PREFIX, 'replace')
        void this.refreshTree(value.vault, true)
      }
    } else {
      void this.refreshTree(value.vault, true)
    }
  }

  private async loadTreePages(
    vault: VaultReference,
    signal: AbortSignal,
    requestCurrent: () => boolean,
  ): Promise<LoadedTree | null> {
    const entries = new Map<string, VaultTreeEntry>()
    const warnings: string[] = []
    const cursors = new Set<string>()
    let cursor: string | null = null
    let scanTruncated = false
    for (let pageIndex = 0; pageIndex < MAX_TREE_PAGES; pageIndex += 1) {
      if (!requestCurrent()) return null
      const result = await this.remote.tocktutorWorkbench.listTree({
        expectedVault: vault,
        limit: TREE_LIMIT,
        ...(cursor === null ? {} : { cursor }),
      }, signal)
      if (!requestCurrent()) return null
      const page: VaultTreePage = remoteValue(result)
      if (!validTreePage(page)) throw new RemoteCallError('invalid-result', 'The vault tree response was invalid.')
      if (page.generation !== vault.generation) return null
      for (const entry of page.entries) entries.set(entry.path, entry)
      for (const warning of page.warnings) {
        if (warnings.length < 32 && !warnings.includes(warning)) warnings.push(warning)
      }
      scanTruncated ||= page.truncationReason === 'depth-limit' || page.truncationReason === 'entry-limit'
      if (page.cursor === null) {
        return {
          entries: Object.freeze([...entries.values()]),
          truncated: scanTruncated,
          warnings: Object.freeze(warnings),
        }
      }
      if (cursors.has(page.cursor)) throw new RemoteCallError('invalid-result', 'The vault tree cursor did not advance.')
      cursors.add(page.cursor)
      cursor = page.cursor
    }
    return {
      entries: Object.freeze([...entries.values()]),
      truncated: true,
      warnings: Object.freeze(warnings),
    }
  }

  private async refreshTree(vault: VaultReference, background = false): Promise<boolean> {
    if (this.disposed || !sameVault(this.snapshot.vault, vault)) return false
    this.cancelTreeRefresh()
    const abort = new AbortController()
    this.treeAbort = abort
    const generation = this.treeGeneration
    const requestCurrent = (): boolean => !this.disposed && !abort.signal.aborted
      && generation === this.treeGeneration && sameVault(this.snapshot.vault, vault)
    try {
      const tree = await this.loadTreePages(vault, abort.signal, requestCurrent)
      if (!requestCurrent()) return false
      if (tree === null) throw new RemoteCallError('invalid-result', 'The vault tree response changed generation.')
      this.treeComplete = !tree.truncated && tree.warnings.length === 0
      const entries = Object.freeze(tree.entries.toSorted((left, right) => left.path.localeCompare(right.path)))
      const searchQuery = this.snapshot.searchQuery.trim()
      this.update({
        entries,
        treeComplete: this.treeComplete,
        warnings: background && tree.truncated
          ? Object.freeze([...tree.warnings, 'The vault tree is truncated to a bounded result.'].slice(-32)) : tree.warnings,
        ...(!background && tree.truncated ? { message: 'The vault tree is truncated to a bounded result.' } : {}),
        ...(!background && this.snapshot.searchOpen ? {
          searchActiveIndex: null,
          searchCursor: null,
          searchLoading: searchQuery !== '',
          searchMatches: searchQuery === '' ? recentSearchMatches(entries) : Object.freeze([]),
          searchPreview: null,
          searchPreviewError: null,
          searchPreviewLoading: false,
        } : {}),
      })
      if (!background && this.snapshot.searchOpen && searchQuery !== '') this.scheduleSearch()
      if (!background) this.refreshRelationships(vault)
      this.refreshEmbeds(vault)
      this.refreshBases(vault)
      for (const pane of this.snapshot.panes) {
        if (!pane.linkedView || !pane.activePath) continue
        // The move is committed, but its response still owns path/tab reconciliation.
        if (this.pendingRename?.fromPath === pane.activePath && sameVault(this.pendingRename.vault, vault)) continue
        if (!tree.truncated && !entries.some(entry => entry.path === pane.activePath && entry.kind === 'document')) this.invalidateLinkedPath(pane.activePath)
        else void this.loadLinkedView(pane.id)
      }
      return true
    } catch (error) {
      if (requestCurrent()) {
        this.treeComplete = false
        this.refreshEmbeds(vault)
        for (const document of this.documents.values()) {
          if (!sameVault(document.vault, vault) || document.state.documentKind !== 'base') continue
          document.baseAbort?.abort()
          document.hydratedEpoch = undefined
          document.hydration = undefined
          this.publishDocument(document, { baseFiles: Object.freeze([]), baseStatus: 'error' })
        }
        const message = this.failureMessage(error, 'The vault tree could not be refreshed.')
        this.update(background ? { treeComplete: false, warnings: Object.freeze([...this.snapshot.warnings, message].slice(-32)) } : { treeComplete: false, message })
      }
      return false
    } finally {
      if (this.treeAbort === abort) this.treeAbort = null
    }
  }

  async retryBaseRows(basePath: string): Promise<boolean> {
    const vault = this.snapshot.vault
    if (!vault) return false
    return this.treeComplete ? this.hydrateBaseRows(basePath) : this.refreshTree(vault, true)
  }

  async createManagedVault(name: string): Promise<boolean> {
    if (!await this.saveAll()) return false
    const operation = this.nextOperation()
    const expectedGeneration = this.vaultGeneration
    try {
      const vault = remoteValue(await this.remote.tocktutorWorkbench.createManagedVault({ expectedGeneration, name }, operation.signal))
      if (!this.current(operation.id) || vault.generation < expectedGeneration) return false
      await this.reload()
      return sameVault(this.snapshot.vault, vault)
    } catch {
      return false
    }
  }

  async openSandboxVault(): Promise<boolean> {
    if (!await this.saveAll()) return false
    const operation = this.nextOperation()
    const expectedGeneration = this.vaultGeneration
    try {
      const vault = remoteValue(await this.remote.tocktutorWorkbench.openSandboxVault({ expectedGeneration }, operation.signal))
      if (!this.current(operation.id) || vault.generation < expectedGeneration) return false
      await this.reload()
      return sameVault(this.snapshot.vault, vault)
    } catch {
      return false
    }
  }

  async setRecoveryOpen(open: boolean, target = this.recoveryTarget): Promise<void> {
    this.recoveryTarget = target
    const identity = this.recoveryIdentity()
    if (!open || identity === null) {
      this.recoveryTarget = null
      this.cancelRecoveryOperations()
      this.update({ recoveryOpen: false, selectedSnapshot: null, snapshots: Object.freeze([]), trash: Object.freeze([]) })
      return
    }
    const selected = this.snapshot.selectedSnapshot?.snapshot.path === identity.path
      && this.snapshot.snapshots?.some(snapshot => snapshot.id === this.snapshot.selectedSnapshot?.snapshot.id && snapshot.path === identity.path) === true
      ? this.snapshot.selectedSnapshot
      : null
    const operation = this.nextRecoveryOperation()
    this.update({ recoveryOpen: true, selectedSnapshot: selected, snapshots: Object.freeze([]) })
    try {
      const trash = remoteValue(await this.remote.tocktutorWorkbench.listTrash({ expectedVault: identity.vault }, operation.signal))
      if (!this.recoveryCurrent(operation.id, identity) || trash.generation !== identity.vault.generation || !Array.isArray(trash.entries)) return
      let snapshots: SnapshotInfo[] = []
      if (identity.path !== null) {
        const result = remoteValue(await this.remote.tocktutorWorkbench.listSnapshots({ expectedVault: identity.vault, path: identity.path }, operation.signal))
        if (!this.recoveryCurrent(operation.id, identity) || result.generation !== identity.vault.generation || !Array.isArray(result.snapshots)) return
        snapshots = result.snapshots.filter(snapshot => snapshot.path === identity.path)
      }
      if (!this.recoveryCurrent(operation.id, identity)) return
      this.update({
        selectedSnapshot: selected !== null && snapshots.some(snapshot => snapshot.id === selected.snapshot.id) ? selected : null,
        snapshots: Object.freeze(snapshots.map(snapshot => Object.freeze({ ...snapshot }))),
        trash: Object.freeze(trash.entries.map(entry => Object.freeze({ ...entry }))),
      })
    } catch {
      if (this.recoveryCurrent(operation.id, identity)) this.update({ message: 'Recovery data could not be loaded.' })
    }
  }

  async readRecoverySnapshot(snapshotId: string): Promise<boolean> {
    const identity = this.recoveryIdentity()
    if (identity === null || identity.path === null
      || this.snapshot.snapshots?.some(snapshot => snapshot.id === snapshotId && snapshot.path === identity.path) !== true) return false
    const operation = this.nextRecoveryOperation()
    try {
      const snapshot = remoteValue(await this.remote.tocktutorWorkbench.readSnapshot({ expectedVault: identity.vault, path: identity.path, snapshotId }, operation.signal))
      if (!this.recoveryCurrent(operation.id, identity)
        || snapshot.generation !== identity.vault.generation
        || snapshot.snapshot.id !== snapshotId
        || snapshot.snapshot.path !== identity.path) return false
      this.update({ selectedSnapshot: snapshot })
      return true
    } catch {
      return false
    }
  }

  async captureRecoverySnapshot(): Promise<boolean> {
    const initial = this.recoveryIdentity()
    if (initial === null || initial.path === null) return false
    const operation = this.nextRecoveryOperation()
    try {
      const result = remoteValue(await this.remote.tocktutorWorkbench.captureSnapshot({
        content: initial.source,
        expectedVault: initial.vault,
        path: initial.path,
        reason: 'manual',
      }, operation.signal))
      if (!this.recoveryCurrent(operation.id, initial)
        || result.generation !== initial.vault.generation
        || result.snapshot?.path !== initial.path
        || result.snapshot === undefined) return false
      await this.setRecoveryOpen(true)
      if (!this.recoveryIdentityMatches(initial)) return false
      return await this.readRecoverySnapshot(result.snapshot.id)
    } catch {
      return false
    }
  }

  async clearRecoverySnapshots(): Promise<boolean> {
    const identity = this.recoveryIdentity()
    if (identity === null || identity.path === null) return false
    const operation = this.nextRecoveryOperation()
    try {
      const result = remoteValue(await this.remote.tocktutorWorkbench.clearSnapshots({ expectedVault: identity.vault, path: identity.path }, operation.signal))
      if (!this.recoveryCurrent(operation.id, identity) || result.generation !== identity.vault.generation) return false
      this.update({ selectedSnapshot: null, snapshots: Object.freeze([]) })
      return true
    } catch {
      return false
    }
  }

  async restoreRecoverySnapshotOverwrite(snapshotId: string): Promise<boolean> {
    const identity = this.recoveryIdentity()
    if (identity === null || identity.path === null || identity.revision === null || this.getRecoverySnapshot().saveStatus !== 'saved'
      || this.snapshot.snapshots?.some(snapshot => snapshot.id === snapshotId && snapshot.path === identity.path) !== true) return false
    const operation = this.nextRecoveryOperation()
    try {
      const restored = remoteValue(await this.remote.tocktutorWorkbench.restoreSnapshot({
        expectedRevision: identity.revision,
        expectedVault: identity.vault,
        path: identity.path,
        snapshotId,
      }, operation.signal))
      if (!this.recoveryCurrent(operation.id, identity)
        || restored.status !== 'saved'
        || restored.generation !== identity.vault.generation
        || restored.path !== identity.path) return false
      if (this.recoveryTarget && this.snapshot.path !== identity.path) {
        return !!await this.loadPaneDocument(identity.vault, identity.path, true)
      }
      this.clearDocument()
      return await this.select(identity.path, false, undefined, true, false, true)
    } catch {
      return false
    }
  }

  async restoreRecoverySnapshot(snapshotId: string): Promise<boolean> {
    const identity = this.recoveryIdentity()
    if (identity === null || identity.path === null
      || this.snapshot.snapshots?.some(snapshot => snapshot.id === snapshotId && snapshot.path === identity.path) !== true) return false
    const basename = identity.path.split('/').at(-1) ?? 'Recovered.md'
    const stem = basename.replace(/\.(?:base|canvas|markdown|md)$/iu, '')
    const extension = basename.slice(stem.length) || '.md'
    const toPath = `Recovered/${stem} Recovery${extension}`
    const operation = this.nextRecoveryOperation()
    try {
      const restored = remoteValue(await this.remote.tocktutorWorkbench.restoreSnapshotAsNew({
        expectedVault: identity.vault,
        path: identity.path,
        snapshotId,
        toPath,
      }, operation.signal))
      if (!this.recoveryCurrent(operation.id, identity)
        || restored.status !== 'created'
        || restored.generation !== identity.vault.generation
        || restored.path !== toPath) return false
      this.update({ message: `${toPath} restored.` })
      await this.refreshTree(identity.vault)
      return this.recoveryIdentityMatches(identity)
    } catch {
      return false
    }
  }

  async trashNote(target: NoteTarget): Promise<boolean> {
    return this.withNoteDocument(target, async document => {
      if (!await this.saveDocumentRecord(document) || !this.documentCurrent(document) || !document.state.revision) return false
      const epoch = document.epoch, operation = this.nextOperation()
      try {
        const result = remoteValue(await this.remote.tocktutorWorkbench.trashEntry({ expectedVault: target.vault, expectedRevision: document.state.revision, path: target.path }, operation.signal))
        if (!this.current(operation.id, target.vault) || !validTrashMutationResult(result, target.vault, target.path)) return false
        this.invalidateLinkedPath(target.path)
        // A draft authored while trashing remains represented for recovery rather than being discarded.
        if (document.epoch === epoch && document.state.saveStatus === 'saved') {
          for (const group of this.shellSession.groups) this.shellSession = closeNoteTab(this.shellSession, group.id, target.path).session
          if (this.snapshot.path === target.path) { this.clearDocument(); this.navigate(ROUTE_PREFIX) }
          this.syncShell()
        }
        await this.refreshTree(target.vault)
        return true
      } catch (error) {
        if (this.current(operation.id, target.vault)) this.update({ message: this.failureMessage(error, 'The note could not be moved to Trash.') })
        return false
      }
    })
  }

  async trashCurrent(): Promise<boolean> {
    if (this.recoveryTarget) return this.trashNote(this.recoveryTarget)
    const initial = this.recoveryIdentity()
    const routeOperation = this.operation
    if (initial === null || initial.path === null || initial.revision === null) return false
    if (this.snapshot.saveStatus !== 'saved' && !await this.save()) return false
    if (this.operation !== routeOperation || !this.recoveryIdentityMatches(initial, false)) return false
    const identity = this.recoveryIdentity() ?? initial
    if (identity.path === null || identity.revision === null) return false
    const operation = this.nextRecoveryOperation()
    try {
      const trashed = remoteValue(await this.remote.tocktutorWorkbench.trashEntry({ expectedRevision: identity.revision, expectedVault: identity.vault, path: identity.path }, operation.signal))
      if (!this.recoveryCurrent(operation.id, identity)
        || !validTrashMutationResult(trashed, identity.vault, identity.path)) return false
      this.invalidateLinkedPath(identity.path)
      const closed = closeNoteTab(this.shellSession, this.shellSession.focusedGroupId, identity.path)
      this.shellSession = closed.session
      this.syncShell()
      this.clearDocument()
      this.navigate(ROUTE_PREFIX)
      await this.setRecoveryOpen(true)
      return true
    } catch {
      return false
    }
  }

  async restoreTrashEntry(id: string): Promise<boolean> {
    const identity = this.recoveryIdentity()
    const entry = this.snapshot.trash?.find(candidate => candidate.id === id)
    if (identity === null || entry === undefined) return false
    const operation = this.nextRecoveryOperation()
    try {
      const restored = remoteValue(await this.remote.tocktutorWorkbench.restoreTrash({ expectedVault: identity.vault, id }, operation.signal))
      if (!this.recoveryCurrent(operation.id, identity)
        || !validRestoreTrashResult(restored, identity.vault, entry)) return false
      await this.refreshTree(identity.vault)
      if (!this.recoveryIdentityMatches(identity)) return false
      await this.setRecoveryOpen(true)
      return this.recoveryIdentityMatches(identity)
    } catch {
      return false
    }
  }

  async addPane(): Promise<boolean> {
    if (this.snapshot.phase !== 'ready' || this.snapshot.panes.length >= MAX_PANE_GROUPS) return false
    if (this.snapshot.saveStatus !== 'saved' && !await this.save()) return false
    const used = new Set(this.snapshot.panes.map(pane => pane.id))
    let id = ''
    for (let index = 1; index <= MAX_PANE_GROUPS; index += 1) {
      const candidate = `pane-${String(index)}`
      if (!used.has(candidate)) {
        id = candidate
        break
      }
    }
    if (id === '') return false
    const added = addPaneGroup(this.shellSession, id)
    this.shellSession = added.session
    this.syncShell()
    this.clearDocument()
    this.navigate(ROUTE_PREFIX)
    return true
  }

  async focusPane(id: string, pathOverride?: string, ownerCurrent?: () => boolean): Promise<boolean> {
    const target = this.pane(id)
    if (target === undefined || this.snapshot.phase !== 'ready' || ownerCurrent?.() === false) return false
    // Linked focus never becomes editor-navigation authority.
    if (target.linkedView) return true
    const path = pathOverride ?? target.activePath
    if (id === this.snapshot.focusedPaneId && path === this.snapshot.path && this.snapshot.revision !== null) return true
    const projection = this.getPaneSnapshot(id)
    this.invalidateDispatch()
    this.nextOperation()
    this.shellSession = focusPaneGroup(this.shellSession, id)
    // A blank tab still owns its active ID; only its document target is null.
    // Switch the projection atomically; never write the old source into the new document.
    this.snapshot = Object.freeze({ ...projection, focusedPaneId: id })
    this.syncShell()
    if (path === null) { this.navigate(ROUTE_PREFIX); return true }
    if (projection.path === path && projection.revision !== null) {
      this.embedTargets = embedTargetSources(projection.source, path)
      const document = this.activeDocument()
      if (document) void this.hydrateDocument(document)
      this.navigate(routeForPath(path))
      this.refreshLocalGraph()
      return true
    }
    return this.select(path, true, undefined, true, false, false, ownerCurrent)
  }

  async closePane(id: string): Promise<boolean> {
    if (this.snapshot.phase !== 'ready') return false
    const target = this.shellSession.groups.find(group => group.id === id)
    if (target === undefined || (this.shellSession.groups.length <= 1 && !target.linkedView)) return false
    const lifetime = this.paneLifetimeFor(id)
    const vault = this.snapshot.vault
    if (target.linkedView?.path && !this.shellSession.groups.some(group => group.id !== id && (group.linkedView?.path === target.linkedView!.path || group.tabs.some(tab => tab.path === target.linkedView!.path)))) {
      const document = vault && this.documents.get(this.documentKey(vault, target.linkedView.path))
      if (document && !await this.saveDocumentRecord(document)) return false
    }
    for (const tab of target.tabs) {
      if (this.shellSession.groups.some(group => group.id !== id && group.tabs.some(other => other.path === tab.path))) continue
      const document = vault && tab.path !== null && this.documents.get(this.documentKey(vault, tab.path))
      if (document && !await this.saveDocumentRecord(document)) return false
    }
    if (this.paneLifetimeFor(id) !== lifetime || vault === null || !sameVault(this.snapshot.vault, vault) || !this.shellSession.groups.some(group => group.id === id && group.activeTabId === target.activeTabId)) return false
    if (this.shellSession.groups.length === 1) {
      delete target.linkedView
      this.syncShell()
      this.clearDocument()
      this.navigate(ROUTE_PREFIX)
      return true
    }
    const active = id === this.shellSession.focusedGroupId
    const result = closePaneGroup(this.shellSession, id)
    if (result.closed === null) return false
    this.shellSession = result.session
    if (!active) { this.syncShell(); return true }
    if (this.shellSession.groups.find(group => group.id === this.shellSession.focusedGroupId)?.linkedView) {
      this.clearDocument()
      this.syncShell()
      this.navigate(ROUTE_PREFIX)
      return true
    }
    return this.focusPane(this.shellSession.focusedGroupId)
  }

  newTab(paneId = this.snapshot.focusedPaneId): boolean {
    const pane = this.pane(paneId)
    if (this.disposed || this.snapshot.phase !== 'ready' || !this.snapshot.vault || !pane || pane.linkedView || pane.tabs.length >= MAX_NOTE_TABS) return false
    const mode = this.defaultNewTabMode()
    this.shellSession = openBlankTab(this.shellSession, paneId, { mode: sessionModeFromRoute(mode), lastEditingMode: this.snapshot.settings?.defaultEditingMode === 'source' ? 'source' : 'wysiwyg' })
    this.clearDocument()
    this.syncShell({ mode })
    this.navigate(ROUTE_PREFIX)
    return true
  }

  async activateTab(paneId: string, path: string, tabId?: string, ownerCurrent?: () => boolean): Promise<boolean> {
    const tab = this.pane(paneId)?.tabs.find(tab => tabId === undefined ? tab.path === path : tab.id === tabId)
    if (!tab || ownerCurrent?.() === false) return false
    this.shellSession = setActiveNoteTab(this.shellSession, paneId, tab.path, tab.id)
    this.syncShell()
    return this.focusPane(paneId, tab.path ?? undefined, ownerCurrent)
  }

  togglePinTab(paneId: string, path: string): void {
    if (this.pane(paneId)?.tabs.some(tab => tab.path === path) !== true) return
    this.shellSession = setTabPinned(this.shellSession, paneId, path)
    this.syncShell()
  }

  moveTab(paneId: string, path: string, direction: -1 | 1, tabId?: string): void {
    this.shellSession = moveNoteTab(this.shellSession, paneId, path, direction, tabId)
    this.syncShell()
  }

  async closeTab(paneId: string, path: string, tabId?: string): Promise<boolean> {
    const pane = this.pane(paneId)
    const tab = pane?.tabs.find(tab => tabId === undefined ? tab.path === path : tab.id === tabId)
    if (!tab) return false
    const lifetime = this.paneLifetimeFor(paneId)
    const vault = this.snapshot.vault
    const document = vault && tab.path !== null && this.documents.get(this.documentKey(vault, tab.path))
    const shared = this.shellSession.groups.some(group => group.id !== paneId && group.tabs.some(other => other.path === tab.path))
    if (!shared && document && !await this.saveDocumentRecord(document)) return false
    if (this.paneLifetimeFor(paneId) !== lifetime || vault === null || !sameVault(this.snapshot.vault, vault) || this.pane(paneId)?.tabs.some(other => other.id === tab.id) !== true) return false
    const active = paneId === this.snapshot.focusedPaneId && pane?.activeTabId === tab.id
    const result = closeNoteTab(this.shellSession, paneId, tab.path ?? '', tab.id)
    if (result.closed === null) return false
    this.shellSession = result.session
    if (this.shellSession.groups.length > 1 && this.shellSession.groups.find(group => group.id === paneId)?.tabs.length === 0) {
      this.shellSession = closePaneGroup(this.shellSession, paneId).session
    }
    this.rememberClosedTab(result.closed)
    if (active && this.shellSession.focusedGroupId !== paneId) return this.focusPane(this.shellSession.focusedGroupId)
    this.syncShell()
    if (!active) return true
    this.clearDocument()
    if (result.nextPath === null) {
      this.navigate(ROUTE_PREFIX)
      return true
    }
    return await this.select(result.nextPath)
  }

  private rememberClosedTab(tab: NoteTab): void {
    if (tab.path === null) return
    this.recentlyClosed.splice(0, this.recentlyClosed.length,
      { dirty: false, mode: routeModeFromSession(tab.mode), path: tab.path, pinned: tab.pinned },
      ...this.recentlyClosed.filter(candidate => candidate.path !== tab.path))
    this.recentlyClosed.length = Math.min(this.recentlyClosed.length, MAX_NOTE_TABS)
  }

  async closeOtherTabs(paneId: string, activeTabId: string): Promise<boolean> {
    const pane = this.pane(paneId), vault = this.snapshot.vault
    if (!pane || pane.linkedView || !vault || pane.activeTabId !== activeTabId || !pane.tabs.some(tab => tab.id === activeTabId)) return false
    const lifetime = this.paneLifetimeFor(paneId)
    const signature = (pane: RoutePaneSummary | undefined) => JSON.stringify(pane?.tabs.map(tab => [tab.id, tab.path]))
    const tabs = signature(pane)
    const current = (): boolean => !this.disposed && this.snapshot.phase === 'ready' && sameVault(this.snapshot.vault, vault)
      && this.snapshot.focusedPaneId === paneId && this.paneLifetimeFor(paneId) === lifetime
      && this.pane(paneId)?.activeTabId === activeTabId && signature(this.pane(paneId)) === tabs
    const closing = pane.tabs.filter(tab => tab.id !== activeTabId)
    const retained = (tab: RouteTabSummary): boolean => this.shellSession.groups.some(group => group.id !== paneId && group.tabs.some(other => other.path === tab.path))
    if (!current()) return false
    // Save first; a failed or stale batch must not partially remove its tabs.
    for (const tab of closing) {
      if (!current()) return false
      const document = tab.path !== null && this.documents.get(this.documentKey(vault, tab.path))
      if (!retained(tab) && document && !await this.saveDocumentRecord(document)) {
        if (current()) this.update({ message: document.state.message ?? 'Other tabs could not be closed. Save your changes and try again.' })
        return false
      }
    }
    if (!current()) return false
    if (closing.some(tab => {
      const document = tab.path !== null && this.documents.get(this.documentKey(vault, tab.path))
      return !retained(tab) && (document ? document.state.saveStatus !== 'saved' : tab.dirty)
    })) {
      this.update({ message: 'Other tabs were not closed because a note has newer unsaved changes. Try again.' })
      return false
    }
    // No await between the final ownership/save checks and the session commit.
    for (const tab of closing) {
      const result = closeNoteTab(this.shellSession, paneId, tab.path ?? '', tab.id)
      this.shellSession = result.session
      if (result.closed) this.rememberClosedTab(result.closed)
    }
    this.syncShell({ message: 'Other tabs closed.' })
    return true
  }

  async reopenClosedTab(): Promise<boolean> {
    const candidate = this.recentlyClosed.shift()
    if (candidate === undefined || candidate.path === null) return false
    this.shellSession = openNoteTab(
      this.shellSession,
      this.shellSession.focusedGroupId,
      candidate.path,
      {
        ...(candidate.mode === undefined ? {} : { mode: sessionModeFromRoute(candidate.mode) }),
        ...(candidate.pinned === undefined ? {} : { pinned: candidate.pinned }),
      },
    )
    this.syncShell()
    if (await this.select(candidate.path)) return true
    const closed = closeNoteTab(this.shellSession, this.shellSession.focusedGroupId, candidate.path)
    this.shellSession = closed.session
    this.recentlyClosed.unshift(candidate)
    this.syncShell()
    return false
  }

  async goBack(): Promise<boolean> {
    const target = this.historyBack.at(-1)
    const current = this.snapshot.path
    if (target === undefined || current === null) return false
    if (!await this.select(target, true, undefined, false)) return false
    this.historyBack.pop()
    this.historyForward.push(current)
    this.syncShell()
    return true
  }

  async goForward(): Promise<boolean> {
    const target = this.historyForward.at(-1)
    const current = this.snapshot.path
    if (target === undefined || current === null) return false
    if (!await this.select(target, true, undefined, false)) return false
    this.historyForward.pop()
    this.historyBack.push(current)
    this.syncShell()
    return true
  }

  setCommandPaletteOpen(open: boolean): void {
    this.update({ commandPaletteOpen: open })
  }

  toggleFocusMode(): void {
    this.syncShell({ focusMode: this.snapshot.focusMode !== true })
  }

  updateSettings(change: Partial<TockTutorSettings>): boolean {
    const vault = this.snapshot.vault
    if (this.disposed || vault === null || this.storage === null) return false
    const previous = this.snapshot.settings
    if ('graphQuery' in change && (typeof change.graphQuery !== 'string' || compileGraphQuery(change.graphQuery).error)) return false
    if ('graphColorGroups' in change && !isValidGraphColorGroups(change.graphColorGroups)) return false
    const settings = saveTockTutorSettings(this.storage, vault.id, change)
    if (Object.keys(change).some(key => key.startsWith('graph'))) {
      const persisted = loadTockTutorSettings(this.storage, vault.id)
      if (Object.keys(change).filter(key => key.startsWith('graph')).some(key => JSON.stringify(persisted[key as keyof TockTutorSettings]) !== JSON.stringify(settings[key as keyof TockTutorSettings]))) {
        this.update({ message: 'This graph preference could not be remembered. Your previous graph and note are unchanged.' })
        return false
      }
    }
    if ('spellCheck' in change || 'readableLineLength' in change || 'lineNumbers' in change || 'defaultViewMode' in change) {
      const persisted = loadTockTutorSettings(this.storage, vault.id)
      if (persisted.spellCheck !== settings.spellCheck || persisted.readableLineLength !== settings.readableLineLength || persisted.lineNumbers !== settings.lineNumbers || persisted.defaultViewMode !== settings.defaultViewMode) {
        this.update({ message: 'This editor preference could not be remembered. Your previous choice and note are unchanged.' })
        return false
      }
    }
    // Graph and view-only preferences must not cancel unrelated note navigation or saves.
    if (!Object.keys(change).every(key => key.startsWith('graph') || key === 'lineNumbers' || key === 'defaultViewMode')) this.nextOperation()
    this.update({ searchAnswer: { status: 'idle', answer: '', citations: [] }, settings,
      ...('defaultViewMode' in change ? { message: `New tabs will open in ${settings.defaultViewMode === 'reading' ? 'Reading' : settings.defaultEditingMode === 'source' ? 'Source' : 'Live Preview'}.` }
        : 'lineNumbers' in change ? { message: `Line numbers are ${settings.lineNumbers ? 'on' : 'off'} in Source.` } : {}),
    })
    if (settings.backlinksInDocument) void this.loadRelationships()
    const localChanged = previous?.graphDepth !== settings.graphDepth || previous?.graphLocalDirection !== settings.graphLocalDirection
    const projectionChanged = previous?.graphIncludeOrphans !== settings.graphIncludeOrphans || previous?.graphQuery !== settings.graphQuery
      || previous?.graphIncludeNeighborLinks !== settings.graphIncludeNeighborLinks
    const globalChanged = previous?.graphIncludeTags !== settings.graphIncludeTags || previous?.graphIncludeAttachments !== settings.graphIncludeAttachments
    const mode = this.snapshot.graphMode ?? 'global'
    if ((this.snapshot.graph || this.snapshot.graphLoading) && (mode === 'global' ? globalChanged : localChanged)) void this.loadGraph(mode)
    else if (projectionChanged && this.snapshot.graph) this.update(this.graphView(this.snapshot.graph))
    for (const pane of this.snapshot.panes) {
      if (pane.linkedView?.kind !== 'graph') continue
      if (localChanged) void this.loadLinkedView(pane.id)
      else if (projectionChanged) {
        const load = this.linkedLoads.get(pane.id)
        if (load?.state.graph) { load.state = { ...load.state, ...this.graphView(load.state.graph) }; this.update({}) }
      }
    }
    return true
  }

  saveCurrentWorkspace(name?: string): boolean {
    if (this.snapshot.vault === null || this.storage === null) return false
    const next = createNamedWorkspace(
      this.workspaces,
      name ?? `Workspace ${String(this.workspaces.length + 1)}`,
      this.shellSession,
      this.now().getTime(),
      this.snapshot.focusMode === true,
    )
    if (next.length === this.workspaces.length) return false
    this.workspaces = next
    this.syncShell()
    return true
  }

  addActiveBookmark(title = noteTitle(this.snapshot.path), groupId: string | null = null, target?: NoteTarget): boolean {
    if (target && !this.noteTargetCurrent(target)) return false
    const vault = target?.vault ?? this.snapshot.vault
    const path = target?.path ?? this.snapshot.path
    if (vault === null || path === null || this.storage === null || hasNoteBookmark(this.bookmarks, path)) return false
    try {
      const base = `note-${this.now().getTime().toString(36)}`
      let id = base
      let suffix = 1
      while (bookmarkIds(this.bookmarks).has(id)) id = `${base}-${String(suffix++)}`
      let next = addBookmark(this.bookmarks, { id, kind: 'note', path, title })
      if (groupId) next = updateBookmark(next, id, title, groupId)
      if (!saveBookmarks(this.storage, vault.id, next)) return false
      this.bookmarks = next
      this.update({ bookmarks: Object.freeze(next.map(bookmark => Object.freeze({ ...bookmark }))) })
      return true
    } catch {
      return false
    }
  }

  addHeadingBookmark(heading: MarkdownPaletteHeading, title = heading.text, groupId: string | null = null, target?: NoteTarget): boolean {
    const path = target?.path ?? this.snapshot.path
    if (path === null || path !== this.snapshot.path || this.snapshot.documentKind !== 'markdown' || this.snapshot.mode === 'reading'
      || target && !this.noteTargetCurrent(target)) return false
    if (!markdownHeadings(this.snapshot.source).some(current => current.line === heading.line && current.level === heading.level && current.text === heading.text)) return false
    return this.saveNewBookmark({ id: this.nextBookmarkId('heading'), kind: 'heading', line: heading.line, path, title: title.trim() }, groupId)
  }

  addBlockBookmark(block: MarkdownPaletteBlock, title: string, groupId: string | null, replace: (source: string) => boolean, target: NoteTarget): boolean {
    const { vault, path } = target, before = this.snapshot.source, pane = this.snapshot.focusedPaneId
    const lifetime = this.paneLifetimeFor(pane), mode = this.snapshot.mode, revision = this.snapshot.localEditRevision ?? 0
    if (!this.noteTargetCurrent(target) || this.snapshot.path !== path || this.snapshot.documentKind !== 'markdown' || mode === 'reading' || !this.storage) return false
    const blockId = block.id ?? `tt-${crypto.randomUUID()}`, source = withMarkdownBlockId(before, block, blockId)
    if (source === null || this.bookmarks.flatMap(bookmark => bookmark.kind === 'group' ? bookmark.children : [bookmark])
      .some(bookmark => bookmark.kind === 'block' && bookmark.path === path && bookmark.blockId === blockId)) return false
    const previous = this.bookmarks
    try {
      const bookmark = { id: this.nextBookmarkId('block'), blockId, kind: 'block' as const, path, title: title.trim() }
      let next = addBookmark(previous, bookmark)
      if (groupId) next = updateBookmark(next, bookmark.id, bookmark.title, groupId)
      // Store before editing, so unavailable bookmark storage cannot leave an unwanted note mutation.
      if (!saveBookmarks(this.storage, vault.id, next)) return false
      let applied = false
      try {
        applied = this.noteTargetCurrent(target) && this.snapshot.focusedPaneId === pane && this.paneLifetimeFor(pane) === lifetime
          && this.snapshot.mode === mode && this.snapshot.source === before && (this.snapshot.localEditRevision ?? 0) === revision
          && replace(source) && this.snapshot.source === source
      } catch { /* Restore the staged bookmark below; the native edit remains undoable. */ }
      if (!applied) {
        if (!saveBookmarks(this.storage, vault.id, previous)) {
          this.bookmarks = next
          this.update({ bookmarks: Object.freeze(next.map(bookmark => Object.freeze({ ...bookmark }))), message: 'The bookmark could not be completed. A bookmark record remains; check it before retrying.' })
        }
        return false
      }
      this.bookmarks = next
      this.update({ bookmarks: Object.freeze(next.map(bookmark => Object.freeze({ ...bookmark }))), message: 'Bookmarked this block. Save the note to keep a newly added block ID.' })
      return true
    } catch { return false }
  }

  editActiveBookmark(id: string, title: string, groupId: string | null): boolean {
    const vault = this.snapshot.vault
    if (vault === null || this.storage === null || getBookmark(this.bookmarks, id) === null) return false
    try {
      const next = updateBookmark(this.bookmarks, id, title, groupId)
      if (!saveBookmarks(this.storage, vault.id, next)) return false
      this.bookmarks = next
      this.update({ bookmarks: Object.freeze(next.map(bookmark => Object.freeze({ ...bookmark }))) })
      return true
    } catch {
      return false
    }
  }

  private nextBookmarkId(kind: string, ids = bookmarkIds(this.bookmarks)): string {
    const base = `${kind}-${this.now().getTime().toString(36)}`
    let id = base, suffix = 1
    while (ids.has(id)) id = `${base}-${String(suffix++)}`
    ids.add(id)
    return id
  }

  private saveNewBookmark(bookmark: TockTutorBookmark, groupId: string | null = null): boolean {
    const vault = this.snapshot.vault
    if (this.disposed || this.snapshot.phase !== 'ready' || !vault || !this.storage) return false
    try {
      let next = addBookmark(this.bookmarks, bookmark)
      if (groupId) next = updateBookmark(next, bookmark.id, bookmark.title, groupId)
      if (!saveBookmarks(this.storage, vault.id, next)) return false
      this.bookmarks = next
      this.update({ bookmarks: Object.freeze(next.map(bookmark => Object.freeze({ ...bookmark }))) })
      return true
    } catch { return false }
  }

  bookmarkAllTabs(title: string): boolean {
    const paths = [...new Set(this.shellSession.groups.filter(group => !group.linkedView).flatMap(group => group.tabs.flatMap(tab => tab.path === null ? [] : [tab.path])))]
    if (!paths.length) return false
    const ids = bookmarkIds(this.bookmarks)
    return this.saveNewBookmark({ id: this.nextBookmarkId('group', ids), kind: 'group', title: title.trim(),
      children: paths.map(path => ({ id: this.nextBookmarkId('note', ids), kind: 'note', path, title: noteTitle(path) })) })
  }

  bookmarkSearch(title: string, query = this.snapshot.searchQuery): boolean {
    if (!query.trim()) return false
    return this.saveNewBookmark({ id: this.nextBookmarkId('search'), kind: 'search', query, title: title.trim() })
  }

  addLinkBookmark(title: string, url: string): boolean {
    const vault = this.snapshot.vault
    if (vault === null || this.storage === null) return false
    try {
      const base = `link-${this.now().getTime().toString(36)}`
      let id = base
      let suffix = 1
      while (bookmarkIds(this.bookmarks).has(id)) id = `${base}-${String(suffix++)}`
      const next = addBookmark(this.bookmarks, {
        id,
        kind: 'link',
        title: title.trim().slice(0, 200) || 'Web Link',
        url,
      })
      if (!saveBookmarks(this.storage, vault.id, next)) return false
      this.bookmarks = next
      this.update({ bookmarks: Object.freeze(next.map(bookmark => Object.freeze({ ...bookmark }))) })
      return true
    } catch {
      return false
    }
  }

  removeBookmark(id: string): boolean {
    const vault = this.snapshot.vault
    if (vault === null || this.storage === null) return false
    const next = removeStoredBookmark(this.bookmarks, id)
    if (next === null || !saveBookmarks(this.storage, vault.id, next)) return false
    this.bookmarks = next
    this.update({ bookmarks: Object.freeze(next.map(bookmark => Object.freeze({ ...bookmark }))) })
    return true
  }

  async openBookmark(id: string): Promise<boolean> {
    const bookmark = getBookmark(this.bookmarks, id)
    if (bookmark === null) return false
    if (bookmark.kind === 'note' || bookmark.kind === 'heading' || bookmark.kind === 'block') {
      const vault = this.snapshot.vault, pane = this.snapshot.focusedPaneId, lifetime = this.paneLifetimeFor(pane)
      const ownerCurrent = (): boolean => !this.disposed && vault !== null && sameVault(this.snapshot.vault, vault)
        && this.snapshot.focusedPaneId === pane && this.paneLifetimeFor(pane) === lifetime
      if (!vault || !await this.select(bookmark.path, true, undefined, true, false, false, bookmark.kind === 'block' ? ownerCurrent : undefined)) return false
      if (bookmark.kind === 'heading') this.jumpToLine(bookmark.line)
      if (bookmark.kind === 'block') {
        // Selecting a different note intentionally changes the pane lifetime; fence the load, not its own commit.
        if (this.disposed || this.snapshot.path !== bookmark.path || !sameVault(this.snapshot.vault, vault)
          || this.snapshot.focusedPaneId !== pane || getBookmark(this.bookmarks, id) !== bookmark) return false
        const block = findMarkdownBlock(this.snapshot.source, bookmark.blockId)
        if (!block) { this.update({ message: 'The bookmarked block is missing or ambiguous. The block ID may have been undone, removed, or copied.' }); return false }
        const from = this.snapshot.source.slice(0, block.from).replace(/\r\n?/gu, '\n').length, to = this.snapshot.source.slice(0, block.to).replace(/\r\n?/gu, '\n').length
        this.setMode('source')
        this.setSelection(block.from, block.to)
        this.update({ selectionRequest: Object.freeze({ from, id: this.selectionRequestId += 1, to }) })
      }
      return true
    }
    if (bookmark.kind === 'folder') {
      this.openSearch(`path:${bookmark.path}`)
      return await this.runSearch()
    }
    if (bookmark.kind === 'search') {
      this.openSearch(bookmark.query)
      return await this.runSearch()
    }
    if (bookmark.kind === 'graph') return false
    if (bookmark.kind === 'link') return false
    return false
  }

  async loadWorkspace(id: string): Promise<boolean> {
    const workspace = this.workspaces.find(candidate => candidate.id === id)
    const vault = this.snapshot.vault
    if (workspace === undefined || vault === null) return false
    if (!await this.saveAll()) return false
    const openable = new Set(this.snapshot.entries.filter(entry => entry.kind === 'document' && supportedDocument(entry.path)).map(entry => entry.path))
    this.shellSession = hydrateWorkbenchSession({
      ...workspace.session,
      vault,
      groups: workspace.session.groups.map(group => ({ ...group, tabs: group.tabs.filter(tab => tab.path === null || (supportedDocument(tab.path) && (!this.treeComplete || openable.has(tab.path)))) })),
    })
    this.syncShell({ focusMode: workspace.focusMode })
    const path = this.pane()?.activePath ?? null
    this.clearDocument()
    const opened = path === null || this.pane()?.linkedView ? true : await this.select(path)
    if (path === null) this.navigate(ROUTE_PREFIX)
    await Promise.all(this.shellSession.groups.map(group => {
      const path = group.linkedView?.path ?? group.tabs.find(tab => tab.id === group.activeTabId)?.path
      return path ? this.loadPaneDocument(vault, path) : Promise.resolve()
    }))
    return opened
  }

  async renameActiveTitle(title: string, target?: NoteTarget): Promise<boolean> {
    const fromPath = target?.path ?? this.snapshot.path
    if (fromPath === null || documentKind(fromPath) !== 'markdown') return false
    const normalized = title.trim()
    if (normalized.length === 0
      || normalized.length > 200
      || normalized === '.'
      || normalized === '..'
      || /[\\/\u0000-\u001f\u007f]/u.test(normalized)) return false
    const extension = fromPath.match(/\.(?:markdown|md)$/iu)?.[0]
    if (extension === undefined) return false
    const directory = fromPath.includes('/') ? fromPath.slice(0, fromPath.lastIndexOf('/')) : ''
    const toPath = directory === '' ? `${normalized}${extension}` : `${directory}/${normalized}${extension}`
    return await this.renameActivePath(toPath, 'renamed', target)
  }

  async moveActiveNote(folder: string, target?: NoteTarget): Promise<boolean> {
    const fromPath = target?.path ?? this.snapshot.path
    if (fromPath === null || documentKind(fromPath) !== 'markdown') return false
    const input = folder.trim()
    const normalized = input.replace(/\/+$/u, '')
    if ((input !== '' && normalized === '')
      || /[\u0000-\u001f\u007f]/u.test(normalized)
      || (normalized !== '' && !isSafeVaultRelativePath(normalized))) return false
    const basename = fileName(fromPath)
    const toPath = normalized === '' ? basename : `${normalized}/${basename}`
    return await this.renameActivePath(toPath, 'moved', target)
  }

  private async renameActivePath(toPath: string, action: 'moved' | 'renamed', target?: NoteTarget): Promise<boolean> {
    const vault = target?.vault ?? this.snapshot.vault
    const fromPath = target?.path ?? this.snapshot.path
    if (vault === null || fromPath === null || documentKind(fromPath) !== 'markdown'
      || !isSafeVaultRelativePath(toPath)) return false
    return this.withNoteDocument({ path: fromPath, vault }, async document => this.renameDocumentRecord(document, toPath, action))
  }

  private async renameDocumentRecord(document: RouteDocument, toPath: string, action: 'moved' | 'renamed'): Promise<boolean> {
    const { vault, path: fromPath } = document
    if (toPath === fromPath) return true
    const recoveryWasOpen = this.snapshot.recoveryOpen === true
    this.cancelRecoveryOperations()
    this.update({ selectedSnapshot: null, snapshots: Object.freeze([]) })
    if (this.pendingRename !== null) return false
    if (this.snapshot.entries.some(entry => entry.path === toPath)
      || this.shellSession.groups.some(group => group.tabs.some(tab => tab.path === toPath))) return false
    if (document.state.saveStatus !== 'saved' && !await this.saveDocumentRecord(document)) return false
    if (!this.documentCurrent(document) || document.state.revision == null) return false
    const operation = this.nextOperation()
    const sourceAtRename = document.state.source
    this.pendingRename = { fromPath, toPath, vault }
    this.update({ message: `${action === 'moved' ? 'Moving' : 'Renaming'} ${fromPath}.` })
    try {
      const request: RenameDocumentRequest = {
        expectedRevision: document.state.revision,
        expectedVault: vault,
        fromPath,
        toPath,
      }
      const renamed = remoteValue(await this.remote.tocktutorWorkbench.renameDocument(request, operation.signal))
      if (!this.current(operation.id, vault)
        || renamed.generation !== vault.generation
        || renamed.fromPath !== fromPath
        || renamed.path !== toPath
        || renamed.status !== 'moved'
        || !/^file:[0-9a-f]{64}$/u.test(renamed.revision)) return false
      this.shellSession = renameNoteTabPath(this.shellSession, fromPath, toPath)
      this.workspaces = this.workspaces.map(workspace => ({
        ...workspace,
        session: renameNoteTabPath(workspace.session, fromPath, toPath),
      }))
      for (const history of [this.historyBack, this.historyForward]) {
        for (let index = 0; index < history.length; index += 1) {
          if (history[index] === fromPath) history[index] = toPath
        }
      }
      for (let index = 0; index < this.recentlyClosed.length; index += 1) {
        const closed = this.recentlyClosed[index]
        if (closed?.path === fromPath) this.recentlyClosed[index] = { ...closed, path: toPath }
      }
      const active = this.snapshot.path === fromPath
      document.relationshipsAbort?.abort(); document.embedsAbort?.abort(); document.baseAbort?.abort()
      this.documents.delete(document.key)
      document.key = this.documentKey(vault, toPath)
      document.path = toPath
      document.state = { ...document.state, revision: renamed.revision, embeds: [], links: null, outline: null,
        saveStatus: document.state.source === sourceAtRename ? 'saved' : 'unsaved' }
      this.documents.set(document.key, document)
      if (active) {
        this.cancelEmbedOperation()
        this.embedTargets = embedTargetSources(document.state.source ?? '', toPath)
      }
      const bookmarks = remapBookmarks(this.bookmarks, fromPath, toPath)
      const bookmarksPersisted = this.storage === null || saveBookmarks(this.storage, vault.id, bookmarks)
      const renameWarnings = [
        ...(renamed.rewriteError === undefined || renamed.rewriteError.trim() === ''
          ? []
          : [`Some note links could not be updated: ${renamed.rewriteError.trim().slice(0, 240)}`]),
        ...(bookmarksPersisted ? [] : ['Bookmarks could not be saved.']),
      ]
      this.bookmarks = bookmarks
      const message = renameWarnings.length === 0 ? `${toPath} ${action}.` : `${toPath} ${action}; ${renameWarnings.join(' ')}`
      this.update({
        bookmarks: Object.freeze(bookmarks.map(bookmark => Object.freeze({ ...bookmark }))),
        ...(active ? { ...document.state, path: toPath, draftRecovered: false } : {}),
        message,
        selectedSnapshot: null,
        snapshots: Object.freeze([]),
        warnings: Object.freeze([...this.snapshot.warnings, ...renameWarnings].slice(-32)),
      })
      this.syncShell()
      if (document.state.saveStatus !== 'saved') this.scheduleDocumentDraft(document)
      if (active) this.navigate(routeForPath(toPath), 'replace')
      await this.refreshTree(vault)
      if (renameWarnings.length > 0) {
        this.update({ warnings: Object.freeze([...this.snapshot.warnings, ...renameWarnings].slice(-32)) })
      }
      if (this.snapshot.path === toPath && this.snapshot.documentKind === 'markdown') {
        void this.loadRelationships()
        if (this.embedTargets.length > 0) void this.loadEmbeds()
      }
      if (recoveryWasOpen) void this.setRecoveryOpen(true)
      return true
    } catch (error) {
      if (this.current(operation.id, vault) && !operation.signal.aborted) {
        this.update({ message: this.failureMessage(error, `${fromPath} could not be ${action}.`) })
      }
      return false
    } finally {
      if (this.pendingRename?.fromPath === fromPath && this.pendingRename.toPath === toPath) this.pendingRename = null
    }
  }

  async select(
    path: string,
    navigate = true,
    dispatchRevision?: number,
    recordHistory = true,
    newTab = false,
    refresh = false,
    ownerCurrent?: () => boolean,
  ): Promise<boolean> {
    const activeVault = this.snapshot.vault
    if (!supportedDocument(path) || activeVault === null || this.snapshot.phase !== 'ready' || ownerCurrent?.() === false) return false
    const previousPath = this.snapshot.path
    if (dispatchRevision === undefined) this.invalidateDispatch()
    else if (!this.dispatchCurrent(dispatchRevision, activeVault)) return false
    if (path === this.snapshot.path && !refresh && this.snapshot.revision !== null) {
      const document = this.activeDocument()
      if (document) void this.hydrateDocument(document)
      return true
    }
    const recoveryWasOpen = this.snapshot.recoveryOpen === true
    this.cancelRecoveryOperations()
    this.update({ selectedSnapshot: null, snapshots: Object.freeze([]) })
    const pane = this.pane()
    const activeTab = pane?.tabs.find(tab => tab.path === pane.activePath)
    if (pane === undefined
      || (!pane.tabs.some(tab => tab.path === path) && pane.tabs.length >= MAX_NOTE_TABS && activeTab?.pinned !== false)) {
      this.update({ message: `This pane is limited to ${String(MAX_NOTE_TABS)} note tabs.` })
      return false
    }
    if (path !== this.snapshot.path && this.snapshot.saveStatus !== 'saved' && !await this.save()) {
      if (this.snapshot.path !== null) this.navigate(routeForPath(this.snapshot.path), 'replace')
      return false
    }
    if (ownerCurrent?.() === false) return false
    if (newTab && path !== this.snapshot.path && !pane.tabs.some(tab => tab.path === path)) {
      this.shellSession = openNoteTab(this.shellSession, this.shellSession.focusedGroupId, path, { mode: sessionModeFromRoute(this.defaultNewTabMode()), lastEditingMode: this.snapshot.settings?.defaultEditingMode === 'source' ? 'source' : 'wysiwyg' })
      this.syncShell()
    }
    const operation = this.nextOperation()
    const sourceDocumentAtOpen = this.activeDocument()
    const key = this.documentKey(activeVault, path)
    this.documentSelections.set(key, (this.documentSelections.get(key) ?? 0) + 1)
    try {
      const document = await this.loadPaneDocument(activeVault, path, refresh)
      const sourceDraftChanged = sourceDocumentAtOpen !== document
        && sourceDocumentAtOpen !== undefined
        && this.documents.get(sourceDocumentAtOpen.key) === sourceDocumentAtOpen
        && sourceDocumentAtOpen.state.saveStatus !== 'saved'
      if (!document || ownerCurrent?.() === false || !this.current(operation.id, activeVault) || sourceDraftChanged) {
        this.pruneDocuments()
        return false
      }
      if (this.documents.get(document.key) !== document || document.state.revision == null) return false
      const mode = pane.tabs.find(tab => tab.path === path)?.mode
        ?? (documentKind(path) === 'markdown' ? !newTab && activeTab?.path === null ? activeTab.mode ?? this.defaultNewTabMode() : this.defaultNewTabMode() : 'reading')
      this.embedTargets = embedTargetSources(document.state.source ?? '', path)
      this.update({ ...document.state, path, mode, selectionStart: 0, selectionEnd: 0, selectionRequest: null })
      this.recordOpen(path, recordHistory, previousPath)
      this.refreshLocalGraph()
      this.markDocumentDirty(path, document.state.saveStatus !== 'saved')
      if (navigate) this.navigate(routeForPath(path))
      void this.hydrateDocument(document)
      if (recoveryWasOpen) void this.setRecoveryOpen(true)
      return true
    } finally {
      const remaining = (this.documentSelections.get(key) ?? 1) - 1
      if (remaining > 0) this.documentSelections.set(key, remaining)
      else this.documentSelections.delete(key)
      this.pruneDocuments()
    }
  }

  async revealActiveFile(): Promise<boolean> {
    const vault = this.snapshot.vault
    const path = this.snapshot.path
    if (vault === null || path === null || this.snapshot.phase !== 'ready' || !isSafeVaultRelativePath(path)) return false
    const pane = this.snapshot.focusedPaneId
    if (!await this.refreshTree(vault) || this.snapshot.focusedPaneId !== pane || this.snapshot.path !== path || !sameVault(this.snapshot.vault, vault)) return false
    const found = this.snapshot.entries.some(entry => entry.kind === 'document' && entry.path === path)
    if (!found) {
      this.update({ message: `${path} is not available in the bounded vault tree.` })
      return false
    }
    this.syncShell({ focusMode: false, message: `Revealed ${path} in Files.` })
    return true
  }

  edit(source: string, originPaneId = this.snapshot.focusedPaneId): void {
    if (this.snapshot.path === null || this.snapshot.phase !== 'ready') return
    if (!boundedSource(source)) {
      this.update({ message: 'The edit exceeds the bounded source limit.' })
      return
    }
    if (source === this.snapshot.source) return
    if (this.snapshot.recoveryOpen === true) {
      this.cancelRecoveryOperations()
      this.update({ selectedSnapshot: null, snapshots: Object.freeze([]) })
    }
    this.invalidateDispatch()
    const nextEmbedTargets = embedTargetSources(source, this.snapshot.path ?? undefined)
    const embedsChanged = !sameStrings(this.embedTargets, nextEmbedTargets)
    this.embedTargets = nextEmbedTargets
    if (embedsChanged) this.cancelEmbedOperation()
    // Only the originating view may treat this as an undoable local command.
    const localEditRevision = (this.paneViews.get(originPaneId)?.localEditRevision ?? 0) + 1
    if (originPaneId !== this.snapshot.focusedPaneId) {
      this.paneViews.set(originPaneId, { ...this.paneViews.get(originPaneId), localEditRevision })
    }
    this.update({
      ...(embedsChanged ? { embeds: Object.freeze([]) } : {}),
      message: 'Unsaved changes.',
      saveStatus: 'unsaved',
      ...(originPaneId === this.snapshot.focusedPaneId ? { localEditRevision } : {}),
      source,
    })
    this.recordDirty(true)
    this.scheduleDraft()
    if (embedsChanged && nextEmbedTargets.length > 0) void this.loadEmbeds()
  }

  setSourceEditorSelection(start: number, end: number): void {
    if (this.snapshot.mode !== 'source') return
    this.setSelection(authoredSourceOffset(this.snapshot.source, start), authoredSourceOffset(this.snapshot.source, end))
  }

  setSelection(start: number, end: number): void {
    if (this.snapshot.path === null || this.snapshot.mode === 'reading') return
    const selectionStart = Number.isSafeInteger(start) ? Math.max(0, Math.min(start, this.snapshot.source.length)) : 0
    const selectionEnd = Number.isSafeInteger(end) ? Math.max(selectionStart, Math.min(end, this.snapshot.source.length)) : selectionStart
    this.update({ selectionEnd, selectionRequest: null, selectionStart })
  }

  setProperty(key: string, value: PropertyValue): boolean {
    if (this.snapshot.documentKind !== 'markdown' || this.snapshot.path === null) return false
    try {
      const source = setFrontmatterProperty(this.snapshot.source, key, value)
      if (source === this.snapshot.source) return false
      this.edit(source)
      return true
    } catch {
      return false
    }
  }

  runEditorCommand(command: EditorCommandId): void {
    // ProseMirror offsets are not authored Markdown offsets. Rich edits belong to Crepe.
    if (this.snapshot.path === null || this.snapshot.documentKind !== 'markdown' || this.snapshot.mode !== 'source') return
    const result = applyEditorCommand(
      this.snapshot.source,
      command,
      this.snapshot.selectionStart ?? this.snapshot.source.length,
      this.snapshot.selectionEnd ?? this.snapshot.source.length,
    )
    if (result.source === this.snapshot.source) return
    this.edit(result.source)
    this.update({ selectionEnd: result.selectionEnd, selectionStart: result.selectionStart })
  }

  setMode(mode: RouteEditorMode): void {
    if (this.snapshot.path === null) return
    if (mode === 'live-preview' && this.snapshot.documentKind !== 'markdown') return
    this.shellSession = setNoteTabMode(
      this.shellSession,
      this.shellSession.focusedGroupId,
      this.snapshot.path,
      sessionModeFromRoute(mode),
    )
    this.syncShell({ mode, selectionEnd: 0, selectionRequest: null, selectionStart: 0 })
  }

  toggleTask(index: number): void {
    if (this.snapshot.documentKind !== 'markdown') return
    const source = toggleMarkdownTask(this.snapshot.source, index)
    if (source !== this.snapshot.source) this.edit(source)
  }

  moveCanvasNode(nodeId: string, deltaX: number, deltaY: number): void {
    if (this.snapshot.documentKind !== 'canvas') return
    const parsed = parseCanvasDocument(this.snapshot.source)
    if (parsed.status !== 'ready') return
    const node = parsed.document.nodes.find(candidate => candidate.id === nodeId)
    if (node === undefined) return
    try {
      this.edit(updateCanvasNodePosition(this.snapshot.source, nodeId, node.x + deltaX, node.y + deltaY))
    } catch {
      this.update({ message: 'The Canvas node could not be moved within the bounded workspace.' })
    }
  }

  convertActiveNote(): boolean {
    if (this.snapshot.documentKind !== 'markdown' || this.snapshot.path === null || this.snapshot.mode === 'reading') return false
    try {
      const source = convertMarkdownFormats(this.snapshot.source, { deprecatedProperties: true, roamBear: true })
      if (source === this.snapshot.source) return false
      this.edit(source)
      return true
    } catch {
      return false
    }
  }

  async extractActiveSelection(): Promise<boolean> {
    const vault = this.snapshot.vault
    const path = this.snapshot.path
    const start = this.snapshot.selectionStart ?? 0
    const end = this.snapshot.selectionEnd ?? 0
    if (vault === null || path === null || this.snapshot.documentKind !== 'markdown' || this.snapshot.mode !== 'source' || end <= start) return false
    const identity = this.recoveryIdentity()!
    const routeOperation = this.operation
    const destinationPath = `Extracted/${noteTitle(path)} Extract.md`
    try {
      const extraction = extractSelectionToNote({
        destinationPath,
        destinationTitle: `${noteTitle(path)} Extract`,
        end,
        leftover: 'link',
        source: this.snapshot.source,
        sourceTitle: noteTitle(path),
        start,
      })
      const created = remoteValue(await this.remote.tocktutorWorkbench.createDocument({
        content: extraction.destinationContent,
        expectedVault: vault,
        path: destinationPath,
      }))
      if (created.status !== 'created' || created.generation !== vault.generation || created.path !== destinationPath) return false
      if (this.operation !== routeOperation || !this.recoveryIdentityMatches(identity)) {
        if (!this.disposed && sameVault(this.snapshot.vault, vault)) this.update({ message: `${destinationPath} created; the changed source was left untouched.` })
        return false
      }
      this.edit(extraction.sourceContent)
      this.update({ message: `${destinationPath} created; save the source note to finish extraction.` })
      return true
    } catch {
      return false
    }
  }

  async copyNoteLink(writeText: (text: string) => Promise<void>): Promise<boolean> {
    const { vault, path, focusedPaneId: pane } = this.snapshot
    if (this.disposed || this.snapshot.phase !== 'ready' || !vault || !path || this.snapshot.documentUnavailable || this.pane(pane)?.linkedView) return false
    const link = tockTutorNoteLink(vault, path)
    if (!link) return false
    const lifetime = this.paneLifetimeFor(pane)
    const current = () => !this.disposed && sameVault(this.snapshot.vault, vault) && this.snapshot.path === path
      && this.snapshot.focusedPaneId === pane && this.paneLifetimeFor(pane) === lifetime
    try {
      await writeText(link)
      if (!current()) return false
      this.update({ message: 'Note link copied. It opens this note on this computer.' })
      return true
    } catch {
      if (current()) this.update({ message: 'The note link could not be copied. Your note is unchanged.' })
      return false
    }
  }

  async createFolder(path: string): Promise<boolean> {
    const vault = this.snapshot.vault
    const create = this.remote.tocktutorWorkbench.createFolder
    if (!create || this.disposed || this.snapshot.phase !== 'ready' || !vault || !isSafeVaultRelativePath(path)
      || path.split('/').some(part => part.startsWith('.'))) return false
    const operation = this.operation
    const current = () => !this.disposed && this.operation === operation && sameVault(this.snapshot.vault, vault)
    try {
      const result = remoteValue(await create.call(this.remote.tocktutorWorkbench, { expectedVault: vault, path }, this.operationAbort?.signal))
      if (!current()) return false
      if (result.status !== 'created' || result.path !== path || result.generation !== vault.generation) throw new Error('The folder creation could not be confirmed.')
      const refreshed = await this.refreshTree(vault)
      if (!current()) return false
      this.update({ message: refreshed ? `${path} created.` : `${path} created. Refresh Files to see it.` })
      return true
    } catch (error) {
      if (current()) this.update({ message: this.failureMessage(error, 'The folder could not be created. Check Files before retrying.') })
      return false
    }
  }

  async createPaletteDocument(kind: 'canvas' | 'note-right' | 'note-current', path: string): Promise<boolean> {
    const { vault, focusedPaneId: owner, path: previousPath } = this.snapshot
    const pane = this.pane(owner)
    if (this.disposed || this.snapshot.phase !== 'ready' || !vault || !pane || pane.linkedView || !isSafeVaultRelativePath(path)
      || (kind === 'canvas' ? !/\.canvas$/iu.test(path) : !/\.(?:md|markdown)$/iu.test(path))
      || (kind === 'canvas' ? pane.tabs.length >= MAX_NOTE_TABS : kind === 'note-right' ? this.shellSession.groups.length >= MAX_PANE_GROUPS : !pane.activeTabId && pane.tabs.length >= MAX_NOTE_TABS)) return false
    if (this.snapshot.entries.some(entry => entry.path === path)) { this.update({ message: `${path} already exists.` }); return false }
    const sourceDocument = this.activeDocument()
    let savedEpoch: number | undefined
    const operation = this.operation, lifetime = this.paneLifetimeFor(owner), tabId = pane.activeTabId
    const current = () => !this.disposed && this.operation === operation && sameVault(this.snapshot.vault, vault)
      && this.snapshot.focusedPaneId === owner && this.snapshot.path === previousPath
      && this.paneLifetimeFor(owner) === lifetime && this.pane(owner)?.activeTabId === tabId
      && (savedEpoch === undefined || sourceDocument?.epoch === savedEpoch && sourceDocument.state.saveStatus === 'saved')
    try {
      if (kind === 'note-current') {
        if (this.snapshot.saveStatus !== 'saved' && !await this.save() || !current()) return false
        savedEpoch = sourceDocument?.epoch
      }
      const result = remoteValue(await this.remote.tocktutorWorkbench.createDocument({
        content: kind === 'canvas' ? '{"nodes":[],"edges":[]}\n' : '', expectedVault: vault, path,
      }, this.operationAbort?.signal))
      if (result.status !== 'created' || result.path !== path || result.generation !== vault.generation) throw new Error('The new file creation could not be confirmed.')
      if (!current()) return false
      if (!await this.refreshTree(vault) || !current()) {
        if (current()) this.update({ message: `${path} created. Refresh Files before opening it.` })
        return false
      }
      const opened = await this.openSidebarNote({ path, vault }, kind === 'canvas' ? 'tab' : kind === 'note-current' ? 'current' : 'right', current)
      if (opened && kind === 'canvas' && sameVault(this.snapshot.vault, vault) && this.snapshot.path === path) this.setMode('live-preview')
      return opened
    } catch (error) {
      if (current()) this.update({ message: this.failureMessage(error, 'The file could not be created. Check Files before retrying.') })
      return false
    }
  }

  async createBase(folder = '', insert?: (path: string) => boolean): Promise<boolean> {
    const vault = this.snapshot.vault
    if (this.disposed || !vault || this.snapshot.phase !== 'ready' || (folder !== ''
      && (!isSafeVaultRelativePath(folder) || !this.snapshot.entries.some(entry => entry.kind === 'directory' && entry.path === folder)))) return false
    if (insert && (this.snapshot.documentKind !== 'markdown' || this.snapshot.mode === 'reading' || !this.snapshot.path
      || this.snapshot.documentUnavailable || this.pane(this.snapshot.focusedPaneId)?.linkedView)) return false
    // Inserting an embed is an editor edit, not a navigation or a save of the current draft.
    if (!insert && this.snapshot.saveStatus !== 'saved' && !await this.save()) return false
    const operation = this.operation, owner = this.nativeNoteOwnerKey(), origin = this.snapshot.path, mode = this.snapshot.mode
    const current = () => !this.disposed && sameVault(this.snapshot.vault, vault) && this.operation === operation
      && (!insert || this.nativeNoteOwnerKey() === owner && this.snapshot.path === origin && this.snapshot.mode === mode)
    const content = 'views:\n  - type: table\n    name: Table\n'
    for (let index = 1; index <= 100; index += 1) {
      if (!current()) return false
      const path = `${folder === '' ? '' : `${folder}/`}Untitled${index === 1 ? '' : ` ${String(index)}`}.base`
      try {
        const created = remoteValue(await this.remote.tocktutorWorkbench.createDocument({ content, expectedVault: vault, path }))
        if (created.status !== 'created' || created.generation !== vault.generation || created.path !== path) {
          if (current()) this.update({ message: 'Could not confirm whether the Base was created. Refresh Files before retrying.' })
          return false
        }
        if (!current()) {
          if (sameVault(this.snapshot.vault, vault)) this.update({ message: `${path} created; your current page was left untouched.` })
          return false
        }
        const refreshed = await this.refreshTree(vault)
        if (!current()) return false
        if (!insert) return await this.select(path)
        const inserted = refreshed && insert(path)
        this.update({ message: inserted ? `${path} created and embedded. Save the note to keep the reference.`
          : `${path} created, but the embed could not be inserted. Your note is unchanged; find the Base in Files.` })
        return inserted
      } catch (error) {
        if (error instanceof RemoteCallError && error.code === 'exists' && current()) continue
        if (sameVault(this.snapshot.vault, vault)) this.update({ message: 'Could not confirm whether the Base was created. Refresh Files before retrying.' })
        return false
      }
    }
    this.update({ message: 'No available Base name was found.' })
    return false
  }

  async createBaseNote(request: { basePath: string; name: string; location: TockTutorSettings['newNoteLocation']; folder: string }): Promise<boolean> {
    const vault = this.snapshot.vault
    if (!vault || this.snapshot.path !== request.basePath || this.snapshot.documentKind !== 'base' || this.snapshot.phase !== 'ready') return false
    const folders = this.snapshot.entries.filter(entry => entry.kind === 'directory').map(entry => entry.path)
    const path = newBaseNotePath(request.basePath, request.name, request.location, request.folder, folders)
    if (!path) { this.update({ message: 'Choose a valid note name and an existing folder.' }); return false }
    if (this.snapshot.entries.some(entry => entry.path === path)) { this.update({ message: `${path} already exists.` }); return false }
    if (this.snapshot.saveStatus !== 'saved' && !await this.save()) return false
    const operation = this.operation
    try {
      const created = remoteValue(await this.remote.tocktutorWorkbench.createDocument({ content: '', expectedVault: vault, path }))
      if (created.status !== 'created' || created.path !== path || created.generation !== vault.generation) return false
      if (!sameVault(this.snapshot.vault, vault) || this.snapshot.path !== request.basePath || this.operation !== operation) {
        if (sameVault(this.snapshot.vault, vault)) this.update({ message: `${path} created; your current page was left untouched.` })
        return true
      }
      if (this.storage) this.update({ settings: saveTockTutorSettings(this.storage, vault.id, { newNoteLocation: request.location, newNoteFolder: request.folder }) })
      await this.refreshTree(vault)
      if (this.snapshot.path === request.basePath && sameVault(this.snapshot.vault, vault)) {
        await this.hydrateBaseRows(request.basePath)
        this.update({ message: `${path} created. It may be hidden by the current Base filters.` })
      }
      return true
    } catch (error) {
      if (sameVault(this.snapshot.vault, vault)) this.update({ message: error instanceof RemoteCallError && error.code === 'exists'
        ? `${path} already exists.` : `Could not confirm whether ${path} was created. Refresh Files before retrying.` })
      return false
    }
  }

  async createBuiltinTemplateNote(name: keyof typeof BUILTIN_TEMPLATES): Promise<boolean> {
    const vault = this.snapshot.vault
    if (vault === null) return false
    const path = `${this.snapshot.settings?.templateFolder ?? 'Templates'}/${name}.md`
    try {
      const content = expandTemplate(BUILTIN_TEMPLATES[name], { now: this.now(), title: name })
      const created = remoteValue(await this.remote.tocktutorWorkbench.createDocument({ content, expectedVault: vault, path }))
      if (created.status !== 'created' || created.path !== path || created.generation !== vault.generation) return false
      await this.refreshTree(vault)
      return await this.select(path)
    } catch {
      return false
    }
  }

  async insertTemplate(path: string, insertRichText?: (text: string) => boolean): Promise<boolean> {
    const { vault, path: target, focusedPaneId: pane, mode } = this.snapshot
    const folder = (this.snapshot.settings?.templateFolder ?? 'Templates').replace(/\/$/u, '')
    if (!vault || !target || this.snapshot.documentKind !== 'markdown' || this.snapshot.documentUnavailable || mode === 'reading'
      || !isSafeVaultRelativePath(folder) || !path.startsWith(`${folder}/`) || !/\.(?:md|markdown)$/iu.test(path)
      || !this.snapshot.entries.some(entry => entry.kind === 'document' && entry.path === path)) return false
    const lifetime = this.paneLifetimeFor(pane)
    const current = () => !this.disposed && this.snapshot.phase === 'ready' && sameVault(this.snapshot.vault, vault)
      && this.snapshot.focusedPaneId === pane && this.paneLifetimeFor(pane) === lifetime && this.snapshot.path === target
      && this.snapshot.mode === mode && !this.snapshot.documentUnavailable
    try {
      const template = remoteValue(await this.remote.tocktutorWorkbench.openDocument(path, vault))
      if (!current() || template.generation !== vault.generation || template.path !== path || typeof template.content !== 'string') return false
      return this.insertText(expandTemplate(template.content, { now: this.now(), title: noteTitle(target) }), insertRichText)
    } catch { return false }
  }

  insertText(value: string, insertEditorText?: (text: string) => boolean): boolean {
    if (this.disposed || this.snapshot.phase !== 'ready' || this.snapshot.documentUnavailable || this.snapshot.path === null
      || this.snapshot.documentKind !== 'markdown' || this.snapshot.mode === 'reading') return false
    const start = this.snapshot.selectionStart ?? this.snapshot.source.length
    const end = this.snapshot.selectionEnd ?? start
    const source = `${this.snapshot.source.slice(0, start)}${value}${this.snapshot.source.slice(end)}`
    if (!boundedSource(source)) return false
    if (insertEditorText) return insertEditorText(value)
    if (this.snapshot.mode === 'live-preview') return false
    this.edit(source)
    this.setSelection(start + value.length, start + value.length)
    return true
  }

  insertCurrentDateTime(kind: 'date' | 'time', insertRichText?: (text: string) => boolean): boolean {
    return this.insertText(expandTemplate(kind === 'date' ? '{{date}}' : '{{time}}', { now: this.now(), title: noteTitle(this.snapshot.path) }), insertRichText)
  }

  async prepareOrganization(): Promise<boolean> {
    const path = this.snapshot.path
    if (path === null || !/^Inbox\/.+\.md$/iu.test(path)) return false
    if (this.snapshot.saveStatus !== 'saved' && !await this.save()) return false
    try {
      const title = noteTitle(path)
      const proposal = buildOrganizationProposal({
        captures: [{ content: this.snapshot.source, path }],
        now: this.now(),
        title: `${title} Review`,
      })
      this.update({ organizationProposal: proposal })
      return true
    } catch {
      return false
    }
  }

  cancelOrganization(): void {
    this.update({ organizationProposal: null })
  }

  async applyOrganization(): Promise<boolean> {
    const proposal = this.snapshot.organizationProposal
    const vault = this.snapshot.vault
    const path = this.snapshot.path
    if (proposal === null || proposal === undefined || vault === null || path === null || proposal.captures[0] !== path) return false
    let current: OrganizationProposal
    try {
      current = buildOrganizationProposal({
        captures: [{ content: this.snapshot.source, path }],
        now: this.now(),
        title: proposal.title,
      })
    } catch {
      return false
    }
    if (current.id !== proposal.id || current.destination !== proposal.destination) return false
    try {
      const created = remoteValue(await this.remote.tocktutorWorkbench.createDocument({
        content: proposal.content,
        expectedVault: vault,
        path: proposal.destination,
      }))
      if (created.status !== 'created' || created.generation !== vault.generation || created.path !== proposal.destination) return false
      this.update({ message: `${proposal.destination} created.`, organizationProposal: null })
      await this.refreshTree(vault)
      return true
    } catch {
      return false
    }
  }

  async loadEmbeds(document = this.activeDocument()): Promise<boolean> {
    if (!document || document.state.documentKind !== 'markdown' || !this.documentCurrent(document)) return false
    const { vault, path: sourcePath, epoch } = document
    const revision = document.state.revision
    const source = document.state.source ?? ''
    const entries = this.snapshot.entries
    const inventoryComplete = this.treeComplete
    document.embedsAbort?.abort()
    const abort = new AbortController()
    document.embedsAbort = abort
    const current = (): boolean => this.documentCurrent(document, epoch) && document.state.revision === revision && !abort.signal.aborted
      && this.snapshot.entries === entries && this.treeComplete === inventoryComplete
    let targets: EmbedTarget[]
    try { targets = collectEmbedTargets(source, sourcePath) } catch {
      document.embedsAbort = undefined
      this.publishDocument(document, { embeds: Object.freeze([]) })
      return false
    }
    if (this.activeDocument() === document) this.embedTargets = Object.freeze(targets.map(target => target.source))
    if (targets.length === 0) {
      document.embedsAbort = undefined
      this.publishDocument(document, { embeds: Object.freeze([]) })
      return true
    }
    try {
      const result = await resolveEmbedGraph({
        entries,
        inventoryComplete,
        isCurrent: current,
        readAttachment: async path => {
          const preview = remoteValue(await this.remote.tocktutorWorkbench.previewAttachment(path, vault, abort.signal))
          if (preview.path !== path || preview.generation !== vault.generation) throw new Error('Embed attachment identity changed.')
          return preview
        },
        readDocument: async path => {
          const opened = remoteValue(await this.remote.tocktutorWorkbench.openDocument(path, vault, abort.signal))
          if (opened.path !== path || opened.generation !== vault.generation) throw new Error('Embed document identity changed.')
          return opened
        },
        signal: abort.signal,
        source,
        sourcePath,
      })
      if (result.status !== 'ready' || !current()) return false
      this.publishDocument(document, {
        embeds: Object.freeze(result.embeds.map(embed => Object.freeze({
          content: embed.content,
          ...(embed.depth === 0 ? {} : { depth: embed.depth }),
          ...(embed.mimeType === undefined ? {} : { mimeType: embed.mimeType }),
          ...(embed.parentPath === undefined ? {} : { parentPath: embed.parentPath }),
          target: Object.freeze({ ...embed.target }),
        }))),
      })
      if (result.warnings.length) this.update({ warnings: Object.freeze([...this.snapshot.warnings, ...result.warnings].slice(-32)) })
      return true
    } catch {
      return false
    } finally {
      if (document.embedsAbort === abort) {
        document.embedsAbort = undefined
        // Coalesce edits while a read is pending into one read of the latest source.
        if (this.documentCurrent(document) && (document.epoch !== epoch || document.state.revision !== revision)
          && this.shellSession.groups.some(group => group.tabs.some(tab => tab.path === sourcePath))) void this.loadEmbeds(document)
      }
    }
  }

  async hydrateBaseRows(basePath: string): Promise<boolean> {
    const vault = this.snapshot.vault
    const document = vault && this.documents.get(this.documentKey(vault, basePath))
    if (!vault || !document || document.state.documentKind !== 'base' || !this.documentCurrent(document)) return false
    const epoch = document.epoch
    const revision = document.state.revision
    document.baseAbort?.abort()
    const abort = new AbortController()
    document.baseAbort = abort
    this.publishDocument(document, { baseStatus: 'loading' })
    const entries = this.snapshot.entries.filter((entry): entry is Extract<VaultTreeEntry, { kind: 'document' }> => entry.kind === 'document' && /\.(?:markdown|md)$/iu.test(entry.path))
    const files: BaseHydratedFile[] = []
    try {
      if (!this.treeComplete || entries.length > MAX_EXECUTABLE_BASE_FILES) throw new Error('The Base note list is incomplete.')
      let estimatedBytes = 0
      for (const entry of entries) {
        estimatedBytes += entry.size
        if (entry.size > MAX_EXECUTABLE_BASE_FILE_BYTES || estimatedBytes > MAX_EXECUTABLE_BASE_TOTAL_BYTES) throw new Error('The Base notes exceed the hydration limit.')
      }
      let actualBytes = 0
      for (let index = 0; index < entries.length; index += 8) {
        const batch = entries.slice(index, index + 8)
        const opened = await Promise.all(batch.map(entry => this.remote.tocktutorWorkbench.openDocument(entry.path, vault, abort.signal).then(remoteValue)))
        if (!this.documentCurrent(document, epoch) || document.state.revision !== revision || abort.signal.aborted) return false
        for (let offset = 0; offset < opened.length; offset += 1) {
          const openedDocument = opened[offset]!
          const entry = batch[offset]!
          if (openedDocument.generation !== vault.generation || openedDocument.path !== entry.path || !boundedSource(openedDocument.content)) throw new Error('A Base note changed while loading.')
          const bytes = new TextEncoder().encode(openedDocument.content).byteLength
          actualBytes += bytes
          if (bytes > MAX_EXECUTABLE_BASE_FILE_BYTES || actualBytes > MAX_EXECUTABLE_BASE_TOTAL_BYTES) throw new Error('The Base notes exceed the hydration limit.')
          files.push({ createdAt: entry.createdAt, modifiedAt: entry.modifiedAt, path: entry.path, revision: openedDocument.revision, sizeBytes: entry.size, source: openedDocument.content })
        }
      }
      this.publishDocument(document, { baseFiles: Object.freeze(files.map(file => Object.freeze({ ...file }))), baseStatus: 'ready' })
      return true
    } catch {
      if (this.documentCurrent(document, epoch) && document.state.revision === revision && !abort.signal.aborted) this.publishDocument(document, { baseFiles: Object.freeze([]), baseStatus: 'error' })
      return false
    } finally { if (document.baseAbort === abort) document.baseAbort = undefined }
  }

  async updateBaseSource(expectedSource: string, nextSource: string): Promise<boolean> {
    const vault = this.snapshot.vault, path = this.snapshot.path, operation = this.operation
    if (!vault || !path || this.snapshot.documentKind !== 'base' || this.snapshot.source !== expectedSource
      || !boundedSource(nextSource) || parseExecutableBase(nextSource).status !== 'ready') return false
    this.edit(nextSource)
    if (!sameVault(this.snapshot.vault, vault) || this.snapshot.path !== path || this.operation !== operation) return false
    return await this.save()
  }

  applyBaseEdit(request: ExecutableBaseFrontmatterEditRequest, basePath = this.snapshot.path): Promise<boolean> {
    const vault = this.snapshot.vault
    const document = vault && basePath && this.documents.get(this.documentKey(vault, basePath))
    if (!document || document.state.documentKind !== 'base' || document.state.baseStatus !== 'ready' || !this.documentCurrent(document)
      || !document.state.baseFiles?.some(file => file.path === request.path && file.revision === request.expectedRevision && file.source === request.previousSource)) return Promise.resolve(false)
    const abort = new AbortController()
    const flight = (async (): Promise<boolean> => {
      try {
        const current = remoteValue(await this.remote.tocktutorWorkbench.openDocument(request.path, document.vault, abort.signal))
        if (abort.signal.aborted || !this.documentCurrent(document)
          || current.generation !== document.vault.generation || current.path !== request.path || current.revision !== request.expectedRevision || current.content !== request.previousSource) return false
        const property = parseFrontmatterProperties(current.content).find(entry => entry.key === request.property)
        if (property === undefined || executableBasePropertyIdentity(property.key, property.value) !== request.expectedPropertyIdentity) return false
        const saved = remoteValue(await this.remote.tocktutorWorkbench.saveDocument({ content: request.source, expectedRevision: request.expectedRevision, expectedVault: document.vault, path: request.path }, abort.signal))
        if (saved.status !== 'saved' || saved.generation !== document.vault.generation || saved.path !== request.path) return false
        if (this.documentCurrent(document) && !abort.signal.aborted) {
          document.baseAbort?.abort()
          document.hydration = undefined
          document.hydratedEpoch = document.epoch
          document.hydratedRevision = document.state.revision
          this.publishDocument(document, { baseFiles: Object.freeze((document.state.baseFiles ?? []).map(file => file.path === request.path ? Object.freeze({ ...file, revision: saved.revision, source: request.source }) : file)), baseStatus: 'ready' })
        }
        return true
      } catch { return false }
    })()
    document.baseEdits.set(flight, abort)
    void flight.finally(() => { document.baseEdits.delete(flight); this.pruneDocuments() }).catch(() => undefined)
    return flight
  }

  /** Opening a review has no network or storage effects; its owner cannot be rebound later. */
  captureAttachmentDownload() {
    const document = this.activeDocument(), initial = this.snapshot
    if (!document || this.disposed || initial.phase !== 'ready' || initial.documentKind !== 'markdown' || initial.documentUnavailable
      || initial.revision === null || initial.mode === 'reading') return null
    const epoch = document.epoch, operation = this.operation, owner = this.nativeNoteOwnerKey()
    const folder = initial.settings?.attachmentFolder ?? 'Attachments'
    attachmentTargetPath(folder, 'attachment.pdf', new Set())
    const current = () => this.documentCurrent(document, epoch) && this.operation === operation && this.nativeNoteOwnerKey() === owner
      && this.snapshot.phase === 'ready' && this.snapshot.path === initial.path && this.snapshot.mode === initial.mode
      && this.snapshot.source === initial.source && this.snapshot.revision === initial.revision
      && (this.snapshot.localEditRevision ?? 0) === (initial.localEditRevision ?? 0) && !this.snapshot.documentUnavailable
      && (this.snapshot.settings?.attachmentFolder ?? 'Attachments') === folder
    const review = reviewRemoteAttachments(initial.source)
    return { review, folder, notePath: document.path, current, run: (signal: AbortSignal, replace: (source: string) => boolean, progress?: (done: number, total: number, stage: 'download' | 'store') => void) =>
      this.downloadReviewedAttachments(document, review, current, signal, replace, progress) }
  }

  private async downloadReviewedAttachments(document: RouteDocument, review: RemoteAttachmentReview, current: () => boolean, signal: AbortSignal,
    replace: (source: string) => boolean, progress?: (done: number, total: number, stage: 'download' | 'store') => void): Promise<AttachmentDownloadResult> {
    const storedPaths: string[] = [], uncertainPaths: string[] = []
    if (this.attachmentDownloadAbort || !current() || !review.targets.length) return { status: 'failed', message: 'This review is unavailable. Links remain unchanged.', storedPaths, uncertainPaths }
    const abort = new AbortController(), combined = AbortSignal.any([signal, abort.signal])
    this.attachmentDownloadAbort = abort
    const timeout = setTimeout(() => abort.abort(new Error('The download time limit was reached.')), REMOTE_ATTACHMENT_LIMITS.timeoutMs)
    const check = () => { combined.throwIfAborted(); if (!current()) throw new Error('The note or vault changed.') }
    let result: AttachmentDownloadResult, nativeUpdateUncertain = false
    try {
      let totalBytes = 0
      const staged = []
      for (const target of review.targets) {
        check(); progress?.(staged.length, review.targets.length, 'download')
        const data = await fetchReviewedAttachment(target, document.vault, combined); check()
        totalBytes += data.byteLength
        if (totalBytes > REMOTE_ATTACHMENT_LIMITS.totalBytes) throw new Error('The combined download size limit was reached.')
        staged.push({ target, data })
      }
      // Reserve every destination before storage. Existing files/directories and in-batch collisions are never overwritten.
      const reserved = new Set(this.snapshot.entries.map(entry => entry.path))
      const folder = this.snapshot.settings?.attachmentFolder ?? 'Attachments'
      const plan = staged.map(item => {
        const path = attachmentTargetPath(folder, downloadedAttachmentName(item.target, item.data.extension), reserved)
        reserved.add(path); return { ...item, path }
      })
      const paths = new Map(plan.map(item => [item.target.url, item.path]))
      const source = replaceReviewedAttachmentUrls(review, paths, document.path)
      if (!boundedSource(source)) throw new Error('The updated note exceeds the editor size limit.')
      for (const item of plan) {
        check(); progress?.(storedPaths.length, plan.length, 'store')
        uncertainPaths.push(item.path)
        const stored = await this.storeAttachmentBytes(document.vault, item.path, item.data.dataBase64, combined)
        if (stored.size !== item.data.byteLength) throw new Error('The stored byte count could not be verified.')
        uncertainPaths.pop(); storedPaths.push(item.path); check()
      }
      check()
      // Capture the current native transaction only here: metadata-only tree changes must not invalidate it.
      // The review's monotonic edit/owner/revision fence still prevents edit-and-undo and navigation races.
      nativeUpdateUncertain = true
      const replaced = replace(source)
      if (replaced && (!this.documentCurrent(document) || document.state.source !== source)) throw new Error('The native edit could not be verified.')
      nativeUpdateUncertain = !replaced && (!this.documentCurrent(document) || document.state.source !== review.source)
      if (!replaced) throw new Error('The native editor changed or is unavailable.')
      result = { status: 'downloaded', message: `Downloaded ${plan.length} attachment${plan.length === 1 ? '' : 's'}. Undo restores the links, not the stored files.`, storedPaths, uncertainPaths }
    } catch {
      const message = nativeUpdateUncertain ? 'The link update could not be verified. Check the note before retrying.' : 'The download stopped or could not be completed. Links remain unchanged.'
      result = { status: 'failed', message: message + (storedPaths.length || uncertainPaths.length ? ' Some files were stored or may have been stored; review the paths below.' : ' No attachments were stored.'), storedPaths, uncertainPaths }
    } finally {
      clearTimeout(timeout)
      if (this.attachmentDownloadAbort === abort) this.attachmentDownloadAbort = null
      // No per-file refresh/save. Retained files are discoverable even after a partial result; never delete uncertain files.
      if ((storedPaths.length || uncertainPaths.length) && !this.disposed && sameVault(this.snapshot.vault, document.vault)) await this.refreshTree(document.vault)
    }
    this.publishDocument(document, { message: result.message })
    return result
  }

  private async storeAttachmentBytes(vault: VaultReference, path: string, dataBase64: string, signal?: AbortSignal) {
    const stored = remoteValue(await this.remote.tocktutorWorkbench.storeAttachment({ dataBase64, expectedVault: vault, path }, signal))
    if (stored.status !== 'stored' || stored.generation !== vault.generation || stored.path !== path) throw new Error('The stored attachment could not be verified.')
    return stored
  }

  async attachFiles(files: readonly File[]): Promise<boolean> {
    if (files.length === 0 || files.length > 16 || this.snapshot.path === null || this.snapshot.vault === null
      || this.snapshot.revision === null || this.snapshot.documentKind !== 'markdown') return false
    const path = this.snapshot.path
    const vault = this.snapshot.vault
    let expectedRevision = this.snapshot.revision
    let expectedSource = this.snapshot.source
    for (const file of files) {
      if (file.size > 25 * 1024 * 1024 || this.snapshot.path !== path || !sameVault(this.snapshot.vault, vault)
        || this.snapshot.revision !== expectedRevision || this.snapshot.source !== expectedSource) return false
      const bytes = new Uint8Array(await file.arrayBuffer())
      if (bytes.byteLength !== file.size || this.snapshot.path !== path || !sameVault(this.snapshot.vault, vault)
        || this.snapshot.revision !== expectedRevision || this.snapshot.source !== expectedSource) return false
      let binary = ''
      for (let offset = 0; offset < bytes.length; offset += 32_768) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 32_768))
      }
      if (!await this.storeActiveAttachment(file.name, btoa(binary))) return false
      expectedRevision = this.snapshot.revision!
      expectedSource = this.snapshot.source
    }
    return true
  }

  async uploadImage(file: File): Promise<string> {
    if (!/^image\/(?:png|jpeg|gif|webp|avif|bmp)$/u.test(file.type) || file.size > 25 * 1024 * 1024) throw new Error('Unsupported image or image too large.')
    const path = this.snapshot.path, vault = this.snapshot.vault
    if (path === null || vault === null) throw new Error('Open a note before uploading an image.')
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (bytes.byteLength !== file.size || this.snapshot.path !== path || !sameVault(this.snapshot.vault, vault)) throw new Error('The active note changed.')
    let binary = ''
    for (let offset = 0; offset < bytes.length; offset += 32_768) binary += String.fromCharCode(...bytes.subarray(offset, offset + 32_768))
    const stored = await this.writeActiveAttachment(file.name, btoa(binary))
    if (stored === null) throw new Error('The image could not be stored in this vault.')
    return stored
  }

  async storeActiveAttachment(fileName: string, dataBase64: string): Promise<boolean> {
    const path = await this.writeActiveAttachment(fileName, dataBase64)
    if (path === null) return false
    this.edit(appendAttachmentMarkdown(this.snapshot.source, `![[${path}]]`))
    const saved = await this.save()
    if (saved) await this.refreshTree(this.snapshot.vault!)
    return saved
  }

  private async writeActiveAttachment(fileName: string, dataBase64: string): Promise<string | null> {
    const vault = this.snapshot.vault
    const notePath = this.snapshot.path
    const source = this.snapshot.source
    const revision = this.snapshot.revision
    if (vault === null || notePath === null || revision === null || this.snapshot.documentKind !== 'markdown' || dataBase64.length > 35_000_000) return null
    let path: string
    try {
      path = attachmentTargetPath(
        this.snapshot.settings?.attachmentFolder ?? 'Attachments',
        fileName,
        new Set(this.snapshot.entries.filter(entry => entry.kind === 'attachment').map(entry => entry.path)),
      )
    } catch {
      return null
    }
    const operation = this.operation
    try {
      await this.storeAttachmentBytes(vault, path, dataBase64)
      if (this.operation !== operation || !sameVault(this.snapshot.vault, vault) || this.snapshot.path !== notePath || this.snapshot.source !== source || this.snapshot.revision !== revision) return null
      await this.refreshTree(vault)
      if (!sameVault(this.snapshot.vault, vault) || this.snapshot.path !== notePath) return null
      return path
    } catch {
      return null
    }
  }

  async previewAttachment(path: string): Promise<boolean> {
    const vault = this.snapshot.vault
    if (this.disposed || this.snapshot.phase !== 'ready' || vault === null
      || !this.snapshot.entries.some(entry => entry.kind === 'attachment' && entry.path === path)) return false
    this.attachmentPreviewAbort?.abort()
    const abort = new AbortController()
    this.attachmentPreviewAbort = abort
    const current = (): boolean => !this.disposed && !abort.signal.aborted
      && this.attachmentPreviewAbort === abort && sameVault(this.snapshot.vault, vault)
      && this.snapshot.attachmentPreviewPath === path
    this.update({ attachmentPreview: null, attachmentPreviewPath: path, attachmentPreviewStatus: 'loading', attachmentPreviewError: null })
    try {
      const preview = remoteValue(await this.remote.tocktutorWorkbench.previewAttachment(path, vault, abort.signal))
      if (!current()) return false
      if (preview.generation !== vault.generation || preview.path !== path || attachmentPreviewDataUrl(preview) === null) {
        throw new Error('The attachment has no available preview.')
      }
      this.update({ attachmentPreview: preview, attachmentPreviewStatus: 'ready' })
      return true
    } catch (error) {
      if (current()) this.update({ attachmentPreviewStatus: 'error', attachmentPreviewError: this.failureMessage(error, 'The attachment preview is unavailable.') })
      return false
    } finally {
      if (this.attachmentPreviewAbort === abort) this.attachmentPreviewAbort = null
    }
  }

  closeAttachmentPreview(): void {
    this.attachmentPreviewAbort?.abort()
    this.attachmentPreviewAbort = null
    if (this.snapshot.attachmentPreview == null && this.snapshot.attachmentPreviewPath == null) return
    this.update({ attachmentPreview: null, attachmentPreviewPath: null, attachmentPreviewStatus: 'idle', attachmentPreviewError: null })
  }

  async applyCanvasChange(change: CanvasChange): Promise<boolean> {
    const vault = this.snapshot.vault
    const path = this.snapshot.path
    if (vault === null
      || path === null
      || this.snapshot.documentKind !== 'canvas'
      || this.snapshot.revision !== change.expectedRevision
      || this.snapshot.source !== change.previousSource) return false
    const operation = this.operation
    this.edit(change.source)
    const saved = await this.save()
    if (saved) return true
    if (this.operation !== operation
      || !sameVault(this.snapshot.vault, vault)
      || this.snapshot.path !== path
      || this.snapshot.source !== change.source) return false
    this.update({
      message: 'The Canvas change failed and its previous preview was restored.',
      saveStatus: 'save-failed',
      source: change.previousSource,
    })
    this.recordDirty(false)
    return false
  }

  async prepareNoteMerge(destinationPath: string, callerSignal: AbortSignal, target?: NoteTarget): Promise<PreparedNoteMerge> {
    callerSignal.throwIfAborted()
    if (target && !this.noteTargetCurrent(target)) throw new Error('This note is no longer available.')
    const vault = target?.vault ?? this.snapshot.vault, sourcePath = target?.path ?? this.snapshot.path
    if (!vault || !sourcePath || this.snapshot.phase !== 'ready' || this.disposed
      || !isSafeVaultRelativePath(destinationPath) || !/\.(?:md|markdown)$/iu.test(sourcePath) || !/\.(?:md|markdown)$/iu.test(destinationPath)
      || sourcePath.normalize('NFC').toLowerCase() === destinationPath.normalize('NFC').toLowerCase()) throw new Error('Choose two distinct Markdown notes in the current vault.')
    const read = this.remote.tocktutorWorkbench.previewMergeLinks
    if (!read) throw new Error('Merge preview is unavailable.')
    const pane = this.snapshot.focusedPaneId, lifetime = this.paneLifetimeFor(pane), operation = this.nextOperation()
    const invalid = new AbortController(), signal = AbortSignal.any([callerSignal, operation.signal, invalid.signal])
    const watched = new Map<RouteDocument, { epoch: number; revision?: string }>()
    for (const path of [sourcePath, destinationPath]) {
      const document = this.documents.get(this.documentKey(vault, path))
      if (document) watched.set(document, { epoch: document.epoch })
    }
    let saved: OpenDocumentResult[] = []
    const current = (): boolean => this.current(operation.id, vault) && this.snapshot.phase === 'ready'
      && (target ? this.noteTargetCurrent(target) : this.snapshot.focusedPaneId === pane && this.paneLifetimeFor(pane) === lifetime && this.snapshot.path === sourcePath)
      && [...watched].every(([document, captured]) => this.documents.get(document.key) === document && document.epoch === captured.epoch
        && (captured.revision === undefined || (document.state.saveStatus === 'saved' && document.state.revision === captured.revision)))
      && saved.every(opened => {
        const document = this.documents.get(this.documentKey(vault, opened.path))
        return !document || (document.state.saveStatus === 'saved' && document.state.revision === opened.revision && document.state.source === opened.content)
      })
    const check = (): void => { if (!current()) invalid.abort(new Error('The notes or their view changed. Create a new merge review.')); signal.throwIfAborted() }
    const unsubscribe = this.subscribe(() => { if (!current()) invalid.abort(new Error('The notes or their view changed. Create a new merge review.')) })
    signal.addEventListener('abort', () => {
      unsubscribe()
      if (this.mergeReviewAbort === invalid) this.mergeReviewAbort = null
    }, { once: true })
    try {
      check()
      for (const document of watched.keys()) {
        if (!await this.saveDocumentRecord(document)) throw new Error('Save both notes before reviewing their merge.')
        check()
      }
      // Arm after owned draft saves; from this point the full inventory must stay current.
      this.mergeReviewAbort = invalid
      const opened = await Promise.all([sourcePath, destinationPath].map(path => this.remote.tocktutorWorkbench.openDocument(path, vault, signal).then(remoteValue)))
      check()
      if (opened.some((document, index) => document.path !== [sourcePath, destinationPath][index] || document.generation !== vault.generation)) throw new Error('The merge documents changed while being read.')
      const source = Object.freeze({ ...opened[0]! }), destination = Object.freeze({ ...opened[1]! })
      saved = [source, destination]
      check()
      let approved: { preview: NoteMergePreview; id: string } | null = null
      const gateway = this.remote.tocktutorWorkbench
      return { source, destination, signal,
        ...(gateway.prepareMerge && gateway.applyMerge ? { apply: async (preview: NoteMergePreview, applySignal: AbortSignal) => {
          check(); applySignal.throwIfAborted()
          if (!approved || approved.preview !== preview || this.pendingMerge) throw new Error('Create a new merge preview before confirming.')
          const id = approved.id; approved = null
          const pending = { vault, paths: new Set([sourcePath, destinationPath, ...preview.plan.updates.map(update => update.path)]) }
          unsubscribe(); this.mergeReviewAbort = null; this.pendingMerge = pending
          let sourceReconciled = false
          try {
            const result = remoteValue(await gateway.applyMerge!.call(gateway, { id, expectedVault: vault, confirmed: true }, AbortSignal.any([operation.signal, applySignal])))
            if (result.id !== id || result.generation !== vault.generation || result.sourcePath !== sourcePath || result.destinationPath !== destinationPath) throw new Error('The merge returned an invalid result. Check Merge Recovery.')
            if (this.current(operation.id, vault)) {
              if (result.status === 'applied' && result.sourceDisposition === 'trash') {
                const original = this.documents.get(this.documentKey(vault, sourcePath))
                if (!original || original.state.saveStatus === 'saved') {
                  this.shellSession = mergeNoteTabPath(this.shellSession, sourcePath, destinationPath)
                  this.workspaces = this.workspaces.map(workspace => ({ ...workspace, session: mergeNoteTabPath(workspace.session, sourcePath, destinationPath) }))
                  this.bookmarks = remapBookmarks(this.bookmarks, sourcePath, destinationPath)
                  if (this.storage && !saveBookmarks(this.storage, vault.id, this.bookmarks)) this.update({ message: 'Merge applied, but bookmarks could not be saved.' })
                  for (const history of [this.historyBack, this.historyForward]) for (let index = 0; index < history.length; index++) if (history[index] === sourcePath) history[index] = destinationPath
                  this.syncShell()
                  sourceReconciled = true
                  if (this.snapshot.path === sourcePath) await this.select(destinationPath, true, undefined, false, false, true)
                }
              }
              if (sameVault(this.snapshot.vault, vault)) this.update({ ...(result.status === 'recovery-required' ? { mergeRecoveryPending: true } : {}), message: result.status === 'applied' ? 'Merge applied. Originals remain available in Merge Recovery.' : 'Merge interrupted. Open Merge Recovery to restore originals as new notes.' })
            }
            return result
          } catch (error) {
            if (sameVault(this.snapshot.vault, vault)) this.update({ message: 'Merge did not finish. Check Merge Recovery before trying again.' })
            throw error
          } finally {
            if (this.pendingMerge === pending) this.pendingMerge = null
            if (sameVault(this.snapshot.vault, vault)) {
              const refreshed = await this.refreshTree(vault)
              if (sameVault(this.snapshot.vault, vault)) {
                if (!sourceReconciled && this.documents.has(this.documentKey(vault, sourcePath))) {
                  if (refreshed && this.treeComplete) {
                    if (!this.snapshot.entries.some(entry => entry.kind === 'document' && entry.path === sourcePath)) this.invalidateLinkedPath(sourcePath)
                  } else {
                    // A bounded tree cannot prove absence; probe without replacing a local draft.
                    try { remoteValue(await gateway.openDocument(sourcePath, vault, this.operationAbort?.signal)) }
                    catch (error) {
                      if (error instanceof RemoteCallError && error.code === 'not-found' && sameVault(this.snapshot.vault, vault)) this.invalidateLinkedPath(sourcePath)
                    }
                  }
                }
                if (sameVault(this.snapshot.vault, vault)) for (const path of pending.paths) if (this.documents.has(this.documentKey(vault, path)) && !(path === sourcePath && sourceReconciled)) void this.loadPaneDocument(vault, path, true, this.operation)
              }
            }
          }
        } } : {}), preview: async (options, requestSignal) => {
        approved = null
        check()
        const previewSignal = AbortSignal.any([signal, requestSignal])
        const result = await previewNoteMerge({ ...options, source, destination, expectedVault: vault }, async (request, readSignal) => {
          check()
          const page = remoteValue(await read.call(this.remote.tocktutorWorkbench, request, readSignal))
          check()
          return page
        }, previewSignal)
        check()
        for (const update of result.plan.updates) {
          const document = this.documents.get(this.documentKey(vault, update.path))
          if (!document) continue
          if (!update.revision || document.state.saveStatus !== 'saved' || document.state.revision !== update.revision) throw new Error(`Save or reload ${update.path} before reviewing the merge.`)
          watched.set(document, { epoch: document.epoch, revision: update.revision })
        }
        if (gateway.prepareMerge && (!result.plan.requiresKeepSource || result.sourceDisposition === 'keep')) {
          const grant = remoteValue(await gateway.prepareMerge.call(gateway, { ...result.request, fingerprint: result.plan.fingerprint!, sourceDisposition: result.sourceDisposition, sourceContent: result.sourceContent }, previewSignal))
          check(); previewSignal.throwIfAborted()
          if (grant.generation !== vault.generation) throw new Error('The merge review changed.')
          approved = { preview: result, id: grant.id }
        }
        return result
      } }
    } catch (error) {
      invalid.abort(error)
      unsubscribe()
      throw error
    }
  }

  async listMergeRecovery(signal: AbortSignal, cursor?: string): Promise<import('./types.ts').MergeListResult> {
    const vault = this.snapshot.vault, list = this.remote.tocktutorWorkbench.listMerges
    if (!vault || !list) throw new Error('Merge Recovery is unavailable.')
    const result = remoteValue(await list.call(this.remote.tocktutorWorkbench, { expectedVault: vault, ...(cursor ? { cursor } : {}) }, signal))
    if (!sameVault(this.snapshot.vault, vault) || result.generation !== vault.generation) throw new Error('The vault changed.')
    // A partial page cannot prove that all retained journals are settled.
    this.update({ mergeRecoveryPending: result.merges.some(merge => merge.status === 'recovery-required') || result.cursor !== undefined || (cursor !== undefined && this.snapshot.mergeRecoveryPending === true) })
    return result
  }

  async recoverNoteMerge(id: string, signal: AbortSignal): Promise<import('./types.ts').MergeResult> {
    const vault = this.snapshot.vault, recover = this.remote.tocktutorWorkbench.recoverMerge
    if (!vault || !recover) throw new Error('Merge Recovery is unavailable.')
    const result = remoteValue(await recover.call(this.remote.tocktutorWorkbench, { id, expectedVault: vault }, signal))
    if (!sameVault(this.snapshot.vault, vault) || result.generation !== vault.generation) throw new Error('The vault changed.')
    await this.refreshTree(vault, true)
    await this.listMergeRecovery(signal)
    return result
  }

  save(): Promise<boolean> {
    const document = this.activeDocument()
    const pane = this.snapshot.focusedPaneId
    const lifetime = this.paneLifetimeFor(pane)
    return document ? this.saveDocumentRecord(document).then(saved => saved && !this.disposed
      && this.activeDocument() === document && this.snapshot.focusedPaneId === pane && this.paneLifetimeFor(pane) === lifetime)
      : Promise.resolve(this.snapshot.saveStatus === 'saved')
  }

  async saveAll(): Promise<boolean> {
    const vault = this.snapshot.vault
    const pane = this.snapshot.focusedPaneId
    const lifetime = this.paneLifetimeFor(pane)
    const documents = [...this.documents.values()].map(document => ({ document, epoch: document.epoch }))
    const results = await Promise.all(documents.map(({ document }) => this.saveDocumentRecord(document)))
    return results.every(Boolean) && this.documents.size === documents.length
      && documents.every(({ document, epoch }) => this.documents.get(document.key) === document && document.epoch === epoch && document.state.saveStatus === 'saved')
      && !this.disposed && (vault === null ? this.snapshot.vault === null : sameVault(this.snapshot.vault, vault))
      && this.snapshot.focusedPaneId === pane && this.paneLifetimeFor(pane) === lifetime
  }

  private saveDocumentRecord(document: RouteDocument): Promise<boolean> {
    if (document.saving) return document.saving
    if (document.state.saveStatus === 'saved') return Promise.resolve(true)
    const { vault, path } = document
    const revision = document.state.revision
    if (revision == null) return Promise.resolve(false)
    const source = document.state.source ?? ''
    const epoch = document.epoch
    const abort = new AbortController()
    document.saveAbort = abort
    document.state = { ...document.state, saveStatus: 'saving', message: `Saving ${path}.` }
    if (this.activeDocument() === document) this.update(document.state)
    else this.update({})
    const flight = this.remote.tocktutorWorkbench.saveDocument({ content: source, expectedRevision: revision, expectedVault: vault, path }, abort.signal)
      .then(async result => {
        const saved = remoteValue(result)
        if (saved.status !== 'saved' || saved.generation !== vault.generation || saved.path !== path) throw new Error('The save response did not match its document.')
        if (this.documents.get(document.key) !== document) return false
        const unchanged = document.epoch === epoch
        document.state = { ...document.state, revision: saved.revision, saveStatus: unchanged ? 'saved' : 'unsaved',
          draftRecovered: unchanged ? false : document.state.draftRecovered === true,
          message: unchanged ? `${path} saved.` : 'Newer changes remain unsaved.' }
        if (!this.disposed && this.activeDocument() === document) this.update(document.state)
        if (unchanged) {
          if (document.draftTimer !== null) clearTimeout(document.draftTimer)
          document.draftTimer = null
          // Serialize recovery cleanup with draft writes, then re-check newer edits.
          const cleanup = (document.draftFlight ?? Promise.resolve()).catch(() => undefined).then(async () => {
            if (document.epoch !== epoch) return
            remoteValue(await this.remote.tocktutorWorkbench.clearDraft({ expectedVault: vault, path }))
          })
          document.draftFlight = cleanup
          await cleanup.catch(() => undefined)
          if (document.draftFlight === cleanup) document.draftFlight = null
        } else this.scheduleDocumentDraft(document)
        if (!this.disposed && sameVault(this.snapshot.vault, vault)) {
          if (this.activeDocument() === document) this.update(document.state)
          this.markDocumentDirty(path, document.state.saveStatus !== 'saved')
          this.refreshRelationships(vault)
        }
        return unchanged && document.epoch === epoch
      })
      .catch(error => {
        document.state = { ...document.state, saveStatus: 'save-failed', message: this.failureMessage(error, `${path} could not be saved.`) }
        if (!this.disposed && this.activeDocument() === document) this.update(document.state)
        else this.update({})
        return false
      })
      .finally(() => { document.saving = null; document.saveAbort = null; this.pruneDocuments() })
    document.saving = flight
    return flight
  }

  private failureMessage(error: unknown, fallback: string): string {
    if (error instanceof RemoteCallError) {
      if (error.code === 'conflict' || error.code === 'changed') {
        return 'Save Conflict: The note changed outside this editor. Your source remains unsaved.'
      }
      return error.message || fallback
    }
    return error instanceof Error && error.message !== '' ? error.message : fallback
  }

  dispose(): Promise<void> {
    if (this.disposal !== null) return this.disposal
    const flush = Promise.all([...this.documents.values()].flatMap(document => [document.saving, ...document.baseEdits.keys()])).then(() => this.flushPendingDraft())
    this.settlePendingDispatch('stale')
    if (this.searchTimer !== null) clearTimeout(this.searchTimer)
    this.searchTimer = null
    this.closeAttachmentPreview()
    this.attachmentDownloadAbort?.abort()
    this.disposed = true
    this.cancelTreeRefresh()
    this.sidebarSearchAbort?.abort()
    this.dispatchRevision += 1
    this.operation += 1
    this.operationAbort?.abort()
    this.propertyTypesAbort?.abort()
    this.propertyTypeWrite?.abort()
    this.facetsAbort?.abort()
    this.graphAbort?.abort()
    this.graphResult = null
    this.propertyInputDrafts.clear()
    this.cancelRecoveryOperations()
    this.cancelEmbedOperation()
    for (const load of this.linkedLoads.values()) load.abort.abort()
    this.linkedLoads.clear()
    for (const load of this.documentLoads.values()) load.abort.abort()
    for (const document of this.documents.values()) {
      document.relationshipsAbort?.abort()
      document.embedsAbort?.abort()
      document.baseAbort?.abort()
      for (const abort of document.baseEdits.values()) abort.abort()
      if (document.draftTimer !== null) clearTimeout(document.draftTimer)
      document.draftTimer = null
    }
    this.eventDispose?.()
    this.listeners.clear()
    this.disposal = flush ?? Promise.resolve()
    void this.disposal.catch(() => undefined)
    return this.disposal
  }
}

export interface BookmarkDraft {
  group: string | null
  title: string
}

type PaneEditorActions = MarkdownPaletteActions & { find(): void; command(command: EditorCommandId): void; insertText(text: string): boolean; canAddCursor?(): boolean; addCursor?(direction: SourceEditorCursorDirection): boolean }

export interface TockTutorRouteViewProps {
  sharedCommands?: readonly TockTutorPaletteCommand[]
  editorActionsRef?: { current: PaneEditorActions | null }
  paneController?: WorkbenchRouteController
  paneOnly?: boolean
  paneTabs?: boolean
  panePanel?: 'assistant' | 'file-properties' | WorkbenchUtilityView | null
  onPanePanel?(panel: 'assistant' | 'file-properties' | WorkbenchUtilityView | null): void
  onPaneReveal?(path: string): void
  onSplitPane?(id: string, axis: 'horizontal' | 'vertical'): void
  assistantPanel?: ReactNode
  nativeActions?: ReactNode
  nativeNoteActions?: TockTutorNativeNoteActions | null
  onAddBookmark?(title?: string, group?: string | null): boolean | void
  onEditBookmark?(id: string, title: string, group: string | null): boolean | void
  onRevealFile?(): Promise<boolean> | boolean
  onAttachFiles?(files: FileList): void
  onUploadImage?(file: File): Promise<string>
  onActivateTab(paneId: string, path: string, tabId?: string): void
  onApplyOrganization?(): void
  onBack?(): void
  onNewBase?(folder: string): void
  onBaseSourceChange?(previous: string, next: string): Promise<boolean>
  onBaseNewNote?(request: BaseNewNoteRequest): Promise<boolean>
  onBaseRetry?(basePath?: string): void
  onBaseCopy?(request: ExecutableBaseCopyRequest): void
  onBaseEdit?(request: ExecutableBaseFrontmatterEditRequest, basePath?: string): Promise<boolean> | boolean | void
  onBaseExport?(request: ExecutableBaseExportRequest): void
  onCancelDispatch?(): void
  onCancelOrganization?(): void
  onCanvasChange?(change: CanvasChange): void
  onCaptureSnapshot?(): void
  onClearSnapshots?(): void
  onCloseAttachmentPreview?(): void
  onCloseCommandPalette?(): void
  onClosePane?(paneId: string): void
  onCloseSearch?(): void
  onCloseTab?(paneId: string, path: string, tabId?: string): void
  onConvertActiveNote?(): void
  onCopyGraphPath?(path: string): void
  onCopyNoteLink?(): Promise<boolean>
  onCreateFolder?(path: string): Promise<boolean>
  onCreateCanvas?(path: string): Promise<boolean>
  onCreateNoteToRight?(path: string): Promise<boolean>
  onCreateNoteInCurrentTab?(path: string): Promise<boolean>
  onCreateBuiltinTemplate?(name: keyof typeof BUILTIN_TEMPLATES): void
  onCreateManagedVault?(name: string): void
  onAddPane(): void
  onEdit(source: string): void
  onEditorCommand?(command: EditorCommandId): void
  onExtractSelection?(): void
  onFocusEditor?(): void
  onFocusPane(paneId: string): void
  onForward?(): void
  onInsertCurrentDateTime?(kind: 'date' | 'time', insertRichText?: (text: string) => boolean): void
  onJumpToLine?(line: number): void
  onLoadFacets?(): void
  onLoadGraph?(mode: 'global' | 'local'): void
  onLoadRelationships?(): void
  onLoadWorkspace?(id: string): void
  onMoveCanvas(nodeId: string, deltaX: number, deltaY: number): void
  onMoveTab?(paneId: string, path: string, direction: -1 | 1, tabId?: string): void
  onMode(mode: RouteEditorMode): void
  onMoveNote?(folder: string): Promise<boolean> | boolean
  onPrepareNoteMerge?(path: string, signal: AbortSignal): Promise<PreparedNoteMerge>
  onListMergeRecovery?(signal: AbortSignal, cursor?: string): Promise<import('./types.ts').MergeListResult>
  onRecoverNoteMerge?(id: string, signal: AbortSignal): Promise<import('./types.ts').MergeResult>
  onNewNote?(): void
  onNewTab?(paneId?: string): void
  onInsertTemplate?(path: string, insertRichText?: (text: string) => boolean): Promise<boolean>
  onBookmarkAllTabs?(title: string): boolean
  onBookmarkSearch?(title: string, query: string): boolean
  onOpenBookmark?(id: string): void
  onOpenCommandPalette?(): void
  onOpenGraphNode?(path: string, mode: 'local' | 'note'): boolean | void | Promise<boolean>
  onOpenInternalLink?(target: string, kind?: 'markdown'): void | Promise<ReadingLinkResult | null>
  onCloseRecovery?(): void
  onOpenRecovery?(): void
  onRefreshRecovery?(): void
  onOpenSmartView?(kind: 'recent' | 'tasks' | 'journals' | 'favorites' | 'collections' | 'tags'): void
  onOpenExternalUrl?(url: string): void
  onOpenSearch?(): void
  onOpenSidebarSearch?(): void
  onPrepareOrganization?(): void
  onPreviewAttachment?(path: string): void
  onReadSnapshot?(id: string): void
  onRenameTitle?(title: string): Promise<boolean>
  onRemoveBookmark?(id: string): boolean | void
  onReopenClosedTab?(): void
  onRestoreSnapshot?(id: string): void
  onRestoreSnapshotOverwrite?(id: string): void
  onRestoreTrash?(id: string): void
  onSave(): void
  onLoadMoreSearch?(): void
  onQuickAnswer?(): void
  onCancelQuickAnswer?(): void
  onRetryQuickAnswer?(): void
  onRunSearch?(): void
  onSaveWorkspace?(): void
  onSearchActiveMove?(delta: number): void
  onSearchActiveSet?(index: number): void
  onSearchChange?(query: string): void
  onSearchMode?(mode: 'query' | 'related'): void
  onSearchFilters?(filters: { directory?: string; modifiedFrom?: number | null; modifiedTo?: number | null; titleOnly?: boolean }): void
  onSelectSearchMatch?(match: VaultSearchMatch, newTab: boolean): Promise<boolean> | boolean | void
  onHideSearchPreview?(): void
  onSettingsChange?(change: Partial<TockTutorSettings>): boolean | void
  onSelectionChange?(start: number, end: number): void
  onStoreAttachment?(fileName: string, dataBase64: string): void
  onSetProperty?(key: string, value: PropertyValue): boolean
  onSelect(path: string): void
  onSubmitDispatch?(draft: NativeDispatchDraft): void
  onToggleFocusMode?(): void
  onTrashCurrent?(): void
  onToggleTask(index: number): void
  active?: boolean
  renderVaultActions?: ((
    placement: 'actions' | 'menu',
    close: () => void,
    closeMenu: () => void,
    beginRename: TockTutorVaultActionsOwnerProps['beginRename'],
    renderMenuItem: TockTutorVaultActionsOwnerProps['renderMenuItem'],
  ) => ReactNode) | undefined
  reviewPanel?: ReactNode
  snapshot: WorkbenchRouteSnapshot
  webViewerPanel?: ReactNode
  titlebarTarget?: Element
}

function NativeDispatchDialog(props: {
  kind: 'capture' | 'new'
  onCancel(): void
  onSubmit(draft: NativeDispatchDraft): void
}): ReactNode {
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    props.onSubmit(props.kind === 'new'
      ? { path: String(form.get('path') ?? '') }
      : {
          text: String(form.get('text') ?? ''),
          title: String(form.get('title') ?? ''),
        })
  }
  const label = props.kind === 'new' ? 'New Note' : 'Quick Capture'
  return (
    <Dialog open onOpenChange={open => { if (!open) props.onCancel() }}>
      <DialogContent
        unstyled
        className="tocktutor-dispatch-dialog tocktutor-icons fixed top-1/2 left-1/2 z-[2147483647] w-[calc(100%-48px)] max-w-[480px] -translate-1/2 overflow-hidden rounded-lg border border-[var(--tt-border)] bg-[var(--tt-panel)] text-[var(--tt-text)] shadow-xl [--tt-accent:var(--dsw-alias-brand-primary,#533afd)] [--tt-border:var(--dsw-alias-border-l1,var(--dsw-alias-border-subtle,#e1e3e7))] [--tt-panel:var(--dsw-alias-bg-layer-1,#fff)] [--tt-text:var(--dsw-alias-label-primary,#27272a)]"
        overlayClassName="z-[2147483646] !bg-[color-mix(in_srgb,var(--dsw-alias-label-primary,#27272a)_28%,transparent)]"
        showCloseButton={false}
      >
        <form className="grid w-full gap-3.5 p-5 [&_input]:rounded-[5px] [&_input]:border [&_input]:border-[var(--tt-border)] [&_input]:bg-transparent [&_input]:p-2 [&_input]:[font:inherit] [&_label]:grid [&_label]:gap-[5px] [&_label]:font-[650] [&_textarea]:rounded-[5px] [&_textarea]:border [&_textarea]:border-[var(--tt-border)] [&_textarea]:bg-transparent [&_textarea]:p-2 [&_textarea]:[font:inherit]" onSubmit={submit}>
          <header><DialogTitle className="m-0 text-[17px]">{label}</DialogTitle></header>
          {props.kind === 'new' ? (
            <Label unstyled>
              Note Path
              <Input unstyled aria-label="New Note Path" autoFocus maxLength={1_000} name="path" required />
            </Label>
          ) : (
            <>
              <Label unstyled>
                Title
                <Input unstyled aria-label="Capture Title" autoFocus maxLength={200} name="title" required />
              </Label>
              <Label unstyled>
                Text
                <Textarea unstyled aria-label="Capture Text" maxLength={100_000} name="text" />
              </Label>
            </>
          )}
          <div className="tocktutor-dialog-actions flex justify-end gap-2 [&_button]:cursor-pointer [&_button]:rounded-[5px] [&_button]:border [&_button]:border-[var(--tt-border)] [&_button]:bg-[var(--tt-panel)] [&_button]:px-2.5 [&_button]:py-[7px] [&_button]:text-inherit">
            <Button unstyled onClick={props.onCancel} type="button">Cancel</Button>
            <Button unstyled type="submit">Create</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function BookmarkDialog(props: {
  heading?: MarkdownPaletteHeading
  block?: MarkdownPaletteBlock
  onCloseAutoFocus?: (event: Event) => void
  bookmarks: readonly TockTutorBookmark[]
  groups: readonly TockTutorBookmark[]
  initialBookmarkId: string | null
  mode: 'create' | 'edit'
  onCancel(): void
  onRemove(id: string): boolean | void
  onSubmit(id: string | null, title: string, group: string | null): boolean | void
  path: string
}): ReactNode {
  const initial = props.bookmarks.find(bookmark => bookmark.id === props.initialBookmarkId) ?? props.bookmarks[0]
  const [selectedId, setSelectedId] = useState<string | null>(initial?.id ?? null)
  const [title, setTitle] = useState(initial?.title ?? props.block?.title ?? props.heading?.text.slice(0, 200) ?? noteTitle(props.path))
  const [groupId, setGroupId] = useState(() => {
    const group = initial === undefined ? null : props.groups.find(candidate => candidate.kind === 'group' && candidate.children.some(child => child.id === initial.id))
    return group?.id ?? ''
  })
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const selected = props.bookmarks.find(bookmark => bookmark.id === selectedId)
  const selectBookmark = (id: string): void => {
    const next = props.bookmarks.find(bookmark => bookmark.id === id)
    if (next === undefined) return
    setSelectedId(next.id)
    setTitle(next.title)
    setGroupId(props.groups.find(group => group.kind === 'group' && group.children.some(child => child.id === next.id))?.id ?? '')
    setError(null)
  }
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    if (pending) return
    const normalizedTitle = title.trim()
    if (normalizedTitle.length === 0 || normalizedTitle.length > 200) {
      setError('Enter a bookmark title under 200 characters.')
      return
    }
    const group = props.groups.find(candidate => candidate.kind === 'group' && candidate.id === groupId)
    setPending(true)
    setError(null)
    void Promise.resolve(props.onSubmit(selected?.id ?? null, normalizedTitle, group?.id ?? null))
      .then(success => {
        if (success === false) setError('The bookmark could not be saved.')
        else props.onCancel()
      }, () => { setError('The bookmark could not be saved.') })
      .finally(() => { setPending(false) })
  }
  const remove = (): void => {
    if (pending || selectedId === null) return
    setPending(true)
    setError(null)
    void Promise.resolve(props.onRemove(selectedId))
      .then(success => {
        if (success === false) setError('The bookmark could not be removed.')
        else props.onCancel()
      }, () => { setError('The bookmark could not be removed.') })
      .finally(() => { setPending(false) })
  }
  const label = props.mode === 'create' ? props.block ? 'Bookmark Block' : props.heading ? 'Bookmark Heading' : 'Bookmark Note' : 'Edit Bookmark'
  return (
    <Dialog open onOpenChange={open => { if (!open && !pending) props.onCancel() }}>
      <DialogContent
        unstyled
        className="tocktutor-icons fixed top-1/2 left-1/2 z-[2147483647] grid w-[calc(100%-48px)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 gap-3.5 overflow-hidden rounded-lg border border-[var(--tt-border)] bg-[var(--tt-panel)] p-5 text-[var(--tt-text)] shadow-xl [--tt-accent:var(--dsw-alias-brand-primary,#533afd)] [--tt-border:var(--dsw-alias-border-l1,var(--dsw-alias-border-subtle,#e1e3e7))] [--tt-panel:var(--dsw-alias-bg-layer-1,#fff)] [--tt-text:var(--dsw-alias-label-primary,#27272a)]"
        overlayClassName="z-[2147483646] !bg-[color-mix(in_srgb,var(--dsw-alias-label-primary,#27272a)_28%,transparent)]"
        showCloseButton={false}
        {...(props.onCloseAutoFocus === undefined ? {} : { onCloseAutoFocus: props.onCloseAutoFocus })}
      >
        <form className="grid gap-3" onSubmit={submit}>
          <DialogTitle className="m-0 text-[17px]">{label}</DialogTitle>
          {props.heading && <DialogDescription>Save a shortcut to this heading. Your note will not be changed.</DialogDescription>}
          {props.bookmarks.length > 1 && (
            <Label unstyled className="grid gap-1.5 text-sm font-[650]">
              Bookmark
              <NativeSelect unstyled aria-label="Bookmark" disabled={pending} onChange={event => { selectBookmark(event.target.value) }} value={selectedId ?? ''}>
                {props.bookmarks.map(bookmark => <NativeSelectOption key={bookmark.id} value={bookmark.id}>{bookmark.title}</NativeSelectOption>)}
              </NativeSelect>
            </Label>
          )}
          <Label unstyled className="grid gap-1.5 text-sm font-[650]">
            Path
            <Input unstyled aria-label="Bookmark Path" disabled value={props.path} />
          </Label>
          {props.heading && <Label unstyled className="grid gap-1.5 text-sm font-[650]">Heading
            <Input unstyled aria-label="Heading to Bookmark" readOnly value={`${props.heading.text} (Line ${props.heading.line})`} />
          </Label>}
          <Label unstyled className="grid gap-1.5 text-sm font-[650]">
            Title
            <Input unstyled aria-label="Bookmark Title" autoFocus disabled={pending} maxLength={200} onChange={event => { setTitle(event.target.value); setError(null) }} value={title} />
          </Label>
          <Label unstyled className="grid gap-1.5 text-sm font-[650]">
            Bookmark Group
            <NativeSelect unstyled aria-label="Bookmark Group" disabled={pending} onChange={event => { setGroupId(event.target.value); setError(null) }} value={groupId}>
              <NativeSelectOption value="">No Group</NativeSelectOption>
              {props.groups.filter((group): group is Extract<TockTutorBookmark, { kind: 'group' }> => group.kind === 'group').map(group => <NativeSelectOption key={group.id} value={group.id}>{group.title}</NativeSelectOption>)}
            </NativeSelect>
          </Label>
          {error !== null && <p className="m-0 text-xs text-[var(--dsw-alias-state-error-primary,#dc2626)]" role="alert">{error}</p>}
          <div className="flex justify-end gap-2 [&_button]:cursor-pointer [&_button]:rounded-[5px] [&_button]:border [&_button]:border-[var(--tt-border)] [&_button]:bg-[var(--tt-panel)] [&_button]:px-2.5 [&_button]:py-[7px] [&_button]:text-inherit">
            {props.mode === 'edit' && <Button unstyled disabled={pending} onClick={remove} type="button">Remove</Button>}
            <span className="flex-1" />
            <Button unstyled disabled={pending} onClick={props.onCancel} type="button">Cancel</Button>
            <Button unstyled disabled={pending} type="submit">Save</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const SEARCH_OPTIONS = [
  { description: 'match path of the file', label: 'path:', value: 'path:' },
  { description: 'match file name', label: 'file:', value: 'file:' },
  { description: 'search tags', label: 'tag:', value: 'tag:' },
  { description: 'search tasks', label: 'task:', value: 'task:' },
  { description: 'search a content block', label: 'block:', value: 'block:' },
  { description: 'search note content', label: 'content:', value: 'content:' },
  { description: 'ignore letter case', label: 'ignore-case:', value: 'ignore-case:' },
  { description: 'match letter case', label: 'match-case:', value: 'match-case:' },
  { description: 'find completed tasks', label: 'task-done:', value: 'task-done:' },
  { description: 'find incomplete tasks', label: 'task-todo:', value: 'task-todo:' },
  { description: 'search keywords on same line', label: 'line:', value: 'line:' },
  { description: 'search keywords under same heading', label: 'section:', value: 'section:' },
  { description: 'match property', label: '[property]', value: '[]' },
] as const

function NoteValueDialog(props: {
  initialValue: string
  kind: 'move' | 'rename' | 'property' | 'bookmark-tabs' | 'bookmark-search' | 'folder' | 'canvas' | 'note-right' | 'note-current'
  onCancel(): void
  onCloseAutoFocus?(event: Event): void
  onSubmit(value: string): Promise<boolean> | boolean
  validate?(value: string): string | null
}): ReactNode {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [value, setValue] = useState(props.initialValue)
  useEffect(() => {
    setValue(props.initialValue)
    setError(null)
  }, [props.initialValue])
  const creationFailure = 'The entry could not be created. Check the path and Files before retrying.'
  const [label, fieldLabel, failure] = ({
    move: ['Move Note', 'Note Folder', 'The note could not be moved.'],
    rename: ['Rename Note', 'Note Title', 'The note could not be renamed.'],
    property: ['Add Property', 'Property Name', 'That property could not be added.'],
    'bookmark-tabs': ['Bookmark All Tabs', 'Bookmark Group Name', 'The bookmarks could not be saved.'],
    'bookmark-search': ['Bookmark Current Search', 'Bookmark Name', 'The bookmarks could not be saved.'],
    folder: ['New Folder', 'Folder Path', creationFailure],
    canvas: ['New Canvas', 'Canvas Path', creationFailure],
    'note-right': ['New Note to the Right', 'Note Path', creationFailure],
    'note-current': ['New Note in Current Tab', 'Note Path', creationFailure],
  } as const)[props.kind]
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    if (pending) return
    const validationError = props.validate?.(value)
    if (validationError) {
      setError(validationError)
      return
    }
    setPending(true)
    setError(null)
    void Promise.resolve()
      .then(() => props.onSubmit(value))
      .then(success => {
        if (success === true) props.onCancel()
        else setError(failure)
      }, () => { setError(failure) })
      .finally(() => { setPending(false) })
  }
  return (
    <Dialog open onOpenChange={open => { if (!open && !pending) props.onCancel() }}>
      <DialogContent
        unstyled
        className="tocktutor-icons fixed top-1/2 left-1/2 z-[2147483647] grid w-[calc(100%-48px)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 gap-3.5 overflow-hidden rounded-lg border border-[var(--tt-border)] bg-[var(--tt-panel)] p-5 text-[var(--tt-text)] shadow-xl [--tt-accent:var(--dsw-alias-brand-primary,#533afd)] [--tt-border:var(--dsw-alias-border-l1,var(--dsw-alias-border-subtle,#e1e3e7))] [--tt-panel:var(--dsw-alias-bg-layer-1,#fff)] [--tt-text:var(--dsw-alias-label-primary,#27272a)]"
        overlayClassName="z-[2147483646] !bg-[color-mix(in_srgb,var(--dsw-alias-label-primary,#27272a)_28%,transparent)]"
        onCloseAutoFocus={props.onCloseAutoFocus}
        showCloseButton={false}
      >
        <form className="grid gap-3" onSubmit={submit}>
          <DialogTitle className="m-0 text-[17px]">{label}</DialogTitle>
          <Label unstyled className="grid gap-1.5 text-sm font-[650]">
            {fieldLabel}
            <Input
              unstyled
              aria-label={fieldLabel}
              autoFocus
              disabled={pending}
              maxLength={4_096}
              onChange={event => { setValue(event.target.value); setError(null) }}
              placeholder={props.kind === 'move' ? 'Folder/Subfolder (optional)' : undefined}
              value={value}
            />
          </Label>
          {props.kind === 'move' && <p className="m-0 text-xs text-[var(--dsw-alias-label-secondary,#71717a)]">Leave the folder empty to move the note to the vault root.</p>}
          {error !== null && <p className="m-0 text-xs text-[var(--dsw-alias-state-error-primary,#dc2626)]" role="alert">{error}</p>}
          <div className="flex justify-end gap-2 [&_button]:cursor-pointer [&_button]:rounded-[5px] [&_button]:border [&_button]:border-[var(--tt-border)] [&_button]:bg-[var(--tt-panel)] [&_button]:px-2.5 [&_button]:py-[7px] [&_button]:text-inherit">
            <Button unstyled disabled={pending} onClick={props.onCancel} type="button">Cancel</Button>
            <Button unstyled disabled={pending} type="submit">{label}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function NoteSearchPreview(props: {
  error: string | null | undefined
  loading: boolean
  match: VaultSearchMatch | undefined
  path: string | null
  preview: WorkbenchSearchPreview | null | undefined
}): ReactNode {
  const html = useMemo(() => props.preview === null || props.preview === undefined
    ? ''
    : renderMarkdownHtml(props.preview.content, { externalEmbedMode: 'inert' }), [props.preview])
  const matchedHtml = useMemo(() => {
    if (props.preview === null || props.preview === undefined || props.preview.line === null) return ''
    const lines = props.preview.content.replaceAll('\r\n', '\n').replaceAll('\r', '\n').split('\n')
    const start = Math.max(0, props.preview.line - 1)
    const end = Math.min(lines.length, props.preview.lineEnd ?? props.preview.line)
    return renderMarkdownHtml(lines.slice(start, Math.max(start + 1, end)).join('\n'), { externalEmbedMode: 'inert' })
  }, [props.preview])
  return (
    <aside aria-label="Note Preview" className="min-h-0 p-3" role="region">
      {props.path === null ? (
        <div className="flex h-full items-center justify-center rounded-lg border border-[var(--tt-border)] px-6 text-center text-sm text-[var(--tt-muted)]">Select a result to preview it.</div>
      ) : (
        <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-[var(--tt-border)] bg-[var(--tt-panel)]">
          <div className="flex items-center justify-between gap-2 px-4 py-2">
            <span className="truncate text-xs text-[var(--tt-muted)]">{props.path}</span>
          </div>
          <div className="min-h-0 overflow-auto p-5">
            <strong className="block truncate text-xl font-semibold tracking-[-0.01em]">{noteTitle(props.path)}</strong>
            {props.loading ? <p className="mt-3 mb-0 text-sm text-[var(--tt-muted)]" role="status">Loading preview…</p>
              : props.error !== null && props.error !== undefined ? <p className="mt-3 mb-0 text-sm text-[var(--dsw-alias-state-error-primary,#dc2626)]" role="alert">{props.error}</p>
                : props.preview === null || props.preview === undefined ? <p className="mt-3 mb-0 text-sm text-[var(--tt-muted)]">Preview unavailable.</p>
                  : <>
                    {props.match !== undefined && props.preview.line !== null && <p className="mt-2 mb-3 text-xs text-[var(--tt-muted)]">Match at line {String(props.preview.line)}{props.preview.lineEnd !== props.preview.line ? `–${String(props.preview.lineEnd)}` : ''}</p>}
                    {matchedHtml !== '' && <div aria-label="Matched Lines" className="mb-4 rounded-md bg-[var(--tt-selected)] p-2 text-sm" dangerouslySetInnerHTML={{ __html: matchedHtml }} />}
                    <div className="tocktutor-search-preview prose text-sm" dangerouslySetInnerHTML={{ __html: html }} />
                  </>}
          </div>
        </div>
      )}
    </aside>
  )
}

function highlightSearchText(text: string, query: string): ReactNode {
  const needle = query.trim().split(/\s+/u).find(token => token.length > 0 && !token.includes(':')) ?? ''
  if (needle.length === 0) return text
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
  const parts = text.split(new RegExp(`(${escaped})`, 'iu'))
  return parts.map((part, index) => index % 2 === 0 ? part : <mark className="rounded-sm bg-[var(--tt-selected)] text-inherit" key={`${part}:${String(index)}`}>{part}</mark>)
}

function SidebarSearch(props: {
  snapshot: WorkbenchRouteSnapshot
  onChange: ((query: string) => void) | undefined
  onRun: (() => void) | undefined
  onLoadMore: (() => void) | undefined
  onSelect: ((match: VaultSearchMatch, newTab: boolean) => Promise<boolean> | boolean | void) | undefined
}): ReactNode {
  const { snapshot } = props
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { input.current?.focus() }, [])
  const hasQuery = snapshot.searchQuery.trim() !== ''
  return <section aria-label="Search Vault Results" className="flex min-h-0 flex-col gap-3 px-1.5 py-2 [&_mark]:bg-[color-mix(in_srgb,var(--tt-accent)_30%,transparent)]">
    <form className="flex items-center gap-1" onSubmit={event => { event.preventDefault(); props.onRun?.() }} role="search">
      <Input unstyled ref={input} aria-label="Search Vault Query" className="min-w-0 flex-1 rounded-md border border-[var(--tt-border)] bg-[var(--tt-panel)] px-2 py-1.5 text-sm outline-none focus-visible:border-[var(--tt-accent)] [&::-webkit-search-cancel-button]:appearance-none" disabled={snapshot.phase !== 'ready'} maxLength={1000} onChange={event => { props.onChange?.(event.target.value) }} placeholder="Search vault…" type="search" value={snapshot.searchQuery} />
      <Button unstyled aria-label="Clear Vault Search" className="shrink-0 rounded border-0 bg-transparent p-1 text-[var(--tt-muted)] hover:bg-[var(--tt-selected)]" disabled={!hasQuery} onClick={() => { props.onChange?.(''); input.current?.focus() }} title="Clear search" type="button"><X aria-hidden="true" className="size-4" /></Button>
    </form>
    <SidebarSearchResults snapshot={snapshot} onLoadMore={props.onLoadMore} onSelect={props.onSelect} />
  </section>
}

function SidebarSearchResults(props: {
  snapshot: WorkbenchRouteSnapshot
  onLoadMore: (() => void) | undefined
  onSelect: ((match: VaultSearchMatch, newTab: boolean) => Promise<boolean> | boolean | void) | undefined
}): ReactNode {
  const { snapshot } = props
  const matches = snapshot.searchMatches ?? []
  const groups = new Map<string, VaultSearchMatch[]>()
  for (const match of matches) {
    const group = groups.get(match.path) ?? []
    group.push(match)
    groups.set(match.path, group)
  }
  return snapshot.searchLoading ? <Alert unstyled role="status" className="text-xs text-[var(--tt-muted)]">Searching notes…</Alert>
      : snapshot.searchError ? <Alert unstyled role="alert" className="text-xs text-[var(--tt-muted)]">{snapshot.searchError}</Alert>
        : snapshot.searchQuery.trim() === '' ? <p className="m-0 text-xs text-[var(--tt-muted)]">Search across your vault. Open a match to read it alongside these results.</p>
          : <>
            <p aria-live="polite" className="m-0 text-xs text-[var(--tt-muted)]">{groups.size} {groups.size === 1 ? 'note' : 'notes'} · {matches.length} {matches.length === 1 ? 'match' : 'matches'}</p>
            {groups.size === 0 ? <p className="m-0 text-sm text-[var(--tt-muted)]">No matches found.</p> : <div className="flex flex-col gap-3">
              {[...groups].sort(([a], [b]) => a.localeCompare(b)).map(([path, group]) => <details key={path} open className="group">
                <summary className="cursor-pointer rounded px-1 py-1 text-sm hover:bg-[var(--tt-selected)] focus-visible:outline-[var(--tt-accent)]" title={path}>
                  <span className="inline-flex max-w-[calc(100%-18px)] items-center gap-2 align-middle"><span className="truncate">{noteTitle(path)}</span><span className="text-xs text-[var(--tt-muted)]">{group.length}</span></span>
                </summary>
                {path.includes('/') && <p className="my-0.5 truncate px-2 text-[11px] text-[var(--tt-muted)]" title={path}>{path.slice(0, path.lastIndexOf('/'))}</p>}
                <div className="overflow-hidden rounded-md border border-[var(--tt-border)] bg-[var(--tt-panel)]">
                  {group.map(match => <Button unstyled aria-label={`${path}, ${match.line === null ? 'title' : `line ${String(match.line)}`}: ${match.preview}`} className="block w-full border-0 border-b border-solid border-[var(--tt-border)] bg-transparent px-2 py-2 text-left text-xs leading-relaxed last:border-b-0 hover:bg-[var(--tt-selected)] focus-visible:bg-[var(--tt-selected)] focus-visible:outline-[var(--tt-accent)]" key={match.id ?? `${match.path}:${match.kind}:${String(match.line)}:${match.preview}`} onClick={event => { void props.onSelect?.(match, event.metaKey || event.ctrlKey) }} type="button">
                    {highlightSearchText(match.preview, snapshot.searchQuery)}
                  </Button>)}
                </div>
              </details>)}
            </div>}
            {snapshot.searchCursor && <Button unstyled className="rounded-md border border-[var(--tt-border)] p-2 text-xs" onClick={props.onLoadMore} type="button">Load More Results</Button>}
          </>
}

function NoteSearchResultList(props: {
  canLoadMore: boolean
  error: string | null | undefined
  loading: boolean
  matches: readonly VaultSearchMatch[]
  onLoadMore(): void
  onPreview(choice: number): void
  onSelect(match: VaultSearchMatch): void
  previewMatchIndex: number
  query: string
}): ReactNode {
  const pathsByTitle = new Map<string, Set<string>>()
  for (const match of props.matches) {
    const title = noteTitle(match.path)
    const paths = pathsByTitle.get(title) ?? new Set<string>()
    paths.add(match.path)
    pathsByTitle.set(title, paths)
  }
  const groups = [...props.matches.reduce((result, match, index) => {
    const group = result.get(match.path) ?? { index, matches: [] as Array<{ index: number; match: VaultSearchMatch }>, path: match.path }
    group.matches.push({ index, match })
    result.set(match.path, group)
    return result
  }, new Map<string, { index: number; matches: Array<{ index: number; match: VaultSearchMatch }>; path: string }>()).values()]
  return (
    <div className="min-h-0 overflow-auto">
      {props.loading ? <Alert unstyled className="px-2 py-3 text-sm text-[var(--tt-muted)]" role="status">Searching notes…</Alert>
        : props.error !== null && props.error !== undefined ? <Alert unstyled className="px-2 py-3 text-sm text-[var(--dsw-alias-state-error-primary,#dc2626)]" role="alert">{props.error}</Alert>
          : groups.length > 0 ? (
            <>
              <ul className="m-0 grid list-none gap-0.5 p-0" aria-label={props.query.trim() === '' ? 'Recent Notes' : 'Vault Search Results'} id="tocktutor-search-results" role="listbox">
                {groups.map(group => {
                  const first = group.matches[0]!
                  const title = noteTitle(first.match.path)
                  const active = group.matches.some(entry => entry.index === props.previewMatchIndex)
                  return <li key={group.path}>
                    <Button unstyled aria-current={active ? 'true' : undefined} aria-label={`Open ${first.match.path}`} aria-selected={active} className="grid min-h-11 w-full grid-cols-[18px_minmax(0,1fr)] items-start gap-2 rounded-md border-0 bg-transparent px-2 py-1.5 text-left outline-none hover:bg-[var(--tt-selected)] focus-visible:bg-[var(--tt-selected)] aria-current:bg-[var(--tt-selected)]" id={`tocktutor-search-result-${String(group.index)}`} onClick={() => {
                        void props.onSelect(first.match)
                      }} onFocus={() => { props.onPreview(first.index) }} onMouseEnter={() => { props.onPreview(first.index) }} role="option" type="button">
                      <FileText aria-hidden="true" className="mt-0.5 text-[var(--tt-muted)]" strokeWidth={1.6} />
                      <span className="min-w-0">
                        <strong className="block truncate text-sm font-medium">{pathsByTitle.get(title)?.size === 1 ? title : group.path}</strong>
                        {group.matches.map(entry => <span className="block truncate text-xs text-[var(--tt-muted)]" key={`${entry.match.id ?? `${entry.match.kind}:${String(entry.match.line)}:${entry.match.preview}`}:${String(entry.index)}`}>
                          {entry.match.line !== null && <>{String(entry.match.line)}: </>}
                          {entry.match.provenance !== undefined && <span className="mr-1 text-[10px] tracking-wide">{searchProvenanceLabel(entry.match.provenance)}</span>}
                          {highlightSearchText(entry.match.preview, props.query)}
                        </span>)}
                      </span>
                    </Button>
                  </li>
                })}
              </ul>
              {props.canLoadMore && <Button unstyled className="mt-2 w-full rounded-md border border-[var(--tt-border)] bg-transparent px-2 py-1.5 text-xs text-[var(--tt-muted)] hover:bg-[var(--tt-selected)] hover:text-[var(--tt-text)]" disabled={props.loading} onClick={props.onLoadMore} type="button">Load More</Button>}
            </>
          ) : <Alert unstyled className="px-2 py-3 text-sm text-[var(--tt-muted)]" role="status">{props.query.trim() === '' ? 'No recent notes.' : 'No matching notes.'}</Alert>}
    </div>
  )
}

function NoteSearchAnswer(props: {
  answer: WorkbenchRouteSnapshot['searchAnswer']
  matches: readonly VaultSearchMatch[]
  onCancel(): void
  onRetry(): void
  onSelect(match: VaultSearchMatch): void
  onStart(): void
}): ReactNode {
  const answer = props.answer ?? { status: 'idle' as const, answer: '', citations: [] }
  const citationMatch = (id: string): VaultSearchMatch | undefined => {
    const index = Number(id.slice(3)) - 1
    return /^qa-[1-9][0-9]*$/u.test(id) ? props.matches[index] : undefined
  }
  return <section aria-label="Quick Answer" className="px-3 py-2 text-sm" aria-live="polite">
    <div className="flex items-center gap-2">
      <strong className="text-xs font-semibold">Quick Answer</strong>
      {answer.status === 'idle' && <Button unstyled className="rounded-md border border-[var(--tt-border)] bg-transparent px-2 py-1 text-xs hover:bg-[var(--tt-selected)] disabled:opacity-40" disabled={props.matches.length === 0} onClick={props.onStart} type="button">Ask</Button>}
      {answer.status === 'thinking' && <><span className="text-xs text-[var(--tt-muted)]">Thinking…</span><Button unstyled className="ml-auto rounded-md border border-[var(--tt-border)] bg-transparent px-2 py-1 text-xs hover:bg-[var(--tt-selected)]" onClick={props.onCancel} type="button">Cancel</Button></>}
      {answer.status === 'unavailable' && <span className="text-xs text-[var(--tt-muted)]">Unavailable for the current assistant provider.</span>}
      {answer.status === 'no-evidence' && <span className="text-xs text-[var(--tt-muted)]">No supporting note evidence.</span>}
      {answer.status === 'cancelled' && <><span className="text-xs text-[var(--tt-muted)]">Cancelled.</span><Button unstyled className="ml-auto rounded-md border border-[var(--tt-border)] bg-transparent px-2 py-1 text-xs hover:bg-[var(--tt-selected)]" onClick={props.onRetry} type="button">Retry</Button></>}
      {(answer.status === 'error' || answer.status === 'invalid-output') && <><span className="text-xs text-[var(--dsw-alias-state-error-primary,#dc2626)]">Quick Answer failed.</span><Button unstyled className="ml-auto rounded-md border border-[var(--tt-border)] bg-transparent px-2 py-1 text-xs hover:bg-[var(--tt-selected)]" onClick={props.onRetry} type="button">Retry</Button></>}
    </div>
    {answer.status === 'completed' && <>
      <p className="mt-1.5 mb-1 whitespace-pre-wrap text-xs leading-5">{answer.answer}</p>
      <div className="flex flex-wrap gap-1">
        {answer.citations.map(citation => {
          const match = citationMatch(citation.id)
          return match === undefined ? null : <Button unstyled className="rounded border border-[var(--tt-border)] bg-transparent px-1.5 py-0.5 text-[11px] text-[var(--tt-muted)] hover:bg-[var(--tt-selected)] hover:text-[var(--tt-text)]" key={citation.id} onClick={() => { props.onSelect(match) }} type="button">{citation.path}{citation.line === null ? '' : `:${String(citation.line)}`}</Button>
        })}
      </div>
    </>}
  </section>
}

function WorkbenchNoteSearchPalette(props: {
  onClose(navigation?: boolean): void
  onCloseAutoFocus(event: Event): void
  onCommands(): void
  onOpenAutoFocus(): void
  onLoadMoreSearch: (() => void) | undefined
  onRunSearch: (() => void) | undefined
  onSearchChange: ((query: string) => void) | undefined
  onSearchMode: ((mode: 'query' | 'related') => void) | undefined
  onSearchFilters: ((filters: { directory?: string; modifiedFrom?: number | null; modifiedTo?: number | null; titleOnly?: boolean }) => void) | undefined
  onQuickAnswer: (() => void) | undefined
  onCancelQuickAnswer: (() => void) | undefined
  onRetryQuickAnswer: (() => void) | undefined
  onSearchActiveMove: ((delta: number) => void) | undefined
  onSearchActiveSet: ((index: number) => void) | undefined
  onSelect(path: string): void
  onSelectSearchMatch: ((match: VaultSearchMatch, newTab: boolean) => Promise<boolean> | boolean | void) | undefined
  snapshot: WorkbenchRouteSnapshot
}): ReactNode {
  const { snapshot } = props
  const matches = snapshot.searchMatches ?? []
  const resultCount = new Set(matches.map(match => match.path)).size
  const selectSearchMatch = async (match: VaultSearchMatch, newTab = false): Promise<void> => {
    const selected = props.onSelectSearchMatch !== undefined
      ? await props.onSelectSearchMatch(match, newTab)
      : props.onSelect(match.path)
    if (selected !== false) props.onClose(true)
  }
  const searchInputContainer = useRef<HTMLDivElement>(null)
  const searchCaret = useRef<number | null>(null)
  const [searchOptionsOpen, setSearchOptionsOpen] = useState(false)
  const previewMatchIndex = snapshot.searchActiveIndex !== null && snapshot.searchActiveIndex !== undefined && matches[snapshot.searchActiveIndex] !== undefined
    ? snapshot.searchActiveIndex
    : 0
  const previewMatch = matches[previewMatchIndex]
  const previewResultPath = previewMatch?.path ?? null
  const insertSearchOption = (value: string): void => {
    const input = searchInputContainer.current?.querySelector('input')
    const start = input?.selectionStart ?? snapshot.searchQuery.length
    const end = input?.selectionEnd ?? start
    const before = snapshot.searchQuery.slice(0, start)
    const after = snapshot.searchQuery.slice(end)
    const leadingSpace = before !== '' && !/\s$/u.test(before) ? ' ' : ''
    const trailingSpace = after !== '' && !/^\s/u.test(after) ? ' ' : ''
    const nextQuery = `${before}${leadingSpace}${value}${trailingSpace}${after}`
    searchCaret.current = start + leadingSpace.length + (value === '[]' ? 1 : value.length)
    props.onSearchChange?.(nextQuery)
    setSearchOptionsOpen(false)
  }
  return (
    <Dialog open onOpenChange={open => { if (!open) props.onClose() }}>
      <DialogContent
        unstyled
        className="tocktutor-icons fixed top-1/2 left-1/2 z-[2147483647] grid h-[640px] max-h-[calc(100vh-48px)] w-[calc(100%-32px)] max-w-[960px] -translate-1/2 grid-rows-[56px_42px_auto_minmax(0,1fr)_40px] overflow-hidden rounded-[14px] border border-[var(--tt-border)] bg-[var(--tt-panel)] text-[var(--tt-text)] shadow-2xl outline-none [--tt-accent:var(--dsw-alias-brand-primary,#533afd)] [--tt-border:var(--dsw-alias-border-l1,var(--dsw-alias-border-subtle,#e1e3e7))] [--tt-muted:var(--dsw-alias-label-secondary,#71717a)] [--tt-panel:var(--tockteam-shell-chrome,var(--dsw-alias-bg-base,#fff))] [--tt-selected:color-mix(in_srgb,var(--tt-text)_6%,var(--tt-panel))] [--tt-text:var(--dsw-alias-label-primary,#27272a)]"
        onCloseAutoFocus={props.onCloseAutoFocus}
        onOpenAutoFocus={props.onOpenAutoFocus}
        overlayClassName="z-[2147483646]"
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">Search Notes</DialogTitle>
        <div ref={searchInputContainer} className="flex min-w-0 items-center gap-3 px-4 text-[var(--tt-muted)] [&>svg]:size-[18px]">
          <Search aria-hidden="true" />
          <Input
            unstyled
            aria-activedescendant={matches[previewMatchIndex] === undefined ? undefined : `tocktutor-search-result-${String(matches.findIndex(match => match.path === matches[previewMatchIndex]?.path))}`}
            aria-controls="tocktutor-search-results"
            aria-expanded="true"
            aria-label="Search Notes Query"
            role="combobox"
            className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-[15px] font-medium text-[var(--tt-text)] outline-none placeholder:text-[var(--tt-muted)] [&::-webkit-search-cancel-button]:appearance-none"
            maxLength={1_000}
            onChange={event => { props.onSearchChange?.(event.target.value) }}
            onKeyDown={event => {
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault()
                props.onSearchActiveMove?.(event.key === 'ArrowDown' ? 1 : -1)
                return
              }
              if (event.key !== 'Enter') return
              event.preventDefault()
              const active = matches[previewMatchIndex]
              if (active !== undefined && props.onSelectSearchMatch !== undefined) {
                void selectSearchMatch(active, event.metaKey)
                return
              }
              if (snapshot.searchQuery.trim() !== '') props.onRunSearch?.()
            }}
            placeholder="Search notes..."
            type="search"
            value={snapshot.searchQuery}
          />
          {/* The portaled options need their own scroll lock inside the search modal. */}
          <Popover modal open={searchOptionsOpen} onOpenChange={setSearchOptionsOpen}>
              <PopoverTrigger asChild>
                <Button unstyled aria-label="Search Options" className="flex size-7 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-[var(--tt-muted)] hover:bg-[var(--tt-selected)] hover:text-[var(--tt-text)] data-[state=open]:bg-[var(--tt-selected)] data-[state=open]:text-[var(--tt-text)] [&_svg]:size-[15px]" type="button"><SlidersHorizontal aria-hidden="true" strokeWidth={1.75} /></Button>
              </PopoverTrigger>
              <PopoverContent
                unstyled
                align="end"
                aria-label="Search Options"
                className="tocktutor-icons z-[2147483647] box-border flex max-h-[var(--radix-popover-content-available-height)] w-[300px] flex-col gap-2 overflow-y-auto rounded-xl border border-[var(--dsw-alias-border-l1,#e1e3e7)] bg-[var(--dsw-alias-bg-layer-1,#fff)] p-2.5 text-sm text-[var(--dsw-alias-label-primary,#27272a)] shadow-xl outline-none"
                onCloseAutoFocus={event => {
                  if (searchCaret.current === null) return
                  event.preventDefault()
                  const caret = searchCaret.current
                  searchCaret.current = null
                  queueMicrotask(() => {
                    const input = searchInputContainer.current?.querySelector('input')
                    input?.focus()
                    input?.setSelectionRange(caret, caret)
                  })
                }}
                role="dialog"
                sideOffset={8}
              >
                <PopoverHeader className="gap-0.5 px-1.5 pt-0.5">
                  <PopoverTitle className="text-xs font-semibold">Search Filters</PopoverTitle>
                  <PopoverDescription className="m-0 text-xs text-[var(--dsw-alias-label-secondary,#71717a)]">Narrow local results before they are limited.</PopoverDescription>
                </PopoverHeader>
                <div className="grid gap-2 border-b border-[var(--dsw-alias-border-l1,#e1e3e7)] px-1.5 pb-2">
                  <Label unstyled className="flex items-center justify-between gap-2 text-xs font-medium">
                    Title Only
                    <Checkbox checked={snapshot.searchTitleOnly === true} onCheckedChange={checked => { props.onSearchFilters?.({ directory: snapshot.searchDirectory ?? '', modifiedFrom: snapshot.searchModifiedFrom ?? null, modifiedTo: snapshot.searchModifiedTo ?? null, titleOnly: checked === true }) }} />
                  </Label>
                  <Label unstyled className="grid gap-1 text-xs font-medium">
                    In Folder
                    <Input unstyled aria-label="Search in Folder" maxLength={1_000} onChange={event => { props.onSearchFilters?.({ directory: event.target.value, modifiedFrom: snapshot.searchModifiedFrom ?? null, modifiedTo: snapshot.searchModifiedTo ?? null, titleOnly: snapshot.searchTitleOnly ?? false }) }} placeholder="Vault root" value={snapshot.searchDirectory ?? ''} />
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Label unstyled className="grid gap-1 text-xs font-medium">Modified From<Input unstyled aria-label="Modified From" onChange={event => { const value = event.target.value === '' ? null : Date.parse(event.target.value); props.onSearchFilters?.({ directory: snapshot.searchDirectory ?? '', modifiedFrom: value === null || Number.isNaN(value) ? null : value, modifiedTo: snapshot.searchModifiedTo ?? null, titleOnly: snapshot.searchTitleOnly ?? false }) }} type="date" value={snapshot.searchModifiedFrom == null ? '' : new Date(snapshot.searchModifiedFrom).toISOString().slice(0, 10)} /></Label>
                    <Label unstyled className="grid gap-1 text-xs font-medium">Modified To<Input unstyled aria-label="Modified To" onChange={event => { const value = event.target.value === '' ? null : Date.parse(event.target.value) + 86_399_999; props.onSearchFilters?.({ directory: snapshot.searchDirectory ?? '', modifiedFrom: snapshot.searchModifiedFrom ?? null, modifiedTo: value === null || Number.isNaN(value) ? null : value, titleOnly: snapshot.searchTitleOnly ?? false }) }} type="date" value={snapshot.searchModifiedTo == null ? '' : new Date(snapshot.searchModifiedTo).toISOString().slice(0, 10)} /></Label>
                  </div>
                </div>
                {(snapshot.searchMode ?? 'query') === 'query' && <>
                  <PopoverHeader className="gap-0.5 px-1.5 pt-0.5">
                    <PopoverTitle className="text-xs font-semibold">Search Syntax</PopoverTitle>
                    <PopoverDescription className="m-0 text-xs text-[var(--dsw-alias-label-secondary,#71717a)]">Insert an operator at the cursor.</PopoverDescription>
                  </PopoverHeader>
                  <ul className="m-0 grid list-none gap-1 p-0">
                  {SEARCH_OPTIONS.map(option => (
                    <li key={option.label}>
                      <Button unstyled className="grid w-full cursor-pointer grid-cols-[76px_1fr] items-start gap-2 rounded-lg border-0 bg-transparent px-2.5 py-2 text-left hover:bg-[var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,0.05))] focus-visible:bg-[var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,0.05))] focus-visible:outline-none" onClick={() => { insertSearchOption(option.value) }} type="button">
                        <code className="font-mono text-xs font-semibold leading-4 text-[var(--dsw-alias-brand-primary,#533afd)]">{option.label}</code>
                        <span className="text-xs leading-4 text-[var(--dsw-alias-label-secondary,#71717a)]">{option.description}</span>
                      </Button>
                    </li>
                  ))}
                  </ul>
                </>}
              </PopoverContent>
            </Popover>
        </div>
        <header className="flex items-center justify-between gap-3 px-3 text-xs font-medium text-[var(--tt-muted)]">
          <div className="flex items-center gap-0.5">
            <ToggleGroup unstyled type="single" aria-label="Search Mode" className="flex items-center gap-0.5" value={snapshot.searchMode ?? 'query'} onValueChange={value => { if (value === 'query' || value === 'related') props.onSearchMode?.(value) }}>
              <ToggleGroupItem unstyled className="rounded-md border-0 bg-transparent px-2.5 py-1.5 hover:bg-[var(--tt-selected)] data-[state=on]:bg-[var(--tt-selected)] data-[state=on]:text-[var(--tt-text)]" value="query">Keyword</ToggleGroupItem>
              <ToggleGroupItem unstyled className="rounded-md border-0 bg-transparent px-2.5 py-1.5 hover:bg-[var(--tt-selected)] data-[state=on]:bg-[var(--tt-selected)] data-[state=on]:text-[var(--tt-text)]" value="related">Related</ToggleGroupItem>
            </ToggleGroup>
            <Button unstyled className="rounded-md border-0 bg-transparent px-2.5 py-1.5 hover:bg-[var(--tt-selected)] hover:text-[var(--tt-text)] disabled:opacity-40" disabled={snapshot.searchLoading === true || snapshot.searchQuery.trim() === ''} onClick={props.onRunSearch} type="button">{snapshot.searchLoading === true ? 'Searching…' : 'Search'}</Button>
          </div>
          <Alert unstyled aria-live="polite" className="text-xs font-normal text-[var(--tt-muted)]" role={snapshot.searchError === null || snapshot.searchError === undefined ? 'status' : 'alert'}>{snapshot.searchLoading === true ? 'Searching notes…' : snapshot.searchError ?? (snapshot.searchIntelligenceStatus !== null && snapshot.searchIntelligenceStatus !== undefined && snapshot.searchIntelligenceStatus !== 'applied' ? `AI Search ${snapshot.searchIntelligenceStatus}; showing local results.` : snapshot.searchQuery.trim() === '' ? `${String(resultCount)} recent note${resultCount === 1 ? '' : 's'}` : `${String(resultCount)} note${resultCount === 1 ? '' : 's'} · ${String(matches.length)} match${matches.length === 1 ? '' : 'es'}`)}{snapshot.searchIntelligenceProvider !== null && snapshot.searchIntelligenceProvider !== undefined && snapshot.searchIntelligenceModel !== null && snapshot.searchIntelligenceModel !== undefined ? ` · AI uses ${snapshot.searchIntelligenceProvider}/${snapshot.searchIntelligenceModel}` : ''}</Alert>
        </header>
        <NoteSearchAnswer answer={snapshot.searchAnswer} matches={matches} onCancel={() => { props.onCancelQuickAnswer?.() }} onRetry={() => { props.onRetryQuickAnswer?.() }} onSelect={match => { void selectSearchMatch(match) }} onStart={() => { props.onQuickAnswer?.() }} />
        <section className="grid min-h-0 grid-cols-[minmax(0,3fr)_minmax(260px,2fr)] max-sm:grid-cols-1" aria-label="Search Results">
          <div className="grid min-h-0 grid-rows-[36px_minmax(0,1fr)] px-3 pb-3">
            <div className="flex items-end px-2 pb-1 text-[11px] font-medium text-[var(--tt-muted)]">Results</div>
            <NoteSearchResultList
              canLoadMore={snapshot.searchCursor !== null}
              error={snapshot.searchError}
              loading={snapshot.searchLoading === true}
              matches={matches}
              onLoadMore={() => { props.onLoadMoreSearch?.() }}
              onPreview={choice => { props.onSearchActiveSet?.(choice) }}
              onSelect={selectSearchMatch}
              previewMatchIndex={previewMatchIndex}
              query={snapshot.searchQuery}
            />
          </div>
          <NoteSearchPreview
            error={snapshot.searchPreviewError}
            loading={snapshot.searchPreviewLoading === true}
            match={previewMatch}
            path={previewResultPath}
            preview={snapshot.searchPreview}
          />
        </section>
        <footer className="flex flex-wrap items-center gap-3 border-t border-[var(--tt-border)] px-3 text-[11px] text-[var(--tt-muted)]">
          <Button unstyled className="rounded-md border-0 bg-transparent px-2 py-1 hover:bg-[var(--tt-selected)] hover:text-[var(--tt-text)]" onClick={props.onCommands} type="button">Commands</Button>
          {matches.length > 0 ? <>
            <span className="ml-auto flex items-center gap-1.5"><kbd className="font-[inherit] text-[var(--tt-text)]">↑↓</kbd> Navigate</span>
            <span className="flex items-center gap-1.5"><kbd className="font-[inherit] text-[var(--tt-text)]">↵</kbd> Open</span>
            <span className="flex items-center gap-1.5"><kbd className="font-[inherit] text-[var(--tt-text)]">⌘↵</kbd> New Tab</span>
          </> : <span className="ml-auto flex items-center gap-1.5"><kbd className="font-[inherit] text-[var(--tt-text)]">↵</kbd> {snapshot.searchQuery.trim() === '' ? 'Open' : 'Search'}</span>}
          <span className="flex items-center gap-1.5"><kbd className="font-[inherit] text-[var(--tt-text)]">Esc</kbd> Dismiss</span>
        </footer>
      </DialogContent>
    </Dialog>
  )
}

type WorkbenchPaletteCommand = TockTutorPaletteCommand

function WorkbenchCommandPalette(props: {
  commands: readonly WorkbenchPaletteCommand[]
  canGoBack: boolean
  onCloseAutoFocus(event: Event): void
  onOpenAutoFocus(): void
  canGoForward: boolean
  canReopen: boolean
  editorEnabled: boolean
  onBack: (() => void) | undefined
  onClose(handoff?: boolean): void
  onEditorCommand: ((command: EditorCommandId) => void) | undefined
  onForward: (() => void) | undefined
  onNewNote: (() => void) | undefined
  onReopen: (() => void) | undefined
  onSearch: (() => void) | undefined
  onToggleFocus: (() => void) | undefined
  onOpenView(view: WorkbenchNavigationView): void
  canMergeRecovery: boolean
}): ReactNode {
  const editor = (command: EditorCommandId): (() => void) | undefined => props.onEditorCommand === undefined
    ? undefined
    : () => { props.onEditorCommand?.(command) }
  const commands: WorkbenchPaletteCommand[] = [
    ...props.commands,
    { handoff: true, label: 'New Note', run: props.onNewNote },
    { close: false, label: 'Search Notes', run: props.onSearch },
    { label: 'Toggle Focus Mode', run: props.onToggleFocus },
    { disabled: !props.canGoBack, label: 'Go Back', run: props.onBack },
    { disabled: !props.canGoForward, label: 'Go Forward', run: props.onForward },
    { disabled: !props.canReopen, label: 'Reopen Closed Note', run: props.onReopen },
    { disabled: !props.editorEnabled, label: 'Bold Text', run: editor('bold') },
    { disabled: !props.editorEnabled, label: 'Italic Text', run: editor('italic') },
    { disabled: !props.editorEnabled, label: 'Strikethrough Text', run: editor('strikethrough') },
    { disabled: !props.editorEnabled, label: 'Highlight Text', run: editor('highlight') },
    { disabled: !props.editorEnabled, label: 'Add Internal Link', run: editor('link') },
    { disabled: !props.editorEnabled, label: 'Insert Table', run: editor('insert-table') },
    { disabled: !props.editorEnabled, label: 'Insert Tip Callout', run: editor('callout-tip') },
    { disabled: !props.editorEnabled, label: 'Delete Current Line', run: editor('delete-line') },
    ...RIGHT_SIDEBAR_VIEWS.map(([view, label]) => ({ label, run: () => props.onOpenView(view) })),
    { label: 'Bookmarks', run: () => props.onOpenView('bookmarks') },
    ...WORKSPACE_VIEWS.map(([view, label]) => ({ label, run: () => props.onOpenView(view) })),
    { label: 'File Recovery', run: () => props.onOpenView('recovery') },
    { disabled: !props.canMergeRecovery, label: 'Merge Recovery', run: () => props.onOpenView('merge-recovery') },
  ]
  return <WorkbenchCommandPicker commands={commands} onClose={props.onClose} onCloseAutoFocus={props.onCloseAutoFocus} onOpenAutoFocus={props.onOpenAutoFocus} />
}

function WorkbenchCommandPicker(props: {
  commands: readonly WorkbenchPaletteCommand[]
  error?: string | null
  emptyMessage?: string
  resultsLabel?: string
  searchLabel?: string
  onClose(handoff?: boolean): void
  onCloseAutoFocus?(event: Event): void
  onOpenAutoFocus?(): void
  title?: string
}): ReactNode {
  const [query, setQuery] = useState('')
  const templates = props.title !== undefined
  const searchLabel = props.searchLabel ?? (templates ? 'Search Templates' : 'Search Commands')
  const commands = props.commands
  return (
    <Dialog open onOpenChange={open => { if (!open) props.onClose() }}>
      <DialogContent
        unstyled
        className="tocktutor-icons fixed top-[42%] left-1/2 -ml-[5px] z-[2147483647] grid h-[520px] max-h-[calc(100vh-48px)] w-[calc(100%-32px)] max-w-[640px] -translate-x-1/2 -translate-y-[42%] grid-rows-[60px_minmax(0,1fr)_32px] overflow-hidden rounded-[12px] border border-border bg-[var(--tt-panel)] text-[var(--tt-text)] shadow-xl outline-none [--tt-accent:var(--dsw-alias-brand-primary,#533afd)] [--tt-border:var(--dsw-alias-border-l1,var(--dsw-alias-border-subtle,#e1e3e7))] [--tt-muted:var(--dsw-alias-label-secondary,#71717a)] [--tt-panel:var(--tockteam-shell-chrome,var(--dsw-alias-bg-base,#fff))] [--tt-selected:color-mix(in_srgb,var(--tt-accent)_14%,var(--tt-panel))] [--tt-text:var(--dsw-alias-label-primary,#27272a)]"
        onCloseAutoFocus={props.onCloseAutoFocus}
        onOpenAutoFocus={props.onOpenAutoFocus}
        overlayClassName="z-[2147483646] !bg-transparent"
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">{props.title ?? 'Command Palette'}</DialogTitle>
        <Command unstyled className="contents" label={searchLabel}>
          <Label unstyled className="flex min-w-0 items-center gap-3 border-b border-[var(--tt-border)] px-4 text-[var(--tt-muted)] [&>svg]:size-[18px]">
            <Search aria-hidden="true" />
            <CommandInput
              unstyled
              aria-label={searchLabel}
              className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-[15px] font-medium text-[var(--tt-text)] outline-none placeholder:text-[var(--tt-muted)]"
              maxLength={200}
              onValueChange={setQuery}
              placeholder="Search"
              value={query}
            />
          </Label>
          <div className="min-h-0 px-3 pb-3">
            <section className="grid h-full min-h-0 grid-rows-[42px_minmax(0,1fr)]" aria-label="Command Results">
              <header className="flex items-end px-2 pb-1.5 text-[11px] font-medium text-[var(--tt-muted)]">{props.resultsLabel ?? (templates ? 'Templates' : 'Commands')}</header>
              <CommandList unstyled className="overflow-auto" label="Command Search Results">
                <CommandEmpty unstyled className="px-2.5 py-2 text-sm text-[var(--tt-muted)]">{props.emptyMessage ?? (templates ? 'No matching templates. Add a Markdown template to the configured templates folder.' : 'No matching commands.')}</CommandEmpty>
                <CommandGroup unstyled className="grid auto-rows-max gap-0">
                  {commands.toSorted((left, right) => left.label.localeCompare(right.label)).map(command => (
                    <CommandItem
                      unstyled
                      className="box-border h-7 cursor-default rounded-md border-0 bg-transparent px-2.5 py-1 text-left text-sm text-[var(--tt-text)] outline-none hover:bg-[var(--tt-selected)] data-[selected=true]:bg-[var(--tt-selected)] data-[disabled=true]:opacity-40"
                      disabled={command.disabled === true || command.run === undefined}
                      key={command.label}
                      onSelect={() => {
                        if (command.disabled === true || command.run === undefined) return
                        if (command.close !== false) props.onClose(command.handoff === true)
                        command.run()
                      }}
                      value={command.label}
                    >{command.label}</CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </section>
          </div>
          <footer className="flex items-center justify-center gap-3 px-3 text-xs text-[var(--tt-muted)]">
            {props.error && <span className="text-destructive" role="alert">{props.error}</span>}
            <span className="flex items-center gap-1"><kbd aria-label="Up and Down Arrows" className="font-[inherit] font-semibold">↑↓</kbd> to navigate</span>
            <span className="flex items-center gap-1"><kbd aria-label="Enter" className="font-[inherit] font-semibold">↵</kbd> to use</span>
            <span className="flex items-center gap-1"><kbd aria-label="Escape" className="font-[inherit] font-semibold">esc</kbd> to dismiss</span>
          </footer>
        </Command>
      </DialogContent>
    </Dialog>
  )
}

function fileName(path: string): string {
  return path.split('/').at(-1) ?? path
}

function noteTitle(path: string | null): string {
  return path === null ? 'TockTutor' : fileName(path).replace(/\.(?:base|canvas|markdown|md)$/iu, '')
}

function bookmarkIds(bookmarks: readonly TockTutorBookmark[]): Set<string> {
  const ids = new Set<string>()
  for (const bookmark of bookmarks) {
    ids.add(bookmark.id)
    if (bookmark.kind === 'group') for (const child of bookmark.children) ids.add(child.id)
  }
  return ids
}

function bookmarkPath(bookmark: TockTutorBookmark): string | null {
  return 'path' in bookmark ? bookmark.path : null
}

function hasNoteBookmark(bookmarks: readonly TockTutorBookmark[], path: string): boolean {
  return bookmarks.some(bookmark => bookmark.kind === 'group'
    ? bookmark.children.some(child => bookmarkPath(child) === path && child.kind === 'note')
    : bookmark.kind === 'note' && bookmark.path === path)
}

function noteBookmarksForPath(bookmarks: readonly TockTutorBookmark[], path: string | null): TockTutorBookmark[] {
  if (path === null) return []
  const matches: TockTutorBookmark[] = []
  for (const bookmark of bookmarks) {
    if (bookmark.kind === 'group') {
      matches.push(...bookmark.children.filter(child => child.kind === 'note' && child.path === path))
    } else if (bookmark.kind === 'note' && bookmark.path === path) {
      matches.push(bookmark)
    }
  }
  return matches
}

function bookmarkGroups(bookmarks: readonly TockTutorBookmark[]): TockTutorBookmark[] {
  return bookmarks.filter(bookmark => bookmark.kind === 'group')
}

function searchProvenanceLabel(provenance: NonNullable<VaultSearchMatch['provenance']>): string {
  return provenance === 'frontmatter' ? 'Frontmatter' : `${provenance.slice(0, 1).toUpperCase()}${provenance.slice(1)}`
}

function TreeEntries(props: {
  entries: readonly VaultTreeEntry[]
  menuPath?: string | undefined
  onContextMenu?: ((path: string, anchor: NoteMenuAnchor) => void) | undefined
  onFolderContextMenu?: ((folder: string, anchor: NoteMenuAnchor) => void) | undefined
  onPreviewAttachment?: ((path: string, trigger: HTMLButtonElement) => void) | undefined
  onSelect(path: string): void
  path: string | null
  prefix?: string
  revealPath: string | null | undefined
}): ReactNode {
  const prefix = props.prefix ?? ''
  const children = props.entries
    .filter(entry => entry.path.startsWith(prefix)
      && !entry.path.slice(prefix.length).includes('/')
      && (entry.kind === 'directory' || entry.kind === 'document' || entry.kind === 'attachment'))
    .toSorted((left, right) => {
      if ((left.kind === 'directory') !== (right.kind === 'directory')) return left.kind === 'directory' ? -1 : 1
      return left.path.localeCompare(right.path, undefined, { sensitivity: 'base' })
    })
  return children.map(entry => entry.kind === 'directory' ? (
    <li className="tocktutor-tree-directory" key={entry.path}>
      <details className="group/folder" data-tree-directory={entry.path} open>
        <summary className="tocktutor-tree-row grid min-h-7 w-full cursor-pointer list-none grid-cols-[12px_minmax(0,1fr)] items-center gap-[7px] rounded bg-transparent px-[5px] py-1 text-left text-[13px] font-medium text-inherit hover:bg-[var(--tt-selected)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--tt-accent)] [&::-webkit-details-marker]:hidden [&>svg]:size-3 group-open/folder:[&>svg]:rotate-90" title={entry.path}
          onContextMenu={event => { if (!props.onFolderContextMenu) return; event.preventDefault(); props.onFolderContextMenu(entry.path, { x: event.clientX, y: event.clientY, row: event.currentTarget }) }}
          onKeyDown={event => { if (!props.onFolderContextMenu || !(event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) return; event.preventDefault(); const box = event.currentTarget.getBoundingClientRect(); props.onFolderContextMenu(entry.path, { x: box.left, y: box.bottom, row: event.currentTarget }) }} tabIndex={0}>
          <WorkbenchGlyph kind="collapse" />
          <span className="truncate">{fileName(entry.path)}</span>
        </summary>
        <ul className="my-0 mr-0 ml-[11px] list-none border-l border-[var(--tt-icon)] py-0 pr-0 pl-1">
          <TreeEntries entries={props.entries} menuPath={props.menuPath} onContextMenu={props.onContextMenu} onFolderContextMenu={props.onFolderContextMenu} onPreviewAttachment={props.onPreviewAttachment} onSelect={props.onSelect} path={props.path} prefix={`${entry.path}/`} revealPath={props.revealPath} />
        </ul>
      </details>
    </li>
  ) : (
    <li key={entry.path} className="group/note relative [--tt-row-fill:var(--tt-selected)] data-[active=true]:[--tt-row-fill:light-dark(var(--tt-selected),color-mix(in_srgb,var(--tt-selected)_75%,var(--tt-panel)))]" data-active={entry.path === props.path} data-menu-open={props.menuPath === entry.path}>
      <Button unstyled
        aria-current={entry.path === props.path ? 'page' : undefined}
        aria-label={entry.path}
        data-tree-path={entry.path}
        data-tree-kind={entry.kind}
        disabled={entry.kind === 'attachment' && !props.onPreviewAttachment}
        className="tocktutor-tree-row grid min-h-7 w-full grid-cols-[12px_minmax(0,1fr)_auto] items-center gap-[7px] rounded border-0 bg-transparent px-[5px] py-1 text-left text-[13px] font-medium text-inherit group-hover/note:bg-[var(--tt-row-fill)] group-focus-within/note:bg-[var(--tt-row-fill)] group-data-[menu-open=true]/note:bg-[var(--tt-row-fill)] aria-[current=page]:bg-[var(--tt-row-fill)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--tt-accent)]"
        onClick={event => {
          if (event.ctrlKey) return
          if (entry.kind === 'attachment') props.onPreviewAttachment?.(entry.path, event.currentTarget)
          else props.onSelect(entry.path)
        }}
        onContextMenu={event => {
          if (entry.kind === 'attachment' || !props.onContextMenu) return
          event.preventDefault(); event.stopPropagation()
          props.onContextMenu(entry.path, { x: event.clientX, y: event.clientY, row: event.currentTarget })
        }}
        onKeyDown={event => {
          if (entry.kind === 'attachment' || !props.onContextMenu || !(event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) return
          event.preventDefault(); event.stopPropagation()
          const box = event.currentTarget.getBoundingClientRect()
          props.onContextMenu(entry.path, { x: box.left, y: box.bottom, row: event.currentTarget })
        }}
        title={entry.path}
        type="button"
      >
        {entry.kind === 'attachment' ? <Paperclip aria-hidden="true" className="!size-3 text-muted-foreground" /> : <span className="tocktutor-tree-indent w-3" />}
        <span className="truncate">{entry.kind === 'attachment' ? fileName(entry.path) : noteTitle(entry.path)}</span>
        {(entry.kind === 'attachment' || /\.(?:base|canvas)$/iu.test(entry.path)) && <span aria-hidden="true" className="text-[10px] font-medium tracking-wide text-[var(--tt-muted)]">{entry.path.split('.').at(-1)?.toUpperCase()}</span>}
      </Button>
      {entry.kind === 'document' && props.onContextMenu && <Button unstyled type="button"
        aria-label={`Note Actions for ${entry.path}`} aria-haspopup="menu" aria-expanded={props.menuPath === entry.path}
        title="Note Actions"
        className="tocktutor-tree-menu pointer-events-none absolute top-1/2 right-0.5 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md border-[3px] border-solid border-transparent bg-[var(--tt-row-fill)] bg-clip-padding p-0 hover:bg-[color-mix(in_srgb,var(--tt-text)_8%,var(--tt-row-fill))] focus-visible:bg-[color-mix(in_srgb,var(--tt-text)_8%,var(--tt-row-fill))] text-inherit opacity-0 group-hover/note:pointer-events-auto group-hover/note:opacity-100 group-focus-within/note:pointer-events-auto group-focus-within/note:opacity-100 group-data-[menu-open=true]/note:pointer-events-auto group-data-[menu-open=true]/note:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--tt-accent)] [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100"
        onClick={event => {
          event.stopPropagation()
          const box = event.currentTarget.getBoundingClientRect()
          props.onContextMenu?.(entry.path, { x: box.left, y: box.bottom, row: event.currentTarget })
        }}
      ><WorkbenchGlyph kind="more" /></Button>}
    </li>
  ))
}

const NOTE_SUBMENU_CLASS = "tocktutor-icons z-[1002] min-w-[196px] rounded-[8px] border border-[var(--dsw-alias-border-l2,CanvasText)] bg-[var(--tockteam-shell-chrome,var(--tt-panel))] p-1.5 text-[var(--dsw-alias-label-primary,#27272a)] shadow-xl [--tt-panel:var(--dsw-alias-bg-layer-1,#fff)] [font:14px/1.45_ui-sans-serif,-apple-system,BlinkMacSystemFont,'Segoe_UI',sans-serif] [&_[data-slot=dropdown-menu-item]]:h-[25px] [&_[data-slot=dropdown-menu-item]]:min-h-0 [&_[data-slot=dropdown-menu-item]]:py-0 [&_[data-slot=dropdown-menu-item]]:leading-[17px] [&_[data-slot=dropdown-menu-item]>svg]:size-4"

const NOTE_ACTION_CLASS = "h-[25px] min-h-0 w-full gap-2 rounded-[5px] px-2 py-0 text-[13px] leading-[17px] text-inherit focus:bg-[var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,0.05))] focus:text-inherit data-[highlighted]:bg-[var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,0.05))] data-[highlighted]:text-inherit [&>svg]:size-4 [&>svg]:shrink-0 [&>span]:min-w-0 [&>span]:flex-1 [&>span]:truncate"

function NoteFindReplaceStrip(props: {
  mode: 'find' | 'replace'
  onClose(): void
  onQueryChange(query: string): void
  onRequest(action: EditorSearchAction, replacement?: string): void
  onReplacementChange(replacement: string): void
  query: string
  replacement: string
  state: EditorSearchState
  transitionNotice?: string
}): ReactNode {
  const findInputRef = useRef<HTMLInputElement>(null)
  useEffect(() => { findInputRef.current?.focus() }, [props.mode])
  const cappedSuffix = props.state.truncated ? '+' : ''
  const count = props.state.current === null
    ? props.state.total === 0 ? (props.query === '' ? 'Type to find' : 'No matches') : `${String(props.state.total)}${cappedSuffix} matches`
    : `${String(props.state.current + 1)} / ${String(props.state.total)}${cappedSuffix}`
  return (
    <div aria-label={props.mode === 'replace' ? 'Find and Replace in Note' : 'Find in Note'} className="tocktutor-find-strip grid min-h-10 grid-cols-[minmax(120px,1fr)_auto_auto_minmax(0,auto)_auto] items-center gap-1.5 border-b border-[var(--tt-border)] bg-[var(--tt-panel)] px-2.5 py-1.5 text-xs" role="search">
      <Input
        aria-label="Find in Note"
        autoFocus
        className="h-7 min-w-0 rounded-[5px] border-[var(--tt-border)] bg-transparent px-2 text-xs"
        maxLength={MAX_EDITOR_SEARCH_QUERY_LENGTH + 1}
        onChange={event => { props.onQueryChange(event.currentTarget.value) }}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            props.onClose()
          } else if (event.key === 'Enter') {
            event.preventDefault()
            props.onRequest(event.shiftKey ? 'previous' : 'next')
          }
        }}
        placeholder="Find in note…"
        ref={findInputRef}
        type="search"
        value={props.query}
      />
      <output aria-live="polite" className={`min-w-[4.5rem] text-center tabular-nums ${props.state.error === undefined && props.transitionNotice === undefined ? 'text-[var(--tt-muted)]' : 'text-[var(--dsw-alias-state-error-primary)]'}`} role={props.state.error === undefined && props.transitionNotice === undefined ? 'status' : 'alert'}>{props.transitionNotice ?? props.state.error ?? count}</output>
      <div className="flex items-center gap-0.5">
        <Button aria-label="Previous Match" className="size-7" disabled={props.state.total === 0} onClick={() => { props.onRequest('previous') }} size="icon-xs" type="button" variant="ghost"><ChevronLeft aria-hidden="true" /></Button>
        <Button aria-label="Next Match" className="size-7" disabled={props.state.total === 0} onClick={() => { props.onRequest('next') }} size="icon-xs" type="button" variant="ghost"><ChevronRight aria-hidden="true" /></Button>
      </div>
      {props.mode === 'replace' ? (
        <div className="flex min-w-0 items-center gap-1.5">
          <Input
            aria-label="Replace in Note"
            className="h-7 min-w-24 rounded-[5px] border-[var(--tt-border)] bg-transparent px-2 text-xs"
            maxLength={100_000}
            onChange={event => { props.onReplacementChange(event.currentTarget.value) }}
            onKeyDown={event => {
              if (event.key === 'Escape') {
                event.preventDefault()
                event.stopPropagation()
                props.onClose()
              } else if (event.key === 'Enter') {
                event.preventDefault()
                props.onRequest('replace', props.replacement)
              }
            }}
            placeholder="Replace with…"
            value={props.replacement}
          />
          <Button className="h-7 px-2 text-xs" disabled={props.state.total === 0} onClick={() => { props.onRequest('replace', props.replacement) }} type="button" variant="outline">Replace</Button>
          <Button className="h-7 px-2 text-xs" disabled={props.state.total === 0} onClick={() => { props.onRequest('replace-all', props.replacement) }} type="button" variant="outline">Replace All</Button>
        </div>
      ) : <span />}
      <Button aria-label="Exit Find" className="size-7" onClick={props.onClose} size="icon-xs" type="button" variant="ghost"><X aria-hidden="true" /></Button>
    </div>
  )
}

function snapshotPalette(snapshot: WorkbenchRouteSnapshot): 'notes' | 'commands' | null {
  if (snapshot.searchOpen && snapshot.searchPresentation !== 'sidebar') return 'notes'
  return snapshot.commandPaletteOpen === true ? 'commands' : null
}

function boundPaneProps(props: TockTutorRouteViewProps, id: string): TockTutorRouteViewProps {
  const controller = props.paneController!
  const snapshot = controller.getPaneSnapshot(id)
  const lifetime = controller.paneLifetimeFor(id)
  const bound = { ...props, snapshot, onSetProperty: controller.bindPropertyActions(id).set, nativeNoteActions: id === props.snapshot.focusedPaneId ? props.nativeNoteActions ?? null : null }
  // Delayed editor/menu callbacks may act only for the exact focused view that rendered them.
  const owns = (): boolean => {
    const current = controller.getSnapshot()
    return controller.paneLifetimeFor(id) === lifetime && current.focusedPaneId === id && current.path === snapshot.path && snapshot.vault !== null && sameVault(current.vault, snapshot.vault)
  }
  for (const name of ['onMode', 'onSelectionChange', 'onToggleTask', 'onRenameTitle', 'onMoveNote', 'onPrepareNoteMerge', 'onAddBookmark', 'onEditBookmark', 'onRemoveBookmark', 'onRevealFile', 'onAttachFiles', 'onUploadImage', 'onCanvasChange', 'onOpenInternalLink', 'onTrashCurrent', 'onLoadRelationships', 'onOpenRecovery'] as const) {
    const callback = props[name]
    if (callback) Object.assign(bound, { [name]: (...args: never[]) => owns() ? (callback as (...args: never[]) => unknown)(...args) : false })
  }
  const ownsBase = (): boolean => controller.paneLifetimeFor(id) === lifetime && snapshot.path !== null
    && snapshot.documentKind === 'base' && controller.getPaneSnapshot(id).path === snapshot.path
    && snapshot.vault !== null && sameVault(controller.getSnapshot().vault, snapshot.vault)
  if (props.onBaseSourceChange) bound.onBaseSourceChange = (previous, next) => owns() ? props.onBaseSourceChange!(previous, next) : Promise.resolve(false)
  if (props.onBaseEdit) bound.onBaseEdit = request => ownsBase() ? props.onBaseEdit!(request, snapshot.path!) : false
  if (props.onBaseRetry) bound.onBaseRetry = () => { if (ownsBase()) props.onBaseRetry!(snapshot.path!) }
  const navigateHistory = (direction: 'goBack' | 'goForward'): void => {
    void controller.focusPane(id, undefined, () => controller.paneLifetimeFor(id) === lifetime).then(focused => {
      if (focused && controller.paneLifetimeFor(id) === lifetime) void controller[direction]()
    })
  }
  return { ...bound, onNewTab: () => { if (owns()) controller.newTab(id) }, onBack: () => navigateHistory('goBack'), onForward: () => navigateHistory('goForward'), onEdit: controller.bindPaneEdit(id), onSplitPane: (owner, axis) => { if (owns()) void controller.splitPane(owner, axis) } }
}

/** Semantic, authority-free view for the route state machine. */
export function TockTutorRouteView(props: TockTutorRouteViewProps): ReactNode {
  const { snapshot } = props
  const active = props.active !== false
  const liveCommandRef = useRef<((command: EditorCommandId) => boolean) | null>(null)
  const livePaletteRef = useRef<MarkdownPaletteActions | null>(null)
  const liveInsertTextRef = useRef<((text: string) => boolean) | null>(null)
  const sourceEditorViewRef = useRef<unknown | null>(null)
  const sourceCursorCommandRef = useRef<((direction: SourceEditorCursorDirection) => boolean) | null>(null)
  const sourceReplacementRef = useRef<MarkdownPaletteActions['captureReplacement'] | null>(null)
  const attachmentPreviewOpener = useRef<HTMLElement | null>(null)
  const [attachmentPreviewFromFiles, setAttachmentPreviewFromFiles] = useState(false)
  useEffect(() => {
    if (snapshot.attachmentPreviewPath == null && snapshot.attachmentPreview == null) {
      attachmentPreviewOpener.current = null
      setAttachmentPreviewFromFiles(false)
    }
  }, [snapshot.attachmentPreviewPath, snapshot.attachmentPreview])
  const previewFromFiles = (path: string, trigger: HTMLButtonElement): void => {
    attachmentPreviewOpener.current = trigger
    setAttachmentPreviewFromFiles(true)
    if (props.onPreviewAttachment) props.onPreviewAttachment(path)
    else void props.paneController?.previewAttachment(path)
  }
  const focusedEditorActions = useRef<PaneEditorActions | null>(null)
  const runEditorCommand = (command: EditorCommandId): void => {
    if (props.paneController && !props.paneOnly) focusedEditorActions.current?.command(command)
    else if (snapshot.mode === 'live-preview') liveCommandRef.current?.(command)
    else props.onEditorCommand?.(command)
  }
  const ownerLifetime = props.paneController?.paneLifetimeFor(snapshot.focusedPaneId)
  const previewLabel = snapshot.documentKind === 'canvas'
    ? 'Canvas'
    : snapshot.documentKind === 'base' ? 'Base' : 'Reading'
  const sourceLabel = snapshot.documentKind === 'canvas'
    ? 'Canvas Source'
    : snapshot.documentKind === 'base' ? 'Base Source' : 'Markdown Source'
  const backlinkCount = snapshot.links?.backlinkDetails.length ?? 0
  const backlinkLabel = `${String(backlinkCount)} backlink${backlinkCount === 1 ? '' : 's'}`
  const documents = snapshot.entries.filter(entry => entry.kind === 'document' && supportedDocument(entry.path))
  const focusedPane = snapshot.panes.find(pane => pane.id === snapshot.focusedPaneId)
  const propertyActions = props.paneController?.bindPropertyActions(snapshot.focusedPaneId)
  const baseFile = useMemo(() => {
    if (snapshot.documentKind !== 'base' || snapshot.path === null) return undefined
    const entry = snapshot.entries.find(entry => entry.path === snapshot.path && entry.kind === 'document')
    return { relativePath: snapshot.path, ...(entry?.kind === 'document' ? { createdAt: entry.createdAt, modifiedAt: entry.modifiedAt, sizeBytes: entry.size } : {}) }
  }, [snapshot.documentKind, snapshot.path, snapshot.entries])
  const visibleTreeEntries = snapshot.entries.filter(entry => entry.kind === 'directory' || entry.kind === 'attachment'
    || (entry.kind === 'document' && supportedDocument(entry.path)))
  const propertyPanes = snapshot.panes.filter(pane => pane.linkedView?.kind === 'properties')
  const propertyPaneId = snapshot.propertiesPaneId ?? propertyPanes.at(-1)?.id
  const [localPanel, setLocalPanel] = useState<'assistant' | 'file-properties' | WorkbenchUtilityView | null>()
  const panel = props.panePanel === undefined ? localPanel === undefined ? propertyPaneId ? 'file-properties' : null : localPanel : props.panePanel
  const lastSidebarView = useRef<RightSidebarView>()
  const setPanel = (value: typeof panel | ((current: typeof panel) => typeof panel)): void => {
    const next = typeof value === 'function' ? value(panel) : value
    const sidebar = RIGHT_SIDEBAR_VIEWS.find(([view]) => view === next)?.[0]
    if (sidebar !== undefined) lastSidebarView.current = sidebar
    if (props.onPanePanel) props.onPanePanel(next)
    else setLocalPanel(next)
  }
  const currentSidebarView = RIGHT_SIDEBAR_VIEWS.find(([view]) => view === panel)?.[0]
  const rightSidebarOpen = currentSidebarView !== undefined
  const sidebarView = currentSidebarView ?? 'assistant'
  const openProperties = (): void => {
    setPanel('file-properties')
    if (!propertyPaneId && props.paneController) void props.paneController.openLinkedView(snapshot.focusedPaneId, 'properties')
  }
  const [supportPage, setSupportPage] = useState<TockTutorSupportPage | null>(null)
  const [noteAction, setNoteAction] = useState<'move' | 'rename' | 'property' | null>(null)
  const [creationKind, setCreationKind] = useState<'folder' | 'canvas' | 'note-right' | 'note-current' | null>(null)
  const [templateOpen, setTemplateOpen] = useState<string | null>(null)
  const templateIdentity = JSON.stringify([snapshot.vault, snapshot.focusedPaneId, snapshot.path, ownerLifetime, snapshot.mode])
  const [listPropertyOpen, setListPropertyOpen] = useState<{ name: 'tags' | 'aliases'; owner: string } | null>(null)
  const listProperties = useMemo(() => parseFrontmatterProperties(snapshot.source), [snapshot.source])
  const listPropertyFor = (name: 'tags' | 'aliases') => listProperties.find(property => property.key.toLocaleLowerCase() === name)
  const canEditList = (name: 'tags' | 'aliases'): boolean => {
    const property = listPropertyFor(name)
    return property === undefined || property.type !== 'mixed' && (Array.isArray(property.value) || typeof property.value === 'string' || property.value === null)
  }
  const listProperty = listPropertyOpen && listPropertyFor(listPropertyOpen.name)
  const listValues = Array.isArray(listProperty?.value) ? listProperty.value : typeof listProperty?.value === 'string' && listProperty.value !== '' ? [listProperty.value] : []
  const [embedPicker, setEmbedPicker] = useState<{ owner: string; source: string; insert(markdown: string): boolean } | null>(null)
  const [embedError, setEmbedError] = useState<string | null>(null)
  const [headingBookmark, setHeadingBookmark] = useState<{ owner: string; source: string; heading: MarkdownPaletteHeading } | null>(null)
  const [clearProperties, setClearProperties] = useState<{ owner: string; source: string; next: string | null; replace(source: string): boolean; error: string | null } | null>(null)
  const [blockBookmark, setBlockBookmark] = useState<{ owner: string; source: string; block: MarkdownPaletteBlock; replace(source: string): boolean } | null>(null)
  const [attachmentDownload, setAttachmentDownload] = useState<ReturnType<WorkbenchRouteController['captureAttachmentDownload']>>(null)
  const [attachmentDownloadError, setAttachmentDownloadError] = useState<string | null>(null)
  useEffect(() => { setClearProperties(null); setBlockBookmark(null) }, [templateIdentity, snapshot.source])
  useEffect(() => { setListPropertyOpen(null); setEmbedPicker(null); setEmbedError(null); setHeadingBookmark(null) }, [templateIdentity])
  const [templatePending, setTemplatePending] = useState(false)
  const [templateError, setTemplateError] = useState<string | null>(null)
  const [vaultDialogRequest, setVaultDialogRequest] = useState(0)
  const [bookmarkBatch, setBookmarkBatch] = useState<{ kind: 'bookmark-tabs' | 'bookmark-search'; vault: VaultReference; query: string; tabs: string } | null>(null)
  const bookmarkTabSignature = JSON.stringify([...new Set(snapshot.panes.filter(pane => !pane.linkedView).flatMap(pane => pane.tabs.flatMap(tab => tab.path === null ? [] : [tab.path])))])
  const [bookmarkDialog, setBookmarkDialog] = useState<{ mode: 'create' } | { id: string; mode: 'edit' } | null>(null)
  const [sidebarMenu, setSidebarMenu] = useState<{ target: NoteTarget; anchor: NoteMenuAnchor } | null>(null)
  const [folderMenu, setFolderMenu] = useState<{ folder: string; anchor: NoteMenuAnchor } | null>(null)
  const [sidebarDialog, setSidebarDialog] = useState<{ target: NoteTarget; action: 'rename' | 'move' | 'bookmark' | 'merge' } | null>(null)
  const [mergeOpen, setMergeOpen] = useState(false)
  const [mergeRecoveryOpen, setMergeRecoveryOpen] = useState(false)
  const recoveryOpener = useRef<HTMLElement | null>(null)
  const workspaceTriggerRef = useRef<HTMLButtonElement>(null)
  const recoveryActive = useRef(props.active !== false)
  useLayoutEffect(() => {
    recoveryActive.current = props.active !== false
    return () => { recoveryActive.current = false; recoveryOpener.current = null }
  }, [props.active])
  const [revealPath, setRevealPath] = useState<string | null>(null)
  const [paletteView, setPaletteView] = useState<'commands' | 'notes' | null>(null)
  const [leftSidebarView, setLeftSidebarView] = useState<'files' | 'search' | 'bookmarks'>('search')
  const showSidebarSearch = leftSidebarView === 'search' && snapshot.searchOpen && snapshot.searchPresentation === 'sidebar'
  const showSidebarBookmarks = leftSidebarView === 'bookmarks'
  const visiblePalette = paletteView ?? snapshotPalette(snapshot)
  const [assistantPanelWidth, setAssistantPanelWidth] = useState(DEFAULT_ASSISTANT_PANEL_WIDTH)
  const [baseView, setBaseView] = useState<string | null>(null)
  const [baseNoteOpen, setBaseNoteOpen] = useState(false)
  const [baseSearches, setBaseSearches] = useState<Record<string, string>>({})
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH)
  const [compactWindow, setCompactWindow] = useState(false)
  const openNavigation = (view: WorkbenchNavigationView): void => {
    if (view === 'bookmarks') { setSidebarOpen(true); setLeftSidebarView('bookmarks'); return }
    if (view === 'merge-recovery') {
      if (props.onListMergeRecovery && props.onRecoverNoteMerge && snapshot.vault) setMergeRecoveryOpen(true)
      return
    }
    if (view === 'file-properties') { openProperties(); return }
    if (view === 'recovery') {
      recoveryOpener.current = visiblePalette !== null ? paletteOpener.current : workspaceTriggerRef.current
      props.onOpenRecovery?.()
      return
    }
    setPanel(view)
    if (view === 'graph') props.onLoadGraph?.(snapshot.graphMode ?? 'global')
    if (view === 'properties' || view === 'tags') props.onLoadFacets?.()
    if (view === 'backlinks' || view === 'outgoing-links') props.onLoadRelationships?.()
  }
  useEffect(() => {
    const query = window.matchMedia?.('(max-width: 760px)')
    if (!query || props.paneOnly) return
    const update = (): void => { setCompactWindow(query.matches) }
    update()
    query.addEventListener('change', update)
    return () => { query.removeEventListener('change', update) }
  }, [props.paneOnly])
  const [noteSearchMode, setNoteSearchMode] = useState<'find' | 'replace' | null>(null)
  const [noteSearchQuery, setNoteSearchQuery] = useState('')
  const [noteSearchReplacement, setNoteSearchReplacement] = useState('')
  const [noteSearchState, setNoteSearchState] = useState<EditorSearchState>({ current: null, query: '', total: 0 })
  type OwnedSearchRequest = { request: EditorSearchRequest; owner: string; query: string; mode: RouteEditorMode; source: string }
  const [noteSearchRequest, setNoteSearchRequest] = useState<OwnedSearchRequest | null>(null)
  const [noteSearchTransition, setNoteSearchTransition] = useState<string | undefined>(undefined)
  const treeRef = useRef<HTMLElement>(null)
  const noteSearchOwner = JSON.stringify([snapshot.vault, snapshot.focusedPaneId, snapshot.path])
  const noteSearchOwnerRef = useRef(noteSearchOwner)
  const noteSearchContextRef = useRef({ owner: noteSearchOwner, mode: snapshot.mode, query: noteSearchQuery, source: snapshot.source })
  useLayoutEffect(() => {
    noteSearchContextRef.current = { owner: noteSearchOwner, mode: snapshot.mode, query: noteSearchQuery, source: snapshot.source }
  }, [noteSearchOwner, snapshot.mode, noteSearchQuery, snapshot.source])
  const consumedNoteSearchIdRef = useRef<number | null>(null)
  const noteSearchRequestIdRef = useRef(0)
  const pendingNoteSearchRequestRef = useRef<OwnedSearchRequest | null>(null)
  const lastEditingModeRef = useRef<RouteEditorMode>(snapshot.mode === 'source'
    ? 'source'
    : snapshot.mode === 'live-preview'
      ? 'live-preview'
      : snapshot.settings?.defaultEditingMode === 'source' ? 'source' : 'live-preview')
  const toggleReadingView = (): void => { props.onMode(snapshot.mode === 'reading' ? lastEditingModeRef.current : 'reading') }
  const activeBookmarks = noteBookmarksForPath(snapshot.bookmarks ?? [], snapshot.path)
  const bookmarkGroupOptions = bookmarkGroups(snapshot.bookmarks ?? [])
  const openBookmark = (id: string): void => {
    const bookmark = getBookmark(snapshot.bookmarks ?? [], id)
    if (bookmark?.kind === 'link') {
      if (props.onOpenExternalUrl) {
        props.onOpenExternalUrl(bookmark.url)
        setPanel('web')
      }
    } else props.onOpenBookmark?.(id)
  }
  const bookmarkActionLabel = activeBookmarks.length > 0 ? 'Edit Bookmark…' : 'Bookmark Note…'
  const nativeNoteActionAvailable = props.nativeNoteActions != null
    && !props.nativeNoteActions.disabled
    && snapshot.path !== null
    && snapshot.vault !== null
    && props.nativeNoteActions.activePath === snapshot.path
    && sameVault(props.nativeNoteActions.vault, snapshot.vault)
  const sidebarAction = (action: SidebarNoteAction): void => {
    const target = sidebarMenu?.target, controller = props.paneController
    setSidebarMenu(null)
    if (!target || !controller?.noteTargetCurrent(target)) return
    if (action === 'rename' || action === 'move' || action === 'bookmark' || action === 'merge') setSidebarDialog({ target, action })
    else if (action === 'tab' || action === 'right') void controller.openSidebarNote(target, action)
    else if (action === 'duplicate') void controller.duplicateNote(target)
    else if (action === 'trash') void controller.trashNote(target)
    else if (action === 'recovery') {
      recoveryOpener.current = sidebarMenu?.anchor.row ?? null
      void controller.openNoteRecovery(target)
    }
    else if (action === 'copy-relative') void globalThis.navigator?.clipboard?.writeText(target.path).catch(() => {})
    else props.nativeNoteActions?.runTarget?.(action, target)
  }
  useEffect(() => {
    if (sidebarMenu && !props.paneController?.noteTargetCurrent(sidebarMenu.target)) setSidebarMenu(null)
    if (sidebarDialog && !props.paneController?.noteTargetCurrent(sidebarDialog.target)) setSidebarDialog(null)
  }, [snapshot, sidebarMenu, sidebarDialog, props.paneController])
  const noteSearchAvailable = snapshot.documentKind === 'markdown' && snapshot.path !== null
  const openNoteSearch = (mode: 'find' | 'replace'): void => {
    if (!noteSearchAvailable) return
    setNoteSearchMode(mode)
    setNoteSearchTransition(undefined)
  }
  const captureInsertion = (block = false): ((markdown: string) => boolean) | null => {
    if (props.paneController && !props.paneOnly) return focusedEditorActions.current?.captureInsertion(block) ?? null
    const ownsSource = (): boolean => {
      const current = props.paneController?.getSnapshot()
      return ownsPaletteContext() && (!current || current.mode === snapshot.mode && current.source === snapshot.source && (current.localEditRevision ?? 0) === (snapshot.localEditRevision ?? 0))
    }
    if (snapshot.mode === 'live-preview') {
      const insert = livePaletteRef.current?.captureInsertion(block)
      return insert ? markdown => ownsSource() && insert(markdown) : null
    }
    const view = sourceEditorViewRef.current as EditorView | null
    if (snapshot.mode !== 'source' || !view || view.state.readOnly) return null
    const { doc, selection } = view.state
    return markdown => {
      if (!ownsSource() || sourceEditorViewRef.current !== view || !view.state.doc.eq(doc) || !view.state.selection.eq(selection)) return false
      const from = authoredSourceOffset(snapshot.source, selection.main.from), to = authoredSourceOffset(snapshot.source, selection.main.to)
      const text = block ? `${view.state.doc.lineAt(selection.main.from).from < selection.main.from ? '\n' : ''}${markdown}\n` : markdown
      if (!boundedSource(snapshot.source.slice(0, from) + text + snapshot.source.slice(to))) return false
      view.dispatch({ changes: { from: selection.main.from, to: selection.main.to, insert: text }, selection: { anchor: selection.main.from + text.length }, scrollIntoView: true,
        ...(block ? { annotations: isolateHistory.of('full') } : {}) })
      view.focus()
      return true
    }
  }
  const captureReplacement = (): ((source: string) => boolean) | null => {
    if (props.paneController && !props.paneOnly) return focusedEditorActions.current?.captureReplacement() ?? null
    if (snapshot.mode === 'reading') return null
    const replace = snapshot.mode === 'live-preview' ? livePaletteRef.current?.captureReplacement() : sourceReplacementRef.current?.()
    if (!replace) return null
    return source => {
      const current = props.paneController?.getSnapshot()
      return ownsPaletteContext() && (!current || current.mode === snapshot.mode && current.source === snapshot.source
        && (current.localEditRevision ?? 0) === (snapshot.localEditRevision ?? 0)) && replace(source)
    }
  }
  const headingAtCursor = (): MarkdownPaletteHeading | null => {
    if (props.paneController && !props.paneOnly) return focusedEditorActions.current?.headingAtCursor() ?? null
    if (!ownsPaletteContext()) return null
    if (snapshot.mode === 'live-preview') return livePaletteRef.current?.headingAtCursor() ?? null
    const view = sourceEditorViewRef.current as EditorView | null
    return snapshot.mode === 'source' && view ? headingAtMarkdownCursor(snapshot.source, authoredSourceOffset(snapshot.source, view.state.selection.main.head)) : null
  }
  const blockAtCursor = (): MarkdownPaletteBlock | null => {
    if (props.paneController && !props.paneOnly) return focusedEditorActions.current?.blockAtCursor() ?? null
    if (!ownsPaletteContext()) return null
    if (snapshot.mode === 'live-preview') return livePaletteRef.current?.blockAtCursor() ?? null
    const view = sourceEditorViewRef.current as EditorView | null
    return snapshot.mode === 'source' && view ? blockAtMarkdownCursor(snapshot.source, authoredSourceOffset(snapshot.source, view.state.selection.main.head)) : null
  }
  const canAddCursor = (): boolean => {
    if (props.paneController && !props.paneOnly) return focusedEditorActions.current?.canAddCursor?.() === true
    const view = sourceEditorViewRef.current as EditorView | null
    const current = props.paneController?.getSnapshot()
    return active && ownsPaletteContext() && snapshot.phase === 'ready' && snapshot.path !== null && snapshot.vault !== null
      && snapshot.documentKind === 'markdown' && snapshot.mode === 'source' && snapshot.revision != null
      && snapshot.documentUnavailable !== true && !focusedPane?.linkedView && !!view && !view.state.readOnly && sourceCursorCommandRef.current !== null
      && (!current || current.mode === 'source' && current.source === snapshot.source && (current.localEditRevision ?? 0) === (snapshot.localEditRevision ?? 0))
  }
  const addCursor = (direction: SourceEditorCursorDirection): boolean => {
    if (props.paneController && !props.paneOnly) return focusedEditorActions.current?.addCursor?.(direction) ?? false
    if (!canAddCursor()) return false
    const view = sourceEditorViewRef.current as EditorView, command = sourceCursorCommandRef.current!
    const { doc, selection } = view.state
    // Close the palette first; never apply a delayed command to a different note or selection.
    requestAnimationFrame(() => {
      if (canAddCursor() && sourceEditorViewRef.current === view && sourceCursorCommandRef.current === command
        && view.state.doc.eq(doc) && view.state.selection.eq(selection)) command(direction)
    })
    return true
  }
  useLayoutEffect(() => {
    const ref = props.editorActionsRef
    if (!ref) return
    const actions: PaneEditorActions = { canAddCursor, addCursor, captureInsertion, captureReplacement, headingAtCursor, blockAtCursor, find: () => openNoteSearch('find'), command: runEditorCommand, insertText: text => snapshot.mode === 'source'
      ? sourceEditorViewRef.current !== null && (props.paneController?.insertText(text) ?? false)
      : liveInsertTextRef.current?.(text) ?? false }
    ref.current = actions
    return () => { if (ref.current === actions) ref.current = null }
  })
  const closeNoteSearch = (): void => {
    pendingNoteSearchRequestRef.current = null
    noteSearchRequestIdRef.current += 1
    setNoteSearchRequest(null)
    setNoteSearchMode(null)
    setNoteSearchTransition(undefined)
    props.onFocusEditor?.()
  }
  const requestNoteSearch = (action: EditorSearchAction, replacement?: string): void => {
    if (!noteSearchAvailable) return
    const handoff = snapshot.mode === 'reading' && (action === 'replace' || action === 'replace-all')
    const mode = handoff ? lastEditingModeRef.current : snapshot.mode
    const id = noteSearchRequestIdRef.current += 1
    const owned: OwnedSearchRequest = {
      owner: noteSearchOwner, query: noteSearchQuery, mode, source: snapshot.source,
      request: {
        action, id, ...(replacement === undefined ? {} : { replacement }),
        consume: () => {
          const current = noteSearchContextRef.current
          if (consumedNoteSearchIdRef.current === id || id !== noteSearchRequestIdRef.current
            || current.owner !== owned.owner || current.query !== owned.query
            || current.mode !== owned.mode || current.source !== owned.source) return false
          consumedNoteSearchIdRef.current = id
          setNoteSearchRequest(current => current?.request.id === id ? null : current)
          return true
        },
      },
    }
    if (handoff) {
      pendingNoteSearchRequestRef.current = owned
      setNoteSearchTransition(`Switching to ${mode === 'source' ? 'Source' : 'Live Preview'} to replace.`)
      props.onMode(mode)
      return
    }
    setNoteSearchRequest(owned)
  }
  const activeNoteSearchRequest = noteSearchRequest !== null
    && noteSearchRequest.owner === noteSearchOwner && noteSearchRequest.query === noteSearchQuery
    && noteSearchRequest.mode === snapshot.mode && noteSearchRequest.source === snapshot.source
    ? noteSearchRequest.request : null

  const onNoteSearchState = useCallback((state: EditorSearchState): void => {
    if (state.query !== noteSearchQuery) return
    setNoteSearchState(current => current.current === state.current && current.error === state.error && current.query === state.query && current.total === state.total && current.truncated === state.truncated ? current : state)
    if (noteSearchTransition !== undefined && snapshot.mode !== 'reading') setNoteSearchTransition(undefined)
  }, [noteSearchQuery, noteSearchTransition, snapshot.mode])
  const openBookmarkEditor = (): void => {
    const first = activeBookmarks[0]
    setBookmarkDialog(first === undefined ? { mode: 'create' } : { id: first.id, mode: 'edit' })
  }
  const requestReveal = (): void => {
    const path = snapshot.path
    if (path === null || props.onRevealFile === undefined) return
    setSidebarOpen(true)
    setLeftSidebarView('files')
    void Promise.resolve(props.onRevealFile()).then(success => {
      if (success !== false && path === snapshot.path) { if (props.onPaneReveal) props.onPaneReveal(path); else setRevealPath(path) }
    })
  }
  const activePalette = useRef(visiblePalette)
  useEffect(() => { activePalette.current = visiblePalette }, [visiblePalette])
  const paletteOpener = useRef<HTMLElement | null>(null)
  const paletteNavigating = useRef(false)
  const paletteHandingOff = useRef(false)
  const rememberPaletteOpener = (): void => {
    if (paletteOpener.current?.isConnected === true) return
    const activeElement = document.activeElement
    if (activeElement instanceof HTMLElement && activeElement !== document.body) paletteOpener.current = activeElement
  }
  const restorePaletteOpener = (event: Event): void => {
    // Radix closes the old FocusScope after the next palette has mounted.
    if (activePalette.current !== null) {
      event.preventDefault()
      return
    }
    const opener = paletteOpener.current
    paletteOpener.current = null
    if (paletteHandingOff.current) {
      paletteHandingOff.current = false
      event.preventDefault()
      return
    }
    if (paletteNavigating.current) {
      paletteNavigating.current = false
      event.preventDefault()
      props.onFocusEditor?.()
      return
    }
    if (opener === null || !opener.isConnected || opener.closest('[aria-hidden="true"], [inert]') !== null) return
    event.preventDefault()
    opener.focus()
  }
  const openSearch = (opener?: HTMLElement): void => {
    if (opener !== undefined) paletteOpener.current = opener
    else rememberPaletteOpener()
    setPaletteView('notes')
    props.onOpenSearch?.()
  }
  useEffect(() => {
    setSupportPage(null)
    setNoteAction(null)
    setCreationKind(null)
    setListPropertyOpen(null)
    setEmbedPicker(null)
    setEmbedError(null)
    setHeadingBookmark(null)
    setTemplateOpen(null)
    setTemplateError(null)
    setBookmarkBatch(null)
    setBaseView(null)
    setBaseNoteOpen(false)
    setBaseSearches({})
    setRevealPath(null)
    setBookmarkDialog(null)
    setMergeOpen(false)
    setMergeRecoveryOpen(false)
  }, [snapshot.path, snapshot.focusedPaneId, snapshot.vault?.id, snapshot.vault?.generation, ownerLifetime])
  useEffect(() => {
    if (snapshot.mode === 'source' || snapshot.mode === 'live-preview') lastEditingModeRef.current = snapshot.mode
  }, [snapshot.mode])
  useEffect(() => {
    const owner = noteSearchOwner
    if (noteSearchOwnerRef.current === owner) return
    noteSearchOwnerRef.current = owner
    noteSearchRequestIdRef.current += 1
    pendingNoteSearchRequestRef.current = null
    setNoteSearchMode(null)
    setNoteSearchRequest(null)
    setNoteSearchQuery('')
    setNoteSearchReplacement('')
    setNoteSearchState({ current: null, query: '', total: 0 })
    setNoteSearchTransition(undefined)
  }, [noteSearchOwner])
  useEffect(() => {
    if (noteSearchRequest !== null && activeNoteSearchRequest === null) setNoteSearchRequest(null)
  }, [noteSearchRequest, activeNoteSearchRequest])
  useEffect(() => {
    const pending = pendingNoteSearchRequestRef.current
    if (pending === null || snapshot.mode === 'reading') return
    pendingNoteSearchRequestRef.current = null
    if (pending.owner === noteSearchOwner && pending.query === noteSearchQuery && pending.mode === snapshot.mode && pending.source === snapshot.source) setNoteSearchRequest(pending)
  }, [snapshot.mode, noteSearchOwner, noteSearchQuery, snapshot.source])
  useEffect(() => {
    if (revealPath === null) return
    const path = revealPath
    const tree = treeRef.current
    if (tree === null) return
    for (const directory of Array.from(tree.querySelectorAll<HTMLElement>('[data-tree-directory]'))) {
      const directoryPath = directory.dataset.treeDirectory
      if (directoryPath !== undefined && path.startsWith(`${directoryPath}/`)) {
        if (directory instanceof HTMLDetailsElement) directory.open = true
      }
    }
    const timer = window.setTimeout(() => {
      const row = Array.from(tree.querySelectorAll<HTMLElement>('[data-tree-path]'))
        .find(candidate => candidate.dataset.treePath === path)
      if (row === undefined) return
      row.scrollIntoView({ block: 'nearest' })
      row.focus()
      setRevealPath(null)
    }, 0)
    return () => { window.clearTimeout(timer) }
  }, [revealPath, snapshot.entries])
  const effectiveSidebarOpen = sidebarOpen && snapshot.focusMode !== true && !(compactWindow && rightSidebarOpen)
  const toggleLeftSidebar = (): void => { setSidebarOpen(open => !open) }
  const showFiles = (): void => { setSidebarOpen(true); setLeftSidebarView('files') }
  const toggleRightSidebar = (): void => {
    if (rightSidebarOpen) { lastSidebarView.current = sidebarView; setPanel(null) }
    else openNavigation(lastSidebarView.current ?? (propertyPaneId ? 'file-properties' : 'assistant'))
  }
  const activeTab = focusedPane?.tabs.find(tab => focusedPane.activeTabId === undefined ? tab.path === snapshot.path : tab.id === focusedPane.activeTabId)
  const ownsActiveTab = focusedPane !== undefined && !focusedPane.linkedView && activeTab !== undefined
    && snapshot.phase === 'ready' && snapshot.vault !== null && focusedPane.activePath === snapshot.path
  const activatePaletteTab = (tab: RouteTabSummary | undefined): (() => void) | undefined => !ownsActiveTab || tab === undefined ? undefined
    : () => { props.onActivateTab(focusedPane!.id, ...tabArguments(tab)) }
  const ownsPaletteContext = (): boolean => {
    const controller = props.paneController
    if (!controller) return true
    const current = controller.getSnapshot()
    return current.focusedPaneId === snapshot.focusedPaneId && current.path === snapshot.path
      && controller.paneLifetimeFor(snapshot.focusedPaneId) === ownerLifetime
      && (snapshot.vault === null ? current.vault === null : sameVault(current.vault, snapshot.vault))
  }
  const noteAvailable = snapshot.phase === 'ready' && snapshot.path !== null && snapshot.vault !== null
    && snapshot.documentUnavailable !== true && !focusedPane?.linkedView
  const markdownAvailable = noteAvailable && snapshot.documentKind === 'markdown'
  const openLinkedNoteView = (kind: LinkedViewKind): void => {
    if (!ownsPaletteContext() || !props.paneController) return
    void props.paneController.openLinkedView(snapshot.focusedPaneId, kind)
    if (kind === 'properties') setPanel('file-properties')
  }
  const headingUnderCursor = snapshot.commandPaletteOpen ? headingAtCursor() : null
  const blockUnderCursor = snapshot.commandPaletteOpen ? blockAtCursor() : null
  const paletteCommands: WorkbenchPaletteCommand[] = [
    { handoff: true, label: 'Open Help', run: () => setSupportPage('help') },
    { handoff: true, label: 'Show Release Notes', run: () => setSupportPage('release-notes') },
    { disabled: snapshot.phase === 'loading' || props.nativeNoteActions?.vaultPicker?.disabled !== false, handoff: true, label: 'Open Folder as Vault', run: props.nativeNoteActions?.vaultPicker?.open },
    ...([
      ['copy-absolute', 'Copy Absolute Path'], ['open-default', 'Open in Default App'], ['reveal', 'Reveal in Finder'], ['open-window', 'Open Current Note in New Window'],
    ] as const).map(([action, label]) => ({ disabled: !nativeNoteActionAvailable || !noteAvailable, label, run: props.nativeNoteActions ? () => props.nativeNoteActions!.run(action) : undefined })),
    ...([['above', 'Add Cursor Above'], ['below', 'Add Cursor Below']] as const).map(([direction, label]) => ({ disabled: !canAddCursor(), handoff: true, label, run: () => { addCursor(direction) } })),
    { disabled: !markdownAvailable || snapshot.mode === 'reading', handoff: true, label: 'Insert Template', run: props.onInsertTemplate ? () => { setTemplateError(null); setTemplateOpen(templateIdentity) } : undefined },
    { disabled: snapshot.phase !== 'ready' || !snapshot.vault || bookmarkTabSignature === '[]', handoff: true, label: 'Bookmark All Tabs', run: props.onBookmarkAllTabs ? () => setBookmarkBatch({ kind: 'bookmark-tabs', vault: snapshot.vault!, query: snapshot.searchQuery, tabs: bookmarkTabSignature }) : undefined },
    { disabled: snapshot.phase !== 'ready' || !snapshot.vault || !snapshot.searchQuery.trim(), handoff: true, label: 'Bookmark Current Search', run: props.onBookmarkSearch ? () => setBookmarkBatch({ kind: 'bookmark-search', vault: snapshot.vault!, query: snapshot.searchQuery, tabs: bookmarkTabSignature }) : undefined },
    { disabled: snapshot.phase !== 'ready' || snapshot.vault === null, label: 'Toggle Backlinks in Document', run: props.onSettingsChange ? () => props.onSettingsChange!({ backlinksInDocument: snapshot.settings?.backlinksInDocument !== true }) : undefined },
    { disabled: snapshot.phase !== 'ready' || !snapshot.vault || !snapshot.settings, label: 'Toggle Spellcheck', run: props.onSettingsChange ? () => props.onSettingsChange!({ spellCheck: snapshot.settings?.spellCheck === false }) : undefined },
    { disabled: snapshot.phase !== 'ready' || !snapshot.vault || !snapshot.settings, label: 'Toggle Default Mode for New Tabs', run: props.onSettingsChange ? () => props.onSettingsChange!({ defaultViewMode: snapshot.settings?.defaultViewMode === 'reading' ? 'editing' : 'reading' }) : undefined },
    { disabled: snapshot.phase !== 'ready' || !snapshot.vault || !snapshot.settings, label: 'Toggle Line Numbers', run: props.onSettingsChange ? () => props.onSettingsChange!({ lineNumbers: snapshot.settings?.lineNumbers !== true }) : undefined },
    { disabled: snapshot.phase !== 'ready' || !snapshot.vault || !snapshot.settings, label: 'Toggle Readable Line Length', run: props.onSettingsChange ? () => props.onSettingsChange!({ readableLineLength: snapshot.settings?.readableLineLength === false }) : undefined },
    { disabled: !props.paneController?.canFocusLastNote?.(), handoff: true, label: 'Focus on Last Note', run: props.paneController ? () => {
      void props.paneController!.focusLastNote().then(focused => {
        if (!focused) return
        const target = props.paneController!.nativeNoteOwnerKey()
        requestAnimationFrame(() => { if (props.paneController!.nativeNoteOwnerKey() === target && props.paneController!.getSnapshot().commandPaletteOpen !== true) props.onFocusEditor?.() })
      }).catch(() => undefined)
    } : undefined },
    ...([['tags', 'Add Tag'], ['aliases', 'Add Alias']] as const).map(([name, label]) => ({ disabled: !markdownAvailable || snapshot.mode === 'reading' || !canEditList(name), handoff: true, label, run: props.onSetProperty ? () => setListPropertyOpen({ name, owner: templateIdentity }) : undefined })),
    { disabled: !markdownAvailable || snapshot.mode === 'reading', handoff: true, label: 'Add Embed', run: () => {
      const insert = captureInsertion()
      if (insert) { setEmbedError(null); setEmbedPicker({ owner: templateIdentity, source: snapshot.source, insert }) }
    } },
    { disabled: !markdownAvailable || snapshot.mode === 'reading' || headingUnderCursor === null, handoff: true, label: 'Bookmark Heading Under Cursor', run: props.paneController ? () => {
      const heading = headingAtCursor()
      if (heading) setHeadingBookmark({ owner: templateIdentity, source: snapshot.source, heading })
    } : undefined },
    { disabled: !markdownAvailable || snapshot.mode === 'reading' || blockUnderCursor === null, handoff: true, label: 'Bookmark Block Under Cursor', run: props.paneController ? () => {
      const block = blockAtCursor(), replace = captureReplacement()
      if (block && replace) setBlockBookmark({ owner: templateIdentity, source: snapshot.source, block, replace })
    } : undefined },
    { disabled: !markdownAvailable || snapshot.mode === 'reading' || listProperties.length === 0, handoff: true, label: 'Clear Note Properties', run: () => {
      const replace = captureReplacement()
      if (!replace) return
      try { setClearProperties({ owner: templateIdentity, source: snapshot.source, next: clearFrontmatterProperties(snapshot.source), replace, error: null }) }
      catch (error) { setClearProperties({ owner: templateIdentity, source: snapshot.source, next: null, replace, error: error instanceof Error ? error.message : 'These properties must be edited in Source Mode.' }) }
    } },
    { disabled: !markdownAvailable || snapshot.mode === 'reading', handoff: true, label: 'Download Attachments for Current Note', run: props.paneController ? () => {
      try { setAttachmentDownloadError(null); setAttachmentDownload(props.paneController!.captureAttachmentDownload()) }
      catch { setAttachmentDownloadError('These attachment destinations cannot be reviewed safely. Check the note in Source Mode.') }
    } : undefined },
    { disabled: !markdownAvailable, handoff: true, label: 'Add Property', run: props.onSetProperty ? () => setNoteAction('property') : undefined },
    { disabled: !markdownAvailable, handoff: true, label: 'Rename Note…', run: props.onRenameTitle ? () => setNoteAction('rename') : undefined },
    { disabled: !markdownAvailable, handoff: true, label: 'Move Note…', run: props.onMoveNote ? () => setNoteAction('move') : undefined },
    { disabled: !noteAvailable, label: 'Duplicate Current Note', run: props.paneController ? () => { void props.paneController!.duplicateNote({ path: snapshot.path!, vault: snapshot.vault! }) } : undefined },
    { disabled: !noteAvailable, label: 'Move Note to Trash', run: props.onTrashCurrent },
    { disabled: !markdownAvailable, handoff: true, label: 'Merge Entire Note With…', run: props.onPrepareNoteMerge ? () => setMergeOpen(true) : undefined },
    { disabled: !markdownAvailable, handoff: true, label: 'Find in Current Note…', run: () => { if (props.paneController) focusedEditorActions.current?.find(); else openNoteSearch('find') } },
    { disabled: !noteAvailable || (activeBookmarks.length === 0 ? !props.onAddBookmark : !props.onEditBookmark), handoff: true, label: bookmarkActionLabel, run: openBookmarkEditor },
    { disabled: snapshot.phase !== 'ready' || snapshot.vault === null, handoff: true, label: 'New Folder', run: props.onCreateFolder ? () => setCreationKind('folder') : undefined },
    { disabled: snapshot.phase !== 'ready' || snapshot.vault === null || focusedPane?.linkedView !== undefined || (focusedPane?.tabs.length ?? 0) >= MAX_NOTE_TABS, handoff: true, label: 'New Canvas', run: props.onCreateCanvas ? () => setCreationKind('canvas') : undefined },
    { disabled: snapshot.phase !== 'ready' || snapshot.vault === null || focusedPane?.linkedView !== undefined || snapshot.panes.length >= MAX_PANE_GROUPS, handoff: true, label: 'New Note to the Right', run: props.onCreateNoteToRight ? () => setCreationKind('note-right') : undefined },
    { disabled: snapshot.phase !== 'ready' || snapshot.vault === null || !focusedPane || focusedPane.linkedView !== undefined || !focusedPane.activeTabId && focusedPane.tabs.length >= MAX_NOTE_TABS, handoff: true, label: 'New Note in Current Tab', run: props.onCreateNoteInCurrentTab ? () => setCreationKind('note-current') : undefined },
    { disabled: !markdownAvailable || snapshot.mode === 'reading', handoff: true, label: 'Insert New Base', run: props.paneController ? () => {
      const insert = captureInsertion(true)
      if (!insert) return
      void props.paneController!.createBase('', path => {
        const markdown = vaultEmbedMarkdown(path)
        return markdown !== null && insert(markdown)
      })
    } : undefined },
    { disabled: snapshot.phase !== 'ready' || snapshot.vault === null, label: 'New Base', run: props.onNewBase ? () => props.onNewBase!('') : undefined },
    { disabled: snapshot.phase !== 'ready' || snapshot.vault === null, label: "Open Today's Daily Note", run: props.paneController ? () => { void props.paneController!.handleDispatch({ kind: 'quick-action', action: 'daily', operationId: crypto.randomUUID() }) } : undefined },
    { disabled: snapshot.phase === 'loading', label: 'Open Sandbox Vault', run: props.paneController ? () => { void props.paneController!.openSandboxVault() } : undefined },
    ...([
      ['backlinks', 'Open Backlinks for Current Note'], ['outgoing-links', 'Open Outgoing Links for Current Note'],
      ['outline', 'Open Outline for Current Note'], ['graph', 'Open Local Graph'],
    ] as const).map(([kind, label]) => ({ disabled: !markdownAvailable || snapshot.panes.length >= MAX_PANE_GROUPS, label, run: props.paneController ? () => openLinkedNoteView(kind) : undefined })),
    { disabled: snapshot.phase !== 'ready' || snapshot.vault === null || focusedPane?.linkedView !== undefined || (focusedPane?.tabs.length ?? 0) >= MAX_NOTE_TABS, label: 'New Tab', run: props.onNewTab ? () => props.onNewTab!() : undefined },
    { label: 'Close Current Tab', run: ownsActiveTab && props.onCloseTab ? () => { props.onCloseTab!(focusedPane!.id, ...tabArguments(activeTab!)) } : undefined },
    { label: 'Close Other Tabs', run: ownsActiveTab && focusedPane!.tabs.length > 1 && props.paneController ? () => { void props.paneController!.closeOtherTabs(focusedPane!.id, activeTab!.id!) } : undefined },
    { label: 'Go to Next Tab', run: focusedPane && focusedPane.tabs.length > 1 && activeTab ? activatePaletteTab(adjacentTab(focusedPane, activeTab, 1)) : undefined },
    { label: 'Go to Previous Tab', run: focusedPane && focusedPane.tabs.length > 1 && activeTab ? activatePaletteTab(adjacentTab(focusedPane, activeTab, -1)) : undefined },
    { label: 'Go to Last Tab', run: activatePaletteTab(focusedPane?.tabs.at(-1)) },
    ...[0, 1, 2].map(index => ({ label: `Go to Tab #${String(index + 1)}`, run: activatePaletteTab(focusedPane?.tabs[index]) })),
    { disabled: snapshot.focusMode === true || (compactWindow && rightSidebarOpen), handoff: true, label: 'Show File Explorer', run: showFiles },
    { disabled: snapshot.path === null || props.onRevealFile === undefined || snapshot.focusMode === true || (compactWindow && rightSidebarOpen), handoff: true, label: 'Reveal Current Note in Navigation', run: requestReveal },
    { label: 'Copy Relative Path', run: snapshot.path !== null && props.onCopyGraphPath ? () => { props.onCopyGraphPath!(snapshot.path!) } : undefined },
    { disabled: !noteAvailable || (snapshot.vault !== null && snapshot.path !== null && tockTutorNoteLink(snapshot.vault, snapshot.path) === null), label: 'Copy TockTutor Note Link', run: props.onCopyNoteLink ? () => { void props.onCopyNoteLink!() } : undefined },
    { disabled: snapshot.focusMode === true || (compactWindow && rightSidebarOpen), label: 'Toggle Left Sidebar', run: toggleLeftSidebar },
    { label: 'Toggle Right Sidebar', run: toggleRightSidebar },
    { handoff: true, label: 'Manage Vaults', run: props.paneOnly ? undefined : () => { setVaultDialogRequest(request => request + 1) } },
    ...(props.sharedCommands ?? []),
  ]
  const previousSidebarOpen = useRef(effectiveSidebarOpen)
  const shouldAnimateSidebarColumns = previousSidebarOpen.current !== effectiveSidebarOpen
  const contentColumns = `${String(effectiveSidebarOpen ? sidebarWidth : 0)}px minmax(0, 1fr) auto auto`
  const titlebarColumns = `${String(effectiveSidebarOpen ? sidebarWidth : COLLAPSED_TITLEBAR_SIDEBAR_WIDTH)}px minmax(0, 1fr)`
  useEffect(() => {
    previousSidebarOpen.current = effectiveSidebarOpen
  }, [effectiveSidebarOpen])
  const resizeSidebar = (width: number): void => {
    setSidebarWidth(Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, width)))
  }
  const beginSidebarResize = (event: ReactPointerEvent<HTMLButtonElement>): void => {
    event.preventDefault()
    const startX = event.clientX
    const startWidth = sidebarWidth
    const move = (next: PointerEvent): void => { resizeSidebar(startWidth + next.clientX - startX) }
    const finish = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
  }
  const resizeSidebarWithKeyboard = (event: ReactKeyboardEvent<HTMLButtonElement>): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    resizeSidebar(sidebarWidth + (event.key === 'ArrowLeft' ? -10 : 10))
  }
  const resizeAssistantPanel = (width: number): void => {
    setAssistantPanelWidth(clampAssistantPanelWidth(width))
  }
  const beginAssistantPanelResize = (event: ReactPointerEvent<HTMLButtonElement>): void => {
    event.preventDefault()
    const handle = event.currentTarget
    const panelElement = handle.parentElement
    if (panelElement === null) return
    const startX = event.clientX
    const startWidth = assistantPanelWidth
    let frame = 0
    let width = startWidth
    panelElement.style.transitionDuration = '0ms'
    const render = (): void => {
      frame = 0
      panelElement.style.width = `${String(width)}px`
      handle.setAttribute('aria-valuenow', String(width))
    }
    const move = (next: PointerEvent): void => {
      width = clampAssistantPanelWidth(startWidth + startX - next.clientX)
      if (frame === 0) frame = requestAnimationFrame(render)
    }
    const finish = (): void => {
      if (frame !== 0) cancelAnimationFrame(frame)
      render()
      resizeAssistantPanel(width)
      panelElement.style.removeProperty('transition-duration')
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
  }
  const resizeAssistantPanelWithKeyboard = (event: ReactKeyboardEvent<HTMLButtonElement>): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    resizeAssistantPanel(assistantPanelWidth + (event.key === 'ArrowLeft' ? 10 : -10))
  }
  const words = snapshot.source.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)?.length ?? 0
  const characters = snapshot.source.length
  const titlebar = active ? (
    <section
      aria-label="TockTutor Title Bar"
      className="tocktutor-titlebar tocktutor-icons box-border absolute top-0 right-0 left-0 z-[2147483647] grid h-[var(--tockteam-titlebar-height,40px)] grid-cols-[var(--tockteam-primary-sidebar-width,280px)_minmax(0,1fr)] bg-[var(--tockteam-shell-chrome,var(--tt-panel))] text-[var(--tt-text)] transition-[grid-template-columns] duration-300 ease-out [--tt-accent:var(--dsw-alias-brand-primary,#533afd)] [--tt-border:var(--dsw-alias-border-l1,var(--dsw-alias-border-subtle,#e1e3e7))] [--tt-muted:var(--dsw-alias-label-secondary,#71717a)] [--tt-panel:var(--dsw-alias-bg-layer-1,#fff)] [--tt-text:var(--dsw-alias-label-primary,#27272a)] [-webkit-app-region:drag] [font:14px/1.45_ui-sans-serif,-apple-system,BlinkMacSystemFont,'Segoe_UI',sans-serif] [&_*]:box-border [&_*::after]:box-border [&_*::before]:box-border [&_button]:text-inherit [&_button]:[font:inherit] [&_button]:[-webkit-app-region:no-drag] [&_svg]:block [&_svg]:size-[18px]"
      style={{
        gridTemplateColumns: titlebarColumns,
        transitionDuration: shouldAnimateSidebarColumns ? undefined : '0ms',
      }}
    >
      <div className="tocktutor-titlebar-sidebar flex min-w-0 items-center justify-start gap-2 shadow-[inset_0_-1px_var(--tt-border)] border-r border-[var(--tt-border)] pr-1 pl-[46px] [&>button]:inline-flex [&>button]:items-center [&>button]:justify-center [&>button]:border-0 [&>button]:bg-transparent [&>button]:p-0 [&>button]:text-[var(--tt-muted)] [&>span]:inline-flex [&>span]:h-7 [&>span]:w-[22px] [&>span]:items-center [&>span]:justify-center [&>span]:border-0 [&>span]:bg-transparent [&>span]:p-0 [&>span]:text-[var(--tt-muted)]">
        {effectiveSidebarOpen && (
          <>
            <Button unstyled aria-label="Show Files" aria-pressed={!showSidebarSearch && !showSidebarBookmarks} className="h-7 w-[22px] rounded-[5px] aria-pressed:bg-[color-mix(in_srgb,var(--tt-text)_8%,transparent)]" onClick={showFiles} title="Files" type="button"><FolderOpen aria-hidden="true" /></Button>
            <Button unstyled aria-label="Search Vault" aria-pressed={showSidebarSearch} className="h-7 w-[22px] rounded-[5px] aria-pressed:bg-[color-mix(in_srgb,var(--tt-text)_8%,transparent)]" disabled={props.onOpenSidebarSearch === undefined} onClick={() => { setLeftSidebarView('search'); props.onOpenSidebarSearch?.() }} title="Search Vault" type="button"><Search aria-hidden="true" /></Button>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex">
                  <Button unstyled aria-label="Search Notes" className="border-0 bg-transparent p-0" disabled={props.onOpenSearch === undefined} onClick={event => { openSearch(event.currentTarget); }} type="button"><SlidersHorizontal aria-hidden="true" /></Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>Search Notes</TooltipContent>
            </Tooltip>
            <Tooltip><TooltipTrigger asChild><Button unstyled aria-label="Show Bookmarks" aria-pressed={showSidebarBookmarks} className="h-7 w-[22px] rounded-[5px] border-0 bg-transparent p-0 aria-pressed:bg-[color-mix(in_srgb,var(--tt-text)_8%,transparent)]" onClick={() => openNavigation('bookmarks')} type="button"><WorkbenchGlyph kind="bookmark" /></Button></TooltipTrigger><TooltipContent>Bookmarks</TooltipContent></Tooltip>
          </>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button unstyled
              aria-expanded={effectiveSidebarOpen}
              aria-label="Toggle Files Sidebar"
              className="tocktutor-panel-icon ml-auto size-9 border-0 bg-transparent p-1.5 text-[var(--tt-muted)]"
              onClick={toggleLeftSidebar}
              type="button"
            ><WorkbenchGlyph kind="panel" /></Button>
          </TooltipTrigger>
          <TooltipContent>Toggle Files Sidebar</TooltipContent>
        </Tooltip>
      </div>
      <div className="tocktutor-titlebar-main relative min-w-0" style={{ marginRight: rightSidebarOpen ? assistantPanelWidth : 0 }}>
        {(snapshot.layout || focusedPane ? paneLayoutEntries(snapshot.layout ?? { groupId: focusedPane!.id }) : []).filter(entry => 'groupId' in entry.node && entry.y === 0).map(({ node, x, width }) => {
          const pane = 'groupId' in node ? snapshot.panes.find(pane => pane.id === node.groupId) : undefined
          return pane && <div key={pane.id} data-pane-tabs={pane.id} className="absolute inset-y-0 flex min-w-0 items-center overflow-hidden pr-16 pl-2" style={{ left: `${x}%`, width: `${width}%` }}><PaneTabs {...props} pane={pane} /></div>
        })}
        <div className="absolute inset-y-0 right-2 flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">
              <Button unstyled aria-label="New Tab" className="tocktutor-new-tab border-0 bg-transparent p-1.5 text-[var(--tt-muted)]" disabled={props.onNewTab === undefined || snapshot.phase !== 'ready' || snapshot.vault === null || (focusedPane?.tabs.length ?? 0) >= MAX_NOTE_TABS} onClick={() => props.onNewTab?.()} type="button"><WorkbenchGlyph kind="new" /></Button>
            </span>
          </TooltipTrigger>
          <TooltipContent>New Tab</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button unstyled
              aria-expanded={rightSidebarOpen}
              aria-label="Toggle Right Sidebar"
              className="tocktutor-panel-icon border-0 bg-transparent p-1.5 text-[var(--tt-muted)]"
              onClick={toggleRightSidebar}
              type="button"
            ><WorkbenchGlyph kind="panel-right" /></Button>
          </TooltipTrigger>
          <TooltipContent>Toggle Right Sidebar</TooltipContent>
        </Tooltip>
        </div>
      </div>
      {rightSidebarOpen && <div className="absolute inset-y-0 right-0 flex items-center border-l border-[var(--tt-border)] px-2" style={{ width: assistantPanelWidth }}>
        <ToggleGroup unstyled aria-label="Right Sidebar View" className="tocktutor-sidebar-view-buttons flex min-w-0 items-center gap-1 [-webkit-app-region:no-drag]" data-view={sidebarView} orientation="horizontal" type="single" value={sidebarView} onValueChange={value => { const view = RIGHT_SIDEBAR_VIEWS.find(([id]) => id === value)?.[0]; if (view !== undefined) openNavigation(view) }}>
          {RIGHT_SIDEBAR_VIEWS.map(([view, label, Icon]) => <Tooltip key={view}>
            <TooltipTrigger asChild>
              <ToggleGroupItem unstyled aria-label={label} className="flex size-7 shrink-0 items-center justify-center rounded-[5px] border-0 bg-transparent p-0 text-muted-foreground hover:bg-muted aria-checked:bg-accent aria-checked:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" value={view}><Icon aria-hidden="true" /></ToggleGroupItem>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>)}
        </ToggleGroup>
      </div>}
    </section>
  ) : null
  const sidebarTarget = sidebarDialog?.target
  const sidebarBookmarks = noteBookmarksForPath(snapshot.bookmarks ?? [], sidebarTarget?.path ?? null)
  const noteDialogs = <>
    {supportPage && <TockTutorSupportDialog page={supportPage} onClose={() => setSupportPage(null)}
      onCloseAutoFocus={event => { event.preventDefault(); if (ownsPaletteContext()) props.onFocusEditor?.() }} />}
    {creationKind && <NoteValueDialog kind={creationKind} initialValue={creationKind === 'canvas' ? 'Untitled.canvas' : creationKind === 'note-right' || creationKind === 'note-current' ? 'Untitled.md' : ''}
      onCancel={() => setCreationKind(null)}
      onCloseAutoFocus={event => { event.preventDefault(); if (ownsPaletteContext()) props.onFocusEditor?.() }}
      validate={value => !isSafeVaultRelativePath(value.trim()) ? 'Enter a vault-relative path.'
        : creationKind === 'canvas' ? /\.canvas$/iu.test(value.trim()) ? null : 'Use a .canvas file extension.'
          : creationKind === 'note-right' || creationKind === 'note-current' ? /\.(?:md|markdown)$/iu.test(value.trim()) ? null : 'Use a .md or .markdown file extension.'
            : value.trim().split('/').some(part => part.startsWith('.')) ? 'Use visible folder names.' : null}
      onSubmit={value => ownsPaletteContext() && (creationKind === 'canvas' ? props.onCreateCanvas?.(value.trim())
        : creationKind === 'note-right' ? props.onCreateNoteToRight?.(value.trim()) : creationKind === 'note-current' ? props.onCreateNoteInCurrentTab?.(value.trim()) : props.onCreateFolder?.(value.trim())) || false} />}
    {headingBookmark && headingBookmark.owner === templateIdentity && headingBookmark.source === snapshot.source && snapshot.path && snapshot.vault && props.paneController && <BookmarkDialog
      bookmarks={[]} groups={bookmarkGroupOptions} heading={headingBookmark.heading} initialBookmarkId={null} mode="create" path={snapshot.path}
      onCancel={() => setHeadingBookmark(null)} onRemove={() => false}
      onCloseAutoFocus={event => { event.preventDefault(); if (ownsPaletteContext()) props.onFocusEditor?.() }}
      onSubmit={(_id, title, group) => ownsPaletteContext() && props.paneController!.addHeadingBookmark(headingBookmark.heading, title, group, { path: snapshot.path!, vault: snapshot.vault! })} />}
    {blockBookmark && blockBookmark.owner === templateIdentity && blockBookmark.source === snapshot.source && snapshot.path && snapshot.vault && props.paneController && <BookmarkDialog
      bookmarks={[]} groups={bookmarkGroupOptions} block={blockBookmark.block} initialBookmarkId={null} mode="create" path={snapshot.path}
      onCancel={() => setBlockBookmark(null)} onRemove={() => false}
      onCloseAutoFocus={event => { event.preventDefault(); if (ownsPaletteContext()) props.onFocusEditor?.() }}
      onSubmit={(_id, title, group) => ownsPaletteContext() && props.paneController!.addBlockBookmark(blockBookmark.block, title, group, blockBookmark.replace, { path: snapshot.path!, vault: snapshot.vault! })} />}
    {attachmentDownload && <AttachmentDownloadDialog review={attachmentDownload.review} folder={attachmentDownload.folder} notePath={attachmentDownload.notePath} current={attachmentDownload.current()}
      onClose={() => setAttachmentDownload(null)} onReturnFocus={() => props.onFocusEditor?.()}
      onDownload={(signal, progress) => attachmentDownload.run(signal, source => {
        if (!attachmentDownload.current()) return false
        const replace = captureReplacement()
        return replace !== null && replace(source)
      }, progress)} />}
    {attachmentDownloadError && <Dialog open onOpenChange={open => { if (!open) setAttachmentDownloadError(null) }}>
      <DialogContent className="tocktutor-icons max-w-md" onCloseAutoFocus={event => { event.preventDefault(); props.onFocusEditor?.() }}>
        <DialogTitle>Download Attachments</DialogTitle><DialogDescription>{attachmentDownloadError}</DialogDescription>
        <Button variant="outline" onClick={() => setAttachmentDownloadError(null)}>Close</Button>
      </DialogContent>
    </Dialog>}
    {clearProperties && clearProperties.owner === templateIdentity && clearProperties.source === snapshot.source && <Dialog open onOpenChange={open => { if (!open) setClearProperties(null) }}>
      <DialogContent className="tocktutor-icons max-w-md" onCloseAutoFocus={event => { event.preventDefault(); if (ownsPaletteContext()) props.onFocusEditor?.() }}>
        <DialogTitle>Clear Note Properties</DialogTitle>
        <DialogDescription>Remove all properties from {snapshot.path}? The note's text stays unchanged. You can undo this before saving.</DialogDescription>
        {clearProperties.error && <Alert role="alert">{clearProperties.error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button onClick={() => setClearProperties(null)} variant="outline">Cancel</Button>
          <Button disabled={clearProperties.next === null || clearProperties.error !== null} variant="destructive" onClick={() => {
            if (clearProperties.next !== null && ownsPaletteContext() && clearProperties.replace(clearProperties.next)) setClearProperties(null)
            else setClearProperties(current => current && { ...current, error: 'The note or cursor changed. Run this command again.' })
          }}>Clear Properties</Button>
        </div>
      </DialogContent>
    </Dialog>}
    {listPropertyOpen?.owner === templateIdentity && <Dialog open onOpenChange={open => { if (!open) setListPropertyOpen(null) }}>
      <DialogContent className="tocktutor-icons max-w-md bg-[var(--tockteam-shell-chrome,var(--dsw-alias-bg-layer-1))] [--tt-accent:var(--dsw-alias-brand-primary)] [--tt-border:var(--dsw-alias-border-l1)] [--tt-muted:var(--dsw-alias-label-secondary)] [--tt-panel:var(--dsw-alias-bg-layer-1)] [--tt-text:var(--dsw-alias-label-primary)] [&_input:focus-visible]:outline-2 [&_input:focus-visible]:outline-offset-2 [&_input:focus-visible]:outline-[var(--tt-accent)] [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-[var(--tt-accent)]" onCloseAutoFocus={event => { event.preventDefault(); if (ownsPaletteContext()) props.onFocusEditor?.() }}>
        <DialogTitle>{listPropertyOpen.name === 'aliases' ? 'Add Alias' : 'Add Tag'}</DialogTitle>
        <DialogDescription>{listPropertyOpen.name === 'aliases' ? 'Add alternative names to this note. Save the note to keep your changes.' : "Add tags to this note's properties. Save the note to keep your changes."}</DialogDescription>
        <div aria-label={listPropertyOpen.name === 'aliases' ? 'Aliases' : 'Tags'} className="group/property min-w-0" role="group">
          <PropertyListEditor autoFocus name={listProperty?.key ?? listPropertyOpen.name} values={listValues}
            propertyDrafts={props.paneController?.getPropertyDrafts(snapshot.focusedPaneId)} suggestions={props.paneController?.getPropertySuggestions()}
            onSet={values => {
              if (!ownsPaletteContext()) return false
              const current = props.paneController?.getSnapshot()
              if (current && (current.source !== snapshot.source || current.mode !== snapshot.mode)) return false
              return props.onSetProperty?.(listProperty?.key ?? listPropertyOpen.name, values) ?? false
            }} />
        </div>
        <Button className="justify-self-end" onClick={() => setListPropertyOpen(null)} variant="outline">Done</Button>
      </DialogContent>
    </Dialog>}
    {embedPicker && embedPicker.owner === templateIdentity && embedPicker.source === snapshot.source && <WorkbenchCommandPicker
      title="Add Embed" searchLabel="Search Notes and Files" resultsLabel="Notes and Files" emptyMessage="No embeddable files found in this vault." error={embedError}
      onClose={() => setEmbedPicker(null)} onCloseAutoFocus={event => { event.preventDefault(); if (ownsPaletteContext()) props.onFocusEditor?.() }}
      commands={snapshot.entries.filter(entry => entry.kind !== 'directory' && vaultEmbedMarkdown(entry.path) !== null).map(entry => ({
        close: false, label: entry.path, run: () => {
          const markdown = vaultEmbedMarkdown(entry.path)
          if (!ownsPaletteContext() || markdown === null || !embedPicker.insert(markdown)) { setEmbedError('The embed could not be inserted. Close this window and try again.'); return }
          setEmbedPicker(null)
        },
      }))} />}
    {templateOpen !== null && templateOpen === templateIdentity && <WorkbenchCommandPicker title="Insert Template" error={templateError}
      onClose={() => setTemplateOpen(null)} onCloseAutoFocus={event => { event.preventDefault(); if (ownsPaletteContext()) props.onFocusEditor?.() }}
      commands={snapshot.entries.filter(entry => entry.kind === 'document' && /\.(?:md|markdown)$/iu.test(entry.path) && entry.path.startsWith(`${(snapshot.settings?.templateFolder ?? 'Templates').replace(/\/$/u, '')}/`)).map(entry => ({
        close: false, disabled: templatePending, label: entry.path, run: () => {
          if (templatePending || !ownsPaletteContext()) return
          setTemplatePending(true)
          setTemplateError(null)
          const insert = props.paneController && !props.paneOnly ? (text: string) => focusedEditorActions.current?.insertText(text) ?? false : liveInsertTextRef.current ?? undefined
          void props.onInsertTemplate?.(entry.path, insert).then(success => {
            if (success) setTemplateOpen(null)
            else setTemplateError('The template could not be inserted. Your note is unchanged.')
          }, () => setTemplateError('The template could not be inserted. Your note is unchanged.')).finally(() => setTemplatePending(false))
        },
      }))} />}
    {bookmarkBatch && <NoteValueDialog kind={bookmarkBatch.kind}
      initialValue={bookmarkBatch.kind === 'bookmark-tabs' ? 'Open Tabs' : bookmarkBatch.query.slice(0, 200)}
      onCancel={() => setBookmarkBatch(null)}
      validate={title => title.trim().length > 0 && title.trim().length <= 200 ? null : 'Enter a name of up to 200 characters.'}
      onSubmit={title => {
        if (!sameVault(snapshot.vault, bookmarkBatch.vault) || !ownsPaletteContext()) return false
        return bookmarkBatch.kind === 'bookmark-tabs' ? bookmarkTabSignature === bookmarkBatch.tabs && (props.onBookmarkAllTabs?.(title) ?? false)
          : snapshot.searchQuery === bookmarkBatch.query && (props.onBookmarkSearch?.(title, bookmarkBatch.query) ?? false)
      }} />}
    {baseNoteOpen && snapshot.documentKind === 'base' && snapshot.path && props.onBaseNewNote && <BaseNewNoteDialog
      basePath={snapshot.path}
      defaultFolder={snapshot.settings?.newNoteFolder ?? 'Notes'}
      defaultLocation={snapshot.settings?.newNoteLocation ?? 'vault'}
      folders={snapshot.entries.filter(entry => entry.kind === 'directory').map(entry => entry.path)}
      onClose={() => setBaseNoteOpen(false)}
      onCreate={props.onBaseNewNote}
    />}
    {folderMenu && <DropdownMenu open modal={false} onOpenChange={open => { if (!open) setFolderMenu(null) }}>
      <DropdownMenuTrigger aria-hidden tabIndex={-1} className="pointer-events-none fixed size-0 border-0 p-0 opacity-0" style={{ left: folderMenu.anchor.x, top: folderMenu.anchor.y }} />
      <DropdownMenuContent unstyled portalled={false} aria-label="Folder Actions" className="min-w-40 rounded-lg border border-border bg-[var(--tockteam-shell-chrome,var(--dsw-alias-bg-layer-1))] p-1.5 text-foreground shadow-xl" sideOffset={0} collisionPadding={8} onCloseAutoFocus={event => { event.preventDefault(); if (folderMenu.anchor.row.isConnected) folderMenu.anchor.row.focus() }}>
        <DropdownMenuItem onSelect={() => props.onNewBase?.(folderMenu.folder)}><Plus aria-hidden="true" /><span>New Base</span></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>}
    {sidebarMenu && <SidebarNoteMenu anchor={sidebarMenu.anchor} bookmarked={hasNoteBookmark(snapshot.bookmarks ?? [], sidebarMenu.target.path)} markdown={documentKind(sidebarMenu.target.path) === 'markdown'} nativeAvailable={!!props.nativeNoteActions?.runTarget && !props.nativeNoteActions.disabled && sameVault(props.nativeNoteActions.vault, sidebarMenu.target.vault)} onAction={sidebarAction} onClose={() => setSidebarMenu(null)} />}
    {sidebarTarget && sidebarDialog && props.paneController && (sidebarDialog.action === 'rename' || sidebarDialog.action === 'move') && <NoteValueDialog
      key={`${sidebarTarget.vault.id}:${sidebarTarget.vault.generation}:${sidebarTarget.path}:${sidebarDialog.action}`}
      kind={sidebarDialog.action} initialValue={sidebarDialog.action === 'rename' ? noteTitle(sidebarTarget.path) : sidebarTarget.path.split('/').slice(0, -1).join('/')}
      onCancel={() => setSidebarDialog(null)} onSubmit={value => sidebarDialog.action === 'rename' ? props.paneController!.renameActiveTitle(value, sidebarTarget) : props.paneController!.moveActiveNote(value, sidebarTarget)} />}
    {sidebarTarget && sidebarDialog?.action === 'bookmark' && props.paneController && <BookmarkDialog
      key={`${sidebarTarget.vault.id}:${sidebarTarget.vault.generation}:${sidebarTarget.path}`} path={sidebarTarget.path} bookmarks={sidebarBookmarks} groups={bookmarkGroupOptions} initialBookmarkId={sidebarBookmarks[0]?.id ?? null} mode={sidebarBookmarks.length ? 'edit' : 'create'}
      onCancel={() => setSidebarDialog(null)} onRemove={id => props.paneController!.noteTargetCurrent(sidebarTarget) && props.paneController!.removeBookmark(id)}
      onSubmit={(id, title, group) => props.paneController!.noteTargetCurrent(sidebarTarget) && (id ? props.paneController!.editActiveBookmark(id, title, group) : props.paneController!.addActiveBookmark(title, group, sidebarTarget))} />}
    {sidebarTarget && sidebarDialog?.action === 'merge' && props.paneController && <NoteMergeReview sourcePath={sidebarTarget.path} paths={documents.map(entry => entry.path)} onPrepare={(path, signal) => props.paneController!.prepareNoteMerge(path, signal, sidebarTarget)} onClose={() => setSidebarDialog(null)} />}
      {noteAction !== null && snapshot.path !== null && (
        <NoteValueDialog
          key={`${snapshot.path}:${noteAction}`}
          initialValue={noteAction === 'property' ? '' : noteAction === 'rename'
            ? noteTitle(snapshot.path)
            : snapshot.path.includes('/') ? snapshot.path.slice(0, snapshot.path.lastIndexOf('/')) : ''}
          kind={noteAction}
          onCancel={() => { setNoteAction(null) }}
          validate={value => {
            if (noteAction !== 'property') return null
            const key = value.trim()
            if (key === '') return 'Enter a property name.'
            return parseFrontmatterProperties(snapshot.source).some(property => property.key.toLocaleLowerCase() === key.toLocaleLowerCase())
              ? 'A property with this name already exists.' : null
          }}
          onSubmit={value => noteAction === 'property'
            ? props.onSetProperty?.(value.trim(), '') ?? false
            : noteAction === 'rename'
            ? props.onRenameTitle?.(value) ?? false
            : props.onMoveNote?.(value) ?? false}
        />
      )}
      {mergeOpen && snapshot.path && props.onPrepareNoteMerge && <NoteMergeReview key={`${snapshot.vault?.id}:${snapshot.vault?.generation}:${snapshot.path}`} sourcePath={snapshot.path} paths={documents.map(entry => entry.path)} onPrepare={props.onPrepareNoteMerge} onClose={() => setMergeOpen(false)} />}
      {mergeRecoveryOpen && props.onListMergeRecovery && props.onRecoverNoteMerge && <MergeRecoveryDialog key={`${snapshot.vault?.id}:${snapshot.vault?.generation}`} onList={props.onListMergeRecovery} onRecover={props.onRecoverNoteMerge} onClose={() => setMergeRecoveryOpen(false)} />}
      {bookmarkDialog !== null && snapshot.path !== null && (
        <BookmarkDialog
          key={`${snapshot.path}:${bookmarkDialog.mode}:${bookmarkDialog.mode === 'edit' ? bookmarkDialog.id : 'new'}`}
          bookmarks={activeBookmarks}
          groups={bookmarkGroupOptions}
          initialBookmarkId={bookmarkDialog.mode === 'edit' ? bookmarkDialog.id : null}
          mode={bookmarkDialog.mode}
          path={snapshot.path}
          onCancel={() => { setBookmarkDialog(null) }}
          onRemove={id => props.onRemoveBookmark?.(id) ?? false}
          onSubmit={(id, title, group) => id === null
            ? props.onAddBookmark?.(title, group) ?? false
            : props.onEditBookmark?.(id, title, group) ?? false}
        />
      )}
</>
  const editor = (<section aria-label="Note Editor" className={`tocktutor-editor relative grid h-full min-h-0 min-w-0 ${noteSearchMode === null ? 'grid-rows-[40px_minmax(0,1fr)]' : 'grid-rows-[40px_auto_minmax(0,1fr)]'} overflow-hidden bg-[var(--tt-panel)]`} id={props.paneOnly ? `tocktutor-note-editor-${snapshot.focusedPaneId}` : 'tocktutor-note-editor'} role="tabpanel">
          <header className="tocktutor-editor-header relative flex min-w-0 items-center justify-center px-2.5">
            <nav aria-label="Note History" className="tocktutor-history absolute left-2 flex items-center gap-1">
              <Button unstyled aria-label="Go Back" className="size-7 border-0 bg-transparent p-1.5 text-[var(--tt-muted)] disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-[var(--tt-accent)]" disabled={snapshot.canGoBack !== true} onClick={props.onBack} type="button"><WorkbenchGlyph kind="back" /></Button>
              <Button unstyled aria-label="Go Forward" className="size-7 border-0 bg-transparent p-1.5 text-[var(--tt-muted)] disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-[var(--tt-accent)]" disabled={snapshot.canGoForward !== true} onClick={props.onForward} type="button"><WorkbenchGlyph kind="forward" /></Button>
            </nav>
            <h2 className="m-0 max-w-[calc(100%-152px)] truncate text-[13px] font-medium text-[var(--tt-muted)]">{noteTitle(snapshot.path)}</h2>
            <div className="tocktutor-editor-actions absolute right-2.5 flex items-center gap-1 [&>button]:inline-flex [&>button]:h-7 [&>button]:w-[26px] [&>button]:items-center [&>button]:justify-center [&>button]:border-0 [&>button]:bg-transparent [&>button]:p-0 [&>button]:text-[var(--tt-muted)]">
              {snapshot.documentKind === 'markdown' ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      unstyled
                      aria-label={snapshot.mode === 'reading' ? 'Switch to Editing View' : 'Switch to Reading View'}
                      disabled={snapshot.path === null}
                      onClick={toggleReadingView}
                      type="button"
                    >{snapshot.mode === 'reading' ? <Pencil aria-hidden="true" /> : <BookOpen aria-hidden="true" />}</Button>
                  </TooltipTrigger>
                  <TooltipContent>{snapshot.mode === 'reading' ? 'Switch to Editing View' : 'Switch to Reading View'}</TooltipContent>
                </Tooltip>
              ) : (
                <Button unstyled
                  aria-label={snapshot.mode === 'source' ? previewLabel : sourceLabel}
                  onClick={() => { props.onMode(snapshot.mode === 'source' ? 'reading' : 'source') }}
                  type="button"
                ><WorkbenchGlyph kind="pencil" /></Button>
              )}
              <DropdownMenu modal={false}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <DropdownMenuTrigger asChild>
                      <Button
                        unstyled
                        aria-label="More Note Actions"
                        className="inline-flex h-7 w-[26px] items-center justify-center border-0 bg-transparent p-0 text-[var(--tt-muted)] aria-expanded:bg-[var(--tockteam-shell-chrome,var(--tt-panel))]"
                        type="button"
                      ><WorkbenchGlyph kind="more" /></Button>
                    </DropdownMenuTrigger>
                  </TooltipTrigger>
                  <TooltipContent>More Note Actions</TooltipContent>
                </Tooltip>
                {/* Existing Desktop shell metric: 40px titlebar + 8px edge gap keeps the menu below it. */}
                <DropdownMenuContent
                  align="end"
                  alignOffset={26}
                  className="max-h-(--radix-dropdown-menu-content-available-height) w-max min-w-[196px] max-w-[min(360px,calc(100vw-16px))] overflow-y-auto rounded-[8px] border border-[var(--dsw-alias-border-l2,CanvasText)] bg-[var(--tockteam-shell-chrome,var(--tt-panel))] p-1.5 text-[var(--dsw-alias-label-primary,#27272a)] shadow-xl [font:14px/1.45_ui-sans-serif,-apple-system,BlinkMacSystemFont,'Segoe_UI',sans-serif]"
                  collisionPadding={{ bottom: 8, left: 8, right: 8, top: 48 }}
                  onCloseAutoFocus={event => {
                    const current = props.paneController?.getSnapshot()
                    if (current && current.focusedPaneId !== snapshot.focusedPaneId) event.preventDefault()
                  }}
                  portalled={false}
                  sideOffset={6}
                  unstyled
                >
                  {snapshot.documentKind === 'markdown' && (
                    <>
                      <DropdownMenuCheckboxItem checked={snapshot.settings?.backlinksInDocument ?? false} className={NOTE_ACTION_CLASS} disabled={snapshot.settings === undefined} onSelect={() => { props.onSettingsChange?.({ backlinksInDocument: !(snapshot.settings?.backlinksInDocument ?? false) }) }}><Link aria-hidden="true" /><span>Backlinks in Document</span></DropdownMenuCheckboxItem>
                      <DropdownMenuGroup aria-label="Editor Mode">
                        <DropdownMenuItem className={NOTE_ACTION_CLASS} onSelect={toggleReadingView}>{snapshot.mode === 'reading' ? <Pencil aria-hidden="true" /> : <BookOpen aria-hidden="true" />}<span>{snapshot.mode === 'reading' ? 'Editing View' : 'Reading View'}</span></DropdownMenuItem>
                        <DropdownMenuCheckboxItem checked={snapshot.mode === 'source'} className={NOTE_ACTION_CLASS} onSelect={() => { props.onMode(snapshot.mode === 'source' ? 'live-preview' : 'source') }}><CodeXml aria-hidden="true" /><span>Source Mode</span></DropdownMenuCheckboxItem>
                      </DropdownMenuGroup>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  <DropdownMenuGroup>
                    <DropdownMenuItem className={NOTE_ACTION_CLASS} disabled={snapshot.path === null || snapshot.panes.length >= MAX_PANE_GROUPS || props.onSplitPane === undefined} onSelect={() => { props.onSplitPane?.(snapshot.focusedPaneId, 'horizontal') }}><SquareSplitHorizontal aria-hidden="true" /><span>Split Right</span></DropdownMenuItem>
                    <DropdownMenuItem className={NOTE_ACTION_CLASS} disabled={snapshot.path === null || snapshot.panes.length >= MAX_PANE_GROUPS || props.onSplitPane === undefined} onSelect={() => { props.onSplitPane?.(snapshot.focusedPaneId, 'vertical') }}><SquareSplitVertical aria-hidden="true" /><span>Split Down</span></DropdownMenuItem>
                    {snapshot.panes.length > 1 && <DropdownMenuItem className={NOTE_ACTION_CLASS} onSelect={() => { props.onClosePane?.(snapshot.focusedPaneId) }}><X aria-hidden="true" /><span>Close Pane</span></DropdownMenuItem>}
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  {props.nativeNoteActions != null && <>
                    <DropdownMenuGroup>
                      <DropdownMenuItem className={NOTE_ACTION_CLASS} disabled={props.nativeNoteActions.disabled || snapshot.path === null || snapshot.vault === null || props.nativeNoteActions.activePath !== snapshot.path || !sameVault(props.nativeNoteActions.vault, snapshot.vault)} onSelect={() => { props.nativeNoteActions?.run('open-window') }}><PictureInPicture2 aria-hidden="true" /><span>Open in New Window</span></DropdownMenuItem>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator />
                  </>}
                  <DropdownMenuGroup>
                    <DropdownMenuItem aria-label="Rename Note" className={NOTE_ACTION_CLASS} disabled={snapshot.documentKind !== 'markdown' || props.onRenameTitle === undefined} onSelect={() => { setNoteAction('rename') }}><PenLine aria-hidden="true" /><span>Rename Note…</span></DropdownMenuItem>
                    <DropdownMenuItem aria-label="Move Note" className={NOTE_ACTION_CLASS} disabled={snapshot.documentKind !== 'markdown' || props.onMoveNote === undefined} onSelect={() => { setNoteAction('move') }}><FolderTree aria-hidden="true" /><span>Move Note…</span></DropdownMenuItem>
                    <DropdownMenuItem className={NOTE_ACTION_CLASS} disabled={snapshot.path === null || (activeBookmarks.length === 0 ? props.onAddBookmark === undefined : props.onEditBookmark === undefined)} onSelect={openBookmarkEditor}><Bookmark aria-hidden="true" /><span>{bookmarkActionLabel}</span></DropdownMenuItem>
                    {props.onPrepareNoteMerge && <DropdownMenuItem className={NOTE_ACTION_CLASS} disabled={snapshot.path === null || snapshot.documentKind !== 'markdown'} onSelect={() => setMergeOpen(true)}><Merge aria-hidden="true" /><span>Merge Entire Note With…</span></DropdownMenuItem>}
                    <DropdownMenuItem className={NOTE_ACTION_CLASS} disabled={snapshot.documentKind !== 'markdown' || snapshot.path === null || props.onSetProperty === undefined} onSelect={() => { setNoteAction('property') }}><CirclePlus aria-hidden="true" /><span>Add Property</span></DropdownMenuItem>
                    {props.nativeNoteActions != null && <DropdownMenuItem aria-label="Export PDF" className={NOTE_ACTION_CLASS} disabled={props.nativeNoteActions.disabled || snapshot.path === null || snapshot.vault === null || props.nativeNoteActions.activePath !== snapshot.path || !sameVault(props.nativeNoteActions.vault, snapshot.vault)} onSelect={() => { props.nativeNoteActions?.run('export-pdf') }}><FileDown aria-hidden="true" /><span>Export PDF…</span></DropdownMenuItem>}
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem className={NOTE_ACTION_CLASS} disabled={!noteSearchAvailable} onSelect={() => { openNoteSearch('find') }}><FileSearch aria-hidden="true" /><span>Find…</span></DropdownMenuItem>
                    <DropdownMenuItem className={NOTE_ACTION_CLASS} disabled={!noteSearchAvailable} onSelect={() => { openNoteSearch('replace') }}><Replace aria-hidden="true" /><span>Replace…</span></DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger className={NOTE_ACTION_CLASS} disabled={snapshot.path === null || (props.onCopyGraphPath === undefined && !nativeNoteActionAvailable)}><Clipboard aria-hidden="true" /><span>Copy Path</span></DropdownMenuSubTrigger>
                      <DropdownMenuSubContent unstyled className={NOTE_SUBMENU_CLASS}>
                        <DropdownMenuItem className={NOTE_ACTION_CLASS} disabled={snapshot.path === null || props.onCopyGraphPath === undefined} onSelect={() => { if (snapshot.path !== null) props.onCopyGraphPath?.(snapshot.path) }}><Clipboard aria-hidden="true" /><span>Copy Relative Path</span></DropdownMenuItem>
                        <DropdownMenuItem className={NOTE_ACTION_CLASS} disabled={!nativeNoteActionAvailable} onSelect={() => { props.nativeNoteActions?.run('copy-absolute') }}><Clipboard aria-hidden="true" /><span>Copy Absolute Path</span></DropdownMenuItem>
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger className={NOTE_ACTION_CLASS} disabled={snapshot.documentKind !== 'markdown' || !props.paneController || (snapshot.panes.length >= MAX_PANE_GROUPS && propertyPanes.length === 0)}><Link aria-hidden="true" /><span>Open Linked View</span></DropdownMenuSubTrigger>
                      <DropdownMenuSubContent unstyled className={NOTE_SUBMENU_CLASS} collisionPadding={{ top: 48, bottom: 8, left: 8, right: 8 }}>
                        <DropdownMenuGroup>
                          {LINKED_VIEW_KINDS.map(kind => <DropdownMenuItem key={kind} className={NOTE_ACTION_CLASS} disabled={snapshot.panes.length >= MAX_PANE_GROUPS && (kind !== 'properties' || !propertyPanes.some(pane => pane.linkedView?.sourceGroupId === snapshot.focusedPaneId && pane.activePath === snapshot.path))} onSelect={() => {
                            openLinkedNoteView(kind)
                          }}>{kind === 'graph' ? <Network aria-hidden="true" /> : kind === 'outline' || kind === 'properties' ? <ListTree aria-hidden="true" /> : <Link2 aria-hidden="true" />}<span>{LINKED_VIEW_TITLES[kind]}</span></DropdownMenuItem>)}
                        </DropdownMenuGroup>
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    {props.nativeNoteActions != null && <DropdownMenuItem className={NOTE_ACTION_CLASS} disabled={props.nativeNoteActions.disabled || snapshot.path === null || snapshot.vault === null || props.nativeNoteActions.activePath !== snapshot.path || !sameVault(props.nativeNoteActions.vault, snapshot.vault)} onSelect={() => { props.nativeNoteActions?.run('reveal') }}><ExternalLink aria-hidden="true" /><span>Reveal in Finder</span></DropdownMenuItem>}
                    <DropdownMenuItem className={NOTE_ACTION_CLASS} disabled={snapshot.path === null || props.onRevealFile === undefined} onSelect={requestReveal}><FolderOpen aria-hidden="true" /><span>Reveal Note in Navigation</span></DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem className={`${NOTE_ACTION_CLASS} tocktutor-note-trash text-[color:color-mix(in_srgb,var(--dsw-alias-state-error-primary),var(--dsw-alias-label-primary)_20%)]!`} disabled={snapshot.path === null || props.onTrashCurrent === undefined} onSelect={() => { props.onTrashCurrent?.() }}><Trash2 aria-hidden="true" /><span>Move Note to Trash</span></DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>
          {noteSearchMode !== null && (
            <NoteFindReplaceStrip
              mode={noteSearchMode}
              onClose={closeNoteSearch}
              onQueryChange={query => {
                pendingNoteSearchRequestRef.current = null
                noteSearchRequestIdRef.current += 1
                setNoteSearchQuery(query)
                setNoteSearchState({ current: null, query, total: 0 })
                setNoteSearchRequest(null)
              }}
              onRequest={requestNoteSearch}
              onReplacementChange={setNoteSearchReplacement}
              query={noteSearchQuery}
              replacement={noteSearchReplacement}
              state={noteSearchState}
              {...(noteSearchTransition === undefined ? {} : { transitionNotice: noteSearchTransition })}
            />
          )}
          <div
            aria-label="Editor Attachment Drop Zone"
            data-document-backlinks={snapshot.settings?.backlinksInDocument === true}
            data-readable-line-length={snapshot.settings?.readableLineLength !== false}
            className="tocktutor-editor-body relative min-h-0 overflow-auto pb-[var(--tt-footer-height)] data-[document-backlinks=true]:[&>section]:min-h-0 data-[readable-line-length=false]:[&_.cm-content]:max-w-none! data-[readable-line-length=false]:[&_.milkdown_.ProseMirror]:max-w-none! data-[readable-line-length=false]:[&_.tocktutor-reading]:max-w-none! data-[readable-line-length=false]:[&_.tocktutor-properties-compact]:max-w-none! data-[readable-line-length=false]:[&_.tocktutor-source-title]:max-w-none!"
            onDrop={event => {
              if (event.defaultPrevented || event.dataTransfer.files.length === 0) return
              event.preventDefault()
              props.onAttachFiles?.(event.dataTransfer.files)
            }}
            onPaste={event => {
              if (event.defaultPrevented || event.clipboardData.files.length === 0) return
              event.preventDefault()
              props.onAttachFiles?.(event.clipboardData.files)
            }}
          >
            {snapshot.mergeRecoveryPending && props.onListMergeRecovery && <Alert><p>Merge Recovery Needs Attention</p><Button variant="outline" onClick={() => setMergeRecoveryOpen(true)}>Review Merge Recovery</Button></Alert>}
            {snapshot.message.startsWith('This pane changed in another view.') && <Alert role="alert">{snapshot.message}</Alert>}
            {snapshot.path === null ? (
              <Empty unstyled className="tocktutor-empty absolute top-[45%] left-1/2 w-full max-w-[420px] -translate-1/2 p-8 text-center">
                <EmptyHeader unstyled>
                  <p className="tocktutor-kicker mb-0.5 text-[11px] font-[650] tracking-[.08em] text-[var(--tt-muted)] uppercase">Ready When You Are</p>
                  <EmptyTitle unstyled aria-level={2} className="text-xl font-bold" role="heading">No File Is Open</EmptyTitle>
                  <EmptyDescription unstyled className="text-[var(--tt-muted)]">Open a note or create a new one to get started.</EmptyDescription>
                </EmptyHeader>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Button disabled={!props.onOpenSearch} onClick={() => openSearch()} variant="outline">Open Note</Button>
                  <Button disabled={!props.onNewNote} onClick={props.onNewNote} variant="outline">Create Note</Button>
                </div>
              </Empty>
            ) : props.paneOnly && snapshot.revision === null ? <Alert unstyled>Loading this note…</Alert> : snapshot.mode === 'source' ? (
              <div className="flex h-full min-h-0 flex-col">
                <SourceEditor
                  ariaLabel={sourceLabel}
                  editorViewRef={sourceEditorViewRef}
                  cursorCommandRef={sourceCursorCommandRef}
                  captureReplacementRef={sourceReplacementRef}
                  className="h-full"
                  content={snapshot.source}
                  localEditRevision={snapshot.localEditRevision}
                  key={`${snapshot.path}:${snapshot.editorReset ?? 0}`}
                  onContentChange={props.onEdit}
                  {...(props.onRenameTitle === undefined ? {} : { onRenameTitle: props.onRenameTitle })}
                  {...(noteSearchMode === null ? {} : { onSearchState: onNoteSearchState })}
                  onSelectionChange={selection => { props.onSelectionChange?.(selection.main.from, selection.main.to) }}
                  {...(noteSearchMode === null ? {} : { searchCurrentIndex: noteSearchState.current, searchQuery: noteSearchQuery, searchRequest: activeNoteSearchRequest })}
                  selectionRequest={snapshot.selectionRequest}
                  {...(snapshot.embeds === undefined ? {} : { resolvedEmbeds: snapshot.embeds })}
                  showLineNumbers={snapshot.settings?.lineNumbers === true}
                  spellCheck={snapshot.settings?.spellCheck !== false}
                  title={noteTitle(snapshot.path)}
                />
              </div>
            ) : snapshot.mode === 'live-preview' && snapshot.documentKind === 'markdown' ? (
              <LivePreviewView
                key={`${snapshot.path}:${snapshot.editorReset ?? 0}`}
                documentKey={snapshot.path}
                commandRef={liveCommandRef}
                paletteActionsRef={livePaletteRef}
                insertTextRef={liveInsertTextRef}
                {...(props.onUploadImage === undefined ? {} : { onUploadImage: props.onUploadImage })}
                slashLinks={props.paneController?.slashLinkContext(snapshot.focusedPaneId)}
                onOpenInternalLink={(target, kind) => { void props.onOpenInternalLink?.(target, kind) }}
                localEditRevision={snapshot.localEditRevision}
                embeds={snapshot.embeds}
                declaredTypes={props.paneController?.getObsidianPropertyTypes()}
                onAddProperty={key => props.onSetProperty?.(key, '') ?? false}
                onRenameProperty={propertyActions?.rename}
                onRemoveProperty={propertyActions?.remove}
                propertyDrafts={props.paneController?.getPropertyDrafts(snapshot.focusedPaneId)}
                suggestions={props.paneController?.getPropertySuggestions()}
                onChangePropertyType={propertyActions?.changeType}
                onEdit={props.onEdit}
                onEditSource={() => { props.onMode('source') }}
                {...(props.onRenameTitle === undefined ? {} : { onRenameTitle: props.onRenameTitle })}
                {...(props.onOpenExternalUrl === undefined ? {} : { onOpenExternalUrl: props.onOpenExternalUrl })}
                {...(noteSearchMode === null ? {} : { onSearchState: onNoteSearchState })}
                onSelectionChange={selection => { props.onSelectionChange?.(selection.from, selection.to) }}
                {...(props.onSetProperty === undefined ? {} : { onSetProperty: props.onSetProperty })}
                {...(noteSearchMode === null ? {} : { searchCurrentIndex: noteSearchState.current, searchQuery: noteSearchQuery, searchRequest: activeNoteSearchRequest })}
                onToggleTask={props.onToggleTask}
                source={snapshot.source}
                spellCheck={snapshot.settings?.spellCheck !== false}
                title={noteTitle(snapshot.path)}
              />
            ) : snapshot.documentKind === 'canvas' ? (
              <CanvasBoard
                disabled={snapshot.revision === null || props.onCanvasChange === undefined}
                onChange={change => { props.onCanvasChange?.(change) }}
                revision={snapshot.revision ?? 'unavailable'}
                source={snapshot.source}
              />
            ) : snapshot.documentKind === 'base' ? (
              <ExecutableBaseView
                key={`${snapshot.vault?.id}:${snapshot.vault?.generation}:${snapshot.path}`}
                activeView={baseView}
                {...(baseFile === undefined ? {} : { baseFile })}
                files={snapshot.baseFiles ?? []}
                loadStatus={snapshot.baseStatus}
                onRetry={props.onBaseRetry}
                onActiveViewChange={setBaseView}
                {...(props.onBaseSourceChange === undefined ? {} : { onSourceChange: props.onBaseSourceChange })}
                {...(props.onBaseNewNote === undefined ? {} : { onNewNote: () => setBaseNoteOpen(true) })}
                onSearchChange={(view, search) => { setBaseSearches(current => ({ ...current, [view]: search })) }}
                searches={baseSearches}
                {...(props.onBaseCopy === undefined ? {} : { onCopy: props.onBaseCopy })}
                {...(props.onBaseEdit === undefined ? {} : { onEdit: props.onBaseEdit })}
                {...(props.onBaseExport === undefined ? {} : { onExport: props.onBaseExport })}
                source={snapshot.source}
              />
            ) : snapshot.documentKind === 'markdown' ? (
              <RichReadingView
                declaredTypes={props.paneController?.getObsidianPropertyTypes()}
                embeds={snapshot.embeds}
                key={snapshot.path}
                onAddProperty={key => props.onSetProperty?.(key, '') ?? false}
                {...(props.onOpenExternalUrl === undefined ? {} : { onOpenExternalUrl: props.onOpenExternalUrl })}
                {...(props.onOpenInternalLink === undefined ? {} : { onOpenInternalLink: props.onOpenInternalLink })}
                {...(noteSearchMode === null ? {} : { onSearchState: onNoteSearchState, searchCurrentIndex: noteSearchState.current, searchQuery: noteSearchQuery, searchRequest: activeNoteSearchRequest })}
                {...(props.onSetProperty === undefined ? {} : { onSetProperty: props.onSetProperty })}
                onToggleTask={props.onToggleTask}
                source={snapshot.source}
                title={noteTitle(snapshot.path)}
              />
            ) : (
              <Alert unstyled>Reading view is unavailable.</Alert>
            )}
            {snapshot.path !== null && snapshot.documentKind === 'markdown' && snapshot.settings?.backlinksInDocument && (
              <section aria-label="Backlinks in Document" className="mx-auto mt-6 w-[calc(100%-48px)] max-w-[700px] border-t border-[var(--tt-border)] py-6 text-[var(--tt-text)]">
                <h2 className="mb-3 text-sm font-medium">Backlinks</h2>
                <NoteBacklinks key={`${snapshot.vault?.id}:${snapshot.vault?.generation}:${snapshot.focusedPaneId}:${focusedPane?.activeTabId ?? ''}:${snapshot.path}`} links={snapshot.links?.path === snapshot.path && snapshot.links?.generation === snapshot.vault?.generation ? snapshot.links : null} loading={snapshot.linksLoading === true} onRetry={props.onLoadRelationships} onSelect={props.onSelect} />
              </section>
            )}
          </div>
        </section>)
  if (props.paneOnly) return <TooltipProvider><div className="flex h-full min-h-0 min-w-0 flex-col" data-pane-id={snapshot.focusedPaneId}
    onPointerDownCapture={() => { props.onFocusPane?.(snapshot.focusedPaneId) }}
    onFocusCapture={() => { props.onFocusPane?.(snapshot.focusedPaneId) }}
    onKeyDown={event => {
      const primary = /Mac|iPhone|iPad/u.test(globalThis.navigator?.platform ?? '') ? event.metaKey : event.ctrlKey
      if (event.defaultPrevented || !primary || event.altKey || event.shiftKey || !noteSearchAvailable) return
      if (event.key.toLowerCase() !== 'f' && event.key.toLowerCase() !== 'h') return
      event.preventDefault()
      openNoteSearch(event.key.toLowerCase() === 'h' ? 'replace' : 'find')
    }}
  >{noteDialogs}{props.paneTabs && focusedPane && <div data-pane-tabs={focusedPane.id} className="flex h-10 shrink-0 items-center overflow-hidden bg-[var(--tockteam-shell-chrome,var(--tt-panel))] px-2"><PaneTabs {...props} pane={focusedPane} /></div>}<div className="min-h-0 flex-1">{editor}</div></div></TooltipProvider>
  return (
    <TooltipProvider>
      <main
        aria-label="TockTutor Workbench"
        onKeyDown={event => {
          if (event.defaultPrevented) return
          const isMac = /Mac|iPhone|iPad/u.test(globalThis.navigator?.platform ?? '')
          const primary = isMac ? event.metaKey : event.ctrlKey
          if (!primary || event.altKey || event.shiftKey || !noteSearchAvailable) return
          const key = event.key.toLocaleLowerCase()
          if (key !== 'f' && key !== 'h') return
          event.preventDefault()
          openNoteSearch(key === 'h' ? 'replace' : 'find')
        }}
      className="tocktutor-workbench tocktutor-icons h-full min-h-0 box-border bg-[var(--tt-bg)] pt-0 text-[var(--tt-text)] [--tt-accent:var(--dsw-alias-brand-primary,#533afd)] [--tt-bg:var(--dsw-alias-bg-base,#fff)] [--tt-border:var(--dsw-alias-border-l1,var(--dsw-alias-border-subtle,#e1e3e7))] [--tt-footer-height:28px] [--tt-muted:var(--dsw-alias-label-secondary,#71717a)] [--tt-panel:var(--dsw-alias-bg-layer-1,#fff)] [--tt-selected:color-mix(in_srgb,var(--tt-accent)_14%,var(--tt-panel))] [--tt-text:var(--dsw-alias-label-primary,#27272a)] [font:14px/1.45_ui-sans-serif,-apple-system,BlinkMacSystemFont,'Segoe_UI',sans-serif] [&_*]:box-border [&_*::after]:box-border [&_*::before]:box-border [&_[hidden]]:!hidden [&_button]:text-inherit [&_button]:[font:inherit] [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-[var(--tt-accent)] [&_input:focus-visible]:outline-2 [&_input:focus-visible]:outline-offset-2 [&_input:focus-visible]:outline-[var(--tt-accent)] [&_svg]:block [&_svg]:size-4 [&_textarea:focus-visible]:outline-2 [&_textarea:focus-visible]:outline-offset-2 [&_textarea:focus-visible]:outline-[var(--tt-accent)] motion-reduce:[&_*]:!scroll-auto motion-reduce:[&_*]:!delay-0 motion-reduce:[&_*]:!duration-0 motion-reduce:[&_*::after]:!delay-0 motion-reduce:[&_*::after]:!duration-0 motion-reduce:[&_*::before]:!delay-0 motion-reduce:[&_*::before]:!duration-0"
      data-focus-mode={snapshot.focusMode === true}
      data-phase={snapshot.phase}
      tabIndex={-1}
    >
      {titlebar !== null && (props.titlebarTarget === undefined ? titlebar : createPortal(titlebar, props.titlebarTarget))}
      {snapshot.dispatchDialog !== null && (
        <NativeDispatchDialog
          kind={snapshot.dispatchDialog}
          onCancel={() => { props.onCancelDispatch?.() }}
          onSubmit={draft => { props.onSubmitDispatch?.(draft) }}
        />
      )}
      {props.active !== false && attachmentPreviewFromFiles && <AttachmentPreviewDialog
        path={snapshot.attachmentPreviewPath ?? snapshot.attachmentPreview?.path ?? null}
        status={snapshot.attachmentPreviewStatus ?? (snapshot.attachmentPreview ? 'ready' : 'idle')}
        error={snapshot.attachmentPreviewError ?? null}
        preview={snapshot.attachmentPreview ?? null} onClose={() => {
        if (props.onCloseAttachmentPreview) props.onCloseAttachmentPreview()
        else props.paneController?.closeAttachmentPreview()
      }} returnFocusRef={attachmentPreviewOpener} />}
      {noteDialogs}
      {snapshot.recoveryOpen === true && props.active !== false && (
        <FileRecoveryDialog
          {...props}
          snapshot={props.paneController?.getRecoverySnapshot() ?? snapshot}
          onClose={() => { if (props.onCloseRecovery) props.onCloseRecovery(); else void props.paneController?.setRecoveryOpen(false) }}
          onRefresh={() => { if (props.onRefreshRecovery) props.onRefreshRecovery(); else void props.paneController?.setRecoveryOpen(true) }}
          onCloseAutoFocus={event => {
            event.preventDefault()
            const opener = recoveryOpener.current
            recoveryOpener.current = null
            if (!recoveryActive.current || !ownsPaletteContext()) return
            if (opener?.isConnected === true && opener.closest('[aria-hidden="true"], [inert]') === null) opener.focus()
            else props.onFocusEditor?.()
          }}
        />
      )}
      {visiblePalette === 'commands' && (
        <WorkbenchCommandPalette
          commands={paletteCommands.map(command => ({ ...command, run: command.run === undefined ? undefined : () => { if (ownsPaletteContext()) command.run!() } }))}
          canGoBack={snapshot.canGoBack === true}
          canGoForward={snapshot.canGoForward === true}
          canReopen={(snapshot.recentlyClosed?.length ?? 0) > 0}
          editorEnabled={snapshot.documentKind === 'markdown' && snapshot.mode !== 'reading'}
          onBack={props.onBack}
          onClose={handoff => { paletteHandingOff.current = handoff === true; setPaletteView(null); props.onCloseCommandPalette?.() }}
          onCloseAutoFocus={restorePaletteOpener}
          onOpenAutoFocus={rememberPaletteOpener}
          onEditorCommand={runEditorCommand}
          onForward={props.onForward}
          onNewNote={props.onNewNote}
          onReopen={props.onReopenClosedTab}
          onSearch={() => { openSearch() }}
          onToggleFocus={props.onToggleFocusMode}
          onOpenView={openNavigation}
          canMergeRecovery={!!(props.onListMergeRecovery && props.onRecoverNoteMerge && snapshot.vault)}
        />
      )}
      {visiblePalette === 'notes' && (
        <WorkbenchNoteSearchPalette
          onClose={navigation => { paletteNavigating.current = navigation === true; setPaletteView(null); props.onCloseCommandPalette?.(); props.onCloseSearch?.() }}
          onCloseAutoFocus={restorePaletteOpener}
          onCommands={() => { setPaletteView('commands'); props.onOpenCommandPalette?.(); props.onCloseSearch?.() }}
          onOpenAutoFocus={rememberPaletteOpener}
          onLoadMoreSearch={props.onLoadMoreSearch}
          onQuickAnswer={props.onQuickAnswer}
          onCancelQuickAnswer={props.onCancelQuickAnswer}
          onRetryQuickAnswer={props.onRetryQuickAnswer}
          onRunSearch={props.onRunSearch}
          onSearchActiveMove={props.onSearchActiveMove}
          onSearchActiveSet={props.onSearchActiveSet}
          onSearchChange={props.onSearchChange}
          onSearchMode={props.onSearchMode}
          onSearchFilters={props.onSearchFilters}
          onSelect={props.onSelect}
          onSelectSearchMatch={props.onSelectSearchMatch}
          snapshot={snapshot}
        />
      )}
      <div
        className="tocktutor-grid relative grid h-full min-h-0 grid-cols-[var(--tockteam-primary-sidebar-width,280px)_minmax(0,1fr)_auto_auto] transition-[grid-template-columns] duration-300 ease-out [&>.tocktutor-right-panel]:pb-[var(--tt-footer-height)]"
        style={{
          gridTemplateColumns: contentColumns,
          transitionDuration: shouldAnimateSidebarColumns ? undefined : '0ms',
          '--tocktutor-sidebar-width': `${String(sidebarWidth)}px`,
        } as CSSProperties}
      >
        <aside
          aria-hidden={!effectiveSidebarOpen}
          aria-label={showSidebarBookmarks ? 'Bookmarks Sidebar' : showSidebarSearch ? 'Vault Search' : 'Files'}
          className="tocktutor-sidebar grid min-h-0 grid-rows-[40px_minmax(0,1fr)_var(--tt-footer-height)] overflow-hidden border-r border-[var(--tt-border)] bg-[var(--tockteam-shell-chrome,var(--tt-panel))] data-[open=false]:invisible data-[open=false]:[transition:visibility_0s_linear_300ms]"
          data-open={effectiveSidebarOpen}
          {...(effectiveSidebarOpen ? {} : { inert: '' })}
        >
          <header className="tocktutor-sidebar-header flex items-center border-b border-[var(--tt-border)] px-2.5">
            <h1 className="m-0 text-sm font-semibold">{showSidebarBookmarks ? 'Bookmarks' : showSidebarSearch ? 'Search' : 'Files'}</h1>
            {!showSidebarSearch && !showSidebarBookmarks && <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild><Button unstyled aria-label="Add to Files" className="ml-auto flex size-7 items-center justify-center rounded border-0 bg-transparent p-0 hover:bg-[var(--tt-selected)] [-webkit-app-region:no-drag]" disabled={!snapshot.vault} type="button"><Plus aria-hidden="true" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" unstyled portalled={false} className="min-w-40 rounded-lg border border-border bg-[var(--tockteam-shell-chrome,var(--dsw-alias-bg-layer-1))] p-1.5 text-foreground shadow-xl">
                <DropdownMenuItem disabled={!props.onNewNote} onSelect={() => props.onNewNote?.()}><FileText aria-hidden="true" /><span>New Note</span></DropdownMenuItem>
                <DropdownMenuItem disabled={!props.onNewBase} onSelect={() => props.onNewBase?.('')}><Plus aria-hidden="true" /><span>New Base</span></DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>}
          </header>
          <div className="tocktutor-sidebar-content min-h-0 overflow-auto px-[5px] py-[3px]">
            {showSidebarBookmarks ? <WorkbenchBookmarks snapshot={snapshot} onOpenBookmark={openBookmark} onOpenExternalUrl={props.onOpenExternalUrl} onRemoveBookmark={props.onRemoveBookmark} /> : showSidebarSearch ? <SidebarSearch snapshot={snapshot} onChange={props.onSearchChange} onRun={props.onRunSearch} onLoadMore={props.onLoadMoreSearch} onSelect={props.onSelectSearchMatch} /> : <nav aria-label="Vault Notes" ref={treeRef}>
              {snapshot.phase === 'loading' && <p className="mx-1 my-[7px] text-xs text-[var(--tt-muted)]">Loading notes…</p>}
              {snapshot.phase === 'inactive' && <Alert unstyled className="mx-1 my-[7px] text-xs text-[color-mix(in_srgb,var(--tt-muted)_90%,var(--tt-text))]">No Active Vault</Alert>}
              {snapshot.phase === 'error' && <Alert unstyled className="mx-1 my-[7px] text-xs text-[color-mix(in_srgb,var(--tt-muted)_90%,var(--tt-text))]">{snapshot.message}</Alert>}
              {snapshot.phase === 'ready' && snapshot.treeComplete === false && <p className="mx-1 my-[7px] text-xs text-muted-foreground" role="status">This file list is incomplete. Some files may be missing.</p>}
              {snapshot.phase === 'ready' && snapshot.treeComplete !== false && !visibleTreeEntries.some(entry => entry.kind !== 'directory') && <p className="mx-1 my-[7px] text-xs text-[var(--tt-muted)]">No supported files found.</p>}
              <ul className="tocktutor-tree m-0 list-none p-0">
                <TreeEntries menuPath={sidebarMenu?.target.path} onContextMenu={props.paneController ? (path, anchor) => { if (snapshot.vault) setSidebarMenu({ target: { path, vault: snapshot.vault }, anchor }) } : undefined} onFolderContextMenu={props.onNewBase ? (folder, anchor) => setFolderMenu({ folder, anchor }) : undefined} entries={visibleTreeEntries} onPreviewAttachment={props.onPreviewAttachment || props.paneController ? previewFromFiles : undefined} onSelect={props.onSelect} path={snapshot.path} revealPath={revealPath} />
              </ul>
            </nav>}
          </div>
          <div className="flex min-w-0 items-center">
            <div className="min-w-0 flex-1"><WorkbenchVaultDialog
              openRequest={vaultDialogRequest}
              onCreateManagedVault={props.onCreateManagedVault}
              renderVaultActions={props.renderVaultActions}
              vault={snapshot.vault}
              vaultDisplayPath={snapshot.vaultDisplayPath ?? null}
              vaultName={snapshot.vaultName ?? null}
            /></div>
            <DropdownMenu modal={false}>
              <Tooltip><TooltipTrigger asChild><DropdownMenuTrigger asChild><Button unstyled aria-label="Workspace" ref={workspaceTriggerRef} className="flex size-7 shrink-0 items-center justify-center rounded border-0 bg-transparent p-0 text-muted-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring [&_svg]:size-[18px]" type="button"><PanelsTopLeft aria-hidden="true" /></Button></DropdownMenuTrigger></TooltipTrigger><TooltipContent>Workspace</TooltipContent></Tooltip>
              <DropdownMenuContent unstyled aria-label="Workspace" side="top" align="end" className={NOTE_SUBMENU_CLASS} collisionPadding={{ top: 48, bottom: 8, left: 8, right: 8 }}>
                <DropdownMenuGroup>
                  {WORKSPACE_VIEWS.map(([view, label, Icon]) => <DropdownMenuItem key={view} className={NOTE_ACTION_CLASS} onSelect={() => openNavigation(view)}><Icon aria-hidden="true" /><span>{label}</span></DropdownMenuItem>)}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup><DropdownMenuSub>
                  <DropdownMenuSubTrigger className={NOTE_ACTION_CLASS}><FileClock aria-hidden="true" /><span>Recovery</span></DropdownMenuSubTrigger>
                  <DropdownMenuSubContent unstyled className={NOTE_SUBMENU_CLASS} collisionPadding={{ top: 48, bottom: 8, left: 8, right: 8 }}><DropdownMenuGroup>
                    <DropdownMenuItem className={NOTE_ACTION_CLASS} onSelect={() => openNavigation('recovery')}><FileClock aria-hidden="true" /><span>File Recovery</span></DropdownMenuItem>
                    <DropdownMenuItem className={NOTE_ACTION_CLASS} disabled={!props.onListMergeRecovery || !props.onRecoverNoteMerge || !snapshot.vault} onSelect={() => openNavigation('merge-recovery')}><FileClock aria-hidden="true" /><span>Merge Recovery</span></DropdownMenuItem>
                  </DropdownMenuGroup></DropdownMenuSubContent>
                </DropdownMenuSub></DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </aside>
        <Button unstyled
          aria-label={`Resize Files Sidebar, ${String(sidebarWidth)} Pixels`}
          className="tocktutor-sidebar-resize absolute top-0 bottom-0 z-5 m-0 w-2 touch-none cursor-ew-resize border-0 bg-transparent p-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring [-webkit-app-region:no-drag]"
          hidden={!effectiveSidebarOpen}
          onKeyDown={resizeSidebarWithKeyboard}
          onPointerDown={beginSidebarResize}
          style={{ left: sidebarWidth - 4 }}
          title="Drag or Use Left and Right Arrow Keys"
          type="button"
        />
        {props.paneController && snapshot.layout ? <PaneLayoutView layout={snapshot.layout} onResize={(path, ratio) => { props.paneController!.resizeSplit(path, ratio) }} renderPane={(id, topRow) => (
          snapshot.panes.find(pane => pane.id === id)?.linkedView?.kind === 'properties' ? <Empty><EmptyHeader><EmptyTitle>No Note Selected</EmptyTitle></EmptyHeader></Empty> : snapshot.panes.find(pane => pane.id === id)?.linkedView ? <LinkedNotePane controller={props.paneController!} id={id} /> : <TockTutorRouteView {...boundPaneProps(props, id)} {...(id === snapshot.focusedPaneId ? { editorActionsRef: focusedEditorActions } : {})} paneOnly paneTabs={!topRow} panePanel={panel} onPanePanel={setPanel} onPaneReveal={path => { setSidebarOpen(true); setLeftSidebarView('files'); setRevealPath(path) }} />
        )} /> : editor}
        <aside
          aria-hidden={!rightSidebarOpen}
          aria-label="Right Sidebar"
          className="tocktutor-right-panel tocktutor-right-panel-assistant relative invisible grid min-h-0 min-w-0 w-0 max-w-[calc(100vw-var(--tockteam-rail-width,40px))] translate-x-6 grid-rows-[minmax(0,1fr)] overflow-hidden border-l-0 bg-[var(--tt-panel)] opacity-0 shadow-none transition-[width,opacity,transform,visibility] [transition-duration:420ms,300ms,460ms,0s] [transition-timing-function:cubic-bezier(.16,1,.3,1),cubic-bezier(.16,1,.3,1),linear] [transition-delay:0s,0s,0s,420ms] pointer-events-none data-[open=true]:visible data-[open=true]:translate-x-0 data-[open=true]:overflow-visible data-[open=true]:opacity-100 data-[open=true]:[transition-delay:0s] data-[open=true]:pointer-events-auto"
          data-open={rightSidebarOpen}
          data-view={panel ?? undefined}
          style={{ width: rightSidebarOpen ? `${String(assistantPanelWidth)}px` : '0px' }}
          {...(rightSidebarOpen ? {} : { inert: '' })}
        >
          {rightSidebarOpen && (
            <Button unstyled
              aria-label="Resize Right Sidebar"
              aria-orientation="vertical"
              aria-valuemax={MAX_ASSISTANT_PANEL_WIDTH}
              aria-valuemin={MIN_ASSISTANT_PANEL_WIDTH}
              aria-valuenow={assistantPanelWidth}
              className="tocktutor-assistant-resize absolute top-0 bottom-0 left-0 z-3 m-0 w-4 -translate-x-1/2 touch-none cursor-col-resize border-0 bg-transparent p-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring [-webkit-app-region:no-drag]"
              onKeyDown={resizeAssistantPanelWithKeyboard}
              onPointerDown={beginAssistantPanelResize}
              role="separator"
              title="Drag or Use Left and Right Arrow Keys"
              type="button"
            />
          )}
          <div className="min-h-0 min-w-0 overflow-hidden">
            <div aria-label="Assistant Panel" className="tocktutor-assistant-content h-full min-h-0 min-w-0 overflow-hidden [&[hidden]]:hidden" hidden={panel !== 'assistant'} {...(panel === 'assistant' ? {} : { inert: '' })}>{props.assistantPanel}</div>
            <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden [&[hidden]]:hidden" hidden={panel !== 'file-properties'} {...(panel === 'file-properties' ? {} : { inert: '' })}>
              {propertyPanes.length > 1 && <NativeSelect aria-label="Properties Note" onChange={event => { props.paneController?.selectPropertiesPane(event.currentTarget.value) }} value={propertyPaneId}>{propertyPanes.map(pane => <NativeSelectOption key={pane.id} value={pane.id}>{pane.activePath ?? 'No Active Note'} · {pane.id}</NativeSelectOption>)}</NativeSelect>}
              {props.paneController && propertyPaneId ? <LinkedNotePane key={propertyPaneId} controller={props.paneController} id={propertyPaneId} /> : <Empty><EmptyHeader><EmptyTitle>No Properties Open</EmptyTitle><EmptyDescription>Open a Markdown note to inspect its properties.</EmptyDescription></EmptyHeader>{snapshot.documentKind === 'markdown' && props.paneController && <Button variant="outline" onClick={openProperties}>Open Properties</Button>}</Empty>}
            </div>
            <WorkbenchSidebarViews {...props} view={panel === 'assistant' || panel === 'file-properties' ? null : panel ?? null} />
          </div>
        </aside>
        <WorkbenchUtilities {...props} onOpenBookmark={openBookmark} onInsertCurrentDateTime={kind => { props.onInsertCurrentDateTime?.(kind, snapshot.mode === 'live-preview' ? liveInsertTextRef.current ?? undefined : undefined) }} onClose={() => { setPanel(null) }} onOpenGraphNode={(path, mode) => {
          const result = props.onOpenGraphNode?.(path, mode)
          if (mode !== 'note' || result === undefined) return
          void Promise.resolve(result).then(success => { if (success === true) setPanel(null) })
        }} view={rightSidebarOpen || panel === 'assistant' || panel === 'file-properties' ? null : panel} />
        <footer aria-label="TockTutor Status Bar" className="tocktutor-statusbar absolute right-0 bottom-0 z-10 flex h-[var(--tt-footer-height)] max-w-full min-w-0 items-center overflow-x-auto rounded-tl-md border-t border-l border-[var(--tt-border)] bg-[var(--tockteam-shell-chrome,var(--tt-panel))] px-2 text-xs text-[var(--tt-muted)]" role="group">
          <output aria-live="polite" className="tocktutor-message absolute size-px overflow-hidden whitespace-nowrap [clip:rect(0_0_0_0)] [clip-path:inset(50%)]">{snapshot.message}</output>
          {props.nativeNoteActions != null && props.nativeNoteActions.message !== 'Ready.' && <output aria-live="polite" className="mr-3 min-w-0 truncate">{props.nativeNoteActions.message}</output>}
          <div className="tocktutor-document-stats ml-auto flex items-center gap-[18px] whitespace-nowrap max-[760px]:gap-2">
            {snapshot.path !== null && (
              <>
                <span>{backlinkLabel}</span>
                <span>{snapshot.mode === 'reading' ? 'Reading' : snapshot.mode === 'live-preview' ? 'Live Preview' : 'Source'}</span>
              </>
            )}
            <span>{String(words)} words</span>
            <span>{String(characters)} characters</span>
            {snapshot.path !== null && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button unstyled
                    aria-label="Open Assistant"
                    aria-expanded={panel === 'assistant'}
                    onClick={() => { setPanel(current => current === 'assistant' ? null : 'assistant') }}
                    type="button"
                    className="border-0 bg-transparent px-0 py-0.5 text-[var(--tt-muted)] [&_svg]:size-[17px]"
                  ><WorkbenchGlyph kind="chat" /></Button>
                </TooltipTrigger>
                <TooltipContent>Open Assistant</TooltipContent>
              </Tooltip>
            )}
          </div>
        </footer>
        </div>
      </main>
    </TooltipProvider>
  )
}

export type TockTutorRouteProps = TockTutorRouteOwnerProps &
  PropsRenderSlots<
    | typeof TOCKTUTOR_ASSISTANT_PANEL_SLOT
    | typeof TOCKTUTOR_NATIVE_ACTIONS_SLOT
    | typeof TOCKTUTOR_PALETTE_COMMANDS_SLOT
    | typeof TOCKTUTOR_REVIEW_PANEL_SLOT
    | typeof TOCKTUTOR_VAULT_ACTIONS_SLOT
    | typeof TOCKTUTOR_WEB_VIEWER_PANEL_SLOT
  > & {
    active?: boolean
    remote: WorkbenchRouteRemote
  }

function TockTutorAssistantPanelOutlet(props: {
  activePath: string | null
  renderSlot: TockTutorRouteProps['renderSlot']
  selectedText?: string
  vault: VaultReference | null
}): ReactNode {
  return props.renderSlot(TOCKTUTOR_ASSISTANT_PANEL_SLOT, {
    activePath: props.activePath,
    ...(props.selectedText === undefined ? {} : { selectedText: props.selectedText }),
    vault: props.vault,
  })
}

function TockTutorReviewPanelOutlet(props: {
  activePath: string | null
  renderSlot: TockTutorRouteProps['renderSlot']
  vault: VaultReference | null
}): ReactNode {
  return props.renderSlot(TOCKTUTOR_REVIEW_PANEL_SLOT, {
    activePath: props.activePath,
    vault: props.vault,
  }, {
    fallback: <Alert unstyled role="status">No review workflow is active.</Alert>,
  })
}

function TockTutorWebViewerOutlet(props: {
  activePath: string | null
  addLinkBookmark(title: string, url: string): boolean
  externalUrl?: string | null | undefined
  externalUrlRequestId?: number | undefined
  renderSlot: TockTutorRouteProps['renderSlot']
  vault: VaultReference | null
  webClipFolder: string
}): ReactNode {
  return props.renderSlot(TOCKTUTOR_WEB_VIEWER_PANEL_SLOT, {
    activePath: props.activePath,
    addLinkBookmark: props.addLinkBookmark,
    externalUrl: props.externalUrl,
    externalUrlRequestId: props.externalUrlRequestId,
    vault: props.vault,
    webClipFolder: props.webClipFolder,
  }, {
    fallback: <Alert unstyled role="status">Web Viewer is unavailable.</Alert>,
  })
}

function TockTutorNativeActionsOutlet(props: {
  activePath: string | null
  noteSource: string
  noteOwnerKey: string
  saveNote(): Promise<boolean>
  withNoteTarget: NonNullable<TockTutorNativeActionsOwnerProps['withNoteTarget']>
  handleDispatch: TockTutorNativeActionsOwnerProps['handleDispatch']
  publishNoteActions: NonNullable<TockTutorNativeActionsOwnerProps['publishNoteActions']>
  renderSlot: TockTutorRouteProps['renderSlot']
  saveCurrent(): Promise<boolean>
  storeAudio(fileName: string, dataBase64: string): Promise<boolean>
  vault: VaultReference | null
}): ReactNode {
  return props.renderSlot(TOCKTUTOR_NATIVE_ACTIONS_SLOT, {
    activePath: props.activePath,
    handleDispatch: props.handleDispatch,
    publishNoteActions: props.publishNoteActions,
    noteSource: props.noteSource,
    noteOwnerKey: props.noteOwnerKey,
    saveNote: props.saveNote,
    withNoteTarget: props.withNoteTarget,
    saveCurrent: props.saveCurrent,
    storeAudio: props.storeAudio,
    vault: props.vault,
  }, {
    fallback: <Alert unstyled role="status">No native actions are available.</Alert>,
  })
}

function TockTutorVaultActionsOutlet(props: {
  beginRename: TockTutorVaultActionsOwnerProps['beginRename']
  close(): void
  closeMenu(): void
  placement: TockTutorVaultActionsOwnerProps['placement']
  renderMenuItem: TockTutorVaultActionsOwnerProps['renderMenuItem']
  renderSlot: TockTutorRouteProps['renderSlot']
  saveCurrent(): Promise<boolean>
  vault: VaultReference | null
  vaultName: string | null
}): ReactNode {
  return props.renderSlot(
    TOCKTUTOR_VAULT_ACTIONS_SLOT,
    {
      beginRename: props.beginRename,
      close: props.close,
      closeMenu: props.closeMenu,
      placement: props.placement,
      renderMenuItem: props.renderMenuItem,
      saveCurrent: props.saveCurrent,
      vault: props.vault,
      vaultName: props.vaultName,
    },
  )
}

/** Root-scoped component contributed to TockTeam's exact Desktop route seat. */
export function TockTutorRoute(props: TockTutorRouteProps): ReactNode {
  const active = props.active !== false
  const controller = useMemo(
    () => new WorkbenchRouteController(props.remote, props.navigate),
    [props.navigate, props.remote],
  )
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  const root = useRef<HTMLDivElement>(null)
  const [externalRequest, setExternalRequest] = useState<{ id: number; url: string } | null>(null)
  const [nativeNoteActions, publishNoteActions] = useState<TockTutorNativeNoteActions | null>(null)
  const [sharedContributions, setSharedContributions] = useState(new Map<string, readonly TockTutorPaletteCommand[]>())
  const publishCommands = useCallback<TockTutorPaletteOwnerProps['publishCommands']>((provider, commands) => {
    const contribution = [...commands]
    setSharedContributions(previous => new Map(previous).set(provider, contribution))
    return () => { setSharedContributions(previous => {
      if (previous.get(provider) !== contribution) return previous
      const next = new Map(previous); next.delete(provider); return next
    }) }
  }, [])
  const sharedCommands = useMemo(() => [...sharedContributions.values()].flat(), [sharedContributions])
  useEffect(() => {
    if (!active) return
    void controller.syncLocation(props.location.pathname)
  }, [active, controller, props.location.pathname])
  useEffect(() => () => {
    trackTockTutorRouteFlush(controller.dispose())
  }, [controller])
  const pendingEditorFocus = useRef<(() => void) | null>(null)
  const focusEditor = useCallback(() => {
    pendingEditorFocus.current?.()
    const container = root.current
    if (!active || snapshot.path === null || container === null) return
    const selector = snapshot.mode === 'source' ? '.cm-content' : snapshot.mode === 'live-preview' ? '.tocktutor-crepe-editor .ProseMirror' : 'section[aria-label="Reading View"]'
    const stop = (): void => {
      observer.disconnect()
      container.ownerDocument.removeEventListener('pointerdown', stop, true)
      container.ownerDocument.removeEventListener('keydown', stop, true)
      pendingEditorFocus.current = null
    }
    const focus = (): void => {
      const seat = Array.from(container.querySelectorAll<HTMLElement>('[data-pane-id]')).find(node => node.dataset.paneId === snapshot.focusedPaneId) ?? container
      const editor = seat.querySelector<HTMLElement>(selector)
      if (editor === null) return
      stop()
      editor.focus()
    }
    // Both editors load asynchronously. Keep this request until their DOM is
    // ready, but never reclaim focus after the user chooses another control.
    const observer = new MutationObserver(focus)
    pendingEditorFocus.current = stop
    observer.observe(container, { childList: true, subtree: true })
    container.ownerDocument.addEventListener('pointerdown', stop, true)
    container.ownerDocument.addEventListener('keydown', stop, true)
    focus()
  }, [active, snapshot.focusedPaneId, snapshot.mode, snapshot.path])
  useEffect(() => {
    const focused = root.current?.ownerDocument.activeElement
    if (!(focused instanceof HTMLElement) || focused.closest('[data-pane-id]')?.getAttribute('data-pane-id') !== snapshot.focusedPaneId) focusEditor()
    return () => { pendingEditorFocus.current?.() }
  }, [focusEditor, snapshot.focusedPaneId])
  useEffect(() => {
    if (!active || snapshot.documentKind !== 'markdown' || snapshot.path === null || snapshot.settings === undefined) return
    const timer = setInterval(() => { void controller.captureRecoverySnapshot() }, snapshot.settings.recoveryIntervalMinutes * 60_000)
    return () => { clearInterval(timer) }
  }, [controller, snapshot.documentKind, snapshot.path, snapshot.settings])
  useEffect(() => {
    const node = root.current
    if (node === null) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!active || event.defaultPrevented) return
      // This native listener runs before the linked leaf's delegated React handler.
      const linkedOrigin = event.target instanceof Element && event.target.closest('[data-linked-kind]') !== null
      const isMac = /Mac|iPhone|iPad/u.test(globalThis.navigator?.platform ?? '')
      const primary = isMac ? event.metaKey : event.ctrlKey
      if (primary && !event.altKey && event.key.toLocaleLowerCase() === 'p') {
        event.preventDefault()
        if (!linkedOrigin) controller.setCommandPaletteOpen(true)
        return
      }
      if (primary && !event.shiftKey && !event.altKey && event.key.toLocaleLowerCase() === 't') {
        event.preventDefault()
        if (!linkedOrigin) controller.newTab()
        return
      }
      if (primary && event.shiftKey && !event.altKey && event.key.toLocaleLowerCase() === 't') {
        event.preventDefault()
        if (!linkedOrigin) void controller.reopenClosedTab()
        return
      }
      const editorCommand = resolvePlatformEditorCommand(event, isMac)
      if (editorCommand !== null) {
        event.preventDefault()
        if (!linkedOrigin) controller.runEditorCommand(editorCommand)
        return
      }
      const shortcut = resolveEditorShortcut(event, isMac)
      if (shortcut !== 'save') return
      event.preventDefault()
      if (!linkedOrigin) void controller.save()
    }
    node.addEventListener('keydown', onKeyDown)
    return () => { node.removeEventListener('keydown', onKeyDown) }
  }, [active, controller])
  return (
    <div className="tocktutor-root h-full min-h-0" ref={root}>
      {props.renderSlot(TOCKTUTOR_PALETTE_COMMANDS_SLOT, { publishCommands, focusEditor } satisfies TockTutorPaletteOwnerProps)}
      <TockTutorRouteView
        sharedCommands={sharedCommands}
        paneController={controller}
        onSplitPane={(id, axis) => { void controller.splitPane(id, axis) }}
        assistantPanel={(
          <TockTutorAssistantPanelOutlet
            activePath={snapshot.path}
            renderSlot={props.renderSlot}
            {...((snapshot.selectionEnd ?? 0) > (snapshot.selectionStart ?? 0)
              ? { selectedText: snapshot.source.slice(snapshot.selectionStart, Math.min(snapshot.selectionEnd ?? 0, (snapshot.selectionStart ?? 0) + 10_000)) }
              : {})}
            vault={snapshot.vault}
          />
        )}
        nativeNoteActions={nativeNoteActions}
        nativeActions={(
          <TockTutorNativeActionsOutlet
            noteOwnerKey={controller.nativeNoteOwnerKey()}
            activePath={snapshot.path}
            noteSource={snapshot.source}
            saveNote={() => controller.save()}
            withNoteTarget={(target, save, run) => controller.withNoteTarget(target, save, run)}
            handleDispatch={event => controller.handleDispatch(event)}
            publishNoteActions={publishNoteActions}
            renderSlot={props.renderSlot}
            saveCurrent={() => controller.saveAll()}
            storeAudio={(fileName, dataBase64) => controller.storeActiveAttachment(fileName, dataBase64)}
            vault={snapshot.vault}
          />
        )}
        onActivateTab={(paneId, path, tabId) => { void controller.activateTab(paneId, path, tabId) }}
        onAddBookmark={(title, group) => controller.addActiveBookmark(title, group ?? null)}
        onEditBookmark={(id, title, group) => controller.editActiveBookmark(id, title, group)}
        onAttachFiles={files => { void controller.attachFiles(Array.from(files).slice(0, 16)) }}
        onUploadImage={file => controller.uploadImage(file)}
        onApplyOrganization={() => { void controller.applyOrganization() }}
        onAddPane={() => { void controller.addPane() }}
        onBack={() => { void controller.goBack() }}
        onBaseCopy={request => { void globalThis.navigator?.clipboard?.writeText(request.text) }}
        onBaseEdit={(request, basePath) => controller.applyBaseEdit(request, basePath)}
        onBaseSourceChange={(previous, next) => controller.updateBaseSource(previous, next)}
        onBaseNewNote={request => controller.createBaseNote(request)}
        onBaseRetry={basePath => { if (basePath) void controller.retryBaseRows(basePath) }}
        onBaseExport={request => {
          const url = URL.createObjectURL(new Blob([request.text], { type: 'text/csv;charset=utf-8' }))
          const anchor = document.createElement('a')
          anchor.href = url
          anchor.download = request.filename
          anchor.click()
          URL.revokeObjectURL(url)
        }}
        onCancelDispatch={() => { controller.cancelDispatchDialog() }}
        onCancelOrganization={() => { controller.cancelOrganization() }}
        onCanvasChange={change => { void controller.applyCanvasChange(change) }}
        onCaptureSnapshot={() => { void controller.captureRecoverySnapshot() }}
        onClearSnapshots={() => { void controller.clearRecoverySnapshots() }}
        onCloseAttachmentPreview={() => { controller.closeAttachmentPreview() }}
        onCloseCommandPalette={() => { controller.setCommandPaletteOpen(false) }}
        onClosePane={paneId => { void controller.closePane(paneId) }}
        onCloseSearch={() => { controller.closeSearch() }}
        onCloseTab={(paneId, path, tabId) => { void controller.closeTab(paneId, path, tabId) }}
        onConvertActiveNote={() => { controller.convertActiveNote() }}
        onCopyGraphPath={path => { void globalThis.navigator?.clipboard?.writeText(path) }}
        {...(typeof globalThis.navigator?.clipboard?.writeText === 'function' ? { onCopyNoteLink: () => controller.copyNoteLink(text => globalThis.navigator.clipboard.writeText(text)) } : {})}
        onCreateCanvas={path => controller.createPaletteDocument('canvas', path)}
        onCreateNoteToRight={path => controller.createPaletteDocument('note-right', path)}
        onCreateNoteInCurrentTab={path => controller.createPaletteDocument('note-current', path)}
        {...(props.remote.tocktutorWorkbench.createFolder ? { onCreateFolder: (path: string) => controller.createFolder(path) } : {})}
        onCreateBuiltinTemplate={name => { void controller.createBuiltinTemplateNote(name) }}
        onCreateManagedVault={name => { void controller.createManagedVault(name) }}
        onEdit={source => { controller.edit(source) }}
        onEditorCommand={command => { controller.runEditorCommand(command) }}
        onExtractSelection={() => { void controller.extractActiveSelection() }}
        onFocusEditor={focusEditor}
        onFocusPane={paneId => { void controller.focusPane(paneId) }}
        onForward={() => { void controller.goForward() }}
        onInsertCurrentDateTime={(kind, insert) => { controller.insertCurrentDateTime(kind, insert) }}
        onJumpToLine={line => { controller.jumpToLine(line) }}
        onLoadFacets={() => { void controller.loadFacets() }}
        onLoadGraph={mode => { void controller.loadGraph(mode) }}
        onLoadRelationships={() => { void controller.loadRelationships() }}
        onLoadWorkspace={id => { void controller.loadWorkspace(id) }}
        onMode={mode => { controller.setMode(mode) }}
        onMoveNote={folder => controller.moveActiveNote(folder)}
        onMoveCanvas={(nodeId, deltaX, deltaY) => { controller.moveCanvasNode(nodeId, deltaX, deltaY) }}
        onMoveTab={(paneId, path, direction, tabId) => { controller.moveTab(paneId, path, direction, tabId) }}
        onNewTab={paneId => { controller.newTab(paneId) }}
        onInsertTemplate={(path, insert) => controller.insertTemplate(path, insert)}
        onBookmarkAllTabs={title => controller.bookmarkAllTabs(title)}
        onBookmarkSearch={(title, query) => controller.bookmarkSearch(title, query)}
        onNewNote={() => { void controller.handleDispatch({ action: 'new', kind: 'quick-action', operationId: crypto.randomUUID() }) }}
        onNewBase={folder => { void controller.createBase(folder) }}
        onOpenBookmark={id => { void controller.openBookmark(id) }}
        onOpenCommandPalette={() => { controller.setCommandPaletteOpen(true) }}
        onOpenExternalUrl={url => { setExternalRequest(current => ({ id: (current?.id ?? 0) + 1, url })) }}
        onOpenGraphNode={(path, mode) => controller.openGraphNode(path, mode)}
        onOpenInternalLink={(target, kind) => controller.openInternalLink(target, kind)}
        onCloseRecovery={() => { void controller.setRecoveryOpen(false) }}
        onOpenRecovery={() => { void controller.setRecoveryOpen(true, null) }}
        onRefreshRecovery={() => { void controller.setRecoveryOpen(true) }}
        onOpenSearch={() => { controller.openSearch(snapshot.searchQuery) }}
        onOpenSidebarSearch={() => { controller.openSidebarSearch() }}
        onOpenSmartView={kind => { void controller.openSmartView(kind) }}
        onPrepareNoteMerge={(path, signal) => controller.prepareNoteMerge(path, signal)}
        onListMergeRecovery={(signal, cursor) => controller.listMergeRecovery(signal, cursor)}
        onRecoverNoteMerge={(id, signal) => controller.recoverNoteMerge(id, signal)}
        onPrepareOrganization={() => { void controller.prepareOrganization() }}
        onPreviewAttachment={path => { void controller.previewAttachment(path) }}
        onReadSnapshot={id => { void controller.readRecoverySnapshot(id) }}
        onRenameTitle={title => controller.renameActiveTitle(title)}
        onRemoveBookmark={id => controller.removeBookmark(id)}
        onRevealFile={() => controller.revealActiveFile()}
        onReopenClosedTab={() => { void controller.reopenClosedTab() }}
        onRestoreSnapshot={id => { void controller.restoreRecoverySnapshot(id) }}
        onRestoreSnapshotOverwrite={id => { void controller.restoreRecoverySnapshotOverwrite(id) }}
        onRestoreTrash={id => { void controller.restoreTrashEntry(id) }}
        onLoadMoreSearch={() => { void controller.loadMoreSearch() }}
        onQuickAnswer={() => { void controller.runQuickAnswer() }}
        onCancelQuickAnswer={() => { controller.cancelQuickAnswer() }}
        onRetryQuickAnswer={() => { void controller.retryQuickAnswer() }}
        onRunSearch={() => { void controller.runSearch() }}
        onSave={() => { void controller.save() }}
        onSaveWorkspace={() => { controller.saveCurrentWorkspace() }}
        onSearchActiveMove={delta => { controller.moveSearchActive(delta) }}
        onSearchActiveSet={index => { controller.setSearchActiveIndex(index) }}
        onSearchChange={query => { controller.setSearchQuery(query) }}
        onSearchMode={mode => { controller.setSearchMode(mode) }}
        onSearchFilters={filters => { controller.setSearchFilters(filters) }}
        onSelectSearchMatch={(match, newTab) => controller.openSearchMatch(match, newTab)}
        onHideSearchPreview={() => { controller.hideSearchPreview() }}
        onSettingsChange={change => controller.updateSettings(change)}
        onSelect={path => { void controller.select(path) }}
        onSelectionChange={(start, end) => { controller.setSourceEditorSelection(start, end) }}
        onSetProperty={(key, value) => controller.setProperty(key, value)}
        onStoreAttachment={(fileName, dataBase64) => { void controller.storeActiveAttachment(fileName, dataBase64) }}
        onSubmitDispatch={draft => { void controller.submitDispatchDialog(draft) }}
        onToggleFocusMode={() => { controller.toggleFocusMode() }}
        onToggleTask={index => { controller.toggleTask(index) }}
        onTrashCurrent={() => { void controller.trashCurrent() }}
        reviewPanel={(
          <TockTutorReviewPanelOutlet
            activePath={snapshot.path}
            renderSlot={props.renderSlot}
            vault={snapshot.vault}
          />
        )}
        active={active}
        renderVaultActions={(placement, close, closeMenu, beginRename, renderMenuItem) => (
          <TockTutorVaultActionsOutlet
            beginRename={beginRename}
            close={close}
            closeMenu={closeMenu}
            placement={placement}
            renderMenuItem={renderMenuItem}
            renderSlot={props.renderSlot}
            saveCurrent={() => controller.saveAll()}
            vault={snapshot.vault}
            vaultName={snapshot.vaultName ?? null}
          />
        )}
        snapshot={snapshot}
        webViewerPanel={(
          <TockTutorWebViewerOutlet
            activePath={snapshot.path}
            addLinkBookmark={(title, url) => controller.addLinkBookmark(title, url)}
            externalUrl={externalRequest?.url}
            externalUrlRequestId={externalRequest?.id}
            renderSlot={props.renderSlot}
            vault={snapshot.vault}
            webClipFolder={snapshot.settings?.webClipFolder ?? 'Clips'}
          />
        )}
        {...(active && typeof document !== 'undefined'
          ? { titlebarTarget: document.getElementById('tockteam-window-titlebar-slot') ?? document.body }
          : {})}
      />
    </div>
  )
}
