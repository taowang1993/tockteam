import assert from 'node:assert/strict'
import { test } from 'node:test'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error First-party Main binding extraction is JavaScript-only.
import { argumentMainBindings } from '../scripts/user-raycast-argument-proof.mjs'

const bindings = argumentMainBindings({ selectionReads: true })
const evaluate = (source: string, context: object): any => runInNewContext(ts.transpileModule(`(${source})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context)

test('Main gives both readers one fixed helper owner and waits for capture before launcher opening', async () => {
  const calls: string[] = [], captures = [Promise.withResolvers<void>(), Promise.withResolvers<void>(), Promise.withResolvers<void>()]
  const helper = { query: async () => { throw Error('Native helper execution prohibited') }, captureSelection: async () => { throw Error('Native selection capture prohibited') } }
  const applications = { capture: () => { calls.push('applications'); return captures[0]!.promise } }
  const selections = { capture: () => { calls.push('selection'); return captures[1]!.promise } }
  const context = {
    join, trustedCandidateRoot: '/fixture/runtime', repository: {}, platform: 'darwin',
    createUserRaycastApplicationHelper: (path: string) => { assert.equal(path, '/fixture/runtime/user-raycast/applications-helper'); return helper },
    createUserRaycastApplicationReader: (options: { query: unknown; helperPath: string }) => { assert.equal(options.query, helper.query); assert.equal(options.helperPath, '/fixture/runtime/user-raycast/applications-helper'); return applications },
    createUserRaycastSelectedTextReader: (options: { query: unknown; helperPath: string; captureSelection: unknown }) => { assert.equal(options.query, helper.query); assert.equal(options.captureSelection, helper.captureSelection); assert.equal(options.helperPath, '/fixture/runtime/user-raycast/applications-helper'); return selections },
    userRaycastApplicationHelper: helper, userRaycastApplications: applications, userRaycastSelections: selections,
    process: { platform: 'darwin' }, trustedRaycastDenyEffectsProofEnabled: false,
    trustedRaycastOrigin: { capture: (_callback: () => unknown) => { calls.push('legacy'); return captures[2]!.promise } },
    selectionFixture: false, pasteFixture: false, captureCommandOrigin: undefined,
  }
  context.captureCommandOrigin = evaluate(bindings.selectionCaptureOrigin, context)
  assert.equal(evaluate(bindings.selectionHelper, context), helper)
  assert.equal(evaluate(bindings.applicationSetup, context), applications)
  assert.equal(evaluate(bindings.selectionSetup, context), selections)
  let opened = false
  const beforeShow = evaluate(bindings.selectionBeforeShow, context), pending = beforeShow().then(() => { opened = true })
  assert.deepEqual(calls, ['applications', 'selection', 'legacy']); assert.equal(opened, false)
  captures[0]!.resolve(); captures[2]!.resolve(); await new Promise(resolve => setImmediate(resolve)); assert.equal(opened, false)
  captures[1]!.resolve(); await pending; assert.equal(opened, true)
})

test('Main clears every opening target before closing the cleared window owner', async () => {
  const calls: string[] = []
  const context = {
    userRaycastLinkWindow: undefined, userRaycastLinks: { cancel: () => calls.push('links') },
    trustedRaycastOrigin: { clear: () => calls.push('legacy') }, userRaycastApplications: { clear: () => calls.push('applications') }, userRaycastSelections: { clear: () => calls.push('selection') },
    trustedRaycastFirstUse: undefined, commandShortcutRecording: undefined, commandShortcutIntents: undefined, launcherResultImages: undefined,
    trustedRaycast: { closeOwner: async () => { calls.push('bundled-close') } }, userRaycast: { closeOwner: async (owner: object) => { assert.deepEqual({ ...owner }, { role: 'launcher', webContentsId: 61 }); calls.push('selected-close') } },
    userRaycastSelection: { dismissPreferences: () => {}, closePreferences: async () => {} },
    appendLog: () => { throw Error('Unexpected cleanup error') }, invalidateAllLauncherProviders: () => {}, launcherOwnerGeneration: 0,
    launcherOwnerReady: Promise.resolve(), waitForLauncherProvidersIdle: async () => {}, quitting: false, rescan: async () => {},
  }
  // The controller captures this ID before destruction; Main must not read the dead WebContents.
  const cleared = { get webContents(): never { throw Error('Destroyed WebContents must not be read') } }
  evaluate(bindings.selectionWindowClear, context)(cleared, 61)
  await context.launcherOwnerReady
  assert.deepEqual(calls, ['legacy', 'applications', 'selection', 'bundled-close', 'selected-close'])
})

test('Main clears selection targets instead of capturing when native reads are denied or unsupported', async () => {
  for (const [platform, denied] of [['darwin', true], ['linux', false]] as const) {
    const cleared: string[] = []
    const target = (name: string) => ({ clear: () => cleared.push(name), capture: () => { throw Error('Capture is prohibited') } })
    const context = { process: { platform }, trustedRaycastDenyEffectsProofEnabled: denied,
      trustedRaycastOrigin: target('legacy'), userRaycastApplications: target('applications'), userRaycastSelections: target('selection'), captureCommandOrigin: undefined as (() => Promise<void>) | undefined }
    context.captureCommandOrigin = evaluate(bindings.selectionCaptureOrigin, context)
    await evaluate(bindings.selectionBeforeShow, context)()
    assert.deepEqual(cleared, ['legacy', 'applications', 'selection'])
  }
})

test('Main reports helper cleanup failure after attempting independent reader and command shutdown', async () => {
  const calls: string[] = []
  let failHelper = true
  const close = (name: string) => async () => { calls.push(name) }
  const provider = (name: string) => ({ close: close(name) })
  const context = {
    launcherResultImages: undefined, userRaycastIconAssets: undefined, userRaycastBuildStorage: undefined, userRaycastBuildOwners: new Set(),
    commandShortcutIntents: undefined, commandShortcutRecording: undefined, commandShortcutRegistrations: undefined,
    retryUserRaycastGitSourceCleanup: async () => {},
    userRaycastLinks: { cancel: () => {} }, userRaycastSelection: { dismissPreferences: () => {}, closePreferences: close('preferences') },
    userRaycastFetchAbort: undefined, userRaycastBuildAbort: undefined, userRaycastFetchDone: undefined, userRaycastBuildDone: undefined,
    userRaycastApplications: provider('applications'), userRaycastSelections: provider('selection'),
    userRaycastApplicationHelper: { close: async () => { calls.push('helper'); if (failHelper) throw Error('Controlled helper cleanup pending') } },
    userRaycastClipboardPreparer: provider('clipboard'),
    userRaycastRefresh: { stop: close('refresh') }, userRaycast: provider('commands'), destroyUserRaycastMenu: () => { calls.push('menus') },
    trustedRaycast: provider('bundled'), launcherCustomBrowser: provider('browser'),
    discovery: provider('discovery'), fileSearch: provider('files'), network: provider('network'), os: provider('os'), terminal: provider('terminal'), workflow: provider('workflow'), local: provider('local'), coreSearch: provider('core'),
  }
  const flush = evaluate(bindings.selectionFlush, context)
  await assert.rejects(flush(), /Extension cleanup could not be confirmed/)
  for (const name of ['preferences', 'applications', 'selection', 'helper', 'clipboard', 'refresh', 'commands', 'menus']) assert.ok(calls.includes(name), name)
  assert.equal(calls.includes('core'), false)
  failHelper = false; await flush(); assert.equal(calls.at(-1), 'core')
})
