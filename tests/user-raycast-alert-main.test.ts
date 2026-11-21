import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import { build, stop } from 'esbuild'
import ts from 'typescript'
import { LAUNCHER_OWNED_FINDER_PRESENTATIONS_FIXTURE, LAUNCHER_OWNED_KEYBOARD_SESSION_FIXTURE, isOwnedFinderPresentationAlert, isOwnedKeyboardSessionConfirmation } from '../src/launcher-proof-mode.ts'
import type { LauncherProofMode } from '../src/launcher-proof-mode.ts'
import { userRaycastAlertDocument } from '../src/user-raycast-alert-document.ts'
import { snapshotUserRaycastAlertOptions } from '../src/user-raycast-alert-contract.ts'
// @ts-expect-error First-party argument proof helper extracts unchanged Main expressions.
import { argumentMainBindings } from '../scripts/user-raycast-argument-proof.mjs'

const repo = resolve(import.meta.dirname, '..')
const requireUI = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const { JSDOM } = requireUI('jsdom') as { JSDOM: new (html: string, options?: object) => any }
const evaluate = (text: string, context: object) => runInNewContext(ts.transpileModule(`(${text})`, {
  compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS },
}).outputText, Object.assign(context, { Error, Number, Object }))

class FakeWindow extends EventEmitter {
  destroyed = false
  readonly webContents = Object.assign(new EventEmitter(), {
    id: 41, dead: false, mainFrame: { url: 'file:///launcher/index.html' },
    getURL() { return this.mainFrame.url }, isDestroyed() { return this.dead },
  })
  isDestroyed() { return this.destroyed }
  getBounds() { return { x: 0, y: 0, width: 1000, height: 700 } }
}

function mainContext() {
  const window = new FakeWindow(), foreign = new FakeWindow(), roles = new Map<object, string>([[window, 'launcher'], [foreign, 'utility']])
  const retained: number[] = [], screens = { workArea: { x: -80, y: 20, width: 800, height: 500 } }
  const controller = { retainForDialog: (id: number) => { retained.push(id); let open = true; return () => { if (open) retained.splice(retained.indexOf(id), 1); open = false } } }
  let quitting = false, denied = false, selectedWindow: FakeWindow | undefined
  class BrowserWindow {
    static getAllWindows() { return [window, foreign] }
    constructor(options: unknown) { selectedWindow = window; return window as unknown as BrowserWindow }
  }
  const context = {
    join, isOwnedKeyboardSessionConfirmation, launcherProofMode: { installedFirstUse: false, hidden: false, inactive: false } as LauncherProofMode,
    createUserRaycastDesktopAlerts: (options: any) => {
      capturedOptions = options
      return { ...options, present: (...args: unknown[]) => args }
    },
    BrowserWindow, launcherThemeProjector: { get: () => ({ mode: 'dark', skinId: null, revision: 3 }) },
    launcherWindowRegistry: { roleOf: (candidate: object) => roles.get(candidate) },
    launcherController: controller, currentDir: '/tmp/tockteam-test-current',
    screen: {
      getDisplayNearestPoint: () => ({ workArea: screens.workArea }), getCursorScreenPoint: () => ({ x: 1, y: 2 }),
      getDisplayMatching: () => ({ workArea: screens.workArea }),
    }, quitting, trustedRaycastDenyEffectsProofEnabled: denied,
  }
  let capturedOptions: unknown
  return {
    context, window, foreign, roles, retained, controller, get capturedOptions() { return capturedOptions },
    get selectedWindow() { return selectedWindow }, setQuitting(value: boolean) { context.quitting = value },
    setDenied(value: boolean) { context.trustedRaycastDenyEffectsProofEnabled = value },
  }
}

test('Main captures the exact launcher owner, pins role and document, and retains only its matching dialog', () => {
  const f = mainContext(), setup = evaluate(argumentMainBindings({ alerts: true }).alertSetup, f.context) as { captureOwner: (owner: { webContentsId: number }, menu: boolean) => any }
  assert.equal(setup.captureOwner({ webContentsId: 41 }, false).parent, f.window)
  const captured = setup.captureOwner({ webContentsId: 41 }, false)
  assert.equal(captured.current(), true)
  const release = captured.retain()
  assert.deepEqual(f.retained, [41])
  release(); assert.deepEqual(f.retained, [])
  assert.equal(setup.captureOwner({ webContentsId: 41 }, false).parent, f.window)

  assert.throws(() => setup.captureOwner({ webContentsId: 42 }, false), /owner is unavailable/u)
  f.roles.set(f.window, 'utility')
  assert.throws(() => setup.captureOwner({ webContentsId: 41 }, false), /owner is unavailable/u)
  f.roles.set(f.window, 'launcher')
  const document = setup.captureOwner({ webContentsId: 41 }, false)
  f.window.webContents.mainFrame = { url: 'file:///launcher/index.html' }
  assert.equal(document.current(), false, 'a replacement frame is stale even if the URL is unchanged')
  f.window.webContents.mainFrame = { url: 'file:///launcher/index.html' }
  const quitting = setup.captureOwner({ webContentsId: 41 }, false)
  f.setQuitting(true); assert.equal(quitting.current(), false); f.setQuitting(false)
  const proof = setup.captureOwner({ webContentsId: 41 }, false)
  f.setDenied(true); assert.equal(proof.current(), false); f.setDenied(false)
})

test('the manual keyboard command can open its own confirmation only in the active launcher view', () => {
  const f = mainContext(), bindings = argumentMainBindings({ alerts: true })
  f.setDenied(true)
  f.context.launcherProofMode = { installedFirstUse: true, hidden: false, inactive: false, foregroundManualKeyboardSession: LAUNCHER_OWNED_KEYBOARD_SESSION_FIXTURE }
  const setup = evaluate(bindings.alertSetup, f.context)
  const request = {
    ...snapshotUserRaycastAlertOptions({ title: 'Session Confirmation', message: 'Choose an option to record a private result.',
      primaryAction: { title: 'Confirm Choice' }, dismissAction: { title: 'Dismiss Choice' }, rememberUserChoice: true }).request,
    origin: { ...LAUNCHER_OWNED_KEYBOARD_SESSION_FIXTURE, sessionId: 'session-1', requestId: 'alert-1', revision: 1 },
  }
  const owner = { webContentsId: 41 }, current = () => true, signal = new AbortController().signal
  const captured = setup.captureOwner(owner, false, false, request)
  assert.equal(captured.parent, f.window)
  assert.equal(captured.current(), true)
  assert.throws(() => setup.captureOwner({ webContentsId: 99 }, false, false, request), /owner is unavailable/u)
  assert.throws(() => setup.captureOwner(owner, false, false, { ...request, title: 'Another Confirmation' }), /unavailable for this owner/u)
  assert.throws(() => setup.captureOwner(owner, true, false, request), /unavailable for this owner/u)
  const invoke = (command: object) => evaluate(bindings.alertPresenter, {
    ...f.context, command, isOwnedFinderPresentationAlert, userRaycastAlerts: { present: (...args: unknown[]) => args },
  })(owner, request, current, signal)
  assert.deepEqual(invoke({ mode: 'view', launchType: 'userInitiated' }), [owner, request, current, signal, false, false])
  for (const command of [
    { mode: 'menu-bar', launchType: 'userInitiated' }, { mode: 'view', launchType: 'background' },
    { mode: 'no-view', launchType: 'userInitiated' }, { mode: 'view', launchType: 'userInitiated', scheduled: true },
  ]) assert.throws(() => invoke(command), /user-initiated view/u)
  f.window.webContents.mainFrame = { url: 'file:///replacement.html' }
  assert.equal(captured.current(), false)
})

test('menu alerts use cursor display geometry with no launcher parent or controller hold', () => {
  const f = mainContext(), setup = evaluate(argumentMainBindings({ alerts: true }).alertSetup, f.context) as { captureOwner: (owner: { webContentsId: number }, menu: boolean) => any }
  const owner = setup.captureOwner({ webContentsId: -1 }, true)
  assert.equal(owner.parent, undefined)
  assert.deepEqual(owner.workArea, { x: -80, y: 20, width: 800, height: 500 })
  assert.equal(owner.current(), true)
  const release = owner.retain()
  assert.deepEqual(f.retained, [])
  release(); assert.deepEqual(f.retained, [])
  assert.throws(() => setup.captureOwner({ webContentsId: -1 }, false), /owner is unavailable/u)
  assert.throws(() => setup.captureOwner({ webContentsId: -2 }, true), /unavailable for this owner/u)
  assert.equal(f.retained.length, 0)
})

test('watch invalidates only main-frame navigation and removes all exact pinned Electron listeners', () => {
  const f = mainContext(), setup = evaluate(argumentMainBindings({ alerts: true }).alertSetup, f.context) as { captureOwner: (owner: { webContentsId: number }, menu: boolean) => any }
  const owner = setup.captureOwner({ webContentsId: 41 }, false), invalidations: number[] = []
  const dispose = owner.watch(() => invalidations.push(1))
  f.window.webContents.emit('did-start-navigation', { isMainFrame: false }, 'file:///other-frame', false, false, true)
  assert.equal(owner.current(), true); assert.equal(invalidations.length, 0)
  f.window.webContents.emit('did-start-navigation', { isMainFrame: true }, f.window.webContents.getURL(), false, false, true)
  assert.equal(owner.current(), false); assert.equal(invalidations.length, 1)
  dispose()
  assert.equal(f.window.webContents.listenerCount('did-start-navigation'), 0)
  assert.equal(f.window.webContents.listenerCount('render-process-gone'), 0)
  assert.equal(f.window.webContents.listenerCount('destroyed'), 0)
  assert.equal(f.window.listenerCount('closed'), 0)

  for (const event of ['render-process-gone', 'destroyed', 'closed'] as const) {
    const fresh = setup.captureOwner({ webContentsId: 41 }, false), calls: number[] = []
    const unwatch = fresh.watch(() => calls.push(1))
    if (event === 'closed') f.window.emit(event)
    else f.window.webContents.emit(event)
    assert.equal(fresh.current(), false, `${event} invalidates captured ownership`)
    assert.equal(calls.length, 1)
    unwatch()
  }
})

test('Main passes the captured manager arguments and only menu-bar commands receive menu mode', () => {
  const bindings = argumentMainBindings({ alerts: true }).alertPresenter, observed: unknown[][] = []
  const globals = { trustedRaycastDenyEffectsProofEnabled: false, launcherProofMode: {}, isOwnedFinderPresentationAlert }
  const invoke = evaluate(bindings, { ...globals, userRaycastAlerts: { present: (...args: unknown[]) => { observed.push(args); return 'owned' } }, command: { mode: 'menu-bar' } }) as (...args: unknown[]) => unknown
  const owner = { webContentsId: -1 }, request = { title: 'Question' }, current = () => true, signal = new AbortController().signal
  assert.equal(invoke(owner, request, current, signal), 'owned')
  assert.deepEqual(observed[0], [owner, request, current, signal, true, false])
  const viewInvoke = evaluate(bindings, { ...globals, userRaycastAlerts: { present: (...args: unknown[]) => args }, command: { mode: 'view' } }) as (...args: unknown[]) => unknown
  assert.deepEqual(viewInvoke(owner, request, current, signal), [owner, request, current, signal, false, false])
  const f = mainContext(), created = evaluate(argumentMainBindings({ alerts: true }).alertSetup, f.context)
  assert.equal((f.capturedOptions as { preloadPath: string }).preloadPath, join(f.context.currentDir, 'user-raycast-alert-preload.cjs'))
  assert.equal(typeof created.present, 'function')
})

test('Main opts into inactive Finder alerts only for the exact owned presentation proof request', () => {
  const bindings = argumentMainBindings({ alerts: true }).alertPresenter
  const fixture = LAUNCHER_OWNED_FINDER_PRESENTATIONS_FIXTURE
  const request = {
    origin: { extensionId: fixture.extensionId, command: fixture.command, digest: fixture.digest, sessionId: 'fixture', revision: 1, requestId: 'alert-1' },
    title: fixture.alertTitle, message: fixture.alertMessage,
    primaryAction: { title: fixture.confirmTitle, style: 'default' },
    dismissAction: { title: fixture.dismissTitle, style: 'cancel' }, rememberUserChoice: false,
    icon: { fileIcon: '/fixture/owned-document.txt' }, resolveArtwork: async () => 'owned',
  }
  const owner = { webContentsId: 41 }, current = () => true, signal = new AbortController().signal
  const invoke = (value: unknown, overrides: { enabled?: boolean; mode?: string; launchType?: string; ownedProof?: boolean } = {}) => {
    const present = evaluate(bindings, {
      trustedRaycastDenyEffectsProofEnabled: overrides.enabled ?? true,
      launcherProofMode: { ownedFinderPresentations: overrides.ownedProof === false ? undefined : fixture },
      isOwnedFinderPresentationAlert,
      command: { mode: overrides.mode ?? 'view', launchType: overrides.launchType ?? 'userInitiated' },
      userRaycastAlerts: { present: (...args: unknown[]) => args },
    }) as (...args: unknown[]) => unknown
    return present(owner, value, current, signal)
  }

  assert.deepEqual(invoke(request), [owner, request, current, signal, false, true])
  const sibling = { ...request, origin: { ...request.origin, command: 'sibling' } }
  assert.deepEqual(invoke(sibling), [owner, sibling, current, signal, false, false])
  assert.deepEqual(invoke(request, { ownedProof: false }), [owner, request, current, signal, false, false])
  assert.deepEqual(invoke(request, { enabled: false }), [owner, request, current, signal, false, false])
  assert.deepEqual(invoke(request, { launchType: 'background' }), [owner, request, current, signal, false, false])
})

test('the isolated alert preload bundle contains only its renderer, image validation, and choice contract, then sends one frozen choice', async () => {
  try {
    const result = await build({
      entryPoints: [join(repo, 'src/user-raycast-alert-preload.ts')], bundle: true, platform: 'node', format: 'cjs',
      external: ['electron'], write: false, metafile: true,
    })
    const inputPaths = Object.keys(result.metafile!.inputs).map(path => resolve(repo, path)).sort()
    assert.deepEqual(inputPaths, [
      join(repo, 'src/user-raycast-alert-art-renderer.ts'), join(repo, 'src/user-raycast-alert-choice.ts'),
      join(repo, 'src/user-raycast-alert-preload.ts'), join(repo, 'src/user-raycast-alert-renderer.ts'),
      join(repo, 'src/user-raycast-file-icon-contract.ts'), join(repo, 'src/user-raycast-files.ts'),
      join(repo, 'src/user-raycast-grid-content.ts'), join(repo, 'src/user-raycast-svg-content.ts'),
      join(repo, 'src/user-raycast-svg-declarations.ts'),
    ].sort())
    assert.equal(result.outputFiles.length, 1)
    assert.ok(!result.outputFiles[0]!.text.includes('node:crypto'))
    assert.deepEqual(Object.values(result.metafile!.outputs).flatMap(output => output.imports.map(item => item.path)), ['electron'])
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
    const gif = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
    const icon = { source: png, fallback: gif, mask: 'circle' as const, tintColor: 'raycast-red' }
    const request = snapshotUserRaycastAlertOptions({ title: 'Confirm', rememberUserChoice: true, icon }).request
    const html = userRaycastAlertDocument(request, { mode: 'dark', skinId: null, revision: 1 }, icon)
    const dom = new JSDOM(html, { runScripts: 'outside-only' }), sends: unknown[] = []
    const ipcRenderer = { send: (channel: string, answer: unknown) => sends.push({ channel, answer }) }
    const context = { require: (name: string) => { assert.equal(name, 'electron'); return { ipcRenderer } }, exports: {}, module: { exports: {} }, document: dom.window.document, window: dom.window, atob, btoa, TextEncoder, TextDecoder }
    runInNewContext(result.outputFiles[0]!.text, context)
    if (dom.window.document.readyState === 'loading') dom.window.document.dispatchEvent(new dom.window.Event('DOMContentLoaded'))
    const art = dom.window.document.getElementById('alert-art')!, backup = dom.window.document.getElementById('alert-art-fallback')!
    assert.equal(art.getAttribute('src'), png)
    assert.equal(backup.hasAttribute('src'), false)
    art.dispatchEvent(new dom.window.Event('error'))
    assert.equal(dom.window.document.getElementById('alert-art-frame')!.dataset.image, 'fallback')
    assert.equal(backup.getAttribute('src'), gif)
    ;(dom.window.document.getElementById('alert-remember') as HTMLInputElement).checked = true
    dom.window.document.getElementById('alert-primary')!.click()
    dom.window.document.getElementById('alert-primary')!.click()
    assert.equal(sends.length, 1)
    assert.equal((sends[0] as { channel: string }).channel, 'tocklauncher:user-raycast-alert-choice')
    const answer = (sends[0] as { answer: object }).answer
    assert.deepEqual(JSON.parse(JSON.stringify(answer)), { confirmed: true, remember: true })
    assert.equal(Object.isFrozen(answer), true)
    assert.equal(Object.hasOwn(dom.window, 'userRaycast'), false)
    dom.window.close()
  } finally {
    stop()
  }
})
