import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
import { resolveLauncherProofMode } from '../src/launcher-proof-mode.ts'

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
  const launcherProofMode = resolveLauncherProofMode({ isPackaged: true, argv: [], packagedSmokeEnabled: false,
    inactiveRequested: false, foregroundApprovalRequested: false, applicationOpenApprovalRequested: false,
    clipboardApprovalRequested: false, hiddenRequested: false, denyEffectsRequested: false,
    ipcConnected: false, nonce: undefined, explicitUserDataDir: false, userDataDir: '' })
  const context = { install, userRaycastInstall: { fixture: 'Unrelated Selected Install' }, userRaycastCatalog, userRaycastSelections,
    trustedRaycastOrigin: { current: undefined }, oauthRegistration: () => undefined,
    trustedCandidateRoot: '/first-party/runtime', runtimePaths: () => ({ nodeBinary: process.execPath }), join, app: { isPackaged: true }, process: { env: {} }, launcherThemeProjector: { get: () => ({ mode: 'dark' }) }, command: { mode, launchType: 'userInitiated' }, callbacks,
    userRaycastHud, userRaycast: { menuActive: true }, launcherProofMode, trustedRaycastDenyEffectsProofEnabled: false,
    BrowserWindow: { getAllWindows: () => [] }, clipboard: { writeText: (text: string) => clipboard.push(text), readText: () => clipboard.at(-1) },
  }
  const code = ts.transpileModule(`(${choices[0]})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  return { options: runInNewContext(code, context) as any, forwarded, clipboard, callbacks, install, hudCalls }
}

test('the production Desktop factory connects HUD ownership, close options and exact command mode', async () => {
  for (const mode of ['view', 'no-view', 'menu-bar'] as const) {
    const f = mainOptions(mode)
    const owner = { webContentsId: 31 }, candidate = { command: 'show', digest: 'a'.repeat(64), extensionId: 'fixture', title: 'Fixture' }
    assert.equal(typeof f.options.presentHudForSession, 'function', 'Production Desktop does not provide a session-owned HUD')
    const present = f.options.presentHudForSession(owner, mode, candidate)
    assert.equal(typeof present, 'function', 'Production Desktop did not bind the HUD presenter to its session')
    const values = [owner, { title: 'Saved', options: { clearRootSearch: true, popToRootType: 'suspended' }, origin: { extensionId: 'fixture', sessionId: 'session', revision: 3, requestId: 'hud-1' } }, () => true, new AbortController().signal, async () => {}]
    const shown = await present(...values)
    assert.equal(typeof shown.close, 'function')
    const current = f.hudCalls[0]![2]
    assert.ok(typeof current === 'function')
    assert.equal(current(), true, 'A current session owner must remain authorized')
    const mismatchedOwner = { ...owner, webContentsId: 32 }
    const mismatchedValues = [mismatchedOwner, ...values.slice(1)]
    await present(...mismatchedValues)
    const mismatchedCurrent = f.hudCalls[1]![2]
    assert.ok(typeof mismatchedCurrent === 'function')
    assert.equal(mismatchedCurrent(), false, 'A presenter must reject a different session owner')
    const staleValues = [owner, values[1], () => false, ...values.slice(3)]
    await present(...staleValues)
    const staleCurrent = f.hudCalls[2]![2]
    assert.ok(typeof staleCurrent === 'function')
    assert.equal(staleCurrent(), false, 'A presenter must reject a stale session')
    assert.deepEqual(f.hudCalls.map(call => [...call.slice(0, 2), ...call.slice(3)]), [
      [...values.slice(0, 2), ...values.slice(3), mode === 'menu-bar', false],
      [...mismatchedValues.slice(0, 2), ...mismatchedValues.slice(3), mode === 'menu-bar', false],
      [...staleValues.slice(0, 2), ...staleValues.slice(3), mode === 'menu-bar', false],
    ])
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
