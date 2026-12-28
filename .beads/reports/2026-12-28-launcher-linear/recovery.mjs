// Use only a reviewed SDK output as input. No command is launched in these tests.
import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { prepareLinearSearch, prepareLinearViews } from '../../../scripts/prepare-linear-search.mjs'
import { UserRaycastInstallCatalog } from '../../../src/user-raycast-catalog.ts'
import { LINEAR_BUILD, LINEAR_SEARCH, LINEAR_VIEWS } from '../../../src/user-raycast-linear-package.ts'

for (const prior of [LINEAR_BUILD, LINEAR_SEARCH]) {
  const name = prior === LINEAR_BUILD ? 'original' : 'issue search'
  test('a read-only views upgrade preserves the ' + name + ' package for recovery', async t => {
    const source = process.env.TOCKTEAM_LINEAR_OUTPUT
    assert.ok(source, 'Set TOCKTEAM_LINEAR_OUTPUT to the reviewed SDK output')
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'linear-recovery.noindex-')))
    const { dev, ino } = lstatSync(root)
    t.after(() => {
      const owned = lstatSync(root)
      assert.ok(owned.isDirectory() && owned.dev === dev && owned.ino === ino)
      rmSync(root, { recursive: true })
      assert.equal(existsSync(root), false)
    })

    const paths = { root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') }
    const catalog = new UserRaycastInstallCatalog(paths)
    const input = prior === LINEAR_BUILD ? source : join(root, 'search')
    if (prior === LINEAR_SEARCH) assert.equal(prepareLinearSearch(source, input), prior.digest)
    assert.equal((await catalog.prepare(input, 'search-issues')).digest, prior.digest)
    const old = await catalog.approve(prior.digest)
    old.install.enable()
    const menu = 'unread-notifications'
    old.install.activateMenu(menu, {}, prior.digest)
    const saved = catalog.savedMenuSnapshot(old.id).records
    assert.deepEqual(saved.map(entry => entry.command), [menu])

    const folder = join(root, 'views')
    const digest = prepareLinearViews(source, folder)
    assert.equal(digest, LINEAR_VIEWS.digest)
    assert.equal((await catalog.prepare(folder, 'search-projects')).digest, digest)
    await assert.rejects(catalog.approve(prior.digest), /candidate changed/)
    assert.equal(catalog.selected().install.status().enabled, true)
    assert.deepEqual(catalog.savedMenuSnapshot(old.id).records, saved)
    const next = await catalog.approve(digest)
    assert.equal(next.id, old.id)
    assert.equal(next.install.status().enabled, false)
    assert.equal(next.install.status().hasPrevious, true)
    next.install.enable()

    const cold = new UserRaycastInstallCatalog(paths)
    assert.equal(cold.selected().install.inventory().commands.length, 9)
    assert.deepEqual(cold.savedMenuSnapshot(old.id).records, [])
    assert.throws(() => cold.selected().install.activateMenu(menu, {}, digest))
    await assert.rejects(cold.recover(old.id, prior.digest), /selection changed/)
    assert.equal(cold.selected().install.status().digest, digest)
    await cold.recover(old.id, digest)

    const restored = new UserRaycastInstallCatalog(paths)
    const { install } = restored.selected()
    assert.equal(install.status().digest, prior.digest)
    assert.equal(install.status().enabled, false)
    assert.equal(install.status().hasPrevious, false)
    assert.deepEqual(restored.savedMenuSnapshot(old.id).records, [])
    install.enable()
    assert.equal(install.inventory().commands.length, 14)
    assert.deepEqual(restored.savedMenuSnapshot(old.id).records, saved)
    assert.equal(existsSync(paths.legacyRoot), false)
  })
}
