import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import { test } from 'node:test'
import type { UserRaycastApplicationLookup } from '../src/user-raycast-contract.ts'
import { readUserRaycastClipboard, type UserRaycastClipboardRequest } from '../src/user-raycast-clipboard.ts'
import { createUserRaycastApplicationReader } from '../src/user-raycast-applications.ts'
import { LAUNCHER_OWNED_FINDER_ARTWORK_FIXTURE } from '../src/launcher-proof-mode.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'

function mainFactory(name = 'applicationLookupForSession'): string {
  const source = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  const factories: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && node.expression.getText(source) === 'UserRaycastManager') {
      const options = node.arguments?.[0]
      if (options && ts.isObjectLiteralExpression(options)) for (const property of options.properties) {
        if (ts.isPropertyAssignment(property) && property.name.getText(source) === name) factories.push(property.initializer.getText(source))
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  assert.equal(factories.length, 1, `Desktop must bind one finite ${name} reader`)
  return ts.transpileModule(`(command => (${factories[0]}))`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
}

test('Main Finder icon reads use the existing live-owner application binding', async () => {
  let destroyed = false, contentsDestroyed = false, windowId = 31, current = true, calls = 0
  let release: (() => void) | undefined, entered: (() => void) | undefined
  const reader = createUserRaycastApplicationReader({ helperPath: '/fixture/application-helper', roots: () => [], platform: 'darwin', query: async request => {
    calls++; assert.deepEqual(request, { kind: 'file-icon', path: '/fixture/Private App.app' })
    if (entered) { const started = entered; entered = undefined; await new Promise<void>(resolve => { release = resolve; started() }) }
    return { source: fileIconPNG }
  } })
  const context = {
    quitting: false, trustedRaycastDenyEffectsProofEnabled: false, userRaycastApplications: reader,
    launcherProofMode: {},
    BrowserWindow: { getAllWindows: () => [{ isDestroyed: () => destroyed, webContents: { id: windowId, isDestroyed: () => contentsDestroyed } }] },
  }
  type Owner = { webContentsId: number }
  type Provider = (owner: Owner, request: UserRaycastApplicationLookup, current: () => boolean, signal: AbortSignal) => Promise<unknown>
  const bind = runInNewContext(mainFactory(), context)
  const factory = bind(Object.freeze({ mode: 'view' })) as (owner: Owner, mode: 'view' | 'menu-bar') => Provider
  const owner = { webContentsId: 31 }, read = factory(owner, 'view'), request = { kind: 'file-icon' as const, path: '/fixture/Private App.app' }
  const invoke = (actualOwner = owner, signal = new AbortController().signal) => read(actualOwner, request, () => current, signal)
  try {
    context.trustedRaycastDenyEffectsProofEnabled = true; await assert.rejects(invoke(), /current/u); context.trustedRaycastDenyEffectsProofEnabled = false
    context.quitting = true; await assert.rejects(invoke(), /current/u); context.quitting = false
    destroyed = true; await assert.rejects(invoke(), /current/u); destroyed = false
    contentsDestroyed = true; await assert.rejects(invoke(), /current/u); contentsDestroyed = false
    windowId = 99; await assert.rejects(invoke(), /current/u); windowId = 31
    current = false; await assert.rejects(invoke(), /current/u); current = true
    await assert.rejects(invoke({ webContentsId: 99 }), /current/u)
    const aborted = new AbortController(); aborted.abort(); await assert.rejects(invoke(owner, aborted.signal), /current/u)
    assert.equal(calls, 0, 'Denied owners never reach the native helper adapter')
    assert.equal(await invoke(), fileIconPNG); assert.equal(calls, 1)
    destroyed = true
    const menuFactory = bind(Object.freeze({ mode: 'menu-bar' })) as typeof factory
    assert.equal(await menuFactory(owner, 'menu-bar')(owner, request, () => true, new AbortController().signal), fileIconPNG)
    await assert.rejects(invoke(), /current/u); assert.equal(calls, 2)
    destroyed = false
    for (const retire of ['window', 'quit'] as const) {
      const started = new Promise<void>(resolve => { entered = resolve })
      const pending = invoke()
      await started
      if (retire === 'window') contentsDestroyed = true
      else context.quitting = true
      release!(); release = undefined
      await assert.rejects(pending, /current/u)
      contentsDestroyed = false; context.quitting = false
    }
    assert.equal(calls, 4)
  } finally { release?.(); await reader.close() }
})

test('Main binds inactive Finder artwork to the current Launcher owner and fixture', async () => {
  const fixture = LAUNCHER_OWNED_FINDER_ARTWORK_FIXTURE
  const owner = { webContentsId: 31 }, assets = '/fixture/assets'
  const request = { kind: 'file-icon', path: assets + '/owned-document.txt' } as const
  let role = 'launcher', calls = 0
  const context = {
    quitting: false, trustedRaycastDenyEffectsProofEnabled: true, launcherProofMode: { ownedFinderArtwork: fixture },
    BrowserWindow: { getAllWindows: () => [{ isDestroyed: () => false, webContents: { id: 31, isDestroyed: () => false } }] },
    launcherWindowRegistry: { roleOf: () => role },
    isOwnedFinderArtworkProofLookup: (candidate: unknown, path: unknown, input: unknown) =>
      candidate === fixture && path === assets && input === request,
    userRaycastApplications: { forSession: () => async (_input: unknown, current: () => boolean) => {
      if (!current()) throw Error('Application lookup is unavailable')
      calls++
      return fileIconPNG
    } },
  }
  const bind = runInNewContext(mainFactory(), context)
  const factory = bind({ mode: 'view', launchType: 'userInitiated' })
  const read = factory(owner, 'view', fixture, assets), signal = new AbortController().signal
  await assert.rejects(read(owner, { kind: 'all' }, () => true, signal), /unavailable/u)
  await assert.rejects(read({ webContentsId: 33 }, request, () => true, signal), /unavailable/u)
  await assert.rejects(read(owner, request, () => false, signal), /unavailable/u)
  const cancelled = new AbortController(); cancelled.abort()
  await assert.rejects(read(owner, request, () => true, cancelled.signal), /unavailable/u)
  const sibling = factory(owner, 'view', { ...fixture, command: 'sibling' }, assets)
  await assert.rejects(sibling(owner, request, () => true, signal), /unavailable/u)
  const background = bind({ mode: 'view', launchType: 'background' })(owner, 'view', fixture, assets)
  await assert.rejects(background(owner, request, () => true, signal), /unavailable/u)
  role = 'workbench'
  await assert.rejects(read(owner, request, () => true, signal), /unavailable/u)
  assert.equal(calls, 0)
  role = 'launcher'
  assert.equal(await read(owner, request, () => true, signal), fileIconPNG)
  assert.equal(calls, 1)
})

test('Main binds private clipboard reads to a live owner, the fixed Electron APIs and proof-mode denial', () => {
  let destroyed = false, contentsDestroyed = false, current = true, calls = 0
  const owner = { webContentsId: 31 }, signal = new AbortController().signal
  const context = {
    trustedRaycastDenyEffectsProofEnabled: false, readUserRaycastClipboard,
    userRaycast: { menuActive: true }, // An unrelated menu must not lend its lifetime to this command.
    BrowserWindow: { getAllWindows: () => [{ isDestroyed: () => destroyed, webContents: { id: 31, isDestroyed: () => contentsDestroyed } }] },
    clipboard: {
      availableFormats: () => { calls++; return ['text/plain', 'text/html'] }, readText: () => { calls++; return 'Private Fixture' },
      readHTML: () => { calls++; return '<p>Inert</p>' }, read: (format: string) => { calls++; assert.equal(format, 'public.file-url'); return 'file:///fixture/Private%20Note.md' },
    },
  }
  const factory = runInNewContext(mainFactory('clipboardRead'), context)
  const read = factory(Object.freeze({ mode: 'view' })) as (owner: { webContentsId: number }, request: UserRaycastClipboardRequest, current: () => boolean, signal: AbortSignal) => unknown
  const invoke = (actualOwner = owner, actualSignal = signal) => read(actualOwner, { kind: 'content' }, () => current, actualSignal)
  context.trustedRaycastDenyEffectsProofEnabled = true; assert.throws(invoke, /no longer current/); context.trustedRaycastDenyEffectsProofEnabled = false
  destroyed = true; assert.throws(invoke, /no longer current/); destroyed = false
  contentsDestroyed = true; assert.throws(invoke, /no longer current/); contentsDestroyed = false
  current = false; assert.throws(invoke, /no longer current/); current = true
  assert.throws(() => invoke({ webContentsId: 99 }), /no longer current/)
  const aborted = new AbortController(); aborted.abort(); assert.throws(() => invoke(owner, aborted.signal), /no longer current/)
  assert.equal(calls, 0)
  assert.deepEqual(invoke(), { text: 'Private Fixture', html: '<p>Inert</p>', file: '/fixture/Private Note.md' }); assert.equal(calls, 4)
  destroyed = true; const menu = factory(Object.freeze({ mode: 'menu-bar' })) as typeof read
  assert.throws(invoke, /no longer current/)
  const invokeMenu = () => menu(owner, { kind: 'content' }, () => current, signal)
  assert.deepEqual(invokeMenu(), { text: 'Private Fixture', html: '<p>Inert</p>', file: '/fixture/Private Note.md' })
  context.trustedRaycastDenyEffectsProofEnabled = true; assert.throws(invokeMenu, /no longer current/)
  assert.equal(calls, 8)
})

test('Main binds app reads to the original live window/session and proof-mode denial', async () => {
  let destroyed = false, contentsDestroyed = false, windowId = 31, current = true
  const modes: string[] = [], calls: UserRaycastApplicationLookup[] = []
  const context = {
    quitting: false, trustedRaycastDenyEffectsProofEnabled: false,
    launcherProofMode: {},
    userRaycastApplications: { forSession: (mode: string) => {
      modes.push(mode)
      return async (request: UserRaycastApplicationLookup, isCurrent: () => boolean, signal: AbortSignal) => {
        if (!isCurrent() || signal.aborted) throw Error('Application lookup is unavailable')
        calls.push(request); return []
      }
    } },
    userRaycast: { menuActive: true },
    BrowserWindow: { getAllWindows: () => [{ isDestroyed: () => destroyed, webContents: { id: windowId, isDestroyed: () => contentsDestroyed } }] },
  }
  type Owner = { webContentsId: number }
  type Provider = (owner: Owner, request: UserRaycastApplicationLookup, current: () => boolean, signal: AbortSignal) => Promise<unknown>
  const bind = runInNewContext(mainFactory(), context)
  const factory = bind(Object.freeze({ mode: 'view' })) as (owner: Owner, mode: 'view' | 'no-view' | 'menu-bar') => Provider
  const owner = { webContentsId: 31 }, read = factory(owner, 'view'), request = { kind: 'all' as const }, signal = new AbortController().signal
  const invoke = (actualOwner = owner) => read(actualOwner, request, () => current, signal)
  assert.deepEqual(modes, ['view'])
  context.trustedRaycastDenyEffectsProofEnabled = true; await assert.rejects(invoke(), /unavailable/); context.trustedRaycastDenyEffectsProofEnabled = false
  destroyed = true; await assert.rejects(invoke(), /unavailable/); destroyed = false
  contentsDestroyed = true; await assert.rejects(invoke(), /unavailable/); contentsDestroyed = false
  windowId = 99; await assert.rejects(invoke(), /unavailable/); windowId = 31
  current = false; await assert.rejects(invoke(), /unavailable/); current = true
  await assert.rejects(invoke({ webContentsId: 99 }), /unavailable/)
  assert.deepEqual(calls, [])
  assert.deepEqual(await invoke(), []); assert.deepEqual(calls, [request])
  destroyed = true
  const menuFactory = bind(Object.freeze({ mode: 'menu-bar' })) as typeof factory
  await menuFactory(owner, 'menu-bar')(owner, request, () => true, signal)
  await assert.rejects(invoke(), /unavailable/); assert.equal(calls.length, 2)
  current = false; await assert.rejects(invoke(), /unavailable/); assert.equal(calls.length, 2)
})

test('Main preference appPicker resolution is tied to the exact live launcher owner', async () => {
  let destroyed = false, contentsDestroyed = false, windowId = 31, current = true, applicationCalls = 0, acceptedReads = 0
  const owner = { webContentsId: 31 }, application = { name: 'Fixture Editor', path: '/Applications/Fixture Editor.app', bundleId: 'test.fixture.editor' }
  const context = {
    quitting: false, trustedRaycastDenyEffectsProofEnabled: false,
    userRaycastApplications: { application: async (path: string, isCurrent: () => boolean, signal: AbortSignal) => {
      applicationCalls++; assert.equal(path, application.path)
      if (!isCurrent() || signal.aborted) throw Error('Application lookup is unavailable')
      acceptedReads++
      return application
    } },
    BrowserWindow: { getAllWindows: () => [{ isDestroyed: () => destroyed, webContents: { id: windowId, isDestroyed: () => contentsDestroyed } }] },
  }
  const bind = runInNewContext(mainFactory('preferenceApplication'), context)
  type Owner = { webContentsId: number }
  const factory = bind(Object.freeze({ mode: 'view' })) as (owner: Owner, path: string, current: () => boolean, signal: AbortSignal) => Promise<unknown>
  const controller = new AbortController(), invoke = (actualOwner = owner, signal = controller.signal) => factory(actualOwner, application.path, () => current, signal)
  context.trustedRaycastDenyEffectsProofEnabled = true; await assert.rejects(invoke(), /unavailable/u); context.trustedRaycastDenyEffectsProofEnabled = false
  context.quitting = true; await assert.rejects(invoke(), /unavailable/u); context.quitting = false
  destroyed = true; await assert.rejects(invoke(), /unavailable/u); destroyed = false
  contentsDestroyed = true; await assert.rejects(invoke(), /unavailable/u); contentsDestroyed = false
  windowId = 99; await assert.rejects(invoke(), /unavailable/u); windowId = 31
  current = false; await assert.rejects(invoke(), /unavailable/u); current = true
  await assert.rejects(invoke({ webContentsId: 99 }), /unavailable/u)
  const aborted = new AbortController(); aborted.abort(); await assert.rejects(invoke(owner, aborted.signal), /unavailable/u)
  assert.equal(acceptedReads, 0, 'Denied/stale owners never pass the live-reader gate')
  assert.deepEqual(await invoke(), application); assert.equal(acceptedReads, 1)
})
