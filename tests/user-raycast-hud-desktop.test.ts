import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
import { createUserRaycastDesktopHud } from '../src/user-raycast-desktop-hud.ts'
import type { UserRaycastHudOwner } from '../src/user-raycast-desktop-hud.ts'
import type { UserRaycastHudPresentation, UserRaycastHudRequest } from '../src/user-raycast-hud-contract.ts'
import { createUserRaycastHudSession } from '../src/user-raycast-hud-session.ts'

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

class FakeContents extends EventEmitter {
  dead = false
  openHandler?: () => { action: 'deny' }
  session = {
    requestHandler: undefined as ((...args: any[]) => void) | undefined,
    checkHandler: undefined as ((...args: any[]) => boolean) | undefined,
    setPermissionRequestHandler: (handler: (...args: any[]) => void) => { this.session.requestHandler = handler },
    setPermissionCheckHandler: (handler: (...args: any[]) => boolean) => { this.session.checkHandler = handler },
  }
  isDestroyed() { return this.dead }
  setWindowOpenHandler(handler: () => { action: 'deny' }) { this.openHandler = handler }
}

class FakeWindow extends EventEmitter {
  readonly options: Record<string, any>
  webContents = new FakeContents()
  dead = false
  visible = false
  destroyedCalls = 0
  failDestroy = 0
  load = deferred<unknown>()
  loadCalls: string[] = []
  showCalls = 0
  ignoredMouseEvents: boolean[] = []
  menuRemoved = false
  constructor(options: Record<string, any>) { super(); this.options = options }
  isDestroyed() { return this.dead }
  isVisible() { return this.visible }
  destroy() {
    this.destroyedCalls++
    if (this.failDestroy > 0) { this.failDestroy--; return }
    this.dead = true
    this.webContents.dead = true
    this.emit('closed')
  }
  showInactive() { this.showCalls++; this.visible = true }
  loadURL(url: string) { this.loadCalls.push(url); return this.load.promise }
  removeMenu() { this.menuRemoved = true }
  setIgnoreMouseEvents(ignore: boolean) { this.ignoredMouseEvents.push(ignore) }
}

const request: UserRaycastHudRequest & { origin: { extensionId: string; sessionId: string; revision: number; requestId: string } } = {
  title: 'Saved to your notes', options: { clearRootSearch: false, popToRootType: 'default' },
  origin: { extensionId: 'extension-a', sessionId: 'session-a', revision: 4, requestId: 'hud-1' },
}
const darkTheme = () => ({ mode: 'dark' as const, skinId: null, revision: 7 })

function fixture(workArea: UserRaycastHudOwner['workArea'] = { x: -200, y: 100, width: 1000, height: 600 }) {
  const ownerCalls: Array<{ owner: { webContentsId: number }; menu: boolean }> = []
  const windows: FakeWindow[] = []
  const owner: UserRaycastHudOwner = {
    current: () => true,
    hide: () => { ownerHides++ },
    workArea,
  }
  let ownerHides = 0
  const hud = createUserRaycastDesktopHud({
    captureOwner: (source, menu) => { ownerCalls.push({ owner: source, menu }); return owner },
    theme: darkTheme,
    createWindow: options => { const window = new FakeWindow(options as Record<string, any>); windows.push(window); return window },
  })
  return { hud, owner, ownerCalls, windows, get ownerHides() { return ownerHides } }
}

function tick() { return new Promise(resolve => setImmediate(resolve)) }
async function waitUntilShown(presentation: UserRaycastHudPresentation) {
  assert.ok(presentation.shown, 'the Desktop presenter returns its loading receipt')
  await presentation.shown
}

test('the internal inactive proof bit reaches owner capture and defaults to false', async t => {
  const received: boolean[] = []
  const hud = createUserRaycastDesktopHud({
    captureOwner: (_owner, _menu, inactive) => {
      received.push(inactive)
      return { current: () => true, hide() {}, workArea: { x: 0, y: 0, width: 1000, height: 600 } }
    },
    theme: darkTheme,
    createWindow: options => new FakeWindow(options as Record<string, any>),
  })
  const allowed = await hud.present({ webContentsId: 21 }, request, () => true, new AbortController().signal, async () => {}, false, true)
  t.after(() => allowed.close())
  assert.deepEqual(received, [true])
  await allowed.close()
  const ordinary = await hud.present({ webContentsId: 21 }, request, () => true, new AbortController().signal, async () => {})
  t.after(() => ordinary.close())
  assert.deepEqual(received, [true, false])
})

test('stale, aborted, and invalid-display owners never create a native HUD window', async () => {
  const f = fixture()
  const stale = new AbortController()
  await assert.rejects(f.hud.present({ webContentsId: 1 }, request, () => false, stale.signal, async () => {}), /no longer current/u)
  const aborted = new AbortController()
  aborted.abort()
  await assert.rejects(f.hud.present({ webContentsId: 2 }, request, () => true, aborted.signal, async () => {}), /no longer current/u)
  const invalid = fixture({ x: 0, y: 0, width: Number.NaN, height: 400 })
  await assert.rejects(invalid.hud.present({ webContentsId: 3 }, request, () => true, new AbortController().signal, async () => {}), /display is unavailable/u)
  assert.equal(f.windows.length, 0)
  assert.equal(invalid.windows.length, 0)
})

test('creates a centered passive dark HUD and waits for load and close-options receipt before hiding its captured owner', async () => {
  const f = fixture()
  const optionsReceipt = deferred<void>()
  const applyCloseOptions = () => { optionsStarted = true; return optionsReceipt.promise }
  let optionsStarted = false
  const presentation = await f.hud.present({ webContentsId: 21 }, request, () => true, new AbortController().signal, applyCloseOptions, true)
  await tick()
  const window = f.windows[0]!
  assert.equal(window.loadCalls.length, 1)
  assert.equal(window.options.x, -20)
  assert.equal(window.options.y, 320)
  assert.equal(window.options.width, 640)
  assert.equal(window.options.height, 160)
  assert.equal(window.options.show, false)
  assert.equal(window.options.focusable, false)
  assert.equal(window.options.frame, false)
  assert.equal(window.options.transparent, true)
  assert.equal(window.options.type, 'panel')
  assert.equal(window.options.alwaysOnTop, true)
  assert.equal(window.options.skipTaskbar, true)
  assert.equal(window.options.resizable, false)
  assert.equal(window.options.minimizable, false)
  assert.equal(window.options.maximizable, false)
  assert.equal(window.options.fullscreenable, false)
  assert.equal(window.options.hasShadow, false)
  assert.deepEqual(window.options.webPreferences, {
    sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true, webviewTag: false,
    javascript: false, spellcheck: false, partition: 'tockteam-user-raycast-hud',
  })
  assert.equal(f.ownerHides, 0)
  assert.equal(window.showCalls, 0)
  assert.equal(optionsStarted, false)
  assert.equal(window.menuRemoved, true)
  assert.deepEqual(window.ignoredMouseEvents, [true])
  assert.deepEqual(f.ownerCalls, [{ owner: { webContentsId: 21 }, menu: true }])
  assert.equal(window.webContents.openHandler?.().action, 'deny')
  assert.equal(window.webContents.session.checkHandler?.({}, 'notifications'), false)
  let permissionGranted: unknown = 'unset'
  window.webContents.session.requestHandler?.({}, 'notifications', (value: unknown) => { permissionGranted = value })
  assert.equal(permissionGranted, false)
  for (const event of ['will-navigate', 'will-redirect', 'will-attach-webview']) {
    let prevented = false
    window.webContents.emit(event, { preventDefault: () => { prevented = true } })
    assert.equal(prevented, true, `${event} must be blocked`)
  }
  const document = decodeURIComponent(window.loadCalls[0]!)
  assert.match(document, /Saved to your notes/u)
  assert.match(document, /--dsw-alias-bg-overlay:#1B1B1B/u)
  assert.match(document, /--dsw-alias-label-primary:#E0E0E0/u)

  // The load promise returned by the window is controlled by its fake; resolving it admits the receipt phase.
  window.load.resolve(undefined)
  await tick()
  assert.equal(optionsStarted, true)
  assert.equal(f.ownerHides, 0)
  assert.equal(window.showCalls, 0)
  optionsReceipt.resolve()
  await waitUntilShown(presentation)
  assert.equal(presentation.readingMs, 2000)
  assert.equal(window.showCalls, 1)
  assert.equal(window.visible, true)
  assert.equal(f.ownerHides, 1)
  await presentation.close()
})

test('aborting during a hung load cancels presentation and explicit cleanup prevents a late show or hide', async () => {
  const f = fixture()
  const controller = new AbortController()
  const presentation = await f.hud.present({ webContentsId: 31 }, request, () => true, controller.signal, async () => {})
  await tick()
  const window = f.windows[0]!
  controller.abort()
  const shown = presentation.shown
  assert.ok(shown)
  await assert.rejects(shown, /no longer current/u)
  assert.equal(window.dead, false, 'abort cancels presentation while the owning session retains cleanup responsibility')
  await presentation.close()
  await presentation.closed
  window.load.resolve(undefined)
  await tick()
  assert.equal(window.dead, true)
  assert.equal(window.showCalls, 0)
  assert.equal(f.ownerHides, 0)
})

test('a stale owner can release a HUD during a hung load without a late show or hide', async () => {
  const f = fixture()
  let current = true
  const presentation = await f.hud.present({ webContentsId: 32 }, request, () => current, new AbortController().signal, async () => {})
  await tick()
  const window = f.windows[0]!
  current = false
  await presentation.close()
  window.load.resolve(undefined)
  await tick()
  assert.equal(window.dead, true)
  assert.equal(window.showCalls, 0)
  assert.equal(f.ownerHides, 0)
})

test('abort of a shown HUD leaves destruction to the owning session and close releases renderer listeners', async () => {
  const f = fixture()
  const controller = new AbortController()
  const presentation = await f.hud.present({ webContentsId: 41 }, request, () => true, controller.signal, async () => {})
  const window = f.windows[0]!
  window.load.resolve(undefined)
  await waitUntilShown(presentation)
  controller.abort()
  assert.equal(window.dead, false)
  await presentation.close()
  await presentation.closed
  assert.equal(window.listenerCount('closed'), 0)
  assert.equal(window.webContents.listenerCount('will-navigate'), 0)
})

test('a replacement waits for confirmed cleanup of the prior HUD before creating its window', async () => {
  const f = fixture()
  const first = await f.hud.present({ webContentsId: 51 }, request, () => true, new AbortController().signal, async () => {})
  const firstWindow = f.windows[0]!
  firstWindow.load.resolve(undefined)
  await waitUntilShown(first)
  const second = await f.hud.present({ webContentsId: 52 }, request, () => true, new AbortController().signal, async () => {})
  assert.equal(firstWindow.dead, true)
  assert.equal(f.windows.length, 2)
  const secondWindow = f.windows[1]!
  secondWindow.load.resolve(undefined)
  await waitUntilShown(second)
  await second.close()
})

test('failed destroy keeps cleanup custody, blocks replacement, and permits explicit retry', async () => {
  const f = fixture()
  const first = await f.hud.present({ webContentsId: 61 }, request, () => true, new AbortController().signal, async () => {})
  const firstWindow = f.windows[0]!
  firstWindow.load.resolve(undefined)
  await waitUntilShown(first)
  firstWindow.failDestroy = 1
  await assert.rejects(Promise.resolve(first.close()), /cleanup could not be confirmed/u)
  assert.equal(firstWindow.dead, false)
  await assert.rejects(f.hud.present({ webContentsId: 62 }, request, () => true, new AbortController().signal, async () => {}), /cleanup must be retried/u)
  assert.equal(f.windows.length, 1)
  await first.close()
  assert.equal(firstWindow.dead, true)
  const replacement = await f.hud.present({ webContentsId: 63 }, request, () => true, new AbortController().signal, async () => {})
  assert.equal(f.windows.length, 2)
  f.windows[1]!.load.resolve(undefined)
  await waitUntilShown(replacement)
  await replacement.close()
})

test('concurrent close calls share one native cleanup attempt', async () => {
  const f = fixture()
  const presentation = await f.hud.present({ webContentsId: 71 }, request, () => true, new AbortController().signal, async () => {})
  const window = f.windows[0]!
  window.load.resolve(undefined)
  await waitUntilShown(presentation)
  const firstClose = presentation.close()
  const secondClose = presentation.close()
  assert.strictEqual(firstClose, secondClose)
  await Promise.all([firstClose, secondClose])
  assert.equal(window.destroyedCalls, 1)
})

test('captures the requested menu owner for each presentation instead of borrowing another owner', async () => {
  const f = fixture()
  const ownerA = { webContentsId: 81 }
  const ownerB = { webContentsId: 82 }
  const first = await f.hud.present(ownerA, request, () => true, new AbortController().signal, async () => {}, false)
  f.windows[0]!.load.resolve(undefined)
  await waitUntilShown(first)
  const second = await f.hud.present(ownerB, request, () => true, new AbortController().signal, async () => {}, true)
  assert.deepEqual(f.ownerCalls, [{ owner: ownerA, menu: false }, { owner: ownerB, menu: true }])
  f.windows[1]!.load.resolve(undefined)
  await waitUntilShown(second)
  await second.close()
})

test('an unsolicited native window close rejects the owning SDK wait before its activity can retire', async () => {
  const f = fixture(), frames: object[] = [], errors: unknown[] = []
  let current = true, ends = 0
  const session = createUserRaycastHudSession({ extensionId: 'extension-a', sessionId: 'session-a', owner: { webContentsId: 81 }, revision: () => 4,
    current: () => current, visible: () => true, present: f.hud.present,
    send: frame => frames.push(frame), emit: () => {}, begin: () => {}, end: () => { ends++; current = false }, onError: error => errors.push(error),
  })
  try {
    session.receive({ type: 'hud-presentation', extensionId: 'extension-a', sessionId: 'session-a', revision: 4, requestId: 'hud-1', request: { title: 'Loading', options: { clearRootSearch: false, popToRootType: 'default' } } })
    await tick()
    const window = f.windows[0]!
    window.destroy(); await tick()
    assert.equal((frames[0] as { succeeded?: boolean } | undefined)?.succeeded, false)
    assert.equal(ends, 1); assert.equal(session.busy, false); assert.equal(window.destroyedCalls, 1)
    assert.equal(window.showCalls, 0); assert.equal(f.ownerHides, 0); assert.deepEqual(errors, [])
  } finally { await session.close() }
})
