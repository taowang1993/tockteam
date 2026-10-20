import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, symlinkSync, renameSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { createUserRaycastStorage } from '../src/user-raycast-storage.ts'
import { createUserRaycastMenuState } from '../src/user-raycast-menu-state.ts'
import { UserRaycastCommandOwner } from '../src/user-raycast-command-owner.ts'
import type { UserRaycastManager } from '../src/user-raycast-manager.ts'
import { crc32 } from 'node:zlib'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'

const tree = (props: Record<string, unknown> = {}) => ({ type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props, children: [] }] })

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-menu-state-')), source = join(root, 'source'), path = join(root, 'install')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'menu-state-fixture', title: 'Menu State Fixture', commands: [
    { name: 'first', mode: 'menu-bar', arguments: [{ name: 'query', type: 'text', required: true }] },
    { name: 'second', mode: 'menu-bar' }, { name: 'view', mode: 'view' },
  ] }))
  for (const name of ['first', 'second', 'view']) writeFileSync(join(source, name + '.js'), `throw Error('Cold reads must never execute extension code')`)
  writeFileSync(join(source, 'icon.png'), readFileSync(resolve('assets/icon.png')))
  const install = new UserRaycastInstall(path), selected = install.prepare(source, 'first')
  install.approve(selected.digest); install.enable()
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return { root, source, path, install, selected, state: join(path, 'state', 'menu-state-fixture.json.menu-commands.v1.json') }
}

test('only explicit menu activation creates a cold-persistent digest-bound command record with immutable launch inputs', t => {
  const f = fixture(t)
  assert.deepEqual(f.install.menuRecords(), [])
  f.install.inventory(); f.install.launchInfo(); f.install.prepareCommandLaunch('first', { arguments: { query: 'Review Only' } })
  assert.equal(existsSync(f.state), false, 'Discovery, enablement and launch review cannot activate a menu')
  const input = { arguments: { query: '  Owned 李  ' }, launchContext: { nested: [false, 0, null] }, fallbackText: 'Fallback 文' }
  f.install.activateMenu('first', input, f.selected.digest)
  input.arguments.query = 'Changed'; input.launchContext.nested.push(true)
  const records = new UserRaycastInstall(f.path).menuRecords()
  assert.deepEqual(records, [{ command: 'first', digest: f.selected.digest, launch: { launchType: 'userInitiated', arguments: { query: '  Owned 李  ' }, launchContext: { nested: [false, 0, null] }, fallbackText: 'Fallback 文' } }])
  assert.ok(Object.isFrozen(records)); assert.ok(Object.isFrozen(records[0]!.launch.launchContext!.nested))
  assert.equal(f.install.status().digest, f.selected.digest)
})

test('settled buttons stay command and launch owned; loading preserves them and null removes only the button', async t => {
  const f = fixture(t), input = { arguments: { query: 'First' } }
  const storage = createUserRaycastStorage(f.install.statePath(f.selected.extensionId))
  await storage.setItem('Keep', 'Local Value'); f.install.updateCommandMetadata(f.selected.extensionId, 'first', f.selected.digest, { subtitle: 'Saved Subtitle' })
  const local = readFileSync(f.install.statePath(f.selected.extensionId) + '.local-storage.v1.json')
  const save = (root: unknown, launch = input) => f.install.updateMenuButton(f.selected.extensionId, 'first', f.selected.digest, launch, root)
  assert.throws(() => save(tree({ title: 'No Activation' })), /activated|launch|state/)
  f.install.activateMenu('first', input, f.selected.digest); f.install.activateMenu('second', {}, f.selected.digest)
  save(tree({ title: '  Status 李  ', tooltip: 'Help 文', icon: 'Circle' }))
  assert.deepEqual(f.install.menuRecords()[0]!.button, { title: '  Status 李  ', tooltip: 'Help 文', icon: 'Circle' })
  const before = readFileSync(f.state)
  save(tree({ title: 'Loading Change', isLoading: true })); assert.deepEqual(readFileSync(f.state), before)
  assert.throws(() => save(tree({ title: 'Wrong Launch' }), { arguments: { query: 'Other' } }), /state|launch/)
  assert.deepEqual(readFileSync(f.state), before)
  save({ type: 'root', props: {}, children: [] })
  assert.equal(f.install.menuRecords()[0]!.button, undefined); assert.equal(f.install.menuRecords().length, 2)
  save(tree({ title: 'New' })); f.install.activateMenu('first', input, f.selected.digest)
  assert.equal(f.install.menuRecords().find(entry => entry.command === 'first')!.button!.title, 'New')
  f.install.activateMenu('first', { arguments: { query: 'Changed Inputs' } }, f.selected.digest)
  assert.equal(f.install.menuRecords().find(entry => entry.command === 'first')!.button, undefined)
  assert.deepEqual(readFileSync(f.install.statePath(f.selected.extensionId) + '.local-storage.v1.json'), local)
  assert.equal(f.install.launchInfo('first')!.subtitle, 'Saved Subtitle')
})

test('optional menu artwork preserves prior saved state when the command file is full', t => {
  const f = fixture(t), input = { arguments: { query: 'Owned' } }
  f.install.activateMenu('first', input, f.selected.digest)
  f.install.updateMenuButton(f.selected.extensionId, 'first', f.selected.digest, input, tree({ title: 'Keep Saved' }))
  const store = createUserRaycastMenuState(f.state, f.selected.extensionId), original = store.read()[0]!
  store.update(records => [...records, ...Array.from({ length: 31 }, (_, index) => ({ ...original, command: `filler-${index}`, launch: { ...original.launch, launchContext: { payload: 'x'.repeat(32000) } } }))])
  const before = readFileSync(f.state), bytes = Buffer.from(fileIconPNG.split(',')[1]!, 'base64')
  const metadata = Buffer.from('Comment\0' + 'x'.repeat(50000)), chunk = Buffer.alloc(metadata.length + 12)
  chunk.writeUInt32BE(metadata.length); chunk.write('tEXt', 4); metadata.copy(chunk, 8)
  chunk.writeUInt32BE(crc32(chunk.subarray(4, chunk.length - 4)), chunk.length - 4)
  const source = 'data:image/png;base64,' + Buffer.concat([bytes.subarray(0, 33), chunk, bytes.subarray(33)]).toString('base64')
  assert.doesNotThrow(() => f.install.updateMenuButton(f.selected.extensionId, 'first', f.selected.digest, input, tree({ title: 'Live Artwork', iconLight: source, iconDark: source })))
  assert.deepEqual(readFileSync(f.state), before, 'The last settled button and every sibling record remain intact')
  assert.ok(before.length <= 1024 * 1024)
})

test('disabled and changed digests stay inert, recovery retains its own activation and deactivation preserves sibling data', t => {
  const f = fixture(t), input = { arguments: { query: 'Original' } }
  f.install.activateMenu('first', input, f.selected.digest); f.install.activateMenu('second', {}, f.selected.digest)
  f.install.disable(); assert.deepEqual(f.install.menuRecords(), []); f.install.deactivateMenu('second', f.selected.digest)
  f.install.enable(); assert.equal(f.install.menuRecords().length, 1)
  const manifest = JSON.parse(readFileSync(join(f.source, 'package.json'), 'utf8')); manifest.version = '2.0.0'; writeFileSync(join(f.source, 'package.json'), JSON.stringify(manifest))
  const newer = f.install.prepare(f.source, 'first'); f.install.approve(newer.digest); f.install.enable()
  assert.deepEqual(f.install.menuRecords(), [])
  f.install.activateMenu('first', { arguments: { query: 'Updated' } }, newer.digest)
  assert.equal(f.install.menuRecords()[0]!.launch.arguments.query, 'Updated')
  assert.throws(() => f.install.deactivateMenu('first', f.selected.digest), /identity/)
  f.install.recoverPrevious(); assert.deepEqual(f.install.menuRecords(), []); f.install.enable()
  assert.equal(f.install.menuRecords()[0]!.launch.arguments.query, 'Original')
  f.install.remove(); assert.equal(existsSync(f.state), false)
  const fresh = f.install.prepare(f.source, 'first'); f.install.approve(fresh.digest); f.install.enable(); assert.deepEqual(f.install.menuRecords(), [])
})

test('only enabled approved menu identities can activate and invalid buttons never replace settled state', t => {
  const f = fixture(t), input = { arguments: { query: 'Owned' } }
  for (const command of ['view', 'missing', '../first']) assert.throws(() => f.install.activateMenu(command, input, f.selected.digest))
  assert.throws(() => f.install.activateMenu('first', input, '0'.repeat(64)), /changed/)
  f.install.disable(); assert.throws(() => f.install.activateMenu('first', input, f.selected.digest), /disabled/); f.install.enable()
  f.install.activateMenu('first', input, f.selected.digest)
  f.install.updateMenuButton(f.selected.extensionId, 'first', f.selected.digest, input, tree({ title: 'Good' }))
  const before = readFileSync(f.state)
  for (const root of [tree({ title: 'x'.repeat(513) }), tree({ title: 'Bad', onAction: 'Forged' }), { type: 'root', props: {}, children: [tree()] }]) assert.throws(() => f.install.updateMenuButton(f.selected.extensionId, 'first', f.selected.digest, input, root), /projection/)
  assert.throws(() => f.install.updateMenuButton('foreign', 'first', f.selected.digest, input, tree()), /identity/)
  assert.deepEqual(readFileSync(f.state), before)
})

for (const kind of ['corrupt', 'foreign', 'symlink', 'oversized', 'invalid-utf8'] as const) test(`saved menu ${kind} state fails closed without replacing user data`, t => {
  const f = fixture(t), input = { arguments: { query: 'Owned' } }
  f.install.activateMenu('first', input, f.selected.digest)
  if (kind === 'symlink') { rmSync(f.state); const victim = join(f.root, 'victim'); writeFileSync(victim, 'Preserve'); symlinkSync(victim, f.state) }
  else writeFileSync(f.state, kind === 'foreign' ? JSON.stringify({ version: 1, extensionId: 'foreign', records: [] }) : kind === 'oversized' ? Buffer.alloc(1024 * 1024 + 1) : kind === 'invalid-utf8' ? Buffer.from([0xc0, 0xaf]) : '{')
  const before = kind === 'symlink' ? readFileSync(join(f.root, 'victim')) : readFileSync(f.state)
  assert.throws(() => f.install.menuRecords(), /state/)
  assert.throws(() => f.install.activateMenu('first', input, f.selected.digest), /state/)
  assert.deepEqual(kind === 'symlink' ? readFileSync(join(f.root, 'victim')) : readFileSync(f.state), before)
})

test('captured state ancestry and a failed publication preserve current state without adopting replacement folders', t => {
  const f = fixture(t), input = { arguments: { query: 'Owned' } }
  f.install.activateMenu('first', input, f.selected.digest)
  const store = createUserRaycastMenuState(f.state, f.selected.extensionId), before = readFileSync(f.state)
  assert.throws(() => store.update(records => {
    renameSync(join(f.path, 'state'), join(f.path, 'held-state')); mkdirSync(join(f.path, 'state'))
    return records.map(entry => ({ ...entry, button: { title: 'No', tooltip: '', icon: '' } }))
  }), /state/)
  assert.equal(existsSync(f.state), false); assert.deepEqual(readFileSync(join(f.path, 'held-state', 'menu-state-fixture.json.menu-commands.v1.json')), before)
})

test('foreign and retired owner callbacks cannot overwrite a command activation or its settled button', async t => {
  const f = fixture(t), owner = { webContentsId: 61 }
  let callbacks!: Parameters<ConstructorParameters<typeof UserRaycastCommandOwner>[0]['createManager']>[1]
  const commands = new UserRaycastCommandOwner({ install: f.install, isOwnerCurrent: () => true, onMessage: () => {}, createManager: (_command, actual) => {
    callbacks = actual
    return { start: async () => { callbacks.onSession(owner, 'owned-session'); callbacks.onMessage(owner, { type: 'ready', extensionId: f.selected.extensionId, sessionId: 'owned-session', revision: 0, root: tree({ title: 'Good' }) }) }, close: async () => {} } as unknown as UserRaycastManager
  } })
  await commands.start(owner, { arguments: { query: 'Owned' } })
  const before = readFileSync(f.state)
  const patch = { type: 'patch' as const, extensionId: f.selected.extensionId, sessionId: 'owned-session', revision: 1, root: tree({ title: 'Wrong' }) }
  callbacks.onMessage({ webContentsId: 999 }, patch)
  callbacks.onMessage(owner, { ...patch, sessionId: 'foreign-session' })
  callbacks.onMessage(owner, { ...patch, extensionId: 'foreign' })
  assert.deepEqual(readFileSync(f.state), before)
  await commands.close(); callbacks.onMessage(owner, patch)
  assert.deepEqual(readFileSync(f.state), before); assert.equal(commands.liveCommandCount, 0)
})

test('retirement during presentation cannot publish a button after its session loses custody', async t => {
  const f = fixture(t), owner = { webContentsId: 61 }
  let retire = false, stopped: Promise<void> | undefined
  let callbacks!: Parameters<ConstructorParameters<typeof UserRaycastCommandOwner>[0]['createManager']>[1]
  const commands = new UserRaycastCommandOwner({ install: f.install, isOwnerCurrent: () => true,
    onMessage: () => { if (retire) stopped = commands.close() }, createManager: (_command, actual) => {
      callbacks = actual
      return { start: async () => { callbacks.onSession(owner, 'owned-session'); callbacks.onMessage(owner, { type: 'ready', extensionId: f.selected.extensionId, sessionId: 'owned-session', revision: 0, root: tree({ title: 'Good' }) }) }, close: async () => {} } as unknown as UserRaycastManager
    } })
  await commands.start(owner, { arguments: { query: 'Owned' } }); const before = readFileSync(f.state)
  retire = true
  callbacks.onMessage(owner, { type: 'patch', extensionId: f.selected.extensionId, sessionId: 'owned-session', revision: 1, root: tree({ title: 'Retired' }) })
  await stopped
  assert.deepEqual(readFileSync(f.state), before); assert.equal(commands.liveCommandCount, 0)
})

test('quota, accessor and publication failures preserve the previous command file', t => {
  const f = fixture(t), input = { arguments: { query: 'Owned' } }
  f.install.activateMenu('first', input, f.selected.digest)
  const store = createUserRaycastMenuState(f.state, f.selected.extensionId), before = readFileSync(f.state)
  const entry = f.install.menuRecords()[0]!
  assert.throws(() => store.update(() => Array.from({ length: 257 }, (_, i) => ({ ...entry, command: 'command-' + i }))), /state/)
  assert.throws(() => store.update(() => Array.from({ length: 34 }, (_, i) => ({ ...entry, command: 'command-' + i, launch: { ...entry.launch, launchContext: { payload: 'x'.repeat(32000) } } }))), /state/)
  let accessed = false
  assert.throws(() => store.update(() => [{ ...entry, get button() { accessed = true; return { title: 'No', tooltip: '', icon: '' } } }]), /state/)
  assert.equal(accessed, false); assert.deepEqual(readFileSync(f.state), before)
  assert.throws(() => store.update(records => {
    renameSync(f.state, f.state + '.held'); mkdirSync(f.state)
    return records.map(entry => ({ ...entry, button: { title: 'No', tooltip: '', icon: '' } }))
  }), /state/)
  assert.deepEqual(readFileSync(f.state + '.held'), before); assert.ok(existsSync(f.state))
})

test('another writer changing or creating the record file cannot be overwritten by a stale publication', t => {
  const f = fixture(t), input = { arguments: { query: 'Owned' } }
  f.install.activateMenu('first', input, f.selected.digest)
  const store = createUserRaycastMenuState(f.state, f.selected.extensionId), before = readFileSync(f.state)
  assert.throws(() => store.update(records => {
    writeFileSync(f.state, 'Externally Changed')
    return records.map(entry => ({ ...entry, button: { title: 'Stale', tooltip: '', icon: '' } }))
  }), /state/)
  assert.equal(readFileSync(f.state, 'utf8'), 'Externally Changed')
  rmSync(f.state)
  assert.throws(() => store.update(() => { writeFileSync(f.state, before); return [{ command: 'second', digest: f.selected.digest, launch: { launchType: 'userInitiated', arguments: {} } }] }), /state/)
  assert.deepEqual(readFileSync(f.state), before)
})

test('unreadable activation state rejects the Desktop start before any runtime or native owner is created', async t => {
  const f = fixture(t), input = { arguments: { query: 'Owned' } }
  f.install.activateMenu('first', input, f.selected.digest); writeFileSync(f.state, 'Preserve Corrupt State')
  let created = 0
  const commands = new UserRaycastCommandOwner({ install: f.install, isOwnerCurrent: () => true, onMessage: () => {}, createManager: () => { created++; throw Error('Unexpected runtime creation') } })
  await assert.rejects(commands.start({ webContentsId: 61 }, input), /state/)
  assert.equal(created, 0); assert.equal(commands.liveCommandCount, 0); assert.equal(readFileSync(f.state, 'utf8'), 'Preserve Corrupt State')
})

test('cold saved SVG buttons reproject all appearance wires without reviving handlers or changing state', async t => {
  const { createUserRaycastDesktopMenu } = await import('../src/user-raycast-desktop-menu.ts')
  type Snapshot = import('../src/user-raycast-desktop-menu.ts').UserRaycastMacMenuSnapshot
  const f = fixture(t), input = { arguments: { query: 'SVG Saved 李' } }
  const svg = (xml: string) => 'data:image/svg+xml;base64,' + Buffer.from(xml).toString('base64')
  const themed = svg('<svg><rect width="2" height="3" fill="raycast-primary-text"/></svg>')
  const props = { title: 'Saved SVG 李', tooltip: 'Four Appearances', icon: '', iconLight: themed, iconDark: themed,
    iconFallbackLight: svg('<svg><text>&#xFEFF;A</text></svg>'),
    iconFallbackDark: svg('<svg><text>X<tspan>&#xFEFF;🙂</tspan>Y</text></svg>'),
    iconRenderingLight: 'template', iconFallbackRenderingDark: 'template',
    iconTintLight: '#f008', iconTintDark: '#1234', iconTintAdjustContrast: false, iconMask: 'roundedRectangle' }
  const root = tree(props)
  f.install.activateMenu('first', input, f.selected.digest)
  f.install.updateMenuButton(f.selected.extensionId, 'first', f.selected.digest, input, root)
  const before = readFileSync(f.state), reopened = new UserRaycastInstall(f.path), saved = reopened.menuRecords()[0]!
  assert.deepEqual(saved.button, props)
  assert.ok(Object.isFrozen(saved.button))
  assert.equal(saved.digest, f.selected.digest); assert.deepEqual(saved.launch.arguments, input.arguments)
  const snapshots: Snapshot[] = [], tracking: Array<(open: boolean) => void> = []
  const clicks: Array<(generation: string, eventId: string, clickType: string) => void> = []
  let starts = 0, sends = 0, created = 0, stopped = 0
  const errors: Error[] = []
  const controller = () => createUserRaycastDesktopMenu({
    icon: () => reopened.menuIcon('first', saved.digest), open: async () => { starts++ },
    createNative: (click, track) => {
      created++; clicks.push(click); tracking.push(track)
      return { update: wire => { snapshots.push(JSON.parse(wire) as Snapshot) }, close: () => { stopped++ } }
    }, send: () => { sends++ }, onError: error => { errors.push(error) },
  })
  const hot = controller(), cold = controller()
  try {
    hot.accept({ webContentsId: 71 }, { type: 'ready', extensionId: f.selected.extensionId, sessionId: 'svg-hot', revision: 0, root })
    const live = snapshots.at(-1)!
    hot.close()
    cold.restore(saved.button!)
    const restored = snapshots.at(-1)!
    assert.equal(created, 2); assert.equal(stopped, 1)
    assert.equal(restored.title, props.title); assert.equal(restored.tooltip, props.tooltip)
    assert.equal(restored.placeholder, true); assert.equal(restored.rows.length, 1); assert.equal(restored.rows[0]!.eventId, '')
    assert.deepEqual(restored.artwork, live.artwork)
    const artwork = restored.artwork; assert.ok(artwork)
    const decode = (source: string) => {
      const prefix = 'data:application/vnd.tockteam.svg+json;base64,'
      assert.ok(source.startsWith(prefix))
      const bytes = Buffer.from(source.slice(prefix.length), 'base64'); assert.ok(bytes.length <= 65536)
      return JSON.parse(bytes.toString('utf8'))
    }
    const models = [artwork.light, artwork.dark, artwork.fallbackLight, artwork.fallbackDark].map(decode)
    assert.deepEqual(models.map(model => model.version), [1, 1, 2, 2])
    assert.notEqual(artwork.light, artwork.dark)
    assert.deepEqual(models[2].nodes[1].children, [{ utf16: [0xfeff, 65] }])
    assert.deepEqual(models[3].nodes[1].children, ['X', 2, 'Y'])
    assert.deepEqual(models[3].nodes[2].children, [{ utf16: [0xfeff, 0xd83d, 0xde42] }])
    assert.deepEqual([artwork.templateLight, artwork.templateDark, artwork.fallbackTemplateLight, artwork.fallbackTemplateDark], [true, false, false, true])
    assert.deepEqual([artwork.tintLight, artwork.tintDark, artwork.mask], ['#ff000088', '#11223344', 'roundedRectangle'])
    assert.equal(starts, 0); assert.equal(sends, 0); assert.deepEqual(errors, [])
    assert.deepEqual(readFileSync(f.state), before)
    cold.close()
    for (const track of tracking) track(true)
    for (const click of clicks) click(restored.generation, 'action-0', 'left-click')
    await Promise.resolve()
    assert.equal(stopped, 2); assert.equal(starts, 0); assert.equal(sends, 0)
    assert.deepEqual(readFileSync(f.state), before); assert.deepEqual(errors, [])
  } finally { hot.close(); cold.close() }
})
