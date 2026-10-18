import assert from 'node:assert/strict'
import { chmodSync, existsSync, lstatSync, mkdtempSync, mkdirSync, promises as fsPromises, readFileSync, readdirSync, readlinkSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-install-catalog-test-')), catalogRoot = join(root, 'catalog'), legacyRoot = join(root, 'legacy'), marker = join(root, 'executed')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = (name: string, author: string) => {
    const directory = mkdtempSync(join(root, 'source-' + name + '-'))
    writeFileSync(join(directory, 'package.json'), JSON.stringify({ name, author, title: name, commands: [{ name: 'run', mode: 'view' }] }))
    writeFileSync(join(directory, 'run.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'Never execute catalog metadata')`)
    return directory
  }
  const firstSource = source('first-extension', 'First Author'), secondSource = source('second-extension', 'Second Author'), legacy = new UserRaycastInstall(legacyRoot)
  const first = legacy.prepare(firstSource, 'run'); legacy.approve(first.digest); legacy.enable()
  const state = legacy.statePath(first.extensionId); writeFileSync(state, '{"private":"Preserve Legacy Bytes"}')
  const support = legacy.prepareSupportDirectory(first.extensionId, first.digest).path; writeFileSync(join(support, 'user-data'), 'Keep Legacy Support')
  const pins = (directory: string): unknown => readdirSync(directory).sort().map(name => {
    const path = join(directory, name), stat = lstatSync(path)
    return { name, dev: stat.dev, ino: stat.ino, mode: stat.mode, mtimeMs: stat.mtimeMs, ...(stat.isDirectory() ? { entries: pins(path) } : stat.isSymbolicLink() ? { link: readlinkSync(path) } : { bytes: readFileSync(path).toString('base64') }) }
  })
  const catalog = () => new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  return { root, catalogRoot, legacyRoot, marker, firstSource, secondSource, source, legacy, first, state, support, pins, catalog }
}

test('a separately approved extension survives cold selection without replacing or moving the existing installation', async t => {
  const f = fixture(t), catalog = f.catalog(), before = f.pins(f.legacyRoot)
  assert.equal(catalog.selected().id, 'legacy'); assert.equal(catalog.selected().install.runtimeDir(), f.legacy.runtimeDir())
  assert.equal(catalog.entries().length, 1); assert.equal(catalog.entries()[0]!.inventory!.candidate.extensionId, f.first.extensionId)
  assert.equal(existsSync(f.catalogRoot), false, 'Discovery must not create a catalog or migrate legacy data')
  const second = await catalog.prepare(f.secondSource, 'run')
  assert.equal(second.extensionId, 'second-extension'); assert.deepEqual(catalog.pending(), second)
  assert.equal(catalog.selected().id, 'legacy'); assert.equal(catalog.entries().length, 1, 'Staged commands are not installed inventory')
  assert.equal(catalog.resolveInstall({ extensionName: 'second-extension', ownerOrAuthorName: 'Second Author' }), undefined)
  const applied = await catalog.approve(second.digest)
  assert.notEqual(applied.id, 'legacy'); assert.equal(applied.install.status().enabled, false); assert.equal(applied.install.status().installed, true)
  assert.equal(catalog.selected().id, applied.id); assert.equal(catalog.pending(), undefined)
  assert.deepEqual(catalog.entries().map(entry => [entry.inventory!.candidate.extensionId, entry.inventory!.enabled]).sort(), [['first-extension', true], ['second-extension', false]])
  const other = catalog.resolveInstall({ extensionName: 'second-extension', ownerOrAuthorName: 'Second Author' }); assert.ok(other); assert.equal(other.status().digest, second.digest)
  assert.equal(other.runtimeDir(), undefined); assert.equal(catalog.resolveInstall({ extensionName: 'second-extension', ownerOrAuthorName: 'Wrong Author' }), undefined)
  other.enable()
  await catalog.select('legacy', f.first.digest)
  const cold = f.catalog(); assert.equal(cold.selected().id, 'legacy'); assert.equal(cold.entries().length, 2)
  assert.equal(cold.resolveInstall({ extensionName: 'second-extension', ownerOrAuthorName: 'Second Author' })!.status().enabled, true)
  assert.deepEqual(f.pins(f.legacyRoot), before)
  assert.equal(existsSync(f.marker), false)
})

test('cold selection preserves each installation’s enabled decision, private state, support and command subtitle', async t => {
  const f = fixture(t), catalog = f.catalog()
  f.legacy.updateCommandMetadata(f.first.extensionId, 'run', f.first.digest, { subtitle: 'Legacy Caption 李' })
  const second = await catalog.prepare(f.secondSource, 'run'), applied = await catalog.approve(second.digest)
  applied.install.enable()
  const state = applied.install.statePath(second.extensionId), support = applied.install.prepareSupportDirectory(second.extensionId, second.digest).path
  writeFileSync(state, '{"private":"Independent Second State"}'); writeFileSync(join(support, 'user-data'), 'Independent Second Support')
  applied.install.updateCommandMetadata(second.extensionId, 'run', second.digest, { subtitle: 'Second Caption 文' })
  const legacyBefore = f.pins(f.legacyRoot), secondBefore = f.pins(join(f.catalogRoot, applied.id)), cold = f.catalog()
  assert.equal(cold.selected().id, applied.id)
  for (const [id, digest, caption] of [['legacy', f.first.digest, 'Legacy Caption 李'], [applied.id, second.digest, 'Second Caption 文']] as const) {
    const install = cold.installation(id)
    assert.equal(install.status().enabled, true); assert.equal(install.status().digest, digest)
    assert.equal(install.launchInfo()!.subtitle, caption)
    assert.equal(cold.entries().find(entry => entry.id === id)!.inventory!.commands[0]!.launch!.subtitle, caption)
    await cold.select(id, digest)
    assert.equal(f.catalog().selected().id, id)
  }
  assert.equal(readFileSync(f.state, 'utf8'), '{"private":"Preserve Legacy Bytes"}')
  assert.equal(readFileSync(state, 'utf8'), '{"private":"Independent Second State"}')
  assert.deepEqual(f.pins(f.legacyRoot), legacyBefore); assert.deepEqual(f.pins(join(f.catalogRoot, applied.id)), secondBefore)
  assert.equal(existsSync(f.marker), false)
})

test('updating, recovering and removing one catalog member never touches another install or the legacy capsule', async t => {
  const f = fixture(t), catalog = f.catalog(), legacyBefore = f.pins(f.legacyRoot)
  const second = await catalog.prepare(f.secondSource, 'run'), applied = await catalog.approve(second.digest)
  applied.install.enable(); const state = applied.install.statePath(second.extensionId); writeFileSync(state, '{"Second Private":"Keep Across Recovery"}')
  const thirdSource = f.source('third-extension', 'Third Author'), third = await catalog.prepare(thirdSource, 'run'), other = await catalog.approve(third.digest)
  other.install.enable(); const thirdBefore = f.pins(join(f.catalogRoot, other.id))
  writeFileSync(join(f.secondSource, 'run.js'), 'exports.default=function NewOwnedVersion(){}')
  const updated = await catalog.prepare(f.secondSource, 'run')
  assert.equal(catalog.selected().id, other.id); assert.equal(catalog.installation(applied.id).status().enabled, true)
  const next = await catalog.approve(updated.digest); assert.equal(next.id, applied.id); assert.equal(next.install.status().enabled, false); assert.equal(next.install.status().hasPrevious, true)
  next.install.recoverPrevious(); assert.equal(next.install.status().digest, second.digest); assert.equal(next.install.status().enabled, false)
  assert.equal(readFileSync(state, 'utf8'), '{"Second Private":"Keep Across Recovery"}')
  assert.deepEqual(f.pins(join(f.catalogRoot, other.id)), thirdBefore)
  await catalog.remove(applied.id)
  assert.equal(catalog.selected().id, 'legacy'); assert.equal(catalog.resolveInstall({ extensionName: 'second-extension', ownerOrAuthorName: 'Second Author' }), undefined)
  assert.equal(existsSync(join(f.catalogRoot, applied.id)), false, 'A clean explicitly removed member should release its bounded slot')
  assert.deepEqual(f.pins(join(f.catalogRoot, other.id)), thirdBefore); assert.deepEqual(f.pins(f.legacyRoot), legacyBefore)
  assert.equal(existsSync(f.marker), false)
})

test('a pre-existing legacy candidate for another namespace transfers reviewed bytes without rotating or relocating legacy data', async t => {
  const f = fixture(t), staged = f.legacy.prepare(f.secondSource, 'run'), before = f.pins(f.legacyRoot), catalog = f.catalog()
  assert.deepEqual(catalog.pending(), staged)
  writeFileSync(join(f.secondSource, 'run.js'), 'Unreviewed live source change')
  const applied = await catalog.approve(staged.digest)
  assert.notEqual(applied.id, 'legacy'); assert.equal(applied.install.status().digest, staged.digest); assert.equal(applied.install.status().enabled, false)
  assert.deepEqual(f.pins(f.legacyRoot), before)
  assert.equal(f.catalog().pending(), undefined, 'The retained legacy stage must not become a new approval request after cold reopen')
  assert.equal(f.catalog().entries().length, 2); assert.equal(existsSync(f.marker), false)
})

test('identical extension slugs with different declared creators have independent roots and exact resolution', async t => {
  const f = fixture(t), catalog = f.catalog(), otherSource = f.source('first-extension', 'Different Author')
  const prepared = await catalog.prepare(otherSource, 'run'), applied = await catalog.approve(prepared.digest)
  assert.notEqual(applied.id, 'legacy')
  const original = catalog.resolveInstall({ extensionName: 'first-extension', ownerOrAuthorName: 'First Author' }), other = catalog.resolveInstall({ extensionName: 'first-extension', ownerOrAuthorName: 'Different Author' })
  assert.ok(original); assert.ok(other); assert.notEqual(original.statePath('first-extension'), other.statePath('first-extension'))
  const state = other.statePath('first-extension'); writeFileSync(state, '{"Isolated":"Other Creator"}')
  assert.equal(readFileSync(f.state, 'utf8'), '{"private":"Preserve Legacy Bytes"}'); assert.equal(readFileSync(state, 'utf8'), '{"Isolated":"Other Creator"}')
  assert.equal(catalog.entries().length, 2); assert.equal(existsSync(f.marker), false)
})

test('historical legacy recovery cannot silently shadow an already installed exact namespace', async t => {
  const f = fixture(t)
  const moved = f.legacy.prepare(f.secondSource, 'run'); f.legacy.approve(moved.digest); f.legacy.enable()
  const catalog = f.catalog(), prepared = await catalog.prepare(f.firstSource, 'run'), applied = await catalog.approve(prepared.digest)
  f.legacy.recoverPrevious()
  assert.equal(catalog.resolveInstall({ extensionName: 'first-extension', ownerOrAuthorName: 'First Author' }), undefined)
  const old = f.pins(f.legacyRoot), other = f.pins(join(f.catalogRoot, applied.id))
  await assert.rejects(catalog.prepare(f.firstSource, 'run'), /ambiguous/)
  assert.deepEqual(f.pins(f.legacyRoot), old); assert.deepEqual(f.pins(join(f.catalogRoot, applied.id)), other)
  assert.equal(existsSync(f.marker), false)
})

test('changed staged bytes and declined or stale digests cannot replace the active selection', async t => {
  const f = fixture(t), catalog = f.catalog(), before = f.pins(f.legacyRoot)
  const staged = await catalog.prepare(f.secondSource, 'run')
  await assert.rejects(catalog.approve('0'.repeat(64)), /review|changed/)
  assert.equal(catalog.selected().id, 'legacy'); assert.deepEqual(catalog.pending(), staged)
  const pending = JSON.parse(readFileSync(join(f.catalogRoot, 'pending.v1.json'), 'utf8')).pending
  writeFileSync(join(f.catalogRoot, pending.id, 'stage/run.js'), 'Unreviewed staged change')
  await assert.rejects(catalog.approve(staged.digest), /review|changed/)
  assert.equal(catalog.selected().id, 'legacy'); assert.equal(catalog.entries().length, 1)
  assert.deepEqual(f.pins(f.legacyRoot), before); assert.equal(existsSync(f.marker), false)
})

test('a failed selected-pointer publication retains the approved disabled member and can retry without rotating it again', async t => {
  const f = fixture(t), catalog = f.catalog(), staged = await catalog.prepare(f.secondSource, 'run')
  const pending = JSON.parse(readFileSync(join(f.catalogRoot, 'pending.v1.json'), 'utf8')).pending, mode = lstatSync(f.catalogRoot).mode & 0o777
  chmodSync(f.catalogRoot, 0o555)
  try { await assert.rejects(catalog.approve(staged.digest), /EACCES|permission|read.only/i) }
  finally { chmodSync(f.catalogRoot, mode) }
  assert.equal(catalog.selected().id, 'legacy'); assert.equal(catalog.installation(pending.id).status().installed, true); assert.equal(catalog.installation(pending.id).status().enabled, false)
  assert.deepEqual(catalog.pending(), staged)
  const applied = await f.catalog().approve(staged.digest)
  assert.equal(applied.id, pending.id); assert.equal(applied.install.status().hasPrevious, false)
  assert.equal(f.catalog().pending(), undefined); assert.equal(f.catalog().selected().id, pending.id)
  assert.equal(existsSync(f.marker), false)
})

for (const namespace of ['same', 'different'] as const) for (const phase of ['before-selection', 'after-selection'] as const) {
  test(`a legacy-origin ${namespace}-namespace approval retries ${phase} without repeating its rotation`, async t => {
    const f = fixture(t), catalog = f.catalog()
    let targetId = 'legacy', targetRoot = f.legacyRoot
    if (namespace === 'different') {
      const first = await catalog.prepare(f.secondSource, 'run'), applied = await catalog.approve(first.digest)
      targetId = applied.id; targetRoot = join(f.catalogRoot, targetId)
      writeFileSync(join(f.secondSource, 'run.js'), 'exports.default=function SecondVersion(){}')
      const second = await catalog.prepare(f.secondSource, 'run'); await catalog.approve(second.digest)
    }
    await catalog.select('legacy', f.first.digest)
    rmSync(join(f.catalogRoot, 'pending.v1.json'), { force: true })
    const source = namespace === 'same' ? f.firstSource : f.secondSource
    writeFileSync(join(source, 'run.js'), 'exports.default=function LegacyReviewedUpdate(){}')
    const staged = f.legacy.prepare(source, 'run'), legacyBefore = f.pins(f.legacyRoot)
    const previousDigest = catalog.installation(targetId).status().digest, rename = fsPromises.rename
    let interrupted = false
    const fault = t.mock.method(fsPromises, 'rename', async (...[from, to]: Parameters<typeof fsPromises.rename>) => {
      const selected = to === join(f.catalogRoot, 'selected.v1.json')
      const cleared = to === join(f.catalogRoot, 'pending.v1.json') && JSON.parse(readFileSync(from, 'utf8')).pending === null
      if (phase === 'before-selection' ? selected : cleared) {
        interrupted = true
        assert.equal(catalog.installation(targetId).status().digest, staged.digest, 'The real target approval must finish before the publication interruption')
        throw Object.assign(new Error('Injected catalog publication failure'), { code: 'EACCES' })
      }
      return rename(from, to)
    })
    syncBuiltinESMExports()
    try { await assert.rejects(catalog.approve(staged.digest), /Injected catalog publication failure/) }
    finally { fault.mock.restore(); syncBuiltinESMExports() }
    assert.equal(interrupted, true)
    const applied = catalog.installation(targetId), beforeRetry = f.pins(targetRoot)
    assert.equal(applied.status().installed, true); assert.equal(applied.status().enabled, false)
    assert.equal(applied.status().hasPrevious, true)
    assert.equal(f.catalog().selected().id, phase === 'before-selection' ? 'legacy' : targetId)
    const cold = f.catalog(); assert.deepEqual(cold.pending(), staged)
    assert.equal((await cold.approve(staged.digest)).id, targetId)
    assert.deepEqual(f.pins(targetRoot), beforeRetry, 'Retry must not replace current/previous identities, bytes, modes or timestamps')
    assert.equal(cold.pending(), undefined); assert.equal(cold.selected().id, targetId)
    if (namespace === 'different') assert.deepEqual(f.pins(f.legacyRoot), legacyBefore, 'The original legacy review must remain untouched')
    applied.recoverPrevious(); assert.equal(applied.status().digest, previousDigest)
    assert.equal(existsSync(f.marker), false)
  })
}

test('an unowned incomplete member does not hide known installations and is never adopted or overwritten on retry', async t => {
  const f = fixture(t), catalog = f.catalog(), staged = await catalog.prepare(f.secondSource, 'run')
  const pending = JSON.parse(readFileSync(join(f.catalogRoot, 'pending.v1.json'), 'utf8')).pending, directory = join(f.catalogRoot, pending.id)
  rmSync(join(directory, 'member.v1.json')); writeFileSync(join(directory, 'user-file'), 'Unprovable Contents Must Remain')
  const before = f.pins(directory), legacyBefore = f.pins(f.legacyRoot)
  assert.equal(catalog.entries().length, 1, 'Unknown or interrupted directory ownership must not hide the intact legacy installation')
  await assert.rejects(catalog.prepare(f.secondSource, 'run'), /owned|ENOENT|recover/i)
  await assert.rejects(catalog.approve(staged.digest), /owned|ENOENT|recover/i)
  assert.deepEqual(f.pins(directory), before); assert.deepEqual(f.pins(f.legacyRoot), legacyBefore)
  assert.equal(existsSync(f.marker), false)
})

test('concurrent review requests serialize their snapshots and a stale approval cannot replace the latest candidate', async t => {
  const f = fixture(t), catalog = f.catalog(), thirdSource = f.source('third-extension', 'Third Author'), before = f.pins(f.legacyRoot)
  const [first, second] = await Promise.all([catalog.prepare(f.secondSource, 'run'), catalog.prepare(thirdSource, 'run')])
  assert.notEqual(first.digest, second.digest); assert.deepEqual(catalog.pending(), second)
  await assert.rejects(catalog.approve(first.digest), /review|changed/)
  assert.equal(catalog.selected().id, 'legacy'); assert.deepEqual(f.pins(f.legacyRoot), before)
  const applied = await catalog.approve(second.digest)
  assert.equal(applied.install.inventory()!.candidate.extensionId, 'third-extension'); assert.equal(applied.install.status().enabled, false)
  assert.equal(existsSync(f.marker), false)
})

test('a blank catalog is read-only and never creates installation or state folders', t => {
  const f = fixture(t), absent = join(f.root, 'absent-legacy'), directory = join(f.root, 'absent-catalog'), catalog = new UserRaycastInstallCatalog({ root: directory, legacyRoot: absent })
  assert.deepEqual(catalog.entries(), []); assert.equal(catalog.selected().id, 'legacy'); assert.equal(catalog.pending(), undefined)
  assert.equal(catalog.resolveInstall({ extensionName: 'second-extension', ownerOrAuthorName: 'Second Author' }), undefined)
  assert.equal(existsSync(directory), false); assert.equal(existsSync(absent), false); assert.equal(existsSync(f.marker), false)
})

test('an existing foreign catalog folder is never adopted, chmodded, replaced or cleaned up', async t => {
  const f = fixture(t), catalog = f.catalog(); mkdirSync(f.catalogRoot, { mode: 0o750 }); writeFileSync(join(f.catalogRoot, 'user-file'), 'Unowned Catalog Data')
  const before = f.pins(f.root), mode = lstatSync(f.catalogRoot).mode
  await assert.rejects(catalog.prepare(f.secondSource, 'run'))
  assert.deepEqual(f.pins(f.root), before); assert.equal(lstatSync(f.catalogRoot).mode, mode); assert.equal(existsSync(f.marker), false)
})

for (const change of ['base-link', 'selected-link', 'pending-link', 'selected-shape', 'pending-shape', 'member-link', 'ancestor-link', 'oversized-selection'] as const) {
  test(`catalog mutations reject ${change} before changing any installation`, async t => {
    const f = fixture(t), catalog = f.catalog(), staged = await catalog.prepare(f.secondSource, 'run'), applied = await catalog.approve(staged.digest), third = f.source('third-extension', 'Third Author')
    let prepare = () => catalog.prepare(third, 'run')
    if (change === 'base-link' || change === 'selected-link' || change === 'pending-link') {
      const file = change === 'base-link' ? 'catalog.v1.json' : change === 'selected-link' ? 'selected.v1.json' : 'pending.v1.json', path = join(f.catalogRoot, file), victim = join(f.root, 'foreign-record')
      writeFileSync(victim, readFileSync(path)); rmSync(path); symlinkSync(victim, path)
    } else if (change === 'selected-shape') writeFileSync(join(f.catalogRoot, 'selected.v1.json'), JSON.stringify({ version: 1, id: '../legacy', arbitrary: 'Never a path' }))
    else if (change === 'pending-shape') writeFileSync(join(f.catalogRoot, 'pending.v1.json'), JSON.stringify({ version: 1, pending: { id: '../../legacy', digest: staged.digest } }))
    else if (change === 'member-link') { const path = join(f.catalogRoot, applied.id), moved = join(f.root, 'foreign-install'); renameSync(path, moved); symlinkSync(moved, path) }
    else if (change === 'ancestor-link') { const alias = join(f.root, 'catalog-alias'); symlinkSync(f.catalogRoot, alias); prepare = () => new UserRaycastInstallCatalog({ root: alias, legacyRoot: f.legacyRoot }).prepare(third, 'run') }
    else writeFileSync(join(f.catalogRoot, 'selected.v1.json'), JSON.stringify({ version: 1, id: applied.id }) + ' '.repeat(5000))
    const before = f.pins(f.root)
    await assert.rejects(async () => prepare())
    assert.deepEqual(f.pins(f.root), before); assert.equal(existsSync(f.marker), false)
  })
}

test('a copied member receipt cannot adopt a replacement directory with different native identity', async t => {
  const f = fixture(t), catalog = f.catalog(), staged = await catalog.prepare(f.secondSource, 'run'), applied = await catalog.approve(staged.digest), path = join(f.catalogRoot, applied.id), moved = join(f.root, 'saved-install')
  const receipt = readFileSync(join(path, 'member.v1.json')); renameSync(path, moved); mkdirSync(path); writeFileSync(join(path, 'member.v1.json'), receipt); writeFileSync(join(path, 'user-data'), 'Replacement Directory')
  const before = f.pins(f.root)
  assert.throws(() => catalog.selected(), /directory|changed/i); await assert.rejects(catalog.prepare(f.secondSource, 'run'))
  assert.deepEqual(f.pins(f.root), before); assert.equal(existsSync(f.marker), false)
})

test('a cold retry after approval and selection publication preserves the real previous version', async t => {
  const f = fixture(t), catalog = f.catalog(), first = await catalog.prepare(f.secondSource, 'run'), applied = await catalog.approve(first.digest)
  writeFileSync(join(f.secondSource, 'run.js'), 'exports.default=function VersionTwo(){}'); const second = await catalog.prepare(f.secondSource, 'run')
  catalog.installation(applied.id).approve(second.digest)
  const before = f.pins(join(f.catalogRoot, applied.id)), cold = f.catalog()
  assert.equal(cold.selected().id, applied.id); assert.deepEqual(cold.pending(), second)
  await cold.approve(second.digest)
  assert.deepEqual(f.pins(join(f.catalogRoot, applied.id)), before, 'A completed approval must not rotate again while its selection receipt is retried')
  assert.equal(cold.installation(applied.id).status().hasPrevious, true); cold.installation(applied.id).recoverPrevious()
  assert.equal(cold.installation(applied.id).status().digest, first.digest); assert.equal(existsSync(f.marker), false)
})

test('removal preserves unrelated loose files instead of recursively discarding an otherwise owned member folder', async t => {
  const f = fixture(t), catalog = f.catalog(), staged = await catalog.prepare(f.secondSource, 'run'), applied = await catalog.approve(staged.digest), path = join(f.catalogRoot, applied.id)
  writeFileSync(join(path, 'unrelated-user-file'), 'Preserved Loose Data'); const before = readFileSync(join(path, 'unrelated-user-file'))
  await catalog.remove(applied.id)
  assert.equal(existsSync(path), true); assert.deepEqual(readFileSync(join(path, 'unrelated-user-file')), before); assert.equal(catalog.installation(applied.id).status().installed, false)
  assert.equal(catalog.selected().id, 'legacy'); assert.equal(existsSync(f.marker), false)
})

for (const phase of ['staged', 'applied'] as const) {
  test(`valid but ${phase} bytes from another namespace cannot be admitted into a bound member`, async t => {
    const f = fixture(t), catalog = f.catalog(), staged = await catalog.prepare(f.secondSource, 'run')
    const pending = JSON.parse(readFileSync(join(f.catalogRoot, 'pending.v1.json'), 'utf8')).pending
    if (phase === 'applied') await catalog.approve(staged.digest)
    const thirdSource = f.source('second-extension', 'Third Author'), member = catalog.installation(pending.id), changed = member.prepare(thirdSource, 'run')
    if (phase === 'applied') member.approve(changed.digest)
    writeFileSync(join(f.catalogRoot, 'pending.v1.json'), JSON.stringify({ version: 1, pending: { id: pending.id, digest: changed.digest } }))
    const before = f.pins(f.root)
    await assert.rejects(catalog.approve(changed.digest), /namespace|changed|review/i)
    await assert.rejects(catalog.select(pending.id, changed.digest), /namespace|changed|review/i)
    assert.deepEqual(f.pins(f.root), before); assert.equal(existsSync(f.marker), false)
  })
}

test('an updated legacy review routes a different namespace into its own member instead of replacing legacy current', async t => {
  const f = fixture(t), catalog = f.catalog()
  await catalog.prepare(f.firstSource, 'run')
  const staged = f.legacy.prepare(f.secondSource, 'run')
  writeFileSync(join(f.catalogRoot, 'pending.v1.json'), JSON.stringify({ version: 1, pending: { id: 'legacy', digest: staged.digest } }))
  const before = f.pins(f.legacyRoot), applied = await catalog.approve(staged.digest)
  assert.notEqual(applied.id, 'legacy'); assert.equal(applied.install.installedIdentity()!.ownerOrAuthorName, 'Second Author')
  assert.deepEqual(f.pins(f.legacyRoot), before); assert.equal(existsSync(f.marker), false)
})

test('catalog identity and explicit selection do not depend on mutable private command state being readable', async t => {
  const f = fixture(t), catalog = f.catalog(), staged = await catalog.prepare(f.secondSource, 'run'), applied = await catalog.approve(staged.digest), state = join(f.catalogRoot, applied.id, 'state')
  writeFileSync(state, 'Unrelated Private State Collision')
  assert.deepEqual(applied.install.inventory()!.commands, [{ command: 'run', unavailableReason: 'metadata-unavailable' }])
  assert.throws(() => applied.install.launchInfo(), /storage changed/)
  assert.equal(catalog.entries().length, 2)
  assert.equal(applied.install.installedIdentity()!.candidate.digest, staged.digest)
  assert.equal(catalog.selected().id, applied.id)
  await catalog.select('legacy', f.first.digest); await catalog.select(applied.id, staged.digest)
  assert.equal(catalog.selected().id, applied.id); assert.equal(readFileSync(state, 'utf8'), 'Unrelated Private State Collision')
  assert.equal(existsSync(f.marker), false)
})

for (const entries of [95, 96]) for (const missingRecords of [false, true]) {
  test(`catalog growth preserves readable installations at ${entries} entries with ${missingRecords ? 'missing' : 'existing'} owned records`, async t => {
    const f = fixture(t), catalog = f.catalog(), staged = await catalog.prepare(f.secondSource, 'run'), applied = await catalog.approve(staged.digest)
    await catalog.select('legacy', f.first.digest)
    if (missingRecords) for (const name of ['review', 'pending.v1.json', 'selected.v1.json']) rmSync(join(f.catalogRoot, name), { recursive: true })
    const loose: string[] = []
    while (readdirSync(f.catalogRoot).length < entries) {
      const name = 'unrelated-' + loose.length; loose.push(name); writeFileSync(join(f.catalogRoot, name), 'Keep ' + name)
    }
    assert.equal(readdirSync(f.catalogRoot).length, entries)
    const legacyBefore = f.pins(f.legacyRoot), memberBefore = f.pins(join(f.catalogRoot, applied.id)), source = f.source('new-at-bound', 'Bounded Author')
    if (entries === 95 && !missingRecords) {
      const reviewed = await catalog.prepare(source, 'run'); await catalog.approve(reviewed.digest)
      assert.equal(readdirSync(f.catalogRoot).length, 96); assert.equal(f.catalog().entries().length, 3)
    } else {
      await assert.rejects(catalog.prepare(source, 'run'), /entry bound/)
      assert.equal(f.catalog().selected().id, 'legacy'); assert.equal(f.catalog().entries().length, 2)
      assert.equal(readdirSync(f.catalogRoot).length, entries, 'A refused review must not create root entries beyond discovery capacity')
    }
    for (const name of loose) assert.equal(readFileSync(join(f.catalogRoot, name), 'utf8'), 'Keep ' + name)
    assert.deepEqual(f.pins(f.legacyRoot), legacyBefore); assert.deepEqual(f.pins(join(f.catalogRoot, applied.id)), memberBefore)
    assert.equal(existsSync(f.marker), false)
  })
}

for (const entries of [95, 96]) {
  test(`legacy approval reserves both initially absent pointer records before consuming its stage at ${entries} entries`, async t => {
    const f = fixture(t), catalog = f.catalog(); await catalog.select('legacy', f.first.digest)
    rmSync(join(f.catalogRoot, 'selected.v1.json'))
    writeFileSync(join(f.firstSource, 'run.js'), 'exports.default=function ReviewedLegacyUpdate(){}')
    const staged = f.legacy.prepare(f.firstSource, 'run')
    while (readdirSync(f.catalogRoot).length < entries) {
      const name = 'unrelated-' + readdirSync(f.catalogRoot).length; writeFileSync(join(f.catalogRoot, name), 'Keep ' + name)
    }
    const before = f.pins(f.root)
    await assert.rejects(catalog.approve(staged.digest), /entry bound/)
    assert.deepEqual(f.pins(f.root), before, 'Insufficient pointer capacity must be refused before approving the staged legacy version')
    assert.equal(f.catalog().selected().id, 'legacy'); assert.equal(f.catalog().entries().length, 1)
    assert.equal(existsSync(f.marker), false)
  })
}

test('the bounded catalog rejects extra installations without losing the current choice and explicit removal releases a slot', { timeout: 30000 }, async t => {
  const f = fixture(t), catalog = f.catalog(), legacyBefore = f.pins(f.legacyRoot), installed: Array<{ id: string; digest: string }> = []
  for (let index = 0; index < 64; index++) {
    const source = f.source('bounded-' + index, 'Bounded Author'), staged = await catalog.prepare(source, 'run'), applied = await catalog.approve(staged.digest)
    installed.push({ id: applied.id, digest: staged.digest }); assert.equal(applied.install.status().enabled, false)
  }
  assert.equal(catalog.entries().length, 65)
  const extra = f.source('bounded-extra', 'Bounded Author'), selected = catalog.selected().id
  await assert.rejects(catalog.prepare(extra, 'run'), /full|bound/i)
  assert.equal(catalog.selected().id, selected); assert.equal(catalog.entries().length, 65)
  await catalog.remove(installed[0]!.id)
  const staged = await catalog.prepare(extra, 'run'), applied = await catalog.approve(staged.digest)
  assert.equal(applied.install.status().enabled, false); assert.equal(catalog.entries().length, 65)
  assert.deepEqual(f.pins(f.legacyRoot), legacyBefore); assert.equal(existsSync(f.marker), false)
})

test('discovery is bounded even when foreign directory entries are numerous and never prunes them automatically', async t => {
  const f = fixture(t), catalog = f.catalog(); await catalog.prepare(f.secondSource, 'run')
  for (let index = 0; index < 100; index++) mkdirSync(join(f.catalogRoot, 'foreign-' + index))
  const before = f.pins(f.root)
  assert.throws(() => catalog.entries(), /entry bound/)
  assert.deepEqual(f.pins(f.root), before); assert.equal(existsSync(f.marker), false)
})

test('reviewed transfer pins staged bytes, invokes no command, and refuses changed input without replacing a receiver candidate', t => {
  const f = fixture(t), source = new UserRaycastInstall(join(f.root, 'review-only')), receiverRoot = join(f.root, 'receiver'), receiver = new UserRaycastInstall(receiverRoot)
  const staged = source.prepare(f.secondSource, 'run'), review = source.reviewCandidate(); assert.ok(review)
  assert.equal(review.ownerOrAuthorName, 'Second Author'); assert.equal(source.installedIdentity(), undefined)
  assert.throws(() => receiver.prepareReviewed(source, '0'.repeat(64)), /review|changed/); assert.equal(existsSync(receiverRoot), false)
  writeFileSync(join(f.secondSource, 'run.js'), 'Unreviewed live source')
  assert.deepEqual(receiver.prepareReviewed(source, staged.digest), staged); assert.equal(receiver.status().installed, false); assert.equal(receiver.installedIdentity(), undefined)
  const before = f.pins(receiverRoot)
  writeFileSync(join(f.root, 'review-only/stage/run.js'), 'Tampered staged command')
  assert.throws(() => receiver.prepareReviewed(source, staged.digest), /review|changed/); assert.deepEqual(f.pins(receiverRoot), before)
  receiver.approve(staged.digest); assert.equal(receiver.installedIdentity()!.candidate.digest, staged.digest); assert.equal(receiver.runtimeDir(), undefined)
  assert.equal(existsSync(f.marker), false)
})

test('an unknown creator is not silently resolved through the ignored author when an own owner is invalid', async t => {
  const f = fixture(t), catalog = f.catalog(), source = f.source('unknown-creator', 'Ignored Author'), path = join(source, 'package.json'), manifest = JSON.parse(readFileSync(path, 'utf8'))
  manifest.owner = null; writeFileSync(path, JSON.stringify(manifest))
  const staged = await catalog.prepare(source, 'run'), applied = await catalog.approve(staged.digest)
  assert.equal(applied.install.installedIdentity()!.ownerOrAuthorName, undefined)
  assert.equal(catalog.resolveInstall({ extensionName: 'unknown-creator', ownerOrAuthorName: 'Ignored Author' }), undefined)
  assert.equal(catalog.selected().id, applied.id); assert.equal(existsSync(f.marker), false)
})

for (const systemAlias of ['tmp', 'var'] as const) {
  test(`catalog roots cannot physically overlap through the supported macOS /${systemAlias} alias`, { skip: process.platform !== 'darwin' }, t => {
    const f = fixture(t), outer = systemAlias === 'tmp' ? mkdtempSync('/private/tmp/tockteam-catalog-separation-') : realpathSync(f.root)
    if (systemAlias === 'tmp') t.after(() => rmSync(outer, { recursive: true, force: true }))
    const legacy = join(outer, 'alias-legacy'), nested = join(legacy, 'state/catalog')
    mkdirSync(join(legacy, 'state'), { recursive: true, mode: 0o750 }); writeFileSync(join(legacy, 'state/private-data'), 'Preserve Physical Legacy State')
    const alias = (path: string) => { assert.ok(path.startsWith('/private/' + systemAlias + '/')); return path.slice('/private'.length) }
    const before = f.pins(outer)
    for (const [root, legacyRoot] of [[alias(nested), legacy], [nested, alias(legacy)], [alias(legacy), nested], [legacy, alias(nested)]]) {
      assert.throws(() => new UserRaycastInstallCatalog({ root: root!, legacyRoot: legacyRoot! }), /separate absolute/)
      assert.deepEqual(f.pins(outer), before, 'Physical separation refusal must not create, move or chmod anything')
    }
    assert.equal(existsSync(f.marker), false)
  })
}

test('catalog roots cannot overlap or replace the legacy data tree', t => {
  const f = fixture(t), before = f.pins(f.root)
  for (const root of [f.legacyRoot, join(f.legacyRoot, 'state/new-catalog'), f.root]) assert.throws(() => new UserRaycastInstallCatalog({ root, legacyRoot: f.legacyRoot }), /separate absolute/)
  assert.deepEqual(f.pins(f.root), before)
})
