import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import ts from 'typescript'

const sourcePromise = readFile(new URL('../src/main.ts', import.meta.url), 'utf8')
type CallbackKind = 'window-open' | 'webview-window-open' | 'will-navigate' | 'ipc-open-external' | 'dispatch-open-external'
const optionalHelpers = new Set(['assertDesktopPresentationAllowed', 'openDesktopExternal', 'openDesktopPath', 'revealDesktopPath', 'showDesktopOpenDialog', 'showDesktopSaveDialog', 'showDesktopMessageBox'])
function parsed(source: string): ts.SourceFile { return ts.createSourceFile('main.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS) }
function compile(source: string): string {
  return ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText
}
function functionNode(source: string, name: string): ts.FunctionDeclaration {
  const file = parsed(source)
  const found = file.statements.filter((node): node is ts.FunctionDeclaration => ts.isFunctionDeclaration(node) && node.body !== undefined && node.name?.text === name)
  assert.equal(found.length, 1, `Expected exactly one top-level ${name} function`)
  return found[0]!
}
function callbackExpression(source: string, kind: CallbackKind): string {
  const file = parsed(source)
  const candidates: ts.Expression[] = []
  if (kind === 'window-open' || kind === 'webview-window-open' || kind === 'will-navigate') {
    const create = functionNode(source, 'createWindow')
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
        && node.expression.expression.getText(file) === (kind === 'webview-window-open' ? 'contents' : 'window.webContents')
        && (((kind === 'window-open' || kind === 'webview-window-open') && node.expression.name.text === 'setWindowOpenHandler')
          || (kind === 'will-navigate' && node.expression.name.text === 'on'
            && node.arguments?.[0]?.getText(file) === "'will-navigate'"))) {
        const candidate = node.arguments[kind === 'will-navigate' ? 1 : 0]
        if (candidate) candidates.push(candidate)
      }
      ts.forEachChild(node, visit)
    }
    visit(create)
  } else if (kind === 'ipc-open-external') {
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
        && node.expression.expression.getText(file) === 'ipcMain' && node.expression.name.text === 'handle'
        && node.arguments?.[0]?.getText(file) === "'desktop:open-external'" && node.arguments[1]) candidates.push(node.arguments[1])
      ts.forEachChild(node, visit)
    }
    visit(file)
  } else {
    const visit = (node: ts.Node): void => {
      if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'DesktopDispatchChannel'
        && node.arguments?.[0] && ts.isObjectLiteralExpression(node.arguments?.[0])) {
        const entry = node.arguments?.[0].properties.filter((p): p is ts.PropertyAssignment => ts.isPropertyAssignment(p) && p.name.getText(file) === 'onCallback')
        assert.equal(entry.length, 1, 'Expected one DesktopDispatchChannel onCallback')
        candidates.push(entry[0]!.initializer)
      }
      ts.forEachChild(node, visit)
    }
    visit(file)
  }
  assert.equal(candidates.length, 1, `Expected exactly one ${kind} callback in its owning source scope`)
  const expression = candidates[0]!
  assert.ok(ts.isArrowFunction(expression) || ts.isFunctionExpression(expression), `${kind} registration must use an inline callback`)
  return expression.getText(file)
}
function extractedHelpers(source: string): string {
  const file = parsed(source)
  return file.statements.filter((node): node is ts.FunctionDeclaration => ts.isFunctionDeclaration(node)
    && node.body !== undefined && node.name !== undefined && optionalHelpers.has(node.name.text)).map(node => node.getText(file)).join('\n')
}
async function route(kind: CallbackKind, hidden: boolean) {
  const source = await sourcePromise
  const shellCalls: string[] = []
  const context = {
    launcherHiddenVisualProofEnabled: hidden,
    shell: { openExternal: async (url: string) => { shellCalls.push(url) } },
    URL,
    assertTrustedMainIpc: (_event: unknown) => {},
    isAllowedRuntimeNavigation: (_url: string, _origin: unknown, _splash: unknown) => false,
    runtimeOrigin: 'http://127.0.0.1', previewOrigin: undefined, splashPath: '/fake/splash', options: { preview: false },
  }
  const expression = callbackExpression(source, kind)
  const code = `${extractedHelpers(source)}\nglobalThis.__callback = (${expression});`
  vm.runInNewContext(compile(code), context, { timeout: 1000 })
  const callback = (context as typeof context & { __callback: (...args: unknown[]) => unknown }).__callback
  const event = { prevented: 0, preventDefault() { this.prevented++ } }
  const validUrl = 'https://example.com/resource'
  let result: unknown, error: unknown
  try {
  if (kind === 'window-open' || kind === 'webview-window-open') result = callback({ url: validUrl })
  else if (kind === 'will-navigate') result = callback(event, validUrl)
  else if (kind === 'ipc-open-external') result = await callback({ sender: { id: 1 } }, validUrl)
  else result = callback(validUrl)
  } catch (failure) { error = failure }
  return { event, result, error, shellCalls }
}

test('hidden window-open route denies the request without opening an external browser', async () => {
  const result = await route('window-open', true)
  assert.equal((result.result as { action: unknown }).action, 'deny')
  assert.deepEqual(Object.keys(result.result as object), ['action'])
  assert.deepEqual(result.shellCalls, [])
})

test('ordinary window-open route preserves one external browser launch and denies the popup', async () => {
  const result = await route('window-open', false)
  assert.equal((result.result as { action: unknown }).action, 'deny')
  assert.deepEqual(Object.keys(result.result as object), ['action'])
  assert.deepEqual(result.shellCalls, ['https://example.com/resource'])
})

test('hidden will-navigate prevents navigation without opening an external browser', async () => {
  const result = await route('will-navigate', true)
  assert.equal(result.event.prevented, 1)
  assert.deepEqual(result.shellCalls, [])
})

test('ordinary will-navigate preserves external browser launch for a rejected URL', async () => {
  const result = await route('will-navigate', false)
  assert.equal(result.event.prevented, 1)
  assert.deepEqual(result.shellCalls, ['https://example.com/resource'])
})

test('hidden trusted IPC open-external rejects without opening an external browser', async () => {
  const result = await route('ipc-open-external', true)
  assert.match(String(result.error), /hidden|unavailable|disabled/iu)
  assert.deepEqual(result.shellCalls, [])
})

test('ordinary trusted IPC open-external preserves one external browser launch', async () => {
  const result = await route('ipc-open-external', false)
  assert.equal(result.result, undefined)
  assert.deepEqual(result.shellCalls, ['https://example.com/resource'])
})

test('hidden Desktop dispatch callback cannot open an external browser', async () => {
  const result = await route('dispatch-open-external', true)
  assert.deepEqual(result.shellCalls, [])
})

test('ordinary Desktop dispatch callback preserves one external browser launch', async () => {
  const result = await route('dispatch-open-external', false)
  assert.deepEqual(result.shellCalls, ['https://example.com/resource'])
})

function ownerAvailability(source: string, ownerName: string): string {
  const file = parsed(source), matches: ts.ObjectLiteralExpression[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === ownerName) {
      assert.equal(node.arguments?.length, 1, `${ownerName} must receive one options object`)
      const arg = node.arguments?.[0]
      assert.ok(arg && ts.isObjectLiteralExpression(arg), `${ownerName} options must be an object literal`)
      matches.push(arg)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  assert.equal(matches.length, 1, `Expected exactly one ${ownerName} setup`)
  const entries = matches[0]!.properties.filter((property): property is ts.PropertyAssignment => ts.isPropertyAssignment(property)
    && property.name.getText(file) === 'isAvailable')
  assert.equal(entries.length, 1, `${ownerName} must define exactly one isAvailable callback`)
  assert.ok(ts.isArrowFunction(entries[0]!.initializer) || ts.isFunctionExpression(entries[0]!.initializer))
  return entries[0]!.initializer.getText(file)
}
async function availability(ownerName: string, hidden: boolean): Promise<boolean> {
  const source = await sourcePromise, callback = ownerAvailability(source, ownerName)
  const context = { launcherHiddenVisualProofEnabled: hidden,
    isEligibleDesktopRevealWindow: () => true }
  vm.runInNewContext(compile(`${extractedHelpers(source)}\nglobalThis.__available = (${callback})();`), context, { timeout: 1000 })
  return (context as typeof context & { __available: boolean }).__available
}

test('hidden DesktopPickerOwner denies native picker availability', async () => {
  assert.equal(await availability('DesktopPickerOwner', true), false)
})

test('ordinary DesktopPickerOwner preserves eligible native picker availability', async () => {
  assert.equal(await availability('DesktopPickerOwner', false), true)
})

test('hidden DesktopMicrophoneOwner denies native microphone availability', async () => {
  assert.equal(await availability('DesktopMicrophoneOwner', true), false)
})

test('ordinary DesktopMicrophoneOwner preserves eligible microphone availability', async () => {
  assert.equal(await availability('DesktopMicrophoneOwner', false), true)
})

test('hidden DesktopPrintExportOwner denies native print and export availability', async () => {
  assert.equal(await availability('DesktopPrintExportOwner', true), false)
})

test('ordinary DesktopPrintExportOwner preserves eligible print and export availability', async () => {
  assert.equal(await availability('DesktopPrintExportOwner', false), true)
})

test('hidden DesktopOpenPathChannel denies native path open availability', async () => {
  assert.equal(await availability('DesktopOpenPathChannel', true), false)
})

test('ordinary DesktopOpenPathChannel preserves eligible path open availability', async () => {
  assert.equal(await availability('DesktopOpenPathChannel', false), true)
})

test('hidden DesktopCopyPathChannel denies native path copy availability', async () => {
  assert.equal(await availability('DesktopCopyPathChannel', true), false)
})

test('ordinary DesktopCopyPathChannel preserves eligible path copy availability', async () => {
  assert.equal(await availability('DesktopCopyPathChannel', false), true)
})

test('hidden DesktopRevealChannel denies native path reveal availability', async () => {
  assert.equal(await availability('DesktopRevealChannel', true), false)
})

test('ordinary DesktopRevealChannel preserves eligible path reveal availability', async () => {
  assert.equal(await availability('DesktopRevealChannel', false), true)
})

for (const hidden of [true, false]) test('webview external popup respects hidden=' + hidden, async () => {
  const result = await route('webview-window-open', hidden)
  assert.equal((result.result as { action: unknown }).action, 'deny')
  assert.deepEqual(result.shellCalls, hidden ? [] : ['https://example.com/resource'])
})

async function publicDialog(name: 'launcherOpenDialog' | 'launcherSaveDialog' | 'selectWorkspacePaths', hidden: boolean) {
  const source = await sourcePromise, calls: string[] = []
  const context = { launcherHiddenVisualProofEnabled: hidden, launcherBrowserFixtureEnabled: false, mainWindow: undefined,
    app: { getPath: () => '/fixture/home' }, normalizeWorkspacePaths: (paths: string[]) => paths,
    dialog: {
      showOpenDialog: async (..._args: unknown[]) => { calls.push('open'); return { canceled: false, filePaths: ['/fixture/selected'] } },
      showSaveDialog: async (..._args: unknown[]) => { calls.push('save'); return { canceled: false, filePath: '/fixture/selected' } },
    }, result: undefined as unknown }
  const snippet = `${extractedHelpers(source)}\n${functionNode(source, name).getText(parsed(source))}\nglobalThis.result = ${name}({ title: 'Fixture' });`
  vm.runInNewContext(compile(snippet), context, { timeout: 1000 })
  let error: unknown, value: unknown
  try { value = await context.result } catch (failure) { error = failure }
  return { calls, error, value }
}

for (const name of ['launcherOpenDialog', 'launcherSaveDialog', 'selectWorkspacePaths'] as const) for (const hidden of [true, false]) {
  test(`${name} native dialog respects hidden=${hidden}`, async () => {
    const result = await publicDialog(name, hidden)
    if (hidden) { assert.match(String(result.error), /hidden|unavailable|disabled/iu); assert.deepEqual(result.calls, []) }
    else { assert.equal(result.error, undefined); assert.deepEqual(result.calls, [name === 'launcherSaveDialog' ? 'save' : 'open']) }
  })
}

function actionExecutor(source: string): string {
  const file = parsed(source), matches: ts.Expression[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'LauncherActionStore') {
      const options = node.arguments?.[0]
      assert.ok(options && ts.isObjectLiteralExpression(options))
      const execute = options.properties.find(value => ts.isPropertyAssignment(value) && value.name.getText(file) === 'execute')
      assert.ok(execute && ts.isPropertyAssignment(execute))
      matches.push(execute.initializer)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  assert.equal(matches.length, 1)
  return matches[0]!.getText(file)
}

for (const hidden of [true, false]) test('built-in action dispatch respects hidden=' + hidden, async () => {
  let calls = 0
  const source = await sourcePromise, context = {
    launcherHiddenVisualProofEnabled: hidden,
    USER_RAYCAST_SHORTCUT_HANDLER: 'shortcut', USER_RAYCAST_SEARCH_HANDLER: 'installed', USER_RAYCAST_FALLBACK_HANDLER: 'fallback',
    TRUSTED_RAYCAST_TRUST_HANDLER: 'trust', trustedRaycastCommands: [], trustedRaycastFirstUse: { cancel: () => {} },
    userRaycastSearch: { isRefreshNowAction: () => false, isRefreshAction: () => false },
    coreSearch: { executeAction: async () => { calls++; return { handled: true } } },
    normalizeLauncherActionResult: (value: unknown) => value, result: undefined as unknown,
  }
  vm.runInNewContext(compile(`${extractedHelpers(source)}\nconst target = (${actionExecutor(source)}); globalThis.result = target({ handlerKey: 'fixture-native', owner: { webContentsId: 41 } });`), context, { timeout: 1000 })
  let error: unknown
  try { await context.result } catch (failure) { error = failure }
  if (hidden) { assert.match(String(error), /hidden|unavailable|disabled/iu); assert.equal(calls, 0) }
  else { assert.equal(error, undefined); assert.equal(calls, 1) }
})

for (const hidden of [true, false]) test('tray visibility respects hidden=' + hidden, async () => {
  const source = await sourcePromise, calls: boolean[] = []
  const context = { launcherHiddenVisualProofEnabled: hidden, launcherTrayOwner: { setVisible: (value: boolean) => { calls.push(value) } },
    appendLog: () => { throw new Error('Unexpected tray failure') } }
  vm.runInNewContext(compile(functionNode(source, 'setLauncherTrayVisible').getText(parsed(source)) + '\nsetLauncherTrayVisible(true);'), context, { timeout: 1000 })
  assert.deepEqual(calls, [!hidden])
})

for (const name of ['openDesktopExternal', 'openDesktopPath', 'revealDesktopPath', 'showDesktopOpenDialog', 'showDesktopSaveDialog', 'showDesktopMessageBox'] as const) {
  for (const hidden of [true, false]) test(`${name} preserves native arguments and respects hidden=${hidden}`, async () => {
    const source = await sourcePromise, calls: unknown[][] = []
    const first = name.startsWith('showDesktop') ? { owner: 'owned-window' } : '/fixture/target'
    const second = { title: 'Fixture', activate: true }
    const args = name === 'openDesktopPath' || name === 'revealDesktopPath' ? [first] : [first, second]
    const native = (...values: unknown[]) => { calls.push(values); return Promise.resolve(undefined) }
    const context = { launcherHiddenVisualProofEnabled: hidden, args,
      shell: { openExternal: native, openPath: native, showItemInFolder: native },
      dialog: { showOpenDialog: native, showSaveDialog: native, showMessageBox: native }, result: undefined as unknown }
    vm.runInNewContext(compile(`${extractedHelpers(source)}\nglobalThis.result = Promise.resolve().then(() => ${name}(...args));`), context, { timeout: 1000 })
    let error: unknown
    try { await context.result } catch (failure) { error = failure }
    if (hidden) { assert.match(String(error), /hidden|unavailable|disabled/iu); assert.deepEqual(calls, []) }
    else { assert.equal(error, undefined); assert.equal(calls.length, 1); assert.equal(calls[0]!.length, args.length); for (let index = 0; index < args.length; index++) assert.equal(calls[0]![index], args[index]) }
  })
}

async function applicationMenu(hidden: boolean, platform = 'darwin') {
  const source = await sourcePromise, calls: unknown[][] = [], templateMarker = { menu: 'fixture' }
  const context = {
    launcherHiddenVisualProofEnabled: hidden,
    labels: () => { calls.push(['labels']); return {} },
    desktopInfo: () => { calls.push(['info']); return { dshHome: '/fixture/home' } },
    ensureDesktopProfile: (_home: string) => { calls.push(['profile']); return { profileDir: '/fixture/profile' } },
    PRODUCT_NAME: 'Fixture', process: { platform },
    finderAccess: { label: 'Request Finder Access…' },
    Menu: {
      buildFromTemplate: (template: unknown[]) => { calls.push(['build', template]); return templateMarker },
      setApplicationMenu: (menu: unknown) => { calls.push(['set', menu]) },
    },
  }
  vm.runInNewContext(compile(functionNode(source, 'buildMenu').getText(parsed(source)) + '\nbuildMenu(finderAccess);'), context, { timeout: 1000 })
  return { calls, templateMarker }
}

test('only Mac application menus offer the injected Finder access item', async () => {
  for (const platform of ['darwin', 'win32', 'linux']) {
    const { calls } = await applicationMenu(false, platform)
    const template = calls[3]![1] as { submenu?: { label?: string }[] }[]
    const matches = template[0]!.submenu!.filter(item => item.label === 'Request Finder Access…')
    assert.equal(matches.length, platform === 'darwin' ? 1 : 0)
  }
})

test('hidden mode cannot construct or reinstall the native application menu', async () => {
  assert.deepEqual((await applicationMenu(true)).calls, [])
})

test('ordinary mode preserves native application menu roles and installation', async () => {
  const { calls, templateMarker } = await applicationMenu(false)
  assert.deepEqual(calls.map(call => call[0]), ['labels', 'info', 'profile', 'build', 'set'])
  assert.equal(calls[4]![1], templateMarker)
  const template = calls[3]![1] as { role?: string; submenu?: { role?: string; label?: string }[] }[]
  assert.ok(template.flatMap(item => item.submenu ?? []).some(item => item.role === 'about'))
  assert.ok(template.flatMap(item => item.submenu ?? []).some(item => item.role === 'toggleDevTools'))
  assert.ok(template.flatMap(item => item.submenu ?? []).some(item => item.label === 'Copy Diagnostics'))
})

function readyMenuPrefix(source: string): string {
  const file = parsed(source), statements = functionNode(source, 'bootstrap').body!.statements
  const ready = statements.findIndex(statement => ts.isExpressionStatement(statement)
    && ts.isAwaitExpression(statement.expression) && ts.isCallExpression(statement.expression.expression)
    && statement.expression.expression.expression.getText(file) === 'app.whenReady')
  assert.ok(ready >= 0, 'Expected one direct readiness boundary in bootstrap')
  const nextInfo = statements.findIndex((statement, index) => index > ready && ts.isVariableStatement(statement)
    && statement.declarationList.declarations.some(declaration => ts.isIdentifier(declaration.name) && declaration.name.text === 'info'))
  assert.ok(nextInfo > ready && nextInfo - ready <= 5, 'Extract only the bounded readiness prefix before startup work')
  return statements.slice(ready, nextInfo).map(statement => statement.getText(file)).join('\n')
}

for (const hidden of [true, false]) test('bootstrap default menu suppression respects hidden=' + hidden, async () => {
  const source = await sourcePromise, calls: unknown[][] = []
  const context = {
    launcherHiddenVisualProofEnabled: hidden,
    app: { whenReady: async () => { calls.push(['ready']) } },
    Menu: { setApplicationMenu: (menu: unknown) => { calls.push(['set', menu]) } },
    launcherNodeSqliteAvailable: () => { calls.push(['sqlite']); return true },
    result: undefined as unknown,
  }
  vm.runInNewContext(compile('globalThis.result = (async () => {\n' + readyMenuPrefix(source) + '\n})();'), context, { timeout: 1000 })
  await context.result
  assert.deepEqual(calls, hidden ? [['ready'], ['set', null], ['sqlite']] : [['ready'], ['sqlite']])
})

function bootstrapFailureCallback(source: string): string {
  const file = parsed(source), callbacks: ts.Expression[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
      && node.expression.name.text === 'catch' && node.expression.expression.getText(file) === 'bootstrap()') {
      const callback = node.arguments[0]
      assert.ok(callback && ts.isArrowFunction(callback), 'Bootstrap failure must have one inline handler')
      callbacks.push(callback)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  assert.equal(callbacks.length, 1)
  return callbacks[0]!.getText(file)
}

for (const hidden of [true, false]) for (const ready of [true, false]) {
  test(`startup failure suppresses default menus before its splash with hidden=${hidden}, ready=${ready}`, async () => {
    const source = await sourcePromise, calls: unknown[][] = [], splashOptions: { error?: boolean; detail?: string }[] = []
    const context = {
      launcherHiddenVisualProofEnabled: hidden,
      process: { stderr: { write: (_text: string) => {} } }, appendLog: () => {},
      app: { isReady: () => ready, whenReady: async () => { calls.push(['ready']) } },
      Menu: { setApplicationMenu: (menu: unknown) => { calls.push(['set', menu]) } },
      showSplash: async (options: { error?: boolean; detail?: string }) => { calls.push(['splash']); splashOptions.push(options) },
      result: undefined as unknown,
    }
    vm.runInNewContext(compile('globalThis.result = (' + bootstrapFailureCallback(source) + ')("fixture startup failure");'), context, { timeout: 1000 })
    await context.result
    const expected: unknown[][] = []
    if (!ready) expected.push(['ready'])
    if (hidden) expected.push(['set', null])
    expected.push(['splash'])
    assert.deepEqual(calls, expected)
    assert.equal(splashOptions.length, 1)
    assert.equal(splashOptions[0]!.error, true)
    assert.equal(splashOptions[0]!.detail, 'fixture startup failure')
  })
}

test('the Mac menu bar icon shares the explicit Finder request when the Dock icon is hidden', async () => {
  const source = await sourcePromise
  const script = compile(functionNode(source, 'initializeLauncherTray').getText(parsed(source)) + '\ninitializeLauncherTray();')
  let requests = 0
  const request = { label: 'Request Finder Access…', click: () => { requests++ } }
  for (const [platform, access, expected] of [
    ['darwin', request, true],
    ['darwin', undefined, false],
    ['win32', request, false],
    ['linux', request, false],
  ] as const) {
    let rows: { label?: string; click?: () => void }[] = []
    vm.runInNewContext(script, {
      process: { platform }, launcherTrayOwner: undefined, launcherFinderAccess: access,
      PRODUCT_NAME: 'TockTeam', windowIconPath: () => '/fixture/icon',
      nativeImage: { createFromPath: () => ({ resize: () => ({}) }) },
      SingleOwnedTray: class { constructor(create: () => unknown) { create() } },
      Tray: class {
        setToolTip() {}
        setContextMenu(menu: typeof rows) { rows = menu }
        on() {}
      },
      Menu: { buildFromTemplate: (menu: typeof rows) => menu },
    }, { timeout: 1000 })
    const index = rows.findIndex(row => row.label === 'Show TockLauncher')
    assert.ok(index >= 0)
    assert.equal(rows.filter(row => row.label === request.label).length, expected ? 1 : 0)
    if (expected) assert.equal(rows[index + 1], request)
    assert.equal(rows[index + (expected ? 2 : 1)]?.label, 'Settings')
  }
  assert.equal(requests, 0)
})
