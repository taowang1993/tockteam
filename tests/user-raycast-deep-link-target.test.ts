import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { resolveUserRaycastDeepLinkTarget } from '../src/user-raycast-deep-link-target.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastCommandLaunchError, type UserRaycastCommandLaunch } from '../src/user-raycast-launch.ts'

type Command = { name: string; mode: 'view' | 'no-view' | 'menu-bar'; arguments?: object[] }
function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-deep-link-target-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const legacyRoot = join(root, 'legacy'), catalogRoot = join(root, 'catalog')
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  const source = (label: string, extensionName: string, owner: string, commands: readonly Command[]) => {
    const folder = join(root, label); mkdirSync(folder)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: extensionName, author: owner, title: 'Offline Fixture', commands }))
    for (const command of commands) writeFileSync(join(folder, `${command.name}.js`), "throw Error('Deep-link resolution must not import command code')")
    if (commands.some(command => command.mode === 'menu-bar')) writeFileSync(join(folder, 'icon.png'), readFileSync('assets/icon.png'))
    return folder
  }
  const addLegacy = (extensionName: string, owner: string, commands: readonly Command[]) => {
    const install = new UserRaycastInstall(legacyRoot), candidate = install.prepare(source('legacy-source', extensionName, owner, commands), commands[0]!.name)
    install.approve(candidate.digest); install.enable()
    return { id: 'legacy', install, candidate }
  }
  const addCatalog = async (label: string, extensionName: string, owner: string, commands: readonly Command[], enabled = false) => {
    const candidate = await catalog.prepare(source(label, extensionName, owner, commands), commands[0]!.name)
    const { id, install } = await catalog.approve(candidate.digest)
    if (enabled) install.enable()
    return { id, install, candidate }
  }
  return { root, legacyRoot, catalogRoot, catalog, source, addLegacy, addCatalog }
}
const request = (ownerOrAuthorName: string, extensionName = 'shared_tools', name = 'run', type: 'userInitiated' | 'background' = 'userInitiated', values: Partial<UserRaycastCommandLaunch> = {}): UserRaycastCommandLaunch => ({ ownerOrAuthorName, extensionName, name, type, ...values })
const failure = (code: UserRaycastCommandLaunchError['code']) => (error: unknown) => error instanceof UserRaycastCommandLaunchError && error.code === code

test('an exact owner identity wins among duplicate slugs and returns prepared immutable input without changing selection', async t => {
  const f = fixture(t), first = f.addLegacy('shared_tools', 'First Owner', [{ name: 'primary', mode: 'no-view' }, { name: 'run', mode: 'view', arguments: [{ name: 'query', type: 'text', required: true }] }])
  const second = await f.addCatalog('second-source', 'shared_tools', 'Second Owner', [{ name: 'run', mode: 'no-view' }], true)
  const selectedId = f.catalog.selected().id, beforeCatalog = readFileSync(join(f.catalogRoot, 'selected.v1.json'), 'utf8')
  const target = await resolveUserRaycastDeepLinkTarget(f.catalog, request('First Owner', 'shared_tools', 'run', 'background', { arguments: { query: '  雪 + tea  ' }, fallbackText: ' keep me ' }))
  assert.equal(target.installationId, 'legacy'); assert.equal(target.digest, first.candidate.digest); assert.equal(target.command, 'run'); assert.equal(target.mode, 'view')
  assert.deepEqual(target.input, { launchType: 'userInitiated', arguments: { query: '  雪 + tea  ' }, fallbackText: ' keep me ' })
  assert.ok(Object.isFrozen(target)); assert.ok(Object.isFrozen(target.input)); assert.ok(Object.isFrozen(target.input.arguments))
  assert.equal(f.catalog.selected().id, selectedId)
  assert.equal(first.install.launchInfo()!.command, 'primary')
  assert.equal(readFileSync(join(f.catalogRoot, 'selected.v1.json'), 'utf8'), beforeCatalog); assert.equal(second.install.status().enabled, true)
  assert.equal(existsSync(join(f.root, 'executed')), false)
})

test('an unapproved current identity remains reserved and cannot redirect to another owner', async t => {
  const f = fixture(t), unapproved = await f.addCatalog('unapproved-current', 'shared_tools', 'Exact Owner', [{ name: 'run', mode: 'view' }])
  f.addLegacy('shared_tools', 'Other Owner', [{ name: 'run', mode: 'no-view' }])
  const trustPath = join(f.catalogRoot, unapproved.id, 'trust.json')
  writeFileSync(trustPath, JSON.stringify({ digest: '0'.repeat(64), enabled: false }))
  const before = readFileSync(trustPath)
  assert.equal(unapproved.install.installedIdentity(), undefined, 'existing approval-gated identity contract stays intact')
  assert.ok([...f.catalog.iterateIdentities()].some(entry => entry.id === unapproved.id && entry.identity?.candidate.digest === unapproved.candidate.digest))
  await assert.rejects(resolveUserRaycastDeepLinkTarget(f.catalog, request('Exact Owner')), (error: unknown) => (error as { code?: string }).code === 'not-approved')
  await assert.rejects(resolveUserRaycastDeepLinkTarget(f.catalog, request('Unknown Owner')), /not installed|ambiguous/i)
  assert.deepEqual(readFileSync(trustPath), before)
})

test('an unreadable current identity cannot be skipped in favor of a different installation', async t => {
  const f = fixture(t), damaged = await f.addCatalog('damaged-current', 'shared_tools', 'Exact Owner', [{ name: 'run', mode: 'view' }])
  f.addLegacy('shared_tools', 'Other Owner', [{ name: 'run', mode: 'no-view' }])
  const manifest = join(f.catalogRoot, damaged.id, 'current', 'package.json')
  writeFileSync(manifest, '{invalid')
  assert.throws(() => [...f.catalog.iterateIdentities()], /identity|unavailable|recovery/i)
  await assert.rejects(resolveUserRaycastDeepLinkTarget(f.catalog, request('Exact Owner')), /identity|unavailable|recovery|changed/i)
})

test('an unprovable catalog slot prevents a bare-slug redirect to another owner', async t => {
  const f = fixture(t)
  f.addLegacy('shared_tools', 'Other Owner', [{ name: 'run', mode: 'no-view' }])
  await f.addCatalog('known-source', 'different_tools', 'Known Owner', [{ name: 'run', mode: 'view' }])
  mkdirSync(join(f.catalogRoot, '0'.repeat(64)), { mode: 0o700 })
  await assert.rejects(resolveUserRaycastDeepLinkTarget(f.catalog, request('Missing Owner')), /namespace|identity|unavailable|recovery|changed/i)
})

test('a unique slug can resolve without an owner hint, while duplicate slug fallback is refused', async t => {
  const single = fixture(t); await single.addCatalog('one-source', 'shared_tools', 'Only Owner', [{ name: 'run', mode: 'no-view' }], true)
  const fallback = await resolveUserRaycastDeepLinkTarget(single.catalog, request('Old Display Name'))
  assert.equal(fallback.mode, 'no-view'); assert.equal(fallback.input.launchType, 'userInitiated')
  const many = fixture(t); many.addLegacy('shared_tools', 'First Owner', [{ name: 'run', mode: 'view' }])
  await many.addCatalog('two-source', 'shared_tools', 'Second Owner', [{ name: 'run', mode: 'view' }], true)
  await assert.rejects(resolveUserRaycastDeepLinkTarget(many.catalog, request('Unknown Owner')), /not installed|not-installed|changed|ambiguous/i)
})

test('disabled, unapproved and missing-command exact namespaces never redirect to another owner', async t => {
  const f = fixture(t), disabled = await f.addCatalog('disabled-source', 'shared_tools', 'Target Owner', [{ name: 'other', mode: 'no-view' }])
  const enabled = f.addLegacy('shared_tools', 'Different Owner', [{ name: 'run', mode: 'view' }])
  await assert.rejects(resolveUserRaycastDeepLinkTarget(f.catalog, request('Target Owner')), /disabled|not-approved|not installed|not-installed/i)
  assert.equal(enabled.install.status().enabled, true); assert.equal(disabled.install.status().enabled, false)

  const staged = await f.catalog.prepare(f.source('staged-source', 'shared_tools', 'Unapproved Owner', [{ name: 'run', mode: 'view' }]), 'run')
  await assert.rejects(resolveUserRaycastDeepLinkTarget(f.catalog, request('Unapproved Owner')), /not installed|not-installed|not-approved|changed/i)
  assert.equal(f.catalog.pending()?.digest, staged.digest)

  const absentCommand = await f.addCatalog('missing-command-source', 'shared_tools', 'Missing Command Owner', [{ name: 'other', mode: 'view' }], true)
  await assert.rejects(resolveUserRaycastDeepLinkTarget(f.catalog, request('Missing Command Owner')), /not installed|not-installed|changed/i)
  assert.equal(absentCommand.install.status().enabled, true)
})

test('preserves background for headless commands and rejects background menu-bar input', async t => {
  const f = fixture(t), headless = await f.addCatalog('headless-source', 'shared_tools', 'Headless Owner', [{ name: 'run', mode: 'no-view' }], true)
  const target = await resolveUserRaycastDeepLinkTarget(f.catalog, request('Headless Owner', 'shared_tools', 'run', 'background'))
  assert.equal(target.input.launchType, 'background'); assert.equal(target.digest, headless.candidate.digest)

  const menu = fixture(t), menuInstall = await menu.addCatalog('menu-source', 'shared_tools', 'Menu Owner', [{ name: 'menu', mode: 'menu-bar' }], true)
  const allowed = await resolveUserRaycastDeepLinkTarget(menu.catalog, request('Menu Owner', 'shared_tools', 'menu'))
  assert.equal(allowed.mode, 'menu-bar'); assert.equal(allowed.input.launchType, 'userInitiated')
  await assert.rejects(resolveUserRaycastDeepLinkTarget(menu.catalog, request('Menu Owner', 'shared_tools', 'menu', 'background')), failure('invalid-input'))
  assert.equal(menuInstall.install.status().enabled, true)
})

test('argument declaration failures, cancellation, and stale current identity reject before any command import', async t => {
  const f = fixture(t), installed = await f.addCatalog('arguments-source', 'shared_tools', 'Argument Owner', [{ name: 'run', mode: 'view', arguments: [{ name: 'query', type: 'text', required: true }, { name: 'kind', type: 'dropdown', data: [{ title: 'One', value: 'one' }] }] }], true)
  await assert.rejects(resolveUserRaycastDeepLinkTarget(f.catalog, request('Argument Owner', 'shared_tools', 'run', 'userInitiated', { arguments: { query: ' ', kind: 'one' } })), failure('invalid-input'))
  await assert.rejects(resolveUserRaycastDeepLinkTarget(f.catalog, request('Argument Owner'), () => false), /cancel/i)
  let checks = 0
  await assert.rejects(resolveUserRaycastDeepLinkTarget(f.catalog, request('Argument Owner'), () => ++checks < 3), /cancel/i)
  await f.catalog.remove(installed.id)
  await assert.rejects(resolveUserRaycastDeepLinkTarget(f.catalog, request('Argument Owner')), /not installed|not-installed|changed/i)
  assert.equal(existsSync(join(f.root, 'executed')), false)
})

test('catalog identity iteration admits authenticated disabled installs without changing decisions', async t => {
  const f = fixture(t), added = await f.addCatalog('identity-source', 'shared_tools', 'Identity Owner', [{ name: 'run', mode: 'view' }])
  const before = readFileSync(join(f.catalogRoot, 'selected.v1.json'), 'utf8'), enabled = added.install.status().enabled
  const identities = [...f.catalog.iterateIdentities()]
  assert.ok(identities.some(entry => entry.id === added.id && entry.identity?.candidate.digest === added.candidate.digest && entry.identity.ownerOrAuthorName === 'Identity Owner'))
  assert.equal(added.install.status().enabled, enabled); assert.equal(readFileSync(join(f.catalogRoot, 'selected.v1.json'), 'utf8'), before)
})

test('duplicate exact namespaces and changed current namespaces cannot pick an alternate installation', async t => {
  const duplicate = fixture(t)
  await duplicate.addCatalog('member-source', 'shared_tools', 'Same Owner', [{ name: 'run', mode: 'view' }], true)
  duplicate.addLegacy('shared_tools', 'Same Owner', [{ name: 'run', mode: 'no-view' }])
  await assert.rejects(resolveUserRaycastDeepLinkTarget(duplicate.catalog, request('Same Owner')), failure('not-installed'))

  const changed = fixture(t), installed = await changed.addCatalog('original-source', 'shared_tools', 'Original Owner', [{ name: 'run', mode: 'view' }], true)
  const replacement = installed.install.prepare(changed.source('foreign-source', 'shared_tools', 'Changed Owner', [{ name: 'run', mode: 'view' }]), 'run')
  installed.install.approve(replacement.digest)
  await assert.rejects(resolveUserRaycastDeepLinkTarget(changed.catalog, request('Original Owner')), /namespace.*changed/i)
})

test('a target changed after identity lookup is rejected with its old captured digest', async t => {
  const f = fixture(t), installed = await f.addCatalog('original-source', 'shared_tools', 'Exact Owner', [{ name: 'run', mode: 'view' }], true)
  const source = f.source('replacement-source', 'shared_tools', 'Exact Owner', [{ name: 'other', mode: 'view' }])
  const identities = f.catalog.iterateIdentities.bind(f.catalog)
  f.catalog.iterateIdentities = function* () {
    for (const entry of identities()) {
      yield entry
      if (entry.id === installed.id) { const next = installed.install.prepare(source, 'other'); installed.install.approve(next.digest); installed.install.enable() }
    }
  }
  await assert.rejects(resolveUserRaycastDeepLinkTarget(f.catalog, request('Exact Owner')), /changed|refresh/i)
  assert.notEqual(installed.install.status().digest, installed.candidate.digest)
})

test('resolution snapshots caller input before yielding and rejects non-link context or accessor fields', async t => {
  const f = fixture(t)
  await f.addCatalog('input-source', 'shared_tools', 'Exact Owner', [{ name: 'run', mode: 'view', arguments: [{ name: 'query', type: 'text', required: true }, { name: 'kind', type: 'dropdown', data: [{ value: 'one' }] }] }], true)
  const args = { query: 'Before Yield', kind: 'one' }, input = request('Exact Owner', 'shared_tools', 'run', 'userInitiated', { arguments: args })
  const pending = resolveUserRaycastDeepLinkTarget(f.catalog, input)
  args.query = 'After Yield'
  assert.deepEqual((await pending).input.arguments, { query: 'Before Yield', kind: 'one' })
  await assert.rejects(resolveUserRaycastDeepLinkTarget(f.catalog, request('Exact Owner', 'shared_tools', 'run', 'userInitiated', { arguments: { query: 'Valid', kind: 'unknown' } })), failure('invalid-input'))
  await assert.rejects(resolveUserRaycastDeepLinkTarget(f.catalog, request('Exact Owner', 'shared_tools', 'run', 'userInitiated', { context: { unused: 'Not a Link Field' } })), failure('invalid-input'))
  let reads = 0
  const accessor = Object.defineProperty(request('Exact Owner'), 'arguments', { enumerable: true, get() { reads++; return args } })
  await assert.rejects(resolveUserRaycastDeepLinkTarget(f.catalog, accessor), failure('invalid-input'))
  assert.equal(reads, 0)
})
