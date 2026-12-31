import type { UserRaycastCandidate } from './user-raycast-install.ts'
import type { UserRaycastMessage } from './user-raycast-manager.ts'
import type { UserRaycastSourceCandidate } from './user-raycast-registry.ts'
import { userRaycastSourceFolder } from './user-raycast-source-url.ts'
import { USER_RAYCAST_SOURCE_LIMITS } from './user-raycast-source-limits.ts'
import { isUserRaycastFilePath, snapshotUserRaycastFilePaths } from './user-raycast-files.ts'
import { isUserRaycastToastProjection } from './user-raycast-toast-contract.ts'
import { snapshotUserRaycastHudOptions } from './user-raycast-hud-contract.ts'
import { isUserRaycastWindowCloseRequest, isUserRaycastWindowRequestId } from './user-raycast-window-contract.ts'
import { isUserRaycastDateValue } from './user-raycast-date.ts'
import { isUserRaycastFileIconPath } from './user-raycast-file-icon-contract.ts'
import { isUserRaycastSystemIconPath } from './user-raycast-system-icon-contract.ts'
import { isUserRaycastCommandAliasSettings, type UserRaycastCommandAliasSetting } from './user-raycast-command-alias-contract.ts'
import { isUserRaycastCommandShortcutSettings, type UserRaycastCommandShortcutSetting } from './user-raycast-command-shortcut-contract.ts'
import { isUserRaycastCommandVisibilitySettings, type UserRaycastCommandVisibilitySetting } from './user-raycast-command-visibility-contract.ts'
import { snapshotUserRaycastSavedTextActions, type UserRaycastSavedTextAction } from './user-raycast-saved-text-actions-contract.ts'
import { snapshotLauncherExtensionAppearance, type LauncherExtensionAppearance } from './launcher-extension-appearances.ts'
export { isUserRaycastFilePath } from './user-raycast-files.ts'

export const USER_RAYCAST_PROJECTION_TEXT_BYTES = 256 * 1024
export const USER_RAYCAST_PROJECTION_NODE_LIMIT = 8192
export const USER_RAYCAST_FRAME_BYTES = 1024 * 1024

export const USER_RAYCAST_IPC = Object.freeze({
  state: 'user-raycast:state', choose: 'user-raycast:choose', approve: 'user-raycast:approve', select: 'user-raycast:select',
  sourcePrepare: 'user-raycast:source-prepare', sourceBuild: 'user-raycast:source-build',
  mutate: 'user-raycast:mutate', open: 'user-raycast:open', event: 'user-raycast:event',
  close: 'user-raycast:close', view: 'user-raycast:view',
})
export type UserRaycastArgumentDefinition = Readonly<{ name: string; type: 'text' | 'password' | 'dropdown'; placeholder: string; required: boolean; data?: readonly Readonly<{ title: string; value: string }>[] }>
export type UserRaycastLaunchInfo = Readonly<{ digest: string; command: string; title: string; subtitle?: string; arguments: readonly UserRaycastArgumentDefinition[] }>
export type UserRaycastCommandMetadata = Readonly<{ subtitle?: string | null }>
export type UserRaycastOpenRequest = Readonly<{ digest: string; arguments: Readonly<Record<string, string>>; installationId?: string }>
export type UserRaycastRootInput = Readonly<{ arguments: Readonly<Record<string, string>>; fallbackText?: string }>
export type UserRaycastRootCommandInfo = Readonly<{ installationId: string; launch: UserRaycastLaunchInfo; fallback: boolean; savesInputs?: true }>
export type UserRaycastSelection = Readonly<{ id: string; digest: string }>
export type UserRaycastRefreshStatus = Readonly<{ state: 'on' | 'off' | 'unavailable'; error?: string }>
export type UserRaycastInstallation = Readonly<UserRaycastSelection & { installed: boolean; enabled: boolean; hasPrevious: boolean; extension?: UserRaycastCandidate; ownerOrAuthorName?: string }>
export type UserRaycastRefreshSetting = Readonly<{ command: string; title: string; interval: number; configured: boolean; enabled: boolean; requiresManualRun: boolean; lastRun?: number; lastError?: string }>
export type UserRaycastStatus = Readonly<{ candidate?: UserRaycastCandidate; sourceCandidate?: UserRaycastSourceCandidate; launch?: UserRaycastLaunchInfo; launchError?: string; digest: string; enabled: boolean; hasPrevious: boolean; installed: boolean; mode?: 'no-view' | 'menu-bar'; selectedId?: string; installations?: readonly UserRaycastInstallation[]; backgroundRefresh?: readonly UserRaycastRefreshSetting[]; backgroundRefreshError?: string; commandAliases?: readonly UserRaycastCommandAliasSetting[]; commandAliasError?: string; commandShortcuts?: readonly UserRaycastCommandShortcutSetting[]; commandShortcutError?: string; commandVisibility?: readonly UserRaycastCommandVisibilitySetting[]; commandVisibilityError?: string; launcherCommandsVisible?: boolean; launcherVisibilityError?: string; savedTextActions?: readonly UserRaycastSavedTextAction[]; savedTextActionError?: string; extensionAppearance?: LauncherExtensionAppearance | null; extensionAppearanceError?: string }>
export type UserRaycastMutation = 'enable' | 'disable' | 'remove' | 'recover' | 'reset-confirmations' | 'enable-background-refresh' | 'disable-background-refresh'
export type UserRaycastFieldKind = 'text' | 'password' | 'textarea' | 'checkbox' | 'dropdown' | 'tagpicker' | 'date' | 'file'
export type UserRaycastFieldValue = string | boolean | readonly string[] | null
export type UserRaycastFieldEvent = Readonly<{ sessionId: string; revision: number; eventId: string; requestId: string; kind: 'fieldChanged' | 'fieldFocused' | 'fieldBlurred' | 'fieldSearchChanged'; value: UserRaycastFieldValue; initialSelection?: true }>
export type UserRaycastSelectionEvent = Readonly<{ sessionId: string; revision: number; eventId: string; requestId: string; kind: 'selectionChanged'; value: string | null }>
export type UserRaycastSubmenuEvent = Readonly<{ sessionId: string; revision: number; eventId: string; requestId: string }> & (
  Readonly<{ kind: 'submenuOpened'; value?: never }> | Readonly<{ kind: 'submenuSearchChanged'; value: string }>
)
export function userRaycastSubmenuRequestSequence(value: unknown): number {
  if (typeof value !== 'string' || !/^submenu-request-[1-9]\d{0,15}$/.test(value)) return NaN
  const sequence = Number(value.slice('submenu-request-'.length))
  return Number.isSafeInteger(sequence) && value === `submenu-request-${sequence}` ? sequence : NaN
}
export type UserRaycastDateEvent = Readonly<{ sessionId: string; revision: number; eventId: string; kind: 'datePicked'; value: string | null }>
export type UserRaycastFileEvent = Readonly<{ sessionId: string; revision: number; eventId: string; requestId: string; kind: 'fileRequested'; value?: never }>
export type UserRaycastMenuEvent = Readonly<{ sessionId: string; revision: number; eventId: string; kind: 'menuAction'; clickType: 'left-click' | 'right-click'; value?: never }>
export type UserRaycastToastEvent = Readonly<{ sessionId: string; revision: number; eventId: string; kind: 'toastAction'; value?: never; toastId: string; toastRevision: number }>
export type UserRaycastToastAppliedEvent = Readonly<{ sessionId: string; revision: number; eventId: 'toast-presentation'; kind: 'toastApplied'; value?: never; toastId: string; toastRevision: number; toastOperation: 'show' | 'update' | 'hide'; disposition: 'applied' | 'discarded' }>
export type UserRaycastToastDismissEvent = Readonly<{ sessionId: string; revision: number; eventId: 'toast-dismiss'; kind: 'toastDismiss'; value?: never; toastId: string; toastRevision: number }>
export type UserRaycastHudAppliedEvent = Readonly<{ sessionId: string; revision: number; eventId: 'hud-close'; kind: 'hudApplied'; value?: never; hudRequestId: string; disposition: 'applied' | 'discarded' }>
export type UserRaycastWindowAppliedEvent = Readonly<{ sessionId: string; revision: number; eventId: 'window-close'; kind: 'windowApplied'; value?: never; windowRequestId: string; disposition: 'applied' | 'discarded' }>
export type UserRaycastEvent = Readonly<{ sessionId?: string; revision: number; eventId: string; kind: 'action' | 'searchChanged'; value?: string; requestId?: string }> | UserRaycastFieldEvent | UserRaycastSelectionEvent | UserRaycastSubmenuEvent | UserRaycastDateEvent | UserRaycastFileEvent | UserRaycastMenuEvent | UserRaycastToastEvent | UserRaycastToastAppliedEvent | UserRaycastToastDismissEvent | UserRaycastHudAppliedEvent | UserRaycastWindowAppliedEvent
export const isUserRaycastSelectionId = (value: unknown): value is string | null => value === null || typeof value === 'string' && value.length > 0 && value.length <= 128
export function isUserRaycastFieldValue(kind: unknown, value: unknown): value is UserRaycastFieldValue {
  if (kind === 'file') return snapshotUserRaycastFilePaths(value) !== undefined
  if (kind === 'date') return isUserRaycastDateValue(value)
  if (kind === 'tagpicker') return Array.isArray(value) && value.length <= 64 && Object.keys(value).length === value.length && !Object.hasOwn(value, 'toJSON')
    && Array.from(value).every(entry => typeof entry === 'string' && entry.length <= 16384) && new Set(value).size === value.length
    && new TextEncoder().encode(JSON.stringify(value)).byteLength <= 16384
  return kind === 'checkbox' ? typeof value === 'boolean' : ['text', 'password', 'textarea', 'dropdown'].includes(kind as string) && typeof value === 'string' && value.length <= 16384
}
export const USER_RAYCAST_LINEAR_REVOKE_MS = 3500
export type UserRaycastOAuthCleanupReason = 'transport' | 'timeout' | 'unknown' | `http-${number}`
export type UserRaycastOAuthCleanupCounts = Readonly<{ attempted: number; confirmed: number; failed: number }>
export type UserRaycastOAuthCleanupPair = Readonly<Record<'refresh' | 'access', UserRaycastOAuthCleanupReason | 'confirmed'>>
export type UserRaycastOAuthCleanupDiagnostic = Readonly<{
  type: 'oauth-cleanup'; extensionId: 'linear'; sessionId: string; reasons: readonly UserRaycastOAuthCleanupReason[]
  counts?: UserRaycastOAuthCleanupCounts; pair?: UserRaycastOAuthCleanupPair
}>
const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)
const digest = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const identity = (value: unknown): boolean => typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(value)
const commandIdentity = (value: unknown): boolean => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(value)
const exact = (value: object, expected: string[]): boolean => JSON.stringify(Object.keys(value).sort()) === JSON.stringify(expected.sort())
const argumentText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length <= max && value.isWellFormed() && new TextEncoder().encode(value).byteLength <= max
const argumentRecord = (value: unknown): value is Record<string, unknown> => record(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value))
  && Reflect.ownKeys(value).length <= 512 && Reflect.ownKeys(value).every(key => { const descriptor = Object.getOwnPropertyDescriptor(value, key)!; return typeof key === 'string' && descriptor.enumerable && Object.hasOwn(descriptor, 'value') })
const argumentArray = (value: unknown, max: number): value is unknown[] => Array.isArray(value) && Object.getPrototypeOf(value) === Array.prototype && value.length <= max
  && Reflect.ownKeys(value).length === value.length + 1 && Array.from({ length: value.length }, (_, index) => Object.getOwnPropertyDescriptor(value, index)).every(descriptor => descriptor?.enumerable && Object.hasOwn(descriptor, 'value'))

/** Inert command-owned data, not a manifest rewrite or caller-selected namespace. */
export function snapshotUserRaycastCommandMetadata(value: unknown): UserRaycastCommandMetadata | undefined {
  if (!argumentRecord(value) || Object.keys(value).some(key => key !== 'subtitle')) return
  const subtitle = Object.getOwnPropertyDescriptor(value, 'subtitle')?.value
  if (subtitle !== undefined && subtitle !== null && (!argumentText(subtitle, 512) || subtitle.includes('\0'))) return
  return Object.freeze(subtitle === undefined ? {} : { subtitle })
}

/** Inert manifest definitions shared by admission and browser projection; never values or callbacks. */
export function snapshotUserRaycastArgumentDefinitions(value: unknown): readonly UserRaycastArgumentDefinition[] | undefined {
  if (value === undefined) return Object.freeze([])
  if (!argumentArray(value, 3)) return
  const names = new Set<string>(), result: UserRaycastArgumentDefinition[] = []
  let bytes = 2
  for (const argument of value) {
    if (!argumentRecord(argument) || typeof argument.name !== 'string' || !/^[a-zA-Z0-9._~-]{2,255}$/.test(argument.name) || names.has(argument.name)
      || !['text', 'password', 'dropdown'].includes(argument.type as string) || argument.required !== undefined && typeof argument.required !== 'boolean'
      || argument.placeholder !== undefined && !argumentText(argument.placeholder, 512)) return
    const item: UserRaycastArgumentDefinition = { name: argument.name, type: argument.type as UserRaycastArgumentDefinition['type'], placeholder: argument.placeholder as string | undefined ?? argument.name, required: argument.required === true }
    names.add(item.name)
    if (item.type === 'dropdown') {
      if (!argumentArray(argument.data, 256) || !argument.data.length) return
      const data: Array<Readonly<{ title: string; value: string }>> = []
      for (const option of argument.data) {
        if (!argumentRecord(option) || !argumentText(option.value, 16384)) return
        const title = option.title === undefined ? option.value : option.title
        if (!argumentText(title, 512)) return
        const choice = Object.freeze({ title, value: option.value })
        bytes += new TextEncoder().encode(JSON.stringify(choice)).byteLength + 1
        if (bytes > 65536) return
        data.push(choice)
      }
      result.push(Object.freeze({ ...item, data: Object.freeze(data) }))
    } else result.push(Object.freeze(item))
  }
  return new TextEncoder().encode(JSON.stringify(result)).byteLength <= 65536 ? Object.freeze(result) : undefined
}
export function isUserRaycastLaunchInfo(value: unknown): value is UserRaycastLaunchInfo {
  if (!argumentRecord(value) || !exact(value, ['digest', 'command', 'title', 'arguments', ...(Object.hasOwn(value, 'subtitle') ? ['subtitle'] : [])]) || !digest(value.digest) || !commandIdentity(value.command) || !argumentText(value.title, 512)
    || Object.hasOwn(value, 'subtitle') && (!argumentText(value.subtitle, 512) || value.subtitle.includes('\0'))
    || !argumentArray(value.arguments, 3) || !snapshotUserRaycastArgumentDefinitions(value.arguments)) return false
  return value.arguments.every(argument => argumentRecord(argument) && exact(argument, ['name', 'type', 'placeholder', 'required', ...(argument.type === 'dropdown' ? ['data'] : [])])
    && typeof argument.required === 'boolean' && typeof argument.placeholder === 'string'
    && (argument.type !== 'dropdown' || (argument.data as unknown[]).every(option => argumentRecord(option) && exact(option, ['title', 'value']) && typeof option.title === 'string')))
}
export function snapshotUserRaycastOpenRequest(value: unknown): UserRaycastOpenRequest | undefined {
  if (!argumentRecord(value) || !exact(value, ['digest', 'arguments', ...(Object.hasOwn(value, 'installationId') ? ['installationId'] : [])]) || !digest(value.digest)
    || Object.hasOwn(value, 'installationId') && !(value.installationId === 'legacy' || digest(value.installationId))) return
  const arguments_ = snapshotArgumentValues(value.arguments)
  if (!arguments_) return
  const request = { digest: value.digest, arguments: arguments_, ...(Object.hasOwn(value, 'installationId') ? { installationId: value.installationId as string } : {}) }
  return new TextEncoder().encode(JSON.stringify(request)).byteLength <= 65536 ? Object.freeze(request) : undefined
}

function snapshotArgumentValues(value: unknown): Readonly<Record<string, string>> | undefined {
  if (!argumentRecord(value) || Object.keys(value).length > 3) return
  const entries: Array<[string, string]> = []
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string' || !/^[a-zA-Z0-9._~-]{2,255}$/.test(key)) return
    const property = Object.getOwnPropertyDescriptor(value, key)
    if (!property || !Object.hasOwn(property, 'value') || !argumentText(property.value, 16384)) return
    entries.push([key, property.value])
  }
  return Object.freeze(Object.fromEntries(entries))
}

/** A small, data-only refresh indicator safe to project on ordinary launcher results. */
export function snapshotUserRaycastRefreshStatus(value: unknown): UserRaycastRefreshStatus | undefined {
  try {
    if (!argumentRecord(value) || !exact(value, ['state', ...(Object.hasOwn(value, 'error') ? ['error'] : [])])
      || !['on', 'off', 'unavailable'].includes(value.state as string)) return
    const hasError = Object.hasOwn(value, 'error'), error = hasError ? value.error : undefined
    if (hasError && (typeof error !== 'string' || !argumentText(error, 512) || error.length === 0)) return
    if (value.state === 'unavailable' && !hasError) return
    return Object.freeze({ state: value.state as UserRaycastRefreshStatus['state'], ...(hasError ? { error: error as string } : {}) })
  } catch { return }
}

/** Browser-safe, canonical root input data; it never carries a provider or native value. */
export function snapshotUserRaycastRootInput(value: unknown): UserRaycastRootInput | undefined {
  try {
    if (!argumentRecord(value) || !exact(value, ['arguments', ...(Object.hasOwn(value, 'fallbackText') ? ['fallbackText'] : [])])) return
    const arguments_ = snapshotArgumentValues(value.arguments)
    if (!arguments_) return
    const fallbackText = Object.hasOwn(value, 'fallbackText') ? value.fallbackText : undefined
    if (Object.hasOwn(value, 'fallbackText') && (typeof fallbackText !== 'string' || !argumentText(fallbackText, 16384) || fallbackText.includes('\0'))) return
    const result = { arguments: arguments_, ...(typeof fallbackText === 'string' ? { fallbackText } : {}) }
    return new TextEncoder().encode(JSON.stringify(result)).byteLength <= 65536 ? Object.freeze(result) : undefined
  } catch { return }
}

/** A root-facing command description with copied manifest metadata and no filesystem targets. */
export function snapshotUserRaycastRootCommandInfo(value: unknown): UserRaycastRootCommandInfo | undefined {
  try {
    if (!argumentRecord(value) || !exact(value, ['installationId', 'launch', 'fallback', ...(Object.hasOwn(value, 'savesInputs') ? ['savesInputs'] : [])])
      || !(value.installationId === 'legacy' || digest(value.installationId)) || typeof value.fallback !== 'boolean'
      || Object.hasOwn(value, 'savesInputs') && value.savesInputs !== true
      || !isUserRaycastLaunchInfo(value.launch)) return
    const arguments_ = snapshotUserRaycastArgumentDefinitions(value.launch.arguments)
    if (!arguments_) return
    const launch: UserRaycastLaunchInfo = Object.freeze({
      digest: value.launch.digest, command: value.launch.command, title: value.launch.title,
      ...(Object.hasOwn(value.launch, 'subtitle') ? { subtitle: value.launch.subtitle } : {}), arguments: arguments_,
    })
    const result: UserRaycastRootCommandInfo = Object.freeze({ installationId: value.installationId, launch, fallback: value.fallback, ...(value.savesInputs === true ? { savesInputs: true as const } : {}) })
    return new TextEncoder().encode(JSON.stringify(result)).byteLength <= 131072 ? result : undefined
  } catch { return }
}

// Host-only shutdown details: no provider messages, bodies, URLs or credential identifiers.
export function isUserRaycastOAuthCleanupReasons(value: unknown): value is readonly UserRaycastOAuthCleanupReason[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 512 && Array.from(value).every(reason => typeof reason === 'string'
    && (reason === 'transport' || reason === 'timeout' || reason === 'unknown' || reason.length === 8 && /^http-[1-5]\d{2}$/.test(reason) && reason !== 'http-200'))
}
export function isUserRaycastOAuthCleanupCounts(value: unknown): value is UserRaycastOAuthCleanupCounts {
  if (!record(value) || !exact(value, ['attempted', 'confirmed', 'failed'])) return false
  const { attempted, confirmed, failed } = value
  return typeof attempted === 'number' && typeof confirmed === 'number' && typeof failed === 'number'
    && [attempted, confirmed, failed].every(count => Number.isSafeInteger(count) && count >= 0 && count <= 512) && attempted === confirmed + failed
}
export function isUserRaycastOAuthCleanupPair(value: unknown, counts: unknown, reasons: readonly string[]): value is UserRaycastOAuthCleanupPair {
  if (!record(value) || !exact(value, ['refresh', 'access']) || !isUserRaycastOAuthCleanupCounts(counts) || counts.attempted !== 2) return false
  const failures = [value.refresh, value.access].filter(result => result !== 'confirmed')
  if (!isUserRaycastOAuthCleanupReasons(failures) || failures.length !== counts.failed) return false
  const codes = new Set<string>(failures)
  return codes.size === reasons.length && reasons.every(reason => codes.delete(reason))
}
export function isUserRaycastOAuthCleanupDiagnostic(value: unknown): value is UserRaycastOAuthCleanupDiagnostic {
  return record(value) && exact(value, ['type', 'extensionId', 'sessionId', 'reasons', ...['counts', 'pair'].filter(key => Object.hasOwn(value, key))])
    && value.type === 'oauth-cleanup' && value.extensionId === 'linear'
    && typeof value.sessionId === 'string' && value.sessionId.length <= 128 && isUserRaycastOAuthCleanupReasons(value.reasons)
    && (!Object.hasOwn(value, 'counts') || isUserRaycastOAuthCleanupCounts(value.counts) && value.counts.failed >= value.reasons.length)
    && (!Object.hasOwn(value, 'pair') || isUserRaycastOAuthCleanupPair(value.pair, value.counts, value.reasons))
}
export function isUserRaycastCandidate(value: unknown): value is UserRaycastCandidate {
  return record(value) && exact(value, ['command', 'digest', 'extensionId', 'title', ...(['mode', 'version', 'license', 'source'] as const).filter(key => Object.hasOwn(value, key))])
    && commandIdentity(value.command) && identity(value.extensionId) && digest(value.digest) && typeof value.title === 'string' && value.title.length > 0 && value.title.length <= 128
    && (value.mode === undefined || value.mode === 'no-view' || value.mode === 'menu-bar')
    && (value.version === undefined || typeof value.version === 'string' && value.version.length <= 64)
    && (value.license === undefined || typeof value.license === 'string' && value.license.length <= 128)
    && (value.source === undefined || typeof value.source === 'string' && value.source.length <= 512 && value.source.startsWith('https://'))
}
export function isUserRaycastSourceSelection(value: unknown): value is Readonly<{ extensionId: string; command: string }> {
  return record(value) && exact(value, ['extensionId', 'command']) && identity(value.extensionId) && commandIdentity(value.command)
}
export function isUserRaycastSourceCandidate(value: unknown): value is UserRaycastSourceCandidate {
  return record(value) && exact(value, ['command', 'digest', 'extensionId', 'title', 'license', 'revision', 'tree', 'files', 'bytes', 'source', 'mode', ...(Object.hasOwn(value, 'version') ? ['version'] : [])])
    && isUserRaycastSourceSelection({ extensionId: value.extensionId, command: value.command }) && digest(value.digest)
    && typeof value.title === 'string' && value.title.length > 0 && value.title.length <= 128 && value.license === 'MIT'
    && typeof value.revision === 'string' && /^[a-f0-9]{40}$/.test(value.revision) && typeof value.tree === 'string' && /^[a-f0-9]{40}$/.test(value.tree)
    && Number.isSafeInteger(value.files) && (value.files as number) > 0 && (value.files as number) <= USER_RAYCAST_SOURCE_LIMITS.files
    && Number.isSafeInteger(value.bytes) && (value.bytes as number) > 0 && (value.bytes as number) <= USER_RAYCAST_SOURCE_LIMITS.bytes
    && (value.mode === 'view' || value.mode === 'no-view' || value.mode === 'menu-bar')
    && userRaycastSourceFolder(value.source, value.revision) !== undefined
    && (value.version === undefined || typeof value.version === 'string' && value.version.length <= 64)
}
export function snapshotUserRaycastSelection(value: unknown): UserRaycastSelection | undefined {
  if (!argumentRecord(value) || !exact(value, ['id', 'digest']) || !(value.id === 'legacy' || digest(value.id)) || !(value.digest === '' || digest(value.digest))) return
  return Object.freeze({ id: value.id, digest: value.digest })
}
function isUserRaycastInstallation(value: unknown): value is UserRaycastInstallation {
  if (!argumentRecord(value) || !exact(value, ['id', 'digest', 'installed', 'enabled', 'hasPrevious', ...(Object.hasOwn(value, 'extension') ? ['extension'] : []), ...(Object.hasOwn(value, 'ownerOrAuthorName') ? ['ownerOrAuthorName'] : [])])
    || !snapshotUserRaycastSelection({ id: value.id, digest: value.digest }) || typeof value.installed !== 'boolean' || typeof value.enabled !== 'boolean' || typeof value.hasPrevious !== 'boolean'
    || Object.hasOwn(value, 'ownerOrAuthorName') && (!argumentText(value.ownerOrAuthorName, 1024) || !value.ownerOrAuthorName.trim() || /[\u0000-\u001f\u007f-\u009f]/.test(value.ownerOrAuthorName))) return false
  return value.installed ? argumentRecord(value.extension) && isUserRaycastCandidate(value.extension) && value.extension.digest === value.digest
    : value.enabled === false && value.hasPrevious === true && !Object.hasOwn(value, 'extension') && !Object.hasOwn(value, 'ownerOrAuthorName')
}
function isUserRaycastRefreshSetting(value: unknown): value is UserRaycastRefreshSetting {
  return argumentRecord(value) && exact(value, ['command', 'title', 'interval', 'configured', 'enabled', 'requiresManualRun', ...(['lastRun', 'lastError'] as const).filter(key => Object.hasOwn(value, key))])
    && commandIdentity(value.command) && argumentText(value.title, 512) && value.title.length > 0
    && typeof value.interval === 'number' && Number.isSafeInteger(value.interval) && value.interval >= 60_000 && value.interval <= 365 * 86_400_000
    && typeof value.configured === 'boolean' && typeof value.enabled === 'boolean' && typeof value.requiresManualRun === 'boolean' && !(value.enabled && value.requiresManualRun)
    && (value.configured || value.enabled === false && (!Object.hasOwn(value, 'lastError') || Object.hasOwn(value, 'lastRun')))
    && (!Object.hasOwn(value, 'lastRun') || typeof value.lastRun === 'number' && Number.isSafeInteger(value.lastRun) && value.lastRun >= 0 && value.lastRun <= 8_640_000_000_000_000)
    && (!Object.hasOwn(value, 'lastError') || argumentText(value.lastError, 512) && value.lastError.length > 0)
}
export function isUserRaycastStatus(value: unknown): value is UserRaycastStatus {
  if (!argumentRecord(value) || !exact(value, ['digest', 'enabled', 'hasPrevious', 'installed', ...(['candidate', 'sourceCandidate', 'mode', 'launch', 'launchError', 'selectedId', 'installations', 'backgroundRefresh', 'backgroundRefreshError', 'commandAliases', 'commandAliasError', 'commandShortcuts', 'commandShortcutError', 'commandVisibility', 'commandVisibilityError', 'launcherCommandsVisible', 'launcherVisibilityError', 'savedTextActions', 'savedTextActionError', 'extensionAppearance', 'extensionAppearanceError'] as const).filter(key => Object.hasOwn(value, key))])
    || !(value.digest === '' || digest(value.digest)) || typeof value.enabled !== 'boolean' || typeof value.hasPrevious !== 'boolean' || typeof value.installed !== 'boolean'
    || !(value.mode === undefined || value.mode === 'no-view' || value.mode === 'menu-bar')
    || Object.hasOwn(value, 'candidate') && !isUserRaycastCandidate(value.candidate)
    || Object.hasOwn(value, 'sourceCandidate') && !isUserRaycastSourceCandidate(value.sourceCandidate)
    || Object.hasOwn(value, 'launch') && !(value.installed === true && !Object.hasOwn(value, 'launchError') && isUserRaycastLaunchInfo(value.launch) && value.launch.digest === value.digest)
    || Object.hasOwn(value, 'launchError') && !(value.installed === true && argumentText(value.launchError, 512))
    || Object.hasOwn(value, 'commandAliases') && !(value.installed === true && digest(value.digest) && !Object.hasOwn(value, 'commandAliasError') && isUserRaycastCommandAliasSettings(value.commandAliases))
    || Object.hasOwn(value, 'commandAliasError') && !(value.installed === true && digest(value.digest) && argumentText(value.commandAliasError, 512) && value.commandAliasError.length > 0)
    || Object.hasOwn(value, 'commandShortcuts') && !(value.installed === true && digest(value.digest) && !Object.hasOwn(value, 'commandShortcutError') && isUserRaycastCommandShortcutSettings(value.commandShortcuts))
    || Object.hasOwn(value, 'commandShortcutError') && !(value.installed === true && digest(value.digest) && argumentText(value.commandShortcutError, 512) && value.commandShortcutError.length > 0)
    || Object.hasOwn(value, 'commandVisibility') && !(value.installed === true && digest(value.digest) && !Object.hasOwn(value, 'commandVisibilityError') && isUserRaycastCommandVisibilitySettings(value.commandVisibility))
    || Object.hasOwn(value, 'commandVisibilityError') && !(value.installed === true && digest(value.digest) && argumentText(value.commandVisibilityError, 512) && value.commandVisibilityError.length > 0)
    || Object.hasOwn(value, 'launcherCommandsVisible') && !(typeof value.launcherCommandsVisible === 'boolean' && !Object.hasOwn(value, 'launcherVisibilityError'))
    || Object.hasOwn(value, 'launcherVisibilityError') && !(argumentText(value.launcherVisibilityError, 512) && value.launcherVisibilityError.length > 0)
    || Object.hasOwn(value, 'savedTextActions') && !(!Object.hasOwn(value, 'savedTextActionError') && snapshotUserRaycastSavedTextActions(value.savedTextActions))
    || Object.hasOwn(value, 'savedTextActionError') && !(argumentText(value.savedTextActionError, 512) && value.savedTextActionError.length > 0)
    || Object.hasOwn(value, 'extensionAppearance') && !(value.installed === true && digest(value.digest) && !Object.hasOwn(value, 'extensionAppearanceError') && (value.extensionAppearance === null || snapshotLauncherExtensionAppearance(value.extensionAppearance)))
    || Object.hasOwn(value, 'extensionAppearanceError') && !(value.installed === true && digest(value.digest) && argumentText(value.extensionAppearanceError, 512) && value.extensionAppearanceError.length > 0)
    || Object.hasOwn(value, 'backgroundRefreshError') && !(value.installed === true && digest(value.digest) && !Object.hasOwn(value, 'backgroundRefresh') && argumentText(value.backgroundRefreshError, 512) && value.backgroundRefreshError.length > 0)
    || Object.hasOwn(value, 'backgroundRefresh') && !(value.installed === true && digest(value.digest) && argumentArray(value.backgroundRefresh, 128) && value.backgroundRefresh.every(isUserRaycastRefreshSetting)
      && new Set(value.backgroundRefresh.map(entry => entry.command)).size === value.backgroundRefresh.length && new TextEncoder().encode(JSON.stringify(value.backgroundRefresh)).byteLength <= 262144)) return false
  if (!Object.hasOwn(value, 'selectedId') && !Object.hasOwn(value, 'installations')) return true
  if (!(value.selectedId === 'legacy' || digest(value.selectedId)) || !argumentArray(value.installations, 65) || !value.installations.every(isUserRaycastInstallation)
    || new Set(value.installations.map(entry => entry.id)).size !== value.installations.length || new TextEncoder().encode(JSON.stringify(value.installations)).byteLength > 262144) return false
  const selected = value.installations.find(entry => entry.id === value.selectedId)
  return selected ? ['digest', 'installed', 'enabled', 'hasPrevious'].every(key => selected[key as keyof UserRaycastInstallation] === value[key])
    : value.selectedId === 'legacy' && value.digest === '' && !value.installed && !value.enabled && !value.hasPrevious
}
export function isUserRaycastApproval(value: unknown): value is Readonly<{ digest: string }> {
  return record(value) && exact(value, ['digest']) && digest(value.digest)
}
export function isUserRaycastMutation(value: unknown): value is UserRaycastMutation {
  return value === 'enable' || value === 'disable' || value === 'remove' || value === 'recover' || value === 'reset-confirmations' || value === 'enable-background-refresh' || value === 'disable-background-refresh'
}
export function snapshotUserRaycastMutation(value: unknown): Readonly<UserRaycastSelection & { action: UserRaycastMutation; command?: string }> | undefined {
  if (!argumentRecord(value) || !isUserRaycastMutation(value.action)) return
  const commandScoped = value.action === 'reset-confirmations' || value.action === 'enable-background-refresh' || value.action === 'disable-background-refresh'
  if (!exact(value, commandScoped ? ['action', 'id', 'digest', 'command'] : ['action', 'id', 'digest'])
    || commandScoped && !commandIdentity(value.command)) return
  const selection = snapshotUserRaycastSelection({ id: value.id, digest: value.digest })
  return selection ? Object.freeze({ ...selection, action: value.action, ...(commandScoped ? { command: value.command as string } : {}) }) : undefined
}
// Filesystem targets stay in private action requests, never in the inert view.
export type UserRaycastApplication = Readonly<{ kind: 'name' | 'bundleId' | 'path'; value: string }>
export function isUserRaycastApplication(value: unknown): value is UserRaycastApplication {
  if (!record(value) || !exact(value, ['kind', 'value']) || typeof value.value !== 'string' || !value.value.isWellFormed()) return false
  const text = value.value
  if (value.kind === 'path') return isUserRaycastFilePath(text) && text.endsWith('.app') && text.split('/').slice(1).every(part => !!part && part !== '.' && part !== '..')
  if (!text || text.length > 256 || text.trim() !== text || text.startsWith('-') || /[\u0000-\u001f\u007f/\\:]/.test(text) || new TextEncoder().encode(text).byteLength > 256) return false
  return value.kind === 'name' || value.kind === 'bundleId' && /^[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(text)
}
export type UserRaycastApplicationInfo = Readonly<{ name: string; path: string; localizedName?: string; bundleId?: string; windowsAppId?: string }>
export type UserRaycastApplicationLookupTarget = Readonly<{ path: string } | { url: string }>
export type UserRaycastApplicationLookup = Readonly<{ kind: 'all' | 'frontmost' }>
  | (Readonly<{ kind: 'suitable' | 'default' }> & UserRaycastApplicationLookupTarget)
  | Readonly<{ kind: 'file-icon' | 'system-icon'; path: string }>
export function isUserRaycastApplicationLookup(value: unknown): value is UserRaycastApplicationLookup {
  if (!record(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return false
  const keys = Reflect.ownKeys(value), kind = Object.getOwnPropertyDescriptor(value, 'kind')
  if (!kind?.enumerable || !Object.hasOwn(kind, 'value')) return false
  if (kind.value === 'all' || kind.value === 'frontmost') return keys.length === 1
  if (kind.value !== 'suitable' && kind.value !== 'default' && kind.value !== 'file-icon' && kind.value !== 'system-icon' || keys.length !== 2) return false
  const path = Object.getOwnPropertyDescriptor(value, 'path')
  if (kind.value === 'system-icon') return path?.enumerable === true && Object.hasOwn(path, 'value') && isUserRaycastSystemIconPath(path.value)
  if (kind.value === 'file-icon') return path?.enumerable === true && Object.hasOwn(path, 'value') && isUserRaycastFileIconPath(path.value)
  if (path === undefined) {
    const url = Object.getOwnPropertyDescriptor(value, 'url')
    return url?.enumerable === true && Object.hasOwn(url, 'value') && isUserRaycastWebUrl(url.value) && new URL(url.value).href === url.value
  }
  return path.enumerable === true && Object.hasOwn(path, 'value') && isUserRaycastFilePath(path.value)
    && (path.value === '/' || path.value.split('/').slice(1).every((part: string) => !!part && part !== '.' && part !== '..'))
}
export const MAX_USER_RAYCAST_APPLICATIONS = 1024
export const MAX_USER_RAYCAST_APPLICATION_BYTES = 65536
// Copy only bounded own data; a provider's getters or prototype never become SDK results.
export function snapshotUserRaycastApplicationInfo(value: unknown): UserRaycastApplicationInfo | undefined {
  if (!record(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return
  const keys = Reflect.ownKeys(value), allowed = ['name', 'path', 'localizedName', 'bundleId', 'windowsAppId']
  if (keys.length < 2 || keys.length > allowed.length || keys.some(key => typeof key !== 'string' || !allowed.includes(key))) return
  const data: Record<string, unknown> = {}
  for (const key of keys as string[]) {
    const property = Object.getOwnPropertyDescriptor(value, key)
    if (!property || !Object.hasOwn(property, 'value')) return
    if (property.value !== undefined) data[key] = property.value
  }
  const text = (value: unknown): value is string => typeof value === 'string' && !!value && value.length <= 256 && value.isWellFormed()
    && !/[\u0000-\u001f\u007f]/.test(value) && new TextEncoder().encode(value).byteLength <= 256
  if (!text(data.name) || !isUserRaycastApplication({ kind: 'path', value: data.path })
    || ['localizedName', 'bundleId', 'windowsAppId'].some(key => Object.hasOwn(data, key) && !text(data[key]))
    || data.bundleId !== undefined && !isUserRaycastApplication({ kind: 'bundleId', value: data.bundleId })) return
  return data as UserRaycastApplicationInfo
}
export function snapshotUserRaycastApplications(value: unknown): UserRaycastApplicationInfo[] | undefined {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return
  const length = Object.getOwnPropertyDescriptor(value, 'length')?.value
  if (!Number.isSafeInteger(length) || length < 0 || length > MAX_USER_RAYCAST_APPLICATIONS || Reflect.ownKeys(value).length !== length + 1) return
  const result: UserRaycastApplicationInfo[] = []
  let bytes = 2
  for (let index = 0; index < length; index++) {
    const property = Object.getOwnPropertyDescriptor(value, String(index))
    if (!property || !Object.hasOwn(property, 'value')) return
    const app = snapshotUserRaycastApplicationInfo(property.value)
    if (!app) return
    bytes += new TextEncoder().encode(JSON.stringify(app)).byteLength + (index ? 1 : 0)
    if (bytes > MAX_USER_RAYCAST_APPLICATION_BYTES) return
    result.push(app)
  }
  return result
}
export function isUserRaycastApplicationOpenTarget(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 4096 || !value.isWellFormed()) return false
  if (value.startsWith('/')) return isUserRaycastFilePath(value) && (value === '/' || value.split('/').slice(1).every(part => !!part && part !== '.' && part !== '..'))
  return isUserRaycastWebUrl(value) && new URL(value).href === value
}
export function isUserRaycastTrashPaths(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 64 && Object.keys(value).length === value.length && !Object.hasOwn(value, 'toJSON')
    && Array.from(value).every(isUserRaycastFilePath) && new Set(value).size === value.length
    && new TextEncoder().encode(JSON.stringify(value)).byteLength <= 65536
}
// Browser targets never cross the inert view: only a current private action may ask the Host.
export function isUserRaycastWebUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 4096 || new TextEncoder().encode(value).byteLength > 4096
    || !/^https?:\/\//i.test(value) || /[\u0000-\u0020\u007f\\]/.test(value)) return false
  try { const url = new URL(value); return url.href.length <= 4096 && (url.protocol === 'https:' || url.protocol === 'http:') && !!url.hostname && !url.username && !url.password }
  catch { return false }
}

export class LinearRegistrationRequiredError extends Error {
  readonly action: boolean
  constructor(action = false) {
    super(action ? 'This Linear command needs a matching action registration.' : 'This Linear view needs a matching read-only registration.')
    this.action = action
  }
}

export function isUserRaycastAuthUrl(value: unknown): value is string {
  return isLinearAuthorizationUrl(value, 'read')
}

// The renderer-facing auth-url message above stays read-only. The additional
// scopes are only for the host-owned authorization lease of an approved action.
export function isLinearAuthorizationUrl(value: unknown, scope: string): value is string {
  if (!['read', 'read,issues:create', 'read,comments:create', 'read,write'].includes(scope)) return false
  if (typeof value !== 'string' || value.length > 4096 || value.trim() !== value) return false
  try {
    const url = new URL(value)
    const params = url.searchParams
    return url.protocol === 'https:' && url.host === 'linear.app' && url.pathname === '/oauth/authorize' && !value.includes('#') && !url.username && !url.password
      && [...params.keys()].sort().join(',') === 'actor,client_id,code_challenge,code_challenge_method,redirect_uri,response_type,scope,state'
      && params.get('redirect_uri') === 'http://127.0.0.1:38437/linear/callback' && params.get('response_type') === 'code'
      && params.get('scope') === scope && params.get('actor') === 'user' && params.get('code_challenge_method') === 'S256'
      && /^[A-Za-z0-9_-]{43}$/.test(params.get('state') ?? '') && /^[A-Za-z0-9_-]{43}$/.test(params.get('code_challenge') ?? '')
      && /^[A-Za-z0-9_-]{1,128}$/.test(params.get('client_id') ?? '')
  } catch { return false }
}
export function isUserRaycastViewMessage(value: unknown): value is UserRaycastMessage {
  if (!record(value) || !identity(value.extensionId) || typeof value.sessionId !== 'string' || value.sessionId.length > 128 || !Number.isSafeInteger(value.revision) || (value.revision as number) < 0) return false
  if (value.type === 'metadata') return argumentRecord(value) && exact(value, ['type', 'extensionId', 'sessionId', 'revision', 'digest', 'command', 'subtitle'])
    && digest(value.digest) && commandIdentity(value.command) && typeof value.sessionId === 'string' && value.sessionId.length > 0
    && (value.subtitle === null || typeof value.subtitle === 'string' && snapshotUserRaycastCommandMetadata({ subtitle: value.subtitle }) !== undefined)
  if (value.type === 'launching') return argumentRecord(value) && exact(value, ['type', 'extensionId', 'sessionId', 'revision', 'launch', 'mode'])
    && value.sessionId.length > 0 && value.revision === 0 && isUserRaycastLaunchInfo(value.launch) && ['view', 'no-view', 'menu-bar'].includes(value.mode as string)
  if (value.type === 'auth-url') return value.extensionId === 'linear' && isUserRaycastAuthUrl(value.url)
  if (value.type === 'ready' || value.type === 'patch') return record(value.root) && value.root.type === 'root' && Array.isArray(value.root.children)
  if (value.type === 'retired' || value.type === 'feedback-expired') return value.sessionId.length > 0 && exact(value, ['type', 'extensionId', 'sessionId', 'revision'])
  if (value.type === 'hud-close') {
    if (!argumentRecord(value) || !value.sessionId.length || !exact(value, ['type', 'extensionId', 'sessionId', 'revision', 'hudRequestId', 'hudOptions'])
      || typeof value.hudRequestId !== 'string' || !/^hud-[1-9]\d{0,15}$/.test(value.hudRequestId) || !argumentRecord(value.hudOptions)
      || !exact(value.hudOptions, ['clearRootSearch', 'popToRootType'])) return false
    try { snapshotUserRaycastHudOptions(value.hudOptions); return true } catch { return false }
  }
  if (value.type === 'window-close') return argumentRecord(value) && value.sessionId.length > 0
    && exact(value, ['type', 'extensionId', 'sessionId', 'revision', 'windowRequestId', 'windowOptions'])
    && isUserRaycastWindowRequestId(value.windowRequestId) && isUserRaycastWindowCloseRequest(value.windowOptions)
  if (value.type === 'toast-dismissed') return value.sessionId.length > 0 && exact(value, ['type', 'extensionId', 'sessionId', 'revision', 'toastId', 'toastRevision', 'disposition'])
    && typeof value.toastId === 'string' && /^toast-[1-9]\d{0,15}$/.test(value.toastId) && Number.isSafeInteger(value.toastRevision) && (value.toastRevision as number) > 0
    && (value.disposition === 'dismissed' || value.disposition === 'superseded')
  if (value.type === 'outcome') return typeof value.eventId === 'string' && value.eventId.length <= 128 && typeof value.succeeded === 'boolean' && typeof value.message === 'string' && value.message.length <= 512
    && (!Object.hasOwn(value, 'feedbackPending') || value.eventId === 'run' && value.feedbackPending === true)
  if (value.type === 'toast') return typeof value.title === 'string' && value.title.length <= 512 && typeof value.message === 'string' && value.message.length <= 4096 && ['failure', 'success', 'animated'].includes(value.style as string)
    && (!Object.hasOwn(value, 'feedbackKind') || value.feedbackKind === 'toast' || value.feedbackKind === 'hud')
    && (!['toastId', 'toastRevision', 'toastOperation', 'primaryAction', 'secondaryAction'].some(key => Object.hasOwn(value, key)) || isUserRaycastToastProjection(value))
  return value.type === 'error' && typeof value.message === 'string' && value.message.length <= 512
}
export function isUserRaycastEvent(value: unknown): value is UserRaycastEvent {
  if (!record(value) || !Number.isSafeInteger(value.revision) || (value.revision as number) < 0 || typeof value.eventId !== 'string' || !value.eventId || value.eventId.length > 128) return false
  const session = typeof value.sessionId === 'string' && value.sessionId.length > 0 && value.sessionId.length <= 128
  if (value.kind === 'submenuOpened' || value.kind === 'submenuSearchChanged') return argumentRecord(value) && session
    && exact(value, ['sessionId', 'revision', 'eventId', 'requestId', 'kind', ...(value.kind === 'submenuSearchChanged' ? ['value'] : [])])
    && Number.isSafeInteger(userRaycastSubmenuRequestSequence(value.requestId))
    && (value.kind === 'submenuOpened' || isUserRaycastFieldValue('text', value.value))
  if (value.kind === 'windowApplied') return argumentRecord(value) && session && value.eventId === 'window-close'
    && exact(value, ['sessionId', 'revision', 'eventId', 'kind', 'windowRequestId', 'disposition'])
    && isUserRaycastWindowRequestId(value.windowRequestId) && (value.disposition === 'applied' || value.disposition === 'discarded')
  if (value.kind === 'hudApplied') return session && value.eventId === 'hud-close'
    && exact(value, ['sessionId', 'revision', 'eventId', 'kind', 'hudRequestId', 'disposition'])
    && typeof value.hudRequestId === 'string' && /^hud-[1-9]\d{0,15}$/.test(value.hudRequestId) && (value.disposition === 'applied' || value.disposition === 'discarded')
  if (value.kind === 'toastDismiss') return session && value.eventId === 'toast-dismiss' && exact(value, ['sessionId', 'revision', 'eventId', 'kind', 'toastId', 'toastRevision'])
    && typeof value.toastId === 'string' && /^toast-[1-9]\d{0,15}$/.test(value.toastId) && Number.isSafeInteger(value.toastRevision) && (value.toastRevision as number) > 0
  if (value.kind === 'toastApplied') return session && value.eventId === 'toast-presentation'
    && exact(value, ['sessionId', 'revision', 'eventId', 'kind', 'toastId', 'toastRevision', 'toastOperation', 'disposition'])
    && typeof value.toastId === 'string' && /^toast-[1-9]\d{0,15}$/.test(value.toastId) && Number.isSafeInteger(value.toastRevision) && (value.toastRevision as number) > 0
    && ['show', 'update', 'hide'].includes(value.toastOperation as string) && (value.disposition === 'applied' || value.disposition === 'discarded')
  if (value.kind === 'toastAction') return session && exact(value, ['sessionId', 'revision', 'eventId', 'kind', 'toastId', 'toastRevision'])
    && typeof value.toastId === 'string' && /^toast-[1-9]\d{0,15}$/.test(value.toastId) && Number.isSafeInteger(value.toastRevision) && (value.toastRevision as number) > 0 && /^toast-action-[1-9]\d{0,15}$/.test(value.eventId)
  if (value.kind === 'fileRequested') return session && exact(value, ['sessionId', 'revision', 'eventId', 'requestId', 'kind'])
    && typeof value.requestId === 'string' && value.requestId.length > 0 && value.requestId.length <= 128
  if (value.kind === 'datePicked') return session && exact(value, ['sessionId', 'revision', 'eventId', 'kind', 'value']) && isUserRaycastFieldValue('date', value.value)
  if (value.kind === 'menuAction') return argumentRecord(value) && session && exact(value, ['sessionId', 'revision', 'eventId', 'kind', 'clickType'])
    && (value.clickType === 'left-click' || value.clickType === 'right-click')
  if (value.kind === 'selectionChanged') return session && exact(value, ['sessionId', 'revision', 'eventId', 'requestId', 'kind', 'value'])
    && typeof value.requestId === 'string' && value.requestId.length > 0 && value.requestId.length <= 128 && isUserRaycastSelectionId(value.value)
  if (value.kind === 'fieldChanged' || value.kind === 'fieldFocused' || value.kind === 'fieldBlurred' || value.kind === 'fieldSearchChanged') {
    const initial = Object.hasOwn(value, 'initialSelection')
    return session && exact(value, ['sessionId', 'revision', 'eventId', 'requestId', 'kind', 'value', ...(initial ? ['initialSelection'] : [])])
      && (!initial || value.kind === 'fieldChanged' && value.initialSelection === true && typeof value.value === 'string')
      && typeof value.requestId === 'string' && value.requestId.length > 0 && value.requestId.length <= 128
      && (value.kind === 'fieldSearchChanged' ? isUserRaycastFieldValue('text', value.value) : isUserRaycastFieldValue('checkbox', value.value) || isUserRaycastFieldValue('text', value.value) || isUserRaycastFieldValue('tagpicker', value.value) || isUserRaycastFieldValue('date', value.value))
  }
  if (!exact(value, ['revision', 'eventId', 'kind', ...(Object.hasOwn(value, 'sessionId') ? ['sessionId'] : []), ...(Object.hasOwn(value, 'value') ? ['value'] : []), ...(Object.hasOwn(value, 'requestId') ? ['requestId'] : [])]) || Object.hasOwn(value, 'sessionId') && !session) return false
  if (Object.hasOwn(value, 'requestId') && (value.kind !== 'searchChanged' || !session || typeof value.requestId !== 'string' || !value.requestId || value.requestId.length > 128)) return false
  return value.kind === 'action' && !Object.hasOwn(value, 'value') || value.kind === 'searchChanged' && typeof value.value === 'string' && value.value.length <= 16384
}
