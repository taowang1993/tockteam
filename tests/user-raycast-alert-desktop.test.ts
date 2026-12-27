import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
import { USER_RAYCAST_ALERT_CHOICE_CHANNEL } from '../src/user-raycast-alert-choice.ts'
import { createUserRaycastDesktopAlerts } from '../src/user-raycast-desktop-alert.ts'
import type { UserRaycastAlertDesktopOwner, UserRaycastAlertWindow } from '../src/user-raycast-desktop-alert.ts'
import type { UserRaycastAlertOrigin, UserRaycastAlertPresentation } from '../src/user-raycast-alert-presentation.ts'
import type { UserRaycastAlertRequest } from '../src/user-raycast-alert-contract.ts'
import type { LauncherThemeProjection } from '../src/launcher-theme.ts'

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

class FakeContents extends EventEmitter {
  dead = false
  url = ''
  loadCalls: string[] = []
  mainFrame: { url: string } = { url: 'about:blank' }
  reportedURL?: string
  windowOpenHandler?: () => { action: 'deny' }
  session = {
    setPermissionRequestHandler: (_handler: (...args: any[]) => void) => {},
    setPermissionCheckHandler: (_handler: (...args: any[]) => boolean) => {},
  }
  isDestroyed() { return this.dead }
  getURL() { return this.reportedURL ?? this.url }
  setWindowOpenHandler(handler: () => { action: 'deny' }) { this.windowOpenHandler = handler }
}

class FakeWindow extends EventEmitter {
  readonly webContents = new FakeContents()
  readonly load = deferred<unknown>()
  options: Record<string, unknown>
  url = ''
  loadCalls: string[] = []
  dead = false
  visible = false
  destroyedCalls = 0
  failDestroy = 0
  showCalls = 0
  inactiveShowCalls = 0
  focusCalls = 0
  sheetInset = 0
  sizeChanges: number[][] = []
  removedMenu = false
  constructor(options: Record<string, unknown>) { super(); this.options = options }
  isDestroyed() { return this.dead }
  isVisible() { return this.visible }
  loadURL(url: string) { this.url = url; this.loadCalls.push(url); this.webContents.url = url; this.webContents.mainFrame = { url }; return this.load.promise }
  show() { this.visible = true; this.showCalls++ }
  getContentSize() {
    return this.sizeChanges.at(-1) ?? [Number(this.options.width), Number(this.options.height) - (this.visible ? this.sheetInset : 0)]
  }
  setContentSize(width: number, height: number) { this.sizeChanges.push([width, height]) }
  showInactive() { this.visible = true; this.inactiveShowCalls++ }
  focus() { this.focusCalls++ }
  removeMenu() { this.removedMenu = true }
  destroy() {
    this.destroyedCalls++
    if (this.failDestroy > 0) { this.failDestroy--; return }
    this.dead = true; this.visible = false; this.webContents.dead = true
    this.webContents.emit('destroyed')
    this.emit('closed')
  }
}

const origin: UserRaycastAlertOrigin = {
  extensionId: 'extension-a', command: 'review', digest: 'a'.repeat(64), sessionId: 'session-a', revision: 4, requestId: 'alert-1',
}
const request: UserRaycastAlertRequest & { origin: UserRaycastAlertOrigin } = {
  title: 'Confirm This Action?', message: 'The action will change your workspace.', rememberUserChoice: true,
  primaryAction: { title: 'Continue', style: 'default' }, dismissAction: { title: 'Cancel', style: 'cancel' }, origin,
}
const theme = () => ({ mode: 'dark' as const, skinId: null, revision: 2 })

function fixture(watchFailure = false, selectedTheme: () => LauncherThemeProjection = theme, area = { width: 1000, height: 700 }) {
  const windows: FakeWindow[] = []
  const launcherParent = new FakeWindow({ role: 'launcher' })
  const owners: Array<{ owner: unknown; menu: boolean }> = []
  let retained = 0, released = 0
  const watched: Array<() => void> = []
  const alert = createUserRaycastDesktopAlerts({
    preloadPath: '/tmp/tockteam-alert-preload.js', theme: selectedTheme,
    createWindow: options => { const window = new FakeWindow(options as Record<string, unknown>); windows.push(window); return window as unknown as UserRaycastAlertWindow },
    captureOwner: (owner, menu) => {
      owners.push({ owner, menu })
      return {
        ...(!menu ? { parent: launcherParent as unknown as NonNullable<UserRaycastAlertDesktopOwner['parent']> } : {}),
        current: () => true,
        workArea: { x: -120, y: 40, ...area },
        retain: () => { retained++; let done = false; return () => { if (!done) { released++; done = true } } },
        watch: (invalidate: () => void) => { if (watchFailure) throw Error('Owner observation failed'); watched.push(invalidate); return () => {} },
      } as UserRaycastAlertDesktopOwner
    },
  })
  return { alert, windows, launcherParent, owners, watched, get retained() { return retained }, get released() { return released } }
}

const tick = () => new Promise(resolve => setImmediate(resolve))
async function presentation(f: ReturnType<typeof fixture>, owner = { webContentsId: 11 }, menu = false): Promise<UserRaycastAlertPresentation> {
  return f.alert.present(owner, request, () => true, new AbortController().signal, menu)
}
async function loaded(window: FakeWindow) {
  window.load.resolve(undefined)
  await tick(); await tick()
}
function answer(window: FakeWindow, value: unknown, frame = window.webContents.mainFrame, url = window.webContents.getURL(), channel = USER_RAYCAST_ALERT_CHOICE_CHANNEL) {
  window.webContents.reportedURL = url
  window.webContents.emit('ipc-message', { senderFrame: frame }, channel, value)
  delete window.webContents.reportedURL
}

test('a parented confirmation preserves its display-bounded content size when attached as a sheet', async () => {
  for (const [width, height, inset] of [[520, 420, 32], [390, 365, 32], [520, 420, 0]] as const) {
    const f = fixture(false, theme, { width, height })
    const handle = await presentation(f), window = f.windows[0]!
    try {
      window.sheetInset = inset
      assert.deepEqual(window.getContentSize(), [width, height])
      await loaded(window)
      assert.equal(window.visible, true)
      assert.deepEqual(window.getContentSize(), [width, height])
      assert.deepEqual(window.sizeChanges, inset ? [[width, height]] : [])
      assert.equal(window.focusCalls, 1)
      answer(window, { confirmed: false, remember: false })
      assert.deepEqual(await handle.result, { confirmed: false, remember: false })
    } finally { await handle.close() }
  }
})

test('an owned inactive confirmation keeps its choice and cleanup while staying nonfocusable', async () => {
  const f = fixture()
  const displayed = await f.alert.present({ webContentsId: 11 }, request, () => true, new AbortController().signal, false, true)
  const window = f.windows[0]!
  try {
    assert.equal(window.options.focusable, false)
    assert.equal(window.options.parent, f.launcherParent, 'inactive confirmations keep the captured Launcher parent')
    assert.equal(window.options.modal, false, 'the dedicated inactive path must not begin a modal sheet')
    await loaded(window)
    assert.deepEqual([window.inactiveShowCalls, window.showCalls, window.focusCalls], [1, 0, 0])
    answer(window, { confirmed: true, remember: false })
    assert.deepEqual(await displayed.result, { confirmed: true, remember: false })
    await displayed.closed
    assert.equal(f.released, 1)
  } finally { await displayed.close() }
})

test('artwork resolution stays lazy at the FIFO head while retaining early hidden windows', async () => {
  const f = fixture(), firstArtwork = deferred<unknown>(), secondArtwork = deferred<unknown>()
  let firstCalls = 0, secondCalls = 0
  const withArtwork = (resolveArtwork: () => Promise<unknown>) => ({ ...request, icon: { fileIcon: '/approved/icon.png' }, resolveArtwork })
  let first: UserRaycastAlertPresentation | undefined, second: UserRaycastAlertPresentation | undefined
  try {
    const firstPending = f.alert.present({ webContentsId: 71 }, withArtwork(() => { firstCalls++; return firstArtwork.promise }) as any, () => true, new AbortController().signal)
    const secondPending = f.alert.present({ webContentsId: 72 }, withArtwork(() => { secondCalls++; return secondArtwork.promise }) as any, () => true, new AbortController().signal)
    ;[first, second] = await Promise.all([firstPending, secondPending])
    await tick()
    assert.equal(f.windows.length, 2, 'each admitted request gets a hidden cleanup handle before resolution')
    assert.equal(f.retained, 2)
    assert.equal(f.windows.every(window => !window.visible && window.showCalls === 0 && window.loadCalls.length === 0), true)
    assert.equal(firstCalls, 1, 'the FIFO head starts resolving its artwork')
    assert.equal(secondCalls, 0, 'queued artwork is not resolved before its request becomes the head')
  } finally {
    firstArtwork.resolve('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==')
    secondArtwork.resolve('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==')
    await Promise.all([first?.close(), second?.close()])
  }
})

test('invalid resolved artwork rejects the result but keeps the hidden window in cleanup custody', async t => {
  const invalid = [
    '/private/icon.png', 'https://example.invalid/icon.png', { fileIcon: '/private/icon.png' },
    { source: '/private/icon.png', unexpected: true },
    { source: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', mask: 'square' },
  ]
  for (const [index, artwork] of invalid.entries()) await t.test(`projection ${index + 1}`, async () => {
    const f = fixture(), withArtwork = { ...request, icon: { fileIcon: '/approved/icon.png' }, resolveArtwork: async () => artwork }
    let handle: UserRaycastAlertPresentation | undefined
    try {
      handle = await f.alert.present({ webContentsId: 81 + index }, withArtwork as any, () => true, new AbortController().signal)
      const window = f.windows[0]!
      await assert.rejects(handle.result, /artwork|invalid|unsupported/i)
      assert.equal(window.visible, false); assert.equal(window.showCalls, 0); assert.equal(window.loadCalls.length, 0)
      assert.equal(f.retained, 1); assert.equal(f.released, 0, 'rejected artwork does not release the owned window without close confirmation')
      await handle.close(); await handle.closed
      assert.equal(window.dead, true); assert.equal(f.released, 1)
    } finally { await handle?.close() }
  })
})

test('valid resolved artwork is embedded as data and the loaded document can answer', async () => {
  const f = fixture(), pngData = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
  let calls = 0, handle: UserRaycastAlertPresentation | undefined
  try {
    handle = await f.alert.present({ webContentsId: 91 }, { ...request, icon: { fileIcon: '/approved/icon.png' }, resolveArtwork: async () => { calls++; return pngData } } as any, () => true, new AbortController().signal)
    const window = f.windows[0]!
    await tick()
    assert.equal(calls, 1)
    assert.equal(window.visible, false, 'artwork resolution finishes before the native window is shown')
    assert.equal(window.loadCalls.length, 1)
    const html = decodeURIComponent(window.loadCalls[0]!.slice(window.loadCalls[0]!.indexOf(',') + 1))
    assert.match(html, new RegExp(`<img id="alert-art"[^>]+data-source="${pngData.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`))
    await loaded(window)
    assert.equal(window.visible, true)
    answer(window, { confirmed: true, remember: true })
    assert.deepEqual(await handle.result, { confirmed: true, remember: true })
    await handle.closed
    assert.equal(f.released, 1)
  } finally { await handle?.close() }
})

test('unavailable resolved artwork loads the ordinary question and still requires its owned answer', async () => {
  const f = fixture()
  const handle = await f.alert.present({ webContentsId: 92 }, { ...request, icon: 'https://images.example.test/missing.png', resolveArtwork: async () => null }, () => true, new AbortController().signal)
  try {
    const window = f.windows[0]!
    await tick()
    assert.equal(window.loadCalls.length, 1)
    const html = decodeURIComponent(window.loadCalls[0]!.slice(window.loadCalls[0]!.indexOf(',') + 1))
    assert.match(html, /Confirm This Action\?/u); assert.match(html, />Continue<\/button>/u)
    assert.doesNotMatch(html, /alert-art-frame|images\.example\.test/u)
    let answered = false
    void handle.result.then(() => { answered = true })
    await loaded(window)
    assert.equal(window.visible, true); assert.equal(answered, false)
    answer(window, { confirmed: false, remember: false })
    assert.deepEqual(await handle.result, { confirmed: false, remember: false })
    await handle.closed
    assert.equal(f.released, 1)
  } finally { await handle.close() }
})

test('cancellation and captured-owner invalidation interrupt artwork waits and suppress late loading', async t => {
  for (const reason of ['cancel', 'owner'] as const) await t.test(reason, async () => {
    const f = fixture(), artwork = deferred<unknown>(), controller = new AbortController()
    let calls = 0, handle: UserRaycastAlertPresentation | undefined
    try {
      handle = await f.alert.present({ webContentsId: reason === 'cancel' ? 101 : 102 }, { ...request, icon: { fileIcon: '/approved/icon.png' }, resolveArtwork: () => { calls++; return artwork.promise } } as any, () => true, controller.signal)
      const window = f.windows[0]!
      await tick()
      assert.equal(calls, 1)
      if (reason === 'cancel') controller.abort()
      else f.watched[0]!()
      await assert.rejects(handle.result, /current|cancel|available/i)
      assert.equal(window.dead, false, 'cancellation rejects the wait but leaves physical cleanup with the returned handle')
      await handle.close(); await handle.closed
      assert.equal(window.dead, true); assert.equal(f.released, 1)
      artwork.resolve('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==')
      await tick(); await tick()
      assert.equal(window.loadCalls.length, 0, 'late artwork cannot load or show a destroyed window')
      assert.equal(window.showCalls, 0)
    } finally { artwork.resolve('late'); await handle?.close() }
  })
})

test('stale and aborted requests create no window or retained owner custody', async () => {
  const f = fixture()
  await assert.rejects(f.alert.present({ webContentsId: 1 }, request, () => false, new AbortController().signal), /current|available|cancel/u)
  const controller = new AbortController(); controller.abort()
  await assert.rejects(f.alert.present({ webContentsId: 2 }, request, () => true, controller.signal), /current|available|cancel/u)
  assert.equal(f.windows.length, 0)
  assert.equal(f.retained, 0)
})

test('uses a hidden, isolated window and retains its captured owner until physical close', async () => {
  const f = fixture(), owner = { webContentsId: 21 }
  const shown = await presentation(f, owner, true), window = f.windows[0]!
  assert.equal(window.visible, false)
  assert.equal(window.showCalls, 0)
  assert.equal(window.options.show, false)
  const preferences = window.options.webPreferences as Record<string, unknown>
  assert.equal(preferences.preload, '/tmp/tockteam-alert-preload.js')
  assert.equal(preferences.sandbox, true); assert.equal(preferences.contextIsolation, true)
  assert.equal(preferences.nodeIntegration, false); assert.equal(preferences.webviewTag, false)
  assert.equal(preferences.webSecurity, true); assert.equal(preferences.javascript, true)
  assert.match(String(preferences.partition), /^tockteam-user-raycast-alert-/u)
  assert.equal(window.removedMenu, true)
  assert.equal(window.webContents.windowOpenHandler?.().action, 'deny')
  assert.deepEqual(f.owners, [{ owner, menu: true }])
  assert.equal(f.retained, 1); assert.equal(f.released, 0)
  window.load.reject(new Error('load intentionally held'))
  await shown.close()
  await shown.closed
  assert.equal(window.dead, true)
  assert.equal(f.released, 1)
})

test('only a visible loaded main frame on its exact data URL can resolve an answer', async () => {
  const f = fixture(), early = await presentation(f), earlyWindow = f.windows[0]!
  answer(earlyWindow, { confirmed: true, remember: true })
  await assert.rejects(early.result, /Unowned confirmation answer/u)
  await early.close()
  const shown = await presentation(f), window = f.windows[1]!
  await loaded(window)
  assert.equal(window.visible, true)
  answer(window, { confirmed: true, remember: true })
  assert.deepEqual(await shown.result, { confirmed: true, remember: true })
  answer(window, { confirmed: false, remember: false })
  await shown.close()
})

test('a choice cannot be replayed and physical cleanup precedes result settlement', async () => {
  const f = fixture(), shown = await presentation(f), window = f.windows[0]!
  await loaded(window)
  answer(window, { confirmed: false, remember: true })
  assert.deepEqual(await shown.result, { confirmed: false, remember: true })
  await shown.closed
  assert.equal(window.dead, true)
  assert.equal(f.released, 1)
  answer(window, { confirmed: true, remember: true })
  assert.deepEqual(await shown.result, { confirmed: false, remember: true }, 'a closed presenter cannot accept a replay')
})

test('a duplicate valid choice in the close microtask cannot replace the first answer', async () => {
  const f = fixture(), shown = await presentation(f), window = f.windows[0]!
  await loaded(window)
  answer(window, { confirmed: true, remember: false })
  answer(window, { confirmed: false, remember: true })
  assert.deepEqual(await shown.result, { confirmed: true, remember: false })
  await shown.closed
  assert.equal(window.dead, true)
})

test('unrelated IPC channels are ignored while an alert is open', async () => {
  const f = fixture(), shown = await presentation(f), window = f.windows[0]!
  await loaded(window)
  answer(window, { confirmed: true, remember: true }, window.webContents.mainFrame, window.webContents.getURL(), 'unrelated:channel')
  answer(window, { confirmed: true, remember: false })
  assert.deepEqual(await shown.result, { confirmed: true, remember: false })
  await shown.closed
})

test('a replacement main frame cannot answer for the document that was loaded', async () => {
  const f = fixture(), shown = await presentation(f), window = f.windows[0]!
  await loaded(window)
  window.webContents.mainFrame = { url: window.webContents.getURL() }
  answer(window, { confirmed: true, remember: true })
  await assert.rejects(shown.result, /Unowned confirmation answer/u)
  await shown.close()
})

test('a URL change cannot submit a confirmation answer', async () => {
  const f = fixture(), shown = await presentation(f), window = f.windows[0]!
  await loaded(window)
  answer(window, { confirmed: true, remember: true }, window.webContents.mainFrame, `${window.webContents.getURL()}#foreign`)
  await assert.rejects(shown.result, /Unowned confirmation answer/u)
  await shown.close()
})

test('eight owned windows bound admission and only the FIFO head loads until it closes', async () => {
  const f = fixture(), handles: UserRaycastAlertPresentation[] = []
  for (let index = 0; index < 8; index++) handles.push(await presentation(f, { webContentsId: index + 1 }))
  assert.equal(f.windows.length, 8)
  await assert.rejects(f.alert.present({ webContentsId: 9 }, request, () => true, new AbortController().signal), /limit|busy|queue|capacity/u)
  assert.equal(f.windows.length, 8, 'the queued request cannot create an extra native window')
  assert.equal(f.windows.filter(window => window.loadCalls.length).length, 1, 'only the queue head may start loading')
  const first = f.windows[0]!
  await loaded(first)
  await handles[0]!.close()
  await tick()
  assert.equal(f.windows.length, 8)
  await Promise.all(handles.slice(1).map(handle => handle.close()))
})

test('a failed physical close blocks new admission until explicit retry succeeds', async () => {
  const f = fixture(), first = await presentation(f), window = f.windows[0]!
  window.failDestroy = 1
  await assert.rejects(Promise.resolve(first.close()), /cleanup|close|confirm/u)
  await assert.rejects(presentation(f, { webContentsId: 12 }), /retry|cleanup|close/u)
  assert.equal(f.windows.length, 1)
  await first.close()
  assert.equal(window.dead, true)
  const replacement = await presentation(f, { webContentsId: 13 })
  assert.equal(f.windows.length, 2)
  await replacement.close()
})

test('owner invalidation closes its window, while menu presentations do not retain an unrelated parent', async () => {
  const f = fixture(), first = await presentation(f), firstWindow = f.windows[0]!
  f.watched[0]!()
  await assert.rejects(first.result, /current|cancel|available/u)
  await first.close()
  await first.closed
  assert.equal(firstWindow.dead, true)
  assert.equal(f.released, 1)
  const menu = await presentation(f, { webContentsId: 14 }, true)
  assert.equal(f.retained, 2)
  assert.deepEqual(f.owners[1], { owner: { webContentsId: 14 }, menu: true })
  await menu.close()
  assert.equal(f.released, 2)
})

test('native close maps to a negative unremembered answer and cancellation rejects the wait', async () => {
  const f = fixture(), xClose = await presentation(f), firstWindow = f.windows[0]!
  await loaded(firstWindow)
  firstWindow.destroy()
  assert.deepEqual(await xClose.result, { confirmed: false, remember: false })
  await xClose.closed

  const controller = new AbortController()
  const cancelled = await f.alert.present({ webContentsId: 15 }, request, () => true, controller.signal)
  controller.abort()
  await assert.rejects(cancelled.result, /current|cancel|available/u)
  await cancelled.close()
})

test('renderer destruction before the window close receipt preserves a chosen answer and native dismissal', async () => {
  const f = fixture(), chosen = await presentation(f), chosenWindow = f.windows[0]!
  await loaded(chosenWindow)
  answer(chosenWindow, { confirmed: true, remember: true })
  assert.deepEqual(await chosen.result, { confirmed: true, remember: true })
  await chosen.closed

  const dismissed = await presentation(f, { webContentsId: 41 }), dismissedWindow = f.windows[1]!
  await loaded(dismissedWindow)
  dismissedWindow.destroy() // Electron may report webContents destroyed before BrowserWindow closed.
  assert.deepEqual(await dismissed.result, { confirmed: false, remember: false })
  await dismissed.closed
})

test('unsupported SDK artwork and unavailable displays are rejected before retaining a native handle', async () => {
  const f = fixture()
  const iconRequest = { ...request, icon: { fileIcon: '/private/icon.png' } } as UserRaycastAlertRequest & { origin: UserRaycastAlertOrigin }
  await assert.rejects(f.alert.present({ webContentsId: 51 }, iconRequest, () => true, new AbortController().signal), /artwork|supported/u)
  const unavailable = createUserRaycastDesktopAlerts({
    preloadPath: '/tmp/tockteam-alert-preload.js', theme,
    createWindow: options => { const window = new FakeWindow(options as Record<string, unknown>); f.windows.push(window); return window as unknown as UserRaycastAlertWindow },
    captureOwner: () => ({ current: () => true, workArea: { x: 0, y: 0, width: Number.NaN, height: 300 }, retain: () => { throw Error('must not retain') } }),
  })
  await assert.rejects(unavailable.present({ webContentsId: 52 }, request, () => true, new AbortController().signal), /display|unavailable/u)
  assert.equal(f.windows.length, 0)
  assert.equal(f.retained, 0)
})

test('a later request from a different captured owner cannot borrow the first owner or parent hold', async () => {
  const f = fixture(), ownerA = { webContentsId: 31 }, ownerB = { webContentsId: 32 }
  const a = await presentation(f, ownerA, false)
  await a.close()
  const b = await presentation(f, ownerB, true)
  assert.deepEqual(f.owners, [{ owner: ownerA, menu: false }, { owner: ownerB, menu: true }])
  assert.equal(f.retained, 2)
  assert.equal(f.released, 1)
  await b.close()
  assert.equal(f.released, 2)
})

test('resolved image fallback and transforms are embedded before the native dialog is shown', async () => {
  const f = fixture(), data = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
  const handle = await f.alert.present({ webContentsId: 53 }, { ...request, icon: { source: data, fallback: data, mask: 'circle', tintColor: 'raycast-red' } }, () => true, new AbortController().signal)
  try {
    await tick()
    const window = f.windows[0]!, html = decodeURIComponent(window.loadCalls[0]!.split(',').slice(1).join(','))
    assert.equal(window.options.parent, f.launcherParent, 'ordinary confirmations keep the captured Launcher parent')
    assert.equal(window.options.modal, true, 'ordinary parented confirmations remain modal')
    assert.match(html, /id="alert-art-fallback"[^>]*data-source="data:image\/gif;base64,/u)
    assert.match(html, /data-mask="circle"/u)
    assert.match(html, /id="alert-art-tint"/u)
    assert.equal(window.visible, false)
    await loaded(window)
    answer(window, { confirmed: false, remember: false })
    assert.deepEqual(await handle.result, { confirmed: false, remember: false })
  } finally { await handle.close() }
  assert.equal(f.released, 1)
})

test('queued artwork resolves using its captured theme even if the launcher theme changes before promotion', async () => {
  const selected: { mode: 'light' | 'dark'; skinId: null; revision: number } = { mode: 'dark', skinId: null, revision: 9 }
  const f = fixture(false, () => selected), modes: string[] = []
  const first = await presentation(f), data = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
  let second: UserRaycastAlertPresentation | undefined
  try {
    second = await f.alert.present({ webContentsId: 54 }, { ...request, icon: 'icon.gif', resolveArtwork: async selected => { modes.push(selected); return { source: data, mask: 'circle' } } }, () => true, new AbortController().signal)
    selected.mode = 'light'
    assert.deepEqual(modes, [])
    await first.close(); await tick()
    assert.deepEqual(modes, ['dark'])
    const window = f.windows[1]!, html = decodeURIComponent(window.loadCalls[0]!.slice(window.loadCalls[0]!.indexOf(',') + 1))
    assert.match(html, /color-scheme:dark/u)
    assert.doesNotMatch(html, /color-scheme:light/u)
  } finally { await first.close(); await second?.close() }
})

test('failed owner observation cannot show a dialog even when its document finishes loading', async () => {
  const f = fixture(true), handle = await presentation(f), window = f.windows[0]!
  try {
    await loaded(window)
    await assert.rejects(handle.result, /observation failed/u)
    assert.equal(window.showCalls, 0, 'presentation must stop as soon as owner observation fails')
  } finally { await handle.close() }
  assert.equal(f.released, 1)
})
