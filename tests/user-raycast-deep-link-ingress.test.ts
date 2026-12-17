import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error First-party JavaScript proof helper.
import { commandLinkMainBinding, commandLinkMainEvent, commandLinkBootstrapSection } from '../scripts/user-raycast-deep-link-proof.mjs'
import { isUserRaycastDeepLinkProtocol, userRaycastDeepLinkArguments } from '../src/user-raycast-deep-link.ts'
import { isTockTutorProtocol, parseSingleInstanceProtocolUrls } from '../src/desktop-native-policy.ts'
import { LAUNCHER_COLD_COMMAND_LINK_FIXTURE } from '../src/launcher-proof-mode.ts'

function ingress(coldCommandLink?: { url: string }, warmCommandLink?: { url: string; role: 'receiver' | 'sender' }, openUrlCommandLink?: { url: string }) {
  const offered: unknown[] = [], paths: string[] = [], protocols: string[] = [], calls: string[] = []
  const launcherFinderAccess = { label: 'Request Finder Access…' }
  const context = { launcherFinderAccess, isTockTutorProtocol, parseSingleInstanceProtocolUrls, isUserRaycastDeepLinkProtocol, userRaycastDeepLinkArguments,
    userRaycastLinks: { offer: (value: unknown) => { offered.push(value); return true }, flush: async () => { calls.push('links-flush') } },
    queuedPaths: paths, queuedProtocolUrls: protocols, launcherLifecycle: undefined, quitting: false,
    launcherProofMode: { coldCommandLink, warmCommandLink, openUrlCommandLink },
    launcherToggleQueue: { capture: () => { calls.push('toggle') } },
    app: { isPackaged: true, isReady: () => false, on: (name: string, _listener: unknown) => { calls.push('on:' + name) } }, runtimeUrl: undefined,
    buildMenu(item: unknown) { assert.equal(item, launcherFinderAccess); calls.push('menu') },
    createWindow: () => ({}), assignMainWindow() {}, showSplash: async () => {},
    activateWorkbench: () => { calls.push('activate') }, flushQueuedOpenRequests: () => { calls.push('flush') },
    flushQueuedProtocols: () => { calls.push('protocol-flush') }, appendLog: () => assert.fail('No private event log'),
  }
  const prefix = commandLinkMainBinding('captureUserRaycastDeepLinks')
  const callback = (event: string) => runInNewContext(ts.transpileModule(prefix + '\n(' + commandLinkMainEvent(event) + ')', { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context)
  return { context, offered, paths, protocols, calls, callback }
}

test('open-url consumes owned command links before readiness without forwarding them to TockTutor', () => {
  const f = ingress(); let prevented = 0
  const onUrl = f.callback('open-url')
  onUrl({ preventDefault: () => { prevented++ } }, 'tockteam://extensions/Studio/tools/run')
  onUrl({ preventDefault: () => { prevented++ } }, 'tockteam:malformed')
  assert.equal(prevented, 2)
  assert.deepEqual(f.offered, ['tockteam://extensions/Studio/tools/run', 'tockteam:malformed'])
  assert.deepEqual(f.paths, []); assert.deepEqual(f.protocols, []); assert.equal(f.calls.includes('activate'), false)
})

test('second-instance handoff deduplicates own URLs and preserves workspace and TockTutor requests', () => {
  const f = ingress(), url = 'tockteam://extensions/Studio/tools/run', tutor = 'tocktutor://open?vault=Notes&file=Plan.md'
  f.callback('second-instance')({}, ['Electron', url, '/vault'], '/', { tockTeamCommandUrls: [url], tockTutorProtocolUrls: [tutor] })
  assert.deepEqual(f.offered, [url]); assert.deepEqual(f.paths, ['/vault']); assert.deepEqual(f.protocols, [tutor])
  assert.equal(f.calls.includes('activate'), true)
  const omitted = ingress()
  omitted.callback('second-instance')({}, ['Electron'], '/', { tockTeamCommandUrls: [url] })
  assert.deepEqual(omitted.offered, [url]); assert.deepEqual(omitted.paths, []); assert.equal(omitted.calls.includes('activate'), false)
})

test('development argv and explicit toggle retain their separate opening behavior', () => {
  const f = ingress(); f.context.app.isPackaged = false
  f.callback('second-instance')({}, ['Electron', '/app', 'tockteam:unknown'], '/', undefined)
  assert.deepEqual(f.paths, []); assert.equal(f.calls.includes('activate'), false)
  const toggled = ingress()
  toggled.callback('second-instance')({}, ['Electron', '--toggle', 'tockteam:unknown'], '/', undefined)
  assert.deepEqual(toggled.offered, ['tockteam:unknown']); assert.equal(toggled.calls.includes('toggle'), true)
  assert.equal(toggled.calls.includes('activate'), false)
  const ordinary = ingress(); ordinary.callback('second-instance')({}, ['Electron'], '/', undefined)
  assert.equal(ordinary.calls.includes('activate'), true)
})

test('startup captures command URLs with exact argv offsets and installs secure quit before admitting them', async () => {
  for (const packaged of [false, true]) {
    const f = ingress(), url = 'tockteam:unknown', tutor = 'tocktutor://open?vault=Notes&file=Plan.md'
    f.context.app.isPackaged = packaged
    Object.assign(f.context, { process: { argv: ['Electron', ...(packaged ? [] : ['/app']), url, tutor, '/vault', '--toggle'] }, userRaycastLinksReady: false })
    const code = ts.transpileModule('(async () => {\n' + commandLinkMainBinding('captureUserRaycastDeepLinks') + '\n' + commandLinkBootstrapSection('startup') + '\n})()', { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
    await runInNewContext(code, f.context)
    assert.equal(f.calls.filter(value => value === 'menu').length, 1)
    assert.deepEqual(f.offered, [url]); assert.deepEqual(f.protocols, [tutor]); assert.deepEqual(f.paths, ['/vault'])
    assert.equal((f.context as typeof f.context & { userRaycastLinksReady: boolean }).userRaycastLinksReady, true)
    assert.equal(f.calls.includes('links-flush'), true)
    assert.equal(f.calls.includes('on:before-quit'), true)
    assert.equal(f.calls.indexOf('on:before-quit') < f.calls.indexOf('links-flush'), true)
  }
})

test('the private command-link proof admits the fixture only from the initial argv', async () => {
  const fixture = LAUNCHER_COLD_COMMAND_LINK_FIXTURE, f = ingress(fixture)
  f.callback('open-url')({ preventDefault() {} }, fixture.url)
  f.callback('second-instance')({}, ['Electron', fixture.url], '/', { tockTeamCommandUrls: [fixture.url] })
  assert.deepEqual(f.offered, [])
  assert.deepEqual(f.paths, [])
  assert.deepEqual(f.protocols, [])
  assert.equal(f.calls.includes('activate'), false)

  Object.assign(f.context, { process: { argv: ['Electron', fixture.url, 'tockteam:unknown'] }, userRaycastLinksReady: false })
  const source = '(async () => {\n' + commandLinkMainBinding('captureUserRaycastDeepLinks') + '\n' + commandLinkBootstrapSection('startup') + '\n})()'
  await runInNewContext(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, f.context)
  assert.deepEqual(f.offered, [fixture.url])
  assert.deepEqual(f.paths, [])
})

test('the private warm proof admits only its offline fixture from a second instance', async () => {
  const { url } = LAUNCHER_COLD_COMMAND_LINK_FIXTURE, f = ingress(undefined, { url, role: 'receiver' })
  f.callback('open-url')({ preventDefault() {} }, url)
  Object.assign(f.context, { process: { argv: ['Electron', url] }, userRaycastLinksReady: false })
  const source = '(async () => {\n' + commandLinkMainBinding('captureUserRaycastDeepLinks') + '\n' + commandLinkBootstrapSection('startup') + '\n})()'
  await runInNewContext(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, f.context)
  assert.deepEqual(f.offered, [])

  const other = 'tockteam://extensions/Fixture%20Author/command-owner-proof/show'
  const onSecondInstance = f.callback('second-instance')
  for (const extra of ['--toggle', '/foreign-vault', 'tocktutor://open?vault=Notes']) {
    onSecondInstance({}, ['Electron', url, extra], '/', { tockTeamCommandUrls: [url] })
  }
  assert.deepEqual(f.offered, [])
  onSecondInstance({}, ['Electron', other, url], '/', { tockTeamCommandUrls: [url, other] })
  assert.deepEqual(f.offered, [url])
  assert.deepEqual(f.paths, [])
  assert.deepEqual(f.protocols, [])
  assert.equal(f.calls.includes('activate'), false)
})

test('the private open-url proof admits only the exact fixture through its own app listener', async () => {
  const fixture = LAUNCHER_COLD_COMMAND_LINK_FIXTURE, f = ingress(undefined, undefined, fixture)
  Object.assign(f.context, { process: { argv: ['Electron', fixture.url] }, userRaycastLinksReady: false })
  const source = '(async () => {\n' + commandLinkMainBinding('captureUserRaycastDeepLinks') + '\n' + commandLinkBootstrapSection('startup') + '\n})()'
  await runInNewContext(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, f.context)
  f.callback('second-instance')({}, ['Electron', fixture.url, '/foreign-vault'], '/', { tockTeamCommandUrls: [fixture.url] })
  let prevented = 0
  const onUrl = f.callback('open-url'), event = { preventDefault: () => { prevented++ } }
  for (const url of [fixture.url.replace('/target?', '/show?'), 'tocktutor://open?vault=Notes', fixture.url]) onUrl(event, url)
  f.callback('open-file')(event, '/foreign-vault')
  assert.equal(prevented, 4)
  assert.deepEqual(f.offered, [fixture.url])
  assert.deepEqual(f.paths, []); assert.deepEqual(f.protocols, [])
  assert.equal(f.calls.includes('activate'), false)
})

test('single-instance data and macOS registration preserve both owned schemes without claiming Raycast', () => {
  const url = 'tockteam://extensions/Studio/tools/run', received: unknown[] = []
  const lock = ts.transpileModule(commandLinkBootstrapSection('lock'), { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  runInNewContext(lock, { app: { requestSingleInstanceLock: (value: unknown) => { received.push(value) } }, process: { argv: ['Electron', url] }, parseSingleInstanceProtocolUrls, userRaycastDeepLinkArguments })
  assert.equal(JSON.stringify((received[0] as { tockTeamCommandUrls: string[] }).tockTeamCommandUrls), JSON.stringify([url]))
  for (const platform of ['darwin', 'linux']) for (const packaged of [false, true]) for (const proof of [false, true]) {
    const schemes: string[] = []
    const code = ts.transpileModule(commandLinkBootstrapSection('registration'), { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
    runInNewContext(code, { app: { isPackaged: packaged, setAsDefaultProtocolClient: (scheme: string) => { schemes.push(scheme) } }, launcherPackagedSmokeEnabled: false, launcherProofMode: { installedFirstUse: proof }, process: { platform } })
    assert.equal(schemes.includes('tockteam'), platform === 'darwin' && packaged && !proof)
    assert.equal(schemes.includes('tocktutor'), packaged && !proof)
    assert.equal(schemes.some(scheme => scheme === 'raycast' || scheme === 'com.raycast'), false)
  }
  const metadata = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.deepEqual(metadata.build.mac.protocols.flatMap((entry: { schemes: string[] }) => entry.schemes), ['tocktutor', 'tockteam'])
})

test('isolated packaged smoke launches preserve the existing protocol handlers', () => {
  const code = ts.transpileModule(commandLinkBootstrapSection('registration'), { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  const registered = (smoke: boolean, userDataDir: string) => {
    const schemes: string[] = []
    const app = {
      isPackaged: true,
      commandLine: { getSwitchValue: (name: string) => name === 'user-data-dir' ? userDataDir : '' },
      setAsDefaultProtocolClient: (scheme: string) => schemes.push(scheme),
    }
    runInNewContext(code, { app, launcherPackagedSmokeEnabled: smoke, launcherProofMode: { installedFirstUse: false }, process: { platform: 'darwin' } })
    return schemes
  }
  assert.deepEqual(registered(true, '/private/tmp/tockteam-smoke-profile'), [])
  assert.deepEqual(registered(false, '/private/tmp/tockteam-smoke-profile'), ['tocktutor', 'tockteam'])
  assert.deepEqual(registered(true, ''), ['tocktutor', 'tockteam'])
})

test('shutdown consumes new owned URLs without queueing, activating, or dispatching them', () => {
  const f = ingress(); f.context.quitting = true
  f.callback('open-url')({ preventDefault() {} }, 'tockteam:unknown')
  f.callback('second-instance')({}, ['Electron', 'tockteam:unknown'], '/', undefined)
  assert.deepEqual(f.offered, []); assert.deepEqual(f.paths, []); assert.deepEqual(f.protocols, [])
  assert.equal(f.calls.includes('activate'), false)
})

test('clearing the captured launcher cancels pending links before draining its existing command owner', async () => {
  const window = { webContents: { id: 71 } }, calls: string[] = []
  const context = { userRaycastLinkWindow: window as typeof window | undefined, userRaycastLinks: { cancel: () => { calls.push('cancel') } },
    trustedRaycastOrigin: { clear() {} }, userRaycastApplications: { clear() {} }, userRaycastSelections: { clear() {} }, trustedRaycastFirstUse: undefined, trustedRaycast: undefined,
    commandShortcutRecording: undefined, commandShortcutIntents: undefined,
    launcherResultImages: { clearOwner: ({ webContentsId }: { webContentsId: number }) => { calls.push('clear-images:' + webContentsId) } },
    userRaycast: { closeOwner: async ({ webContentsId }: { webContentsId: number }) => { calls.push('close-owner:' + webContentsId) } },
    userRaycastSelection: { dismissPreferences() {}, closePreferences: async () => {} },
    invalidateAllLauncherProviders() {}, launcherOwnerGeneration: 4, launcherOwnerReady: Promise.resolve(),
    waitForLauncherProvidersIdle: async () => {}, quitting: false, rescan: async () => {}, appendLog: () => assert.fail('Fake owner cleanup must succeed'),
  }
  const code = ts.transpileModule('(' + commandLinkMainBinding('onWindowCleared') + ')', { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  const clear = runInNewContext(code, context) as (window: { webContents: { id: number } }, webContentsId: number) => void
  clear(window, 71); await context.launcherOwnerReady
  assert.deepEqual(calls, ['cancel', 'clear-images:71', 'close-owner:71']); assert.equal(context.userRaycastLinkWindow, undefined)
  assert.equal(context.launcherOwnerGeneration, 5)
  clear({ webContents: { id: 72 } }, 72); await context.launcherOwnerReady
  assert.deepEqual(calls, ['cancel', 'clear-images:71', 'close-owner:71', 'clear-images:72', 'close-owner:72'])
})

test('secure quit aborts the link buffer before waiting for existing workflow and child cleanup', async () => {
  const workflow = Promise.withResolvers<void>(), calls: string[] = []
  const context = { secureTeardownExitCode: 0, secureTeardownPromise: undefined, secureTeardownReady: false, process: {}, quitting: false, userRaycastLinksReady: true,
    userRaycastLinks: { cancel: () => { calls.push('cancel') } }, invalidateAllLauncherProviders() {},
    launcherWorkflow: { waitForIdle: () => workflow.promise }, runtimeStartGate: { close() {} }, launcherLifecycle: undefined,
    launcherController: { dispose: () => { calls.push('dispose') } }, launcherIpcDisposer: undefined, workbenchLauncherIpcDisposer: undefined,
    launcherUpdater: undefined, closeLauncherSettingsOperations: async () => {}, launcherCoreFlush: async () => { calls.push('close-children') },
    launcherClipboardCleanup: undefined, launcherCustomBrowser: undefined, launcherPersistence: undefined, stopRuntimeAndChannels: async () => {}, stopPreviewSurface: async () => {},
    marketplaceAgentGateway: undefined, logStream: undefined, appendLog: () => assert.fail('Fake teardown must succeed'),
    app: { quit: () => { calls.push('quit') }, exit: () => assert.fail('Fake teardown must succeed') },
  }
  const code = ts.transpileModule(commandLinkMainBinding('requestSecureQuit') + '\nrequestSecureQuit', { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  const quit = runInNewContext(code, context) as (reason: string) => Promise<void>
  const pending = quit('native-quit')
  try {
    assert.equal(context.quitting, true); assert.equal(context.userRaycastLinksReady, false)
    assert.deepEqual(calls, ['cancel'])
    workflow.resolve(); await pending
    assert.deepEqual(calls, ['cancel', 'dispose', 'close-children', 'quit'])
  } finally { workflow.resolve(); await pending }
})

test('a command-only second instance avoids opening the workbench and never turns unknown own routes into workspace paths', () => {
  const f = ingress(), callback = f.callback('second-instance')
  callback({}, ['Electron', 'tockteam://extensions/Studio/tools/run?launchType=background', 'tockteam:unknown'], '/ignored', undefined)
  assert.deepEqual(f.offered, ['tockteam://extensions/Studio/tools/run?launchType=background', 'tockteam:unknown'])
  assert.deepEqual(f.paths, []); assert.deepEqual(f.protocols, []); assert.equal(f.calls.includes('activate'), false)
  assert.equal(f.calls.includes('flush'), true)
})

test('command-link failures show one bounded generic owned message and obey shutdown or abort', async () => {
  const calls: unknown[][] = [], parent = { isDestroyed: () => false }
  const context = { quitting: false, trustedRaycastDenyEffectsProofEnabled: false, app: { isReady: () => true }, mainWindow: parent,
    showDesktopMessageBox: async (...args: unknown[]) => { calls.push(args); return { response: 0 } },
  }
  const code = ts.transpileModule(commandLinkMainBinding('showUserRaycastDeepLinkFailure') + '\nshowUserRaycastDeepLinkFailure', { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  const fail = runInNewContext(code, context) as (signal: AbortSignal) => Promise<void>
  const controller = new AbortController()
  await fail(controller.signal)
  assert.equal(calls.length, 1); assert.equal(calls[0]?.[0], parent)
  const options = calls[0]?.[1] as Record<string, unknown>
  assert.equal(options.signal, controller.signal)
  assert.equal(JSON.stringify(options).length < 700, true)
  assert.equal(JSON.stringify(options.buttons), JSON.stringify(['OK']))
  assert.match(String(options.message), /command link/i)
  controller.abort(); await fail(controller.signal)
  context.quitting = true; await fail(new AbortController().signal)
  assert.equal(calls.length, 1)
})

test('background link failures use only a generic silent notification and never raise a window', async () => {
  const notices: Record<string, unknown>[] = [], calls: string[] = []
  class FakeNotification {
    static supported = true
    static isSupported() { return this.supported }
    constructor(options: Record<string, unknown>) { notices.push(options) }
    show() { calls.push('notification') }
  }
  const context = { quitting: false, trustedRaycastDenyEffectsProofEnabled: false, app: { isReady: () => true }, mainWindow: { isDestroyed: () => false },
    Notification: FakeNotification, appendLog: (_kind: string, text: string) => { calls.push('log'); assert.equal(text.includes('private'), false) },
    showDesktopMessageBox: async () => { calls.push('dialog'); return { response: 0 } },
  }
  const code = ts.transpileModule(commandLinkMainBinding('showUserRaycastDeepLinkFailure') + '\nshowUserRaycastDeepLinkFailure', { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  const fail = runInNewContext(code, context) as (signal: AbortSignal, background: boolean) => Promise<void>
  await fail(new AbortController().signal, true)
  assert.deepEqual(calls, ['notification']); assert.equal(notices.length, 1)
  assert.equal(notices[0]?.silent, true); assert.equal(JSON.stringify(notices[0]).length < 700, true)
  FakeNotification.supported = false; await fail(new AbortController().signal, true)
  assert.deepEqual(calls, ['notification', 'log'])
  const cancelled = new AbortController(); cancelled.abort(); await fail(cancelled.signal, true)
  assert.equal(notices.length, 1)
})
