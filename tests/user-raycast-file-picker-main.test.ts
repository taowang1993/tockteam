import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
import * as proofModes from '../src/launcher-proof-mode.ts'
import { requestUserRaycastFileSelection } from '../src/user-raycast-file-picker.ts'

function binding(name: 'chooseFiles' | 'showUserRaycastFormOpenDialog' | 'launcherProofMode' = 'chooseFiles'): string {
  const source = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  const found: string[] = []
  const visit = (node: ts.Node): void => {
    if (name !== 'chooseFiles' && ts.isVariableDeclaration(node) && node.name.getText(source) === name && node.initializer) {
      found.push(node.initializer.getText(source))
    }
    if (name === 'chooseFiles' && ts.isNewExpression(node) && node.expression.getText(source) === 'UserRaycastManager') {
      const options = node.arguments?.[0]
      if (options && ts.isObjectLiteralExpression(options)) for (const property of options.properties) if (ts.isPropertyAssignment(property) && property.name.getText(source) === 'chooseFiles') found.push(property.initializer.getText(source))
    }
    ts.forEachChild(node, visit)
  }
  visit(source); assert.equal(found.length, 1, 'Production Main needs one FilePicker binding for ' + name)
  return ts.transpileModule(`(${found[0]})`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
}

const proofUserDataDir = '/private/tmp/raycast-packaged-desktop.noindex-Picker1/user-data'
const foregroundProof = () => proofModes.resolveLauncherProofMode({
  isPackaged: true, packagedSmokeEnabled: true, inactiveRequested: false, foregroundApprovalRequested: true,
  denyEffectsRequested: true, ipcConnected: true, nonce: 'a'.repeat(64), explicitUserDataDir: true, userDataDir: proofUserDataDir,
  argv: ['electron', proofModes.LAUNCHER_INSTALLED_FIRST_USE_FLAG, '--user-data-dir=' + proofUserDataDir, proofModes.LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG],
})
const proofOrigin = Object.freeze({ extensionId: proofModes.LAUNCHER_OWNED_FILE_PICKER_FIXTURE.extensionId, digest: proofModes.LAUNCHER_OWNED_FILE_PICKER_FIXTURE.digest, command: 'check-files', sessionId: 'a1234567-b123-4123-8123-123456789abc', mode: 'view', launchType: 'userInitiated' })

function ownedPicker(mode: proofModes.LauncherProofMode = foregroundProof(), denyEffects = true) {
  const state = { focused: true, current: true, destroyed: false, contentsDestroyed: false, role: 'launcher', held: 0, mainFrame: {}, url: 'file:///private/fixture-only/launcher.html', onOpen: () => {}, result: { canceled: true, filePaths: [] as string[] } }
  const window = { isDestroyed: () => state.destroyed, isFocused: () => state.focused, webContents: { id: 17, isDestroyed: () => state.contentsDestroyed, getURL: () => state.url, get mainFrame() { return state.mainFrame } } }
  const calls: unknown[][] = []
  const context = {
    quitting: false, trustedRaycastDenyEffectsProofEnabled: denyEffects, launcherProofMode: mode,
    isOwnedFilePickerProofOrigin: proofModes.isOwnedFilePickerProofOrigin,
    launcherWindowRegistry: { roleOf: (actual: unknown) => actual === window ? state.role : undefined },
    launcherController: { retainForDialog: (id: number) => { assert.equal(id, 17); state.held++; return () => { state.held-- } } },
    BrowserWindow: { getAllWindows: () => [window] }, requestUserRaycastFileSelection,
    showUserRaycastFormOpenDialog: async (...args: unknown[]) => { calls.push(args); state.onOpen(); return state.result },
  }
  const choose = runInNewContext(binding(), context) as (...args: unknown[]) => Promise<unknown>
  const call = (origin: unknown = proofOrigin, signal = new AbortController().signal, owner = { webContentsId: 17 }) => choose(owner, { canChooseFiles: true }, () => state.current, signal, origin)
  return { call, state, calls, context, window }
}

test('Main admits the owned FilePicker only after parsing the explicit foreground marker', () => {
  const env = { TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF: '1', TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE: 'a'.repeat(64) } as Record<string, string | undefined>
  const context = {
    ...proofModes,
    app: { isPackaged: true, commandLine: { hasSwitch: () => true, getSwitchValue: () => proofUserDataDir } },
    launcherHiddenVisualProofRequest: undefined, launcherPackagedSmokeEnabled: true,
    process: { connected: true, send: () => {}, env, argv: ['electron', proofModes.LAUNCHER_INSTALLED_FIRST_USE_FLAG, '--user-data-dir=' + proofUserDataDir, proofModes.LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG] },
  }
  env[proofModes.LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV] = '1'
  assert.deepEqual(runInNewContext(binding('launcherProofMode'), context), foregroundProof())
  for (const marker of [undefined, '0', 'yes']) {
    env[proofModes.LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV] = marker
    assert.throws(() => runInNewContext(binding('launcherProofMode'), context), /file-picker proof/u)
  }
  env[proofModes.LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV] = '1'
  context.process.argv.pop()
  env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF = '1'
  assert.throws(() => runInNewContext(binding('launcherProofMode'), context), /approval requires its dedicated mode/u)
})

test('Main limits the owned FilePicker to the pinned current command and focused owner', async () => {
  for (const command of proofModes.LAUNCHER_OWNED_FILE_PICKER_FIXTURE.commands) {
    const f = ownedPicker()
    const controller = new AbortController()
    assert.equal(await f.call({ ...proofOrigin, command }, controller.signal), null)
    assert.equal(f.calls.length, 1); assert.equal(f.calls[0]![0], f.window); assert.equal(f.calls[0]![2], controller.signal)
  }
  for (const patch of [{ extensionId: 'foreign' }, { digest: 'f'.repeat(64) }, { command: 'other' }, { mode: 'menu-bar' }, { mode: 'no-view' }, { launchType: 'background' }]) {
    const f = ownedPicker()
    await assert.rejects(f.call({ ...proofOrigin, ...patch }), /unavailable/u)
    assert.equal(f.calls.length, 0)
  }
  for (const key of ['focused', 'current', 'destroyed', 'contentsDestroyed'] as const) {
    const f = ownedPicker(); f.state[key] = key === 'destroyed' || key === 'contentsDestroyed'
    await assert.rejects(f.call(), /unavailable/u); assert.equal(f.calls.length, 0)
  }
  const wrongOwner = ownedPicker()
  await assert.rejects(wrongOwner.call(proofOrigin, undefined, { webContentsId: 99 }), /unavailable/u); assert.equal(wrongOwner.calls.length, 0)
  const quitting = ownedPicker(); quitting.context.quitting = true
  await assert.rejects(quitting.call(), /unavailable/u); assert.equal(quitting.calls.length, 0)
  const aborted = ownedPicker(), controller = new AbortController(); controller.abort()
  await assert.rejects(aborted.call(proofOrigin, controller.signal), /unavailable/u); assert.equal(aborted.calls.length, 0)
  const missingOrigin = ownedPicker()
  await assert.rejects(missingOrigin.call(null), /unavailable/u); assert.equal(missingOrigin.calls.length, 0)
  const inactive = ownedPicker({ installedFirstUse: true, inactive: true, hidden: false })
  await assert.rejects(inactive.call(), /unavailable/u); assert.equal(inactive.calls.length, 0)
  const wrongRole = ownedPicker(); wrongRole.state.role = 'settings'
  await assert.rejects(wrongRole.call(), /unavailable/u); assert.equal(wrongRole.calls.length, 0)
  const ordinary = ownedPicker({ installedFirstUse: false, inactive: false, hidden: false }, false); ordinary.state.focused = false
  assert.equal(await ordinary.call({ ...proofOrigin, extensionId: 'ordinary' }), null); assert.equal(ordinary.calls.length, 1)
})

test('Main checks owned FilePicker focus immediately before opening and retains its result after sheet focus', async () => {
  const queued = ownedPicker(), pending = queued.call(); queued.state.focused = false
  await assert.rejects(pending, /unavailable/u); assert.equal(queued.calls.length, 0)
  const changedRole = ownedPicker(), changedRolePending = changedRole.call(); changedRole.state.role = 'settings'
  await assert.rejects(changedRolePending, /unavailable/u); assert.equal(changedRole.calls.length, 0)
  const opened = ownedPicker(); opened.state.result = { canceled: false, filePaths: ['/private/fixture-only/selected.txt'] }
  opened.state.onOpen = () => { opened.state.focused = false }
  assert.deepEqual(await opened.call(), ['/private/fixture-only/selected.txt']); assert.equal(opened.calls.length, 1)
  for (const key of ['current', 'destroyed', 'contentsDestroyed'] as const) {
    const f = ownedPicker(); f.state.onOpen = () => { f.state[key] = key !== 'current' }
    await assert.rejects(f.call(), /unavailable/u); assert.equal(f.calls.length, 1)
  }
  const aborted = ownedPicker(), controller = new AbortController(); aborted.state.onOpen = () => controller.abort()
  await assert.rejects(aborted.call(proofOrigin, controller.signal), /cancelled|unavailable/u); assert.equal(aborted.calls.length, 1)
  for (const change of [
    (f: ReturnType<typeof ownedPicker>) => { f.state.role = 'settings' },
    (f: ReturnType<typeof ownedPicker>) => { f.state.mainFrame = {} },
    (f: ReturnType<typeof ownedPicker>) => { f.state.url = 'file:///private/fixture-only/replacement.html' },
    (f: ReturnType<typeof ownedPicker>) => { f.window.webContents = { ...f.window.webContents } },
  ]) {
    const f = ownedPicker(); f.state.onOpen = () => change(f)
    await assert.rejects(f.call(), /unavailable/u); assert.equal(f.calls.length, 1)
  }
})

test('production file selection is bound to the current launcher window and finite native dialog flags', async () => {
  const calls: unknown[] = [], window = { isDestroyed: () => false, webContents: { id: 17, isDestroyed: () => false } }
  const controller = new AbortController()
  const show = async (actual: unknown, options: unknown, signal?: AbortSignal) => {
    assert.equal(actual, window)
    assert.equal(signal, controller.signal, 'The Form dialog provider must receive the original request signal')
    calls.push(options)
    return { canceled: true, filePaths: [] }
  }
  const context = {
    ...proofModes,
    quitting: false,
    trustedRaycastDenyEffectsProofEnabled: false,
    launcherProofMode: { installedFirstUse: false, inactive: false, hidden: false },
    launcherWindowRegistry: { roleOf: () => undefined },
    BrowserWindow: { getAllWindows: () => [window] },
    showUserRaycastFormOpenDialog: show,
    requestUserRaycastFileSelection,
  }
  const choose = runInNewContext(binding(), context), { signal } = controller
  await choose({ webContentsId: 17 }, { canChooseFiles: true, canChooseDirectories: true, showHiddenFiles: true, allowMultipleSelection: true }, () => true, signal)
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [{ title: 'Choose Files or Folders', properties: ['openFile', 'openDirectory', 'showHiddenFiles', 'multiSelections', 'dontAddToRecent'] }])
  for (const [actual, current] of [[{ webContentsId: 99 }, () => true], [{ webContentsId: 17 }, () => false]] as const) await assert.rejects(choose(actual, {}, current, signal), /unavailable/i)
  context.trustedRaycastDenyEffectsProofEnabled = true; await assert.rejects(choose({ webContentsId: 17 }, {}, () => true, signal), /unavailable/i)
  context.trustedRaycastDenyEffectsProofEnabled = false
  context.quitting = true; await assert.rejects(choose({ webContentsId: 17 }, {}, () => true, signal), /unavailable/i)
  assert.equal(calls.length, 1, 'Invalid, stale and verification-denied owners never open a dialog')
})

test('production file selection keeps dialog custody until an aborted native dialog settles', async () => {
  const window = { isDestroyed: () => false, webContents: { id: 17, isDestroyed: () => false } }
  const firstDialogDeferred = Promise.withResolvers<{ canceled: boolean; filePaths: string[] }>()
  const firstDialogStarted = Promise.withResolvers<void>()
  let dialogCalls = 0
  const context = {
    ...proofModes,
    quitting: false,
    trustedRaycastDenyEffectsProofEnabled: false,
    launcherProofMode: { installedFirstUse: false, inactive: false, hidden: false },
    launcherWindowRegistry: { roleOf: () => undefined },
    BrowserWindow: { getAllWindows: () => [window] },
    showUserRaycastFormOpenDialog: async (actual: unknown, _options: unknown) => {
      assert.equal(actual, window)
      dialogCalls++
      if (dialogCalls === 1) { firstDialogStarted.resolve(); return firstDialogDeferred.promise }
      return { canceled: true, filePaths: [] }
    },
    requestUserRaycastFileSelection,
  }
  const choose = runInNewContext(binding(), context)
  const firstController = new AbortController()
  const firstChoice = choose({ webContentsId: 17 }, { canChooseFiles: true }, () => true, firstController.signal)
  try {
    await firstDialogStarted.promise
    firstController.abort()
    await assert.rejects(firstChoice, /cancelled/i, 'Abort must revoke the result promptly while the dialog remains open')

    await assert.rejects(
      choose({ webContentsId: 17 }, { canChooseFiles: true }, () => true, new AbortController().signal),
      /unavailable/i,
      'A replacement Form request must be refused while the first owned window dialog is still open',
    )
    assert.equal(dialogCalls, 1, 'A refused replacement must not call the dialog provider')
  } finally {
    firstDialogDeferred.resolve({ canceled: false, filePaths: ['/private/late-file.txt'] })
    await new Promise(resolve => setImmediate(resolve))
  }

  assert.equal(await choose({ webContentsId: 17 }, { canChooseFiles: true }, () => true, new AbortController().signal), null)
  assert.equal(dialogCalls, 2, 'A new Form request is allowed after the original dialog settles')
})

test('the native Mac panel uses the presentation guard and the exact packaged dialog bridge', async () => {
  const calls: unknown[] = [], window = {}, signal = new AbortController().signal
  const options = { title: 'Choose Files', properties: ['openFile', 'dontAddToRecent'] }
  let hidden = true
  const context = {
    process: { platform: 'darwin' },
    trustedCandidateRoot: '/private/fixture-dist',
    join,
    assertDesktopPresentationAllowed: () => { if (hidden) throw Error('Native presentation is unavailable') },
    showUserRaycastMacFileDialog: async (...args: unknown[]) => { calls.push(args.slice(0, 4)) },
    showDesktopOpenDialog: async (...args: unknown[]) => { calls.push(args) },
  }
  const show = runInNewContext(binding('showUserRaycastFormOpenDialog'), context)
  assert.throws(() => show(window, options, signal), /Native presentation is unavailable/u)
  assert.deepEqual(calls, [])
  hidden = false
  await show(window, options, signal)
  context.process.platform = 'linux'
  await show(window, options, signal)
  assert.deepEqual(calls, [
    ['/private/fixture-dist/user-raycast/file-dialog-native.node', window, options.properties, signal],
    [window, options],
  ])
})

test('FilePicker keeps its launcher visible until the original native sheet settles, including after abort', async () => {
  let held = 0, visible = true
  const blur = () => { if (held === 0) visible = false }
  const window = { isDestroyed: () => false, webContents: { id: 17, isDestroyed: () => false } }
  const started = Promise.withResolvers<void>(), native = Promise.withResolvers<{ canceled: boolean; filePaths: string[] }>()
  const context = {
    ...proofModes,
    quitting: false, trustedRaycastDenyEffectsProofEnabled: false,
    launcherProofMode: { installedFirstUse: false, inactive: false, hidden: false },
    launcherWindowRegistry: { roleOf: (actual: unknown) => actual === window ? 'launcher' : undefined },
    launcherController: { retainForDialog: (id: number) => { assert.equal(id, 17); held++; return () => { held-- } } },
    BrowserWindow: { getAllWindows: () => [window] }, requestUserRaycastFileSelection,
    showUserRaycastFormOpenDialog: async () => { started.resolve(); blur(); return native.promise },
  }
  const choose = runInNewContext(binding(), context), controller = new AbortController()
  const choice = choose({ webContentsId: 17 }, { canChooseFiles: true }, () => true, controller.signal)
  void choice.catch(() => {})
  try {
    await started.promise
    assert.equal(visible, true, 'Opening the native sheet must not hide the launcher on blur')
    assert.equal(held, 1)
    controller.abort()
    await assert.rejects(choice, /cancelled/u)
    blur(); assert.equal(visible, true, 'Logical abort keeps the window held until native completion')
    assert.equal(held, 1)
    native.resolve({ canceled: false, filePaths: ['/private/fixture-only/late.txt'] })
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(held, 0)
    blur(); assert.equal(visible, false, 'Normal hide-on-blur resumes after the original sheet settles')
  } finally {
    native.resolve({ canceled: true, filePaths: [] })
    await choice.catch(() => {})
    await new Promise(resolve => setImmediate(resolve))
  }
})

test('FilePicker releases its launcher on native failure and refuses an unavailable launcher owner', async () => {
  const failed = ownedPicker()
  failed.state.onOpen = () => { assert.equal(failed.state.held, 1); throw Error('Fixture native failure') }
  await assert.rejects(failed.call(), /Fixture native failure/u)
  assert.equal(failed.state.held, 0)
  for (const launcherController of [undefined, { retainForDialog: () => { throw Error('Dialog owner is unavailable') } }]) {
    const unavailable = ownedPicker()
    const choose = runInNewContext(binding(), { ...unavailable.context, launcherController })
    await assert.rejects(choose({ webContentsId: 17 }, { canChooseFiles: true }, () => true, new AbortController().signal, proofOrigin), /unavailable/u)
    assert.equal(unavailable.calls.length, 0)
  }
  const otherWindow = ownedPicker({ installedFirstUse: false, inactive: false, hidden: false }, false)
  otherWindow.state.role = 'settings'
  assert.equal(await otherWindow.call(), null)
  assert.equal(otherWindow.state.held, 0)
  assert.equal(otherWindow.calls.length, 1)
})
