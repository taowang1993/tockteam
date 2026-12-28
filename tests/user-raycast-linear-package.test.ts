import assert from 'node:assert/strict'
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { readSavedMenuBundle, readSavedMenuBundles, prepareSavedMenuBundles } from '../src/user-raycast-bundle-files.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { digestFiles, readFiles } from '../src/user-raycast-install.ts'

function sandbox(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-linear-install-'))
  t.after(() => {
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false)
  })
  return root
}

test('a Linear name and matching command count cannot expand ordinary folder limits', t => {
  const folder = sandbox(t)
  const commands = Array.from({ length: 14 }, (_, i) => ({ name: 'run-' + i, mode: 'view' }))
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'linear', title: 'Linear', commands }))
  for (let i = 0; i < 128; i++) writeFileSync(join(folder, 'run-' + i + '.js'), '')
  assert.throws(() => readFiles(folder), /bound/)
  assert.throws(() => readSavedMenuBundle(folder), /bound/)
  assert.equal(readFiles(folder, 'source').size, 129)
})

// Optional external SDK output. Treat all command bodies as data, including in the launch snapshot.
const output = process.env.TOCKTEAM_LINEAR_OUTPUT
test('reviewed Linear output survives approval and cold reads, but modified copies cannot inherit admission', { skip: !output }, async t => {
  const root = sandbox(t)
  const options = { root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') }
  const catalog = new UserRaycastInstallCatalog(options)
  const digest = 'c6dd5924c9c9ba22cf3d2ed9035c4919607e933038c5a3f5b2f3040209b9b38b'
  const prior = join(root, 'prior')
  mkdirSync(prior)
  writeFileSync(join(prior, 'package.json'), JSON.stringify({ name: 'linear', owner: 'linear', title: 'Linear', commands: [{ name: 'search-issues', mode: 'view' }] }))
  writeFileSync(join(prior, 'search-issues.js'), 'throw Error("must not run")')
  const before = await catalog.prepare(prior, 'search-issues')
  const previous = await catalog.approve(before.digest)
  previous.install.enable()
  const review = await catalog.prepare(output!, 'search-issues')
  assert.equal(review.digest, digest)
  assert.equal(review.extensionId, 'linear')
  assert.equal(catalog.selected().install.status().digest, before.digest)
  assert.equal(catalog.selected().install.status().enabled, true)
  const { install } = await catalog.approve(digest)
  assert.equal(install.status().enabled, false)
  assert.equal(install.status().hasPrevious, true)
  install.enable()
  install.activateMenu('unread-notifications', {}, digest)
  install.updateMenuButton('linear', 'unread-notifications', digest, {}, {
    type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title: 'Linear Test', icon: 'Circle' }, children: [] }],
  })
  const cold = new UserRaycastInstallCatalog(options)
  const reopened = cold.selected().install
  const menu = cold.savedMenuSnapshot(previous.id)!
  assert.equal(menu.records[0]?.command, 'unread-notifications')
  assert.deepEqual(menu.readCurrentRecords?.(), menu.records)
  const inventory = reopened.inventory({ launcherArtwork: true })!
  assert.equal(inventory.enabled, true)
  assert.equal(inventory.commands.length, 14)
  assert.deepEqual(inventory.commands.filter(item => !item.mode), [])
  const copy = join(root, 'snapshot')
  assert.equal(reopened.snapshotTo(copy, 'unread-notifications').mode, 'menu-bar')
  const files = readFiles(copy)
  assert.equal(files.size, 302)
  assert.equal(digestFiles(files), digest)
  assert.deepEqual(files.get('icon.png'), files.get('assets/linear-app-icon.png'))
  assert.deepEqual(menu.icon, files.get('icon.png'))
  const installed = reopened.runtimeDir()!
  assert.equal(readSavedMenuBundle(installed).digest, digest)
  const noNative = () => assert.fail('large bundles must stay out of the native batch')
  assert.deepEqual(readSavedMenuBundles([installed, installed], noNative).map(b => b?.digest), [digest, digest])
  const finish = await prepareSavedMenuBundles([copy], noNative, () => true)
  const command = join(copy, 'search-issues.js')
  const bytes = readFileSync(command)
  bytes[0] = bytes[0]! ^ 1
  writeFileSync(command, bytes)
  assert.deepEqual(finish(), [undefined])
  assert.throws(() => readSavedMenuBundle(copy), /bound|digest/)
  await assert.rejects(catalog.prepare(copy, 'search-issues'), /bound|digest/)
  assert.equal(catalog.selected()!.install.status().digest, digest)
  assert.equal(catalog.selected()!.install.status().enabled, true)
  const edited = join(root, 'edited')
  cpSync(output!, edited, { recursive: true })
  const asset = join(edited, 'assets', 'linear-app-icon.png')
  const icon = readFileSync(asset)
  icon[icon.length - 1] = icon[icon.length - 1]! ^ 1
  writeFileSync(asset, icon)
  await assert.rejects(catalog.prepare(edited, 'search-issues'), /bound|digest/)
  assert.equal(catalog.selected()!.install.status().enabled, true)
  writeFileSync(command, files.get('search-issues.js')!)
  assert.equal(digestFiles(readFiles(copy)), digest)
  writeFileSync(join(copy, 'extra'), '')
  assert.throws(() => readFiles(copy), /bound|digest/)
  if (process.platform !== 'win32') {
    chmodSync(join(installed, 'search-issues.js'), 0o700)
    assert.equal(menu.readCurrentRecords?.(), undefined)
    assert.equal(reopened.inventory(), undefined)
    assert.equal(reopened.savedMenuSnapshot(), undefined)
  }
  reopened.recoverPrevious()
  assert.equal(catalog.selected().install.status().digest, before.digest)
  assert.equal(catalog.selected().install.status().enabled, false)
})
