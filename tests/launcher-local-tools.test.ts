import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { LAUNCHER_LOCAL_EXTENSION_DEFAULTS } from '../src/launcher-local-extension-config.ts'
import { parseLauncherLocalExtensionSettings } from '../src/launcher-local-extension-contract.ts'
import {
  MAX_LOCAL_TOOL_INPUT_LENGTH,
  MAX_ROWLAND_PATTERN_LENGTH,
  base64Decode,
  base64Encode,
  createLauncherLocalTool,
  normalizeUuidToolOptions,
  rowland,
} from '../src/launcher-local-tools.ts'

const source = readFileSync(new URL('../src/launcher-local-tools.ts', import.meta.url), 'utf8')
const fileSearchSource = readFileSync(new URL('../src/launcher-file-search-tool.ts', import.meta.url), 'utf8')
const networkSource = readFileSync(new URL('../src/launcher-network-extension-tool.ts', import.meta.url), 'utf8')
const trustSource = readFileSync(new URL('../src/trusted-raycast-trust-view.ts', import.meta.url), 'utf8')
const styles = readFileSync(new URL('../plugins/skins/src/client/tailwind.css', import.meta.url), 'utf8')

for (const extensionId of ['Base64Conversion', 'RowlandTextEditor'] as const) {
  test(`${extensionId} announces one error, clears stale output and recovers on the next edit`, t => {
    const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
    const dom = new JSDOM()
    t.after(() => dom.window.close())
    const document: Document = dom.window.document
    const { UuidGenerator, ...tools } = LAUNCHER_LOCAL_EXTENSION_DEFAULTS
    const settings = parseLauncherLocalExtensionSettings({
      ...tools, UuidGenerator: { ...UuidGenerator, ...UuidGenerator.generatorFormat },
    })
    const tool = createLauncherLocalTool({ document, extensionId, settings, onClose() {} })
    document.body.append(tool)
    const input = tool.querySelector<HTMLTextAreaElement>('textarea:not([readonly])')!
    const output = tool.querySelector<HTMLTextAreaElement>('textarea[readonly]')!
    const status = tool.querySelector<HTMLElement>('[role=status]')!
    const alert = tool.querySelector<HTMLElement>('[role=alert]')!
    const decode = extensionId === 'Base64Conversion'
    if (decode) tool.querySelector('select')!.value = 'decode'
    else input.value = 'Hello'
    const control = decode ? input : tool.querySelector('input')!
    const update = (value: string) => {
      control.value = value
      control.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    }
    const valid = decode ? 'SGVsbG8=' : '$0'
    update(valid)
    assert.equal(output.value, 'Hello')
    update(decode ? '!' : '$NOPE()')
    assert.equal(alert.hidden, false)
    assert.match(alert.textContent!, decode ? /could not be decoded/ : /Unknown function/)
    assert.equal(output.value, '')
    assert.equal(status.textContent, '')
    update(valid)
    assert.equal(output.value, 'Hello')
    assert.equal(alert.hidden, true)
    assert.equal(status.hidden, false)
    assert.equal(status.textContent, 'Output is ready.')
  })
}

test('local tool output is announced and tools reflow inside the fixed command window', () => {
  assert.match(source, /aria-live/u)
  assert.match(source, /launcher-command-content/u)
  assert.match(styles, /@utility launcher-command-content[\s\S]*min-width: 0/u)
  assert.match(source, /role.*status/u)
  assert.match(source, /input\.rows = 5[\s\S]*output\.rows = 5/u)
  assert.match(source, /input\.rows = 4[\s\S]*output\.rows = 4/u)
})

test('every local command view uses the shared Raycast-like recipes', () => {
  for (const name of ['content', 'field', 'control', 'status', 'error']) assert.match(styles, new RegExp(`@utility launcher-command-${name}`, 'u'))
  for (const owner of [source, fileSearchSource, networkSource, trustSource]) {
    assert.match(owner, /launcher-command-header/u)
    assert.match(owner, /launcher-command-content/u)
  }
  for (const owner of [fileSearchSource, networkSource]) {
    assert.match(owner, /launcher-command-list/u)
    assert.match(owner, /launcher-command-row/u)
    assert.match(owner, /launcher-command-menu/u)
    assert.match(owner, /launcher-command-menu-item/u)
  }
  assert.match(source, /launcher-command-control/u)
  assert.match(trustSource, /launcher-command-footer-action/u)
})

test('browser-safe Base64 and finite Rowland tools preserve deterministic vectors', () => {
  assert.equal(base64Encode('Tockbot ✓ 你好 🚀'), 'VG9ja2JvdCDinJMg5L2g5aW9IPCfmoA=')
  assert.equal(base64Decode('VG9ja2JvdA=='), 'Tockbot')
  assert.throws(() => base64Decode('not base64!'))
  assert.equal(rowland('Hello\tWorld\nFoo\tBar', '$0 $1', '\\n', '\\t'), 'Hello World\nFoo Bar')
  assert.equal(rowland('a\tb', '$$ $0 $2', '\\n', '\\t'), '$ a ')
  assert.match(rowland('x', '$NOPE()', '\\n', '\\t'), /Unknown function: NOPE/u)
  assert.equal(rowland('abcdef', '$SUBSTRING($0,1,3)', '\\n', '\\t'), 'bc')
  assert.match(rowland('x', '$UUID(N,v6)', '\\n', '\\t'), /^[0-9a-f]{32}$/u)
  assert.match(rowland('x', '$SUBSTRING($0,nope,3)', '\\n', '\\t'), /valid numbers/u)
})

test('local tools reject runtime input and expansion beyond finite bounds', () => {
  assert.throws(() => base64Encode('x'.repeat(MAX_LOCAL_TOOL_INPUT_LENGTH + 1)), /limit/u)
  assert.throws(() => rowland('x'.repeat(MAX_LOCAL_TOOL_INPUT_LENGTH + 1), '$0', '\\n', '\\t'), /limit/u)
  assert.throws(() => rowland('x', 'x'.repeat(MAX_ROWLAND_PATTERN_LENGTH + 1), '\\n', '\\t'), /limit/u)
  assert.throws(() => rowland('a\n'.repeat(8_000), 'x'.repeat(MAX_ROWLAND_PATTERN_LENGTH), '\\n', '\\t'), /limit/u)
})

test('UUID tool options allow only finite versions and integer counts', () => {
  assert.deepEqual(normalizeUuidToolOptions('v7', '2', 10), { count: 2, version: 'v7' })
  assert.deepEqual(normalizeUuidToolOptions('bogus', '1.5', 10), { count: 10, version: 'v4' })
  assert.deepEqual(normalizeUuidToolOptions('v6', '0', 10), { count: 1, version: 'v6' })
})
