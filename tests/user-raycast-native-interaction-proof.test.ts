import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Script } from 'node:vm'
import { stop, transform } from 'esbuild'
import { isUserRaycastMenuTree } from '../src/user-raycast-menu.ts'

after(() => stop())

test('native interaction supplies five admitted menu actions before launching an app', async () => {
  const { nativeInteractionMain } = await import(new URL('../scripts/user-raycast-native-interaction-proof.mjs', import.meta.url).href)
  const source = nativeInteractionMain('/tmp/native-proof-fixture', {
    nativeInteraction: true, nativeInteractionApproval: { approved: true, text: 'test approval', date: '2026-10-29' },
  })
  const start = source.indexOf('  const item = '), end = source.indexOf('  controller.accept(owner, message);', start)
  assert.ok(start >= 0 && end > start)
  const message = JSON.parse(JSON.stringify(new Script(`(() => {${source.slice(start, end)}; return message})()`).runInNewContext()))
  assert.equal(isUserRaycastMenuTree(message.root), true, 'The real native menu owner must admit the fixture projection')
  const actions: string[] = []
  const visit = (node: { props: Record<string, unknown>; children: typeof node[] }) => {
    if (typeof node.props.actionEventId === 'string') actions.push(node.props.actionEventId)
    node.children.forEach(visit)
  }
  visit(message.root)
  assert.equal(new Set(actions).size, 5, 'Every distinct fixture interaction must have an admitted action')
})

test('native interaction Main source compiles and keeps the scene finite and inert', async () => {
  const { nativeInteractionMain } = await import(new URL('../scripts/user-raycast-native-interaction-proof.mjs', import.meta.url).href)
  const source = nativeInteractionMain('/tmp/native-proof-fixture', {
    nativeInteraction: true, nativeInteractionApproval: { approved: true, text: 'test approval', date: '2026-10-29' },
  })
  const compiled = await transform(source, { loader: 'js', platform: 'node', format: 'cjs' })
  assert.doesNotThrow(() => new Script(compiled.code))
  for (const guard of [
    'use-mock-keychain', 'nativeTheme.themeSource', 'sandbox: true', 'contextIsolation: true', 'nodeIntegration: false',
    'showInactive()', 'createUserRaycastMacMenu', 'createUserRaycastDesktopMenu', 'requestUserRaycastFileSelection',
    'defaultPath: p.fixtureFile', 'native-interaction-finish.json', 'state.closed = true',
  ]) assert.ok(source.includes(guard), `missing ${guard}`)
  assert.ok(readFileSync(new URL('../src/user-raycast-file-picker.ts', import.meta.url), 'utf8').includes("properties.push('dontAddToRecent')"))
  for (const forbidden of ['osascript', 'CGEventPost', 'robotjs', 'setAsDefaultProtocolClient', 'clipboard', "app.setPath('userData'"]) assert.equal(source.includes(forbidden), false, forbidden)
})

test('preparation and capture refuse missing native approval before touching the private root', async () => {
  const { captureNativeInteractionPreview, prepareNativeInteractionPreview } = await import(new URL('../scripts/user-raycast-native-interaction-proof.mjs', import.meta.url).href)
  const root = join(tmpdir(), `native-interaction-unapproved-${process.pid}-${Date.now()}`)
  assert.equal(existsSync(root), false)
  await assert.rejects(prepareNativeInteractionPreview(root, { nativeInteractionApproval: { approved: false } }), /approval/)
  await assert.rejects(captureNativeInteractionPreview(root, { nativeInteractionApproval: { approved: false } }), /approval/)
  assert.equal(existsSync(root), false)
})

test('the native-only receipt never claims that an extension Manager was exercised', () => {
  const source = readFileSync(new URL('../scripts/user-raycast-native-interaction-proof.mjs', import.meta.url), 'utf8')
  assert.equal(source.includes('managerClosed'), false)
  assert.equal(source.includes('nativeMenuClosed: false'), true)
})
