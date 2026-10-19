import assert from 'node:assert/strict'
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-menu-discovery-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return { root }
}

function source(root: string, extensionId: string, author: string, mode: 'view' | 'menu-bar' = 'view'): string {
  const directory = join(root, `source-${extensionId}`)
  mkdirSync(directory)
  writeFileSync(join(directory, 'package.json'), JSON.stringify({ name: extensionId, author, title: extensionId, commands: [{ name: 'open', mode }] }))
  // Importing command code during discovery would fail this fixture immediately.
  writeFileSync(join(directory, 'open.js'), "throw new Error('Menu discovery must never import command code')")
  if (mode === 'menu-bar') copyFileSync(new URL('../assets/icon.png', import.meta.url), join(directory, 'icon.png'))
  return directory
}

test('an owned installation with no state has no saved menu state', t => {
  const f = fixture(t), root = join(f.root, 'install')
  mkdirSync(root)
  const install = new UserRaycastInstall(root), before = lstatSync(root)

  assert.equal(install.mayHaveSavedMenuState(), false)
  const after = lstatSync(root)
  assert.equal(after.dev, before.dev)
  assert.equal(after.ino, before.ino)
  assert.equal(after.mode, before.mode)
  assert.deepEqual(readdirSync(root), [])
})

test('menu-state probing treats every present state entry as potentially containing saved records', t => {
  const f = fixture(t)
  for (const kind of ['empty directory', 'regular file', 'directory link', 'dangling link'] as const) {
    const root = join(f.root, `install-${kind.replaceAll(' ', '-')}`), state = join(root, 'state')
    mkdirSync(root)
    if (kind === 'empty directory') mkdirSync(state)
    else if (kind === 'regular file') writeFileSync(state, 'foreign state marker')
    else if (kind === 'directory link') {
      const target = join(f.root, 'linked-state-target')
      mkdirSync(target)
      symlinkSync(target, state, 'dir')
    } else symlinkSync(join(f.root, 'missing-state-target'), state, 'dir')

    assert.equal(new UserRaycastInstall(root).mayHaveSavedMenuState(), true, kind)
    assert.equal(lstatSync(state).isSymbolicLink(), kind.endsWith('link'))
  }
})

test('menu-state probing falls back conservatively for a missing or linked install root or ancestor', t => {
  const f = fixture(t)
  const missing = new UserRaycastInstall(join(f.root, 'missing-install'))
  assert.equal(missing.mayHaveSavedMenuState(), true, 'a missing root is not a stable owned root')
  assert.equal(existsSync(join(f.root, 'missing-install')), false, 'probing must not create the install root')

  const target = join(f.root, 'real-install')
  mkdirSync(target)
  const rootLink = join(f.root, 'install-link')
  symlinkSync(target, rootLink, 'dir')
  assert.equal(new UserRaycastInstall(rootLink).mayHaveSavedMenuState(), true, 'a linked install root is uncertain')

  const actualParent = join(f.root, 'actual-parent')
  mkdirSync(join(actualParent, 'install'), { recursive: true })
  const parentLink = join(f.root, 'parent-link')
  symlinkSync(actualParent, parentLink, 'dir')
  assert.equal(new UserRaycastInstall(join(parentLink, 'install')).mayHaveSavedMenuState(), true, 'a linked ancestor is uncertain')
})

test('catalog menu discovery skips only safe state absence and preserves authenticated legacy and keyed entries', async t => {
  const f = fixture(t), catalogRoot = join(f.root, 'catalog'), legacyRoot = join(f.root, 'legacy')
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })

  const legacy = new UserRaycastInstall(legacyRoot), legacyCandidate = legacy.prepare(source(f.root, 'legacy-menu', 'Legacy Author', 'menu-bar'), 'open')
  legacy.approve(legacyCandidate.digest); legacy.enable()
  legacy.activateMenu('open', {}, legacyCandidate.digest)

  const keyedCandidate = await catalog.prepare(source(f.root, 'keyed-view', 'Keyed Author'), 'open')
  const keyed = await catalog.approve(keyedCandidate.digest)
  keyed.install.enable()
  const keyedState = keyed.install.statePath(keyedCandidate.extensionId)
  writeFileSync(join(dirname(keyedState), 'unrelated-foreign-state'), 'conservative presence is sufficient')

  const absentCandidate = await catalog.prepare(source(f.root, 'without-state', 'No State Author'), 'open')
  const absent = await catalog.approve(absentCandidate.digest)
  absent.install.enable()
  assert.equal(absent.install.mayHaveSavedMenuState(), false)

  const cold = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  const found = [...cold.iterateMenuEntries()]
  assert.deepEqual(found.map(entry => entry.id).sort(), [keyed.id, 'legacy'].sort())
  assert.equal(found.some(entry => entry.id === absent.id), false, 'only the proven-missing state root is omitted')
  for (const entry of found) assert.deepEqual(entry, cold.entry(entry.id), 'present-state discovery retains the normal authenticated entry path')

  const legacyEntry = found.find(entry => entry.id === 'legacy')!
  assert.equal(legacyEntry.inventory?.candidate.extensionId, 'legacy-menu')
  assert.equal(legacyEntry.inventory?.candidate.digest, legacyCandidate.digest)
  const saved = cold.installation('legacy').menuRecords()
  assert.equal(saved.length, 1)
  assert.equal(saved[0]?.command, 'open')
  assert.equal(saved[0]?.digest, legacyCandidate.digest)
  assert.deepEqual(saved[0]?.launch, { launchType: 'userInitiated', arguments: {} })
  assert.equal(keyed.install.status().digest, keyedCandidate.digest)
  assert.equal(existsSync(join(legacyRoot, 'state/legacy-menu.json.menu-commands.v1.json')), true)
})

test('an empty state directory remains in conservative catalog menu discovery', async t => {
  const f = fixture(t), catalogRoot = join(f.root, 'catalog'), legacyRoot = join(f.root, 'legacy')
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  const candidate = await catalog.prepare(source(f.root, 'empty-state', 'Empty State Author'), 'open')
  const applied = await catalog.approve(candidate.digest)
  applied.install.enable()
  applied.install.statePath(candidate.extensionId)

  const cold = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  const entries = [...cold.iterateMenuEntries()]
  assert.deepEqual(entries.map(entry => entry.id), [applied.id])
  assert.deepEqual(entries[0], cold.entry(applied.id))
  assert.deepEqual(cold.installation(applied.id).menuRecords(), [])
})

test('catalog ownership corruption is still rejected when the install has no state directory', async t => {
  const f = fixture(t), catalogRoot = join(f.root, 'catalog'), legacyRoot = join(f.root, 'legacy')
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  const candidate = await catalog.prepare(source(f.root, 'no-state-owned', 'Original Author'), 'open')
  const applied = await catalog.approve(candidate.digest)
  assert.equal(applied.install.mayHaveSavedMenuState(), false)

  const receiptPath = join(catalogRoot, applied.id, 'member.v1.json')
  const receipt = JSON.parse(readFileSync(receiptPath, 'utf8')) as { namespace: { ownerOrAuthorName: string } }
  receipt.namespace.ownerOrAuthorName = 'Changed Author'
  writeFileSync(receiptPath, JSON.stringify(receipt))

  assert.throws(() => [...catalog.iterateMenuEntries()], /namespace|ownership|changed/i)
})

test('catalog entry bounds are enforced even when every installation has no state directory', async t => {
  const f = fixture(t), catalogRoot = join(f.root, 'catalog'), legacyRoot = join(f.root, 'legacy')
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  const candidate = await catalog.prepare(source(f.root, 'bounded-no-state', 'Bounded Author'), 'open')
  const applied = await catalog.approve(candidate.digest)
  assert.equal(applied.install.mayHaveSavedMenuState(), false)
  for (let index = 0; index < 128; index++) mkdirSync(join(catalogRoot, `foreign-${String(index).padStart(3, '0')}`))

  assert.throws(() => [...catalog.iterateMenuEntries()], /bound/i)
})

test('present state does not bypass catalog namespace authentication', async t => {
  const f = fixture(t), catalogRoot = join(f.root, 'catalog'), legacyRoot = join(f.root, 'legacy')
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  const candidate = await catalog.prepare(source(f.root, 'present-state-owned', 'Original Author'), 'open')
  const applied = await catalog.approve(candidate.digest)
  applied.install.enable()
  applied.install.statePath(candidate.extensionId)

  const replacement = applied.install.prepare(source(f.root, 'different-namespace', 'Different Author'), 'open')
  applied.install.approve(replacement.digest); applied.install.enable()
  assert.equal(applied.install.mayHaveSavedMenuState(), true)
  assert.throws(() => catalog.entry(applied.id), /namespace/i)
  assert.throws(() => [...catalog.iterateMenuEntries()], /namespace|ownership|changed/i)
})

test('disabled saved menus and unapproved legacy state do not become active menu records', async t => {
  const f = fixture(t), catalogRoot = join(f.root, 'catalog'), legacyRoot = join(f.root, 'legacy')
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  const candidate = await catalog.prepare(source(f.root, 'disabled-menu', 'Disabled Author', 'menu-bar'), 'open')
  const applied = await catalog.approve(candidate.digest)
  applied.install.enable()
  applied.install.activateMenu('open', {}, candidate.digest)
  const savedPath = join(dirname(applied.install.statePath(candidate.extensionId)), `${candidate.extensionId}.json.menu-commands.v1.json`)
  const savedBytes = readFileSync(savedPath)
  applied.install.disable()

  const legacy = new UserRaycastInstall(legacyRoot)
  const unapproved = legacy.prepare(source(f.root, 'unapproved-menu', 'Unapproved Author', 'menu-bar'), 'open')
  const unapprovedState = legacy.statePath(unapproved.extensionId)
  writeFileSync(join(dirname(unapprovedState), 'unrelated-unapproved-state'), 'not an activation receipt')

  const cold = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  const found = [...cold.iterateMenuEntries()]
  assert.deepEqual(found.map(entry => entry.id), [applied.id])
  assert.deepEqual(cold.installation(applied.id).menuRecords(), [], 'disabled installations retain saved bytes but expose no active records')
  assert.deepEqual(readFileSync(savedPath), savedBytes)
  assert.deepEqual(legacy.menuRecords(), [], 'an unapproved staged command cannot authenticate saved menu records')
})
