import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'

const commands = [
  { name: 'daily', mode: 'no-view', interval: '1m', subtitle: 'Declared Subtitle' },
  { name: 'other', mode: 'no-view', interval: '12h' },
  { name: 'required', mode: 'no-view', interval: '90s', arguments: [{ name: 'query', type: 'text', required: true }] },
  { name: 'view', mode: 'view', interval: '1m' },
  { name: 'nointerval', mode: 'no-view' },
]

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-no-view-refresh-boundary-'))
  const identity = lstatSync(root), source = join(root, 'source'), installPath = join(root, 'install')
  const install = new UserRaycastInstall(installPath)
  t.diagnostic('Owned no-view refresh boundary fixture: ' + JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino }))
  t.after(() => {
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false)
    t.diagnostic('Removed no-view refresh boundary fixture: ' + root)
  })
  const writeSource = (version = '1.0.0') => {
    rmSync(source, { recursive: true, force: true }); mkdirSync(source)
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'no-view-refresh-boundary', title: 'Refresh Boundary', version, license: 'MIT', commands }))
    writeFileSync(join(source, 'package-lock.json'), JSON.stringify({ name: 'no-view-refresh-boundary', version, lockfileVersion: 3, packages: { '': { name: 'no-view-refresh-boundary', version, license: 'MIT' } } }))
    for (const command of commands) writeFileSync(join(source, command.name + '.js'), 'throw new Error("Inert fixture must never execute")')
  }
  writeSource()
  const selected = install.prepare(source, 'daily'); install.approve(selected.digest); install.enable()
  return { root, source, installPath, install, selected, writeSource }
}

const now = Date.parse('2026-10-19T12:00:00.000Z')
const sidecar = (installPath: string) => join(installPath, 'state', 'no-view-refresh-boundary.json.command-refresh.v1.json')

test('refresh choices stay bound to an approved no-view command and invalid inputs preserve prior state', t => {
  const f = fixture(t)
  const off = f.install.setNoViewRefresh('daily', f.selected.digest, false)
  assert.deepEqual(f.install.noViewRefresh('daily', f.selected.digest), { interval: 60_000, record: off })
  assert.throws(() => f.install.noViewRefresh('daily', '0'.repeat(64)), /identity|approved/i)
  for (const command of ['view', 'nointerval', 'foreign']) {
    assert.throws(() => f.install.noViewRefresh(command, f.selected.digest), /interval|background|unavailable/i)
    assert.throws(() => f.install.setNoViewRefresh(command, f.selected.digest, false), /interval|background|unavailable/i)
  }
  assert.throws(() => f.install.setNoViewRefresh('daily', f.selected.digest, 'off' as never), /choice/i)
  assert.throws(() => f.install.recordNoViewManualRun('daily', f.selected.digest, {}, NaN), /clock/i)
  assert.throws(() => f.install.recordNoViewManualRun('daily', f.selected.digest, {}, now + 0.5), /clock/i)
  const accessor = Object.defineProperty({}, 'launchContext', { enumerable: true, get() { throw new Error('getter touched') } })
  assert.throws(() => f.install.setNoViewRefresh('daily', f.selected.digest, true, accessor as never))
  assert.deepEqual(f.install.noViewRefresh('daily', f.selected.digest).record, off)
  const stateBytes = readFileSync(sidecar(f.installPath))
  assert.equal(f.install.setNoViewRefresh('daily', f.selected.digest, false).revision, off.revision, 'same toggle is an idempotent read of the saved choice')
  assert.deepEqual(readFileSync(sidecar(f.installPath)), stateBytes)
})

test('disabled installs permit reading and turning refresh off, but not enabling or recording a manual run', t => {
  const f = fixture(t)
  f.install.disable()
  assert.equal(f.install.noViewRefresh('daily', f.selected.digest).interval, 60_000)
  const off = f.install.setNoViewRefresh('daily', f.selected.digest, false)
  assert.equal(off.enabled, false)
  assert.throws(() => f.install.setNoViewRefresh('daily', f.selected.digest, true), /disabled/i)
  assert.throws(() => f.install.recordNoViewManualRun('daily', f.selected.digest, {}, now), /disabled/i)
  assert.equal(f.install.noViewRefresh('daily', f.selected.digest).record!.revision, off.revision)
})

test('large private launch inputs are cloned and refresh metadata leaves SDK state bytes alone', t => {
  const f = fixture(t)
  const sdkState = f.install.statePath('no-view-refresh-boundary')
  const sentinel = Buffer.from('SDK subtitle/cache/local-storage bytes\0preserved')
  writeFileSync(sdkState, sentinel)
  const context = { note: 'x'.repeat(7_000), nested: { value: 'private' } }
  const input = { arguments: { query: 'q'.repeat(7_000) }, launchContext: context }
  const saved = f.install.recordNoViewManualRun('required', f.selected.digest, input, now)
  assert.equal(saved.enabled, true)
  assert.deepEqual(saved.launch!.arguments, input.arguments)
  assert.deepEqual(saved.launch!.launchContext, context)
  context.nested.value = 'changed'; input.arguments.query = 'changed'
  assert.equal(saved.launch!.launchContext!.nested && (saved.launch!.launchContext!.nested as { value: string }).value, 'private')
  assert.equal(saved.launch!.arguments.query, 'q'.repeat(7_000))
  assert.equal(Object.isFrozen(saved), true); assert.equal(Object.isFrozen(saved.launch), true)
  assert.deepEqual(readFileSync(sdkState), sentinel)
})

test('refresh choices survive update and recovery as separate digest records, then uninstall removes refresh state', t => {
  const f = fixture(t)
  const old = f.install.setNoViewRefresh('daily', f.selected.digest, false)
  f.writeSource('2.0.0')
  const next = f.install.prepare(f.source, 'daily')
  assert.notEqual(next.digest, f.selected.digest)
  f.install.approve(next.digest); f.install.enable()
  assert.throws(() => f.install.noViewRefresh('daily', f.selected.digest), /identity|approved/i)
  const current = f.install.setNoViewRefresh('daily', next.digest, false)
  assert.notEqual(current.revision, old.revision)
  assert.equal(f.install.noViewRefresh('daily', next.digest).record!.digest, next.digest)
  f.install.recoverPrevious()
  assert.equal(f.install.noViewRefresh('daily', f.selected.digest).record!.revision, old.revision)
  f.install.remove()
  assert.equal(existsSync(join(f.installPath, 'state')), false)
  assert.equal(existsSync(sidecar(f.installPath)), false)
  assert.throws(() => f.install.noViewRefresh('daily', f.selected.digest), /identity|approved/i)
})

test('corrupt, foreign, linked, and oversized refresh state fails closed without replacing its contents', t => {
  const cases: Array<{ name: string; seed: (path: string, root: string) => void; preserved: (path: string, root: string) => void }> = [
    { name: 'corrupt', seed: path => writeFileSync(path, '{broken'), preserved: path => assert.equal(readFileSync(path, 'utf8'), '{broken') },
    { name: 'foreign', seed: path => writeFileSync(path, JSON.stringify({ schema: 'refresh-v1', owner: 'some-other-install', records: [] })), preserved: path => assert.equal(JSON.parse(readFileSync(path, 'utf8')).owner, 'some-other-install') },
    { name: 'linked', seed: (path, root) => { const victim = join(root, 'victim.json'); writeFileSync(victim, 'victim bytes'); symlinkSync(victim, path) }, preserved: (path, root) => { assert.equal(lstatSync(path).isSymbolicLink(), true); assert.equal(readFileSync(join(root, 'victim.json'), 'utf8'), 'victim bytes') } },
    { name: 'oversized', seed: path => writeFileSync(path, Buffer.alloc(1_048_577, 0x61)), preserved: path => assert.equal(lstatSync(path).size, 1_048_577) },
  ]
  for (const item of cases) {
    const f = fixture(t)
    f.install.statePath('no-view-refresh-boundary')
    item.seed(sidecar(f.installPath), f.root)
    assert.throws(() => f.install.noViewRefresh('daily', f.selected.digest), /invalid|changed|bound|refresh|owner/i, item.name)
    assert.throws(() => f.install.setNoViewRefresh('daily', f.selected.digest, false), /invalid|changed|bound|refresh|owner/i, item.name)
    item.preserved(sidecar(f.installPath), f.root)
  }
})
