import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
import { createUserRaycastDesktopWindowCloser } from '../src/user-raycast-desktop-window.ts'
// @ts-expect-error First-party argument proof helper extracts unchanged Main expressions.
import { argumentMainBindings } from '../scripts/user-raycast-argument-proof.mjs'

const evaluate = (text: string, context: object) => runInNewContext(ts.transpileModule(`(${text})`, {
  compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS },
}).outputText, Object.assign(context, { Error, Number, Object, Promise }))

class FakeContents extends EventEmitter {
  readonly id: number
  dead = false
  mainFrame: object = {}
  url = 'file:///launcher/index.html'
  constructor(id: number) { super(); this.id = id }
  getURL() { return this.url }
  isDestroyed() { return this.dead }
}

class FakeWindow extends EventEmitter {
  destroyed = false
  visible = true
  hideCount = 0
  readonly webContents: FakeContents
  constructor(id: number) { super(); this.webContents = new FakeContents(id) }
  isDestroyed() { return this.destroyed }
  hide() { this.hideCount++; this.visible = false }
  isVisible() { return this.visible }
  close() { this.destroyed = true; this.webContents.dead = true; this.emit('closed'); this.webContents.emit('destroyed') }
}

function mainContext() {
  const window = new FakeWindow(41), foreign = new FakeWindow(42)
  let windows: FakeWindow[] = [window, foreign], selected: FakeWindow = window, held = false, noOpHide = false
  const roles = new Map<object, string>([[window, 'launcher'], [foreign, 'utility']])
  const controller = {
    canHideForOwner: (id: number) => !held && selected.webContents.id === id && !selected.isDestroyed(),
    hideForOwner: (id: number) => {
      if (held || selected.webContents.id !== id || selected.isDestroyed()) throw Error('Launcher window owner is unavailable or held')
      if (!noOpHide) selected.hide()
      if (selected.isVisible()) throw Error('Launcher window could not be hidden')
    },
  }
  class BrowserWindow { static getAllWindows() { return windows } }
  const context: Record<string, unknown> = {
    BrowserWindow,
    launcherWindowRegistry: { roleOf: (candidate: object) => roles.get(candidate) },
    launcherController: controller,
    createUserRaycastDesktopWindowCloser,
    launcherProofMode: {},
    quitting: false,
    trustedRaycastDenyEffectsProofEnabled: false,
    userRaycastSourceBusy: false,
    userRaycastSelection: { busy: false, preferencesOpen: false },
  }
  return {
    context, window, foreign, roles, controller,
    get windows() { return windows }, setWindows(value: FakeWindow[]) { windows = value },
    setSelected(value: FakeWindow) { selected = value }, setHeld(value: boolean) { held = value }, setNoOpHide(value: boolean) { noOpHide = value },
    setQuitting(value: boolean) { context.quitting = value }, setDenied(value: boolean) { context.trustedRaycastDenyEffectsProofEnabled = value },
  }
}

function extractCloser(f: ReturnType<typeof mainContext>) {
  let captured: Record<string, unknown> | undefined
  f.context.createUserRaycastDesktopWindowCloser = (options: Record<string, unknown>) => {
    captured = options
    return createUserRaycastDesktopWindowCloser(options as Parameters<typeof createUserRaycastDesktopWindowCloser>[0])
  }
  const closer = evaluate(argumentMainBindings({ windowCloser: true }).windowCloserSetup, f.context) as (...args: any[]) => Promise<void>
  return { closer, get captureOptions() { return captured } }
}

const closeOptions = Object.freeze({ clearRootSearch: true, popToRootType: 'default' as const })
function origin(mode: 'view' | 'no-view' | 'menu-bar' = 'view', launchType: 'userInitiated' | 'background' = 'userInitiated') {
  return { extensionId: 'sample-extension', command: 'run', digest: 'a'.repeat(64), sessionId: 'session-one', mode, launchType }
}

function invoke(closer: (...args: any[]) => Promise<void>, _f: ReturnType<typeof mainContext>, value: {
  owner?: { webContentsId: number }; from?: ReturnType<typeof origin>; current?: () => boolean; signal?: AbortSignal; apply?: () => Promise<void>;
} = {}) {
  return closer(value.owner ?? { webContentsId: 41 }, value.from ?? origin(), closeOptions, value.current ?? (() => true), value.signal ?? new AbortController().signal, value.apply ?? (() => Promise.resolve()))
}

test('Main wires closeMainWindow into the actual command owner', () => {
  let captured: Record<string, unknown> | undefined
  class FakeCommandOwner { constructor(options: Record<string, unknown>) { captured = options } }
  const owner = argumentMainBindings({ commandOwner: true }).owner
  evaluate(owner, { UserRaycastCommandOwner: FakeCommandOwner })
  assert.equal(typeof captured?.closeMainWindow, 'function', 'the Main Host supplies the command-owned window closer')
})

test('Main captures only its exact live launcher document and rejects blocked or non-launcher owners', () => {
  const f = mainContext(), captured = extractCloser(f).captureOptions as { captureOwner: (owner: { webContentsId: number }) => any }
  const capture = captured.captureOwner
  const owner = capture!({ webContentsId: 41 })
  assert.equal(owner.current(), true)
  assert.equal(owner.canHide(), true)

  for (const invalid of [0, -1, 0.5, Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => capture!({ webContentsId: invalid }), /owner|unavailable|invalid/i)
  assert.throws(() => capture!({ webContentsId: 42 }), /owner|unavailable/i, 'utility windows cannot be captured')

  f.setQuitting(true); assert.equal(owner.current(), false); f.setQuitting(false)
  f.setDenied(true); assert.equal(owner.current(), false); f.setDenied(false)
  f.context.userRaycastSourceBusy = true; assert.equal(owner.current(), false); f.context.userRaycastSourceBusy = false
  ;(f.context.userRaycastSelection as { busy: boolean }).busy = true; assert.equal(owner.current(), false)
  ;(f.context.userRaycastSelection as { busy: boolean }).busy = false
  ;(f.context.userRaycastSelection as { preferencesOpen: boolean }).preferencesOpen = true; assert.equal(owner.current(), false)
  ;(f.context.userRaycastSelection as { preferencesOpen: boolean }).preferencesOpen = false

  const frame = f.window.webContents.mainFrame
  f.window.webContents.mainFrame = {}
  assert.equal(owner.current(), false, 'a replacement frame is stale even when its URL is unchanged')
  f.window.webContents.mainFrame = frame
  f.window.webContents.url = 'file:///launcher/replaced.html'
  assert.equal(owner.current(), false)
  f.window.webContents.url = 'file:///launcher/index.html'
  f.roles.set(f.window, 'workspace')
  assert.equal(owner.current(), false)
})

test('Main watches the captured document and cleans exact listeners after navigation or partial registration failure', () => {
  const f = mainContext(), captured = extractCloser(f).captureOptions as { captureOwner: (owner: { webContentsId: number }) => any }
  const capture = captured.captureOwner
  const owner = capture!({ webContentsId: 41 }), invalidations: number[] = []
  const dispose = owner.watch(() => invalidations.push(1))
  f.window.webContents.emit('did-start-navigation', { isMainFrame: false }, 'file:///other-frame')
  assert.equal(owner.current(), true); assert.equal(invalidations.length, 0)
  f.window.webContents.emit('did-start-navigation', { isMainFrame: true }, 'file:///other.html')
  assert.equal(owner.current(), false); assert.equal(invalidations.length, 1)
  dispose()
  for (const [target, event] of [[f.window, 'closed'], [f.window.webContents, 'did-start-navigation'], [f.window.webContents, 'render-process-gone'], [f.window.webContents, 'destroyed']] as const) {
    assert.equal(target.listenerCount(event), 0, `${event} listener is removed`)
  }

  const originalContentsOn = f.window.webContents.on.bind(f.window.webContents), originalWindowOn = f.window.on.bind(f.window)
  let registrations = 0
  f.window.webContents.on = ((event: string, listener: (...args: any[]) => void) => {
    if (++registrations === 3) throw Error('Fixture listener registration failure')
    return originalContentsOn(event, listener)
  }) as typeof f.window.webContents.on
  f.window.on = ((event: string, listener: (...args: any[]) => void) => {
    if (++registrations === 3) throw Error('Fixture listener registration failure')
    return originalWindowOn(event, listener)
  }) as typeof f.window.on
  const partial = capture!({ webContentsId: 41 })
  assert.throws(() => partial.watch(() => {}), /registration failure/u)
  for (const event of ['did-start-navigation', 'render-process-gone', 'destroyed']) assert.equal(f.window.webContents.listenerCount(event), 0, `${event} partial listener is rolled back`)
  assert.equal(f.window.listenerCount('closed'), 0, 'the partial closed listener is rolled back')
})

test('the real Main closer awaits applied UI, then hides only the captured launcher', async () => {
  const f = mainContext(), { closer } = extractCloser(f), apply = Promise.withResolvers<void>(), order: string[] = []
  const promise = invoke(closer, f, { from: origin('no-view'), apply: () => { order.push('apply'); return apply.promise } })
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.deepEqual(order, ['apply'])
  assert.equal(f.window.hideCount, 0)
  assert.equal(f.window.isVisible(), true)
  apply.resolve()
  await promise
  assert.equal(f.window.isVisible(), false)
  assert.equal(f.window.hideCount, 1)
})

test('inactive Main closes only the exact owned window proof command', async () => {
  const f = mainContext(), { closer } = extractCloser(f)
  f.setDenied(true)
  const from = origin()
  f.context.launcherProofMode = { ownedWindowClose: {
    extensionId: from.extensionId, command: from.command, digest: from.digest,
  } }
  let applied = 0
  const apply = async () => { applied++ }
  for (const other of [
    { ...from, extensionId: 'other-extension' }, { ...from, command: 'other-command' },
    { ...from, digest: 'b'.repeat(64) }, origin('no-view'), origin('menu-bar'), origin('view', 'background'),
  ]) {
    await assert.rejects(invoke(closer, f, { from: other, apply }), /unavailable|unsupported/u)
  }
  await assert.rejects(invoke(closer, f, { owner: { webContentsId: 42 }, from, apply }), /unavailable/u)
  assert.equal(applied, 0)
  assert.equal(f.window.isVisible(), true)

  await invoke(closer, f, { from, apply })
  assert.equal(applied, 1)
  assert.equal(f.window.isVisible(), false)
  assert.equal(f.window.hideCount, 1)
  assert.equal(f.foreign.hideCount, 0)
})

test('Main closer refuses held, replaced, stale, menu, and background owners without hiding another window', async () => {
  const held = mainContext(), heldCloser = extractCloser(held).closer
  held.setHeld(true)
  let heldApply = 0
  await assert.rejects(invoke(heldCloser, held, { apply: async () => { heldApply++ } }), /held|unavailable/u)
  assert.equal(heldApply, 0); assert.equal(held.window.hideCount, 0)

  const replacement = mainContext(), replacementCloser = extractCloser(replacement).closer, pending = Promise.withResolvers<void>()
  const replacing = invoke(replacementCloser, replacement, { apply: () => pending.promise })
  await new Promise<void>(resolve => setImmediate(resolve))
  const newer = new FakeWindow(43)
  replacement.roles.set(newer, 'launcher'); replacement.setWindows([newer]); replacement.setSelected(newer)
  pending.resolve()
  await assert.rejects(replacing, /held|unavailable|owner|changed/u)
  assert.equal(replacement.window.hideCount, 0); assert.equal(newer.hideCount, 0)

  const noOp = mainContext(), noOpCloser = extractCloser(noOp).closer
  noOp.setNoOpHide(true)
  await assert.rejects(invoke(noOpCloser, noOp), /hidden|hide|visible/u)
  assert.equal(noOp.window.isVisible(), true); assert.equal(noOp.window.hideCount, 0)

  const denied = mainContext(), deniedCloser = extractCloser(denied).closer
  for (const from of [origin('menu-bar'), origin('view', 'background')]) {
    await assert.rejects(invoke(deniedCloser, denied, { from }), /unsupported|background|mode/u)
    assert.equal(denied.window.hideCount, 0)
  }
  await assert.rejects(invoke(deniedCloser, denied, { owner: { webContentsId: -1 } }), /invalid|owner/u)
  assert.equal(denied.window.hideCount, 0)
})

