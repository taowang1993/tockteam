// First-party fixture for the isolated Mac Desktop with native effects denied.
// The test never asks to authorize, opens a browser, or uses credential storage.
globalThis.fetch = () => { throw new Error('Network access is disabled') }
const React = require('react')
const assert = require('node:assert/strict')
const { AI, BrowserExtension, WindowManagement, Form, Keyboard, OAuth, getFrontmostApplication } = require('@raycast/api')

async function inspect() {
  const common = Keyboard.Shortcut.Common
  assert(Object.isFrozen(common))
  assert.equal(Object.keys(common).length, 17)
  assert.deepEqual(JSON.parse(JSON.stringify(common)), common)
  for (const entry of Object.values(common)) {
    assert(Object.isFrozen(entry))
    for (const keys of [entry.macOS, entry.Windows]) {
      assert(Object.isFrozen(keys) && Object.isFrozen(keys.modifiers))
      assert.equal(typeof keys.key, 'string')
    }
  }
  let refusals = 0
  for (const service of [AI, BrowserExtension, WindowManagement]) {
    assert(Object.isFrozen(service))
    for (const call of Object.values(service).filter(value => typeof value === 'function')) {
      assert.throws(() => call('inert', {}), /unavailable in TockTeam/)
      refusals++
    }
  }
  assert.equal(refusals, 7)
  await assert.rejects(getFrontmostApplication(), /Application lookup is no longer current/)
  const client = new OAuth.PKCEClient({
    providerId: 'offline-probe', providerName: 'Offline Probe', redirectMethod: OAuth.RedirectMethod.Web,
  })
  const params = { clientId: 'unregistered', endpoint: 'https://example.invalid/authorize', scope: 'read' }
  for (let i = 0; i < 2; i++) {
    await assert.rejects(client.authorizationRequest(params), /OAuth provider registration is unavailable/)
  }
  return 'Offline Checks Passed'
}

exports.default = function OfflineChecks() {
  const [result, setResult] = React.useState('Checking')
  React.useEffect(() => {
    inspect().then(setResult, () => setResult('Check Failed'))
  }, [])
  return React.createElement(
    Form, null,
    React.createElement(Form.Description, { title: 'Result', text: result }),
    React.createElement(Form.TextField, { id: 'entry', title: 'Sample Entry', value: 'Unchanged Draft', error: 'Example warning.' }),
    React.createElement(Form.FilePicker, {
      id: 'items', title: 'Test Files', allowMultipleSelection: true,
      defaultValue: ['/private/fixture-only/demo.txt'],
      value: ['/private/fixture-only/Sample One.md', '/private/fixture-only/Sample Two.md'],
    }),
  )
}
