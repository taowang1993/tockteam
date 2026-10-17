import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

// Resolve the already-installed test React without changing dependency links or bundling.
const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())

test('Grid callers can use the API 2.0.3 declared fit values', () => {
  assert.deepEqual((api.Grid as typeof api.Grid & { Fit?: unknown }).Fit, { Contain: 'contain', Fill: 'fill' })
})

test('Grid callers can declare zero through large content insets', () => {
  assert.deepEqual((api.Grid as typeof api.Grid & { Inset?: unknown }).Inset, { Zero: 'zero', Small: 'sm', Medium: 'md', Large: 'lg' })
})

test('older Grid callers retain the documented item-size values', () => {
  assert.deepEqual((api.Grid as typeof api.Grid & { ItemSize?: unknown }).ItemSize, { Small: 'small', Medium: 'medium', Large: 'large' })
})
