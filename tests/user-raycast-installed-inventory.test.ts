import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-installed-inventory-')), source = join(root, 'source'), installed = join(root, 'installed'), marker = join(root, 'executed'), install = new UserRaycastInstall(installed)
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(source)
  const manifest = { name: 'inventory-fixture', title: 'Offline Inventory', owner: 'fixture-owner', author: 'not-the-owner', commands: [
    { name: 'show', title: 'Search Fixture', subtitle: 'Manifest Search', mode: 'view', arguments: [{ name: 'query', type: 'text', placeholder: 'Query' }] },
    { name: 'background', title: 'Background Fixture', mode: 'no-view' },
    { name: 'menu', title: 'Menu Fixture', mode: 'menu-bar' },
  ] }
  writeFileSync(join(source, 'package.json'), JSON.stringify(manifest))
  for (const command of manifest.commands) writeFileSync(join(source, command.name + '.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'Unexpected command execution')`)
  writeFileSync(join(source, 'icon.png'), readFileSync(new URL('../assets/icon.png', import.meta.url)))
  const pinTree = (directory = installed): unknown => readdirSync(directory).sort().map(name => {
    const path = join(directory, name), stat = lstatSync(path)
    return { name, dev: stat.dev, ino: stat.ino, mode: stat.mode, mtimeMs: stat.mtimeMs, ...(stat.isDirectory() ? { entries: pinTree(path) } : stat.isSymbolicLink() ? { link: readlinkSync(path) } : { bytes: readFileSync(path).toString('base64') }) }
  })
  return { root, source, installed, marker, install, manifest, pinTree }
}

test('reviewed commands are listed without execution, enablement or mutation of the saved primary', t => {
  const f = fixture(t)
  assert.equal(f.install.inventory(), undefined)
  const selected = f.install.prepare(f.source, 'show')
  assert.equal(f.install.inventory(), undefined, 'Staged bytes are not an approved installed inventory')
  f.install.approve(selected.digest)
  const before = f.pinTree()
  const inventory = f.install.inventory()
  assert.deepEqual(inventory, { candidate: selected, enabled: false, ownerOrAuthorName: 'fixture-owner', commands: [
    { command: 'show', mode: 'view', launch: { digest: selected.digest, command: 'show', title: 'Search Fixture', subtitle: 'Manifest Search', arguments: [{ name: 'query', type: 'text', placeholder: 'Query', required: false }] } },
    { command: 'background', mode: 'no-view', launch: { digest: selected.digest, command: 'background', title: 'Background Fixture', arguments: [] } },
    { command: 'menu', mode: 'menu-bar', launch: { digest: selected.digest, command: 'menu', title: 'Menu Fixture', arguments: [] } },
  ] })
  assert.deepEqual(f.pinTree(), before)
  assert.equal(existsSync(join(f.installed, 'state')), false)
  assert.equal(existsSync(f.marker), false)
  assert.equal(f.install.runtimeDir(), undefined)
  f.install.enable()
  assert.deepEqual(f.install.inventory(), { ...inventory, enabled: true })
  assert.equal(f.install.launchInfo()!.command, 'show')
  assert.equal(existsSync(f.marker), false)
})

test('unbuilt and unsupported commands receive inert reasons without hiding healthy commands', t => {
  const f = fixture(t), extra = [
    { name: 'unbuilt', mode: 'view' },
    { name: 'future', mode: 'tool' },
    { name: 'invalid-input', mode: 'view', arguments: [{ name: 'query', type: 'future' }] },
    { name: 'invalid-title', mode: 'view', title: false },
    { name: 'invalid-subtitle', mode: 'no-view', subtitle: null },
  ]
  writeFileSync(join(f.source, 'package.json'), JSON.stringify({ ...f.manifest, commands: [...f.manifest.commands, ...extra] }))
  for (const command of extra.slice(1)) writeFileSync(join(f.source, command.name + '.js'), "throw Error('Never import inventory rows')")
  rmSync(join(f.source, 'icon.png'))
  const selected = f.install.prepare(f.source, 'show'); f.install.approve(selected.digest)
  const before = f.pinTree(), inventory = f.install.inventory()
  assert.ok(inventory)
  assert.equal(inventory.commands.length, 8)
  assert.equal(inventory.commands[0]!.launch?.title, 'Search Fixture')
  assert.equal(inventory.commands[1]!.launch?.title, 'Background Fixture')
  assert.deepEqual(inventory.commands.slice(2), [
    { command: 'menu', unavailableReason: 'unsupported-menu-icon' },
    { command: 'unbuilt', unavailableReason: 'not-built' },
    { command: 'future', unavailableReason: 'unsupported-mode' },
    { command: 'invalid-input', unavailableReason: 'unsupported-metadata' },
    { command: 'invalid-title', unavailableReason: 'unsupported-metadata' },
    { command: 'invalid-subtitle', unavailableReason: 'unsupported-metadata' },
  ])
  assert.deepEqual(f.pinTree(), before)
  assert.equal(existsSync(f.marker), false)
})

test('legacy launch metadata still rejects invalid declared inputs before reading unrelated private state', t => {
  const f = fixture(t)
  writeFileSync(join(f.source, 'package.json'), JSON.stringify({ ...f.manifest, commands: [{ name: 'show', mode: 'view', arguments: [{ name: 'query', type: 'future' }] }] }))
  const selected = f.install.prepare(f.source, 'show'); f.install.approve(selected.digest)
  writeFileSync(join(f.installed, 'state'), 'Unrelated preserved state collision')
  const before = f.pinTree()
  assert.throws(() => f.install.launchInfo(), { message: 'This command declares unsupported argument metadata.' })
  assert.deepEqual(f.pinTree(), before)
  assert.equal(existsSync(f.marker), false)
})

for (const mutation of ['changed-target', 'changed-namespace', 'invalid-selection', 'extra-file', 'wrong-trust', 'linked-trust'] as const) {
  test(`inventory refuses ${mutation} without adopting or rewriting it`, t => {
    const f = fixture(t), selected = f.install.prepare(f.source, 'show'); f.install.approve(selected.digest); f.install.enable()
    if (mutation === 'changed-target') writeFileSync(join(f.installed, 'current/background.js'), 'Unapproved sibling bytes')
    else if (mutation === 'changed-namespace') writeFileSync(join(f.installed, 'current/package.json'), JSON.stringify({ ...f.manifest, owner: 'different-owner' }))
    else if (mutation === 'invalid-selection') writeFileSync(join(f.installed, 'current/selection.json'), JSON.stringify({ ...selected, unexpected: 'Invalid saved selection' }))
    else if (mutation === 'extra-file') writeFileSync(join(f.installed, 'current/native-helper'), 'Unapproved helper, never execute')
    else if (mutation === 'wrong-trust') writeFileSync(join(f.installed, 'trust.json'), JSON.stringify({ digest: '0'.repeat(64), enabled: true }))
    else {
      const foreign = join(f.root, 'foreign-trust.json'); writeFileSync(foreign, JSON.stringify({ digest: selected.digest, enabled: true }))
      rmSync(join(f.installed, 'trust.json')); symlinkSync(foreign, join(f.installed, 'trust.json'))
    }
    const before = f.pinTree()
    assert.equal(f.install.inventory(), undefined)
    assert.deepEqual(f.pinTree(), before)
    assert.equal(existsSync(join(f.installed, 'state')), false)
    assert.equal(existsSync(f.marker), false)
  })
}

test('namespace discovery preserves exact admitted owner precedence without inventing an author fallback', t => {
  const f = fixture(t)
  for (const [owner, author, expected] of [
    [undefined, 'Author 李', 'Author 李'], ['  Owner 李  ', 'Ignored', '  Owner 李  '],
    [null, 'Not a Fallback', undefined], ['', 'Not a Fallback', undefined],
    [42, 'Not a Fallback', undefined], ['bad\u0000owner', 'Not a Fallback', undefined], ['\ud800', 'Not a Fallback', undefined],
    [undefined, undefined, undefined], ['__proto__', 'Ignored', '__proto__'],
  ]) {
    writeFileSync(join(f.source, 'package.json'), JSON.stringify({ ...f.manifest, owner, author }))
    const selected = f.install.prepare(f.source, 'show'); f.install.approve(selected.digest)
    const before = f.pinTree(), inventory = f.install.inventory(); assert.ok(inventory)
    assert.equal(inventory.ownerOrAuthorName, expected)
    assert.equal(Object.hasOwn(inventory, 'ownerOrAuthorName'), expected !== undefined)
    assert.deepEqual(f.pinTree(), before)
    assert.equal(existsSync(f.marker), false)
  }
})

test('inventory snapshots and nested argument choices cannot be changed by their reader', t => {
  const f = fixture(t)
  writeFileSync(join(f.source, 'package.json'), JSON.stringify({ ...f.manifest, commands: [{ name: 'show', mode: 'view', arguments: [{ name: 'query', type: 'dropdown', data: [{ title: '所有', value: '__proto__' }, { value: 'Other' }] }] }] }))
  const selected = f.install.prepare(f.source, 'show'); f.install.approve(selected.digest)
  const inventory = f.install.inventory(); assert.ok(inventory)
  const row = inventory.commands[0]; assert.ok(row?.launch)
  const argument = row.launch.arguments[0]; assert.ok(argument?.data)
  const objects = [inventory, inventory.candidate, inventory.commands, row, row.launch, row.launch.arguments, argument, argument.data, ...argument.data]
  for (const object of objects) { assert.equal(Object.isFrozen(object), true); assert.equal(Reflect.set(object, 'unexpected', 'No Mutation'), false) }
  assert.equal(argument.data[0]!.value, '__proto__')
  assert.deepEqual(f.install.inventory(), inventory)
  assert.equal(existsSync(f.marker), false)
})

test('cold inventory, update and recovery preserve existing state/support/cache ownership and command subtitle separation', t => {
  const f = fixture(t), selected = f.install.prepare(f.source, 'show'); f.install.approve(selected.digest); f.install.enable()
  const statePath = f.install.statePath(selected.extensionId), support = join(f.installed, 'state', selected.extensionId + '.support')
  writeFileSync(statePath, '{"legacy":"Preserve the exact bytes"}')
  writeFileSync(statePath + '.local-storage.v1.json', '{"version":1,"values":{"private":false}}')
  mkdirSync(support, { mode: 0o750 }); writeFileSync(join(support, 'kept-user-file'), 'Existing Support Data')
  writeFileSync(join(f.installed, 'state', selected.extensionId + '.cache-owner.v1.json'), 'Existing cache ownership receipt, not adopted by inventory')
  f.install.updateCommandMetadata(selected.extensionId, 'show', selected.digest, { subtitle: 'Saved Search' })
  f.install.updateCommandMetadata(selected.extensionId, 'background', selected.digest, { subtitle: 'Saved Background' })
  const read = (install = f.install) => { const before = f.pinTree(); const value = install.inventory(); assert.deepEqual(f.pinTree(), before); assert.ok(value); return value }
  const first = read(), privateState = f.pinTree(join(f.installed, 'state'))
  assert.equal(first.commands[0]!.launch?.subtitle, 'Saved Search'); assert.equal(first.commands[1]!.launch?.subtitle, 'Saved Background')
  assert.deepEqual(read(new UserRaycastInstall(f.installed)), first)
  writeFileSync(join(f.source, 'package.json'), JSON.stringify({ ...f.manifest, version: '2.0.0', commands: f.manifest.commands.map(command => command.name === 'show' ? { ...command, title: 'New Search Title' } : command) }))
  assert.deepEqual(read(), first, 'Live source is not discovery authority')
  const next = f.install.prepare(f.source, 'show'); assert.deepEqual(read(), first, 'A pending candidate cannot replace discovery')
  f.install.approve(next.digest)
  const second = read(); assert.equal(second.enabled, false); assert.equal(second.candidate.digest, next.digest); assert.equal(second.commands[0]!.launch?.title, 'New Search Title'); assert.equal(second.commands[0]!.launch?.subtitle, 'Saved Search')
  f.install.recoverPrevious(); assert.deepEqual(read(new UserRaycastInstall(f.installed)), { ...first, enabled: false })
  assert.deepEqual(f.pinTree(join(f.installed, 'state')), privateState)
  assert.equal(existsSync(f.marker), false)
})

test('unreadable private subtitle data is not followed, overwritten, or mistaken for successful launch metadata', t => {
  const f = fixture(t), selected = f.install.prepare(f.source, 'show'); f.install.approve(selected.digest)
  const state = f.install.statePath(selected.extensionId), foreign = join(f.root, 'foreign-metadata')
  writeFileSync(foreign, '{"show":"Foreign Subtitle"}')
  symlinkSync(foreign, state + '.command-metadata.v1.json')
  const before = f.pinTree(), inventory = f.install.inventory(); assert.ok(inventory)
  assert.deepEqual(inventory.commands, f.manifest.commands.map(command => ({ command: command.name, unavailableReason: 'metadata-unavailable' })))
  assert.deepEqual(f.pinTree(), before); assert.equal(readFileSync(foreign, 'utf8'), '{"show":"Foreign Subtitle"}')
  assert.equal(existsSync(f.marker), false)
})

test('invalid saved subtitles are distinguished from invalid manifest metadata without hiding healthy commands', t => {
  const f = fixture(t), selected = f.install.prepare(f.source, 'show'); f.install.approve(selected.digest)
  const state = f.install.statePath(selected.extensionId)
  writeFileSync(state + '.command-metadata.v1.json', JSON.stringify({ show: 'Invalid\u0000Saved Subtitle' }))
  const before = f.pinTree(), inventory = f.install.inventory(); assert.ok(inventory)
  assert.deepEqual(inventory.commands[0], { command: 'show', unavailableReason: 'metadata-unavailable' })
  assert.equal(inventory.commands[1]!.launch?.title, 'Background Fixture')
  assert.deepEqual(f.pinTree(), before); assert.equal(existsSync(f.marker), false)
})

test('the complete bounded manifest is inventoried from one approved large bundle without importing commands', t => {
  const f = fixture(t), commands = Array.from({ length: 128 }, (_, index) => ({ name: 'command-' + index, mode: 'view' }))
  for (const name of readdirSync(f.source)) rmSync(join(f.source, name))
  writeFileSync(join(f.source, 'package.json'), JSON.stringify({ ...f.manifest, commands }))
  for (const command of commands.slice(0, 126)) writeFileSync(join(f.source, command.name + '.js'), command === commands[0] ? Buffer.alloc(14 * 1024 * 1024, 32) : "throw Error('Never Import')")
  const selected = f.install.prepare(f.source, commands[0]!.name); f.install.approve(selected.digest)
  const before = f.pinTree(), inventory = f.install.inventory(); assert.ok(inventory)
  assert.equal(inventory.commands.length, 128); assert.equal(inventory.commands.filter(command => command.launch).length, 126)
  assert.deepEqual(inventory.commands.slice(-2), commands.slice(-2).map(command => ({ command: command.name, unavailableReason: 'not-built' })))
  assert.deepEqual(f.pinTree(), before); assert.equal(existsSync(join(f.installed, 'state')), false)
  assert.equal(existsSync(f.marker), false)
})
