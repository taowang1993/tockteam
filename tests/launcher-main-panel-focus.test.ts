import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import ts from 'typescript'

const mainSource = readFileSync(join(process.cwd(), 'src/main.ts'), 'utf8')
const sourceFile = ts.createSourceFile('src/main.ts', mainSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)

function findNode(node: ts.Node, predicate: (candidate: ts.Node) => boolean): ts.Node | undefined {
  if (predicate(node)) return node
  let found: ts.Node | undefined
  node.forEachChild(child => {
    if (found === undefined) found = findNode(child, predicate)
  })
  return found
}

function propertyInitializer(object: ts.ObjectLiteralExpression, name: string): ts.Expression | undefined {
  const property = object.properties.find((candidate): candidate is ts.PropertyAssignment =>
    ts.isPropertyAssignment(candidate) && candidate.name.getText(sourceFile) === name)
  return property?.initializer
}

function controllerOptions(): ts.ObjectLiteralExpression {
  const declaration = findNode(sourceFile, node =>
    ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === 'nextController')
  assert.ok(declaration && ts.isVariableDeclaration(declaration))
  assert.ok(declaration.initializer && ts.isNewExpression(declaration.initializer))
  assert.ok(ts.isIdentifier(declaration.initializer.expression))
  assert.equal(declaration.initializer.expression.text, 'LauncherOverlayController')
  const options = declaration.initializer.arguments?.[0]
  assert.ok(options && ts.isObjectLiteralExpression(options))
  return options
}

function evaluateExpression(expression: ts.Expression, context: object): unknown {
  const javascript = ts.transpileModule(`(${expression.getText(sourceFile)})`, {
    compilerOptions: { target: ts.ScriptTarget.ES2024 },
  }).outputText
  return runInNewContext(javascript, context)
}

function launcherWindowOptions(platform: string): Record<string, unknown> {
  const declaration = findNode(sourceFile, node =>
    ts.isFunctionDeclaration(node) && node.name?.text === 'createLauncherWindow')
  assert.ok(declaration && ts.isFunctionDeclaration(declaration) && declaration.body)
  const constructor = findNode(declaration.body, node =>
    ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'BrowserWindow')
  assert.ok(constructor && ts.isNewExpression(constructor))
  const options = constructor.arguments?.[0]
  assert.ok(options && ts.isObjectLiteralExpression(options))
  return evaluateExpression(options, {
    createLauncherWebPreferences: () => ({ preload: '/fixture/preload.cjs' }),
    currentDir: '/fixture/app',
    LAUNCHER_ROLE: 'launcher',
    launcherInactiveVisualProofEnabled: false,
    process: { platform },
  }) as Record<string, unknown>
}

test('Main does not activate the app when showing the launcher panel', async () => {
  const options = controllerOptions()
  const beforeShow = propertyInitializer(options, 'beforeShow')
  assert.ok(beforeShow && ts.isIdentifier(beforeShow))
  assert.equal(beforeShow.text, 'captureCommandOrigin')

  const focusApp = propertyInitializer(options, 'focusApp')
  const calls = { appFocus: 0 }
  if (focusApp !== undefined) {
    const callback = evaluateExpression(focusApp, {
      app: { focus: () => { calls.appFocus++ } },
      mainWindow: undefined,
      screen: {},
      setImmediate,
    }) as () => void | Promise<void>
    await callback()
  }
  assert.equal(calls.appFocus, 0)
})

test('the launcher stays a focusable panel on macOS and an ordinary window elsewhere', () => {
  const macOptions = launcherWindowOptions('darwin')
  assert.equal(macOptions.type, 'panel')
  assert.equal(macOptions.focusable, true)

  const otherPlatformOptions = launcherWindowOptions('linux')
  assert.equal(otherPlatformOptions.type, undefined)
  assert.equal(otherPlatformOptions.focusable, true)
})
