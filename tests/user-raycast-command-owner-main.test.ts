import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'

function mainOptions(mode: 'view' | 'no-view' | 'menu-bar') {
  const source = ts.createSourceFile('main.ts', readFileSync(resolve('src/main.ts'), 'utf8'), ts.ScriptTarget.ES2024, true), choices: string[] = []
  const visit = (node: ts.Node): void => { if (ts.isNewExpression(node) && node.expression.getText(source) === 'UserRaycastManager') choices.push(node.arguments![0]!.getText(source)); ts.forEachChild(node, visit) }; visit(source); assert.equal(choices.length, 1)
  const forwarded: unknown[] = [], clipboard: string[] = [], callbacks = { launchCommand: (...args: unknown[]) => { forwarded.push(args) }, onMessage: () => {}, onError: () => {} }
  const hudCalls: unknown[][] = [], userRaycastHud = { present: (...args: unknown[]) => { hudCalls.push(args); return Promise.resolve({ closed: Promise.resolve(), close() {} }) } }
  const install = { fixture: 'Captured Target Install' }
  const denyUnrequestedRead = () => { throw Error('Unrequested catalog or selected-text read') }
  const userRaycastCatalog = { resolveInstall: denyUnrequestedRead, installation: denyUnrequestedRead, idOf: denyUnrequestedRead }
  const userRaycastSelections = {
    forSession: () => async () => { throw Error('Selected-text reads are prohibited in this first-party fixture') },
    targetForSession: () => ({ isCurrent: () => false, pasteClipboard: denyUnrequestedRead }),
  }
  const context = { install, userRaycastInstall: { fixture: 'Unrelated Selected Install' }, userRaycastCatalog, userRaycastSelections,
    trustedRaycastOrigin: { current: undefined }, oauthRegistration: () => undefined,
    trustedCandidateRoot: '/first-party/runtime', runtimePaths: () => ({ nodeBinary: process.execPath }), join, app: { isPackaged: true }, process: { env: {} }, launcherThemeProjector: { get: () => ({ mode: 'dark' }) }, command: { mode, launchType: 'userInitiated' }, callbacks,
    userRaycastHud, userRaycast: { menuActive: true }, trustedRaycastDenyEffectsProofEnabled: false, BrowserWindow: { getAllWindows: () => [] }, clipboard: { writeText: (text: string) => clipboard.push(text), readText: () => clipboard.at(-1) },
  }
  const code = ts.transpileModule(`(${choices[0]})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  return { options: runInNewContext(code, context) as any, forwarded, clipboard, callbacks, install, hudCalls }
}

test('the production Desktop factory connects HUD ownership, close options and exact command mode', async () => {
  for (const mode of ['view', 'no-view', 'menu-bar'] as const) {
    const f = mainOptions(mode)
    assert.equal(typeof f.options.presentHud, 'function', 'Production Desktop does not present an owned HUD')
    const values = [{ webContentsId: 31 }, { title: 'Saved', options: { clearRootSearch: true, popToRootType: 'suspended' }, origin: { extensionId: 'fixture', sessionId: 'session', revision: 3, requestId: 'hud-1' } }, () => true, new AbortController().signal, async () => {}]
    const shown = await f.options.presentHud(...values)
    assert.equal(typeof shown.close, 'function')
    assert.deepEqual(f.hudCalls, [[...values, mode === 'menu-bar']])
  }
})

test('the selected production Desktop factory forwards SDK launch requests into its command owner', async () => {
  const f = mainOptions('view')
  assert.equal(typeof f.options.launchCommand, 'function', 'Production Desktop does not connect SDK command launching')
  assert.equal(f.options.install, f.install, 'Each Manager must receive its captured target, not the globally selected primary')
  const values = [{ webContentsId: 31 }, { extensionId: 'source', command: 'show' }, { name: 'target', type: 'background' }, () => true, new AbortController().signal]
  await f.options.launchCommand(...values); assert.deepEqual(f.forwarded, [values])
})

test('a foreground native adapter cannot borrow the lifetime of another active menu runtime', () => {
  const f = mainOptions('view')
  assert.throws(() => f.options.copyText({ webContentsId: 31 }, 'Never copied'), /unavailable/)
  assert.deepEqual(f.clipboard, [])
  const menu = mainOptions('menu-bar'); menu.options.copyText({ webContentsId: 31 }, 'Owned menu fixture'); assert.deepEqual(menu.clipboard, ['Owned menu fixture'])
})

test('production HUD capture binds the exact launcher document and treats menus as independent owners', () => {
  const source = ts.createSourceFile('main.ts', readFileSync(resolve('src/main.ts'), 'utf8'), ts.ScriptTarget.ES2024, true), choices: string[] = []
  const visit = (node: ts.Node): void => { if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'userRaycastHud') choices.push(node.initializer!.getText(source)); ts.forEachChild(node, visit) }; visit(source); assert.equal(choices.length, 1)
  let visible = true, hides = 0
  const frame = {}, contents = { id: 31, mainFrame: frame, getURL: () => 'file:///owned/launcher.html', isDestroyed: () => false }
  const window = { webContents: contents, isDestroyed: () => false, isVisible: () => visible, getBounds: () => ({ x: 100, y: 200, width: 750, height: 475 }) }
  const ownerArea = { x: 0, y: 0, width: 1512, height: 949 }, menuArea = { x: 1512, y: 0, width: 1920, height: 1080 }, theme = { mode: 'dark', skinId: null, revision: 1 }
  const context = {
    createUserRaycastDesktopHud: (options: unknown) => options, BrowserWindow: { getAllWindows: () => [window] }, quitting: false, trustedRaycastDenyEffectsProofEnabled: false,
    launcherWindowRegistry: { roleOf: (actual: unknown) => actual === window ? 'launcher' : 'workbench' }, launcherController: { hide: () => { hides++; visible = false } }, launcherThemeProjector: { get: () => theme },
    screen: { getDisplayMatching: (bounds: unknown) => { assert.deepEqual(bounds, window.getBounds()); return { workArea: ownerArea } }, getCursorScreenPoint: () => ({ x: 1600, y: 20 }), getDisplayNearestPoint: () => ({ workArea: menuArea }) },
  }
  const configuration = runInNewContext(ts.transpileModule(`(${choices[0]})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context) as any
  assert.equal(configuration.theme(), theme)
  const captured = configuration.captureOwner({ webContentsId: 31 }, false)
  assert.equal(captured.workArea, ownerArea); assert.equal(captured.current(), true)
  captured.hide(); assert.equal(hides, 1); assert.equal(visible, false)
  contents.mainFrame = {}; assert.equal(captured.current(), false); assert.throws(() => captured.hide(), /changed/)
  assert.throws(() => configuration.captureOwner({ webContentsId: 32 }, false), /unavailable/)
  const menu = configuration.captureOwner({ webContentsId: -1 }, true)
  assert.equal(menu.workArea, menuArea); menu.hide(); assert.equal(hides, 1)
  context.trustedRaycastDenyEffectsProofEnabled = true
  assert.equal(menu.current(), false); assert.throws(() => configuration.captureOwner({ webContentsId: -1 }, true), /unavailable/)
})
