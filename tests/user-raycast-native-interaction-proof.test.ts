import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { Script } from 'node:vm'
import { stop, transform } from 'esbuild'
import { isUserRaycastMenuTree } from '../src/user-raycast-menu.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')

after(() => stop())

test('the private file chooser starts in a folder containing only the approved test file', async t => {
  const { prepareNativeInteractionPreview } = await import(new URL('../scripts/user-raycast-native-interaction-proof.mjs', import.meta.url).href)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-native-files-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const now = Date.now()
  const prepared = await prepareNativeInteractionPreview(root, {
    nativeInteractionApproval: { approved: true, text: 'test preparation only', date: '2026-10-29' },
    workEnd: now + 60000, captureEnd: now + 45000,
  })
  assert.notEqual(dirname(prepared.fixtureFile), prepared.scene, 'The chooser must not start beside the HTML guide')
  assert.deepEqual(readdirSync(dirname(prepared.fixtureFile)), ['private-fixture.txt'])
  for (const fixture of prepared.files) {
    assert.equal(createHash('sha256').update(readFileSync(join(prepared.scene, fixture.name))).digest('hex'), fixture.sha256)
  }
})

test('the disposable native window explains every manual step without adding renderer actions', async t => {
  const { prepareNativeInteractionPreview } = await import(new URL('../scripts/user-raycast-native-interaction-proof.mjs', import.meta.url).href)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-native-guidance-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const now = Date.now()
  const prepared = await prepareNativeInteractionPreview(root, {
    nativeInteractionApproval: { approved: true, text: 'test preparation only', date: '2026-10-29' },
    workEnd: now + 60000, captureEnd: now + 45000,
  })
  const dom = new JSDOM(readFileSync(join(prepared.scene, 'receipt.html'), 'utf8'))
  t.after(() => dom.window.close())
  const steps = [...dom.window.document.querySelectorAll('#guide li')].map(node => node.textContent)
  assert.equal(steps.length, 6, 'All manual steps must remain visible inside the test window')
  assert.match(steps[0]!, /TockTeam icon.*Primary Action/)
  assert.match(steps[1]!, /Command.*K/)
  assert.match(steps[2]!, /Command.*Option.*K/)
  assert.match(steps[3]!, /Nested Menu.*Nested Action/)
  assert.match(steps[4]!, /Choose Test File.*private-fixture\.txt.*Open/)
  assert.match(steps[5]!, /Cancel Test File.*Cancel/)
  const icon = dom.window.document.querySelector('#guide img')
  assert.equal(icon?.getAttribute('alt'), 'TockTeam menu icon')
  assert.match(icon?.getAttribute('src') ?? '', /^data:image\/png;base64,/)
  assert.deepEqual(Buffer.from(icon!.getAttribute('src')!.split(',')[1]!, 'base64'), readFileSync(new URL('../assets/icons/16x16.png', import.meta.url)))
  assert.equal(dom.window.document.querySelectorAll('script, button, input, a').length, 0, 'Instructions must not gain renderer authority')
})

test('native interaction supplies five admitted menu actions before launching an app', async () => {
  const { nativeInteractionMain } = await import(new URL('../scripts/user-raycast-native-interaction-proof.mjs', import.meta.url).href)
  const source = nativeInteractionMain('/tmp/native-proof-fixture', {
    nativeInteraction: true, nativeInteractionApproval: { approved: true, text: 'test approval', date: '2026-10-29' },
  })
  const start = source.indexOf('  const item = '), end = source.indexOf('  controller.accept(owner, message);', start)
  assert.ok(start >= 0 && end > start)
  const message = JSON.parse(JSON.stringify(new Script(`(() => {${source.slice(start, end)}; return message})()`).runInNewContext()))
  assert.equal(isUserRaycastMenuTree(message.root), true, 'The real native menu owner must admit the fixture projection')
  assert.equal(message.root.children[0].props.title, '', 'The compact fixture must use only its approved icon')
  const actions: string[] = []
  const visit = (node: { props: Record<string, unknown>; children: typeof node[] }) => {
    if (typeof node.props.actionEventId === 'string') actions.push(node.props.actionEventId)
    node.children.forEach(visit)
  }
  visit(message.root)
  assert.equal(new Set(actions).size, 5, 'Every distinct fixture interaction must have an admitted action')
})

test('native interaction Main source compiles and keeps the approved scene finite with an inert renderer', async () => {
  const { nativeInteractionMain } = await import(new URL('../scripts/user-raycast-native-interaction-proof.mjs', import.meta.url).href)
  const source = nativeInteractionMain('/tmp/native-proof-fixture', {
    nativeInteraction: true, nativeInteractionApproval: { approved: true, text: 'test approval', date: '2026-10-29' },
  })
  const compiled = await transform(source, { loader: 'js', platform: 'node', format: 'cjs' })
  assert.doesNotThrow(() => new Script(compiled.code))
  for (const guard of [
    'use-mock-keychain', 'nativeTheme.themeSource', 'sandbox: true', 'contextIsolation: true', 'nodeIntegration: false',
    'window.show()', 'createUserRaycastMacMenu', 'createUserRaycastDesktopMenu', 'requestUserRaycastFileSelection',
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
