import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { createUserRaycastStorage } from '../src/user-raycast-storage.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-command-target-')), source = join(root, 'source'), installed = join(root, 'installed'), install = new UserRaycastInstall(installed)
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'command-target-fixture', title: 'Offline Targets', commands: [{ name: 'primary', mode: 'view' }, { name: 'sibling', mode: 'no-view' }, { name: 'unbuilt', mode: 'view' }, { name: 'tool', mode: 'tool' }, { name: 'menu', mode: 'menu-bar' }] }))
  for (const name of ['primary', 'sibling', 'tool', 'menu']) writeFileSync(join(source, name + '.js'), `throw Error('Inert ${name} must not be imported')`)
  const selected = install.prepare(source, 'primary'); install.approve(selected.digest); install.enable(); t.after(() => rmSync(root, { recursive: true, force: true }))
  return { root, source, installed, install, selected }
}

test('a named sibling snapshot uses approved bytes without changing saved selection, trust or private state', async t => {
  const f = fixture(t), target = join(f.root, 'snapshot'), selection = readFileSync(join(f.installed, 'current', 'selection.json')), trust = readFileSync(join(f.installed, 'trust.json'))
  const storage = createUserRaycastStorage(f.install.statePath(f.selected.extensionId)); await storage.setItem('Keep', 'Private Value'); f.install.updateCommandMetadata(f.selected.extensionId, 'primary', f.selected.digest, { subtitle: 'Primary Saved' })
  const statePath = f.install.statePath(f.selected.extensionId) + '.local-storage.v1.json', state = readFileSync(statePath)
  const approved = readFileSync(join(f.installed, 'current', 'sibling.js')); writeFileSync(join(f.source, 'sibling.js'), "throw Error('Unapproved live source')")
  const actual = f.install.snapshotTo(target, 'sibling')
  assert.equal(actual.command, 'sibling', 'An explicit target must not silently run the saved primary command'); assert.equal(actual.mode, 'no-view'); assert.equal(actual.digest, f.selected.digest); assert.equal(actual.extensionId, f.selected.extensionId)
  assert.deepEqual(readFileSync(join(target, 'sibling.js')), approved); assert.equal(existsSync(join(target, 'selection.json')), false)
  assert.deepEqual(readFileSync(join(f.installed, 'current', 'selection.json')), selection); assert.deepEqual(readFileSync(join(f.installed, 'trust.json')), trust); assert.deepEqual(readFileSync(statePath), state); assert.equal(f.install.launchInfo()!.command, 'primary'); assert.equal(f.install.launchInfo()!.subtitle, 'Primary Saved')
  assert.equal(f.install.snapshotTo(join(f.root, 'default-snapshot')).command, 'primary')
})

test('an unknown, unbuilt, unsupported or malformed target creates no snapshot and invokes no accessors', t => {
  const f = fixture(t); let reads = 0
  const getter = Object.defineProperty({}, 'toString', { get() { reads++; throw Error('Never') } })
  for (const [index, command] of ['missing', 'unbuilt', 'tool', 'menu', '../sibling', 'sibling.js', 'SIBLING', '', null, 0, [], getter].entries()) {
    const target = join(f.root, 'denied-' + index)
    assert.throws(() => (f.install.snapshotTo as (path: string, command: unknown) => unknown)(target, command), /command|JavaScript|menu icon/i); assert.equal(existsSync(target), false)
  }
  assert.equal(reads, 0); assert.equal(f.install.launchInfo()!.command, 'primary')
})

test('a sibling target cannot bypass disablement, changed bytes or an invalid persisted selection', t => {
  const f = fixture(t), denied = (name: string) => { const target = join(f.root, name); assert.throws(() => f.install.snapshotTo(target, 'sibling'), /enabled|changed|approved/i); assert.equal(existsSync(target), false) }
  f.install.disable(); denied('disabled'); f.install.enable()
  const selectedPath = join(f.installed, 'current', 'selection.json'), original = readFileSync(selectedPath)
  writeFileSync(selectedPath, JSON.stringify({ ...f.selected, command: 'sibling' })); denied('bad-selection'); writeFileSync(selectedPath, original)
  writeFileSync(join(f.installed, 'current', 'sibling.js'), 'Changed approved bytes'); denied('changed-bytes')
})
