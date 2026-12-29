import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { AsyncLocalStorage } from 'node:async_hooks'
import { pathToFileURL } from 'node:url'
import React from 'react'
import { USER_RAYCAST_TOAST_LIMIT, USER_RAYCAST_TOAST_BYTES, type UserRaycastToastProjection, type UserRaycastToastAction } from './user-raycast-toast-contract.ts'
import type { ToastLifecycle } from './user-raycast-toast.ts'
// @ts-expect-error React 19/reconciler are supplied by the verified private runtime.
import Reconciler from 'react-reconciler'
// @ts-expect-error Built beside this child and loaded as a single instance by command imports.
import * as api from './api.mjs'
import { createTrustedRaycastLineReader, TRUSTED_RAYCAST_INPUT_FRAME_BYTES } from './trusted-raycast-contract.ts'
import { createUserRaycastStorage } from './user-raycast-storage.ts'
import { createUserRaycastCache } from './user-raycast-cache.ts'
import { createUserRaycastApplicationLookup } from './user-raycast-application-lookup.ts'
import { createUserRaycastClipboardLookup } from './user-raycast-clipboard.ts'
import { createUserRaycastSelectionLookup } from './user-raycast-selection.ts'
import { isUserRaycastInternalOpenRequest } from './user-raycast-internal-link.ts'
import { createUserRaycastReadChannel } from './user-raycast-read.ts'
import { snapshotUserRaycastOAuthCredentialRequest, snapshotUserRaycastOAuthRequest, snapshotUserRaycastOAuthResult, snapshotUserRaycastOAuthAuthorizationLease, type UserRaycastOAuthCredentialRequest, type UserRaycastOAuthRequest, type UserRaycastOAuthRegistrationQuery, type UserRaycastOAuthAuthorizationQuery } from './user-raycast-oauth-credential-contract.ts'
import { isUserRaycastPreferenceOpenRequest } from './user-raycast-preference-contract.ts'
import { isUserRaycastWindowCloseRequest } from './user-raycast-window-contract.ts'
import { snapshotUserRaycastHudRequest, type UserRaycastHudRequest, type UserRaycastHudOptions } from './user-raycast-hud-contract.ts'
import { snapshotUserRaycastAlertRequest, type UserRaycastAlertRequest } from './user-raycast-alert-contract.ts'
import { USER_RAYCAST_ALERT_ANSWER_MS } from './user-raycast-alert-presentation.ts'
import { USER_RAYCAST_MENU_ACTION_LIMIT } from './user-raycast-menu.ts'
import { isUserRaycastCommandLaunch, prepareUserRaycastLaunch, type UserRaycastCommandLaunch } from './user-raycast-launch.ts'
import { resolveUserRaycastImagePair, type UserRaycastResolvedImage } from './user-raycast-image-assets.ts'
import { USER_RAYCAST_GRID_EXPLICIT_DARK_FIELDS, USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS, USER_RAYCAST_GRID_IMAGE_SOURCE_PAIRS, USER_RAYCAST_GRID_IMAGE_STATE_FIELDS, USER_RAYCAST_GRID_IMAGE_FIELDS, USER_RAYCAST_GRID_FILE_ICON_FIELDS } from './user-raycast-grid-content.ts'
import { USER_RAYCAST_ITEM_EXPLICIT_DARK_FIELDS, USER_RAYCAST_ITEM_ICON_RENDERING_FIELDS, USER_RAYCAST_ITEM_ICON_SOURCE_PAIRS, USER_RAYCAST_ITEM_ICON_STATE_FIELDS, USER_RAYCAST_ITEM_ICON_FIELDS, USER_RAYCAST_ITEM_FILE_ICON_FIELDS } from './user-raycast-item-icon.ts'
import { parseUserRaycastDetailContent } from './user-raycast-detail-content.ts'
import type { UserRaycastMarkdownImageTarget } from './user-raycast-markdown-image.ts'
import { createUserRaycastMarkdownImageResources } from './user-raycast-markdown-image-resources.ts'
import { userRaycastImageResourceTarget, type UserRaycastImageTarget } from './user-raycast-image-resource-target.ts'
import { userRaycastSystemIconPath } from './user-raycast-system-icon-contract.ts'
import { resolveUserRaycastAlertArtwork } from './user-raycast-alert-artwork.ts'
import { snapshotUserRaycastClipboardWrite, snapshotUserRaycastClipboardPaste, type UserRaycastClipboardWrite } from './user-raycast-clipboard-write.ts'
import { appendTrustedRaycastChild, insertTrustedRaycastChild } from './trusted-raycast-projection.ts'
import { USER_RAYCAST_FRAME_BYTES, USER_RAYCAST_PROJECTION_NODE_LIMIT, USER_RAYCAST_PROJECTION_TEXT_BYTES, snapshotUserRaycastCommandMetadata, type UserRaycastCommandMetadata, userRaycastSubmenuRequestSequence, isUserRaycastApplication, isUserRaycastApplicationOpenTarget, type UserRaycastApplication, isUserRaycastTrashPaths, isUserRaycastFilePath, isUserRaycastWebUrl, isUserRaycastEvent, isUserRaycastFieldValue, isUserRaycastSelectionId, isUserRaycastOAuthCleanupCounts, isUserRaycastOAuthCleanupPair, isUserRaycastOAuthCleanupReasons, type UserRaycastFieldValue } from './user-raycast-contract.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string>; selectionId?: string; actionId?: string; submenuId?: string; formIdentity?: FormHostIdentity }
const markdownLinkNodes = new WeakSet<Node>()
const markdownLinkOwners = new WeakMap<Node, { markdown: string; links: Array<{ url: string; node: Node }>; images: Node[] }>()
const markdownImageNodes = new WeakMap<Node, UserRaycastMarkdownImageTarget>()
let imageTargets: UserRaycastImageTarget[] = []
let imageTargetKeys = new Set<string>(), imageTargetBytes = 0
let markdownImageSlots: Array<{ props: Record<string, unknown>; target: UserRaycastMarkdownImageTarget }> = []
type ImageResource = ReturnType<typeof userRaycastImageResourceTarget>
type ImageSlot = {
  props: Record<string, unknown>
  presentation: Record<string, unknown>
  states: Readonly<Record<string, string>>
  rendering: Readonly<Record<string, string>>
  resources: Array<{ key: string; resource: ImageResource | undefined }>
  omitAccessory?: () => void
  tagPlaceholder?: boolean
}
let imageSlots: ImageSlot[] = []
const admitImageTarget = (target: UserRaycastImageTarget): boolean => {
  const key = `${target.kind}:${target.source}`
  if (imageTargetKeys.has(key)) return true
  const bytes = Buffer.byteLength(key)
  if (imageTargetKeys.size >= 256 || imageTargetBytes + bytes > USER_RAYCAST_PROJECTION_TEXT_BYTES) return false
  imageTargetKeys.add(key); imageTargetBytes += bytes; imageTargets.push(target)
  imageResources.read(target)
  return true
}
const imageResource = (source: string | Readonly<{ fileIcon: string }>, preferDarkAsset: boolean): ImageResource | undefined => {
  try {
    const resource = userRaycastImageResourceTarget(source, process.env.TOCKTEAM_USER_RAYCAST_ASSETS!, preferDarkAsset)
    return admitImageTarget(resource.target) ? resource : undefined
  } catch { return undefined }
}
const root: Node = { type: 'root', props: {}, children: [] }
const extensionId = process.env.TOCKTEAM_USER_RAYCAST_ID!
const sessionId = process.env.TOCKTEAM_USER_RAYCAST_SESSION!
const command = process.env.TOCKTEAM_USER_RAYCAST_COMMAND!
const mode = process.env.TOCKTEAM_USER_RAYCAST_MODE
if (mode !== 'view' && mode !== 'no-view' && mode !== 'menu-bar') throw new Error('Unsupported command mode')
let revision = -1
let ready = false
let startupFailed = false
let handles = new Map<string, (value?: string | null) => unknown>()
let dateActions = new Set<string>(), menuActions = new Set<string>()
let searchHandler: ((value: string) => unknown) | undefined
let selectionHandler: ((value: string | null) => unknown) | undefined
let selectionIds = new Set<string>(), actionSequence = 0
let submenuSequence = 0, submenuRequestSequence = 0
let submenus = new Map<string, { open: (() => unknown) | undefined; search: ((value: string) => unknown) | undefined }>()
let viewKey = 0
let collectionItems = 0
let resolvedImageBytes = 0
let projectionBudget = { nodes: 0, text: 0, frame: 0 }
let fields = new Map<string, { kind: unknown; value: UserRaycastFieldValue; initialSelection?: string; change: ((value: UserRaycastFieldValue) => unknown) | undefined; focus: ((value: UserRaycastFieldValue) => unknown) | undefined; blur: ((value: UserRaycastFieldValue) => unknown) | undefined; search: ((value: string) => unknown) | undefined }>()
let activeField = false
type ActionContext = Readonly<{ eventId: string; revision: number }>
const actionContext = new AsyncLocalStorage<ActionContext>()
let activeAction: ActionContext | undefined
// Toast replies may unblock existing work without borrowing its accepted native-effect context.
let activeRun: ActionContext | undefined
const activeToasts = new Map<ActionContext, string>()
const nativeAdmissionClosed = new Set<ActionContext>()
const isCurrentAction = (context: ActionContext | undefined): context is ActionContext => !!context && (context === activeAction || context === activeRun || activeToasts.has(context))
type ActionWork = { context: ActionContext; invoke: () => unknown; toastId?: string }
const menuQueue: ActionWork[] = []
const menuProjections = new Map<number, Map<string, (value?: string | null) => unknown>>()
let acknowledgedMenuRevision = -1
let activeFieldContext: ActionContext | undefined
let nativeSequence = 0
const nativePending = new Map<string, { context: ActionContext; completion: Promise<void>; resolve: () => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> }>()
type OpenRefusal = { context: ActionContext; unhandled?: Error }
const openRefusals = new WeakMap<ActionContext, OpenRefusal>()
const openRejections = new WeakMap<Error, OpenRefusal>()
process.on('unhandledRejection', (reason: unknown) => {
  if (!(reason instanceof Error)) throw reason
  const refusal = openRejections.get(reason)
  if (!refusal || !isCurrentAction(refusal.context)) throw reason
  refusal.unhandled ??= reason
})
const settleNativeRequests = async (context: ActionContext): Promise<Error | undefined> => {
  // Settled callback work may finish existing requests, but descendants cannot issue new ones.
  nativeAdmissionClosed.add(context)
  for (;;) {
    const pending = [...nativePending.values()].filter(request => request.context === context)
    if (!pending.length) break
    await Promise.all(pending.map(request => request.completion))
  }
  const refusal = openRefusals.get(context)
  if (!refusal) return undefined
  // Let the SDK promise and the extension's catch handlers settle before classifying an ignored Open failure.
  await new Promise<void>(resolve => setImmediate(resolve))
  return refusal.unhandled
}
console.log = (...values: unknown[]) => console.error(...values)
const send = (value: object): void => {
  const frame = JSON.stringify(value)
  if (Buffer.byteLength(frame) > USER_RAYCAST_FRAME_BYTES) throw Error('Extension projection frame limit exceeded')
  process.stdout.write(`${frame}\n`)
}
type Feedback = Readonly<{ title: string; message: string; style: 'failure' | 'success' | 'animated'; feedbackKind: 'toast' | 'hud'; hudOptions?: UserRaycastHudOptions }> & Partial<UserRaycastToastProjection>
const startupFeedback: Feedback[] = []
let startupFeedbackBytes = 0
const sendFeedback = (feedback: Feedback): void => {
  if (startupFailed) throw new Error('Extension startup failed')
  if (typeof feedback.title !== 'string' || feedback.title.length > 512 || !feedback.title.isWellFormed()
    || typeof feedback.message !== 'string' || feedback.message.length > 4096 || !feedback.message.isWellFormed()
    || !['failure', 'success', 'animated'].includes(feedback.style)) throw new Error('Invalid extension feedback')
  const snapshot = Object.freeze({ ...feedback })
  if (!ready) {
    const bytes = Buffer.byteLength(JSON.stringify(snapshot))
    if (startupFeedback.length >= 32 || startupFeedbackBytes + bytes > 64 * 1024) throw new Error('Extension startup feedback is busy')
    startupFeedback.push(snapshot); startupFeedbackBytes += bytes
    return
  }
  send({ ...snapshot, type: 'toast', extensionId, sessionId, revision })
}
const flushStartupFeedback = (): void => {
  const pending = startupFeedback.splice(0); startupFeedbackBytes = 0
  for (const feedback of pending) {
    if (feedback.feedbackKind === 'hud') void hudPresentations.lookup({ title: feedback.title, options: feedback.hudOptions! }).catch(reportError)
    else sendFeedback(feedback)
  }
}
let toastRevision = 0, acknowledgedToast = 0
const liveToasts = new Map<string, { revision: number; bytes: number; onDismiss: () => void }>()
const toastProjections = new Map<number, { id: string; actions: Map<string, () => unknown> }>()
const toastPresentations = new Map<number, { id: string; operation: ToastLifecycle['operation']; resolve: () => void; reject: (error: Error) => void }>()
let toastPresentationFailed = false
let feedbackPopped = false
const toastLifecycle = (input: ToastLifecycle): void | Promise<void> => {
  const previous = liveToasts.get(input.id)
  if (input.operation === 'show' ? previous !== undefined || liveToasts.size >= USER_RAYCAST_TOAST_LIMIT : previous === undefined) throw new Error('Toast is stale or busy')
  if (toastProjections.size - new Set([...liveToasts.values()].map(value => value.revision)).size >= USER_RAYCAST_TOAST_LIMIT) throw new Error('Toast updates are busy')
  if (toastPresentations.size >= USER_RAYCAST_TOAST_LIMIT) throw new Error('Toast presentation is busy')
  const version = ++toastRevision, actions = new Map<string, () => unknown>()
  const project = (value: ToastLifecycle['primaryAction']): UserRaycastToastAction | undefined => {
    if (!value) return undefined
    const eventId = `toast-action-${++actionSequence}`; actions.set(eventId, value.onAction)
    return { title: value.title, eventId, ...(value.shortcut === undefined ? {} : { shortcut: value.shortcut }) }
  }
  const primaryAction = project(input.primaryAction), secondaryAction = project(input.secondaryAction)
  const feedback: Feedback = { title: input.title, message: input.message, style: input.style, feedbackKind: 'toast', toastId: input.id, toastRevision: version, toastOperation: input.operation,
    ...(primaryAction ? { primaryAction } : {}), ...(secondaryAction ? { secondaryAction } : {}) }
  const bytes = Buffer.byteLength(JSON.stringify(feedback))
  if (input.operation !== 'hide' && [...liveToasts.values()].reduce((total, value) => total + value.bytes, 0) - (previous?.bytes ?? 0) + bytes > USER_RAYCAST_TOAST_BYTES) throw new Error('Toasts exceed their byte limit')
  const startupAdmission = !ready
  sendFeedback(feedback)
  if (input.operation === 'hide') liveToasts.delete(input.id); else liveToasts.set(input.id, { revision: version, bytes, onDismiss: input.onDismiss })
  toastProjections.set(version, { id: input.id, actions })
  const completion = Promise.withResolvers<void>()
  toastPresentations.set(version, { id: input.id, operation: input.operation, resolve: completion.resolve, reject: completion.reject })
  // Setters cannot return a Promise; delivery failures still revoke the owned session explicitly.
  void completion.promise.catch(error => {
    if (!toastPresentationFailed) { toastPresentationFailed = true; reportError(error) }
  })
  // Startup admission cannot await a screen whose module is still importing.
  if (!startupAdmission) return completion.promise
}
const applicationReads = createUserRaycastApplicationLookup({ extensionId, sessionId, revision: () => revision }, send)
const imageResources = createUserRaycastMarkdownImageResources(process.env.TOCKTEAM_USER_RAYCAST_ASSETS!, () => emitAfterLayout(), {
  fileIcon: (path, signal) => applicationReads.lookup({ kind: 'file-icon', path }, signal),
  systemIcon: (path, signal) => applicationReads.lookup({ kind: 'system-icon', path }, signal),
})
const clipboardReads = createUserRaycastClipboardLookup({ extensionId, sessionId, revision: () => revision }, send)
const selectionReads = createUserRaycastSelectionLookup({ extensionId, sessionId, revision: () => revision }, send)
const metadataUpdates = createUserRaycastReadChannel({ extensionId, sessionId, revision: () => revision }, send, {
  channel: 'metadata', label: 'Command metadata', isRequest: (value: unknown): value is UserRaycastCommandMetadata => snapshotUserRaycastCommandMetadata(value) !== undefined,
  snapshot: (_request, value) => value === null ? null : undefined,
})
const internalOpens = createUserRaycastReadChannel({ extensionId, sessionId, revision: () => revision }, send, {
  channel: 'internal', label: 'Internal link', isRequest: isUserRaycastInternalOpenRequest,
  snapshot: (_request, value) => value === null ? null : undefined,
})
const commandLaunches = createUserRaycastReadChannel({ extensionId, sessionId, revision: () => revision }, send, {
  channel: 'launch', label: 'Command launch', isRequest: isUserRaycastCommandLaunch,
  snapshot: (_request, value) => value === null ? null : undefined,
})
const preferenceOpens = createUserRaycastReadChannel({ extensionId, sessionId, revision: () => revision }, send, {
  channel: 'preferences', label: 'Extension preferences', isRequest: isUserRaycastPreferenceOpenRequest,
  snapshot: (_request, value) => value === null ? null : undefined,
})
const oauthCredentials = createUserRaycastReadChannel({ extensionId, sessionId, revision: () => revision }, send, {
  channel: 'oauth', label: 'OAuth credentials', timeoutMs: 60000,
  isRequest: (value: unknown): value is UserRaycastOAuthRequest => snapshotUserRaycastOAuthRequest(value) !== undefined,
  snapshot: snapshotUserRaycastOAuthResult,
})
const windowCloses = createUserRaycastReadChannel({ extensionId, sessionId, revision: () => revision }, send, {
  channel: 'window', label: 'Window closing', isRequest: isUserRaycastWindowCloseRequest,
  snapshot: (_request, value) => value === null ? null : undefined,
})
const hudPresentations = createUserRaycastReadChannel({ extensionId, sessionId, revision: () => revision }, send, {
  channel: 'hud', label: 'HUD presentation', isRequest: (value: unknown): value is UserRaycastHudRequest => snapshotUserRaycastHudRequest(value) !== undefined,
  snapshot: (_request, value) => value === null ? null : undefined,
})
const alertPresentations = createUserRaycastReadChannel({ extensionId, sessionId, revision: () => revision }, send, {
  channel: 'alert', label: 'Confirmation', timeoutMs: USER_RAYCAST_ALERT_ANSWER_MS,
  isRequest: (value: unknown): value is UserRaycastAlertRequest => { try { snapshotUserRaycastAlertRequest(value); return true } catch { return false } },
  snapshot: (_request, value) => typeof value === 'boolean' ? value : undefined,
  resolveArtwork: async (request, signal, mode) => {
    if (request.icon === undefined) throw Error('Confirmation artwork is unavailable')
    return resolveUserRaycastAlertArtwork(request.icon, process.env.TOCKTEAM_USER_RAYCAST_ASSETS!, signal, mode, imageResources)
  },
})
const countProjectionText = (value: string): void => {
  if (value.length > USER_RAYCAST_PROJECTION_TEXT_BYTES || (projectionBudget.text += Buffer.byteLength(value)) > USER_RAYCAST_PROJECTION_TEXT_BYTES) throw Error('Extension projection text exceeds limit')
}
const countProjectionFrame = (bytes: number): void => {
  if ((projectionBudget.frame += bytes) > USER_RAYCAST_FRAME_BYTES) throw Error('Extension projection frame limit exceeded')
}
const serialize = (value: Node | string, depth = 0, siblings?: unknown[]): unknown => {
  if (typeof value === 'string') {
    if (value.length > 16384 || Buffer.byteLength(value) > 16384) throw Error('Extension projection text exceeds limit')
    countProjectionText(value); countProjectionFrame(Buffer.byteLength(JSON.stringify(value))); return value
  }
  // Re-rendering a mounted item never consumes another slot; only the visible commit is bounded.
  if ((value.type === 'raycast-list-item' || value.type === 'raycast-grid-item') && ++collectionItems > api.MAX_COLLECTION_ITEMS) return undefined
  if (++projectionBudget.nodes > USER_RAYCAST_PROJECTION_NODE_LIMIT) throw Error('Extension projection node limit exceeded')
  if (depth > 32 || typeof value.type !== 'string' || value.type.length > 128) throw Error('Invalid extension projection')
  const props: Record<string, string | number | boolean | null | readonly string[]> = {}
  if (value.type === 'raycast-detail-markdown-link' && !markdownLinkNodes.has(value)) throw new Error('Invalid caller-supplied Markdown link')
  if (value.type === 'raycast-detail-markdown-image') {
    const target = markdownImageNodes.get(value)
    if (!target) throw new Error('Invalid caller-supplied Markdown image')
    if (admitImageTarget(target)) markdownImageSlots.push({ props, target })
  }
  // Tag callbacks acquire handles only through the private runtime, never caller props.
  if ((value.type === 'raycast-detail-tag' || value.type === 'raycast-detail-link') && Object.hasOwn(value.props, 'actionEventId')) throw new Error(`Invalid extension projection: caller-supplied Detail ${value.type === 'raycast-detail-tag' ? 'tag' : 'link'} handle`)
  if (value.type === 'raycast-menu-item' && Object.hasOwn(value.props, 'actionEventId')) throw new Error('Invalid extension projection: caller-supplied menu handle')
  if (value.type === 'raycast-action-submenu' && Object.hasOwn(value.props, 'submenuEventId')) throw new Error('Invalid caller-supplied submenu handle')
  const fileField = value.type === 'raycast-text-field' && value.props.fieldKind === 'file'
  const itemIcon = value.type === 'raycast-list-item' || value.type === 'raycast-list-accessory' || value.type === 'raycast-grid-accessory' || value.type === 'raycast-action' || value.type === 'raycast-action-submenu' || value.type === 'raycast-detail-label' || value.type === 'raycast-detail-tag' || value.type === 'raycast-dropdown-item' || value.type === 'raycast-form-dropdown-item' || value.type === 'raycast-empty'
    || value.type === 'raycast-menu-bar' || value.type === 'raycast-menu-item' || value.type === 'raycast-menu-submenu'
  const imageFields: Readonly<Record<string, string>> | undefined = value.type === 'raycast-grid-item' ? USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS
    : itemIcon ? USER_RAYCAST_ITEM_ICON_RENDERING_FIELDS : undefined
  const imagePairs = value.type === 'raycast-grid-item' ? USER_RAYCAST_GRID_IMAGE_SOURCE_PAIRS : itemIcon ? USER_RAYCAST_ITEM_ICON_SOURCE_PAIRS : undefined
  const imageStates: Readonly<Record<string, string>> | undefined = value.type === 'raycast-grid-item' ? USER_RAYCAST_GRID_IMAGE_STATE_FIELDS : itemIcon ? USER_RAYCAST_ITEM_ICON_STATE_FIELDS : undefined
  const imageFiles: Readonly<Record<string, string>> | undefined = value.type === 'raycast-grid-item' ? USER_RAYCAST_GRID_FILE_ICON_FIELDS : itemIcon ? USER_RAYCAST_ITEM_FILE_ICON_FIELDS : undefined
  const explicitDark: Readonly<Record<string, string>> | undefined = value.type === 'raycast-grid-item' ? USER_RAYCAST_GRID_EXPLICIT_DARK_FIELDS
    : itemIcon ? USER_RAYCAST_ITEM_EXPLICIT_DARK_FIELDS : undefined
  const preferDarkAsset = (key: string, lightKey: string): boolean => {
    const flag = explicitDark?.[key], source = value.props[key]
    return flag !== undefined && typeof source === 'string' && source === value.props[lightKey] && value.props[flag] !== true
  }
  const artworkFields = value.type === 'raycast-grid-item' ? USER_RAYCAST_GRID_IMAGE_FIELDS : itemIcon ? USER_RAYCAST_ITEM_ICON_FIELDS : []
  const asynchronousImage = imagePairs?.some(pair => pair.some(key => Object.hasOwn(value.props, imageFiles![key]!) || typeof value.props[key] === 'string' && (/^https?:/i.test(value.props[key]) || userRaycastSystemIconPath(value.props[key]) !== undefined)))
  if (imageFields && Object.values(imageFields).some(key => Object.hasOwn(value.props, key))) throw Error(`Invalid caller-supplied ${value.type === 'raycast-grid-item' ? 'Grid' : 'item icon'} image rendering mode`)
  if (imageStates && Object.values(imageStates).some(key => Object.hasOwn(value.props, key))) throw Error('Invalid caller-supplied image resource state')
  const images: Record<string, UserRaycastResolvedImage> = {}
  const slot: ImageSlot | undefined = asynchronousImage ? { props, states: imageStates!, rendering: imageFields!, resources: [],
    presentation: Object.fromEntries(Object.entries(value.props).filter(([key]) => artworkFields.includes(key) && !Object.hasOwn(imageFields!, key))) } : undefined
  if (slot) imageSlots.push(slot)
  const hasResource = (key: string): boolean => Object.hasOwn(value.props, key) || Boolean(imageFiles && Object.hasOwn(value.props, imageFiles[key]!))
  const resourceSource = (key: string): string | Readonly<{ fileIcon: string }> => {
    const file = imageFiles![key]!, ownSource = Object.hasOwn(value.props, key), ownFile = Object.hasOwn(value.props, file)
    const source = ownSource ? value.props[key] : value.props[file]
    if (ownSource === ownFile || typeof source !== 'string') throw Error('Invalid image source projection')
    return ownFile ? { fileIcon: source } : source
  }
  if (imagePairs?.some(pair => pair.some(hasResource))) for (const [primary, fallback] of imagePairs) {
    const source = resourceSource(primary), alternative = hasResource(fallback) ? resourceSource(fallback) : undefined
    const [lightPrimary, lightFallback] = imagePairs[0]!
    const darkAssets = { primary: preferDarkAsset(primary, lightPrimary), fallback: preferDarkAsset(fallback, lightFallback) }
    if (slot) {
      slot.resources.push({ key: primary, resource: imageResource(source, darkAssets.primary) })
      if (alternative !== undefined) slot.resources.push({ key: fallback, resource: imageResource(alternative, darkAssets.fallback) })
      continue
    }
    if (typeof source !== 'string' || alternative !== undefined && typeof alternative !== 'string') throw Error('Invalid local image source projection')
    let resolved: ReturnType<typeof resolveUserRaycastImagePair>
    try {
      resolved = resolveUserRaycastImagePair(source, alternative, process.env.TOCKTEAM_USER_RAYCAST_ASSETS!, darkAssets)
    } catch (error) {
      if (value.type !== 'raycast-grid-item') throw error
      // Keep the rest of the Grid visible when a tile cannot load this appearance.
      props[imageStates![primary]!] = 'unavailable'
      continue
    }
    // Stop resource work before building an image packet the receiving text budget cannot admit.
    resolvedImageBytes += Buffer.byteLength(resolved.primary.source) + (resolved.fallback ? Buffer.byteLength(resolved.fallback.source) : 0)
    if (resolvedImageBytes > USER_RAYCAST_PROJECTION_TEXT_BYTES) throw Error('Extension image projection exceeds limit')
    images[primary] = resolved.primary
    if (resolved.fallback) images[fallback] = resolved.fallback
  }
  for (const [key, entry] of Object.entries(value.props)) {
    if (fileField && ['value', 'defaultValue', 'fileNames'].includes(key)) continue
    if (imageFields && Object.hasOwn(imageFields, key)) continue
    if (imageFiles && Object.values(imageFiles).includes(key)) continue
    if (explicitDark && Object.values(explicitDark).includes(key)) continue
    if (imageStates && Object.values(imageStates).includes(key)) continue
    if (asynchronousImage && artworkFields.includes(key)) continue
    if (key === 'keywords' && value.type === 'raycast-form-dropdown-item' && entry !== undefined) {
      if (!Array.isArray(entry) || entry.length > 128 || Object.keys(entry).length !== entry.length || !Array.from(entry).every(word => typeof word === 'string') || !isUserRaycastFieldValue('text', JSON.stringify([...entry]))) throw new Error('Invalid dropdown keywords')
      props[key] = JSON.stringify([...entry])
    } else if (key === 'value' && value.type === 'raycast-text-field' && value.props.fieldKind === 'tagpicker' && isUserRaycastFieldValue('tagpicker', entry)) props[key] = entry
    else if (key !== 'children' && (entry === null || typeof entry === 'string' || typeof entry === 'boolean' || typeof entry === 'number' && Number.isFinite(entry))) props[key] = entry
  }
  for (const [key, image] of Object.entries(images)) {
    props[key] = image.source
    if (image.rendering) props[imageFields![key]!] = image.rendering
  }
  if (fileField) {
    if (!isUserRaycastFieldValue('file', value.props.value)) throw new Error('Invalid private file field value')
    props.value = null
    props.fileNames = JSON.stringify((value.props.value as readonly string[]).map(path => path.split('/').filter(Boolean).at(-1) ?? 'Root Folder'))
  }
  if (value.type === 'raycast-list-item' || value.type === 'raycast-grid-item') {
    const id = value.props.id ?? value.selectionId
    if (id === null || !isUserRaycastSelectionId(id) || selectionIds.has(id)) throw new Error('Invalid or duplicate collection item ID')
    props.id = id; selectionIds.add(id)
  }
  if ((value.type === 'raycast-action' || value.type === 'raycast-menu-item' || value.type === 'raycast-detail-tag' || value.type === 'raycast-detail-link' || value.type === 'raycast-detail-markdown-link') && typeof value.props.onAction === 'function') {
    const id = value.actionId!
    const action = value.props.onAction as (event?: { type: 'left-click' | 'right-click' }) => unknown
    if (value.type === 'raycast-action' && (value.props.pickDateType === 'date' || value.props.pickDateType === 'date_time')) {
      dateActions.add(id); handles.set(id, value.props.onAction as (value?: string | null) => unknown)
    } else if (value.type === 'raycast-menu-item') { menuActions.add(id); handles.set(id, click => action({ type: click === 'right-click' ? 'right-click' : 'left-click' })) }
    else handles.set(id, () => action())
    props.actionEventId = id
  }
  if (value.type === 'raycast-action-submenu') {
    const open = typeof value.props.onOpen === 'function' ? value.props.onOpen as () => unknown : undefined
    const search = typeof value.props.onSearchTextChange === 'function' ? value.props.onSearchTextChange as (value: string) => unknown : undefined
    submenus.set(value.submenuId!, { open, search })
    props.submenuEventId = value.submenuId!
    props.hasOnOpen = open !== undefined; props.searchable = search !== undefined
  }
  if ((value.type === 'raycast-text-field' || value.type === 'raycast-dropdown') && typeof value.props.fieldEventId === 'string') fields.set(value.props.fieldEventId, {
    kind: value.props.fieldKind, value: value.props.value as UserRaycastFieldValue,
    ...(value.type === 'raycast-dropdown' && value.props.seedSelection === true && typeof value.props.value === 'string' ? { initialSelection: value.props.value } : {}),
    change: typeof value.props.onChange === 'function' ? value.props.onChange as (next: UserRaycastFieldValue) => unknown : undefined,
    focus: typeof value.props.onFocus === 'function' ? value.props.onFocus as (next: UserRaycastFieldValue) => unknown : undefined,
    blur: typeof value.props.onBlur === 'function' ? value.props.onBlur as (next: UserRaycastFieldValue) => unknown : undefined,
    search: value.props.fieldKind === 'dropdown' && typeof value.props.onSearchTextChange === 'function' ? value.props.onSearchTextChange as (query: string) => unknown : undefined,
  })
  const children = value.children.flatMap(child => typeof child !== 'string' && child.type === 'raycast-navigation-screen'
    ? child.props.active === true ? child.children : [] : [child])
  if (value.type === 'raycast-detail') {
    const markdown = value.props.markdown ?? ''
    if (typeof markdown !== 'string' || Buffer.byteLength(markdown) > 16384) throw new Error('Invalid extension projection')
    let owner = markdownLinkOwners.get(value)
    if (!owner || owner.markdown !== markdown) {
      const previous = owner
      const parsed = parseUserRaycastDetailContent(markdown)
      const links = parsed.links.map((link, index) => {
        const retained = previous?.links[index]
        if (retained?.url === link.url) return retained
        const node: Node = { type: 'raycast-detail-markdown-link', props: { index, onAction: () => api.open(link.url) }, children: [], actionId: `action-${actionSequence++}` }
        markdownLinkNodes.add(node)
        return { url: link.url, node }
      })
      const images = parsed.images.map((image, index) => {
        const node: Node = { type: 'raycast-detail-markdown-image', props: { index, status: 'unavailable' }, children: [] }
        markdownImageNodes.set(node, image.target)
        return node
      })
      owner = { markdown, links, images }; markdownLinkOwners.set(value, owner)
    }
    children.push(...owner.links.map(link => link.node))
    children.push(...owner.images)
  }
  // A tag must still have a value if the optional artwork packet cannot fit.
  // Reserve the empty text field in the frame without spending any text bytes.
  if (slot && value.type === 'raycast-detail-tag' && !Object.hasOwn(props, 'text')) {
    props.text = ''; slot.tagPlaceholder = true
  }
  if (Object.keys(props).length > 64 || Object.keys(props).some(key => key.length > 128)) throw Error('Invalid extension projection')
  for (const entry of Object.values(props)) {
    if (typeof entry === 'string') countProjectionText(entry)
    else if (Array.isArray(entry)) countProjectionText(JSON.stringify(entry))
  }
  countProjectionFrame(Buffer.byteLength(JSON.stringify({ type: value.type, props, children: [] })))
  const projectedChildren: unknown[] = []
  for (const child of children) {
    const projected = serialize(child, depth + 1, projectedChildren)
    if (projected === undefined) continue
    if (projectedChildren.length >= 1024) throw Error('Invalid extension projection')
    if (projectedChildren.length) countProjectionFrame(1)
    projectedChildren.push(projected)
  }
  const projected = { type: value.type, props, children: projectedChildren }
  if (slot && siblings && props.kind === 'icon' && (value.type === 'raycast-list-accessory' || value.type === 'raycast-grid-accessory')) {
    // Icon-only accessories are optional leaves. Never send an empty icon shell.
    slot.omitAccessory = () => {
      const index = siblings.indexOf(projected)
      if (index >= 0) siblings.splice(index, 1)
    }
  }
  return projected
}
const visibleCollection = (node: Node): Node | undefined => {
  if (node.type === 'raycast-navigation-screen' && node.props.active !== true) return undefined
  if (node.type === 'raycast-list' || node.type === 'raycast-grid') return node
  for (const child of node.children) if (typeof child !== 'string') { const found = visibleCollection(child); if (found) return found }
  return undefined
}
type FormFiber = { type?: unknown; key?: unknown; return?: FormFiber | null; child?: FormFiber | null; sibling?: FormFiber | null }
type FormHostIdentity = { kind: 'unkeyed' | 'ambiguous' } | { kind: 'keyed'; keyPath: string }
const digestFormKey = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex')
const digestRawFormKey = (value: string): string => createHash('sha256').update(JSON.stringify(value), 'utf8').digest('hex')
const siblingShape = (fiber: FormFiber): { count: number; keyCount: number } | undefined => {
  const parent = fiber.return
  if (!parent) return undefined
  let count = 0, found = 0, keyCount = 0
  for (let sibling = parent.child ?? null; sibling; sibling = sibling.sibling ?? null) {
    if (count >= USER_RAYCAST_PROJECTION_NODE_LIMIT) return undefined
    count++
    if (sibling === fiber) found++
    if (fiber.key !== null && fiber.key !== undefined && sibling.key === fiber.key) keyCount++
  }
  return found === 1 ? { count, keyCount } : undefined
}
const formIdentityFromProbe = (internalHandle: unknown): FormHostIdentity | undefined => {
  const probe = internalHandle as FormFiber | null
  const form = probe?.return
  if (!form || form.type !== api.Form) return undefined
  if (form.key === null || form.key === undefined) return { kind: 'unkeyed' }
  if (typeof form.key !== 'string' || Buffer.byteLength(form.key) > 4096) return { kind: 'ambiguous' }
  const segments: Array<readonly ['key', string]> = []
  let reachedScreen = false
  for (let current: FormFiber | null | undefined = form, depth = 0; current && depth < 64; current = current.return ?? null, depth++) {
    if (current.type === 'raycast-navigation-screen') { reachedScreen = true; break }
    const siblings = siblingShape(current)
    if (!siblings) return { kind: 'ambiguous' }
    if (current.key !== null && current.key !== undefined) {
      if (typeof current.key !== 'string' || Buffer.byteLength(current.key) > 4096) return { kind: 'ambiguous' }
      if (siblings.keyCount !== 1) return { kind: 'ambiguous' }
      segments.push(['key', digestRawFormKey(current.key)])
    } else if (siblings.count > 1) return { kind: 'ambiguous' }
  }
  if (!reachedScreen || !segments.length || segments.length > 64) return { kind: 'ambiguous' }
  return { kind: 'keyed', keyPath: digestFormKey(JSON.stringify(['tockteam.user-raycast.form-key-path.v1', segments])) }
}
const emit = (): void => {
  if (startupFailed) return
  handles = new Map()
  dateActions = new Set(); menuActions = new Set()
  fields = new Map()
  submenus = new Map()
  collectionItems = 0
  resolvedImageBytes = 0
  imageTargets = []; imageTargetKeys = new Set(); imageTargetBytes = 0; markdownImageSlots = []; imageSlots = []
  projectionBudget = { nodes: 0, text: 0, frame: 0 }
  selectionIds = new Set()
  const collection = visibleCollection(root)
  searchHandler = typeof collection?.props.onSearchTextChange === 'function' ? collection.props.onSearchTextChange as (value: string) => unknown : undefined
  selectionHandler = mode === 'view' && typeof collection?.props.onSelectionChange === 'function' ? collection.props.onSelectionChange as (value: string | null) => unknown : undefined
  if (selectionHandler) root.props.selectionEventId = `selection-${revision + 1}`; else delete root.props.selectionEventId
  root.props.searchable = collection !== undefined
  root.props.searchText = api.queryText
  root.props.navigationDepth = api.navigationDepth()
  root.props.navigationKey = viewKey
  if (mode === 'view' && api.navigationDepth() > 0) {
    const id = `navigation-${revision + 1}`
    root.props.navigationEventId = id; handles.set(id, () => api.popView())
  } else delete root.props.navigationEventId
  const projection = serialize(root) as Node
  projection.props.collectionItemLimit = api.MAX_COLLECTION_ITEMS
  projection.props.collectionLimited = collectionItems > api.MAX_COLLECTION_ITEMS
  const nextRevision = revision + 1
  projectionBudget.frame = Buffer.byteLength(JSON.stringify({ type: ready ? 'patch' : 'ready', extensionId, sessionId, revision: nextRevision, root: projection }))
  if (projectionBudget.frame > USER_RAYCAST_FRAME_BYTES) throw Error('Extension projection frame limit exceeded')
  imageResources.prepare(imageTargets)
  const retainedImageTargets = new Map<string, UserRaycastImageTarget>(markdownImageSlots.map(slot => [`${slot.target.kind}:${slot.target.source}`, slot.target]))
  // Reserve the ordinary document first. Optional image data must not make an
  // otherwise readable command fail when shared text/frame budgets are exhausted.
  for (const slot of markdownImageSlots) {
    const value = imageResources.read(slot.target), candidate = { index: slot.props.index, ...value }
    const textDelta = Object.values(value).reduce((sum, value) => sum + Buffer.byteLength(value), 0) - Buffer.byteLength('unavailable')
    const frameDelta = Buffer.byteLength(JSON.stringify(candidate)) - Buffer.byteLength(JSON.stringify(slot.props))
    if (projectionBudget.text + textDelta > USER_RAYCAST_PROJECTION_TEXT_BYTES || projectionBudget.frame + frameDelta > USER_RAYCAST_FRAME_BYTES) continue
    Object.assign(slot.props, value); projectionBudget.text += textDelta; projectionBudget.frame += frameDelta
  }
  for (const slot of imageSlots) {
    const before = slot.props, candidate = { ...before, ...slot.presentation }
    for (const { key, resource } of slot.resources) candidate[slot.states[key]!] = resource ? imageResources.read(resource.target).status === 'loading' ? 'loading' : 'unavailable' : 'unavailable'
    const textBytes = (props: Record<string, unknown>): number => Object.values(props).reduce<number>((sum, value) => sum + (typeof value === 'string' ? Buffer.byteLength(value) : 0), 0)
    const fits = (value: Record<string, unknown>): boolean => projectionBudget.text + textBytes(value) - textBytes(before) <= USER_RAYCAST_PROJECTION_TEXT_BYTES
      && projectionBudget.frame + Buffer.byteLength(JSON.stringify(value)) - Buffer.byteLength(JSON.stringify(before)) <= USER_RAYCAST_FRAME_BYTES
    if (slot.tagPlaceholder) delete candidate.text
    if (!fits(candidate)) { slot.omitAccessory?.(); continue }
    for (const { resource } of slot.resources) if (resource) retainedImageTargets.set(`${resource.target.kind}:${resource.target.source}`, resource.target)
    for (const { key, resource } of slot.resources) {
      const value = resource ? imageResources.read(resource.target) : undefined
      if (value?.status !== 'ready') continue
      const promoted = { ...candidate, [key]: value.source, ...(resource?.rendering ? { [slot.rendering[key]!]: resource.rendering } : {}) }
      delete promoted[slot.states[key]!]
      if (fits(promoted)) { delete candidate[slot.states[key]!]; Object.assign(candidate, promoted) }
    }
    projectionBudget.text += textBytes(candidate) - textBytes(before)
    projectionBudget.frame += Buffer.byteLength(JSON.stringify(candidate)) - Buffer.byteLength(JSON.stringify(before))
    if (slot.tagPlaceholder) delete before.text
    Object.assign(slot.props, candidate)
  }
  revision = nextRevision
  if (mode === 'menu-bar') {
    if (menuProjections.size >= USER_RAYCAST_MENU_ACTION_LIMIT) throw new Error('Menu render acknowledgement limit exceeded')
    menuProjections.set(nextRevision, new Map([...menuActions].map(id => [id, handles.get(id)!])))
  }
  send({ type: ready ? 'patch' : 'ready', extensionId, sessionId, revision: nextRevision, root: projection })
  imageResources.commit([...retainedImageTargets.values()])
  ready = true
  flushStartupFeedback()
  if (pendingFallbackSearch !== undefined && viewKey === 0 && searchHandler) {
    const value = pendingFallbackSearch, callback = searchHandler
    queueMicrotask(() => {
      if (pendingFallbackSearch !== value) return
      if (startupFailed || viewKey === 0 && api.queryText !== value) { pendingFallbackSearch = undefined; return }
      if (viewKey !== 0 || visibleCollection(root)?.props.onSearchTextChange !== callback) return
      pendingFallbackSearch = undefined
      try { void Promise.resolve(callback(value)).catch(reportError) } catch (error) { reportError(error) }
    })
  }
}
const reportError = (error: unknown): void => {
  imageResources.clear()
  if (!ready) { startupFailed = true; startupFeedback.length = 0; startupFeedbackBytes = 0 }
  send({ type: 'error', extensionId, sessionId, revision: ++revision, message: String(error).slice(0, 512) })
}
type ReturnOutcome = { succeeded: true } | { succeeded: false; error: unknown }
const navigationReturns = new Map<ActionContext, { count: number; pending: Promise<ReturnOutcome>[] }>()
const runNavigationReturn = (callback: () => unknown): void => {
  const context = actionContext.getStore()
  let owned: { count: number; pending: Promise<ReturnOutcome>[] } | undefined
  if (context && (isCurrentAction(context) || context === activeFieldContext)) {
    owned = navigationReturns.get(context) ?? { count: 0, pending: [] }
    if (owned.count >= 256) throw new Error('Navigation return callback limit exceeded')
    owned.count++; navigationReturns.set(context, owned)
  }
  let result: unknown
  try { result = callback() } catch (error) { result = Promise.reject(error) }
  // Attach failure handling immediately, including callbacks whose caller returns void.
  const settled = Promise.resolve(result).then<ReturnOutcome, ReturnOutcome>(() => ({ succeeded: true }), error => ({ succeeded: false, error }))
  if (owned) owned.pending.push(settled)
  else void settled.then(outcome => { if (!outcome.succeeded) reportError(outcome.error) })
}
const settleNavigationReturns = async (context: ActionContext): Promise<void> => {
  const owned = navigationReturns.get(context)
  if (!owned) return
  let failure: { error: unknown } | undefined
  try {
    while (owned.pending.length) for (const outcome of await Promise.all(owned.pending.splice(0))) if (!outcome.succeeded) failure ??= { error: outcome.error }
  } finally { navigationReturns.delete(context) }
  if (failure) throw failure.error
}
let emitScheduled = false
const emitAfterLayout = (): void => {
  if (emitScheduled) return
  emitScheduled = true
  // Layout-driven defaults must settle before publishing handles and their revision.
  queueMicrotask(() => { emitScheduled = false; try { emit() } catch (error) { reportError(error) } })
}
const storage = createUserRaycastStorage(process.env.TOCKTEAM_USER_RAYCAST_STATE!)
const cache = createUserRaycastCache(JSON.parse(process.env.TOCKTEAM_USER_RAYCAST_CACHE!), storage.legacyCache)
const manifest = JSON.parse(readFileSync(join(process.cwd(), 'source', 'package.json'), 'utf8')) as { commands: Array<{ name: string }> }
const launchProps = prepareUserRaycastLaunch(manifest.commands.find(item => item.name === command), JSON.parse(process.env.TOCKTEAM_USER_RAYCAST_LAUNCH ?? '{}'))
let pendingFallbackSearch = mode === 'view' && launchProps.fallbackText ? launchProps.fallbackText : undefined
if (pendingFallbackSearch !== undefined) api.advanceQuery(pendingFallbackSearch)
api.configureCompatibility({
  // The launcher has fixed normal typography, represented by the SDK's medium level.
  environment: { extensionName: extensionId, entryPointName: command, entryPointMode: mode, launchType: launchProps.launchType, launchContext: launchProps.launchContext, textSize: 'medium', appearance: process.env.TOCKTEAM_USER_RAYCAST_APPEARANCE, assetsPath: process.env.TOCKTEAM_USER_RAYCAST_ASSETS, supportPath: process.env.TOCKTEAM_USER_RAYCAST_SUPPORT, ownerOrAuthorName: process.env.TOCKTEAM_USER_RAYCAST_OWNER_OR_AUTHOR_NAME },
  authUrl: (url: string) => send({ type: 'auth-url', extensionId, sessionId, revision: Math.max(0, revision), url }),
  oauthAuthorizeUrl: async (query: UserRaycastOAuthAuthorizationQuery, signal: AbortSignal) => {
    const captured = snapshotUserRaycastOAuthRequest({ ...query, kind: 'authorize' })
    if (!captured) throw Error('Invalid OAuth authorization request')
    const issuedRevision = Math.max(0, revision)
    const lease = snapshotUserRaycastOAuthAuthorizationLease(await oauthCredentials.lookup(captured, signal))
    if (!lease) throw Error('Invalid OAuth authorization lease')
    const finish = (): void => {
      signal.removeEventListener('abort', finish)
      send({ type: 'oauth-finished', extensionId, sessionId, revision: issuedRevision, requestId: lease.leaseId })
    }
    signal.addEventListener('abort', finish, { once: true })
    if (signal.aborted) finish()
    return null
  },
  oauthRegistration: async (query: UserRaycastOAuthRegistrationQuery) => {
    const captured = snapshotUserRaycastOAuthRequest({ ...query, kind: 'registration' })
    if (!captured) throw Error('Invalid OAuth registration request')
    return oauthCredentials.lookup(captured)
  },
  oauthCredentials: async (request: UserRaycastOAuthCredentialRequest) => {
    const captured = snapshotUserRaycastOAuthCredentialRequest(request)
    if (!captured) throw Error('Invalid OAuth credential request')
    return oauthCredentials.lookup(captured)
  },
  applicationLookup: applicationReads.lookup,
  clipboardRead: clipboardReads.lookup,
  updateCommandMetadata: async (metadata: UserRaycastCommandMetadata) => { await metadataUpdates.lookup(metadata) },
  openInternalLink: async (url: string) => { await internalOpens.lookup({ url }) },
  launchCommand: async (request: UserRaycastCommandLaunch) => { await commandLaunches.lookup(request) },
  openPreferences: async () => { await preferenceOpens.lookup({}) },
  closeMainWindow: async (options: UserRaycastHudOptions) => { await windowCloses.lookup(options) },
  confirmAlert: async (request: UserRaycastAlertRequest) => await alertPresentations.lookup(request) as boolean,
  native: (request: { kind: string; clipboard?: UserRaycastClipboardWrite; text?: string; url?: string; path?: string; paths?: readonly string[]; target?: string; application?: UserRaycastApplication }) => new Promise<void>((resolve, reject) => {
    if (request.kind !== 'copy' && request.kind !== 'clipboard' && request.kind !== 'paste' && request.kind !== 'openWeb' && request.kind !== 'showInFinder' && request.kind !== 'openFile' && request.kind !== 'trash' && request.kind !== 'openApplication') { reject(new Error(`Raycast native effect ${request.kind} is unsupported for user extensions`)); return }
    const paste = request.kind === 'paste', clipboard = request.kind === 'clipboard' || paste, write = paste ? snapshotUserRaycastClipboardPaste(request.clipboard) : clipboard ? snapshotUserRaycastClipboardWrite(request.clipboard) : undefined
    const copy = request.kind === 'copy', finder = request.kind === 'showInFinder', trash = request.kind === 'trash', app = request.kind === 'openApplication', filesystem = finder || request.kind === 'openFile', label = paste ? 'Paste' : clipboard ? 'Clipboard' : copy ? 'Copy' : finder ? 'Finder' : trash ? 'Trash' : app ? 'Application opening' : filesystem ? 'File opening' : 'Browser'
    const bounded = clipboard ? write !== undefined : copy ? typeof request.text === 'string' && Buffer.byteLength(request.text) <= 131072 : trash ? isUserRaycastTrashPaths(request.paths) : app ? isUserRaycastApplicationOpenTarget(request.target) && isUserRaycastApplication(request.application) : filesystem ? isUserRaycastFilePath(request.path) : isUserRaycastWebUrl(request.url)
    const currentAction = actionContext.getStore()
    if (!isCurrentAction(currentAction) || nativeAdmissionClosed.has(currentAction) || !bounded) { reject(new Error(`${label} requires a current approved action and bounded ${clipboard ? 'clipboard data' : copy ? 'text' : trash ? 'filesystem paths' : app ? 'application and target' : filesystem ? 'filesystem path' : 'HTTP(S) target'}`)); return }
    if (nativePending.size >= USER_RAYCAST_TOAST_LIMIT + 1 || nativeSequence >= Number.MAX_SAFE_INTEGER) { reject(new Error('Native requests are busy')); return }
    const requestId = `native-${++nativeSequence}`
    const completion = Promise.withResolvers<void>()
    const resolveRequest = (): void => { resolve(); completion.resolve() }
    const rejectRequest = (error: Error): void => {
      if (app || request.kind === 'openFile' || request.kind === 'openWeb') {
        const refusal = openRefusals.get(currentAction) ?? { context: currentAction }
        openRefusals.set(currentAction, refusal)
        openRejections.set(error, refusal)
      }
      reject(error); completion.resolve()
    }
    const timer = setTimeout(() => { nativePending.delete(requestId); rejectRequest(new Error(`${label} timed out`)) }, 10000)
    nativePending.set(requestId, { context: currentAction, completion: completion.promise, resolve: resolveRequest, reject: rejectRequest, timer })
    send({ type: 'native', extensionId, sessionId, revision: currentAction.revision, eventId: currentAction.eventId, requestId, kind: request.kind, ...(clipboard ? { clipboard: write } : copy ? { text: request.text } : trash ? { paths: request.paths } : app ? { target: request.target, application: request.application } : filesystem ? { path: request.path } : { url: request.url }) })
  }),
  selection: async () => await selectionReads.lookup({ kind: 'text' }) as string,
  finderSelection: async () => await selectionReads.lookup({ kind: 'finder' }),
  toast: (toast: Omit<Feedback, 'feedbackKind'>) => sendFeedback({ ...toast, feedbackKind: 'toast' }),
  toastLifecycle,
  cache,
  storage,
  ...(mode === 'view' ? { clearSearchBar: async ({ forceScrollToTop }: { forceScrollToTop: boolean }) => {
    renderer.flushSyncWork()
    const collection = visibleCollection(root), callback = collection?.props.onSearchTextChange
    api.advanceQuery('')
    root.props.searchRequest = Number(root.props.searchRequest ?? 0) + 1
    root.props.searchScrollToTop = forceScrollToTop
    try { if (typeof callback === 'function') await callback('') }
    finally { renderer.flushSyncWork(); emitAfterLayout() }
  } } : {}),
  hud: async (title: string, options: UserRaycastHudOptions) => {
    if (!ready) { sendFeedback({ title, message: '', style: 'success', feedbackKind: 'hud', hudOptions: options }); return }
    await hudPresentations.lookup({ title, options })
  },
})
if (extensionId === 'linear') process.once('SIGTERM', () => {
  void api.revokeUserRaycastOAuthTokens().then(() => process.exit(0), (error: unknown) => {
    const reasons = error instanceof Error && isUserRaycastOAuthCleanupReasons(error.cause) ? [...error.cause] : ['unknown']
    const counts = error instanceof Error && isUserRaycastOAuthCleanupReasons(error.cause) && 'cleanupCounts' in error && isUserRaycastOAuthCleanupCounts(error.cleanupCounts)
      && error.cleanupCounts.failed >= reasons.length ? { ...error.cleanupCounts } : undefined
    const outcomes = error instanceof Error && 'cleanupPair' in error ? error.cleanupPair : undefined
    const pair = isUserRaycastOAuthCleanupPair(outcomes, counts, reasons) ? { refresh: outcomes.refresh, access: outcomes.access } : undefined
    // Flush only allowlisted codes and counts on the private diagnostic pipe before exiting.
    process.stderr.write(`${JSON.stringify({ type: 'oauth-cleanup', extensionId, sessionId, reasons, counts, pair })}\n`, () => process.exit(1))
  })
})
const hostConfig: any = {
  supportsMutation: true, supportsPersistence: false, supportsHydration: false, isPrimaryRenderer: false, now: Date.now,
  getRootHostContainer: () => root, getRootHostContext: () => root, getChildHostContext: (parent: unknown) => parent,
  prepareForCommit: () => null, resetAfterCommit: emitAfterLayout,
  createInstance: (type: string, props: Record<string, unknown>, _root: unknown, _context: unknown, internalHandle: unknown) => {
    const formIdentity = type === 'tockteam-form-identity-probe' ? formIdentityFromProbe(internalHandle) : undefined
    if (type === 'tockteam-form-identity-probe' && !formIdentity) throw Error('Invalid Form identity probe')
    const instance: Node = { type, props, children: [],
      ...(type === 'raycast-list-item' || type === 'raycast-grid-item' ? { selectionId: randomUUID() } : {}),
      ...(type === 'raycast-action' || type === 'raycast-menu-item' || type === 'raycast-detail-tag' || type === 'raycast-detail-link' ? { actionId: `action-${actionSequence++}` } : {}),
      ...(type === 'raycast-action-submenu' ? { submenuId: `submenu-${submenuSequence++}` } : {}),
      ...(formIdentity ? { formIdentity } : {}),
    }
    return instance
  },
  createTextInstance: (text: string) => text,
  appendInitialChild: (parent: Node, child: Node | string) => parent.children.push(child),
  appendChild: appendTrustedRaycastChild,
  appendChildToContainer: appendTrustedRaycastChild,
  insertBefore: insertTrustedRaycastChild,
  insertInContainerBefore: insertTrustedRaycastChild,
  removeChild: (parent: Node, child: Node | string) => { const index = parent.children.indexOf(child); if (index >= 0) parent.children.splice(index, 1) },
  removeChildFromContainer: (parent: Node, child: Node | string) => { const index = parent.children.indexOf(child); if (index >= 0) parent.children.splice(index, 1) },
  clearContainer: (parent: Node) => { parent.children.length = 0 }, finalizeInitialChildren: () => false,
  prepareUpdate: () => true, commitUpdate: (instance: Node, _type: string, _old: unknown, props: Record<string, unknown>) => { instance.props = props }, commitTextUpdate: () => {},
  shouldSetTextContent: () => false, getPublicInstance: (node: Node) => node, getInstanceFromNode: () => null,
  beforeActiveInstanceBlur: () => {}, afterActiveInstanceBlur: () => {}, prepareScopeUpdate: () => {}, getInstanceFromScope: () => null,
  detachDeletedInstance: () => {}, resolveUpdatePriority: () => 1, getCurrentUpdatePriority: () => 1, setCurrentUpdatePriority: () => {},
  getCurrentEventPriority: () => 1, maySuspendCommit: () => false, preloadInstance: () => true, startSuspendingCommit: () => {},
  suspendInstance: () => {}, waitForCommitToBeReady: () => null, commitMount: () => {},
}
const renderer = Reconciler(hostConfig)
const container = renderer.createContainer(root, 0, null, false, null, '', reportError, reportError, reportError)
const sendActionOutcome = (context: ActionContext, succeeded: boolean, error?: unknown): void => {
  send({ type: 'outcome', extensionId, sessionId, ...context, succeeded, message: succeeded ? '' : String(error).slice(0, 512) })
}
const runAction = (work: ActionWork): void => {
  const currentAction = work.context
  if (work.toastId) activeToasts.set(currentAction, work.toastId); else activeAction = currentAction
  Promise.resolve().then(() => actionContext.run(currentAction, work.invoke)).then(async () => {
    await settleNavigationReturns(currentAction)
    const openFailure = await settleNativeRequests(currentAction)
    renderer.flushSyncWork(); await Promise.resolve()
    sendActionOutcome(currentAction, openFailure === undefined, openFailure)
  }).catch(async error => {
    try { await settleNavigationReturns(currentAction) } catch { /* This action already failed. */ }
    await settleNativeRequests(currentAction)
    renderer.flushSyncWork(); await Promise.resolve()
    sendActionOutcome(currentAction, false, error)
  }).finally(() => {
    nativeAdmissionClosed.delete(currentAction)
    if (work.toastId) activeToasts.delete(currentAction)
    else {
      activeAction = undefined
      const next = menuQueue.shift()
      if (next) runAction(next)
    }
  })
}
const apiUrl = pathToFileURL(join(process.cwd(), 'api.mjs')).href
registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === '@raycast/api') return { url: apiUrl, shortCircuit: true }
  return nextResolve(specifier, context)
} })
// Module initialization may await a private service, so listen before importing it.
process.stdin.setEncoding('utf8')
const readLines = createTrustedRaycastLineReader(TRUSTED_RAYCAST_INPUT_FRAME_BYTES)
process.stdin.on('data', (chunk: string) => {
  for (const line of readLines(chunk)) {
    const event = JSON.parse(line) as { type?: string; revision?: number; toastId?: string; toastRevision?: number; toastOperation?: string; disposition?: string; eventId?: string; kind?: string; value?: UserRaycastFieldValue; clickType?: string; requestId?: string; sessionId?: string; succeeded?: boolean; message?: string }
    if (windowCloses.receive(event)) {
      // A result can finish an unawaited no-view call. Drain SDK/caller microtasks before the Host retires that source.
      setImmediate(() => send({ type: 'window-result-ack', extensionId, sessionId, revision: event.revision, requestId: event.requestId }))
      continue
    }
    if (internalOpens.receive(event) || applicationReads.receive(event) || clipboardReads.receive(event) || selectionReads.receive(event) || metadataUpdates.receive(event) || commandLaunches.receive(event) || preferenceOpens.receive(event) || hudPresentations.receive(event) || alertPresentations.receive(event) || oauthCredentials.receive(event)) continue
    if (event.type === 'feedback-popped') {
      if (Object.keys(event).sort().join(',') !== 'sessionId,type' || event.sessionId !== sessionId || feedbackPopped) throw new Error('Invalid feedback retirement')
      feedbackPopped = true
      const retiring = [...liveToasts.values()]
      liveToasts.clear()
      for (const toast of retiring) toast.onDismiss()
      for (const version of toastProjections.keys()) if (!toastPresentations.has(version)) toastProjections.delete(version)
      continue
    }
    if (event.type === 'toast-dismiss') {
      if (Object.keys(event).sort().join(',') !== 'sessionId,toastId,toastRevision,type' || event.sessionId !== sessionId
        || typeof event.toastId !== 'string' || !/^toast-[1-9]\d{0,15}$/.test(event.toastId) || !Number.isSafeInteger(event.toastRevision)
        || event.toastRevision! <= 0 || event.toastRevision! > toastRevision) throw new Error('Invalid Toast dismissal')
      const live = liveToasts.get(event.toastId), dismissed = live?.revision === event.toastRevision
      if (live && dismissed) {
        liveToasts.delete(event.toastId); live.onDismiss()
        for (const [version, projection] of toastProjections) if (projection.id === event.toastId && !toastPresentations.has(version)) toastProjections.delete(version)
      }
      send({ type: 'toast-dismiss-ack', extensionId, sessionId, revision, toastId: event.toastId, toastRevision: event.toastRevision, disposition: dismissed ? 'dismissed' : 'superseded' })
      continue
    }
    if (event.type === 'toast-ack') {
      const pending = toastPresentations.get(event.toastRevision!)
      if (Object.keys(event).sort().join(',') !== 'disposition,sessionId,toastId,toastOperation,toastRevision,type' || event.sessionId !== sessionId || !Number.isSafeInteger(event.toastRevision)
        || event.toastRevision! <= acknowledgedToast || !toastProjections.has(event.toastRevision!) || !pending || event.toastId !== pending.id || event.toastOperation !== pending.operation
        || event.disposition !== 'applied' && event.disposition !== 'suppressed') throw new Error('Invalid Toast acknowledgement')
      acknowledgedToast = event.toastRevision!
      toastPresentations.delete(acknowledgedToast); pending.resolve()
      if (feedbackPopped && event.disposition === 'suppressed') {
        const toast = liveToasts.get(pending.id)
        if (toast?.revision === acknowledgedToast) { liveToasts.delete(pending.id); toast.onDismiss() }
      }
      const live = new Set([...liveToasts.values()].map(value => value.revision))
      for (const version of toastProjections.keys()) if ((version < acknowledgedToast || feedbackPopped && version === acknowledgedToast) && !live.has(version) && !toastPresentations.has(version)) toastProjections.delete(version)
      continue
    }
    if (event.type === 'menu-projection-ack') {
      if (mode !== 'menu-bar' || Object.keys(event).sort().join(',') !== 'revision,sessionId,type' || event.sessionId !== sessionId
        || !Number.isSafeInteger(event.revision) || event.revision! < acknowledgedMenuRevision || !menuProjections.has(event.revision!)) throw new Error('Invalid menu render acknowledgement')
      acknowledgedMenuRevision = event.revision!
      for (const prior of menuProjections.keys()) if (prior < acknowledgedMenuRevision) menuProjections.delete(prior)
      continue
    }
    if (event.type === 'native-result') {
      const sequence = typeof event.requestId === 'string' && /^native-[1-9]\d{0,15}$/.test(event.requestId) ? Number(event.requestId.slice(7)) : NaN
      if (!Number.isSafeInteger(sequence) || sequence > nativeSequence || !Number.isSafeInteger(event.revision) || event.revision! < 0
        || typeof event.eventId !== 'string' || !event.eventId || event.eventId.length > 128 || typeof event.succeeded !== 'boolean'
        || Object.keys(event).sort().join(',') !== (event.succeeded ? 'eventId,requestId,revision,succeeded,type' : 'eventId,message,requestId,revision,succeeded,type')
        || !event.succeeded && (typeof event.message !== 'string' || event.message.length > 512)) throw new Error('Invalid native outcome')
      const waiting = typeof event.requestId === 'string' ? nativePending.get(event.requestId) : undefined
      // An issued request may have reached its local timeout while the Host was still completing it.
      if (!waiting) continue
      if (!isCurrentAction(waiting.context) || event.revision !== waiting.context.revision || event.eventId !== waiting.context.eventId) throw new Error('Stale native outcome')
      clearTimeout(waiting.timer); nativePending.delete(event.requestId!)
      if (event.succeeded) waiting.resolve(); else waiting.reject(new Error(event.message ?? 'Copy failed'))
      continue
    }
    if (event.type !== 'event') throw new Error('Invalid user extension event')
    if (event.kind === 'toastAction') {
      const { type: _type, ...input } = event, projection = toastProjections.get(event.toastRevision!)
      const invoke = projection && projection.id === event.toastId ? projection.actions.get(event.eventId!) : undefined
      if (!isUserRaycastEvent(input) || input.kind !== 'toastAction' || input.sessionId !== sessionId || !invoke || activeToasts.size >= USER_RAYCAST_TOAST_LIMIT || [...activeToasts.values()].includes(input.toastId)) throw new Error('Invalid or stale Toast action')
      runAction({ context: { eventId: input.eventId, revision: input.revision }, invoke, toastId: input.toastId }); continue
    }
    if (event.kind === 'selectionChanged' || event.kind === 'searchChanged' && event.requestId !== undefined || event.kind === 'fieldChanged' || event.kind === 'fieldFocused' || event.kind === 'fieldBlurred' || event.kind === 'fieldSearchChanged' || event.kind === 'submenuOpened' || event.kind === 'submenuSearchChanged') {
      const selecting = event.kind === 'selectionChanged', searching = event.kind === 'searchChanged'
      const submenu = event.kind === 'submenuOpened' || event.kind === 'submenuSearchChanged'
      const submenuCallbacks = submenus.get(event.eventId!)
      const submenuCallback = event.kind === 'submenuOpened' ? submenuCallbacks?.open : submenuCallbacks?.search
      const requestSequence = userRaycastSubmenuRequestSequence(event.requestId)
      const { type: _type, ...input } = event
      const field = typeof event.eventId === 'string' ? fields.get(event.eventId) : undefined
      const respond = (succeeded: boolean, message = ''): void => send({ type: 'field-outcome', extensionId, sessionId, revision, eventId: event.eventId, requestId: event.requestId, succeeded, message })
      const eligible = (!Object.hasOwn(input, 'initialSelection') || field?.initialSelection === event.value) && (submenu ? mode === 'view' && submenuCallback && requestSequence > submenuRequestSequence
        : selecting ? selectionHandler && event.eventId === root.props.selectionEventId && isUserRaycastSelectionId(event.value) && (event.value === null || selectionIds.has(event.value))
        : searching ? root.props.searchable === true && event.eventId === 'search' && isUserRaycastFieldValue('text', event.value)
          : field && (event.kind === 'fieldSearchChanged' ? field.search && isUserRaycastFieldValue('text', event.value)
            : field.kind === 'file' && event.kind !== 'fieldChanged' ? event.value === null : isUserRaycastFieldValue(field.kind, event.value)))
      if (isUserRaycastEvent(input) && input.sessionId === sessionId && input.revision < revision && !activeAction && !activeField && eligible) {
        // This frame certifies non-admission: no callback or native effect ran.
        send({ type: 'field-retry', extensionId, sessionId, revision, eventId: event.eventId, requestId: event.requestId }); continue
      }
      if (!isUserRaycastEvent(input) || input.sessionId !== sessionId || input.revision !== revision || activeAction || activeField
        || !eligible) {
        respond(false, 'Field event is stale or busy'); continue
      }
      activeField = true
      if (submenu) submenuRequestSequence = requestSequence
      const currentField = activeFieldContext = { eventId: event.eventId!, revision }
      const selection = selectionHandler, search = searchHandler, callback = event.kind === 'fieldChanged' ? field?.change : event.kind === 'fieldFocused' ? field?.focus : field?.blur
      Promise.resolve().then(() => actionContext.run(currentField, () => {
        if (submenu) return event.kind === 'submenuOpened' ? (submenuCallback as () => unknown)() : (submenuCallback as (value: string) => unknown)(event.value as string)
        if (searching) { if (event.value !== api.queryText) { api.advanceQuery(event.value as string); return search?.(event.value as string) } }
        else return selecting ? selection!(event.value as string | null) : event.kind === 'fieldSearchChanged' ? field!.search!(event.value as string)
          : callback?.(field?.kind === 'file' && event.kind !== 'fieldChanged' ? field.value : event.value as UserRaycastFieldValue)
      })).then(async () => {
        await settleNavigationReturns(currentField)
        renderer.flushSyncWork()
        if (searching) emitAfterLayout()
        await Promise.resolve()
        respond(true)
      }).catch(async error => {
        // Drain accepted callbacks before releasing ownership; preserve the original failure.
        try { await settleNavigationReturns(currentField) } catch { /* This field already failed. */ }
        renderer.flushSyncWork(); await Promise.resolve()
        respond(false, String(error).slice(0, 512))
      }).finally(() => { activeField = false; activeFieldContext = undefined })
      continue
    }
    if (event.kind === 'menuAction') {
      const { type: _type, ...input } = event
      const action = menuProjections.get(event.revision!)?.get(event.eventId!)
      if (!isUserRaycastEvent(input) || input.sessionId !== sessionId || mode !== 'menu-bar' || !action || activeField) throw new Error('Invalid or stale typed menu action')
      if (menuQueue.length + Number(activeAction !== undefined) >= USER_RAYCAST_MENU_ACTION_LIMIT) throw new Error('Menu action queue is full')
      const clickType = event.clickType!, work = { context: { eventId: event.eventId!, revision: event.revision! }, invoke: () => action(clickType) }
      if (activeAction) menuQueue.push(work); else runAction(work)
      continue
    }
    if (event.revision !== revision || event.sessionId !== undefined && event.sessionId !== sessionId) throw new Error('Stale user extension event')
    if (event.kind === 'searchChanged') {
      if (typeof event.value !== 'string' || event.value.length > 16384) throw new Error('Invalid search input')
      if (event.value !== api.queryText) { api.advanceQuery(event.value); searchHandler?.(event.value) }
      continue
    }
    const pickingDate = event.kind === 'datePicked'
    const action = (event.kind === 'action' || pickingDate) && typeof event.eventId === 'string' ? handles.get(event.eventId) : undefined
    if (pickingDate) {
      const { type: _type, ...input } = event
      if (!isUserRaycastEvent(input) || input.sessionId !== sessionId || !dateActions.has(event.eventId!)) throw new Error('Invalid or stale typed action')
    } else if (dateActions.has(event.eventId!)) throw new Error('Date action requires a typed selection')
    if (!action || activeAction || activeField) throw new Error('Stale or busy user extension action')
    runAction({ context: { eventId: event.eventId!, revision }, invoke: () => pickingDate ? action(event.value as string | null) : action() })
  }
})
process.stdin.on('end', () => {
  imageResources.close()
  for (const pending of toastPresentations.values()) pending.reject(new Error('Toast owner closed'))
  toastPresentations.clear()
  internalOpens.close(); applicationReads.close(); clipboardReads.close(); selectionReads.close(); metadataUpdates.close(); commandLaunches.close(); preferenceOpens.close(); windowCloses.close(); hudPresentations.close(); alertPresentations.close(); oauthCredentials.close(); process.exit(0)
})
// Every imported byte is from an approved digest snapshot. No build or source probe runs before approval.
const imported = await import(pathToFileURL(join(process.cwd(), 'source', `${command}.js`)).href)
const Command = typeof imported.default === 'function' ? imported.default : imported.default?.default
if (typeof Command !== 'function') throw new Error('Selected command has no callable default export')
if (mode === 'view' || mode === 'menu-bar') {
  const searches = new Map<number, string>([[0, '']])
  const mount = (_view?: unknown, stack: readonly unknown[] = [], keys: readonly number[] = []): void => {
    searches.set(viewKey, api.queryText)
    const mounted = new Set([0, ...keys]), depth = stack.length
    for (const key of searches.keys()) if (!mounted.has(key)) searches.delete(key)
    viewKey = keys.at(-1) ?? 0
    if (api.queryText !== (searches.get(viewKey) ?? '')) api.advanceQuery(searches.get(viewKey) ?? '')
    renderer.updateContainer(mode === 'view'
      ? React.createElement(React.Fragment, null, ...[React.createElement(Command, launchProps), ...stack].map((view, index) => React.createElement('raycast-navigation-screen', { key: index === 0 ? 0 : keys[index - 1], active: index === depth }, view as React.ReactNode)))
      : React.createElement(Command, launchProps), container, null, null)
  }
  if (mode === 'view') api.registerNavigationRenderer(mount, runNavigationReturn)
  mount()
} else {
  const currentAction = activeRun = { eventId: 'run', revision: 0 }
  emit()
  Promise.resolve().then(() => actionContext.run(currentAction, () => Command(launchProps))).then(async () => {
    const openFailure = await settleNativeRequests(currentAction)
    sendActionOutcome(currentAction, openFailure === undefined, openFailure)
  }, async error => {
    await settleNativeRequests(currentAction)
    sendActionOutcome(currentAction, false, error)
  }).finally(() => { nativeAdmissionClosed.delete(currentAction); activeRun = undefined })
}
