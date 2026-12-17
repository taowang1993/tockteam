import React from 'react'
import type { UserRaycastClipboardWrite } from './user-raycast-clipboard-write.ts'
// @ts-expect-error Build-time first-party projection alias.
import { appendTrustedRaycastChild, insertTrustedRaycastChild, createTranslateCollectionProjection, projectTrustedRaycastRoot } from '@tockteam/trusted-raycast-projection'
// @ts-expect-error Build-time first-party alias, shared with unchanged source.
import { Action, ActionPanel, Form, configureCompatibility, advanceQuery, getPreferenceValues, savePreferenceValues, queryText, registerNavigationRenderer, popView, useNavigation, viewSearchable, navigationDepth } from '@raycast/api'
// @ts-expect-error Build-time first-party contract alias.
import { createTrustedRaycastLineReader, TRUSTED_RAYCAST_INPUT_FRAME_BYTES, isTrustedRaycastNativeOutcome, isTrustedRaycastViewEvent, isTrustedRaycastViewMessage } from '@tockteam/trusted-raycast-child-contract'
// @ts-expect-error The approved child artifact supplies this runtime-only singleton.
import Reconciler from 'react-reconciler'
// @ts-expect-error The runtime replaces this source-preserving path during extraction.
import Command from '/tmp/trusted-raycast-source/src/translate'
// @ts-expect-error The admitted artifact supplies the unchanged extension manifest.
import extensionManifest from '/tmp/trusted-raycast-source/package.json'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
// stdout is the authenticated JSON protocol; preserve source diagnostics on stderr.
console.log = (...values: unknown[]) => console.error(...values)
const rootNode: Node = { type: 'root', props: {}, children: [] }
let handles = new Map<string, () => unknown>()
let fieldHandles = new Map<string, (value: string) => void>()
let canIUsePushes = new Map<string, () => unknown>()
const serialize = (node: Node | string, feature?: string): unknown => {
  if (typeof node === 'string') return node
  const props = Object.fromEntries(Object.entries(node.props).filter(([key, value]) => key !== 'children' && value !== undefined && typeof value !== 'function' && (typeof value !== 'object' || value === null)))
  // Keep source callbacks private. Only a main-prepared detail packet may invoke a root Push.
  if (canIUseSource && node.type === 'raycast-list-item') feature = typeof props.featureName === 'string' ? props.featureName : undefined
  if (canIUseSource && node.type === 'raycast-action') {
    props.unavailable = true
    if (props.canIUsePush === true) {
      if (navigationDepth() !== 0 || !feature || !Object.hasOwn(canIUseSource.features, feature)
        || canIUsePushes.has(feature) || canIUsePushes.size >= 64 || typeof node.props.onAction !== 'function') throw new Error('ACTION_DENIED')
      canIUsePushes.set(feature, node.props.onAction as () => unknown)
    }
    delete props.canIUsePush
  }
  if (node.type === 'raycast-action' && !props.unavailable && typeof node.props.onAction === 'function') {
    const id = `action-${handles.size}`
    handles.set(id, node.props.onAction as () => unknown)
    props.actionEventId = id
  }
  if ((node.type === 'raycast-form-dropdown' || node.type === 'raycast-dropdown') && typeof node.props.onChange === 'function' && typeof node.props.fieldEventId === 'string') {
    fieldHandles.set(node.props.fieldEventId, node.props.onChange as (value: string) => void)
  }
  return { type: node.type, props, children: node.children.map(child => serialize(child, feature)) }
}
const extensionId = process.env.TRUSTED_RAYCAST_EXTENSION_ID
if (extensionId !== 'google-translate' && extensionId !== 'kaomoji-search' && extensionId !== 'can-i-use') throw new Error('Invalid trusted extension identity')
// This internal source path does not admit a public descriptor or renderer IPC identity.
// @ts-expect-error Build-time first-party alias; imported only by the finite candidate.
const canIUseSource = extensionId === 'can-i-use' ? await import('@tockteam/trusted-raycast-can-i-use-source') : undefined
const sessionId = process.env.TRUSTED_RAYCAST_SESSION_ID!
const generation = process.env.TRUSTED_RAYCAST_GENERATION!
let revision = -1
let querySequence = 0
let ready = false
const translateCollection = extensionId === 'google-translate' ? createTranslateCollectionProjection(() => emit()) : undefined
let searchHandler: ((value: string) => void) | undefined
const emit = () => {
  handles = new Map()
  fieldHandles = new Map()
  canIUsePushes = new Map()
  rootNode.props.querySequence = querySequence
  rootNode.props.preferenceSetup = showingPreferenceSetup
  rootNode.props.searchable = canIUseSource ? navigationDepth() === 0 : viewSearchable()
  if (canIUseSource) Object.assign(rootNode.props, canIUseSource.trustedRaycastCanIUseRootCounts())
  rootNode.props.navigationDepth = navigationDepth()
  const projected = projectTrustedRaycastRoot(rootNode, extensionId)
  let root = serialize(translateCollection?.project(projected) ?? projected)
  if (translateCollection && navigationDepth() === 0 && !isTrustedRaycastViewMessage({ type: 'ready', extensionId, sessionId, generation, revision: revision + 1, root })) {
    // A large successful translation must not take away the user's recovery controls.
    handles.clear(); fieldHandles.clear()
    root = serialize(translateCollection.overflow(projected))
  }
  process.stdout.write(`${JSON.stringify({ type: ready ? 'patch' : 'ready', extensionId, sessionId, generation, revision: ++revision, root, ...(ready ? { status: 'ready' } : {}) })}\n`)
  ready = true
}
const emitToast = (toast: { title: string; message: string; style: string }): void => {
  // Source toasts include full language lists; keep notifications compact, not cached values.
  if (extensionId === 'google-translate' && toast.message.length > 400) toast = { ...toast, message: `${toast.message.slice(0, 397)}…` }
  process.stdout.write(`${JSON.stringify({ type: 'toast', extensionId, sessionId, generation, revision, querySequence, ...toast })}\n`)
}
let activeAction: { eventId: string; revision: number } | undefined
let nativeSequence = 0
const nativePending = new Map<string, { resolve: (result?: string) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> }>()
const requestNative = (request: object, resolve: (result?: string) => void, reject: (error: Error) => void): void => {
  const requestId = `native-${++nativeSequence}`
  const timer = setTimeout(() => { nativePending.delete(requestId); reject(new Error('Native action timed out')) }, 10000)
  nativePending.set(requestId, { resolve, reject, timer })
  process.stdout.write(`${JSON.stringify({ type: 'native', extensionId, sessionId, generation, requestId, ...request })}\n`)
}
configureCompatibility({
  openPreferences: () => { showingPreferenceSetup = true; preferencesRoot = React.createElement(PreferencesSetup); useNavigation().push(preferencesRoot) },
  native: (request: { kind: 'copy' | 'paste'; text?: string; clipboard?: UserRaycastClipboardWrite } | { kind: 'openGoogleTranslate'; url?: string } | { kind: 'savePreferences'; preferences?: Readonly<Record<string, boolean | string>> }) => new Promise<void>((resolve, reject) => {
    if (!activeAction) { reject(new Error('Native effect requires a current source action')); return }
    if (request.kind === 'paste' && request.clipboard !== undefined) {
      // The three bundled commands retain their reviewed text-only native wire and authority.
      const copied = request.clipboard
      if (copied.kind !== 'copy' || copied.concealed !== false || Object.keys(copied.content).join(',') !== 'text' || typeof copied.content.text !== 'string') { reject(new Error('Bundled Paste supports plain text only')); return }
      requestNative({ revision: activeAction.revision, eventId: activeAction.eventId, kind: 'paste', text: copied.content.text }, () => resolve(), reject)
    } else requestNative({ revision: activeAction.revision, eventId: activeAction.eventId, ...request }, () => resolve(), reject)
  }),
  selection: () => new Promise<string>((resolve, reject) => {
    requestNative({ kind: 'selectedText' }, result => { if (typeof result === 'string') resolve(result); else reject(new Error('Selected text was not returned')) }, reject)
  }),
  toast: emitToast,
})
const hostConfig: any = {
  supportsMutation: true,
  supportsPersistence: false,
  supportsHydration: false,
  isPrimaryRenderer: false,
  now: Date.now,
  getRootHostContainer: () => rootNode,
  getRootHostContext: () => rootNode,
  getChildHostContext: (parent: unknown) => parent,
  prepareForCommit: () => null,
  resetAfterCommit: emit,
  createInstance: (type: string, props: Record<string, unknown>) => ({ type, props, children: [] }),
  createTextInstance: (text: string) => text,
  appendInitialChild: (parent: Node, child: Node | string) => parent.children.push(child),
  appendChild: appendTrustedRaycastChild,
  appendChildToContainer: appendTrustedRaycastChild,
  insertBefore: insertTrustedRaycastChild,
  insertInContainerBefore: insertTrustedRaycastChild,
  removeChild: (parent: Node, child: Node | string) => { const index = parent.children.indexOf(child); if (index >= 0) parent.children.splice(index, 1) },
  removeChildFromContainer: (parent: Node, child: Node | string) => { const index = parent.children.indexOf(child); if (index >= 0) parent.children.splice(index, 1) },
  clearContainer: (parent: Node) => { parent.children.length = 0 },
  finalizeInitialChildren: () => false,
  prepareUpdate: () => true,
  commitUpdate: (instance: Node, _type: string, _old: unknown, props: Record<string, unknown>) => { instance.props = props },
  commitTextUpdate: (_instance: unknown, _old: string, _next: string) => {},
  shouldSetTextContent: () => false,
  getPublicInstance: (instance: Node) => instance,
  getInstanceFromNode: () => null,
  beforeActiveInstanceBlur: () => {},
  afterActiveInstanceBlur: () => {},
  prepareScopeUpdate: () => {},
  getInstanceFromScope: () => null,
  detachDeletedInstance: () => {},
  resolveUpdatePriority: () => 1,
  getCurrentUpdatePriority: () => 1,
  setCurrentUpdatePriority: () => {},
  getCurrentEventPriority: () => 1,
  maySuspendCommit: () => false,
  preloadInstance: () => true,
  startSuspendingCommit: () => {},
  suspendInstance: () => {},
  waitForCommitToBeReady: () => null,
  commitMount: () => {},
}
const renderer = Reconciler(hostConfig)
const reportError = (error: unknown): void => {
  process.stdout.write(`${JSON.stringify({ type: 'error', extensionId, sessionId, generation, revision: ++revision, message: String(error).slice(0, 128) })}\n`)
}
const container = renderer.createContainer(rootNode, 0, null, false, null, '', reportError, reportError, reportError)
const commandRoot = React.createElement(Command)
type ManifestPreference = { name?: unknown; title?: unknown; type?: unknown; data?: unknown }
const preferenceNames = extensionId === 'kaomoji-search' ? ['displayMode', 'primaryAction'] : ['langFrom', 'lang1', 'lang2']
const managedPreferences = (extensionManifest as { preferences?: ManifestPreference[] }).preferences?.filter(preference => preference.type === 'dropdown' && preferenceNames.includes(String(preference.name))) ?? []
let showingPreferenceSetup = extensionId === 'google-translate' && process.env.TRUSTED_RAYCAST_PREFERENCES_CONFIGURED === '0'
let preferencesRoot: React.ReactElement
const PreferencesSetup = (): React.ReactElement => {
  const defaults = getPreferenceValues<Record<string, boolean | string>>()
  const submit = async (values: Record<string, unknown>): Promise<void> => {
    const next = extensionId === 'kaomoji-search'
      ? { displayMode: String(values.displayMode ?? defaults.displayMode), primaryAction: String(values.primaryAction ?? defaults.primaryAction) }
      : { ...defaults, langFrom: String(values.langFrom ?? defaults.langFrom), lang1: String(values.lang1 ?? defaults.lang1), lang2: String(values.lang2 ?? defaults.lang2) }
    await savePreferenceValues(next)
    showingPreferenceSetup = false
    if (navigationDepth() > 0) popView()
    else mount(undefined)
  }
  return React.createElement(Form, {
    actions: React.createElement(ActionPanel, null, React.createElement(Action.SubmitForm, { title: extensionId === 'google-translate' && process.env.TRUSTED_RAYCAST_PREFERENCES_CONFIGURED === '0' ? 'Continue' : 'Save Preferences', onSubmit: submit })),
  }, ...managedPreferences.map(preference => React.createElement(Form.Dropdown, { id: String(preference.name), key: String(preference.name), title: String(preference.title), value: String(defaults[String(preference.name)] ?? '') }, ...((Array.isArray(preference.data) ? preference.data : []) as Array<{ title?: unknown; value?: unknown }>).map(option => React.createElement(Form.Dropdown.Item, { key: String(option.value), title: String(option.title), value: String(option.value) })))))
}
preferencesRoot = React.createElement(PreferencesSetup)
const mount = (view: unknown): void => {
  renderer.updateContainer(view === undefined ? (canIUseSource ? React.createElement(Command) : commandRoot) : view, container, null, () => {
    searchHandler = (globalThis as { __trustedRaycastSearch?: (value: string) => void }).__trustedRaycastSearch
    if (!canIUseSource && view === undefined && typeof searchHandler !== 'function') throw new Error('trusted extension did not expose a search handler')
  })
}
registerNavigationRenderer(mount)
mount(showingPreferenceSetup ? preferencesRoot : undefined)
process.stdin.setEncoding('utf8')
const readLines = createTrustedRaycastLineReader(TRUSTED_RAYCAST_INPUT_FRAME_BYTES)
process.stdin.on('data', chunk => {
  for (const line of readLines(chunk)) {
    const message = JSON.parse(line)
    if (canIUseSource) {
      handles.clear(); fieldHandles.clear()
      // Only the parent may replace a bounded snapshot, never a renderer event or native callback.
      if (message?.type === 'can-i-use-detail') {
        if (navigationDepth() !== 0) throw new Error('ACTION_DENIED')
        const feature = canIUseSource.replaceTrustedRaycastCanIUseDetail(line)
        const push = canIUsePushes.get(feature)
        if (!push) throw new Error('ACTION_DENIED')
        canIUsePushes.clear()
        querySequence++
        push()
      } else {
        if (message?.type !== 'can-i-use-root') throw new Error('ACTION_DENIED')
        canIUseSource.replaceTrustedRaycastCanIUseRoot(line)
        querySequence++
        if (navigationDepth() > 0) popView()
        else mount(undefined)
      }
      continue
    }
    if (isTrustedRaycastNativeOutcome(message)) {
      if (message.extensionId !== extensionId) throw new Error('Unsupported native outcome identity')
      const waiting = nativePending.get(message.requestId)
      if (!waiting) continue
      clearTimeout(waiting.timer); nativePending.delete(message.requestId)
      if (message.succeeded) waiting.resolve(message.result); else waiting.reject(new Error(message.message))
      continue
    }
    if (!isTrustedRaycastViewEvent(message) || message.extensionId !== extensionId || message.sessionId !== sessionId || message.generation !== generation) throw new Error('Unsupported Translate event')
    if (message.kind === 'searchChanged') {
      querySequence++
      if (translateCollection?.search(message.value)) continue
      if (message.value === queryText) emit()
      else { advanceQuery(message.value); searchHandler?.(message.value) }
      continue
    }
    if (message.kind === 'navigation') {
      if (message.value !== 'language:pop') throw new Error('Unsupported Translate navigation')
      if (translateCollection?.pop()) continue
      showingPreferenceSetup = false
      popView()
      continue
    }
    if (message.kind === 'fieldChanged') {
      const callback = message.revision === revision ? fieldHandles.get(message.eventId) : undefined
      if (typeof callback === 'function') {
        try { callback(message.value!) }
        catch (error) {
          if (extensionId !== 'google-translate') throw error
          emitToast({ style: 'failure', title: 'Translate state update failed', message: error instanceof Error ? error.message.slice(0, 256) : 'Translate state update was rejected' })
          emit()
        }
      }
      continue
    }
    if (message.kind !== 'action') throw new Error('Unsupported Translate event')
    const callback = message.revision === revision ? handles.get(message.value) : undefined
    const outcome = (succeeded: boolean, text: string) => process.stdout.write(`${JSON.stringify({ type: 'outcome', extensionId, sessionId, generation, revision, eventId: message.eventId, succeeded, message: text })}\n`)
    if (!callback || activeAction) { outcome(false, 'Translate action is stale or busy'); continue }
    activeAction = { eventId: message.eventId, revision: message.revision }
    Promise.resolve().then(() => callback()).finally(() => {
      // Publish the callback's pending view changes before the host enables the next action.
      try { renderer.flushSyncWork() } finally { activeAction = undefined }
    }).then(() => outcome(true, ''), error => outcome(false, String(error).slice(0, 512)))
  }
})
process.stdin.on('end', () => process.exit(0))
