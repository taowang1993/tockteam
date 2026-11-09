import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import(new URL('../src/trusted-raycast-compat-api.ts?appearance-test', import.meta.url).href).finally(() => hooks.deregister())
const environment = { extensionName: 'appearance-fixture', entryPointName: 'show', entryPointMode: 'view' }
const base = { native: async () => { throw Error('Native effects prohibited') }, selection: async () => '', toast: () => {} }

// This is the public provider seam, not a system-theme or renderer simulation.
test('appearance and its legacy theme alias retain the validated launch snapshot until reconfiguration', () => {
  const supplied = { ...environment, appearance: 'light' }
  api.configureCompatibility({ ...base, environment: supplied })
  assert.equal(api.environment.appearance, 'light'); assert.equal(api.environment.theme, 'light')
  supplied.appearance = 'dark'
  assert.equal(api.environment.appearance, 'light', 'A running command must not follow a mutable provider')
  api.configureCompatibility({ ...base, environment: supplied })
  assert.equal(api.environment.appearance, 'dark'); assert.equal(api.environment.theme, 'dark')
  assert.equal(Object.isFrozen(api.environment), true)
})

test('commands can choose a local fallback when a Raycast-managed service is unavailable', () => {
  api.configureCompatibility({ ...base, environment })
  const opaque = new Proxy({}, { get() { throw Error('Access checks must not inspect the argument') } })
  for (const service of [api.AI, api.BrowserExtension, api.WindowManagement, opaque]) {
    assert.equal(api.environment.canAccess(service), false)
  }
  const result = api.environment.canAccess(api.AI) ? api.AI.ask('Fixture') : 'Local Results'
  assert.equal(result, 'Local Results')
  assert.throws(() => api.AI.ask('Fixture'), /unavailable in TockTeam/)
})

test('missing appearance is explicit and invalid or accessor metadata cannot replace a valid provider', () => {
  api.configureCompatibility({ ...base, environment })
  for (const key of ['appearance', 'theme']) assert.throws(() => api.environment[key], /environment.appearance is not admitted/)
  api.configureCompatibility({ ...base, environment: { ...environment, appearance: 'light' } })
  let reads = 0
  const accessor = Object.defineProperty({ ...environment }, 'appearance', { enumerable: true, get() { reads++; throw Error('Must not read an accessor') } })
  const inherited = Object.assign(Object.create({ appearance: 'dark' }), environment)
  for (const value of [null, false, 1, '', 'system', 'DARK', {}, []]) {
    assert.throws(() => api.configureCompatibility({ ...base, environment: { ...environment, appearance: value } }), /Invalid command environment/)
    assert.equal(api.environment.appearance, 'light')
  }
  for (const value of [accessor, inherited]) {
    assert.throws(() => api.configureCompatibility({ ...base, environment: value }), /Invalid command environment/)
    assert.equal(api.environment.appearance, 'light')
  }
  assert.equal(reads, 0)
  const own = Object.defineProperty({ ...environment }, 'appearance', { value: 'dark' })
  api.configureCompatibility({ ...base, environment: own }); assert.equal(api.environment.appearance, 'dark')
})

test('Main reads the existing launcher appearance owner, not nativeTheme or a second theme loader', () => {
  const source = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  const factories: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && node.expression.getText(source) === 'UserRaycastManager') {
      const options = node.arguments?.[0]
      if (options && ts.isObjectLiteralExpression(options)) for (const property of options.properties) {
        if (ts.isPropertyAssignment(property) && property.name.getText(source) === 'appearanceForSession') factories.push(property.initializer.getText(source))
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source); assert.equal(factories.length, 1, 'Desktop must inject its existing launcher theme owner')
  let mode = 'dark'
  const script = ts.transpileModule(`(${factories[0]})`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
  const read = runInNewContext(script, { launcherThemeProjector: { get: () => ({ mode, skinId: 'jade', revision: 3 }) } }) as () => string
  assert.equal(read(), 'dark'); mode = 'light'; assert.equal(read(), 'light')
})
