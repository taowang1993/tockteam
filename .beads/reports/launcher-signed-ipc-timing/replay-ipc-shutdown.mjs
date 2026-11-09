import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import ts from '/Users/taowang/projects/tockteam/node_modules/typescript/lib/typescript.js'
import { registerWorkbenchLauncherIpcHandlers } from '/Users/taowang/projects/tockteam/src/launcher-window-ipc.ts'
import { allowsTrustedMainIpc, originOf } from '/Users/taowang/projects/tockteam/src/permissions.ts'
import { createLauncherThemeProjector } from '/Users/taowang/projects/tockteam/src/launcher-theme.ts'

const sourcePath = '/Users/taowang/projects/tockteam/src/main.ts'
const source = readFileSync(sourcePath, 'utf8')
const sourceSha256 = hash('sha256', source)
assert.equal(sourceSha256, '60b679042c95b459fc2be08694c079192c33ea20164e9bdb6e49bc444dfc30c6')
const ast = ts.createSourceFile(sourcePath, source, ts.ScriptTarget.ESNext, true)
const names = ['assertTrustedMainIpc', 'requestSecureQuit', 'stopRuntimeAndChannels']
const declarations = ast.statements.filter(node => ts.isFunctionDeclaration(node) && names.includes(node.name?.text))
assert.equal(declarations.length, names.length)
let theme, dispatch
function visit(node) {
  if (ts.isCallExpression(node)) {
    if (node.expression.getText(ast) === 'registerWorkbenchLauncherIpcHandlers') {
      assert.equal(theme, undefined)
      const options = node.arguments[0]
      assert.ok(ts.isObjectLiteralExpression(options))
      theme = options.properties.find(property => ts.isPropertyAssignment(property) && property.name.getText(ast) === 'syncTheme')?.initializer
    }
    if (node.expression.getText(ast) === 'ipcMain.handle' && ts.isStringLiteral(node.arguments[0]) && node.arguments[0].text === 'desktop:tocktutor-dispatch-next') {
      assert.equal(dispatch, undefined)
      dispatch = node.arguments[1]
    }
  }
  ts.forEachChild(node, visit)
}
visit(ast)
assert.ok(theme && dispatch && ts.isArrowFunction(theme) && ts.isArrowFunction(dispatch))

const themeChannel = 'launcher:theme-sync'
const dispatchChannel = 'desktop:tocktutor-dispatch-next'
const location = 'http://127.0.0.1:45123'
const frame = Object.freeze({ url: location + '/owned-fixture' })
const sender = { id: 7, isDestroyed: () => false, mainFrame: frame }
const event = { sender, senderFrame: frame }
const window = { webContents: sender, isDestroyed: () => false }
const calls = []
const handlers = new Map()
const ipcMain = { handle: (channel, handler) => { assert.ok(!handlers.has(channel)); handlers.set(channel, handler) },
  removeHandler: channel => { handlers.delete(channel); if (channel === themeChannel) calls.push('Theme Handler Removed') } }
const settingsEntered = Promise.withResolvers(), settingsRelease = Promise.withResolvers()
const runtimeEntered = Promise.withResolvers(), runtimeRelease = Promise.withResolvers()
const stopped = { stop: async () => {} }
let dispatchPolls = 0
const context = {
  originOf, allowsTrustedMainIpc, AbortController, mainWindow: window, runtimeOrigin: location, runtimeUrl: new URL(location), process: {},
  workbenchRouteDelivery: { isReady: current => current === window }, workbenchReadyGeneration: 1, workbenchGeneration: 1,
  launcherThemeProjector: createLauncherThemeProjector(), broadcastLauncherTheme: value => calls.push('Theme ' + value.mode),
  mainDispatchPolls: new Map(), dispatchConsumerId: () => 'Fixture Consumer',
  watchMainDispatch: () => () => { calls.push('Poll Retired') },
  desktopDispatchChannel: { next: async () => { dispatchPolls++; return undefined } },
  secureTeardownExitCode: 0, secureTeardownPromise: undefined, secureTeardownReady: false, quitting: false,
  userRaycastLinksReady: true, userRaycastLinks: { cancel: () => {} }, invalidateAllLauncherProviders: () => {},
  launcherWorkflow: { waitForIdle: async () => {} }, runtimeStartGate: { close() {}, invalidate() {}, pending: undefined },
  launcherLifecycle: undefined, launcherController: undefined, launcherIpcDisposer: undefined,
  workbenchLauncherIpcDisposer: undefined, launcherUpdater: undefined,
  closeLauncherSettingsOperations: () => { settingsEntered.resolve(); return settingsRelease.promise },
  launcherCoreFlush: undefined, launcherCustomBrowser: undefined, launcherPersistence: undefined, runtimeStopPromise: undefined,
  invalidateWorkbenchReadiness: () => { context.workbenchReadyGeneration = -1 },
  runtime: { stop: () => { calls.push('Runtime Stop Entered'); runtimeEntered.resolve(); return runtimeRelease.promise } },
  desktopPrintExportChannel: stopped, desktopPopOutChannel: stopped, desktopMicrophoneChannel: stopped,
  stopDesktopDispatchChannel: async () => {}, desktopCallerChannel: stopped, desktopPickerChannel: stopped, desktopRevealChannel: stopped,
  desktopOpenPathChannel: stopped, desktopCopyPathChannel: stopped, trustedRaycastChannel: stopped, stopPreviewSurface: async () => {},
  marketplaceAgentGateway: undefined, launcherClipboardCleanup: undefined, logStream: undefined, appendLog: () => assert.fail('Unexpected teardown error'),
  app: { quit: () => { assert.equal(context.secureTeardownReady, true); calls.push('Normal Quit') }, exit: () => assert.fail('Expected normal quit') },
}
const code = declarations.map(node => node.getText(ast)).join('\n') +
  '\n;({ assertTrustedMainIpc, requestSecureQuit, syncTheme: ' + theme.getText(ast) + ', dispatch: ' + dispatch.getText(ast) + ' })'
const js = ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
const actual = runInNewContext(js, context, { timeout: 2000 })
context.workbenchLauncherIpcDisposer = registerWorkbenchLauncherIpcHandlers({
  ipcMain, assertTrustedMainIpc: actual.assertTrustedMainIpc, syncTheme: actual.syncTheme,
  controller: { getState: () => assert.fail('Unexpected state request'), show: () => assert.fail('Unexpected show request') },
})
ipcMain.handle(dispatchChannel, actual.dispatch)
const invoke = async (channel, ...args) => {
  const handler = handlers.get(channel)
  if (handler === undefined) throw Error("No handler registered for '" + channel + "'")
  return await handler(event, ...args)
}
assert.equal((await invoke(themeChannel, { mode: 'dark', skinId: null })).ok, true)
assert.equal(await invoke(dispatchChannel), null)
assert.equal(dispatchPolls, 1)
const quit = actual.requestSecureQuit('visual-proof')
try {
  await settingsEntered.promise
  assert.equal(context.quitting, true)
  assert.equal(context.runtimeOrigin, location)
  assert.ok(handlers.has(dispatchChannel))
  await assert.rejects(invoke(themeChannel, { mode: 'light', skinId: null }), /No handler registered for 'launcher:theme-sync'/u)
  assert.equal(await invoke(dispatchChannel), null)
  assert.equal(dispatchPolls, 2)
  settingsRelease.resolve()
  await runtimeEntered.promise
  assert.equal(context.runtimeOrigin, undefined)
  assert.equal(context.mainWindow, window)
  assert.equal(sender.isDestroyed(), false)
  assert.equal(event.senderFrame, frame)
  await assert.rejects(invoke(dispatchChannel), /Desktop IPC sender is unavailable/u)
  assert.equal(dispatchPolls, 2, 'denial must precede polling or delivery')
  assert.equal(context.mainDispatchPolls.size, 0)
} finally {
  settingsRelease.resolve()
  runtimeRelease.resolve()
  await quit
}
assert.deepEqual(calls, ['Theme dark', 'Poll Retired', 'Theme Handler Removed', 'Poll Retired', 'Runtime Stop Entered', 'Normal Quit'])
console.log(JSON.stringify({ sourceSha256, themeWorksBeforeQuit: true, dispatchWorksBeforeQuit: true,
  themeRefusedAfterHandlerRemoval: true, dispatchStillAcceptedBeforeOriginRetirement: true,
  dispatchRefusedAfterOriginRetirementWithSameFrame: true, noPollAfterRefusal: true, normalQuit: true, calls, liveTimingMeasured: false }, null, 2))
