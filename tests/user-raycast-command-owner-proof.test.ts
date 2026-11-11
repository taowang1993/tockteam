import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Script, runInNewContext } from 'node:vm'
import { join } from 'node:path'
import ts from 'typescript'
import { test } from 'node:test'
// @ts-expect-error First-party reusable owned proof helpers.
import { commandOwnerCommands, commandOwnerMain, waitForCommandOwnerBackground } from '../scripts/user-raycast-command-owner-proof.mjs'
// @ts-expect-error First-party unchanged production binding extractor.
import { argumentMain, argumentMainBindings } from '../scripts/user-raycast-argument-proof.mjs'

test('command ownership proof keeps the default Main extraction and builds only explicit offline first-party commands', () => {
  assert.deepEqual(Object.keys(argumentMainBindings()).sort(), ['files', 'mutate', 'open', 'state'])
  const owner = argumentMainBindings({ commandOwner: true }); assert.match(owner.owner, /^new UserRaycastCommandOwner/); assert.match(owner.close, /closeOwner/)
  const commands = commandOwnerCommands(); assert.deepEqual(Object.keys(commands).sort(), ['background.js', 'show.js', 'target.js'])
  for (const [name, source] of Object.entries(commands)) { assert.equal(typeof source, 'string'); new Script(source as string, { filename: name }); assert.match(source as string, /Network prohibited/) }
})

test('internal-link proof reuses the owned Main fixture with only finite first-party command URLs', () => {
  const commands = commandOwnerCommands({ internalLinks: true })
  assert.deepEqual(Object.keys(commands).sort(), ['background.js', 'show.js', 'target.js'])
  for (const [name, source] of Object.entries(commands)) new Script(source as string, { filename: name })
  assert.match(commands['show.js'], /api\.open\('raycast:\/\/'\)/)
  assert.match(commands['show.js'], /raycast:\/\/extensions\/Fixture%20Author\/command-owner-proof\/target/)
  assert.match(commands['target.js'], /props\.launchContext!==undefined/)
})

for (const [name, generate] of [['arguments', argumentMain], ['command ownership', commandOwnerMain]] as const) test(`${name} proof reads current installation state through the production owner check`, async () => {
  const source = ts.createSourceFile('entry.ts', generate('/private/owned-fixture', {}), ts.ScriptTarget.ES2024, true)
  let state = '', getState = '', generation = ''
  const find = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node)) {
      if (node.name.getText(source) === 'userRaycastState') state = node.initializer!.getText(source)
      if (node.name.getText(source) === 'launcherOwnerGeneration') generation = node.initializer!.getText(source)
    }
    if (ts.isCallExpression(node) && node.expression.getText(source) === 'registerUserRaycastIpcHandlers') {
      for (const property of (node.arguments[0] as ts.ObjectLiteralExpression).properties) if (ts.isPropertyAssignment(property) && property.name.getText(source) === 'getState') getState = property.initializer.getText(source)
    }
    ts.forEachChild(node, find)
  }
  find(source)
  const expected = { installed: true, digest: 'a'.repeat(64), enabled: true, hasPrevious: false }
  const context: Record<string, unknown> = { quitting: false, userRaycastRegistry: undefined, userRaycastSelection: { state: async (current: () => boolean) => { assert.equal(current(), true); return expected } } }
  const evaluate = (code: string): any => runInNewContext(ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context)
  if (generation) context.launcherOwnerGeneration = evaluate(`(${generation})`)
  context.userRaycastState = evaluate(`(${state})`)
  const read = evaluate(`(${getState})`)
  assert.deepEqual(await read(() => true), expected)
  await assert.rejects(read(() => false), /owner changed/)
})

test('command ownership metadata refreshes only the isolated search recorder', async () => {
  const source = ts.createSourceFile('entry.ts', commandOwnerMain('/private/owned-fixture', {}), ts.ScriptTarget.ES2024, true)
  let constructor = ''
  const declarations: Record<string, string> = {}
  const find = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ['rescan', 'launcherRescan'].includes(node.name.getText(source))) declarations[node.name.getText(source)] = node.initializer!.getText(source)
    if (ts.isNewExpression(node) && node.expression.getText(source) === 'UserRaycastCommandOwner') constructor = node.getText(source)
    ts.forEachChild(node, find)
  }
  find(source)
  let options: any
  const proof = { rescans: 0 }, errors: string[] = []
  const context: Record<string, unknown> = { proof, write: () => {}, UserRaycastCommandOwner: class { constructor(value: unknown) { options = value } }, userRaycastCatalog: {}, BrowserWindow: { getAllWindows: () => [] }, appendLog: (_channel: unknown, text: string) => errors.push(text) }
  const evaluate = (code: string): any => runInNewContext(ts.transpileModule(`(${code})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context)
  for (const name of ['rescan', 'launcherRescan']) if (declarations[name]) context[name] = evaluate(declarations[name])
  evaluate(constructor)
  options.onMessage({ webContentsId: 1 }, { type: 'metadata' }, { mode: 'view' })
  await Promise.resolve()
  assert.equal(proof.rescans, 1)
  assert.deepEqual(errors, [])
})

test('Host-backed proof waits never treat an unresolved Promise as a successful predicate', () => {
  const source = ts.createSourceFile('proof.mjs', readFileSync(new URL('../scripts/user-raycast-command-owner-proof.mjs', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true), failures: string[] = []
  const find = (node: ts.Node): void => { if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'waitForFunction') { const callback = node.arguments[0]; if (callback && ts.isArrowFunction(callback) && callback.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.AsyncKeyword)) failures.push(callback.getText(source)) }; ts.forEachChild(node, find) }; find(source)
  assert.deepEqual(failures, [], 'Installed Playwright polls Promise truthiness, not asynchronous Host state')
})

test('background proof waits for a terminal successful outcome, not a merely pending or completed metadata request', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window'); let reads = 0
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { argumentProof: { snapshot: async () => ({ messages: [{ command: 'background', subtitle: 'Background Finished' }], completed: ++reads < 3 ? [] : [{ succeeded: true }] }) } } })
  try { await waitForCommandOwnerBackground({ evaluate: (callback: (expected: number) => Promise<void>, value: number) => callback(value) }, 1); assert.equal(reads, 3) }
  finally { if (previous) Object.defineProperty(globalThis, 'window', previous); else Reflect.deleteProperty(globalThis, 'window') }
})

test('the generated proof supplies the selected Main factory with a per-session application provider that denies native reads', async () => {
  const text = commandOwnerMain('/private/owned-fixture', {}), source = ts.createSourceFile('entry.ts', text, ts.ScriptTarget.ES2024, true)
  const dependencies = new Map<string, string>(), constructors: string[] = []
  const find = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ['launcherProofMode', 'userRaycastApplications'].includes(node.name.getText(source))) {
      dependencies.set(node.name.getText(source), node.initializer!.getText(source))
    }
    if (ts.isNewExpression(node) && node.expression.getText(source) === 'UserRaycastCommandOwner') constructors.push(node.getText(source))
    ts.forEachChild(node, find)
  }
  find(source)
  assert.deepEqual([...dependencies.keys()].sort(), ['launcherProofMode', 'userRaycastApplications'])
  assert.equal(constructors.length, 1)
  let configuration: any, managerOptions: any
  const refuseCatalogRead = () => { throw Error('Catalog reads are prohibited in this first-party fixture') }
  const userRaycastCatalog = { idOf: refuseCatalogRead, installation: refuseCatalogRead, resolveInstall: refuseCatalogRead }
  const context: Record<string, unknown> = { UserRaycastCommandOwner: class { constructor(options: unknown) { configuration = options } }, UserRaycastManager: class { constructor(options: unknown) { managerOptions = options } }, join, userRaycastCatalog, userRaycastInstall: {}, trustedCandidateRoot: '/private/owned-fixture', runtimePaths: () => ({ nodeBinary: process.execPath }), app: { isPackaged: true }, process: { env: {} } }
  const evaluate = (code: string): any => runInNewContext(ts.transpileModule(`(${code})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context)
  for (const [name, initializer] of dependencies) context[name] = evaluate(initializer)
  evaluate(constructors[0]!)
  const targetInstall = { fixture: 'Actual Runtime Installation' }
  configuration.createManager({ mode: 'view', launchType: 'userInitiated' }, { onMessage: () => {}, onError: () => {} }, targetInstall)
  assert.equal(managerOptions.install, targetInstall)
  const read = managerOptions.applicationLookupForSession({ webContentsId: 1 }, 'view')
  await assert.rejects(Promise.resolve().then(() => read({ kind: 'all' }, () => true, new AbortController().signal)), /prohibited/)
})
