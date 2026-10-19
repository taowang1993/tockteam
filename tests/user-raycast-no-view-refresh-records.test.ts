import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'

const commands = [
  { name: 'daily', mode: 'no-view', interval: '1m' },
  { name: 'required', mode: 'no-view', interval: '90s', arguments: [{ name: 'query', type: 'text', required: true }] },
  { name: 'view', mode: 'view', interval: '1m' },
  { name: 'nointerval', mode: 'no-view' },
]
const sidecar = (path: string) => join(path, 'state', 'no-view-refresh-records.json.command-refresh.v1.json')
const now = Date.parse('2026-10-19T12:00:00.000Z')

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-no-view-refresh-records-')), identity = lstatSync(root)
  const source = join(root, 'source'), installPath = join(root, 'install'), install = new UserRaycastInstall(installPath)
  t.diagnostic('Owned no-view refresh records fixture: ' + JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino }))
  t.after(() => {
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false, 'Owned no-view refresh records fixture is removed')
    t.diagnostic('Removed no-view refresh records fixture: ' + JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino }))
  })
  const writeSource = (version = '1.0.0') => {
    rmSync(source, { recursive: true, force: true }); mkdirSync(source)
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'no-view-refresh-records', title: 'Refresh Records', version, commands }))
    for (const command of commands) writeFileSync(join(source, command.name + '.js'), 'throw new Error("Inert fixture code must never execute")')
  }
  writeSource()
  const selected = install.prepare(source, 'daily'); install.approve(selected.digest); install.enable()
  return { root, source, installPath, install, selected, writeSource }
}

test('bulk refresh inventory follows the current approved digest, recovers prior opt-ins, and stays inert when disabled', t => {
  const f = fixture(t)
  assert.deepEqual(f.install.noViewRefreshRecords(), [])
  assert.equal(existsSync(join(f.installPath, 'state')), false, 'A cold inventory read creates no state directory')
  const previousDaily = f.install.setNoViewRefresh('daily', f.selected.digest, true)
  f.writeSource('2.0.0')
  const next = f.install.prepare(f.source, 'daily')
  assert.notEqual(next.digest, f.selected.digest)
  f.install.approve(next.digest); f.install.enable()
  const context = { note: 'private '.repeat(900), nested: { value: 'kept' } }
  const currentOff = f.install.setNoViewRefresh('daily', next.digest, false)
  const currentRequired = f.install.recordNoViewManualRun('required', next.digest, { arguments: { query: 'saved '.repeat(900) }, launchContext: context }, now)
  const records = f.install.noViewRefreshRecords()
  assert.deepEqual(records, [{ record: currentRequired, interval: 90_000 }])
  assert.equal(records.some(entry => entry.record.revision === currentOff.revision), false, 'Explicitly off records are not advertised')
  assert.equal(Object.isFrozen(records), true); assert.equal(Object.isFrozen(records[0]), true)
  assert.equal(Object.isFrozen(records[0]!.record.launch), true)
  assert.deepEqual(records[0]!.record.launch!.arguments, { query: 'saved '.repeat(900) })
  assert.deepEqual(records[0]!.record.launch!.launchContext, context)
  assert.notEqual(records.some(entry => entry.record.digest === previousDaily.digest), true, 'Old opt-ins stay saved but are not advertised for the new current digest')

  f.install.recoverPrevious()
  assert.deepEqual(f.install.noViewRefreshRecords(), [], 'Recovery requires explicit re-enablement before exposing records')
  f.install.enable()
  assert.deepEqual(f.install.noViewRefreshRecords(), [{ record: previousDaily, interval: 60_000 }])
  const savedBytes = readFileSync(sidecar(f.installPath))
  f.install.disable()
  assert.deepEqual(f.install.noViewRefreshRecords(), [])
  assert.deepEqual(readFileSync(sidecar(f.installPath)), savedBytes, 'Global disablement hides the inventory without rewriting saved records')
})

test('bulk inventory refuses malformed or manifest-incompatible enabled records without rewriting state', async t => {
  const mutations: Array<{ name: string; mutate: (record: Record<string, any>) => void }> = [
    { name: 'malformed record', mutate: record => { record.enabled = 'yes' } },
    { name: 'wrong command kind', mutate: record => { record.command = 'view' } },
    { name: 'no declared refresh interval', mutate: record => { record.command = 'nointerval' } },
    { name: 'unknown command', mutate: record => { record.command = 'foreign-command' } },
    { name: 'launch invalid under the current manifest', mutate: record => { record.launch.arguments = { unexpected: 'value' } } },
  ]
  for (const item of mutations) await t.test(item.name, t => {
    const f = fixture(t)
    f.install.setNoViewRefresh('daily', f.selected.digest, true)
    const path = sidecar(f.installPath), data = JSON.parse(readFileSync(path, 'utf8')) as { records: Array<Record<string, any>> }
    item.mutate(data.records[0]!)
    const bytes = Buffer.from(JSON.stringify(data))
    writeFileSync(path, bytes)
    assert.throws(() => f.install.noViewRefreshRecords(), /invalid|changed|bound|refresh|owner|interval|command|input/i)
    assert.deepEqual(readFileSync(path), bytes, 'Rejected state remains byte-for-byte untouched')
    assert.equal(readFileSync(join(f.source, 'daily.js'), 'utf8'), 'throw new Error("Inert fixture code must never execute")')
  })
})

test('bulk inventory preserves corrupt and linked state custody', async t => {
  await t.test('corrupt bytes', t => {
    const f = fixture(t)
    f.install.setNoViewRefresh('daily', f.selected.digest, true)
    const path = sidecar(f.installPath), bytes = Buffer.from('{malformed fixture state')
    writeFileSync(path, bytes)
    assert.throws(() => f.install.noViewRefreshRecords(), /invalid|changed|bound|refresh|owner/i)
    assert.deepEqual(readFileSync(path), bytes)
  })
  await t.test('linked state file', t => {
    const f = fixture(t)
    f.install.setNoViewRefresh('daily', f.selected.digest, true)
    const path = sidecar(f.installPath), victim = join(f.root, 'state-victim.json'), bytes = Buffer.from('foreign owned bytes')
    writeFileSync(victim, bytes); rmSync(path); symlinkSync(victim, path)
    assert.throws(() => f.install.noViewRefreshRecords(), /invalid|changed|bound|refresh|owner/i)
    assert.equal(lstatSync(path).isSymbolicLink(), true)
    assert.deepEqual(readFileSync(victim), bytes)
  })
})
