import { stopOwnedChild, spawnOwnedChild as spawn } from './user-raycast-process.ts'
import { execFileSync, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { snapshotUserRaycastFileIcon } from './user-raycast-file-icon.ts'
import { copyFileSync, existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join, resolve as resolvePath } from 'node:path'
import { admitTrustedRaycastArtifact, readTrustedRaycastFile } from './trusted-raycast-artifact-admission.ts'
import { isUserRaycastMenuTree, validMenuIcon, USER_RAYCAST_MENU_ACTION_LIMIT, userRaycastMenuLoading } from './user-raycast-menu.ts'
import { UserRaycastMenuLifetime } from './user-raycast-menu-lifetime.ts'
import { createUserRaycastHudSession } from './user-raycast-hud-session.ts'
import type { UserRaycastHudPresenter } from './user-raycast-hud-contract.ts'
import { createUserRaycastAlertSession } from './user-raycast-alert-session.ts'
import type { UserRaycastAlertChoices, UserRaycastAlertPresenter } from './user-raycast-alert-presentation.ts'
import { createUserRaycastReadinessDeadline } from './user-raycast-readiness-deadline.ts'
import { allowLinearPresentation, bindLinearAction, bindLinearSearch } from './user-raycast-oauth-host.ts'
import type { UserRaycastOAuthAuthorizationQuery } from './user-raycast-oauth-credential-contract.ts'
import type { UserRaycastOAuthPresenter } from './user-raycast-oauth-authorization-session.ts'
import { resolveUserRaycastPreferenceApplications } from './user-raycast-preference-applications.ts'
import { isUserRaycastPreferenceOpenRequest } from './user-raycast-preference-contract.ts'
import { createUserRaycastCloseReceipt } from './user-raycast-close-receipt.ts'
import { isUserRaycastInternalOpenRequest, type UserRaycastInternalOpenRequest } from './user-raycast-internal-link.ts'
import { isUserRaycastWindowCloseRequest, type UserRaycastWindowCloseProvider } from './user-raycast-window-contract.ts'
import type { UserRaycastHudOptions } from './user-raycast-hud-contract.ts'
import { USER_RAYCAST_TOAST_LIMIT, USER_RAYCAST_TOAST_BYTES, USER_RAYCAST_TOAST_AFTER_RUN_MS, USER_RAYCAST_TOAST_ACTION_MS, USER_RAYCAST_TOAST_PRESENTATION_MS, type UserRaycastToastProjection, type UserRaycastFeedbackClock } from './user-raycast-toast-contract.ts'
import { isUserRaycastAppearance, userRaycastOwnerOrAuthorName } from './user-raycast-environment.ts'
import { userRaycastDateKey } from './user-raycast-date.ts'
import { isUserRaycastFileNames, snapshotUserRaycastFilePaths, snapshotUserRaycastFilePickerOptions, userRaycastFileOptionKeys, type UserRaycastFilePickerOptions } from './user-raycast-files.ts'
import { UserRaycastCommandLaunchError, userRaycastCommandLaunchFailure, isUserRaycastCommandLaunch, snapshotUserRaycastCommandLaunch, prepareUserRaycastLaunch, type UserRaycastCommandLaunch, type UserRaycastLaunchInput, type UserRaycastLaunchType } from './user-raycast-launch.ts'
import { isUserRaycastClipboardRequest, snapshotUserRaycastClipboard, type UserRaycastClipboardRequest } from './user-raycast-clipboard.ts'
import { isUserRaycastSelectionRequest, snapshotUserRaycastSelectionResult, type UserRaycastSelectionRequest } from './user-raycast-selection.ts'
import { isUserRaycastGridColorProjection, isUserRaycastGridImageProjection, isUserRaycastRasterSource, USER_RAYCAST_GRID_COLOR_FIELDS, USER_RAYCAST_GRID_IMAGE_FIELDS } from './user-raycast-grid-content.ts'
import { hasUserRaycastItemIcon, userRaycastItemIconContent, USER_RAYCAST_ITEM_ICON_FIELDS } from './user-raycast-item-icon.ts'
import { isUserRaycastListAccessoryProjection, USER_RAYCAST_LIST_ACCESSORY_LIMIT } from './user-raycast-list-accessories.ts'
import { isUserRaycastGridAccessoryProjection } from './user-raycast-grid-accessory.ts'
import { isUserRaycastDetailMetadataProjection } from './user-raycast-detail-metadata.ts'
import { isUserRaycastDropdownItemProjection } from './user-raycast-dropdown-item.ts'
import { isUserRaycastEmptyViewProjection } from './user-raycast-empty-view.ts'
import { parseUserRaycastDetailContent, readUserRaycastMarkdownLinkHandles, readUserRaycastMarkdownImages } from './user-raycast-detail-content.ts'
import { isUserRaycastSVGSource } from './user-raycast-svg.ts'
import { USER_RAYCAST_FRAME_BYTES, USER_RAYCAST_PROJECTION_NODE_LIMIT, USER_RAYCAST_PROJECTION_TEXT_BYTES, snapshotUserRaycastCommandMetadata, type UserRaycastCommandMetadata, type UserRaycastLaunchInfo, isUserRaycastApplicationLookup, snapshotUserRaycastApplicationInfo, snapshotUserRaycastApplications, type UserRaycastApplicationLookup, isUserRaycastApplication, isUserRaycastApplicationOpenTarget, type UserRaycastApplication, isUserRaycastTrashPaths, isUserRaycastFilePath, isUserRaycastWebUrl, isUserRaycastAuthUrl, isUserRaycastViewMessage, isUserRaycastEvent, isUserRaycastFieldValue, isUserRaycastSelectionId, isUserRaycastOAuthCleanupDiagnostic, type UserRaycastEvent, type UserRaycastFileEvent, type UserRaycastFieldKind, type UserRaycastOAuthCleanupDiagnostic } from './user-raycast-contract.ts'
import { getTrustedRaycastRuntimeDescriptor } from './trusted-raycast-descriptors.ts'
import { createTrustedRaycastLineReader, inspectTrustedRaycastProjection } from './trusted-raycast-contract.ts'
import { snapshotUserRaycastClipboardWrite, snapshotUserRaycastClipboardPaste, type UserRaycastClipboardWrite } from './user-raycast-clipboard-write.ts'
import type { UserRaycastCandidate, UserRaycastInstall } from './user-raycast-install.ts'
import { USER_RAYCAST_LINEAR_REVOKE_MS, userRaycastSubmenuRequestSequence, type UserRaycastSubmenuEvent, type UserRaycastFieldEvent, type UserRaycastSelectionEvent } from './user-raycast-contract.ts'
import { createUserRaycastOAuthCredentialSession, type UserRaycastOAuthCredentialStore } from './user-raycast-oauth-credential-session.ts'

export type UserRaycastOwner = Readonly<{ webContentsId: number }>
export type UserRaycastCommandLaunchOrigin = Readonly<{ extensionId: string; command: string; digest: string; sessionId: string; mode: 'view' | 'no-view' | 'menu-bar'; launchType: UserRaycastLaunchType }>
export type UserRaycastInternalOpenProvider = (owner: UserRaycastOwner, origin: UserRaycastCommandLaunchOrigin, request: UserRaycastInternalOpenRequest, isCurrent: () => boolean, signal: AbortSignal) => void | Promise<void>
export type UserRaycastCommandLaunchProvider = (owner: UserRaycastOwner, origin: UserRaycastCommandLaunchOrigin, request: UserRaycastCommandLaunch, isCurrent: () => boolean, signal: AbortSignal) => void | Promise<void>
export type UserRaycastPreferenceOpenProvider = (owner: UserRaycastOwner, origin: UserRaycastCommandLaunchOrigin, isCurrent: () => boolean, signal: AbortSignal) => void | Promise<void>
export type UserRaycastMessage = Readonly<{ extensionId: string; sessionId: string; revision: number; type: 'ready' | 'patch' | 'error' | 'outcome' | 'toast' | 'auth-url' | 'metadata' | 'launching' | 'retired' | 'feedback-expired' | 'toast-dismissed' | 'hud-close' | 'window-close'; windowRequestId?: string; windowOptions?: import('./user-raycast-hud-contract.ts').UserRaycastHudOptions; hudRequestId?: string; hudOptions?: import('./user-raycast-hud-contract.ts').UserRaycastHudOptions; disposition?: 'dismissed' | 'superseded'; feedbackPending?: true; launch?: UserRaycastLaunchInfo; mode?: 'view' | 'no-view' | 'menu-bar'; digest?: string; command?: string; subtitle?: string | null; root?: unknown; message?: string; eventId?: string; succeeded?: boolean; title?: string; style?: string; url?: string; feedbackKind?: 'toast' | 'hud' }> & Partial<UserRaycastToastProjection>
type FieldInput = UserRaycastFieldEvent | UserRaycastSelectionEvent | UserRaycastSubmenuEvent | Readonly<{ kind: 'searchChanged'; sessionId: string; revision: number; eventId: string; requestId: string; value: string }>
type PendingField = { requestId: string; eventId: string; resolve: () => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout>; controller?: AbortController; retry?: { event: FieldInput; fieldKind: UserRaycastFieldKind | undefined; attempts: number } }
type PendingRead = { revision: number; controller: AbortController; timer: ReturnType<typeof setTimeout>; completed?: true }
type PendingWindowReceipt = { receipt: ReturnType<typeof createUserRaycastCloseReceipt>; timer: ReturnType<typeof setTimeout> }
type ReadIdentity = Readonly<{ extensionId: string; sessionId: string; revision: number; requestId: string }>
// Renderer transitions are Host output; the child's same-named frame is the private, fully validated RPC below.
type ChildViewMessage = Omit<UserRaycastMessage, 'type' | 'windowOptions' | 'windowRequestId'> & { type: Exclude<UserRaycastMessage['type'], 'window-close'> }
type ReadMessage = ReadIdentity & ({ type: 'internal-open'; request: UserRaycastInternalOpenRequest } | { type: 'application-lookup'; request: UserRaycastApplicationLookup } | { type: 'clipboard-read'; request: UserRaycastClipboardRequest } | { type: 'selection-read'; request: UserRaycastSelectionRequest } | { type: 'command-launch'; request: UserRaycastCommandLaunch } | { type: 'preferences-open'; request: Record<string, never> } | { type: 'window-close'; request: UserRaycastHudOptions })
type ReadCancelMessage = ReadIdentity & { type: 'internal-cancel' | 'application-cancel' | 'clipboard-cancel' | 'selection-cancel' | 'launch-cancel' | 'preferences-cancel' | 'window-cancel' }
type WindowResultAck = ReadIdentity & { type: 'window-result-ack' }
type MetadataMessage = ReadIdentity & ({ type: 'command-metadata'; request: UserRaycastCommandMetadata } | { type: 'metadata-cancel' })
type FilePickerProvider = (owner: UserRaycastOwner, options: UserRaycastFilePickerOptions, isCurrent: () => boolean, signal: AbortSignal, origin: UserRaycastCommandLaunchOrigin) => Promise<readonly string[] | null>
type OAuthPresentationProvider = (owner: UserRaycastOwner, request: UserRaycastOAuthAuthorizationQuery & Readonly<{ origin: UserRaycastCommandLaunchOrigin }>, current: () => boolean, signal: AbortSignal) => ReturnType<UserRaycastOAuthPresenter>
type ApplicationLookupProvider = (owner: UserRaycastOwner, request: UserRaycastApplicationLookup, isCurrent: () => boolean, signal: AbortSignal) => unknown
type ApplicationLookupFactory = (owner: UserRaycastOwner, mode: 'view' | 'no-view' | 'menu-bar', candidate: UserRaycastCandidate, assetsPath: string) => ApplicationLookupProvider | undefined
type ApplicationOpenProvider = (owner: UserRaycastOwner, target: string, application: UserRaycastApplication, isCurrent: () => boolean) => void | Promise<void>
type ApplicationOpenFactory = (owner: UserRaycastOwner, mode: 'view' | 'no-view' | 'menu-bar', candidate: UserRaycastCandidate, assetsPath: string) => ApplicationOpenProvider | undefined
type PreferenceApplicationProvider = (owner: UserRaycastOwner, path: string, isCurrent: () => boolean, signal: AbortSignal) => Promise<unknown>
type Preparing = { owner: UserRaycastOwner; mode: 'view' | 'no-view' | 'menu-bar'; controller: AbortController; done: Promise<void>; finish: () => void; cleanup: () => void }
type ClipboardReadProvider = (owner: UserRaycastOwner, request: UserRaycastClipboardRequest, isCurrent: () => boolean, signal: AbortSignal) => unknown
type ClipboardSessionProviders = Readonly<{
  read?: ClipboardReadProvider
  copyText?: (owner: UserRaycastOwner, text: string, isCurrent: () => boolean) => void | Promise<void>
  write?: (owner: UserRaycastOwner, request: UserRaycastClipboardWrite, isCurrent: () => boolean) => void | Promise<void>
}>
type ClipboardSessionFactory = (owner: UserRaycastOwner, mode: 'view' | 'no-view' | 'menu-bar', candidate: UserRaycastCandidate, assetsPath: string) => ClipboardSessionProviders | undefined
type SelectionReadProvider = (owner: UserRaycastOwner, request: UserRaycastSelectionRequest, isCurrent: () => boolean, signal: AbortSignal) => unknown
type PasteClipboardProvider = (owner: UserRaycastOwner, request: UserRaycastClipboardWrite, isCurrent: () => boolean) => void | Promise<void>
type AcceptedAction = { eventId: string; revision: number; nativeUsed: boolean }
type PendingToastPresentation = { toastId: string; revision: number; operation: UserRaycastToastProjection["toastOperation"]; disposition?: "applied" | "suppressed"; timer?: ReturnType<typeof setTimeout> }
type AcceptedToastAction = AcceptedAction & { toastId: string; timer?: ReturnType<typeof setTimeout> }
// Toast replies remain independent of the primary run/action/field lane, with one bounded callback per Toast.
type ToastDismissAck = Readonly<{ type: 'toast-dismiss-ack'; extensionId: string; sessionId: string; revision: number; toastId: string; toastRevision: number; disposition: 'dismissed' | 'superseded' }>
type PendingToastDismissal = { toastRevision: number; timer?: ReturnType<typeof setTimeout> }
type Session = { oauth?: ReturnType<typeof createUserRaycastOAuthCredentialSession>; windowReceipts: Map<string, PendingWindowReceipt>; alerts?: ReturnType<typeof createUserRaycastAlertSession>; hudPopped?: true; hud?: ReturnType<typeof createUserRaycastHudSession>; toastDismissals: Map<string, PendingToastDismissal>; run?: AcceptedAction; runFinished?: true; feedbackExpired?: true; feedbackTimer?: ReturnType<typeof setTimeout>; toastActions: Map<string, AcceptedToastAction>; toastPresentations: Map<number, PendingToastPresentation>; toastRevision: number; toasts: Map<string, {revision: number; bytes: number; actions: Set<string>}>; menuOpen?: boolean; menuLifetime?: UserRaycastMenuLifetime; metadataSequence: number; applicationLookup?: ApplicationLookupProvider; clipboardRead?: ClipboardReadProvider; selectionRead?: SelectionReadProvider; pasteClipboard?: PasteClipboardProvider; readSequences: { internal: number; application: number; clipboard: number; selection: number; launch: number; preferences: number; window: number }; reads: Map<string, PendingRead>; child: ChildProcessWithoutNullStreams; workspace: string; owner: UserRaycastOwner; launchOrigin: UserRaycastCommandLaunchOrigin; candidate: UserRaycastCandidate; id: string; revision: number; actions: Set<string>; menuActions: Set<string>; dateActions: Map<string, { type: unknown; min?: string; max?: string }>; searchable: boolean; navigation?: string; selection?: { eventId: string; ids: Set<string> }; submenus: Map<string, { open: boolean; search: boolean }>; submenuRequestSequence: number; fields: Map<string, { kind: UserRaycastFieldKind; searchable: boolean; initialSelection?: string; fileOptions?: UserRaycastFilePickerOptions }>; field?: PendingField; action?: AcceptedAction; menuQueue: AcceptedAction[]; resolve: () => void; reject: (error: Error) => void; settled: boolean; cleanupReport?: UserRaycastOAuthCleanupDiagnostic }
type FieldOutcome = { type: 'field-outcome'; extensionId: string; sessionId: string; revision: number; eventId: string; requestId: string; succeeded: boolean; message: string }
type FieldRetry = { type: 'field-retry'; extensionId: string; sessionId: string; revision: number; eventId: string; requestId: string }
type NativeRequest = { type: 'native'; extensionId: string; sessionId: string; revision: number; eventId: string; requestId: string } & ({ kind: 'clipboard'; clipboard: UserRaycastClipboardWrite } | { kind: 'paste'; clipboard: UserRaycastClipboardWrite } | { kind: 'copy'; text: string } | { kind: 'openWeb'; url: string } | { kind: 'showInFinder'; path: string } | { kind: 'openFile'; path: string } | { kind: 'trash'; paths: readonly string[] } | { kind: 'openApplication'; target: string; application: UserRaycastApplication })
const frameBytes = USER_RAYCAST_FRAME_BYTES
const acceptedAction = (session: Session, eventId: unknown): AcceptedAction | undefined => session.run?.eventId === eventId ? session.run : session.action?.eventId === eventId ? session.action : [...session.toastActions.values()].find(action => action.eventId === eventId)
const readRequestSequence = (channel: 'internal' | 'application' | 'clipboard' | 'selection' | 'metadata' | 'launch' | 'preferences' | 'window', value: unknown): number => typeof value === 'string' && value.startsWith(`${channel}-`) && /^[1-9]\d{0,15}$/.test(value.slice(channel.length + 1)) ? Number(value.slice(channel.length + 1)) : NaN
const pendingWindowClose = (session: Session): boolean => session.windowReceipts.size > 0 || [...session.reads.keys()].some(key => key.startsWith('window-'))
const readChannels = { 'internal-open': 'internal', 'internal-cancel': 'internal', 'application-lookup': 'application', 'application-cancel': 'application', 'clipboard-read': 'clipboard', 'clipboard-cancel': 'clipboard', 'selection-read': 'selection', 'selection-cancel': 'selection',
  'command-launch': 'launch', 'launch-cancel': 'launch', 'preferences-open': 'preferences', 'preferences-cancel': 'preferences', 'window-close': 'window', 'window-cancel': 'window' } as const
const readLabels = { internal: 'Internal link', application: 'Application lookup', clipboard: 'Clipboard read', selection: 'Selection', launch: 'Command launch', preferences: 'Extension preferences', window: 'Window closing' } as const
const isDetailText = (value: unknown): value is string => typeof value === 'string' && Buffer.byteLength(value) <= 16384
const types = new Set(['root', 'raycast-list', 'raycast-list-item', 'raycast-list-accessory', 'raycast-section', 'raycast-detail', 'raycast-detail-markdown-link', 'raycast-detail-markdown-image', 'raycast-detail-metadata', 'raycast-detail-label', 'raycast-detail-separator', 'raycast-detail-tag-list', 'raycast-detail-tag', 'raycast-detail-link', 'raycast-empty', 'raycast-dropdown', 'raycast-dropdown-item', 'raycast-grid', 'raycast-grid-item', 'raycast-grid-accessory', 'raycast-action-panel', 'raycast-action-section', 'raycast-action-submenu', 'raycast-action', 'raycast-menu-bar', 'raycast-menu-section', 'raycast-menu-item', 'raycast-menu-submenu', 'raycast-menu-separator', 'raycast-form', 'raycast-text-field', 'raycast-form-dropdown', 'raycast-form-dropdown-item', 'raycast-form-description', 'raycast-form-separator'])
const validImage = (props: Record<string, unknown>): boolean => isUserRaycastGridImageProjection(props)
  && ['contentLight', 'contentDark', 'contentFallbackLight', 'contentFallbackDark'].every(key => !Object.hasOwn(props, key) || isUserRaycastRasterSource(props[key]) || isUserRaycastSVGSource(props[key]))
const dateActionKey = userRaycastDateKey
const validNode = (value: unknown, state = { nodes: 0, text: 0, actions: new Set<string>(), fields: new Set<string>(), items: new Set<string>(), submenus: new Set<string>() }, depth = 0, parent?: string, expectedChoiceType?: 'raycast-dropdown-item' | 'raycast-form-dropdown-item'): boolean => {
  if (!value || typeof value !== 'object' || Array.isArray(value) || depth > 32 || ++state.nodes > USER_RAYCAST_PROJECTION_NODE_LIMIT) return false
  const node = value as { type?: unknown; props?: unknown; children?: unknown }
  if (Object.keys(node).sort().join(',') !== 'children,props,type' || !types.has(node.type as string) || !node.props || typeof node.props !== 'object' || Array.isArray(node.props) || !Array.isArray(node.children) || node.children.length > 1024 || Object.keys(node.props).length > 64) return false
  for (const [key, entry] of Object.entries(node.props)) {
    if (Array.isArray(entry)) {
      if (node.type !== 'raycast-text-field' || key !== 'value' || (node.props as Record<string, unknown>).fieldKind !== 'tagpicker' || !Object.hasOwn(node.props, 'fieldEventId') || !isUserRaycastFieldValue('tagpicker', entry)) return false
      state.text += Buffer.byteLength(JSON.stringify(entry)); if (state.text > USER_RAYCAST_PROJECTION_TEXT_BYTES) return false
      continue
    }
    if (key.length > 128 || typeof entry !== 'string' && typeof entry !== 'boolean' && entry !== null && (typeof entry !== 'number' || !Number.isFinite(entry))) return false
    if (typeof entry === 'string') { state.text += Buffer.byteLength(entry); if (state.text > USER_RAYCAST_PROJECTION_TEXT_BYTES) return false }
    if (key === 'actionEventId') {
      if (node.type !== 'raycast-action' && node.type !== 'raycast-menu-item' && node.type !== 'raycast-detail-tag' && node.type !== 'raycast-detail-link' && node.type !== 'raycast-detail-markdown-link' || typeof entry !== 'string' || entry.length > 128 || state.actions.size >= 256 || state.actions.has(entry)) return false
      state.actions.add(entry)
    }
    if (key === 'submenuEventId') {
      if (node.type !== 'raycast-action-submenu' || typeof entry !== 'string' || !/^submenu-(?:0|[1-9]\d{0,15})$/.test(entry)
        || state.submenus.size >= 256 || state.submenus.has(entry)) return false
      state.submenus.add(entry)
    }
  }
  const props = node.props as Record<string, unknown>
  if (node.type === 'raycast-action-submenu' && (!['raycast-action-panel', 'raycast-action-section', 'raycast-action-submenu'].includes(parent ?? '')
    || typeof props.submenuEventId !== 'string' || !isDetailText(props.title)
    || ['filtering', 'keepSectionOrder', 'searchable', 'hasOnOpen', 'throttle', 'isLoading', 'autoFocus'].some(key => typeof props[key] !== 'boolean')
    || typeof props.shortcut !== 'string' || props.shortcut.length > 2048
    || Object.keys(props).some(key => !['title', 'submenuEventId', 'filtering', 'keepSectionOrder', 'searchable', 'hasOnOpen', 'throttle', 'isLoading', 'autoFocus', 'shortcut', ...USER_RAYCAST_ITEM_ICON_FIELDS].includes(key))
    || node.children.some(child => typeof child !== 'string' && (!child || !['raycast-action', 'raycast-action-section', 'raycast-action-submenu'].includes(child.type))))) return false
  if (Object.hasOwn(props, 'pickDateType') && (node.type !== 'raycast-action' || node.children.length !== 0
    || props.pickDateType !== 'date' && props.pickDateType !== 'date_time' || !isDetailText(props.title) || !props.title || typeof props.actionEventId !== 'string'
    || Object.keys(props).some(key => !['title', 'icon', 'shortcut', 'pickDateType', 'min', 'max', 'actionEventId', ...USER_RAYCAST_ITEM_ICON_FIELDS].includes(key))
    || ['min', 'max'].some(key => Object.hasOwn(props, key) && (props[key] === null || !isUserRaycastFieldValue('date', props[key]))))) return false
  if (props.pickDateType !== undefined && typeof props.min === 'string' && typeof props.max === 'string') {
    if (dateActionKey(props.min, props.pickDateType) > dateActionKey(props.max, props.pickDateType)) return false
  }
  if (node.type === 'root' && (Object.hasOwn(props, 'navigationKey') && (!Number.isSafeInteger(props.navigationKey) || (props.navigationKey as number) < 0)
    || Object.hasOwn(props, 'navigationDepth') && (!Number.isSafeInteger(props.navigationDepth) || (props.navigationDepth as number) < 0 || (props.navigationDepth as number) > 32)
    || Object.hasOwn(props, 'navigationEventId') && (typeof props.navigationEventId !== 'string' || !/^navigation-[0-9]{1,16}$/.test(props.navigationEventId) || !(Number(props.navigationDepth) > 0))
    || Object.hasOwn(props, 'selectionEventId') && (typeof props.selectionEventId !== 'string' || !/^selection-[0-9]{1,16}$/.test(props.selectionEventId))
    || Object.hasOwn(props, 'searchText') && !isUserRaycastFieldValue('text', props.searchText)
    || Object.hasOwn(props, 'searchRequest') && (!Number.isSafeInteger(props.searchRequest) || (props.searchRequest as number) < 0)
    || Object.hasOwn(props, 'searchScrollToTop') && typeof props.searchScrollToTop !== 'boolean')) return false
  if ((node.type === 'raycast-list' || node.type === 'raycast-grid') && Object.hasOwn(props, 'selectedItemId') && (props.selectedItemId === null || !isUserRaycastSelectionId(props.selectedItemId))) return false
  if ((node.type === 'raycast-list' || node.type === 'raycast-grid') && node.children.filter(child => child?.type === 'raycast-empty').length > 1) return false
  if (node.type === 'raycast-empty' && (parent !== 'raycast-list' && parent !== 'raycast-grid' || !isUserRaycastEmptyViewProjection(props)
    || hasUserRaycastItemIcon(props) && !validImage(userRaycastItemIconContent(props)) || node.children.length > 1
    || node.children.some(child => !child || typeof child !== 'object' || child.type !== 'raycast-action-panel'))) return false
  if ((node.type === 'raycast-list-item' || node.type === 'raycast-grid-item') && Object.hasOwn(props, 'id')) {
    if (props.id === null || !isUserRaycastSelectionId(props.id) || state.items.size >= 256 || state.items.has(props.id)) return false
    state.items.add(props.id)
  }
  if (node.type === 'raycast-grid-item' && [...USER_RAYCAST_GRID_COLOR_FIELDS, ...USER_RAYCAST_GRID_IMAGE_FIELDS].some(key => Object.hasOwn(props, key))
    && !isUserRaycastGridColorProjection(props) && !validImage(props)) return false
  if ((node.type === 'raycast-list-item' || node.type === 'raycast-action' || node.type === 'raycast-action-submenu') && hasUserRaycastItemIcon(props) && !validImage(userRaycastItemIconContent(props))) return false
  if (node.type === 'raycast-list-item' && node.children.filter(child => child?.type === 'raycast-list-accessory').length > USER_RAYCAST_LIST_ACCESSORY_LIMIT) return false
  if (node.type === 'raycast-list-accessory' && (parent !== 'raycast-list-item' || node.children.length !== 0 || !isUserRaycastListAccessoryProjection(props)
    || hasUserRaycastItemIcon(props) && !validImage(userRaycastItemIconContent(props)))) return false
  if (node.type === 'raycast-grid-item' && node.children.filter(child => child?.type === 'raycast-grid-accessory').length > 1) return false
  if (node.type === 'raycast-grid-accessory' && (parent !== 'raycast-grid-item' || node.children.length !== 0 || !isUserRaycastGridAccessoryProjection(props)
    || !validImage(userRaycastItemIconContent(props)))) return false
  if (node.type === 'raycast-detail' && (Object.keys(props).some(key => key !== 'markdown' && key !== 'isLoading')
    || Object.hasOwn(props, 'markdown') && !isDetailText(props.markdown)
    || Object.hasOwn(props, 'isLoading') && typeof props.isLoading !== 'boolean'
    || node.children.filter(child => typeof child !== 'string' && child?.type === 'raycast-detail-metadata').length > 1
    || node.children.some(child => !child || typeof child !== 'object' || !['raycast-detail-metadata', 'raycast-action-panel', 'raycast-detail-markdown-link', 'raycast-detail-markdown-image'].includes(child.type)))) return false
  if (node.type === 'raycast-detail') {
    try {
      const { links, images } = parseUserRaycastDetailContent(String(props.markdown ?? ''))
      if (!readUserRaycastMarkdownLinkHandles(node.children.filter(child => child?.type === 'raycast-detail-markdown-link'), links.length)) return false
      const imageRows = readUserRaycastMarkdownImages(node.children.filter(child => child?.type === 'raycast-detail-markdown-image'), images.length)
      if (!imageRows || imageRows.some(image => image.status === 'ready' && !isUserRaycastRasterSource(image.source) && !isUserRaycastSVGSource(image.source))) return false
    } catch { return false }
  }
  if (node.type === 'raycast-detail-markdown-link' && parent !== 'raycast-detail') return false
  if (node.type === 'raycast-detail-markdown-image' && parent !== 'raycast-detail') return false
  if (node.type === 'raycast-detail-metadata' && (parent !== 'raycast-detail' || Object.keys(props).length !== 0 || node.children.length > 64
    || node.children.some(child => !child || typeof child !== 'object' || !['raycast-detail-label', 'raycast-detail-separator', 'raycast-detail-tag-list', 'raycast-detail-link'].includes(child.type)))) return false
  if (node.type === 'raycast-detail-label' && (parent !== 'raycast-detail-metadata' || node.children.length !== 0 || !isUserRaycastDetailMetadataProjection('label', props)
    || hasUserRaycastItemIcon(props) && !validImage(userRaycastItemIconContent(props)))) return false
  if (node.type === 'raycast-detail-link' && (parent !== 'raycast-detail-metadata' || node.children.length !== 0 || Object.keys(props).sort().join(',') !== 'actionEventId,text,title'
    || !isDetailText(props.title) || !isDetailText(props.text) || typeof props.actionEventId !== 'string' || !/^action-(?:0|[1-9]\d{0,15})$/.test(props.actionEventId))) return false
  if (node.type === 'raycast-detail-separator' && (node.children.length !== 0 || Object.keys(props).length !== 0)) return false
  if (node.type === 'raycast-detail-tag-list' && (parent !== 'raycast-detail-metadata' || Object.keys(props).some(key => key !== 'title') || !isDetailText(props.title) || node.children.length > 16
    || node.children.some(child => !child || typeof child !== 'object' || child.type !== 'raycast-detail-tag'))) return false
  if (node.type === 'raycast-detail-tag' && (parent !== 'raycast-detail-tag-list' || node.children.length !== 0 || !isUserRaycastDetailMetadataProjection('tag', props)
    || hasUserRaycastItemIcon(props) && !validImage(userRaycastItemIconContent(props)))) return false
  if (node.type === 'raycast-form-description' && (node.children.length !== 0 || Object.keys(props).some(key => key !== 'title' && key !== 'text')
    || !isUserRaycastFieldValue('text', props.text) || Object.hasOwn(props, 'title') && !isUserRaycastFieldValue('text', props.title))) return false
  if (node.type === 'raycast-form-separator' && (node.children.length !== 0 || Object.keys(props).length !== 0)) return false
  if (node.type === 'raycast-dropdown' && (parent !== 'raycast-list' && parent !== 'raycast-grid' || props.fieldKind !== 'dropdown'
    || !isUserRaycastFieldValue('text', props.tooltip) || typeof props.seedSelection !== 'boolean' || typeof props.filtering !== 'boolean' || typeof props.searchable !== 'boolean')) return false
  const choiceType = node.type === 'raycast-dropdown' ? 'raycast-dropdown-item'
    : node.type === 'raycast-text-field' && (props.fieldKind === 'dropdown' || props.fieldKind === 'tagpicker') ? 'raycast-form-dropdown-item'
    : node.type === 'raycast-section' ? expectedChoiceType : undefined
  if (choiceType && node.children.some(child => !child || typeof child !== 'object' || child.type !== 'raycast-section' && child.type !== choiceType)) return false
  if ((node.type === 'raycast-dropdown-item' || node.type === 'raycast-form-dropdown-item') && (expectedChoiceType !== node.type || node.children.length !== 0
    || !isUserRaycastDropdownItemProjection(props) || hasUserRaycastItemIcon(props) && !validImage(userRaycastItemIconContent(props)))) return false
  if ((node.type === 'raycast-text-field' || node.type === 'raycast-dropdown') && Object.hasOwn(props, 'fieldEventId')) {
    if (typeof props.fieldEventId !== 'string' || !props.fieldEventId || props.fieldEventId.length > 128 || state.fields.size >= 64 || state.fields.has(props.fieldEventId)
      || !(props.fieldKind === 'file' ? props.value === null : isUserRaycastFieldValue(props.fieldKind, props.value)) || !Number.isSafeInteger(props.focusRequest) || (props.focusRequest as number) < 0) return false
    if (props.fieldKind === 'file' && (!isUserRaycastFileNames(props.fileNames) || !snapshotUserRaycastFilePickerOptions(Object.fromEntries(userRaycastFileOptionKeys.map(key => [key, props[key]]))))) return false
    if (props.fieldKind === 'date' && (props.dateType !== 'date' && props.dateType !== 'date_time'
      || Object.hasOwn(props, 'resetRequest') && (!Number.isSafeInteger(props.resetRequest) || (props.resetRequest as number) < 0)
      || ['min', 'max'].some(key => Object.hasOwn(props, key) && (props[key] === null || !isUserRaycastFieldValue('date', props[key]))))) return false
    state.fields.add(props.fieldEventId)
  }
  return node.children.every(child => typeof child === 'string' ? (state.text += Buffer.byteLength(child)) <= USER_RAYCAST_PROJECTION_TEXT_BYTES && Buffer.byteLength(child) <= 16384 : validNode(child, state, depth + 1, node.type as string, choiceType))
}

// Keep private file details off serialized errors. Only an owned shutdown can populate this map.
const cleanupLogDetails = new WeakMap<Error, string>()

function oauthCleanupError(report?: UserRaycastOAuthCleanupDiagnostic): Error {
  const reasons = report ? [...new Set(report.reasons)].sort() : ['unknown']
  const counts = report?.counts
  // A 401 after a confirmed refresh revoke does not establish that access ended.
  // Only a validated pair identifies which request Linear rejected.
  const warning = report?.pair?.refresh === 'confirmed' && report.pair.access === 'http-401'
    ? 'Linear revoked the refresh token but could not confirm that access ended.'
    : 'TockTeam could not confirm Linear sign-out.'
  const error = new Error(warning + ' If this app still appears under Authorized applications in Linear, revoke its access.', { cause: reasons })
  if (counts) Object.assign(error, { cleanupCounts: { ...counts } })
  const codes = reasons.slice(0, 8).join(',') + (reasons.length > 8 ? ',…' : '')
  const totals = counts ? ` attempted=${counts.attempted} confirmed=${counts.confirmed} failed=${counts.failed}` : ''
  const pair = report?.pair ? ` refresh=${report.pair.refresh} access=${report.pair.access}` : ''
  cleanupLogDetails.set(error, ` [reasons=${codes}${totals}${pair}]`)
  return error
}

export function userRaycastOAuthCleanupLogDetail(error: Error): string {
  return cleanupLogDetails.get(error) ?? ''
}

/** The approved code has account authority; this child protects the renderer and owns teardown, not a sandbox. */
export class UserRaycastManager {
  private session: Session | undefined
  private cleanupSession: Session | undefined
  private stopping: Promise<void> | undefined
  private preparing: Preparing | undefined
  private readonly options: Readonly<{ presentOAuth?: OAuthPresentationProvider; oauthRegistration?: (origin: UserRaycastCommandLaunchOrigin, query: import('./user-raycast-oauth-credential-contract.ts').UserRaycastOAuthRegistrationQuery, current: () => boolean) => unknown; oauthCredentials?: (origin: UserRaycastCommandLaunchOrigin, providerId: string, current: () => boolean) => UserRaycastOAuthCredentialStore; presentAlert?: UserRaycastAlertPresenter; presentHud?: UserRaycastHudPresenter; presentHudForSession?: (owner: UserRaycastOwner, mode: 'view' | 'no-view' | 'menu-bar', candidate: UserRaycastCandidate) => UserRaycastHudPresenter | undefined; feedbackClock?: UserRaycastFeedbackClock; backgroundRefresh?: boolean; onSession?: (owner: UserRaycastOwner, sessionId: string) => void; onMenuIdle?: (owner: UserRaycastOwner, sessionId: string) => void; openInternalLink?: UserRaycastInternalOpenProvider; launchCommand?: UserRaycastCommandLaunchProvider; openPreferences?: UserRaycastPreferenceOpenProvider; closeMainWindow?: UserRaycastWindowCloseProvider; install: UserRaycastInstall; runtime: string; nodePath: string; artifact: string; onMessage: (owner: UserRaycastOwner, message: UserRaycastMessage) => void; onError?: (owner: UserRaycastOwner, error: Error) => void; appearanceForSession?: (owner: UserRaycastOwner, mode: 'view' | 'no-view' | 'menu-bar') => 'light' | 'dark' | undefined; clipboardRead?: ClipboardReadProvider; clipboardForSession?: ClipboardSessionFactory | undefined; pasteClipboardForSession?: (owner: UserRaycastOwner, mode: 'view' | 'no-view' | 'menu-bar', launchType: UserRaycastLaunchType) => PasteClipboardProvider | undefined; selectionReadForSession?: (owner: UserRaycastOwner, mode: 'view' | 'no-view' | 'menu-bar', launchType: UserRaycastLaunchType) => SelectionReadProvider | undefined; preferenceApplication?: PreferenceApplicationProvider; applicationLookup?: ApplicationLookupProvider; applicationLookupForSession?: ApplicationLookupFactory; writeClipboard?: (owner: UserRaycastOwner, request: UserRaycastClipboardWrite, isCurrent: () => boolean) => void | Promise<void>; copyText?: (owner: UserRaycastOwner, text: string) => void | Promise<void>; openWebURL?: (owner: UserRaycastOwner, url: string) => void | Promise<void>; showInFinder?: (owner: UserRaycastOwner, path: string, isCurrent: () => boolean) => void | Promise<void>; openFile?: (owner: UserRaycastOwner, path: string, isCurrent: () => boolean) => void | Promise<void>; openApplication?: ApplicationOpenProvider; openApplicationForSession?: ApplicationOpenFactory | undefined; trashPaths?: (owner: UserRaycastOwner, paths: readonly string[], isCurrent: () => boolean) => void | Promise<void>; chooseFiles?: FilePickerProvider; linearClientId?: string }>
  constructor(options: UserRaycastManager['options']) { this.options = options }
  get childPid(): number | undefined { return (this.session ?? this.cleanupSession)?.child.pid }
  get menuActive(): boolean { return this.session?.candidate.mode === 'menu-bar' }
  menuIcon(): Buffer {
    if (!this.menuActive) throw new Error('Menu is not active')
    const icon = readTrustedRaycastFile(join(this.session!.workspace, 'source', 'icon.png'), 1024 * 1024)
    if (!validMenuIcon(icon)) throw new Error('Menu icon changed')
    return icon
  }
  async start(owner: UserRaycastOwner, input?: UserRaycastLaunchInput, expectedDigest?: string, selectedCommand?: string): Promise<void> {
    if (this.session || this.cleanupSession || this.stopping || this.preparing) throw new Error('User extension is busy')
    if (!Number.isSafeInteger(owner.webContentsId) || ![this.options.nodePath, this.options.runtime, this.options.artifact].every(isAbsolute) || !existsSync(this.options.nodePath)) throw new Error('Invalid user extension owner or runtime')
    if (!this.options.install.runtimeDir()) throw new Error('Approved extension is not enabled')
    const workspace = mkdtempSync(join(tmpdir(), 'tockteam-user-raycast-'))
    let support: ReturnType<UserRaycastInstall['prepareSupportDirectory']> | undefined
    let preparing: Preparing | undefined
    try {
      const chosen = this.options.install.snapshotTo(join(workspace, 'source'), selectedCommand)
      if (expectedDigest !== undefined && (typeof expectedDigest !== 'string' || !/^[a-f0-9]{64}$/.test(expectedDigest) || chosen.digest !== expectedDigest)) throw new Error('The installed command changed. Review its inputs again.')
      const manifest = JSON.parse(readFileSync(join(workspace, 'source', 'package.json'), 'utf8')) as { preferences?: unknown; commands?: Array<{ name: string; preferences?: unknown }> }
      const launch = prepareUserRaycastLaunch(manifest.commands?.find(item => item.name === chosen.command), input)
      if (this.options.backgroundRefresh && (chosen.mode !== 'menu-bar' && chosen.mode !== 'no-view' || launch.launchType !== 'background')) throw new Error('Invalid automatic command launch')
      const ownerOrAuthorName = userRaycastOwnerOrAuthorName(manifest)
      const appearance = this.options.appearanceForSession?.(owner, chosen.mode ?? 'view')
      if (appearance !== undefined && !isUserRaycastAppearance(appearance)) throw new Error('Invalid command appearance')
      const assets = join(realpathSync(join(workspace, 'source')), 'assets')
      const applicationLookup = this.options.applicationLookupForSession
        ? this.options.applicationLookupForSession(owner, chosen.mode ?? 'view', chosen, assets) : this.options.applicationLookup
      if (applicationLookup !== undefined && typeof applicationLookup !== 'function') throw new Error('Invalid application lookup provider')
      const openApplication = this.options.openApplicationForSession
        ? this.options.openApplicationForSession(owner, chosen.mode ?? 'view', chosen, assets) : this.options.openApplication
      if (openApplication !== undefined && typeof openApplication !== 'function') throw new Error('Invalid application opening provider')
      const selectionRead = this.options.selectionReadForSession?.(owner, chosen.mode ?? 'view', launch.launchType)
      if (selectionRead !== undefined && typeof selectionRead !== 'function') throw new Error('Invalid selection provider')
      const pasteClipboard = this.options.pasteClipboardForSession?.(owner, chosen.mode ?? 'view', launch.launchType)
      if (pasteClipboard !== undefined && typeof pasteClipboard !== 'function') throw new Error('Invalid Paste provider')
      const clipboardForSession = this.options.clipboardForSession
      if (clipboardForSession !== undefined && typeof clipboardForSession !== 'function') throw new Error('Invalid Clipboard session factory')
      const clipboardProviders = clipboardForSession?.(owner, chosen.mode ?? 'view', chosen, assets)
      if (clipboardProviders !== undefined) {
        if (!clipboardProviders || typeof clipboardProviders !== 'object' || Array.isArray(clipboardProviders)) throw new Error('Invalid Clipboard session providers')
        for (const provider of [clipboardProviders.read, clipboardProviders.copyText, clipboardProviders.write]) {
          if (provider !== undefined && typeof provider !== 'function') throw new Error('Invalid Clipboard session provider')
        }
      }
      const clipboardRead = clipboardForSession !== undefined ? clipboardProviders?.read : this.options.clipboardRead
      if (clipboardRead !== undefined && typeof clipboardRead !== 'function') throw new Error('Invalid Clipboard read provider')
      const writeClipboard = clipboardForSession !== undefined ? clipboardProviders?.write : this.options.writeClipboard
      const copyText: ClipboardSessionProviders['copyText'] = clipboardForSession !== undefined ? clipboardProviders?.copyText
        : this.options.copyText === undefined ? undefined : (actualOwner, text) => this.options.copyText!(actualOwner, text)
      const openInternalLink = this.options.openInternalLink
      if (openInternalLink !== undefined && typeof openInternalLink !== 'function') throw Error('Invalid internal link provider')
      const launchCommand = this.options.launchCommand
      if (launchCommand !== undefined && typeof launchCommand !== 'function') throw new Error('Invalid command launch provider')
      const openPreferences = this.options.openPreferences
      if (openPreferences !== undefined && typeof openPreferences !== 'function') throw new Error('Invalid extension preferences provider')
      const closeMainWindow = this.options.closeMainWindow
      if (closeMainWindow !== undefined && typeof closeMainWindow !== 'function') throw Error('Invalid window close provider')
      const { definitions, values, missingRequired, invalidSaved, revision: preferenceRevision } = this.options.install.preferences(chosen.command, chosen.digest)
      if (invalidSaved.length) throw new Error('Review this command’s saved extension preferences before opening it')
      if (missingRequired.length) throw new Error('Complete this command’s required extension preferences before opening it')
      let preferences = JSON.stringify(values)
      if (definitions.some(definition => definition.kind === 'appPicker' && Object.hasOwn(values, definition.name))) {
        const application = this.options.preferenceApplication
        if (typeof application !== 'function') throw Error('Application preferences need a supported application picker')
        const completion = Promise.withResolvers<void>(), controller = new AbortController()
        preparing = { owner, mode: chosen.mode ?? 'view', controller, done: completion.promise, finish: completion.resolve, cleanup: () => { rmSync(workspace, { recursive: true, force: true }); support?.discardIfEmpty() } }
        this.preparing = preparing
        const current = (): boolean => this.preparing === preparing && !controller.signal.aborted
        const timer = setTimeout(() => controller.abort(), 5000); timer.unref()
        try {
          preferences = await resolveUserRaycastPreferenceApplications(definitions, values, {
            application: (path, live, signal) => application(owner, path, live, signal),
            ...(applicationLookup ? { applications: (live, signal) => applicationLookup(owner, { kind: 'all' }, live, signal) } : {}),
            isCurrent: current, signal: controller.signal,
          })
          if (!current() || !this.options.install.runtimeDir() || this.options.install.preferences(chosen.command, chosen.digest).revision !== preferenceRevision) throw Error('Extension preferences changed before the command opened')
        } finally { clearTimeout(timer) }
      }
      const id = randomUUID()
      const launchOrigin: UserRaycastCommandLaunchOrigin = Object.freeze({ extensionId: chosen.extensionId, command: chosen.command, digest: chosen.digest, sessionId: id, mode: chosen.mode ?? 'view', launchType: launch.launchType })
      const currentApproval = () => {
        const status = this.options.install.status()
        return status.installed && status.enabled && status.digest === chosen.digest
      }
      const active = () => !this.session && !this.stopping && currentApproval()
      const linearView = bindLinearSearch(launchOrigin, this.options.oauthRegistration, active)
      const linearAction = bindLinearAction(launchOrigin, this.options.oauthRegistration, active)
      const legacySearch = !linearView && chosen.extensionId === 'linear' && chosen.command === 'search-issues'
        && launchOrigin.mode === 'view' && launchOrigin.launchType === 'userInitiated'
      const linearClientId = legacySearch ? this.options.linearClientId : undefined
      if (linearClientId !== undefined && !/^[a-f0-9]{32}$/i.test(linearClientId)) throw new Error('Invalid Linear test client ID')
      const descriptor = getTrustedRaycastRuntimeDescriptor('google-translate')!
      const bytes = admitTrustedRaycastArtifact(descriptor, this.options.artifact)
      execFileSync('/usr/bin/tar', ['xf', '-', '-C', workspace], { input: bytes, timeout: 15000 })
      symlinkSync(join(workspace, descriptor.artifactRoot, 'runtime', 'node_modules'), join(workspace, 'node_modules'))
      for (const file of ['api.mjs', 'child.mjs']) copyFileSync(join(this.options.runtime, file), join(workspace, file))
      mkdirSync(join(workspace, 'tmp'))
      support = this.options.install.prepareSupportDirectory(chosen.extensionId, chosen.digest)
      const cacheLocators = JSON.stringify(this.options.install.cacheLocators(chosen.extensionId, chosen.digest))
      if (preparing?.controller.signal.aborted) throw Error('Application preferences are no longer current')
      const child = spawn(this.options.nodePath, [join(workspace, 'child.mjs')], { cwd: workspace, detached: true, stdio: ['pipe', 'pipe', 'pipe'], env: { PATH: '/usr/bin:/bin', HOME: workspace, TMPDIR: join(workspace, 'tmp'), TOCKTEAM_USER_RAYCAST_ID: chosen.extensionId, TOCKTEAM_USER_RAYCAST_SESSION: id, TOCKTEAM_USER_RAYCAST_COMMAND: chosen.command, TOCKTEAM_USER_RAYCAST_MODE: chosen.mode ?? 'view', TOCKTEAM_USER_RAYCAST_LAUNCH: JSON.stringify(launch), TOCKTEAM_USER_RAYCAST_ASSETS: assets, TOCKTEAM_USER_RAYCAST_SUPPORT: support.path, TOCKTEAM_USER_RAYCAST_CACHE: cacheLocators, ...(appearance === undefined ? {} : { TOCKTEAM_USER_RAYCAST_APPEARANCE: appearance }), ...(ownerOrAuthorName === undefined ? {} : { TOCKTEAM_USER_RAYCAST_OWNER_OR_AUTHOR_NAME: ownerOrAuthorName }), ...(linearAction ? { TOCKTEAM_LINEAR_ACTION_CLIENT_ID: linearAction.clientId, TOCKTEAM_LINEAR_ACTION_SCOPE: linearAction.scope } : linearView ? { TOCKTEAM_LINEAR_SEARCH_CLIENT_ID: linearView.clientId } : linearClientId ? { TOCKTEAM_LINEAR_TEST_CLIENT_ID: linearClientId } : {}), TOCKTEAM_USER_RAYCAST_STATE: this.options.install.statePath(chosen.extensionId), TRUSTED_RAYCAST_EXTENSION_ID: chosen.extensionId, TRUSTED_RAYCAST_PREFERENCES: preferences } })
      let resolve!: () => void; let reject!: (error: Error) => void
      const ready = new Promise<void>((yes, no) => { resolve = yes; reject = no })
      const session: Session = { windowReceipts: new Map(), toastDismissals: new Map(), toastPresentations: new Map(), toastActions: new Map(), toastRevision: 0, toasts: new Map(), ...(applicationLookup ? { applicationLookup } : {}), ...(clipboardRead ? { clipboardRead } : {}), ...(selectionRead ? { selectionRead } : {}), ...(pasteClipboard ? { pasteClipboard } : {}), readSequences: { internal: 0, application: 0, clipboard: 0, selection: 0, launch: 0, preferences: 0, window: 0 }, metadataSequence: 0, reads: new Map(), child, workspace, owner, launchOrigin, candidate: chosen, id, revision: -1, actions: new Set(), menuActions: new Set(), menuQueue: [], dateActions: new Map(), searchable: false, submenus: new Map(), submenuRequestSequence: 0, fields: new Map(), ...(chosen.mode === 'no-view' ? { run: { eventId: 'run', revision: 0, nativeUsed: false } } : {}), resolve, reject, settled: false }
      this.session = session
      if (preparing) { this.preparing = undefined; preparing.finish() }
      const interactive = () => !this.options.backgroundRefresh || session.menuOpen === true || session.action !== undefined || session.toastActions.size > 0
      const preferencesInteractive = () => !session.feedbackExpired && !session.hudPopped && interactive()
        && (launch.launchType === 'userInitiated' || chosen.mode === 'menu-bar' && (session.menuOpen === true || session.action !== undefined || session.toastActions.size > 0))
      const fail = (error: Error): void => {
        if (this.session !== session) return
        if (!session.settled) { session.settled = true; session.reject(error) }
        this.options.onError?.(owner, error)
        this.options.onMessage(owner, { type: 'error', extensionId: chosen.extensionId, sessionId: id, revision: Math.max(0, session.revision), message: error.message.slice(0, 512) })
        void this.close().catch(closeError => this.options.onError?.(owner, closeError))
      }
      const readiness = createUserRaycastReadinessDeadline(() => fail(new Error('Extension readiness timed out')))
      let confirmationChoices: UserRaycastAlertChoices | undefined
      if (chosen.mode === 'menu-bar') session.menuLifetime = new UserRaycastMenuLifetime(() => fail(new Error('Extension menu work timed out')),
        // This exact menu owns a nonpersistent grant. Idle retirement would
        // sign out on every menu close. Keep the normal action and loading deadlines.
        !linearAction && this.options.onMenuIdle ? () => { if (this.session === session) { try { this.options.onMenuIdle!(owner, id) } catch (error) { fail(error instanceof Error ? error : new Error('Menu release failed')) } } } : undefined,
        () => session.reads.size > 0 || session.hud?.busy === true || session.alerts?.busy === true || session.oauth?.busy === true)
      session.alerts = createUserRaycastAlertSession({
        extensionId: chosen.extensionId, command: chosen.command, digest: chosen.digest, sessionId: id, owner,
        revision: () => session.revision, current: () => this.session === session,
        choices: {
          get: request => (confirmationChoices ??= this.options.install.confirmationChoices(chosen.extensionId, chosen.command, chosen.digest)).get(request),
          set: (request, answer) => { if (!confirmationChoices) throw Error('Confirmation choices are unavailable'); confirmationChoices.set(request, answer) },
        },
        canPresent: () => !session.feedbackExpired && !session.hudPopped && !session.hud?.busy && interactive() && !(chosen.mode === 'no-view' && launch.launchType === 'background')
          && (owner.webContentsId >= 0 || chosen.mode === 'menu-bar'),
        ...(this.options.presentAlert ? { present: this.options.presentAlert } : {}), ...(this.options.feedbackClock ? { clock: this.options.feedbackClock } : {}),
        send: frame => { if (child.stdin.writableLength > frameBytes) throw Error('Extension input is busy'); child.stdin.write(`${JSON.stringify(frame)}\n`) },
        begin: () => { readiness.begin(); session.menuLifetime?.beginAction() },
        end: () => { readiness.end(); session.menuLifetime?.endAction(); this.finishFeedback(session) },
        onError: () => this.failSession(session, 'Confirmation cleanup could not be confirmed'),
      })
      const presentHud = this.options.presentHudForSession !== undefined
        ? this.options.presentHudForSession(owner, chosen.mode ?? 'view', chosen) : this.options.presentHud
      session.hud = createUserRaycastHudSession({
        extensionId: chosen.extensionId, sessionId: id, owner, revision: () => session.revision, current: () => this.session === session,
        visible: () => !session.feedbackExpired && !session.alerts?.busy && interactive() && !(chosen.mode === 'no-view' && launch.launchType === 'background') && (owner.webContentsId >= 0 || chosen.mode === 'menu-bar' && presentHud !== undefined),
        ...(presentHud ? { present: presentHud } : {}), ...(this.options.feedbackClock ? { clock: this.options.feedbackClock } : {}),
        send: frame => { if (child.stdin.writableLength > frameBytes) throw Error('Extension input is busy'); child.stdin.write(`${JSON.stringify(frame)}\n`) },
        emit: message => this.options.onMessage(owner, message), begin: () => session.menuLifetime?.beginAction(),
        end: () => { session.menuLifetime?.endAction(); this.finishFeedback(session) },
        menu: chosen.mode === 'menu-bar', onPopToRoot: () => this.popSessionToRoot(session),
        onError: () => this.failSession(session, 'HUD cleanup could not be confirmed'),
      })
      const readLines = createTrustedRaycastLineReader(frameBytes)
      session.oauth = createUserRaycastOAuthCredentialSession({
        extensionId: chosen.extensionId, sessionId: id, revision: () => session.revision,
        current: () => this.session === session && this.options.install.runtimeDir() !== undefined && this.options.install.status().digest === chosen.digest,
        canPresent: () => preferencesInteractive() && !session.hud?.busy && !session.alerts?.busy && (owner.webContentsId >= 0 || chosen.mode === 'menu-bar'),
        ...(this.options.presentOAuth ? { present: (query, current, signal) => {
          if (chosen.extensionId === 'linear' && !allowLinearPresentation(query, linearAction, linearView, () => current() && currentApproval())) {
            throw Error('Unapproved Linear sign-in')
          }
          return this.options.presentOAuth!(owner, Object.freeze({ ...query, origin: launchOrigin }), current, signal)
        } } : {}),
        begin: () => { readiness.begin(); session.menuLifetime?.activity() },
        end: () => { readiness.end(); session.menuLifetime?.activity(); this.finishFeedback(session) },
        onError: error => fail(error),
        ...(this.options.oauthRegistration ? { registration: (query: import('./user-raycast-oauth-credential-contract.ts').UserRaycastOAuthRegistrationQuery, current: () => boolean) => this.options.oauthRegistration!(launchOrigin, query, current) } : {}),
        ...(this.options.oauthCredentials ? { store: (providerId: string, current: () => boolean) => this.options.oauthCredentials!(launchOrigin, providerId, current) } : {}),
        send: frame => { if (this.session !== session) return; if (child.stdin.writableLength > frameBytes) throw Error('Extension input is busy'); child.stdin.write(`${JSON.stringify(frame)}\n`) },
      })
      child.stdout.setEncoding('utf8')
      child.stdout.on('data', (chunk: string) => {
        if (this.session !== session) return
        try {
          for (const line of readLines(chunk)) {
            // Forwarding the preceding frame may synchronously retire this owner.
            if (this.session !== session) return
            const raw: unknown = JSON.parse(line)
            if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid extension message')
            const message = raw as ChildViewMessage | NativeRequest | FieldOutcome | FieldRetry | ReadMessage | ReadCancelMessage | WindowResultAck | MetadataMessage | ToastDismissAck
            if (message.extensionId !== chosen.extensionId || message.sessionId !== id || !Number.isSafeInteger(message.revision) || message.revision < 0) throw new Error('Invalid extension message identity')
            if (session.hud?.receive(raw)) continue
            if (session.alerts?.receive(raw)) continue
            if (session.oauth?.receive(raw)) continue
            if (message.type === 'auth-url') {
              if (!interactive() || (!linearView && !legacySearch) || message.revision !== Math.max(0, session.revision) || !isUserRaycastAuthUrl(message.url)
                || linearView && !linearView.accepts(message.url, () => this.session === session && interactive() && currentApproval())
                || linearClientId !== undefined && new URL(message.url).searchParams.get('client_id') !== linearClientId) throw new Error('Unapproved OAuth request')
              this.options.onMessage(owner, message)
              if (!session.settled) { session.settled = true; session.resolve() }
            } else if (message.type === 'metadata-cancel') {
              const sequence = readRequestSequence('metadata', message.requestId)
              if (Object.keys(message).sort().join(',') !== 'extensionId,requestId,revision,sessionId,type' || !Number.isSafeInteger(sequence) || sequence > session.metadataSequence || message.revision > Math.max(0, session.revision)) throw new Error('Unowned command metadata cancellation')
              // A completed synchronous commit cannot be undone by a crossed timeout cancellation.
            } else if (message.type === 'command-metadata') {
              const sequence = readRequestSequence('metadata', message.requestId), request = snapshotUserRaycastCommandMetadata(message.request)
              if (Object.keys(message).sort().join(',') !== 'extensionId,request,requestId,revision,sessionId,type' || !Number.isSafeInteger(sequence) || sequence !== session.metadataSequence + 1 || message.revision !== Math.max(0, session.revision) || !request) throw new Error('Unowned command metadata request')
              session.metadataSequence = sequence
              let subtitle: string | null | undefined, succeeded = false
              try { subtitle = this.options.install.updateCommandMetadata(chosen.extensionId, chosen.command, chosen.digest, request); succeeded = true }
              catch { /* Do not expose storage paths or corrupt private data in service errors. */ }
              if (child.stdin.writableLength > frameBytes) { fail(new Error('Extension input is busy')); return }
              child.stdin.write(`${JSON.stringify({ type: 'metadata-result', extensionId: chosen.extensionId, sessionId: id, revision: message.revision, requestId: message.requestId, succeeded, ...(succeeded ? { result: null } : { message: 'Command metadata update failed or is no longer current.' }) })}\n`)
              if (succeeded && Object.hasOwn(request, 'subtitle')) this.options.onMessage(owner, { type: 'metadata', extensionId: chosen.extensionId, sessionId: id, revision: message.revision, digest: chosen.digest, command: chosen.command, subtitle: subtitle ?? null })
            } else if (message.type === 'window-result-ack') {
              const sequence = readRequestSequence('window', message.requestId), waiting = session.reads.get(message.requestId)
              if (Object.keys(message).sort().join(',') !== 'extensionId,requestId,revision,sessionId,type' || !Number.isSafeInteger(sequence)
                || sequence > session.readSequences.window || message.revision > Math.max(0, session.revision)
                || waiting && (!waiting.completed || waiting.revision !== message.revision)) throw Error('Unowned window result acknowledgement')
              if (waiting) { clearTimeout(waiting.timer); session.reads.delete(message.requestId) }
              this.finishFeedback(session)
            } else if (message.type === 'internal-cancel' || message.type === 'application-cancel' || message.type === 'clipboard-cancel' || message.type === 'selection-cancel' || message.type === 'launch-cancel' || message.type === 'preferences-cancel' || message.type === 'window-cancel') {
              const channel = readChannels[message.type], label = readLabels[channel]
              const sequence = readRequestSequence(channel, message.requestId), waiting = session.reads.get(message.requestId)
              if (Object.keys(message).sort().join(',') !== 'extensionId,requestId,revision,sessionId,type' || !Number.isSafeInteger(sequence) || sequence > session.readSequences[channel]
                || waiting && waiting.revision !== message.revision || (channel === 'internal' || channel === 'launch' || channel === 'preferences' || channel === 'window') && message.revision > Math.max(0, session.revision)) throw new Error(`Unowned ${label.toLowerCase()} cancellation`)
              // A result may have crossed its timeout cancellation in the opposite pipe.
              if (waiting) { clearTimeout(waiting.timer); session.reads.delete(message.requestId); waiting.controller.abort(new Error(`${label} cancelled`)) }
              if (channel === 'window') this.finishFeedback(session)
            } else if (message.type === 'internal-open' || message.type === 'application-lookup' || message.type === 'clipboard-read' || message.type === 'selection-read' || message.type === 'command-launch' || message.type === 'preferences-open' || message.type === 'window-close') {
              const channel = readChannels[message.type], label = readLabels[channel]
              const sequence = readRequestSequence(channel, message.requestId)
              if (Object.keys(message).sort().join(',') !== 'extensionId,request,requestId,revision,sessionId,type' || !Number.isSafeInteger(sequence)
                || sequence !== session.readSequences[channel] + 1 || message.revision !== Math.max(0, session.revision)
                || !(message.type === 'internal-open' ? isUserRaycastInternalOpenRequest(message.request) : message.type === 'application-lookup' ? isUserRaycastApplicationLookup(message.request) : message.type === 'clipboard-read' ? isUserRaycastClipboardRequest(message.request) : message.type === 'selection-read' ? isUserRaycastSelectionRequest(message.request) : message.type === 'preferences-open' ? isUserRaycastPreferenceOpenRequest(message.request) : message.type === 'window-close' ? isUserRaycastWindowCloseRequest(message.request) : isUserRaycastCommandLaunch(message.request))) throw new Error(`Unowned ${label.toLowerCase()} request`)
              session.readSequences[channel] = sequence
              const respond = (succeeded: boolean, result?: unknown, error?: string): void => {
                if (child.stdin.writableLength > frameBytes) { fail(new Error('Extension input is busy')); return }
                child.stdin.write(`${JSON.stringify({ type: `${channel}-result`, extensionId: chosen.extensionId, sessionId: id, revision: message.revision, requestId: message.requestId, succeeded, ...(succeeded ? { result } : { message: error }) })}\n`)
                session.menuLifetime?.activity()
              }
              if (session.reads.size >= 8) { respond(false, undefined, `${label} is busy`); continue }
              const controller = new AbortController(), deadline = performance.now() + 10000
              const waiting: PendingRead = { revision: message.revision, controller, timer: setTimeout(() => complete(false, undefined, `${label} timed out`), 10000) }
              const live = () => this.session === session && session.reads.get(message.requestId) === waiting
              const isCurrent = () => {
                if (!live() || waiting.completed) return false
                if ((message.type === 'preferences-open' || message.type === 'internal-open') && !preferencesInteractive()) return false
                if (message.type === 'window-close' && (owner.webContentsId <= 0 || chosen.mode === 'menu-bar' || launch.launchType !== 'userInitiated' || this.options.backgroundRefresh || !interactive())) return false
                if (message.type === 'internal-open' || message.type === 'command-launch' || message.type === 'preferences-open' || message.type === 'window-close' || message.type === 'selection-read'
                  || message.type === 'application-lookup' && this.options.backgroundRefresh && chosen.mode === 'no-view') {
                  const status = this.options.install.status()
                  return status.installed && status.enabled && status.digest === chosen.digest
                }
                return true
              }
              const complete = (succeeded: boolean, result?: unknown, error?: string): void => {
                if (!live() || waiting.completed) return
                clearTimeout(waiting.timer)
                if (channel === 'window') {
                  // Keep a finished no-view actor until the child has received this result and drained its Promise continuations.
                  waiting.completed = true
                  waiting.timer = setTimeout(() => this.failSession(session, 'Window close result was not confirmed'), 10000)
                } else session.reads.delete(message.requestId)
                if (!succeeded) controller.abort(new Error(error))
                respond(succeeded, result, error)
                if (channel === 'window') this.finishFeedback(session)
              }
              session.reads.set(message.requestId, waiting)
              const request = message.type === 'command-launch' ? snapshotUserRaycastCommandLaunch(message.request) : Object.freeze({ ...message.request })
              void Promise.resolve().then(() => {
                if (!isCurrent()) throw new Error(`${label} is no longer current`)
                if (message.type === 'internal-open') {
                  if (!openInternalLink) throw Error('Internal links are unavailable')
                  return openInternalLink(owner, launchOrigin, request as UserRaycastInternalOpenRequest, isCurrent, controller.signal)
                }
                if (message.type === 'window-close') {
                  if (!closeMainWindow) throw Error('Window closing is unavailable')
                  let applying: Promise<void> | undefined
                  return closeMainWindow(owner, launchOrigin, request as UserRaycastHudOptions, isCurrent, controller.signal,
                    () => {
                      if (controller.signal.aborted || !isCurrent()) return Promise.reject(Error('Window close owner is no longer current'))
                      return applying ??= this.applyWindowCloseOptions(session, message, request as UserRaycastHudOptions, isCurrent, controller.signal, deadline)
                    })
                }
                if (message.type === 'preferences-open') {
                  if (!openPreferences) throw Error('Extension preferences are unavailable')
                  return openPreferences(owner, launchOrigin, isCurrent, controller.signal)
                }
                if (message.type === 'command-launch') {
                  if (!interactive()) throw new UserRaycastCommandLaunchError('not-permitted')
                  if (!launchCommand) throw new Error('Command launching is unavailable')
                  return launchCommand(owner, launchOrigin, request as UserRaycastCommandLaunch, isCurrent, controller.signal)
                }
                if (message.type === 'clipboard-read') {
                  if (!session.clipboardRead) throw new Error('Clipboard read is unavailable')
                  return session.clipboardRead(owner, request as UserRaycastClipboardRequest, isCurrent, controller.signal)
                }
                if (message.type === 'selection-read') {
                  if (!session.selectionRead) throw new Error('Selection is unavailable')
                  return session.selectionRead(owner, request as UserRaycastSelectionRequest, isCurrent, controller.signal)
                }
                if (!session.applicationLookup) throw new Error('Application lookup is unavailable')
                return session.applicationLookup(owner, request as UserRaycastApplicationLookup, isCurrent, controller.signal)
              }).then(value => {
                if (!live()) return
                if (!isCurrent()) throw new Error(`${label} is no longer current`)
                const result = message.type === 'internal-open' || message.type === 'command-launch' || message.type === 'preferences-open' || message.type === 'window-close' ? value === undefined ? null : undefined : message.type === 'clipboard-read' ? snapshotUserRaycastClipboard(request as UserRaycastClipboardRequest, value)
                  : message.type === 'selection-read' ? snapshotUserRaycastSelectionResult(request as UserRaycastSelectionRequest, value) : ['file-icon', 'system-icon'].includes((request as UserRaycastApplicationLookup).kind) ? snapshotUserRaycastFileIcon({ source: value }) : (request as UserRaycastApplicationLookup).kind === 'all' || (request as UserRaycastApplicationLookup).kind === 'suitable' ? snapshotUserRaycastApplications(value) : value == null ? null : snapshotUserRaycastApplicationInfo(value)
                if (result === undefined) throw new Error(`${label} returned invalid or oversized results`)
                complete(true, result)
              }).catch(error => complete(false, undefined, message.type === 'window-close' ? 'Window closing is unavailable or no longer current' : message.type === 'command-launch' ? userRaycastCommandLaunchFailure(error) : error instanceof Error ? error.message.slice(0, 512) : `${label} failed`))
            } else if (message.type === 'native') {
              const paste = message.kind === 'paste', clipboard = message.kind === 'clipboard' || paste, write = paste ? snapshotUserRaycastClipboardPaste(message.clipboard) : clipboard ? snapshotUserRaycastClipboardWrite(message.clipboard) : undefined
              const copy = message.kind === 'copy', finder = message.kind === 'showInFinder', trash = message.kind === 'trash', app = message.kind === 'openApplication', filesystem = finder || message.kind === 'openFile', action = acceptedAction(session, message.eventId)
              const keys = clipboard ? 'clipboard,eventId,extensionId,kind,requestId,revision,sessionId,type' : copy ? 'eventId,extensionId,kind,requestId,revision,sessionId,text,type' : trash ? 'eventId,extensionId,kind,paths,requestId,revision,sessionId,type' : app ? 'application,eventId,extensionId,kind,requestId,revision,sessionId,target,type' : filesystem ? 'eventId,extensionId,kind,path,requestId,revision,sessionId,type' : 'eventId,extensionId,kind,requestId,revision,sessionId,type,url'
              if (Object.keys(message).sort().join(',') !== keys
                || (clipboard ? !write : copy ? typeof message.text !== 'string' || Buffer.byteLength(message.text) > 131072 : trash ? !isUserRaycastTrashPaths(message.paths) || message.paths.some(path => resolvePath(path) !== path) : app ? !isUserRaycastApplicationOpenTarget(message.target) || !isUserRaycastApplication(message.application) : filesystem ? !isUserRaycastFilePath(message.path) || message.kind === 'openFile' && resolvePath(message.path) !== message.path : message.kind !== 'openWeb' || !isUserRaycastWebUrl(message.url))
                || typeof message.requestId !== 'string' || !message.requestId || message.requestId.length > 128 || !action || action.nativeUsed || message.eventId !== action.eventId || message.revision !== action.revision) throw new Error('Unowned native extension request')
              if (!interactive()) {
                if (child.stdin.writableLength > frameBytes) throw new Error('Extension input is busy')
                child.stdin.write(`${JSON.stringify({ type: 'native-result', revision: message.revision, eventId: message.eventId, requestId: message.requestId, succeeded: false, message: 'Automatic refresh cannot perform this action' })}\n`)
                continue
              }
              action.nativeUsed = true
              const label = paste ? 'Paste' : clipboard ? 'Clipboard' : copy ? 'Copy' : finder ? 'Finder' : trash ? 'Trash' : app ? 'Application opening' : filesystem ? 'File opening' : 'Browser'
              const isCurrent = () => this.session === session && acceptedAction(session, message.eventId) === action
              void Promise.resolve().then(async () => {
                // The accepted action owns this slot until its outcome/close, even if it changes the visible handles.
                if (!isCurrent()) throw new Error('Native action is no longer current')
                if (message.kind === 'paste') {
                  if (action === session.run && launch.launchType === 'background') throw new Error('Paste requires a user-initiated action')
                  if (!session.pasteClipboard) throw new Error('Paste is unavailable')
                  if (await session.pasteClipboard(owner, write!, isCurrent) !== undefined) throw new Error('Paste was not accepted')
                  return
                }
                if (message.kind === 'clipboard') { if (!writeClipboard) throw new Error('Clipboard write is unavailable'); return writeClipboard(owner, write!, isCurrent) }
                if (message.kind === 'copy') { if (!copyText) throw new Error('Copy is unavailable'); return copyText(owner, message.text, isCurrent) }
                if (message.kind === 'showInFinder') { if (!this.options.showInFinder) throw new Error('Finder is unavailable'); return this.options.showInFinder(owner, message.path, isCurrent) }
                if (message.kind === 'openFile') { if (!this.options.openFile) throw new Error('File opening is unavailable'); return this.options.openFile(owner, message.path, isCurrent) }
                if (message.kind === 'trash') { if (!this.options.trashPaths) throw new Error('Trash is unavailable'); return this.options.trashPaths(owner, message.paths, isCurrent) }
                if (message.kind === 'openApplication') { if (!openApplication) throw new Error('Opening with this application is unavailable'); return openApplication(owner, message.target, message.application, isCurrent) }
                if (!this.options.openWebURL) throw new Error('Browser is unavailable')
                return this.options.openWebURL(owner, message.url)
              }).then(() => {
                if (isCurrent()) child.stdin.write(`${JSON.stringify({ type: 'native-result', revision: message.revision, eventId: message.eventId, requestId: message.requestId, succeeded: true })}\n`)
              }, error => {
                if (isCurrent()) child.stdin.write(`${JSON.stringify({ type: 'native-result', revision: message.revision, eventId: message.eventId, requestId: message.requestId, succeeded: false, message: error instanceof Error ? error.message.slice(0, 512) : `${label} failed` })}\n`)
              })
            } else if (message.type === 'ready' || message.type === 'patch') {
              if (message.revision <= session.revision || (session.revision === -1) !== (message.type === 'ready') || !validNode(message.root) || chosen.mode === 'menu-bar' && !isUserRaycastMenuTree(message.root) || inspectTrustedRaycastProjection(message.root).rootBytes > frameBytes) throw new Error('Invalid extension projection')
              session.revision = message.revision
              session.actions = new Set<string>(); session.menuActions = new Set<string>()
              session.dateActions = new Map()
              session.fields = new Map()
              session.submenus = new Map()
              const ids = new Set<string>()
              const collect = (node: any): void => {
                if (node.type === 'raycast-action-submenu') session.submenus.set(node.props.submenuEventId, { open: node.props.hasOnOpen, search: node.props.searchable })
                if ((node.type === 'raycast-list-item' || node.type === 'raycast-grid-item') && typeof node.props.id === 'string') ids.add(node.props.id)
                if (typeof node.props.actionEventId === 'string') {
                  session.actions.add(node.props.actionEventId)
                  if (node.type === 'raycast-menu-item') session.menuActions.add(node.props.actionEventId)
                  if (node.props.pickDateType !== undefined) session.dateActions.set(node.props.actionEventId, { type: node.props.pickDateType, ...(typeof node.props.min === 'string' ? { min: node.props.min } : {}), ...(typeof node.props.max === 'string' ? { max: node.props.max } : {}) })
                }
                if ((node.type === 'raycast-text-field' || node.type === 'raycast-dropdown') && typeof node.props.fieldEventId === 'string') session.fields.set(node.props.fieldEventId, { kind: node.props.fieldKind, searchable: node.props.fieldKind === 'dropdown' && node.props.searchable === true,
                  ...(node.type === 'raycast-dropdown' && node.props.seedSelection === true && typeof node.props.value === 'string' ? { initialSelection: node.props.value } : {}),
                  ...(node.props.fieldKind === 'file' ? { fileOptions: snapshotUserRaycastFilePickerOptions(Object.fromEntries(userRaycastFileOptionKeys.map(key => [key, node.props[key]])))! } : {}),
                })
                for (const entry of node.children) if (typeof entry !== 'string') collect(entry)
              }
              collect(message.root)
              session.searchable = (message.root as { props: Record<string, unknown> }).props.searchable === true
              const navigation = (message.root as { props: Record<string, unknown> }).props.navigationEventId
              if (typeof navigation === 'string') session.navigation = navigation; else delete session.navigation
              const selection = (message.root as { props: Record<string, unknown> }).props.selectionEventId
              if (typeof selection === 'string' && chosen.mode === undefined) session.selection = { eventId: selection, ids }; else delete session.selection
              // The ordered input pipe places already accepted clicks before this acknowledgement.
              // The child can then release older render callbacks without retargeting those clicks.
              if (chosen.mode === 'menu-bar') {
                session.menuLifetime!.setLoading(userRaycastMenuLoading(message.root))
                if (child.stdin.writableLength > 32768) throw new Error('Extension input is busy')
                child.stdin.write(`${JSON.stringify({ type: 'menu-projection-ack', sessionId: id, revision: message.revision })}\n`)
              }
              this.options.onMessage(owner, message)
              if (!session.settled) { session.settled = true; session.resolve() }
            } else if (message.type === 'field-retry') {
              const waiting = session.field, retry = waiting?.retry
              if (Object.keys(message).sort().join(',') !== 'eventId,extensionId,requestId,revision,sessionId,type' || !waiting || !retry
                || message.eventId !== waiting.eventId || message.requestId !== waiting.requestId || message.revision !== session.revision
                || message.revision <= retry.event.revision || session.action || session.run) throw new Error('Unowned field retry')
              const event = retry.event, field = session.fields.get(event.eventId), submenu = session.submenus.get(event.eventId)
              const eligible = event.kind === 'selectionChanged' ? event.eventId === session.selection?.eventId && (event.value === null || session.selection.ids.has(event.value))
                : event.kind === 'searchChanged' ? event.eventId === 'search' && session.searchable
                  : event.kind === 'submenuOpened' ? submenu?.open
                    : event.kind === 'submenuSearchChanged' ? submenu?.search
                  : field && field.kind === retry.fieldKind && (event.kind !== 'fieldSearchChanged' || field.searchable)
                    && (event.kind !== 'fieldChanged' || event.initialSelection !== true || field.initialSelection === event.value)
              if (!eligible || retry.attempts >= 4 || child.stdin.writableLength > 32768) throw new Error('Field retry is no longer available')
              // Retain the admitted value, handle, request identity and original
              // timeout. Only an explicit non-admission can reach this branch.
              retry.attempts++
              retry.event = Object.freeze({ ...event, revision: session.revision })
              child.stdin.write(`${JSON.stringify({ type: 'event', ...retry.event })}\n`)
            } else if (message.type === 'field-outcome') {
              const waiting = session.field
              if (Object.keys(message).sort().join(',') !== 'eventId,extensionId,message,requestId,revision,sessionId,succeeded,type' || !waiting || message.eventId !== waiting.eventId || message.requestId !== waiting.requestId || message.revision !== session.revision || typeof message.succeeded !== 'boolean' || typeof message.message !== 'string' || message.message.length > 512) throw new Error('Unowned field outcome')
              clearTimeout(waiting.timer); delete session.field; waiting.controller?.abort()
              if (message.succeeded) waiting.resolve(); else waiting.reject(new Error(message.message))
              this.finishFeedback(session)
            } else if (message.type === 'outcome') {
              const accepted = acceptedAction(session, message.eventId)
              if (!accepted || message.revision !== accepted.revision || message.eventId !== accepted.eventId || typeof message.succeeded !== 'boolean' || typeof message.message !== 'string' || message.message.length > 512) throw new Error('Invalid extension message')
              const toast = [...session.toastActions].find(([, action]) => action === accepted)
              if (toast) { this.clearFeedbackTimer(toast[1].timer); session.toastActions.delete(toast[0]) }
              else if (message.eventId === 'run') { delete session.run; session.runFinished = true }
              else {
                session.menuLifetime?.endAction()
                const next = session.menuQueue.shift()
                if (next) { session.action = next; session.menuLifetime?.beginAction() } else delete session.action
              }
              const retained = message.eventId === 'run' && chosen.mode === 'no-view' && launch.launchType === 'userInitiated' && (pendingWindowClose(session) || session.alerts?.busy || session.hud?.busy || session.oauth?.busy || session.action !== undefined || session.toastActions.size > 0 || session.toastPresentations.size > 0 || session.toastDismissals.size > 0 || session.toasts.size > 0)
              if (retained) session.feedbackTimer = this.setFeedbackTimer(() => {
                if (this.session !== session) return
                delete session.feedbackTimer
                session.feedbackExpired = true; session.toasts.clear()
                session.hud?.expire()
                session.alerts?.expire()
                this.options.onMessage(owner, { type: 'feedback-expired', extensionId: chosen.extensionId, sessionId: id, revision: session.revision })
                this.finishFeedback(session)
              }, USER_RAYCAST_TOAST_AFTER_RUN_MS)
              // A child cannot grant itself retention or attach Host-only completion fields.
              this.options.onMessage(owner, { type: 'outcome', extensionId: chosen.extensionId, sessionId: id, revision: message.revision, eventId: message.eventId!, succeeded: message.succeeded, message: message.message, ...(retained ? { feedbackPending: true } : {}) })
              if (message.eventId === 'run' && !retained) void this.close().catch(closeError => this.options.onError?.(owner, closeError))
              else this.finishFeedback(session)
            }
            else if (message.type === 'toast-dismiss-ack') {
              const pending = session.toastDismissals.get(message.toastId)
              if (Object.keys(message).sort().join(',') !== 'disposition,extensionId,revision,sessionId,toastId,toastRevision,type' || !pending
                || message.toastRevision !== pending.toastRevision || message.revision !== session.revision || !['dismissed', 'superseded'].includes(message.disposition)) throw new Error('Unowned Toast dismissal')
              this.clearFeedbackTimer(pending.timer); session.toastDismissals.delete(message.toastId)
              if (message.disposition === 'dismissed' && session.toasts.get(message.toastId)?.revision === message.toastRevision) session.toasts.delete(message.toastId)
              this.options.onMessage(owner, { ...message, type: 'toast-dismissed' })
              this.finishFeedback(session)
            }
            else if (message.type === 'toast' && message.revision === session.revision && isUserRaycastViewMessage(message)) {
              const visible = owner.webContentsId >= 0 && !session.hudPopped && !session.feedbackExpired && interactive() && !(chosen.mode === 'no-view' && launch.launchType === 'background') && (chosen.mode !== 'menu-bar' || message.feedbackKind === 'hud')
              if (message.toastId !== undefined) {
                if (message.toastRevision! <= session.toastRevision) throw new Error('Stale Toast update')
                if (session.toastPresentations.size >= USER_RAYCAST_TOAST_LIMIT) throw new Error('Toast presentation is busy')
                if (visible) {
                  const previous = session.toasts.get(message.toastId)
                  if (message.toastOperation === 'show' ? previous !== undefined || session.toasts.size >= USER_RAYCAST_TOAST_LIMIT : previous === undefined) throw new Error('Toast is stale or busy')
                  const { type: _type, extensionId: _extension, sessionId: _session, revision: _revision, ...feedback } = message
                  const bytes = Buffer.byteLength(JSON.stringify(feedback))
                  if (message.toastOperation !== 'hide' && [...session.toasts.values()].reduce((total, value) => total + value.bytes, 0) - (previous?.bytes ?? 0) + bytes > USER_RAYCAST_TOAST_BYTES) throw new Error('Toasts exceed their byte limit')
                  if (message.toastOperation === 'hide') session.toasts.delete(message.toastId)
                  else session.toasts.set(message.toastId, { revision: message.toastRevision!, bytes, actions: new Set([message.primaryAction?.eventId, message.secondaryAction?.eventId].filter((value): value is string => value !== undefined)) })
                }
                session.toastRevision = message.toastRevision!
                const pending: PendingToastPresentation = { toastId: message.toastId, revision: message.revision, operation: message.toastOperation! }
                session.toastPresentations.set(message.toastRevision!, pending)
                if (visible) pending.timer = this.setFeedbackTimer(() => {
                  if (this.session === session && session.toastPresentations.get(message.toastRevision!) === pending) this.failSession(session, 'Toast presentation timed out')
                }, USER_RAYCAST_TOAST_PRESENTATION_MS)
                else { pending.disposition = 'suppressed'; this.flushToastPresentations(session) }
              }
              if (visible) { this.options.onMessage(owner, message); this.finishFeedback(session) } else continue
            }
            else if (message.type === 'error' && typeof message.message === 'string') throw new Error(message.message.slice(0, 512))
            else throw new Error('Invalid extension message')
            session.menuLifetime?.activity()
          }
        } catch (error) { fail(error instanceof Error ? error : new Error('Invalid extension output')) }
      })
      let stderrBytes = 0
      const readDiagnostics = createTrustedRaycastLineReader(65536)
      child.stderr.on('data', (chunk: Buffer) => {
        stderrBytes += chunk.length
        if (stderrBytes > 65536) { fail(new Error('Extension diagnostic output exceeded its bound')); return }
        // Active-command output is discarded; only the owned shutdown may supply these details.
        if (this.session === session || chosen.extensionId !== 'linear') return
        try {
          for (const line of readDiagnostics(chunk.toString('utf8'))) {
            let diagnostic: unknown
            try { diagnostic = JSON.parse(line) } catch { continue }
            if (!isUserRaycastOAuthCleanupDiagnostic(diagnostic) || diagnostic.sessionId !== id) continue
            // The worker emits one final report. Multiple reports cannot establish
            // a unique token pair or total, even when each report is valid alone.
            const prior = session.cleanupReport
            session.cleanupReport = prior ? {
              type: 'oauth-cleanup', extensionId: 'linear', sessionId: id,
              reasons: [...new Set([...prior.reasons, ...diagnostic.reasons])],
            } : diagnostic
          }
        } catch { fail(new Error('Extension diagnostic output exceeded its bound')) }
      })
      child.stdin.on('error', () => fail(new Error('Extension input channel closed')))
      child.once('error', () => fail(new Error('Extension failed to start')))
      child.once('close', () => fail(new Error('Extension exited')))
      try { this.options.onSession?.(owner, id) } catch (error) { fail(error instanceof Error ? error : new Error('Extension owner is unavailable')) }
      try { await ready } finally { readiness.stop() }
    } catch (error) {
      if (preparing && this.preparing === preparing) {
        preparing.controller.abort()
        try { preparing.cleanup(); this.preparing = undefined } finally { preparing.finish() }
        throw error
      }
      await this.close()
      rmSync(workspace, { recursive: true, force: true })
      support?.discardIfEmpty()
      throw error
    }
  }
  send(owner: UserRaycastOwner, event: UserRaycastEvent): void | Promise<void> {
    const session = this.session
    if (!session || owner.webContentsId !== session.owner.webContentsId || event.sessionId !== undefined && event.sessionId !== session.id) throw new Error('Extension owner is stale')
    if (event.kind === 'windowApplied') {
      if (!isUserRaycastEvent(event)) throw Error('Invalid window close receipt')
      const pending = session.windowReceipts.get(event.windowRequestId)
      if (!pending) {
        if (readRequestSequence('window', event.windowRequestId) > session.readSequences.window) throw Error('Unowned window close receipt')
        return
      }
      pending.receipt.receiveApplied({ ...event, requestId: event.windowRequestId })
      this.clearFeedbackTimer(pending.timer); session.windowReceipts.delete(event.windowRequestId)
      this.finishFeedback(session); return
    }
    if (event.kind === 'hudApplied') {
      if (!isUserRaycastEvent(event) || !session.hud) throw Error('Invalid HUD close receipt')
      session.hud.receiveApplied(event); return
    }
    if (event.kind === 'toastApplied') {
      const pending = session.toastPresentations.get(event.toastRevision)
      if (!isUserRaycastEvent(event) || event.sessionId !== session.id || !pending || pending.disposition !== undefined || pending.toastId !== event.toastId
        || pending.revision !== event.revision || pending.operation !== event.toastOperation) throw new Error('Toast presentation receipt is stale or invalid')
      if (event.disposition === 'discarded') { this.failSession(session, 'Toast presentation was discarded'); return }
      this.clearFeedbackTimer(pending.timer); delete pending.timer
      pending.disposition = 'applied'; this.flushToastPresentations(session); return
    }
    if (event.kind === 'toastDismiss') {
      if (!isUserRaycastEvent(event) || event.sessionId !== session.id || event.revision !== session.revision
        || session.toasts.get(event.toastId)?.revision !== event.toastRevision || session.toastDismissals.has(event.toastId)
        || session.toastDismissals.size >= USER_RAYCAST_TOAST_LIMIT) throw new Error('Toast dismissal is stale or busy')
      if (session.child.stdin.writableLength > 32768) throw new Error('Extension input is busy')
      const pending: PendingToastDismissal = { toastRevision: event.toastRevision }
      session.toastDismissals.set(event.toastId, pending)
      pending.timer = this.setFeedbackTimer(() => {
        if (this.session === session && session.toastDismissals.get(event.toastId) === pending) this.failSession(session, 'Toast dismissal timed out')
      }, USER_RAYCAST_TOAST_PRESENTATION_MS)
      session.child.stdin.write(`${JSON.stringify({ type: 'toast-dismiss', sessionId: session.id, toastId: event.toastId, toastRevision: event.toastRevision })}\n`)
      return
    }
    const menuClick = event.kind === 'menuAction' && session.candidate.mode === 'menu-bar'
    const toastClick = event.kind === 'toastAction'
    let initialRevision: number | undefined
    if (isUserRaycastEvent(event) && event.kind === 'fieldChanged' && event.initialSelection === true) {
      const field = session.fields.get(event.eventId)
      if (event.sessionId !== session.id || event.revision > session.revision || typeof event.value !== 'string' || field?.initialSelection !== event.value) throw new Error('Initial field selection is no longer current')
      // Initialization carries no user draft. Admit only the unchanged current
      // control and its exact projected choice; ordinary edits remain strict.
      initialRevision = session.revision
    }
    const admittedRevision = initialRevision ?? event.revision
    if (!isUserRaycastEvent(event) || admittedRevision !== session.revision || !toastClick && (session.action && !menuClick || session.run || session.field)) throw new Error('Extension event is stale or busy')
    if (!toastClick && [...session.toastActions.values()].some(action => action.eventId === event.eventId)) throw new Error('Extension event identity is busy')
    if (menuClick && session.menuQueue.length + Number(session.action !== undefined) >= USER_RAYCAST_MENU_ACTION_LIMIT) throw new Error('Menu action queue is full')
    if (session.child.stdin.writableLength > 32768) throw new Error('Extension input is busy')
    if (event.kind === 'fileRequested') return this.chooseFiles(session, event)
    if (event.kind === 'selectionChanged' || event.kind === 'searchChanged' && event.requestId !== undefined || event.kind === 'fieldChanged' || event.kind === 'fieldFocused' || event.kind === 'fieldBlurred' || event.kind === 'fieldSearchChanged' || event.kind === 'submenuOpened' || event.kind === 'submenuSearchChanged') {
      const selecting = event.kind === 'selectionChanged', field = session.fields.get(event.eventId)
      if (event.kind === 'submenuOpened' || event.kind === 'submenuSearchChanged') {
        const submenu = session.submenus.get(event.eventId), sequence = userRaycastSubmenuRequestSequence(event.requestId)
        if (event.sessionId !== session.id || session.candidate.mode !== undefined || !(event.kind === 'submenuOpened' ? submenu?.open : submenu?.search)
          || !(sequence > session.submenuRequestSequence)) throw new Error('Submenu request is stale, replayed, or invalid')
        session.submenuRequestSequence = sequence
      } else if (event.kind === 'searchChanged') {
        if (event.sessionId !== session.id || event.eventId !== 'search' || !session.searchable) throw new Error('Extension search is stale or invalid')
      } else if (selecting) {
        if (event.sessionId !== session.id || event.eventId !== session.selection?.eventId || !isUserRaycastSelectionId(event.value) || event.value !== null && !session.selection.ids.has(event.value)) throw new Error('Extension selection is stale or invalid')
      } else if (event.sessionId !== session.id || !field || !(event.kind === 'fieldSearchChanged' ? field.searchable && isUserRaycastFieldValue('text', event.value)
        : field.kind === 'file' ? event.kind !== 'fieldChanged' && event.value === null : isUserRaycastFieldValue(field.kind, event.value))) throw new Error('Extension field is stale or invalid')
      const completion = new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          delete session.field; reject(new Error('Field callback timed out'))
          if (this.session === session) void this.close().catch(error => this.options.onError?.(owner, error))
        }, 10000)
        const snapshot = Object.freeze({ ...event, revision: admittedRevision, ...('value' in event && Array.isArray(event.value) ? { value: Object.freeze([...event.value]) } : {}) }) as FieldInput
        session.field = { requestId: event.requestId!, eventId: event.eventId, resolve, reject, timer, retry: { event: snapshot, fieldKind: field?.kind, attempts: 0 } }
      })
      session.child.stdin.write(`${JSON.stringify({ type: 'event', ...event, revision: admittedRevision })}\n`)
      return completion
    }
    if (event.kind === 'datePicked') {
      const picker = session.dateActions.get(event.eventId)
      if (event.sessionId !== session.id || !picker) throw new Error('Date action is stale or invalid')
      if (typeof event.value === 'string' && (picker.min !== undefined && dateActionKey(event.value, picker.type) < dateActionKey(picker.min, picker.type) || picker.max !== undefined && dateActionKey(event.value, picker.type) > dateActionKey(picker.max, picker.type))) throw new Error('Date action selection is outside the allowed range')
    }
    if (event.kind === 'menuAction' && (session.candidate.mode !== 'menu-bar' || !session.menuActions.has(event.eventId))) throw new Error('Menu action is stale or invalid')
    if (event.kind === 'toastAction') {
      const toast = session.toasts.get(event.toastId)
      if (event.sessionId !== session.id || !toast || toast.revision !== event.toastRevision || !toast.actions.has(event.eventId)) throw new Error('Toast action is stale or invalid')
      if (session.toastDismissals.has(event.toastId) || session.toastActions.size >= USER_RAYCAST_TOAST_LIMIT || session.toastActions.has(event.toastId) || acceptedAction(session, event.eventId)) throw new Error('Toast action is busy')
    }
    if (event.kind === 'action' && (session.dateActions.has(event.eventId) || !session.actions.has(event.eventId) && event.eventId !== session.navigation)) throw new Error('Extension action is stale')
    // Back has one dedicated bounded handle, not permission to use clipboard/native effects.
    if (event.kind === 'toastAction') {
      const action: AcceptedToastAction = { eventId: event.eventId, revision: event.revision, nativeUsed: false, toastId: event.toastId }
      session.toastActions.set(event.toastId, action)
      action.timer = this.setFeedbackTimer(() => {
        if (this.session !== session || session.toastActions.get(action.toastId) !== action) return
        delete action.timer
        const error = new Error('Toast action timed out')
        this.options.onError?.(session.owner, error)
        this.options.onMessage(session.owner, { type: 'error', extensionId: session.candidate.extensionId, sessionId: session.id, revision: session.revision, message: error.message })
        void this.close().catch(closeError => this.options.onError?.(session.owner, closeError))
      }, USER_RAYCAST_TOAST_ACTION_MS)
    } else if (event.kind === 'action' || event.kind === 'datePicked' || event.kind === 'menuAction') {
      const action = { eventId: event.eventId, revision: event.revision, nativeUsed: event.eventId === session.navigation }
      if (menuClick && session.action) session.menuQueue.push(action)
      else { session.action = action; session.menuLifetime?.beginAction() }
    }
    session.child.stdin.write(`${JSON.stringify({ type: 'event', ...event })}\n`)
  }
  private setFeedbackTimer(callback: () => void, delay: number): ReturnType<typeof setTimeout> { return this.options.feedbackClock ? this.options.feedbackClock.setTimer(callback, delay) : setTimeout(callback, delay) }
  private clearFeedbackTimer(timer: ReturnType<typeof setTimeout> | undefined): void { if (timer !== undefined) { if (this.options.feedbackClock) this.options.feedbackClock.clearTimer(timer); else clearTimeout(timer) } }
  private popSessionToRoot(session: Session): void {
    if (this.session !== session || session.hudPopped) return
    session.hudPopped = true; session.toasts.clear()
    if (session.child.stdin.writableLength > frameBytes) { this.failSession(session, 'Extension input is busy'); return }
    // Already accepted controls precede this frame. Their original actors remain owned until their outcomes.
    session.child.stdin.write(`${JSON.stringify({ type: 'feedback-popped', sessionId: session.id })}\n`)
    for (const pending of session.toastPresentations.values()) {
      this.clearFeedbackTimer(pending.timer); delete pending.timer; pending.disposition = 'suppressed'
    }
    this.flushToastPresentations(session)
  }
  private applyWindowCloseOptions(session: Session, identity: ReadIdentity, options: UserRaycastHudOptions, current: () => boolean, signal: AbortSignal, deadline: number): Promise<void> {
    if (signal.aborted || !current()) return Promise.reject(Error('Window close owner is no longer current'))
    if (session.windowReceipts.size >= 8) return Promise.reject(Error('Window closing is busy'))
    const receipt = createUserRaycastCloseReceipt({ sessionId: session.id, revision: identity.revision, requestId: identity.requestId, options, signal,
      current: () => this.session === session,
      onApplied: applied => { if (applied.popToRootType !== 'suspended') this.popSessionToRoot(session) },
    })
    const pending = { receipt, timer: this.setFeedbackTimer(() => {
      if (this.session === session && session.windowReceipts.get(identity.requestId)?.receipt === receipt) this.failSession(session, 'Window close state was not confirmed')
    }, Math.max(1, deadline - performance.now())) }
    // Cancellation rejects the caller, but an emitted transition remains owned until its receipt or source revocation.
    session.windowReceipts.set(identity.requestId, pending)
    this.options.onMessage(session.owner, { type: 'window-close', extensionId: session.candidate.extensionId, sessionId: session.id,
      revision: identity.revision, windowRequestId: identity.requestId, windowOptions: options })
    return receipt.promise
  }
  private failSession(session: Session, message: string): void {
    if (this.session !== session) return
    this.options.onError?.(session.owner, new Error(message))
    this.options.onMessage(session.owner, { type: 'error', extensionId: session.candidate.extensionId, sessionId: session.id, revision: session.revision, message })
    void this.close().catch(error => this.options.onError?.(session.owner, error))
  }
  private flushToastPresentations(session: Session): void {
    while (this.session === session) {
      const entry = session.toastPresentations.entries().next().value
      if (!entry || !entry[1].disposition) break
      const [toastRevision, pending] = entry
      if (session.child.stdin.writableLength > frameBytes) { this.failSession(session, 'Extension input is busy'); return }
      this.clearFeedbackTimer(pending.timer); session.toastPresentations.delete(toastRevision)
      session.child.stdin.write(`${JSON.stringify({ type: 'toast-ack', sessionId: session.id, toastId: pending.toastId, toastRevision, toastOperation: pending.operation, disposition: pending.disposition })}\n`)
    }
    this.finishFeedback(session)
  }
  private finishFeedback(session: Session): void {
    if (this.session !== session || !session.runFinished && !session.hudPopped || pendingWindowClose(session) || session.run || session.field || session.alerts?.busy || session.hud?.busy || session.oauth?.busy || session.action || session.toastActions.size > 0 || session.toastPresentations.size > 0 || session.toastDismissals.size > 0 || !session.feedbackExpired && session.toasts.size > 0) return
    this.clearFeedbackTimer(session.feedbackTimer); delete session.feedbackTimer
    this.options.onMessage(session.owner, { type: 'retired', extensionId: session.candidate.extensionId, sessionId: session.id, revision: session.revision })
    void this.close().catch(closeError => this.options.onError?.(session.owner, closeError))
  }
  setMenuTracking(owner: UserRaycastOwner, sessionId: string, open: boolean): void {
    const session = this.session
    if (!session?.menuLifetime || owner.webContentsId !== session.owner.webContentsId || sessionId !== session.id || typeof open !== 'boolean') return
    session.menuOpen = open; session.menuLifetime.setOpen(open)
  }
  private chooseFiles(session: Session, event: UserRaycastFileEvent): Promise<void> {
    const field = session.fields.get(event.eventId), choose = this.options.chooseFiles
    if (!field || field.kind !== 'file' || !field.fileOptions || !choose) throw new Error('File selection is unavailable for this field')
    const options = field.fileOptions, controller = new AbortController()
    let resolve!: () => void, reject!: (error: Error) => void
    const completion = new Promise<void>((yes, no) => { resolve = yes; reject = no })
    const live = () => this.session === session && session.field === waiting
    const current = () => live() && session.revision === event.revision && session.fields.get(event.eventId) === field && !controller.signal.aborted
    const finish = (error?: Error): void => {
      if (!live()) return
      clearTimeout(waiting.timer); delete session.field; controller.abort(error)
      if (error) reject(error); else resolve()
    }
    const waiting: PendingField = { requestId: event.requestId, eventId: event.eventId, resolve, reject, controller, timer: setTimeout(() => {
      if (!live()) return
      const error = new Error('File selection timed out')
      finish(error)
      this.failSession(session, error.message)
    }, 60000) }
    session.field = waiting
    void Promise.resolve().then(() => {
      if (!current()) throw new Error('File field changed')
      return choose(session.owner, options, current, controller.signal, session.launchOrigin)
    }).then(result => {
      if (!current()) throw new Error('File field changed')
      if (result === null) { finish(); return }
      const paths = snapshotUserRaycastFilePaths(result)
      if (!paths || !options.allowMultipleSelection && paths.length > 1 || session.child.stdin.writableLength > 32768) throw new Error('Invalid file selection')
      // Only this Host-owned result becomes a private field edit; the renderer cannot supply paths.
      session.child.stdin.write(`${JSON.stringify({ type: 'event', sessionId: session.id, revision: event.revision, eventId: event.eventId, requestId: event.requestId, kind: 'fieldChanged', value: paths })}\n`)
    }).catch(() => finish(new Error('File selection is unavailable or no longer current.')))
    return completion
  }
  async closeOwner(owner: UserRaycastOwner): Promise<void> {
    if (this.preparing?.owner.webContentsId === owner.webContentsId && this.preparing.mode !== 'menu-bar'
      || (this.session ?? this.cleanupSession)?.owner.webContentsId === owner.webContentsId && !this.menuActive) await this.close()
  }
  async close(): Promise<void> {
    if (this.stopping) return this.stopping
    const preparing = this.preparing
    if (preparing) {
      preparing.controller.abort()
      this.stopping = (async () => { await preparing.done; if (this.preparing === preparing) { preparing.cleanup(); this.preparing = undefined } })()
      try { await this.stopping } finally { this.stopping = undefined }
      if (this.session || this.cleanupSession) await this.close()
      return
    }
    const session = this.session ?? this.cleanupSession
    if (!session) return
    // Revoke command input immediately, but keep ownership until teardown succeeds.
    this.cleanupSession = session
    this.session = undefined
    this.clearFeedbackTimer(session.feedbackTimer); delete session.feedbackTimer
    for (const action of session.toastActions.values()) this.clearFeedbackTimer(action.timer)
    session.toastActions.clear()
    for (const pending of session.toastPresentations.values()) this.clearFeedbackTimer(pending.timer)
    session.toastPresentations.clear()
    for (const pending of session.toastDismissals.values()) this.clearFeedbackTimer(pending.timer)
    session.toastDismissals.clear()
    session.menuLifetime?.close()
    for (const waiting of session.reads.values()) { clearTimeout(waiting.timer); waiting.controller.abort(new Error('Extension closed')) }
    session.reads.clear()
    for (const pending of session.windowReceipts.values()) { this.clearFeedbackTimer(pending.timer); pending.receipt.dispose() }
    session.windowReceipts.clear()
    if (session.field) { clearTimeout(session.field.timer); session.field.controller?.abort(new Error('Extension closed')); session.field.reject(new Error('Extension closed before the field callback completed')); delete session.field }
    if (!session.settled) { session.settled = true; session.reject(new Error('Extension was closed before readiness')) }
    this.stopping = (async () => {
      session.child.stdout.resume(); session.child.stderr.resume()
      // Allow two sequential revocations and 500 ms to flush the diagnostic and exit.
      const linear = session.candidate.extensionId === 'linear'
      const graceMs = linear ? 2 * USER_RAYCAST_LINEAR_REVOKE_MS + 500 : 250
      const cleanup = await Promise.allSettled([
        session.oauth?.close(), stopOwnedChild(session.child, graceMs, true, { allowExtendedGrace: linear }),
        session.hud?.close(), session.alerts?.close(),
      ])
      if (linear && session.child.exitCode !== 0) {
        // The cleanup writer exits with code 1. Discard reports from interrupted shutdowns.
        const report = session.child.exitCode === 1 && cleanup.every(result => result.status === 'fulfilled') ? session.cleanupReport : undefined
        this.options.onError?.(session.owner, oauthCleanupError(report))
      }
      const errors = cleanup.filter((result): result is PromiseRejectedResult => result.status === 'rejected').map(result => result.reason)
      if (errors.length === 1) throw errors[0]
      if (errors.length) throw new AggregateError(errors, 'Extension cleanup could not be confirmed')
      rmSync(session.workspace, { recursive: true, force: true })
      this.cleanupSession = undefined
    })()
    try { await this.stopping } finally { this.stopping = undefined }
  }
}
