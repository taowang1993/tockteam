import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
import { requestUserRaycastFileSelection } from '../src/user-raycast-file-picker.ts'

function binding(name: 'chooseFiles' | 'showUserRaycastFormOpenDialog' = 'chooseFiles'): string {
  const source = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  const found: string[] = []
  const visit = (node: ts.Node): void => {
    if (name === 'showUserRaycastFormOpenDialog' && ts.isVariableDeclaration(node) && node.name.getText(source) === name && node.initializer) {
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
    quitting: false,
    trustedRaycastDenyEffectsProofEnabled: false,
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
    quitting: false,
    trustedRaycastDenyEffectsProofEnabled: false,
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
