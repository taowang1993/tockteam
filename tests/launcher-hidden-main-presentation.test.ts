import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import ts from 'typescript'
import {
  LAUNCHER_OWNED_APPLICATION_OPEN_APPROVED_ENV,
  LAUNCHER_OWNED_CLIPBOARD_APPROVED_ENV,
  LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV,
  LAUNCHER_OWNED_KEYBOARD_SESSION_FOREGROUND_APPROVED_ENV,
  LAUNCHER_OWNED_PREFERENCE_PICKERS_FOREGROUND_APPROVED_ENV,
  resolveLauncherProofMode,
} from '../src/launcher-proof-mode.ts'

const mainUrl = new URL('../src/main.ts', import.meta.url)
const nonce = 'a'.repeat(64)
const sourcePromise = readFile(mainUrl, 'utf8')
function statementsBetween(source: string, firstName: string, lastName: string): string {
  const file = ts.createSourceFile('main.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const statements = file.statements.filter(ts.isVariableStatement)
  const first = statements.findIndex(statement => statement.declarationList.declarations.some(d => ts.isIdentifier(d.name) && d.name.text === firstName))
  const last = statements.findIndex(statement => statement.declarationList.declarations.some(d => ts.isIdentifier(d.name) && d.name.text === lastName))
  assert.ok(first >= 0, `Could not locate ${firstName} declaration`)
  assert.ok(last >= first, `Could not locate ${lastName} declaration after ${firstName}`)
  return source.slice(statements[first]!.getStart(file), statements[last]!.end)
}
function functionSource(source: string, name: string, prefixThroughReady = false): string {
  const file = ts.createSourceFile('main.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const fn = file.statements.find(statement => ts.isFunctionDeclaration(statement) && statement.name?.text === name)
  assert.ok(fn && ts.isFunctionDeclaration(fn) && fn.body, `Could not locate ${name} function`)
  if (!prefixThroughReady) return source.slice(fn.getStart(file), fn.end)
  const body = fn.body.statements
  const readyIndex = body.findIndex(statement => statement.getText(file).includes("once('ready-to-show'"))
  const returnIndex = body.findIndex((statement, index) => index > readyIndex && ts.isReturnStatement(statement) && statement.expression?.getText(file) === 'window')
  assert.ok(readyIndex >= 0, `Could not locate ready-to-show presentation in ${name}`)
  assert.ok(returnIndex > readyIndex, `Could not locate return window after ready-to-show in ${name}`)
  const end = body[readyIndex]!.end
  return source.slice(fn.getStart(file), end) + '\nreturn window\n}'
}
function transpile(source: string): string {
  return ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText
}
const proofResolver = resolveLauncherProofMode as unknown as (options: Readonly<{
  isPackaged: boolean; argv: readonly string[]; packagedSmokeEnabled: boolean; inactiveRequested: boolean;
  hiddenRequested: boolean; denyEffectsRequested: boolean; ipcConnected: boolean; nonce: string | undefined
}>) => Readonly<{ installedFirstUse: boolean; inactive: boolean; hidden: boolean }>

async function evaluateConfig(env: Record<string, string | undefined> = {}, patch: { packaged?: boolean; packagedSmoke?: boolean; argv?: string[]; connected?: boolean } = {}) {
  const source = await sourcePromise
  const extracted = statementsBetween(source, 'launcherOsFixtureEnabled', 'launcherProofMode')
  const fakeProcess = { argv: patch.argv ?? ['electron'], env: { ...env }, connected: patch.connected ?? true, send: () => true, platform: 'linux' }
  const app = { isPackaged: patch.packaged ?? false, commandLine: { appendSwitch: () => {}, hasSwitch: () => false, getSwitchValue: () => '' } }
  const context = { app, process: fakeProcess, launcherPackagedSmokeEnabled: false,
    LAUNCHER_OWNED_APPLICATION_OPEN_APPROVED_ENV, LAUNCHER_OWNED_CLIPBOARD_APPROVED_ENV, LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV, LAUNCHER_OWNED_KEYBOARD_SESSION_FOREGROUND_APPROVED_ENV, LAUNCHER_OWNED_PREFERENCE_PICKERS_FOREGROUND_APPROVED_ENV,
    resolveLauncherProofMode: proofResolver }
  const prefix = `const launcherPackagedSmokeEnabled = ${patch.packagedSmoke ?? false};\n`
  vm.runInNewContext(transpile(prefix + extracted + '\nglobalThis.__result = launcherProofMode;'), context, { timeout: 1000 })
  return context as typeof context & { __result?: { inactive: boolean; hidden: boolean; installedFirstUse: boolean } }
}

test('hidden proof flag enables hidden mode only with the complete development proof envelope', async () => {
  const state = await evaluateConfig({ TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF: '1', TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF: '1',
    TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF: '1', TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE: nonce })
  assert.equal(state.__result?.hidden, true)
  assert.equal(state.__result?.inactive, true)
})

test('missing hidden flag leaves ordinary development mode unchanged', async () => {
  const state = await evaluateConfig({})
  assert.equal(state.__result?.hidden, false)
  assert.equal(state.__result?.inactive, false)
})

test('old inactive visual proof mode remains inactive without becoming hidden', async () => {
  const state = await evaluateConfig({ TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF: '1', TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF: '1',
    TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE: nonce })
  assert.equal(state.__result?.inactive, true)
  assert.equal(state.__result?.hidden, false)
})

test('explicit zero hidden flag is rejected', async () => {
  await assert.rejects(() => evaluateConfig({ TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF: '0', TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF: '1',
    TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF: '1', TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE: nonce }))
})

test('textual true hidden flag is rejected', async () => {
  await assert.rejects(() => evaluateConfig({ TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF: 'true', TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF: '1',
    TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF: '1', TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE: nonce }))
})

test('packaged hidden proof mode is rejected', async () => {
  await assert.rejects(() => evaluateConfig({ TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF: '1', TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF: '1',
    TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF: '1', TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE: nonce }, { packaged: true }))
})

test('installed first-use cannot be combined with hidden proof mode', async () => {
  await assert.rejects(() => evaluateConfig({ TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF: '1', TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF: '1',
    TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF: '1', TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE: nonce },
  { packaged: true, packagedSmoke: true, argv: ['electron', '--tockteam-launcher-installed-first-use-smoke'] }))
})

class FakeBrowserWindow {
  static options: Record<string, unknown>[] = []
  static instances: FakeBrowserWindow[] = []
  readonly webContents = { id: 44, setZoomFactor: (_factor: number) => {} }
  readonly counts = { focus: 0, maximize: 0, show: 0, showInactive: 0 }
  readonly listeners = new Map<string, () => void>()
  constructor(options: Record<string, unknown>) { FakeBrowserWindow.options.push(options); FakeBrowserWindow.instances.push(this) }
  once(event: string, listener: () => void): void { this.listeners.set(event, listener) }
  on(): void {}
  maximize(): void { this.counts.maximize++ }
  show(): void { this.counts.show++ }
  showInactive(): void { this.counts.showInactive++ }
  focus(): void { this.counts.focus++ }
  fireReady(): void { this.listeners.get('ready-to-show')?.() }
}
function createWindowFixture(hidden: boolean, inactive: boolean) {
  FakeBrowserWindow.options = []; FakeBrowserWindow.instances = []
  const screen = { getAllDisplays: () => [{ id: 1, internal: false, bounds: { x: 0, y: 0, width: 1000, height: 800 } }],
    getPrimaryDisplay: () => ({ id: 1, bounds: { x: 0, y: 0, width: 1000, height: 800 } }) }
  const context = { BrowserWindow: FakeBrowserWindow, screen, nativeTheme: { shouldUseDarkColors: false },
    launcherHiddenVisualProofEnabled: hidden, launcherInactiveVisualProofEnabled: inactive, PRODUCT_NAME: 'TockTeam',
    windowIconPath: () => undefined, preloadPath: '/fake/preload', DEFAULT_UI_ZOOM_FACTOR: 1,
    process: { platform: 'linux' } }
  return { context, create: async () => {
    const source = await sourcePromise, snippet = functionSource(source, 'createWindow', true)
    vm.runInNewContext(transpile(snippet), context, { timeout: 1000 })
    return (context as typeof context & { createWindow(options?: object): FakeBrowserWindow }).createWindow()
  } }
}

test('hidden generic window is constructed with native presentation disabled', async () => {
  const fixture = createWindowFixture(true, true), window = await fixture.create()
  const options = FakeBrowserWindow.options[0]!
  assert.equal(options.show, false); assert.equal(options.focusable, false)
  assert.equal(options.fullscreenable, false); assert.equal(options.maximizable, false)
})

test('hidden generic ready event never presents or maximizes', async () => {
  const fixture = createWindowFixture(true, true), window = await fixture.create()
  window.fireReady()
  assert.deepEqual(window.counts, { focus: 0, maximize: 0, show: 0, showInactive: 0 })
})

test('ordinary generic window keeps maximize and show behavior', async () => {
  const fixture = createWindowFixture(false, false), window = await fixture.create()
  assert.equal(FakeBrowserWindow.options[0]!.show, false)
  window.fireReady()
  assert.deepEqual(window.counts, { focus: 0, maximize: 1, show: 1, showInactive: 0 })
})

test('legacy inactive generic window keeps inactive presentation and avoids maximize', async () => {
  const fixture = createWindowFixture(false, true), window = await fixture.create()
  window.fireReady()
  assert.deepEqual(window.counts, { focus: 0, maximize: 0, show: 0, showInactive: 1 })
})

function existingWindow() {
  const calls = { focus: 0, restore: 0, show: 0, loadURL: 0 }
  return { calls, window: { isDestroyed: () => false, isMinimized: () => true, restore: () => { calls.restore++ },
    show: () => { calls.show++ }, focus: () => { calls.focus++ }, loadURL: async () => { calls.loadURL++ } } }
}
function evaluateWorkbench(name: 'activateWorkbench' | 'ensureWorkbenchWindow', hidden: boolean) {
  const existing = existingWindow()
  const context = { launcherHiddenVisualProofEnabled: hidden, mainWindow: existing.window, runtimeUrl: { href: 'http://127.0.0.1/' },
    createWindow: () => { throw new Error('unexpected native window construction') }, assignMainWindow: () => { throw new Error('unexpected assign') },
    showSplash: () => { throw new Error('unexpected splash') }, flushQueuedOpenRequests: () => {}, appendLog: () => {},
    isEligibleDesktopRevealWindow: () => true }
  return { existing, invoke: async () => {
    const source = await sourcePromise
    vm.runInNewContext(transpile(functionSource(source, name)), context, { timeout: 1000 })
    const fn = (context as typeof context & Record<string, () => unknown>)[name]
    assert.equal(typeof fn, 'function')
    return await fn!()
  } }
}

test('hidden activateWorkbench leaves an existing native window untouched', async () => {
  const fixture = evaluateWorkbench('activateWorkbench', true)
  await fixture.invoke()
  assert.deepEqual(fixture.existing.calls, { focus: 0, restore: 0, show: 0, loadURL: 0 })
})

test('ordinary activateWorkbench restores, shows, and focuses an existing window', async () => {
  const fixture = evaluateWorkbench('activateWorkbench', false)
  await fixture.invoke()
  assert.deepEqual(fixture.existing.calls, { focus: 1, restore: 1, show: 1, loadURL: 0 })
})

test('hidden ensureWorkbenchWindow leaves an existing native window untouched', async () => {
  const fixture = evaluateWorkbench('ensureWorkbenchWindow', true)
  await fixture.invoke()
  assert.deepEqual(fixture.existing.calls, { focus: 0, restore: 0, show: 0, loadURL: 0 })
})

test('ordinary ensureWorkbenchWindow restores, shows, and focuses an existing window', async () => {
  const fixture = evaluateWorkbench('ensureWorkbenchWindow', false)
  await fixture.invoke()
  assert.deepEqual(fixture.existing.calls, { focus: 1, restore: 1, show: 1, loadURL: 0 })
})

test('ordinary packaged first-use configuration retains its dedicated admission', async () => {
  const state = await evaluateConfig({ TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF: '1',
    TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF: '1', TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE: nonce },
    { packaged: true, packagedSmoke: true, argv: ['electron', '--tockteam-launcher-installed-first-use-smoke'] })
  assert.equal(state.__result?.installedFirstUse, true)
  assert.equal(state.__result?.hidden, false)
})

test('Main cannot admit hidden mode without a connected parent', async () => {
  await assert.rejects(() => evaluateConfig({ TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF: '1',
    TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF: '1', TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF: '1',
    TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE: nonce }, { connected: false }))
})

function initializer(source: string, name: string, property: string, kind: 'call' | 'new'): string | undefined {
  const file = ts.createSourceFile('main.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const matches: ts.ObjectLiteralExpression[] = []
  const visit = (node: ts.Node): void => {
    if ((kind === 'call' && ts.isCallExpression(node) || kind === 'new' && ts.isNewExpression(node))
      && ts.isIdentifier(node.expression) && node.expression.text === name) {
      const argument = node.arguments?.[0]
      if (argument && ts.isObjectLiteralExpression(argument)) matches.push(argument)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  assert.equal(matches.length, 1, 'Expected exactly one owned proof/controller setup')
  const entry = matches[0]!.properties.find(value => ts.isPropertyAssignment(value) && value.name.getText(file) === property)
  return entry && ts.isPropertyAssignment(entry) ? entry.initializer.getText(file) : undefined
}

test('Main passes hidden mode to the existing observer and controller', async () => {
  const source = await sourcePromise
  assert.equal(initializer(source, 'installLauncherFocusProof', 'hidden', 'call'), 'launcherHiddenVisualProofEnabled')
  assert.equal(initializer(source, 'LauncherOverlayController', 'hiddenProof', 'new'), 'launcherHiddenVisualProofEnabled')
})

for (const hidden of [true, false]) test('dock presentation respects hidden=' + hidden, async () => {
  const calls = { show: 0, hide: 0 }
  const context = { launcherHiddenVisualProofEnabled: hidden, process: { platform: 'darwin' },
    app: { dock: { show: () => { calls.show++ }, hide: () => { calls.hide++ } } },
    appendLog: () => { throw new Error('Unexpected dock error') } }
  vm.runInNewContext(transpile(functionSource(await sourcePromise, 'setLauncherDockVisible') + '\nsetLauncherDockVisible(true);'), context, { timeout: 1000 })
  assert.equal(calls.show, hidden ? 0 : 1)
})

function ownedMethod(source: string, name: 'focus' | 'open'): string {
  const file = ts.createSourceFile('main.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const matches: ts.MethodDeclaration[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isMethodDeclaration(node) && node.name.getText(file) === name
      && node.parameters[0]?.name.getText(file) === (name === 'focus' ? 'windowId' : 'relativePath')) matches.push(node)
    ts.forEachChild(node, visit)
  }
  visit(file)
  assert.equal(matches.length, 1)
  return matches[0]!.getText(file)
}

for (const hidden of [true, false]) test('pop-out focus respects hidden=' + hidden, async () => {
  const calls = { show: 0, focus: 0 }
  const window = { isDestroyed: () => false, show: () => { calls.show++ }, focus: () => { calls.focus++ } }
  const context = { launcherHiddenVisualProofEnabled: hidden, popOutWindows: new Map([['owned', window]]), result: undefined as unknown }
  const snippet = `const target = { ${ownedMethod(await sourcePromise, 'focus')} }; globalThis.result = target.focus('owned');`
  vm.runInNewContext(transpile(snippet), context, { timeout: 1000 })
  assert.equal(context.result, !hidden)
  assert.deepEqual(calls, { show: hidden ? 0 : 1, focus: hidden ? 0 : 1 })
})

for (const hidden of [true, false]) test('pop-out loading keeps native presentation consistent with hidden=' + hidden, async () => {
  const calls = { show: 0 }, options: Record<string, unknown>[] = []
  const window = { webContents: { id: 55, setWindowOpenHandler: () => {}, on: () => {},
    executeJavaScript: async () => {}, getURL: () => 'http://127.0.0.1/tocktutor/proof.md' },
    once: () => {}, loadURL: async () => {}, show: () => { calls.show++ }, isDestroyed: () => false, destroy: () => {} }
  const context = { launcherHiddenVisualProofEnabled: hidden, runtimeUrl: new URL('http://127.0.0.1/'),
    runtimeOrigin: 'http://127.0.0.1', preloadPath: '/fake/preload', URL,
    popOutWindows: new Map(), popOutRouteTokens: new Map(), originOf: (value: string) => new URL(value).origin,
    BrowserWindow: class { constructor(value: Record<string, unknown>) { options.push(value); return window } },
    result: undefined as unknown }
  const snippet = `const target = { ${ownedMethod(await sourcePromise, 'open')} }; globalThis.result = target.open('proof.md', 'owned-token', () => {});`
  vm.runInNewContext(transpile(snippet), context, { timeout: 1000 })
  assert.equal(await context.result, '55')
  assert.equal(options[0]!.show, false)
  if (hidden) for (const key of ['focusable', 'fullscreenable', 'maximizable']) assert.equal(options[0]![key], false)
  assert.equal(calls.show, hidden ? 0 : 1)
})

for (const hidden of [true, false]) test('launcher shortcut registration respects hidden=' + hidden, async () => {
  let registrations = 0
  const context = { launcherHiddenVisualProofEnabled: hidden, launcherProofMode: { installedFirstUse: false },
    globalShortcut: { register: () => { registrations++; return true }, unregister: () => { throw new Error('Unexpected unregister') } },
    result: undefined as unknown }
  const source = await sourcePromise, registration = initializer(source, 'LauncherOverlayController', 'globalShortcut', 'new')
  assert.ok(registration)
  vm.runInNewContext(transpile(`const target = (${registration}); globalThis.result = target.register('Alt+Space', () => {});`), context, { timeout: 1000 })
  assert.equal(context.result, !hidden)
  assert.equal(registrations, hidden ? 0 : 1)
})

test('hidden browser callback rejects before creating a browser or opening an external URL', async () => {
  const source = await sourcePromise, file = ts.createSourceFile('main.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const matches: ts.PropertyAssignment[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isPropertyAssignment(node) && node.name.getText(file) === 'openGoogleTranslate') matches.push(node)
    ts.forEachChild(node, visit)
  }
  visit(file)
  assert.equal(matches.length, 1)
  const context = { launcherHiddenVisualProofEnabled: true, result: undefined as unknown }
  const snippet = `const target = (${matches[0]!.initializer.getText(file)}); globalThis.result = target('https://example.invalid/');`
  vm.runInNewContext(transpile(snippet), context, { timeout: 1000 })
  await assert.rejects(Promise.resolve(context.result), /hidden/iu)
})
