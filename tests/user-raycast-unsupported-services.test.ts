import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister()) as unknown as Record<string, Record<string, unknown>>

for (const [name, members] of [
  ['AI', ['ask']],
  ['BrowserExtension', ['getContent', 'getTabs']],
  ['WindowManagement', ['getDesktops', 'getActiveWindow', 'getWindowsOnActiveDesktop', 'setWindowBounds']],
] as const) test(`${name} imports and interops without executing or pretending to provide its excluded service`, () => {
  const service = api[name]
  assert.ok(service, `The ${name} namespace must load even when it is unused`)
  assert.equal(Object.isFrozen(service), true)
  const copied = Object.assign({}, service)
  for (const member of members) {
    assert.equal(typeof copied[member], 'function', `${member} must be an own enumerable member for compiled namespace imports`)
    assert.throws(() => (copied[member] as (...args: unknown[]) => never)('inert', {}), new RegExp(`${name}.*unavailable.*TockTeam`))
  }
})

test('excluded namespace constants are inert exact public values rather than undefined module-time dependencies', () => {
  assert.ok(api.AI)
  assert.equal((api.AI.Model as Record<string, string>)['OpenAI_GPT-4o'], 'openai-gpt-4o')
  assert.equal(Object.isFrozen(api.AI.Model), true)
  assert.deepEqual(api.WindowManagement!.DesktopType, { User: 'User', FullScreen: 'FullScreen' })
  assert.equal(Object.isFrozen(api.WindowManagement!.DesktopType), true)
})
