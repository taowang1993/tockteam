import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { transform, stop } from 'esbuild'
// @ts-expect-error First-party capture helper.
import { openActionCommand, openActionRenderer, openActionPreload, openActionMain, writeProofFile } from '../scripts/user-raycast-open-action-proof.mjs'

test('the guarded entry can load without requiring top-level await', async () => {
  try { await transform(openActionMain('/tmp/unused-proof', {}, Date.now() + 60000), { loader: 'ts', format: 'cjs' }) }
  finally { stop() }
})

test('compiled fixture bytes remain exact rather than becoming a JSON object', t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-open-proof-bytes-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const bytes = Uint8Array.from([47, 47, 32, 97, 10])
  writeProofFile(root, 'entry.mjs', bytes)
  assert.deepEqual(readFileSync(join(root, 'entry.mjs')), Buffer.from(bytes))
  writeProofFile(root, 'proof.json', { fakeBrowser: true })
  assert.deepEqual(JSON.parse(readFileSync(join(root, 'proof.json'), 'utf8')), { fakeBrowser: true })
})

test('the independent Open proof command exercises all four public controls and records acknowledged callbacks', () => {
  const code = openActionCommand()
  for (const name of ['Action.Open', 'OpenAction', 'Action.OpenInBrowser', 'OpenInBrowserAction']) assert.ok(code.includes(name), `Missing real public control: ${name}`)
  assert.ok(code.includes('HTTP://EXAMPLE.INVALID/open#original'))
  assert.ok(code.includes('onOpen:'))
  assert.ok(code.includes('Callback Count'))
  assert.ok(code.includes("global.fetch=()=>{throw Error('Network prohibited')}"))
  assert.doesNotThrow(() => new Function('require', 'exports', code))
})

test('the proof renderer uses the existing inert view and receives no private URL or callback', () => {
  const code = openActionRenderer()
  assert.ok(code.includes('createUserRaycastView'))
  assert.ok(code.includes('window.fixtureBridge'))
  assert.ok(code.includes('view.dispose()'))
  assert.ok(!/example\.invalid|onOpen|require\(|ipcRenderer|shell\.|eval\(/.test(code))
})

test('the sandboxed proof preload exposes finite fixture channels instead of raw IPC', () => {
  const code = openActionPreload()
  assert.ok(code.includes('contextBridge.exposeInMainWorld'))
  assert.ok(code.includes('Object.freeze'))
  for (const name of ['userRaycastState', 'userRaycastOpen', 'userRaycastClose', 'userRaycastEvent', 'onUserRaycastView']) assert.ok(code.includes(name), name)
  assert.ok(code.includes("ipcRenderer.invoke('fixture-event',event)"))
  assert.ok(!/send:\s*|invoke:\s*|shell\.|openExternal|https?:|node:/.test(code))
  assert.doesNotThrow(() => new Function('require', code))
})

test('optional grouped proof mode nests both public submenu names while keeping the existing controls', () => {
  const code = openActionCommand(true)
  assert.ok(code.includes('React.createElement(ActionPanel.Submenu'))
  assert.ok(code.includes('React.createElement(ActionPanelSubmenu'))
  for (const title of ['Open Website', 'Legacy Open', 'Browser Action', 'Legacy Browser', 'Callback Error']) assert.ok(code.includes(title), title)
  assert.ok(code.includes('ActionPanelSubmenu!==ActionPanel.Submenu'))
  assert.doesNotThrow(() => new Function('require', 'exports', code))
  assert.ok(openActionRenderer(true).includes('isolated-static-action-submenus'))
  assert.ok(!openActionCommand().includes('React.createElement(ActionPanel.Submenu'))
  assert.ok(openActionRenderer().includes('isolated-open-actions'))
})
