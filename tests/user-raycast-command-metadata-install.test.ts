import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { createUserRaycastStorage } from '../src/user-raycast-storage.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-command-metadata-')), source = join(root, 'source'), install = new UserRaycastInstall(join(root, 'install'))
  mkdirSync(source); writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'metadata-fixture', title: 'Metadata Fixture', commands: [{ name: 'first', mode: 'no-view', subtitle: 'First Default' }, { name: 'second', mode: 'view', subtitle: 'Second Default' }] }))
  for (const name of ['first','second']) writeFileSync(join(source, name+'.js'), 'exports.default=function FirstParty(){}')
  const selected = install.prepare(source, 'first'); install.approve(selected.digest); install.enable(); t.after(() => rmSync(root, { recursive: true, force: true }))
  const update = (command: string, metadata: unknown, extension = selected.extensionId, digest = selected.digest) => {
    return install.updateCommandMetadata(extension, command, digest, metadata)
  }
  const info = (command?: string) => { const value = install.launchInfo(command); assert.ok(value); return value }
  return { root, source, install, selected, update, info }
}

test('subtitle overrides are command-owned, cold-persistent, nullable and independent of manifest/local storage bytes', async t => {
  const f = fixture(t), manifest = readFileSync(join(f.source,'package.json')), storage = createUserRaycastStorage(f.install.statePath(f.selected.extensionId))
  await storage.setItem('Keep', 'Local Value'); const sidecar = f.install.statePath(f.selected.extensionId)+'.local-storage.v1.json', before = readFileSync(sidecar)
  assert.equal(f.info().subtitle, 'First Default'); assert.equal(f.info('second').subtitle, 'Second Default')
  f.update('first', { subtitle: '  Owned 李  ' }); assert.equal(f.info().subtitle, '  Owned 李  '); assert.equal(f.info('second').subtitle, 'Second Default')
  assert.equal(new UserRaycastInstall(join(f.root,'install')).launchInfo()!.subtitle, '  Owned 李  ')
  f.update('first', {}); assert.equal(f.info().subtitle, '  Owned 李  '); f.update('first', { subtitle: '' }); assert.equal(f.info().subtitle, '')
  f.update('first', { subtitle: null }); assert.equal(f.info().subtitle, 'First Default')
  assert.deepEqual(readFileSync(join(f.source,'package.json')), manifest); assert.deepEqual(readFileSync(sidecar), before); assert.equal(await storage.getItem('Keep'), 'Local Value')
  assert.equal(f.install.status().digest, f.selected.digest)
})

test('metadata writes require approved enabled exact identity and never overwrite corrupt or linked data', t => {
  const f = fixture(t)
  for (const [command, extension, digest] of [['missing', f.selected.extensionId, f.selected.digest], ['first', 'foreign', f.selected.digest], ['first', f.selected.extensionId, '0'.repeat(64)]]) assert.throws(() => f.update(command!, { subtitle: 'No' }, extension, digest), /identity|approved|unavailable|command/i)
  f.install.disable(); assert.throws(() => f.update('first', { subtitle: 'No' }), /enabled|identity/); f.install.enable()
  for (const metadata of [{ subtitle: false }, { subtitle: 'x'.repeat(513) }, { subtitle: 'Other', command: 'second' }]) assert.throws(() => f.update('first', metadata), /Invalid command metadata/)
  const victim = join(f.root, 'victim'); writeFileSync(victim, 'Preserve'); const path = f.install.statePath(f.selected.extensionId)+'.command-metadata.v1.json'; symlinkSync(victim,path)
  assert.throws(() => f.update('first', { subtitle: 'No' }), /storage|metadata|changed/); assert.equal(readFileSync(victim,'utf8'), 'Preserve')
})

test('command subtitles survive approved updates and recovery but never cross extension identities or uninstall', t => {
  const f = fixture(t)
  f.update('first', { subtitle: 'First Saved' }); f.update('second', { subtitle: 'Second Saved' }); assert.equal(f.info('second').subtitle, 'Second Saved')
  const manifest = JSON.parse(readFileSync(join(f.source, 'package.json'), 'utf8')); manifest.version = '2.0.0'; manifest.commands[0].subtitle = 'New Default'
  writeFileSync(join(f.source, 'package.json'), JSON.stringify(manifest)); const newer = f.install.prepare(f.source, 'first'); f.install.approve(newer.digest)
  assert.equal(f.info().subtitle, 'First Saved'); assert.equal(f.info('second').subtitle, 'Second Saved'); f.install.enable()
  f.install.updateCommandMetadata(newer.extensionId, 'first', newer.digest, { subtitle: null }); assert.equal(f.info().subtitle, 'New Default')
  f.install.recoverPrevious(); assert.equal(f.info().subtitle, 'First Default'); assert.equal(f.info('second').subtitle, 'Second Saved'); f.install.enable()
  f.update('first', { subtitle: 'Keep Original Namespace' })
  manifest.name = 'other-metadata-fixture'; writeFileSync(join(f.source, 'package.json'), JSON.stringify(manifest)); const other = f.install.prepare(f.source, 'first'); f.install.approve(other.digest); f.install.enable()
  assert.equal(f.info().subtitle, 'New Default'); f.install.updateCommandMetadata(other.extensionId, 'first', other.digest, { subtitle: 'Other Namespace' }); assert.equal(f.info().subtitle, 'Other Namespace')
  f.install.recoverPrevious(); assert.equal(f.info().subtitle, 'Keep Original Namespace')
  f.install.remove(); assert.equal(f.install.launchInfo(), undefined)
  const fresh = f.install.prepare(f.source, 'first'); f.install.approve(fresh.digest); f.install.enable(); assert.equal(f.info().subtitle, 'New Default')
})
