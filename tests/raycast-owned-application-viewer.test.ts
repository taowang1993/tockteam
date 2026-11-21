import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
// @ts-expect-error First-party viewer fixture has no declaration file.
import * as viewerFixture from '../scripts/raycast-owned-application-viewer.mjs'
import {
  ownedApplicationViewerDocument,
  ownedApplicationViewerFiles,
// @ts-expect-error First-party viewer fixture has no declaration file.
} from '../scripts/raycast-owned-application-viewer.mjs'

const profileRoot = '/private/tmp/raycast-packaged-desktop.noindex-OpenViewer7'

test('generates the three private viewer resources for a canonical owned profile', () => {
  const files = ownedApplicationViewerFiles(profileRoot)

  assert.deepEqual([...files.keys()], ['package.json', 'main.cjs', 'viewer.html'])
  assert.deepEqual(ownedApplicationViewerFiles(profileRoot), files)
  assert.equal(createHash('sha256').update(files.get('main.cjs')!).digest('hex'), '451e048b3c9ccd309c83e333eb9ebdcfaa2d962f90f0f84fe5f0dd56e064c645',
    'The accepted explicit-open viewer stays byte-identical at the fixed profile root')
})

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

class FakeWebContents extends EventHub {
  windowOpenHandler: (() => { action: string }) | undefined

  setWindowOpenHandler(handler: () => { action: string }): void {
    this.windowOpenHandler = handler
  }
}

type FakeStat = {
  dev: bigint
  ino: bigint
  uid: bigint
  gid: bigint
  mode: bigint
  nlink: bigint
  size: bigint
  birthtimeNs: bigint
  mtimeNs: bigint
  ctimeNs: bigint
  isFile(): boolean
  isSymbolicLink(): boolean
}

function fileStat(size: bigint, options: { file?: boolean; symlink?: boolean; nlink?: bigint; ino?: bigint } = {}): FakeStat {
  return {
    dev: 1n,
    ino: options.ino ?? 9n,
    uid: 501n,
    gid: 20n,
    mode: 0o100600n,
    nlink: options.nlink ?? 1n,
    size,
    birthtimeNs: 9n,
    mtimeNs: 10n,
    ctimeNs: 11n,
    isFile: () => options.file ?? !options.symlink,
    isSymbolicLink: () => options.symlink ?? false,
  }
}

type ViewerHarnessOptions = {
  documentBasename?: string
  argv?: string[]
  home?: string
  activationDelays?: { showMs?: number; focusMs?: number }
  file?: {
    bytes?: Uint8Array
    size?: bigint
    symlink?: boolean
    regular?: boolean
    nlink?: bigint
    realpath?: string
    changeIdentityAfterRead?: boolean
  }
}

function createViewerHarness(mainSource: string, options: ViewerHarnessOptions = {}) {
  const target = `${profileRoot}/user-data/tmp/tockteam-user-raycast-Run8/source/assets/${options.documentBasename ?? ownedApplicationViewerDocument.basename}`
  const documentBytes = Buffer.from(options.file?.bytes ?? ownedApplicationViewerDocument.text)
  const fileState = {
    bytes: documentBytes,
    size: options.file?.size ?? BigInt(documentBytes.length),
    symlink: options.file?.symlink ?? false,
    regular: options.file?.regular ?? true,
    nlink: options.file?.nlink ?? 1n,
    realpath: options.file?.realpath ?? target,
    changeIdentityAfterRead: options.file?.changeIdentityAfterRead ?? false,
    fstatCalls: 0,
    lstatCalls: 0,
  }
  const receipts: Array<Record<string, unknown>> = []
  const processListeners = new Map<string, (message: unknown) => void>()
  const windows: FakeBrowserWindow[] = []
  const counters = { lstat: 0, open: 0, read: 0, close: 0, load: 0 }
  let readyResolve: (() => void) | undefined
  let resolveLoad: (() => void) | undefined
  let permissionRequest: ((...args: unknown[]) => void) | undefined
  let permissionCheck: ((...args: unknown[]) => boolean) | undefined
  const readyPromise = new Promise<void>(resolve => { readyResolve = resolve })
  const loadPromise = new Promise<void>(resolve => { resolveLoad = resolve })
  let clock = 0
  let timerSequence = 0
  const timers = new Map<number, { due: number; callback: () => void }>()
  const schedule = (callback: () => void, delay = 0): number => {
    const id = ++timerSequence
    timers.set(id, { due: clock + Math.max(0, delay), callback })
    return id
  }
  const cancel = (id: number): void => { timers.delete(id) }
  const advance = async (milliseconds: number): Promise<void> => {
    const target = clock + milliseconds
    for (;;) {
      let nextId: number | undefined
      let nextDue = Number.POSITIVE_INFINITY
      for (const [id, timer] of timers) if (timer.due <= target && timer.due < nextDue) { nextId = id; nextDue = timer.due }
      if (nextId === undefined) break
      const timer = timers.get(nextId)!
      timers.delete(nextId)
      clock = nextDue
      timer.callback()
      await settleViewer()
    }
    clock = target
    await settleViewer()
  }
  const app = new EventHub() as EventHub & {
    whenReady(): Promise<void>
    setPath(name: string, value: string): void
    getPath(name: string): string
    quit(): void
    exit(code: number): void
    exited: number[]
    quitCount: number
  }
  let userData = ''
  Object.assign(app, {
    whenReady: () => readyPromise,
    setPath: (name: string, value: string) => { if (name === 'userData') userData = value },
    getPath: (name: string) => name === 'userData' ? userData : '',
    exited: [] as number[],
    quitCount: 0,
    quit: () => { app.quitCount++ },
    exit: (code: number) => { app.exited.push(code) },
  })

  class FakeBrowserWindow extends EventHub {
    readonly options: Record<string, unknown>
    readonly webContents = new FakeWebContents()
    visible = false
    focused = false
    destroyed = false
    showCalls = 0
    focusCalls = 0
    loadedPath = ''
    title = ''

    constructor(options: Record<string, unknown>) {
      super()
      this.options = options
      windows.push(this)
      app.emit('web-contents-created', {}, this.webContents)
    }

    async loadFile(path: string): Promise<void> {
      counters.load++
      this.loadedPath = path
      await loadPromise
    }

    show(): void {
      this.showCalls++
      const delay = options.activationDelays?.showMs ?? 0
      if (delay === 0) this.visible = true
      else schedule(() => { if (!this.destroyed) this.visible = true }, delay)
    }
    focus(): void {
      this.focusCalls++
      const delay = options.activationDelays?.focusMs ?? 0
      if (delay === 0) this.focused = true
      else schedule(() => { if (!this.destroyed) this.focused = true }, delay)
    }
    isVisible(): boolean { return this.visible }
    isFocused(): boolean { return this.focused }
    isDestroyed(): boolean { return this.destroyed }
    destroy(): void { this.destroyed = true; this.visible = false; this.focused = false }
    setTitle(value: string): void { this.title = value }
  }

  const fakeFs = {
    constants: { O_RDONLY: 0x0000, O_NOFOLLOW: 0x0100, O_NONBLOCK: 0x0004 },
    lstatSync: (path: string): FakeStat => {
      counters.lstat++
      assert.equal(path, target)
      fileState.lstatCalls++
      const changed = fileState.changeIdentityAfterRead && fileState.lstatCalls > 1
      return fileStat(fileState.size, {
        file: fileState.regular && !fileState.symlink,
        symlink: fileState.symlink,
        nlink: fileState.nlink,
        ino: changed ? 10n : 9n,
      })
    },
    realpathSync: (path: string): string => fileState.realpath || path,
    openSync: (path: string): number => {
      counters.open++
      assert.equal(path, target)
      if (fileState.symlink) throw new Error('ELOOP')
      return 41
    },
    fstatSync: (_fd: number): FakeStat => {
      fileState.fstatCalls++
      const changed = fileState.changeIdentityAfterRead && fileState.fstatCalls > 1
      return fileStat(fileState.size, {
        file: fileState.regular && !fileState.symlink,
        symlink: fileState.symlink,
        nlink: fileState.nlink,
        ino: changed ? 10n : 9n,
      })
    },
    readSync: (_fd: number, buffer: Uint8Array, offset: number, length: number, position: number): number => {
      counters.read++
      const count = Math.min(length, fileState.bytes.length - position)
      if (count > 0) Buffer.from(buffer.buffer, buffer.byteOffset, buffer.byteLength).set(fileState.bytes.subarray(position, position + count), offset)
      return count
    },
    closeSync: (_fd: number): void => { counters.close++ },
  }
  const defaultSession = {
    setPermissionRequestHandler: (handler: (...args: unknown[]) => void): void => { permissionRequest = handler },
    setPermissionCheckHandler: (handler: (...args: unknown[]) => boolean): void => { permissionCheck = handler },
  }
  const electron = { app, BrowserWindow: FakeBrowserWindow, session: { defaultSession } }
  const fakeProcess = {
    argv: options.argv ?? ['/private/owned-viewer', '--use-mock-keychain', `--user-data-dir=${profileRoot}/viewer-user-data`],
    env: { HOME: options.home ?? '/Users/taowang' },
    pid: 4321,
    execPath: '/private/owned-viewer/Contents/MacOS/TockTeam Desktop',
    connected: true,
    send: (): void => undefined,
    stdout: { write: (line: string): boolean => { receipts.push(JSON.parse(line) as Record<string, unknown>); return true } },
    on: (name: string, listener: (message: unknown) => void): void => { processListeners.set(name, listener) },
  }
  const requireFake = (name: string): unknown => {
    if (name === 'node:fs') return fakeFs
    if (name === 'node:path') return { join: (...parts: string[]) => parts.join('/').replaceAll('//', '/') }
    if (name === 'node:crypto') return { createHash }
    if (name === 'electron') return electron
    throw new Error(`unexpected module: ${name}`)
  }

  runInNewContext(mainSource, {
    require: requireFake,
    process: fakeProcess,
    Buffer,
    Date: { now: () => clock },
    setTimeout: schedule,
    clearTimeout: cancel,
    __dirname: '/private/owned-viewer/resources/app',
  })

  return {
    app,
    counters,
    defaultSession,
    fileState,
    get permissionRequest() { return permissionRequest },
    get permissionCheck() { return permissionCheck },
    get userData() { return userData },
    emitOpenFile(path: unknown) {
      let prevented = false
      app.emit('open-file', { preventDefault: () => { prevented = true } }, path)
      return prevented
    },
    loaded: () => { resolveLoad?.() },
    messages: processListeners,
    receipts,
    target,
    windows,
    advance,
    destroyWindow: () => windows[0]?.destroy(),
    ready: () => { readyResolve?.() },
  }
}

async function settleViewer(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
  await new Promise<void>(resolve => setImmediate(resolve))
  await Promise.resolve()
  await Promise.resolve()
}

test('waits for a loaded hidden window, then reveals it only for the owned document event', async () => {
  const main = ownedApplicationViewerFiles(profileRoot).get('main.cjs')
  assert.ok(main)
  const harness = createViewerHarness(main)

  assert.equal(harness.emitOpenFile(harness.target), true)
  assert.equal(harness.counters.lstat, 0)
  assert.equal(harness.counters.open, 0)
  assert.equal(harness.counters.read, 0)
  harness.ready()
  await settleViewer()
  assert.equal(harness.windows.length, 1)
  assert.equal(harness.windows[0]?.options.show, false)
  assert.equal(harness.windows[0]?.visible, false)
  assert.equal(harness.receipts.some(receipt => receipt.status === 'ready'), false)

  harness.loaded()
  await settleViewer()
  assert.equal(harness.receipts[0]?.status, 'ready')
  assert.equal(harness.counters.open, 1)
  assert.equal(harness.windows[0]?.visible, true)
  assert.equal(harness.windows[0]?.focused, true)
  assert.deepEqual(harness.receipts[1], {
    type: 'owned-application-viewer',
    status: 'received',
    pid: 4321,
    executable: '/private/owned-viewer/Contents/MacOS/TockTeam Desktop',
    sequence: 1,
    target: harness.target,
    bytes: Buffer.byteLength(ownedApplicationViewerDocument.text),
    sha256: ownedApplicationViewerDocument.sha256,
    visible: true,
    focused: true,
  })
})

test('waits for delayed native visibility and focus while keeping queued document events serial', async () => {
  const main = ownedApplicationViewerFiles(profileRoot).get('main.cjs')
  assert.ok(main)
  const harness = createViewerHarness(main, { activationDelays: { showMs: 25, focusMs: 75 } })
  harness.ready()
  await settleViewer()
  harness.loaded()
  await settleViewer()

  for (let sequence = 0; sequence < 3; sequence++) assert.equal(harness.emitOpenFile(harness.target), true)
  await settleViewer()
  const window = harness.windows[0]
  assert.ok(window)
  assert.equal(harness.counters.open, 1)
  assert.equal(window.showCalls, 1)
  assert.equal(window.focusCalls, 1)
  assert.equal(window.visible, false)
  assert.equal(window.focused, false)
  assert.equal(harness.receipts.filter(receipt => receipt.status === 'received').length, 0)

  for (let step = 0; step < 10 && harness.receipts.filter(receipt => receipt.status === 'received').length < 3; step++) await harness.advance(25)

  const received = harness.receipts.filter(receipt => receipt.status === 'received')
  assert.deepEqual(received.map(receipt => receipt.sequence), [1, 2, 3])
  assert.equal(harness.counters.open, 3)
  assert.equal(window.showCalls, 3)
  assert.equal(window.focusCalls, 3)
  assert.ok(received.every(receipt => receipt.visible === true && receipt.focused === true))
})

test('the chooser viewer reports where it reached while the renderer stays hidden', async () => {
  const main = ownedApplicationViewerFiles(profileRoot, { variant: 'open-with' }).get('main.cjs')
  assert.ok(main)
  const harness = createViewerHarness(main)
  const stages = () => harness.receipts.filter(receipt => receipt.status === 'startup-stage').map(receipt => receipt.stage)

  assert.deepEqual(stages(), ['main-entered'])
  harness.ready()
  await settleViewer()
  assert.deepEqual(stages(), ['main-entered', 'electron-ready', 'window-created'])
  assert.equal(harness.receipts.some(receipt => receipt.status === 'ready'), false)
  harness.loaded()
  await settleViewer()
  const ready = harness.receipts.at(-1)
  assert.equal(ready?.status, 'ready')
  assert.equal(ready.visible, false)
  assert.equal(ready.focused, false)
})

test('the separate chooser viewer accepts only the custom-suffix document from its owned source', async () => {
  const main = ownedApplicationViewerFiles(profileRoot, { variant: 'open-with' }).get('main.cjs')
  assert.ok(main)
  const harness = createViewerHarness(main, { documentBasename: 'owned-document.tockteam-open-proof' })
  harness.ready(); await settleViewer(); harness.loaded(); await settleViewer()
  assert.equal(harness.emitOpenFile(harness.target), true)
  await settleViewer()
  assert.equal(harness.receipts.filter(receipt => receipt.status === 'received').length, 1)
  assert.equal(harness.receipts.some(receipt => receipt.status === 'failed'), false)
  assert.equal(harness.receipts.at(-1)?.target, harness.target)
  for (const documentBasename of ['owned-document.txt', 'foreign.tockteam-open-proof']) {
    const rejected = createViewerHarness(main, { documentBasename })
    rejected.emitOpenFile(rejected.target); await settleViewer()
    assert.equal(rejected.receipts.at(-1)?.error, 'target')
    assert.equal(rejected.counters.open, 0)
  }
  harness.emitOpenFile(harness.target); await settleViewer()
  assert.equal(harness.receipts.filter(receipt => receipt.status === 'received').length, 2)
  harness.emitOpenFile(harness.target); await settleViewer()
  assert.equal(harness.receipts.at(-1)?.error, 'event-limit')
  assert.equal(harness.counters.open, 2, 'Only the two chooser variants may open the test document')
})

test('the chooser viewer declares only its custom type and drops inherited document and URL claims', () => {
  const convert = viewerFixture.ownedOpenWithViewerInfoPlist as (base: Record<string, unknown>) => Record<string, unknown>
  assert.equal(typeof convert, 'function', 'The private viewer copy needs a scoped bundle metadata converter')
  const inherited = {
    CFBundleIdentifier: 'dev.tockteam.desktop', CFBundleName: 'TockTeam Desktop', CFBundleExecutable: 'Electron',
    CFBundleURLTypes: [{ CFBundleURLSchemes: ['tockteam', 'raycast'] }],
    CFBundleDocumentTypes: [{ LSItemContentTypes: ['public.plain-text'], LSHandlerRank: 'Owner' }],
    UTImportedTypeDeclarations: [{ UTTypeIdentifier: 'dev.unrelated.document' }],
    UTExportedTypeDeclarations: [{ UTTypeIdentifier: 'dev.unrelated.export' }],
  }
  const before = JSON.stringify(inherited), result = convert(inherited)
  assert.equal(JSON.stringify(inherited), before, 'The source app metadata remains untouched')
  assert.equal(result.CFBundleExecutable, 'Electron')
  assert.equal(result.CFBundleIdentifier, 'dev.tockteam.owned-open-with-viewer')
  assert.equal(result.CFBundleName, 'TockLauncher File Check')
  assert.equal(result.CFBundleDisplayName, 'TockLauncher File Check')
  assert.equal(Object.hasOwn(result, 'CFBundleURLTypes'), false)
  assert.equal(Object.hasOwn(result, 'UTImportedTypeDeclarations'), false)
  assert.deepEqual(result.CFBundleDocumentTypes, [{ CFBundleTypeName: 'TockTeam Open Proof Document', CFBundleTypeRole: 'Viewer',
    LSHandlerRank: 'Alternate', LSItemContentTypes: ['dev.tockteam.owned-open-with-proof-document'] }])
  assert.deepEqual(result.UTExportedTypeDeclarations, [{ UTTypeIdentifier: 'dev.tockteam.owned-open-with-proof-document',
    UTTypeDescription: 'TockTeam Open Proof Document', UTTypeConformsTo: ['public.data', 'public.content'],
    UTTypeTagSpecification: { 'public.filename-extension': ['tockteam-open-proof'] } }])
  let getters = 0
  assert.throws(() => convert({ get CFBundleName() { getters++; return 'Foreign' } }), /Invalid viewer/u)
  assert.equal(getters, 0)
  for (const invalid of [null, [], new Date(), new Map()]) assert.throws(() => convert(invalid as never), /plain dictionary/u)
  assert.throws(() => convert({ [Symbol('foreign')]: 'Unknown field' }), /Invalid viewer/u)
  assert.throws(() => convert(Object.fromEntries(Array.from({ length: 257 }, (_, index) => ['field' + index, index]))), /Invalid viewer/u)
  assert.throws(() => ownedApplicationViewerFiles(profileRoot, { variant: 'foreign' }), /Unknown owned viewer variant/u)
})

test('bounds activation waiting and emits no receipt after timeout, quit, or window destruction', async () => {
  const main = ownedApplicationViewerFiles(profileRoot).get('main.cjs')
  assert.ok(main)

  const timedOut = createViewerHarness(main, { activationDelays: { focusMs: 3000 } })
  timedOut.ready()
  await settleViewer()
  timedOut.loaded()
  await settleViewer()
  timedOut.emitOpenFile(timedOut.target)
  await settleViewer()
  assert.equal(timedOut.receipts.some(receipt => receipt.status === 'failed'), false)
  assert.equal(timedOut.receipts.some(receipt => receipt.status === 'received'), false)
  await timedOut.advance(2000)
  assert.equal(timedOut.receipts.at(-1)?.error, 'window-state')
  assert.equal(timedOut.receipts.some(receipt => receipt.status === 'received'), false)
  assert.deepEqual(timedOut.app.exited, [1])
  await timedOut.advance(1000)
  assert.equal(timedOut.receipts.some(receipt => receipt.status === 'received'), false)

  const quitting = createViewerHarness(main, { activationDelays: { focusMs: 100 } })
  quitting.ready()
  await settleViewer()
  quitting.loaded()
  await settleViewer()
  quitting.emitOpenFile(quitting.target)
  await settleViewer()
  assert.equal(quitting.receipts.some(receipt => receipt.status === 'failed' || receipt.status === 'received'), false)
  const quitHandler = quitting.messages.get('message')
  assert.ok(quitHandler)
  quitHandler({ type: 'owned-application-viewer-quit' })
  await quitting.advance(25)
  await quitting.advance(100)
  assert.equal(quitting.app.quitCount, 1)
  assert.deepEqual(quitting.app.exited, [])
  assert.equal(quitting.receipts.some(receipt => receipt.status === 'received'), false)

  const destroyed = createViewerHarness(main, { activationDelays: { focusMs: 100 } })
  destroyed.ready()
  await settleViewer()
  destroyed.loaded()
  await settleViewer()
  destroyed.emitOpenFile(destroyed.target)
  await settleViewer()
  assert.equal(destroyed.receipts.some(receipt => receipt.status === 'failed'), false)
  destroyed.destroyWindow()
  await destroyed.advance(25)
  assert.equal(destroyed.receipts.at(-1)?.error, 'window-state')
  assert.equal(destroyed.receipts.some(receipt => receipt.status === 'received'), false)
})

test('rejects noncanonical profile roots and keeps generated viewer resources deterministic and inert', () => {
  for (const invalid of [
    '/tmp/raycast-packaged-desktop.noindex-OpenViewer7',
    '/private/tmp/raycast-packaged-desktop.noindex-OpenViewer7/',
    '/private/tmp/raycast-packaged-desktop.noindex-OpenViewer7/../other',
    '/private/tmp/raycast-packaged-desktop.noindex-OpenViewer7:extra',
  ]) assert.throws(() => ownedApplicationViewerFiles(invalid), /canonical owned packaged-desktop/u)

  const resources = ownedApplicationViewerFiles(profileRoot)
  const packageJson = JSON.parse(resources.get('package.json') ?? '{}') as { main?: string; dependencies?: unknown }
  const html = resources.get('viewer.html') ?? ''
  assert.equal(packageJson.main, 'main.cjs')
  assert.equal(packageJson.dependencies, undefined)
  assert.match(html, /default-src 'none'; style-src 'unsafe-inline'/u)
  assert.match(html, /<pre>Owned application open proof document #1\./u)
  assert.match(html, /Synthetic first-party fixture\.\n<\/pre>/u)
  assert.doesNotMatch(html, /<script\b|\bsrc=|\bhref=/iu)
  assert.match(resources.get('main.cjs') ?? '', /--use-mock-keychain/u)
})

test('uses one sandboxed renderer and denies permissions, navigation, and new windows', async () => {
  const main = ownedApplicationViewerFiles(profileRoot).get('main.cjs')
  assert.ok(main)
  const harness = createViewerHarness(main)
  harness.ready()
  await settleViewer()
  const window = harness.windows[0]
  assert.ok(window)
  const webPreferences = window.options.webPreferences as Record<string, unknown>
  assert.equal(window.options.show, false)
  assert.equal(window.options.width, 600)
  assert.equal(window.options.height, 400)
  assert.equal(webPreferences.nodeIntegration, false)
  assert.equal(webPreferences.contextIsolation, true)
  assert.equal(webPreferences.sandbox, true)
  assert.equal(webPreferences.webSecurity, true)
  assert.equal(webPreferences.preload, undefined)
  assert.equal(window.webContents.windowOpenHandler?.().action, 'deny')

  let navigationPrevented = false
  window.webContents.emit('will-navigate', { preventDefault: () => { navigationPrevented = true } })
  assert.equal(navigationPrevented, true)
  let requestGranted: boolean | undefined
  harness.permissionRequest?.({}, 'anything', (granted: boolean) => { requestGranted = granted })
  assert.equal(requestGranted, false)
  assert.equal(harness.permissionCheck?.({}, 'anything'), false)
  harness.loaded()
  await settleViewer()
  assert.equal(harness.receipts[0]?.status, 'ready')
  assert.equal(harness.receipts[0]?.visible, false)
  assert.equal(harness.receipts[0]?.focused, false)
})

test('refuses foreign, symlink, oversized, changed-identity, and wrong-digest documents without showing the window', async () => {
  const main = ownedApplicationViewerFiles(profileRoot).get('main.cjs')
  assert.ok(main)
  const readyHarness = async (file: ViewerHarnessOptions['file'] = {}) => {
    const harness = createViewerHarness(main, { file })
    harness.ready()
    await settleViewer()
    harness.loaded()
    await settleViewer()
    return harness
  }

  const foreign = await readyHarness()
  assert.equal(foreign.emitOpenFile('/etc/passwd'), true)
  assert.equal(foreign.counters.lstat, 0)
  assert.equal(foreign.counters.open, 0)
  assert.equal(foreign.counters.read, 0)
  assert.equal(foreign.receipts.at(-1)?.error, 'target')
  assert.equal(foreign.windows[0]?.visible, false)

  const malformed = await readyHarness()
  assert.equal(malformed.emitOpenFile(17), true)
  assert.equal(malformed.counters.lstat, 0)
  assert.equal(malformed.counters.open, 0)
  assert.equal(malformed.counters.read, 0)
  assert.equal(malformed.receipts.at(-1)?.error, 'target')
  assert.equal(malformed.windows[0]?.visible, false)

  const symlink = await readyHarness({ symlink: true, regular: false })
  symlink.emitOpenFile(symlink.target)
  await settleViewer()
  assert.equal(symlink.counters.open, 0)
  assert.equal(symlink.counters.read, 0)
  assert.equal(symlink.receipts.at(-1)?.error, 'file-identity')
  assert.equal(symlink.windows[0]?.visible, false)

  const oversized = await readyHarness({ size: 257n })
  oversized.emitOpenFile(oversized.target)
  await settleViewer()
  assert.equal(oversized.counters.open, 0)
  assert.equal(oversized.counters.read, 0)
  assert.equal(oversized.receipts.at(-1)?.error, 'file-too-large')
  assert.equal(oversized.windows[0]?.visible, false)

  const changedHashBytes = Buffer.from(ownedApplicationViewerDocument.text)
  changedHashBytes[0] = changedHashBytes[0]! ^ 1
  const wrongDigest = await readyHarness({ bytes: changedHashBytes })
  wrongDigest.emitOpenFile(wrongDigest.target)
  await settleViewer()
  assert.equal(wrongDigest.counters.open, 1)
  assert.equal(wrongDigest.receipts.at(-1)?.error, 'file-digest')
  assert.equal(wrongDigest.receipts.some(receipt => receipt.status === 'received'), false)
  assert.equal(wrongDigest.windows[0]?.visible, false)

  const hardlink = await readyHarness({ nlink: 2n })
  hardlink.emitOpenFile(hardlink.target)
  await settleViewer()
  assert.equal(hardlink.counters.open, 0)
  assert.equal(hardlink.counters.read, 0)
  assert.equal(hardlink.receipts.at(-1)?.error, 'file-identity')
  assert.equal(hardlink.windows[0]?.visible, false)

  const changedIdentity = await readyHarness({ changeIdentityAfterRead: true })
  changedIdentity.emitOpenFile(changedIdentity.target)
  await settleViewer()
  assert.equal(changedIdentity.receipts.at(-1)?.error, 'file-changed')
  assert.equal(changedIdentity.receipts.some(receipt => receipt.status === 'received'), false)
  assert.equal(changedIdentity.windows[0]?.visible, false)
})

test('accepts at most three document events and treats unknown IPC as fatal', async () => {
  const main = ownedApplicationViewerFiles(profileRoot).get('main.cjs')
  assert.ok(main)
  const limited = createViewerHarness(main)
  limited.ready()
  await settleViewer()
  limited.loaded()
  await settleViewer()

  for (let sequence = 1; sequence <= 3; sequence++) {
    assert.equal(limited.emitOpenFile(limited.target), true)
    await settleViewer()
    assert.equal(limited.receipts.filter(receipt => receipt.status === 'received').length, sequence)
  }
  limited.emitOpenFile(limited.target)
  assert.equal(limited.receipts.at(-1)?.error, 'event-limit')
  assert.equal(limited.app.exited.at(-1), 1)
  assert.equal(limited.receipts.filter(receipt => receipt.status === 'received').length, 3)

  const unknownIpc = createViewerHarness(main)
  const messageHandler = unknownIpc.messages.get('message')
  assert.ok(messageHandler)
  messageHandler({ type: 'other', path: '/etc/passwd' })
  assert.equal(unknownIpc.receipts.at(-1)?.error, 'ipc-message')
  assert.equal(unknownIpc.app.exited.at(-1), 1)

  const quitIpc = createViewerHarness(main)
  const quitHandler = quitIpc.messages.get('message')
  assert.ok(quitHandler)
  quitHandler({ type: 'owned-application-viewer-quit' })
  assert.equal(quitIpc.app.quitCount, 1)
  assert.equal(quitIpc.app.exited.length, 0)
})

test('requires the mock keychain flag first and only its exact owned user-data directory', () => {
  const main = ownedApplicationViewerFiles(profileRoot).get('main.cjs')
  assert.ok(main)
  const invalidArgs = createViewerHarness(main, {
    argv: ['/private/owned-viewer', `--user-data-dir=${profileRoot}/viewer-user-data`, '--use-mock-keychain'],
  })
  assert.equal(invalidArgs.receipts[0]?.error, 'launch-args')
  assert.equal(invalidArgs.windows.length, 0)
  assert.equal(invalidArgs.app.exited[0], 1)

  const wrongHome = createViewerHarness(main, { home: '/tmp/other-home' })
  assert.equal(wrongHome.receipts[0]?.error, 'launch-args')
  assert.equal(wrongHome.windows.length, 0)

  const wrongUserData = createViewerHarness(main, {
    argv: ['/private/owned-viewer', '--use-mock-keychain', `--user-data-dir=${profileRoot}/other-user-data`],
  })
  assert.equal(wrongUserData.receipts[0]?.error, 'launch-args')
  assert.equal(wrongUserData.windows.length, 0)

  const valid = createViewerHarness(main)
  assert.equal(valid.userData, `${profileRoot}/viewer-user-data`)
})
