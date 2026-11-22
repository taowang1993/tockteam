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
  const { nativeInteractionMain, nativeInteractionMenuRows } = await import(new URL('../scripts/user-raycast-native-interaction-proof.mjs', import.meta.url).href)
  const source = nativeInteractionMain('/tmp/native-proof-fixture', {
    nativeInteraction: true, nativeInteractionApproval: { approved: true, text: 'test approval', date: '2026-10-29' },
  })
  const start = source.indexOf('  const rows = nativeInteractionMenuRows('), end = source.indexOf('  controller.accept(owner, message);', start)
  assert.ok(start >= 0 && end > start)
  const message = JSON.parse(JSON.stringify(new Script(`(() => {${source.slice(start, end)}; return message})()`).runInNewContext({ nativeInteractionMenuRows, p: {} })))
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

test('chooser-only mode proves only native fixture selection and cancellation', async t => {
  const proof = await import(new URL('../scripts/user-raycast-native-interaction-proof.mjs', import.meta.url).href)
  assert.equal(typeof proof.isNativeChooserOnlyReceipt, 'function')
  assert.equal(typeof proof.isExactNativeFixtureSelection, 'function')
  const root = mkdtempSync(join(tmpdir(), 'tockteam-native-chooser-only-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const now = Date.now()
  const prepared = await proof.prepareNativeInteractionPreview(root, {
    nativeInteractionApproval: { approved: true, text: 'test preparation only', date: '2026-10-29' },
    nativeChooserOnly: true,
    workEnd: now + 60000, captureEnd: now + 45000,
  })

  assert.equal(prepared.nativeChooserOnly, true)
  assert.equal(prepared.mode, 'native-interaction-chooser-only')
  await assert.rejects(proof.captureNativeInteractionPreview(root, {
    nativeInteractionApproval: { approved: true, text: 'test preparation only', date: '2026-10-29' },
  }), /scope differs from the approved capture/)

  const guide = readFileSync(join(prepared.scene, 'receipt.html'), 'utf8')
  assert.match(guide, /Choose Test File/u)
  assert.match(guide, /Cancel Test File/u)
  assert.doesNotMatch(guide, /Primary Action|Option Alternate|Nested Action|Command \+ K/u)
  assert.deepEqual(readdirSync(dirname(prepared.fixtureFile)), ['private-fixture.txt'])
  const entry = readFileSync(join(root, 'entry.mjs'), 'utf8')
  const chooserRows: Array<{ props: { title: string; actionEventId: string; shortcut?: string } }> = proof.nativeInteractionMenuRows(true)
  assert.deepEqual(chooserRows.map(row => row.props.title), ['Choose Test File', 'Cancel Test File'])
  assert.deepEqual(chooserRows.map(row => row.props.actionEventId), ['action-3', 'action-4'])
  assert.equal(chooserRows.some(row => 'shortcut' in row.props), false)
  const fullRows = proof.nativeInteractionMenuRows(false)
  assert.deepEqual(fullRows, [
    { type: 'raycast-menu-item', props: { title: 'Primary Action', actionEventId: 'action-0', shortcut: JSON.stringify({ key: 'k', modifiers: ['cmd'] }) }, children: [] },
    { type: 'raycast-menu-item', props: { title: 'Option Alternate', actionEventId: 'action-1', shortcut: JSON.stringify({ key: 'k', modifiers: ['cmd', 'opt'] }), isAlternate: true }, children: [] },
    { type: 'raycast-menu-submenu', props: { title: 'Nested Menu' }, children: [{ type: 'raycast-menu-item', props: { title: 'Nested Action', actionEventId: 'action-2' }, children: [] }] },
    { type: 'raycast-menu-item', props: { title: 'Choose Test File', actionEventId: 'action-3' }, children: [] },
    { type: 'raycast-menu-item', props: { title: 'Cancel Test File', actionEventId: 'action-4' }, children: [] },
  ])
  assert.ok(entry.includes('Choose Test File'))
  assert.ok(entry.includes('requestUserRaycastFileSelection'))
  assert.ok(entry.includes('defaultPath: p.fixtureFile'))
  const generatedMain = proof.nativeInteractionMain(root, prepared)
  assert.ok(generatedMain.includes('nativeInteractionMenuRows(p.nativeChooserOnly === true)'))
  assert.ok(generatedMain.includes('isExactNativeFixtureSelection(paths, p.fixtureFile)'))
  assert.ok(generatedMain.includes('isNativeChooserOnlyReceipt(state)'))
  for (const forbidden of ['CGEventPost', 'robotjs', 'clipboard', 'osascript']) assert.equal(generatedMain.includes(forbidden), false, forbidden)

  const dom = new JSDOM(guide, { runScripts: 'outside-only' })
  t.after(() => dom.window.close())
  const state = { nativeChooserOnly: true, events: [] as string[], errors: [] as string[], tracking: [] as boolean[], fileSelected: false, fileCancelled: false, closed: false }
  const window = { isDestroyed: () => false, webContents: { executeJavaScript: (code: string) => new Script(code).runInContext(dom.getInternalVMContext()) } }
  const functionBody = (start: string, end: string) => {
    const from = generatedMain.indexOf(start), to = generatedMain.indexOf(end, from)
    assert.ok(from >= 0 && to > from)
    return generatedMain.slice(from, to)
  }
  const updateReceipt = new Script([
    functionBody('const nativeChooserSelectionsComplete =', 'const isNativeChooserOnlyReceipt ='),
    functionBody('const pageReceipt =', 'const recordError ='),
    'pageReceipt',
  ].join('\n')).runInNewContext({ state, window }) as () => Promise<void>
  const progress = async () => { await updateReceipt(); return dom.window.document.getElementById('receipt')!.dataset.chooserStatus }
  assert.equal(await progress(), 'waiting')
  state.events.push('action-3'); state.tracking.push(true, false); state.fileSelected = true
  assert.equal(await progress(), 'waiting')
  state.events.push('action-4'); state.tracking.push(true, false); state.fileCancelled = true
  assert.equal(await progress(), 'ready')
  state.errors.push('Only the private proof fixture is accepted')
  assert.equal(await progress(), 'failed')

  assert.equal(proof.isExactNativeFixtureSelection([prepared.fixtureFile], prepared.fixtureFile), true)
  for (const paths of [
    ['/private/tmp/other-file.txt'],
    [prepared.fixtureFile, '/private/tmp/other-file.txt'],
    [],
    null,
  ]) assert.equal(proof.isExactNativeFixtureSelection(paths, prepared.fixtureFile), false)

  const valid = {
    events: ['action-3', 'action-4'],
    tracking: [true, false, true, false],
    fileSelected: true,
    fileCancelled: true,
    errors: [],
    closed: true,
    fixtureUnchanged: true,
  }
  assert.equal(proof.isNativeChooserOnlyReceipt(valid), true)
  assert.equal(proof.isNativeChooserOnlyReceipt({ ...valid, tracking: [true, false, true, false, true, false] }), true)
  for (const rejected of [
    { ...valid, events: ['action-3'] },
    { ...valid, tracking: [true, false, true] },
    { ...valid, tracking: [true, true, false, false] },
    { ...valid, events: ['action-3', 'action-2'] },
    { ...valid, errors: ['Only the private proof fixture is accepted'] },
    { ...valid, fileSelected: false },
    { ...valid, fileCancelled: false },
    { ...valid, errors: ['unexpected error'] },
    { ...valid, closed: false },
    { ...valid, fixtureUnchanged: false },
  ]) assert.equal(proof.isNativeChooserOnlyReceipt(rejected), false)
})

test('full mode retains all existing actions and completion gates', async () => {
  const current = await import(new URL('../scripts/user-raycast-native-interaction-proof.mjs', import.meta.url).href)
  const prepared = {
    nativeInteraction: true,
    nativeInteractionApproval: { approved: true, text: 'test approval', date: '2026-10-29' },
    fixtureFile: '/private/tmp/native-menu-fixture/test-files/private-fixture.txt',
    fixtureSha256: 'a'.repeat(64),
    nativePath: '/private/tmp/native-menu/menu-native.node',
    nativeSha256: 'b'.repeat(64),
    home: '/Users/fixture',
    deadline: 123456789,
    sourceScope: { workEnd: 123456789, captureEnd: 123456789 },
    inputPins: [],
  }
  const source = current.nativeInteractionMain('/private/tmp/native-menu-proof', prepared)
  assert.equal(Object.hasOwn(prepared, 'nativeChooserOnly'), false)
  assert.ok(source.includes("nativeInteractionMenuRows(p.nativeChooserOnly === true)"))
  assert.ok(source.includes("for (const event of ['action-0', 'action-1', 'action-2'])"))
  assert.ok(source.includes("state.events.filter(event => event === 'action-0').length >= 2"))
  assert.ok(source.includes('assert.equal(state.fileSelected, true); assert.equal(state.fileCancelled, true)'))
  assert.ok(source.includes('Native menu tracking did not open and close'))
})
