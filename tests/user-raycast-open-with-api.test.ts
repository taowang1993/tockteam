import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { afterEach, test } from 'node:test'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
type ActionElement = { type: string; props: { title: string; icon: string; shortcut: string; onAction: () => unknown } }
function component(): (props: Record<string, unknown>) => ActionElement {
  const current: unknown = api.Action.OpenWith
  assert.equal(typeof current, 'function', 'The documented Action.OpenWith chooser is required')
  assert.equal((api as Record<string, unknown>).OpenWithAction, current, 'The legacy alias must use the same chooser')
  return current as (props: Record<string, unknown>) => ActionElement
}
const prohibited = async (): Promise<never> => { throw Error('Native effects are prohibited') }
afterEach(() => api.configureCompatibility({ native: prohibited, selection: prohibited, toast: () => {} }))

test('modern and legacy Open With expose the documented defaults without projecting private paths', () => {
  const make = component(), action = make({ path: '/private/Fixture Note.txt', onOpen: () => {} })
  assert.equal(action.type, 'raycast-action'); assert.equal(action.props.title, 'Open With'); assert.equal(action.props.icon, 'upload-16')
  assert.equal(action.props.shortcut, 'null'); assert.equal(typeof action.props.onAction, 'function')
  assert.equal(JSON.stringify(action.props).includes('/private/'), false)
  const shortcut = { modifiers: ['cmd', 'shift'], key: 'o' }
  const custom = make({ path: '/private/Fixture Note.txt', title: 'Choose an Editor', icon: api.Icon.Folder, shortcut })
  assert.equal(custom.props.title, 'Choose an Editor'); assert.equal(custom.props.icon, 'folder-16'); assert.deepEqual(JSON.parse(custom.props.shortcut), shortcut)
})

test('invalid Open With paths fail before looking up apps or invoking success callbacks', async () => {
  const make = component()
  let queries = 0, callbacks = 0
  api.configureCompatibility({ native: prohibited, selection: prohibited, toast: () => {}, applicationLookup: async () => { queries++; return [] } })
  for (const path of [undefined, null, 1, {}, [], Buffer.from('/private/Note.txt'), new URL('file:///private/Note.txt'), '', '/private/a\0b', '/private/\ud800', '/'+ '字'.repeat(1366),
    'https:/example.invalid/file', 'https://user:secret@example.invalid/file', 'raycast://extension/file', 'file://remote.invalid/private/Note.txt']) {
    const result = Promise.resolve().then(() => make({ path, onOpen: () => { callbacks++ } }).props.onAction())
    await assert.rejects(result)
  }
  assert.equal(queries, 0); assert.equal(callbacks, 0)
})
