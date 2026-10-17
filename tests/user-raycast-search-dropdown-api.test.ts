import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { afterEach, test } from 'node:test'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
const prior = process.env.TOCKTEAM_USER_RAYCAST_ID
afterEach(() => { if (prior === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID; else process.env.TOCKTEAM_USER_RAYCAST_ID = prior })

test('List and Grid expose the same directly callable search dropdown with section and item components', () => {
  process.env.TOCKTEAM_USER_RAYCAST_ID = 'offline-search-dropdown'
  type Dropdown = ((props: Record<string, unknown>) => unknown) & { Item: unknown; Section: unknown }
  const list = api.List.Dropdown as Dropdown, grid = (api.Grid as unknown as { Dropdown?: Dropdown }).Dropdown
  assert.equal(typeof grid, 'function', 'Grid.Dropdown must support the same search accessory as List')
  assert.equal(grid, list)
  assert.equal(typeof list.Item, 'function'); assert.equal(typeof list.Section, 'function')
  assert.doesNotThrow(() => list({ tooltip: 'Language', defaultValue: 'fr' }), 'Extensions may call the public dropdown function outside a component')
  assert.doesNotThrow(() => grid!({ tooltip: 'Language', value: 'en' }))
})

test('bundled List dropdowns retain their reviewed inert element and callback behavior', () => {
  delete process.env.TOCKTEAM_USER_RAYCAST_ID
  let chosen = ''
  const result = api.List.Dropdown({ value: 'fr', onChange: (value: string) => { chosen = value } }) as unknown as { type: string; props: { value: string; onChange: (value: string) => void } }
  assert.equal(result.type, 'raycast-dropdown'); assert.equal(result.props.value, 'fr')
  result.props.onChange('en'); assert.equal(chosen, 'en')
})
