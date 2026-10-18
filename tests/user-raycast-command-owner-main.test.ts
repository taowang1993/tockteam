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
  const install = { fixture: 'Captured Target Install' }
  const context = { install, userRaycastInstall: { fixture: 'Unrelated Selected Install' }, trustedCandidateRoot: '/first-party/runtime', runtimePaths: () => ({ nodeBinary: process.execPath }), join, app: { isPackaged: true }, process: { env: {} }, launcherThemeProjector: { get: () => ({ mode: 'dark' }) }, command: { mode, launchType: 'userInitiated' }, callbacks,
    userRaycast: { menuActive: true }, trustedRaycastDenyEffectsProofEnabled: false, BrowserWindow: { getAllWindows: () => [] }, clipboard: { writeText: (text: string) => clipboard.push(text), readText: () => clipboard.at(-1) },
  }
  const code = ts.transpileModule(`(${choices[0]})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  return { options: runInNewContext(code, context) as any, forwarded, clipboard, callbacks, install }
}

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
