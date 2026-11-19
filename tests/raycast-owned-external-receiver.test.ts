import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  INITIAL_VALUE,
  PASTE_TEXT,
  SELECTED_TEXT,
  ownedExternalReceiverFiles,
} from '../scripts/raycast-owned-external-receiver.mjs'

const profileRoot = '/private/tmp/raycast-packaged-desktop.noindex-ExternalReceiver7'
const nonce = '0123456789abcdef0123456789abcdef'
const receiverUserData = `${profileRoot}/external-receiver-user-data`

type Receipt = Record<string, unknown>
type Listener = (...args: unknown[]) => unknown

class EventHub {
  private readonly listeners = new Map<string, Listener[]>()

  on(name: string, listener: Listener): this {
    const listeners = this.listeners.get(name) ?? []
    listeners.push(listener)
    this.listeners.set(name, listeners)
    return this
  }

  emit(name: string, ...args: unknown[]): void {
    for (const listener of this.listeners.get(name) ?? []) listener(...args)
  }
}

class FakeTextarea {
  value = ''
  selectionStart = 0
  selectionEnd = 0
  private readonly document: { activeElement: FakeTextarea | null }

  constructor(document: { activeElement: FakeTextarea | null }) { this.document = document }

  focus(): void { this.document.activeElement = this }
  setSelectionRange(start: number, end: number): void {
    this.selectionStart = start
    this.selectionEnd = end
  }
}

type HarnessOptions = {
  argv?: string[]
  home?: string
  focusDelayMs?: number
  focusNever?: boolean
  initialUrl?: string
  changeUrlAfterExecute?: boolean
  destroyAfterExecute?: boolean
}

function createHarness(options: HarnessOptions = {}) {
  const files = ownedExternalReceiverFiles({ profileRoot, nonce })
  const mainSource = files.get('main.cjs')
  assert.ok(mainSource)
  const receipts: Receipt[] = []
  const processListeners = new Map<string, Listener>()
  const windows: FakeBrowserWindow[] = []
  const counters = { executeJavaScript: 0, clipboard: 0, show: 0, focus: 0, primaryDisplay: 0 }
  const timers = new Map<number, { due: number; callback: () => void }>()
  let clock = 0
  let timerId = 0
  let userData = ''
  let permissionRequest: ((...args: unknown[]) => void) | undefined
  let permissionCheck: ((...args: unknown[]) => boolean) | undefined

  const schedule = (callback: () => void, delay = 0): number => {
    const id = ++timerId
    timers.set(id, { due: clock + Math.max(0, delay), callback })
    return id
  }
  const cancel = (id: number): void => { timers.delete(id) }
  const advance = async (milliseconds: number): Promise<void> => {
    const target = clock + milliseconds
    for (;;) {
      let nextId: number | undefined
      let nextDue = Number.POSITIVE_INFINITY
      for (const [id, timer] of timers) {
        if (timer.due <= target && timer.due < nextDue) { nextId = id; nextDue = timer.due }
      }
      if (nextId === undefined) break
      const timer = timers.get(nextId)
      assert.ok(timer)
      timers.delete(nextId)
      clock = nextDue
      timer.callback()
      await settleReceiver()
    }
    clock = target
    await settleReceiver()
  }

  const app = new EventHub() as EventHub & {
    whenReady(): Promise<void>
    setPath(name: string, value: string): void
    getPath(name: string): string
    setAccessibilitySupportEnabled(value: boolean): void
    quit(): void
    exit(code: number): void
    accessibility: boolean[]
    quitCount: number
    exitCodes: number[]
  }
  Object.assign(app, {
    whenReady: () => Promise.resolve(),
    setPath: (name: string, value: string) => { if (name === 'userData') userData = value },
    getPath: (name: string) => name === 'userData' ? userData : '',
    setAccessibilitySupportEnabled: (value: boolean) => { app.accessibility.push(value) },
    accessibility: [] as boolean[],
    quitCount: 0,
    exitCodes: [] as number[],
    quit: () => { app.quitCount++; app.emit('before-quit') },
    exit: (code: number) => { app.exitCodes.push(code) },
  })

  const document = {
    activeElement: null as FakeTextarea | null,
    querySelector: (_selector: string): FakeTextarea | null => null,
  }
  const textarea = new FakeTextarea(document)
  document.querySelector = (selector: string): FakeTextarea | null => selector === '#owned-external-target' ? textarea : null
  const electronClipboard = {
    readText: (): string => { counters.clipboard++; throw new Error('clipboard access is forbidden in this fixture') },
    writeText: (): void => { counters.clipboard++; throw new Error('clipboard access is forbidden in this fixture') },
  }

  class FakeWebContents extends EventHub {
    windowOpenHandler: (() => { action: string }) | undefined
    url = options.initialUrl ?? ''

    setWindowOpenHandler(handler: () => { action: string }): void { this.windowOpenHandler = handler }
    getURL(): string { return this.url }
    isDestroyed(): boolean { return false }
    async executeJavaScript(source: string): Promise<unknown> {
      counters.executeJavaScript++
      const result = runInNewContext(source, { document, HTMLTextAreaElement: FakeTextarea })
      if (options.changeUrlAfterExecute) this.url = 'file:///foreign.html'
      if (options.destroyAfterExecute) windows[0]?.destroy()
      return result
    }
  }

  class FakeBrowserWindow extends EventHub {
    readonly options: Record<string, unknown>
    readonly webContents = new FakeWebContents()
    visible = false
    focused = false
    destroyed = false
    constructor(windowOptions: Record<string, unknown>) {
      super()
      this.options = windowOptions
      windows.push(this)
      app.emit('web-contents-created', {}, this.webContents)
    }
    async loadFile(file: string): Promise<void> {
      this.webContents.url = options.initialUrl ?? pathToFileURL(file).href
    }
    show(): void { counters.show++; this.visible = true }
    focus(): void {
      counters.focus++
      if (options.focusNever) return
      if ((options.focusDelayMs ?? 0) === 0) this.focused = true
      else schedule(() => { if (!this.destroyed) this.focused = true }, options.focusDelayMs)
    }
    isVisible(): boolean { return this.visible }
    isFocused(): boolean { return this.focused }
    isDestroyed(): boolean { return this.destroyed }
    destroy(): void { this.destroyed = true; this.visible = false; this.focused = false }
  }

  const defaultSession = {
    setPermissionRequestHandler: (handler: (...args: unknown[]) => void): void => { permissionRequest = handler },
    setPermissionCheckHandler: (handler: (...args: unknown[]) => boolean): void => { permissionCheck = handler },
  }
  const electron = {
    app,
    BrowserWindow: FakeBrowserWindow,
    session: { defaultSession },
    screen: {
      getPrimaryDisplay: () => {
        counters.primaryDisplay++
        return { id: 1, workArea: { x: 17, y: 23, width: 1512, height: 949 } }
      },
    },
    clipboard: electronClipboard,
  }
  const fakeProcess = {
    argv: options.argv ?? ['/private/TockTeam Launcher.app/Contents/MacOS/TockTeam Launcher', '--use-mock-keychain', `--user-data-dir=${receiverUserData}`],
    env: { HOME: options.home ?? '/Users/taowang' },
    pid: 4321,
    execPath: '/private/TockTeam Launcher.app/Contents/MacOS/TockTeam Launcher',
    connected: true,
    send: (): void => undefined,
    stdout: { write: (line: string): boolean => { receipts.push(JSON.parse(line) as Receipt); return true } },
    on: (name: string, listener: Listener): void => { processListeners.set(name, listener) },
  }
  const requireFake = (name: string): unknown => {
    if (name === 'electron') return electron
    if (name === 'node:path') return { join }
    if (name === 'node:url') return { pathToFileURL }
    throw new Error(`unexpected module: ${name}`)
  }
  class FakeDate extends Date { static now(): number { return clock } }

  runInNewContext(mainSource, {
    require: requireFake,
    process: fakeProcess,
    setTimeout: schedule,
    clearTimeout: cancel,
    Date: FakeDate,
    __dirname: '/private/tmp/owned-external-receiver/resources/app',
  })

  return {
    app,
    counters,
    defaultSession,
    files,
    mainSource,
    permissionRequest: () => permissionRequest,
    permissionCheck: () => permissionCheck,
    processListeners,
    receipts,
    textarea,
    userData: () => userData,
    windows,
    advance,
    send(message: unknown): void { processListeners.get('message')?.(message) },
    ready: settleReceiver,
  }
}

async function settleReceiver(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
  await new Promise<void>(resolve => setImmediate(resolve))
  await Promise.resolve()
  await Promise.resolve()
}

function command(sequence: number, operation: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return { type: 'owned-external-receiver', nonce, sequence, operation, ...extra }
}

function lastReceipt(harness: ReturnType<typeof createHarness>): Receipt | undefined {
  return harness.receipts.at(-1)
}

test('generates deterministic inert receiver resources and validates its exact private allocation', () => {
  const files = ownedExternalReceiverFiles({ profileRoot, nonce })
  assert.deepEqual([...files.keys()], ['package.json', 'main.cjs', 'receiver.html'])
  assert.deepEqual(ownedExternalReceiverFiles({ profileRoot, nonce }), files)
  assert.equal(SELECTED_TEXT, 'Owned External Selected Text 李')
  assert.equal(INITIAL_VALUE, 'Before [Owned External Selected Text 李] After')
  assert.equal(PASTE_TEXT, 'TockLauncher External Paste Check Complete 李')

  const packageJson = JSON.parse(files.get('package.json') ?? '{}') as { main?: string; dependencies?: unknown }
  const html = files.get('receiver.html') ?? ''
  const main = files.get('main.cjs') ?? ''
  assert.equal(packageJson.main, 'main.cjs')
  assert.equal(packageJson.dependencies, undefined)
  assert.match(html, /default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'/u)
  assert.match(html, /<textarea[^>]*id="owned-external-target"[^>]*aria-label="Owned External Test Document"/u)
  assert.doesNotMatch(html, /<script\b|\bsrc=|\bhref=|contenteditable/iu)
  assert.match(main, /--use-mock-keychain/u)
  assert.match(main, /--user-data-dir=/u)
  assert.doesNotMatch(main, /clipboard\.(?:read|write|clear)|readText\(/iu)

  for (const invalidRoot of [
    '/tmp/raycast-packaged-desktop.noindex-ExternalReceiver7',
    '/private/tmp/raycast-packaged-desktop.noindex-ExternalReceiver7/',
    '/private/tmp/raycast-packaged-desktop.noindex-ExternalReceiver7/../other',
    '/private/tmp/raycast-packaged-desktop.noindex-ExternalReceiver7:extra',
  ]) assert.throws(() => ownedExternalReceiverFiles({ profileRoot: invalidRoot, nonce }), /canonical owned packaged-desktop profile/u)
  for (const invalidNonce of ['', '0123456789abcdef0123456789abcdeg', '0123456789abcdef']) {
    assert.throws(() => ownedExternalReceiverFiles({ profileRoot, nonce: invalidNonce }), /32 lowercase hexadecimal/u)
  }
})

test('starts hidden with accessibility enabled and does not touch or focus the receiver before an arm command', async () => {
  const harness = createHarness()
  await harness.ready()
  const window = harness.windows[0]
  assert.ok(window)
  assert.equal(harness.userData(), receiverUserData)
  assert.deepEqual(harness.app.accessibility, [true])
  assert.equal(window.options.show, false)
  assert.equal(window.options.x, 17)
  assert.equal(window.options.y, 23)
  assert.equal(harness.counters.primaryDisplay, 1)
  assert.equal(window.isVisible(), false)
  assert.equal(window.isFocused(), false)
  assert.equal(harness.counters.show, 0)
  assert.equal(harness.counters.focus, 0)
  assert.equal(harness.counters.executeJavaScript, 0)
  assert.equal(harness.textarea.value, '')
  assert.deepEqual(lastReceipt(harness), {
    type: 'owned-external-receiver',
    nonce,
    pid: 4321,
    executable: '/private/TockTeam Launcher.app/Contents/MacOS/TockTeam Launcher',
    status: 'ready',
    sequence: 0,
    phase: 'idle',
    visible: false,
    focused: false,
    fieldMatches: false,
    selectionMatches: false,
  })
})

test('routine permission status checks are denied without aborting the inactive receiver', async () => {
  const harness = createHarness()
  await harness.ready()
  for (const permission of ['clipboard-read', 'clipboard-sanitized-write', 'geolocation', 'media']) {
    assert.equal(harness.permissionCheck()?.({}, permission), false)
  }
  assert.deepEqual(harness.app.exitCodes, [])
  assert.equal(lastReceipt(harness)?.status, 'ready')
  assert.equal(harness.counters.show, 0)
  assert.equal(harness.counters.focus, 0)
  assert.equal(harness.counters.clipboard, 0)
})

test('an inactive receiver can report fixed field matches while the launcher has focus', async () => {
  const harness = createHarness()
  await harness.ready()
  harness.send(command(1, 'arm-selection'))
  await settleReceiver()
  const window = harness.windows[0]
  assert.ok(window)
  window.focused = false
  harness.send(command(2, 'snapshot'))
  await settleReceiver()
  assert.equal(lastReceipt(harness)?.status, 'snapshot')
  assert.equal(lastReceipt(harness)?.fieldMatches, true)
  assert.equal(lastReceipt(harness)?.selectionMatches, true)
  assert.equal(lastReceipt(harness)?.focused, false)
  assert.equal(harness.counters.show, 1)
  assert.equal(harness.counters.focus, 1)
  assert.deepEqual(harness.app.exitCodes, [])
})

test('a fixed paste-only continuation arms the blank owned field without replaying selection', async () => {
  const harness = createHarness()
  await harness.ready()
  harness.send(command(1, 'arm-paste-only'))
  await settleReceiver()
  assert.equal(lastReceipt(harness)?.status, 'armed')
  assert.equal(lastReceipt(harness)?.phase, 'paste')
  assert.equal(lastReceipt(harness)?.fieldMatches, false)
  assert.equal(harness.counters.clipboard, 0)
  assert.equal(harness.counters.focus, 1)
  assert.deepEqual(harness.app.exitCodes, [])
})

test('arms the fixed selection and paste phases, then reports only exact-match booleans', async () => {
  const harness = createHarness()
  await harness.ready()
  harness.send(command(1, 'arm-selection'))
  await settleReceiver()
  assert.equal(harness.counters.show, 1)
  assert.equal(harness.counters.focus, 1)
  assert.equal(harness.textarea.value, INITIAL_VALUE)
  assert.equal(harness.textarea.value.slice(harness.textarea.selectionStart, harness.textarea.selectionEnd), SELECTED_TEXT)
  assert.equal(lastReceipt(harness)?.status, 'armed')
  assert.equal(lastReceipt(harness)?.phase, 'selection')
  assert.equal(lastReceipt(harness)?.fieldMatches, true)
  assert.equal(lastReceipt(harness)?.selectionMatches, true)

  harness.send(command(2, 'snapshot'))
  await settleReceiver()
  assert.deepEqual(lastReceipt(harness), {
    type: 'owned-external-receiver', nonce, pid: 4321,
    executable: '/private/TockTeam Launcher.app/Contents/MacOS/TockTeam Launcher',
    status: 'snapshot', sequence: 2, phase: 'selection', visible: true, focused: true,
    fieldMatches: true, selectionMatches: true,
  })

  harness.send(command(3, 'arm-paste'))
  await settleReceiver()
  assert.equal(harness.textarea.value, '')
  assert.equal(harness.textarea.selectionStart, 0)
  assert.equal(harness.textarea.selectionEnd, 0)
  assert.equal(harness.counters.show, 2)
  assert.equal(harness.counters.focus, 2)
  assert.equal(lastReceipt(harness)?.phase, 'paste')
  assert.equal(lastReceipt(harness)?.fieldMatches, false)
  assert.equal(lastReceipt(harness)?.selectionMatches, false)

  harness.textarea.value = PASTE_TEXT
  harness.textarea.setSelectionRange(PASTE_TEXT.length, PASTE_TEXT.length)
  harness.send(command(4, 'snapshot'))
  await settleReceiver()
  assert.equal(lastReceipt(harness)?.status, 'snapshot')
  assert.equal(lastReceipt(harness)?.phase, 'paste')
  assert.equal(lastReceipt(harness)?.fieldMatches, true)
  assert.equal(lastReceipt(harness)?.selectionMatches, false)
  assert.equal(harness.counters.clipboard, 0)
  assert.doesNotMatch(JSON.stringify(harness.receipts), new RegExp(`${SELECTED_TEXT}|${INITIAL_VALUE}|${PASTE_TEXT}`, 'u'))
})

test('rejects malformed, extra, out-of-order, and phase-invalid parent messages without focusing', async () => {
  let getterCalls = 0
  const accessorMessage: Record<string, unknown> = { type: 'owned-external-receiver', nonce, sequence: 1 }
  Object.defineProperty(accessorMessage, 'operation', {
    enumerable: true,
    get: () => { getterCalls++; return 'arm-selection' },
  })
  const invalidMessages: Array<{ label: string; message: unknown }> = [
    { label: 'wrong nonce', message: { ...command(1, 'arm-selection'), nonce: 'f'.repeat(32) } },
    { label: 'extra field', message: command(1, 'arm-selection', { text: SELECTED_TEXT }) },
    { label: 'skipped sequence', message: command(2, 'arm-selection') },
    { label: 'unknown operation', message: command(1, 'paste-text') },
    { label: 'sequence above limit', message: command(65, 'arm-selection') },
    { label: 'snapshot while idle', message: command(1, 'snapshot') },
    { label: 'paste before selection', message: command(1, 'arm-paste') },
    { label: 'array message', message: [] },
    { label: 'null message', message: null },
    { label: 'accessor message', message: accessorMessage },
  ]

  for (const { label, message } of invalidMessages) {
    const harness = createHarness()
    await harness.ready()
    harness.send(message)
    await settleReceiver()
    assert.equal(lastReceipt(harness)?.status, 'failed', label)
    assert.equal(harness.app.exitCodes.length, 1, label)
    assert.equal(harness.counters.show, 0, label)
    assert.equal(harness.counters.focus, 0, label)
    assert.equal(harness.counters.executeJavaScript, 0, label)
  }
  assert.equal(getterCalls, 0)

  const repeatedSelection = createHarness()
  await repeatedSelection.ready()
  repeatedSelection.send(command(1, 'arm-selection'))
  await settleReceiver()
  repeatedSelection.send(command(2, 'arm-selection'))
  await settleReceiver()
  assert.equal(lastReceipt(repeatedSelection)?.status, 'failed')
  assert.equal(repeatedSelection.counters.show, 1)
  assert.equal(repeatedSelection.counters.focus, 1)
})

test('allows one pending command and caps snapshots at sixty', async () => {
  const overlapping = createHarness()
  await overlapping.ready()
  overlapping.send(command(1, 'arm-selection'))
  overlapping.send(command(2, 'snapshot'))
  await settleReceiver()
  assert.equal(lastReceipt(overlapping)?.status, 'failed')
  assert.equal(lastReceipt(overlapping)?.error, 'busy')
  assert.equal(overlapping.counters.show, 0)
  assert.equal(overlapping.counters.focus, 0)
  assert.equal(overlapping.counters.executeJavaScript, 0)

  const bounded = createHarness()
  await bounded.ready()
  bounded.send(command(1, 'arm-selection'))
  await settleReceiver()
  for (let sequence = 2; sequence <= 61; sequence++) {
    bounded.send(command(sequence, 'snapshot'))
    await settleReceiver()
  }
  assert.equal(bounded.receipts.filter(receipt => receipt.status === 'snapshot').length, 60)
  bounded.send(command(62, 'snapshot'))
  await settleReceiver()
  assert.equal(lastReceipt(bounded)?.status, 'failed')
  assert.equal(lastReceipt(bounded)?.error, 'event-limit')
  assert.equal(bounded.app.exitCodes[0], 1)
})

test('requires launch arguments and HOME to match the exact private profile', async () => {
  const base = ['/private/TockTeam Launcher.app/Contents/MacOS/TockTeam Launcher', '--use-mock-keychain', `--user-data-dir=${receiverUserData}`]
  for (const options of [
    { argv: [base[0]!, base[2]!, base[1]!] },
    { argv: [...base, '--extra'] },
    { home: '/tmp/foreign-home' },
  ]) {
    const harness = createHarness(options)
    await settleReceiver()
    assert.equal(lastReceipt(harness)?.status, 'failed')
    assert.equal(harness.app.exitCodes.length, 1)
    assert.equal(harness.windows.length, 0)
    assert.equal(harness.userData(), '')
  }
})

test('waits for real window focus, fails at the bound, and rechecks URL and window liveness around DOM work', async () => {
  const delayed = createHarness({ focusDelayMs: 75 })
  await delayed.ready()
  delayed.send(command(1, 'arm-selection'))
  await settleReceiver()
  assert.equal(lastReceipt(delayed)?.status, 'ready')
  assert.equal(delayed.counters.focus, 1)
  await delayed.advance(75)
  assert.equal(lastReceipt(delayed)?.status, 'armed')
  assert.equal(lastReceipt(delayed)?.focused, true)

  const timeout = createHarness({ focusNever: true })
  await timeout.ready()
  timeout.send(command(1, 'arm-selection'))
  await settleReceiver()
  assert.equal(lastReceipt(timeout)?.status, 'ready')
  await timeout.advance(2000)
  assert.equal(lastReceipt(timeout)?.status, 'failed')
  assert.equal(lastReceipt(timeout)?.error, 'window-state')
  assert.equal(timeout.app.exitCodes[0], 1)

  const wrongStartupUrl = createHarness({ initialUrl: 'file:///foreign.html' })
  await wrongStartupUrl.ready()
  assert.equal(lastReceipt(wrongStartupUrl)?.status, 'failed')
  assert.equal(wrongStartupUrl.windows[0]?.isVisible(), false)

  const changedUrl = createHarness({ changeUrlAfterExecute: true })
  await changedUrl.ready()
  changedUrl.send(command(1, 'arm-selection'))
  await settleReceiver()
  assert.equal(lastReceipt(changedUrl)?.status, 'failed')
  assert.equal(lastReceipt(changedUrl)?.error, 'window-state')
  assert.equal(changedUrl.counters.show, 1)
  assert.equal(changedUrl.counters.focus, 1)

  const destroyed = createHarness({ destroyAfterExecute: true })
  await destroyed.ready()
  destroyed.send(command(1, 'arm-selection'))
  await settleReceiver()
  assert.equal(lastReceipt(destroyed)?.status, 'failed')
  assert.equal(lastReceipt(destroyed)?.error, 'window-state')
})

test('fails closed on unexpected app, renderer, permission, and parent lifecycle events', async () => {
  const opened = createHarness()
  await opened.ready()
  let openPrevented = false
  opened.app.emit('open-file', { preventDefault: () => { openPrevented = true } }, '/tmp/foreign')
  assert.equal(openPrevented, true)
  assert.equal(lastReceipt(opened)?.error, 'open-file')

  const navigated = createHarness()
  await navigated.ready()
  let navigationPrevented = false
  navigated.windows[0]?.webContents.emit('will-navigate', { preventDefault: () => { navigationPrevented = true } })
  assert.equal(navigationPrevented, true)
  assert.equal(lastReceipt(navigated)?.error, 'navigation')

  const newWindow = createHarness()
  await newWindow.ready()
  assert.equal(newWindow.windows[0]?.webContents.windowOpenHandler?.().action, 'deny')
  assert.equal(lastReceipt(newWindow)?.error, 'window-open')

  const permission = createHarness()
  await permission.ready()
  let granted: boolean | undefined
  permission.permissionRequest()?.({}, 'geolocation', (value: boolean) => { granted = value })
  assert.equal(granted, false)
  assert.equal(lastReceipt(permission)?.error, 'permission')
  assert.equal(permission.permissionCheck()?.({}, 'geolocation'), false)

  for (const event of ['disconnect', 'error']) {
    const disconnected = createHarness()
    await disconnected.ready()
    disconnected.processListeners.get(event)?.(new Error('discarded'))
    assert.equal(lastReceipt(disconnected)?.status, 'failed')
    assert.equal(disconnected.app.exitCodes[0], 1)
  }
})

test('accepts normal quit before arming and bounds the receiver lifetime', async () => {
  const harness = createHarness()
  await harness.ready()
  harness.send(command(1, 'quit'))
  await settleReceiver()
  assert.equal(lastReceipt(harness)?.status, 'quitting')
  assert.equal(lastReceipt(harness)?.sequence, 1)
  assert.equal(harness.app.quitCount, 1)
  assert.deepEqual(harness.app.exitCodes, [])
  await harness.advance(120_000)
  assert.equal(harness.app.exitCodes.length, 0)
  assert.equal(harness.counters.show, 0)
  assert.equal(harness.counters.focus, 0)

  const expired = createHarness()
  await expired.ready()
  await expired.advance(120_000)
  assert.equal(lastReceipt(expired)?.status, 'failed')
  assert.equal(lastReceipt(expired)?.error, 'lifetime')
  assert.equal(expired.app.exitCodes[0], 1)
})
