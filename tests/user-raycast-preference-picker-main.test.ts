import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
import { requestUserRaycastPreferenceSelection } from '../src/user-raycast-file-picker.ts'
// @ts-expect-error First-party proof seam is JavaScript.
import { argumentMainBindings } from '../scripts/user-raycast-argument-proof.mjs'

function mainPreferenceBindings(context: Record<string, unknown>) {
  const bindings = argumentMainBindings({ commandOwner: true, installationSelection: true })
  const body = `({ preferencesPick: (${bindings.preferencesPick}), close: (${bindings.close}) })`
  const compiled = ts.transpileModule(body, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
  return runInNewContext(compiled, context) as { preferencesPick: (owner: { webContentsId: number }, request: unknown) => Promise<unknown>; close: (owner: { webContentsId: number }) => Promise<void> }
}
function mainFlush(context: Record<string, unknown>): () => Promise<void> {
  const source = `(${argumentMainBindings({ installationSelection: true }).flush})`
  return runInNewContext(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText, context)
}

test('Main stops extension work while shutdown waits for a native preference dialog', async () => {
  const picker = Promise.withResolvers<void>(), calls: string[] = []
  const service = (name: string) => ({ close: async () => { calls.push(name) } })
  const context = {
    launcherResultImages: undefined, userRaycastIconAssets: undefined, userRaycastBuildStorage: undefined, userRaycastBuildOwners: new Set(),
    commandShortcutIntents: undefined, commandShortcutRecording: undefined, commandShortcutRegistrations: undefined,
    retryUserRaycastGitSourceCleanup: async () => {},
    userRaycastLinks: { cancel: () => { calls.push('links') } },
    userRaycastFetchAbort: undefined, userRaycastBuildAbort: undefined, userRaycastFetchDone: undefined, userRaycastBuildDone: undefined,
    userRaycastSelection: { dismissPreferences: () => { calls.push('editor') }, closePreferences: async () => { calls.push('picker'); await picker.promise } },
    userRaycastRefresh: { stop: async () => { calls.push('refresh') } }, userRaycast: service('extension'), userRaycastApplications: service('applications'),
    userRaycastSelections: service('selected-text'), userRaycastApplicationHelper: service('application-helper'), userRaycastClipboardPreparer: service('clipboard-preparer'),
    destroyUserRaycastMenu: () => { calls.push('menu') }, trustedRaycast: service('trusted'), launcherCustomBrowser: service('browser'),
    discovery: service('discovery'), fileSearch: service('files'), network: service('network'), os: service('os'), terminal: service('terminal'), workflow: service('workflow'), local: service('local'), coreSearch: service('search'),
  }
  const flush = mainFlush(context)
  let complete = false
  const pending = flush().then(() => { complete = true })
  try {
    await new Promise(resolve => setImmediate(resolve))
    assert.ok(calls.includes('extension'), 'A native dialog must not leave an extension running during shutdown')
    assert.equal(calls[0], 'links', 'Queued command links are cancelled before shutdown waits')
    assert.equal(calls[1], 'editor', 'Editor authority is revoked before shutdown waits')
    assert.ok(calls.includes('refresh')); assert.ok(calls.includes('applications')); assert.equal(complete, false)
  } finally { picker.resolve(); await pending }
  assert.equal(complete, true); assert.ok(calls.includes('search'))
})

test('Main waits for both picker and runtime cleanup even when one reports failure', async () => {
  const picker = Promise.withResolvers<void>(), runtime = Promise.withResolvers<void>(), entered: string[] = []
  const context = {
    launcherResultImages: undefined, userRaycastIconAssets: undefined, userRaycastBuildStorage: undefined, userRaycastBuildOwners: new Set(),
    commandShortcutIntents: undefined, commandShortcutRecording: undefined, commandShortcutRegistrations: undefined,
    retryUserRaycastGitSourceCleanup: async () => {},
    userRaycastLinks: { cancel: () => { entered.push('links') } },
    userRaycastFetchAbort: undefined, userRaycastBuildAbort: undefined, userRaycastFetchDone: undefined, userRaycastBuildDone: undefined,
    userRaycastSelection: { dismissPreferences: () => { entered.push('editor') }, closePreferences: () => { entered.push('picker'); return picker.promise } },
    userRaycastRefresh: { stop: async () => {} }, userRaycast: { close: () => { entered.push('runtime'); return runtime.promise } },
    userRaycastApplications: { close: async () => {} }, userRaycastSelections: { close: async () => {} },
    userRaycastApplicationHelper: { close: async () => {} }, userRaycastClipboardPreparer: { close: async () => {} }, destroyUserRaycastMenu: () => {},
  }
  let complete = false
  const pending = mainFlush(context)().finally(() => { complete = true })
  const outcome = assert.rejects(pending, /Extension cleanup could not be confirmed/)
  try {
    await new Promise(resolve => setImmediate(resolve)); assert.deepEqual(entered, ['links', 'editor', 'picker', 'runtime'])
    picker.reject(Error('Controlled native cleanup refusal'))
    await new Promise(resolve => setImmediate(resolve)); assert.equal(complete, false)
    runtime.resolve(); await outcome; assert.equal(complete, true)
  } finally { picker.resolve(); runtime.resolve(); await outcome }
})

test('actual Main appPicker and close bindings keep the dialog with the exact live owner', async () => {
  // Selection/catalog ownership is inert here; the extracted Main callbacks and first-party chooser policy are real.
  let destroyed = false, contentsDestroyed = false, selectionCurrent = true, windowId = 31
  let selectionSignal = new AbortController().signal, dialogCalls = 0, applicationCalls = 0
  const owner = { webContentsId: 31 }, application = { name: 'Fixture Editor', path: '/Applications/Fixture Editor.app', bundleId: 'test.fixture.editor' }
  const selectedWindow = { isDestroyed: () => destroyed, webContents: { get id() { return windowId }, isDestroyed: () => contentsDestroyed } }
  const otherWindow = { isDestroyed: () => false, webContents: { id: 99, isDestroyed: () => false } }
  let dialogWindow: unknown, dialogOptions: unknown
  let selectionOwner = -1
  const closeCalls: unknown[] = []
  const selection = {
    dismissPreferences: (ownerId: number) => { closeCalls.push(['editor', ownerId]) },
    pickPreferences: async (request: unknown, ownerId: number, isCurrent: () => boolean, choose: (kind: 'file' | 'directory' | 'appPicker', current: () => boolean, signal: AbortSignal) => Promise<string | null>) => {
      selectionOwner = ownerId
      assert.deepEqual(request, { id: 'fixture', digest: 'a'.repeat(64), command: 'run', revision: null, name: 'editor' })
      if (!isCurrent() || !selectionCurrent) throw Error('Preference selection is no longer current')
      return choose('appPicker', isCurrent, selectionSignal)
    },
    closePreferences: async (ownerId: number) => { closeCalls.push(['preferences', ownerId]) },
  }
  const BrowserWindow = { getAllWindows: () => [otherWindow, selectedWindow] }
  const dialog = { showOpenDialog: async (window: unknown, options: unknown) => { dialogCalls++; dialogWindow = window; dialogOptions = options; return { canceled: false, filePaths: [application.path] } } }
  const userRaycastApplications = { application: async (path: string, isCurrent: () => boolean, signal: AbortSignal) => {
    applicationCalls++; assert.equal(path, application.path); assert.ok(isCurrent()); assert.equal(signal.aborted, false); return application
  } }
  const manager = { closeOwner: async (actual: unknown) => { closeCalls.push(['command', actual]) } }
  const context = { quitting: false, trustedRaycastDenyEffectsProofEnabled: false, launcherResultImages: undefined,
    userRaycastSelection: selection, userRaycast: manager, BrowserWindow, requestUserRaycastPreferenceSelection,
    dialog, showDesktopOpenDialog: (window: unknown, options: unknown) => dialog.showOpenDialog(window, options), userRaycastApplications }
  const callbacks = mainPreferenceBindings(context)
  const request = { id: 'fixture', digest: 'a'.repeat(64), command: 'run', revision: null, name: 'editor' }
  assert.equal(typeof callbacks.preferencesPick, 'function')
  const picked = await callbacks.preferencesPick(owner, request)
  assert.equal(picked, application.path)
  assert.strictEqual(dialogWindow, selectedWindow, 'The chooser receives the BrowserWindow owned by the request sender')
  assert.equal(selectionOwner, owner.webContentsId)
  assert.deepEqual(dialogOptions, { title: 'Choose an Application', properties: ['openFile', 'dontAddToRecent'], filters: [{ name: 'Applications', extensions: ['app'] }], defaultPath: '/Applications' })
  assert.equal(dialogCalls, 1); assert.equal(applicationCalls, 1)

  // Validate each state gate against the extracted production closure, with no native chooser invocation.
  for (const change of [
    () => { context.trustedRaycastDenyEffectsProofEnabled = true }, () => { context.quitting = true }, () => { destroyed = true },
    () => { contentsDestroyed = true }, () => { windowId = 99 }, () => { selectionCurrent = false },
  ]) {
    change()
    await assert.rejects(callbacks.preferencesPick(owner, request), /no longer current|owner changed/u)
    context.trustedRaycastDenyEffectsProofEnabled = false; context.quitting = false; destroyed = false; contentsDestroyed = false; windowId = 31; selectionCurrent = true
  }
  await assert.rejects(callbacks.preferencesPick({ webContentsId: 777 }, request), /no longer current/u)
  const aborted = new AbortController(); aborted.abort(); selectionSignal = aborted.signal
  await assert.rejects(callbacks.preferencesPick(owner, request), /no longer current/u)
  selectionSignal = new AbortController().signal
  assert.equal(dialogCalls, 1); assert.equal(applicationCalls, 1)
  await callbacks.close(owner)
  assert.deepEqual(closeCalls, [['editor', owner.webContentsId], ['preferences', owner.webContentsId], ['command', owner]])
})
