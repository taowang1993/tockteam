import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())

test('public image constants use the pinned SDK literals and preserve declared icon aliases', () => {
  assert.equal(api.Icon.Circle, 'circle-16')
  assert.equal(api.Icon.AddPerson, 'add-person-16')
  assert.equal(api.Icon.Window, 'app-window-16')
  assert.equal(api.Icon.Window, api.Icon.AppWindow)
  assert.equal(api.Icon.Document, api.Icon.TextDocument)
  assert.equal(api.Icon.TwoArrowsClockwise, api.Icon.ArrowClockwise)
  assert.equal(Object.keys(api.Icon).length, 477)
  assert.equal(api.Color.Red, 'raycast-red')
  assert.equal(api.Color.PrimaryText, 'raycast-primary-text')
  assert.equal(api.Color.SecondaryText, 'raycast-secondary-text')
  assert.equal(Object.values(api.Color).filter(value => typeof value === 'string').length, 9)
  assert.equal(Object.keys(api.Color).length, 10)
  assert.deepEqual(api.Color.Brown, { light: 'brown', dark: 'brown' })
  assert.equal(Object.isFrozen(api.Color.Brown), true)
})

test('public image constants cannot manufacture arbitrary icon or color names', () => {
  for (const constants of [api.Icon, api.Color]) {
    assert.ok(Object.isFrozen(constants))
    assert.equal(Reflect.get(constants, 'NotAnSDKValue'), undefined)
    assert.equal(Reflect.get(constants, Symbol.toPrimitive), undefined)
    assert.equal(Reflect.set(constants, 'Circle', 'Changed'), false)
  }
})
