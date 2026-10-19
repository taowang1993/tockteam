import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { isUserRaycastStatus } from '../src/user-raycast-contract.ts'

async function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-install-selection-')), legacyRoot = join(root, 'legacy'), catalogRoot = join(root, 'catalog'), marker = join(root, 'executed')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = (name: string) => {
    const path = join(root, name); mkdirSync(path)
    writeFileSync(join(path, 'package.json'), JSON.stringify({ name, title: name, author: name + ' Author', commands: [{ name: 'run', mode: 'view' }] }))
    writeFileSync(join(path, 'run.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)},'Never run metadata')`)
    return path
  }
  const firstSource = source('first-extension'), secondSource = source('second-extension'), legacy = new UserRaycastInstall(legacyRoot)
  const first = legacy.prepare(firstSource); legacy.approve(first.digest); legacy.enable()
  const privatePath = legacy.statePath(first.extensionId); writeFileSync(privatePath, '{"Private":"Keep Legacy"}')
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot }), second = await catalog.prepare(secondSource), target = await catalog.approve(second.digest)
  await catalog.select('legacy', first.digest)
  let closes = 0, blocked = false, close = async () => {}
  const selection = new UserRaycastInstallSelection({ catalog, close: async () => { closes++; await close() }, blocked: () => blocked })
  return { root, catalogRoot, marker, first, second, secondSource, target, catalog, selection, legacy, privatePath, closes: () => closes, setClose: (callback: () => Promise<void>) => { close = callback }, block: () => { blocked = true } }
}

test('Desktop state exposes independent approved/disabled entries and a separate pending review without executing code', async t => {
  const f = await fixture(t), before = readFileSync(f.privatePath), state = await f.selection.state()
  assert.equal(isUserRaycastStatus(state), true); assert.equal(state.selectedId, 'legacy'); assert.equal(state.enabled, true)
  assert.deepEqual(state.installations!.map(entry => [entry.extension!.extensionId, entry.enabled]).sort(), [['first-extension', true], ['second-extension', false]])
  assert.equal(f.selection.install.runtimeDir(), f.legacy.runtimeDir())
  writeFileSync(join(f.secondSource, 'run.js'), 'exports.default=function Updated(){}')
  const pending = await f.catalog.prepare(f.secondSource)
  assert.equal((await f.selection.state()).candidate?.digest, pending.digest); assert.equal((await f.selection.state()).digest, f.first.digest)
  assert.equal((await f.selection.state()).installations!.find(entry => entry.id === f.target.id)!.digest, f.second.digest)
  assert.deepEqual(readFileSync(f.privatePath), before); assert.equal(f.closes(), 0); assert.equal(existsSync(f.marker), false)
})

test('selection state waits for its event-loop heartbeat and remains a read-only snapshot', async t => {
  const f = await fixture(t), before = readFileSync(f.privatePath)
  let heartbeat = false
  const scheduled = setImmediate(() => { heartbeat = true })
  const state = await f.selection.state()
  clearImmediate(scheduled)

  assert.equal(heartbeat, true, 'the state read should yield before returning')
  assert.equal(isUserRaycastStatus(state), true)
  assert.equal(state.selectedId, 'legacy')
  assert.deepEqual(readFileSync(f.privatePath), before)
  assert.equal(f.closes(), 0)
  assert.equal(existsSync(f.marker), false)
})

test('selection state rejects an owner that is already stale without changing installation data', async t => {
  const f = await fixture(t), before = readFileSync(f.privatePath)

  await assert.rejects(async () => await f.selection.state(() => false), /current|cancel/i)
  assert.equal(f.catalog.selected().id, 'legacy')
  assert.deepEqual(readFileSync(f.privatePath), before)
  assert.equal(f.closes(), 0)
  assert.equal(existsSync(f.marker), false)
})

test('selection state cancels when its owner becomes stale during the read', async t => {
  const f = await fixture(t), before = readFileSync(f.privatePath)
  let current = true
  const scheduled = setImmediate(() => { current = false })
  try {
    await assert.rejects(async () => await f.selection.state(() => current), /current|cancel/i)
  } finally {
    clearImmediate(scheduled)
  }

  assert.equal(f.catalog.selected().id, 'legacy')
  assert.deepEqual(readFileSync(f.privatePath), before)
  assert.equal(f.closes(), 0)
  assert.equal(existsSync(f.marker), false)
})

test('selection state refuses a selected installation changed during its read', async t => {
  const f = await fixture(t), before = readFileSync(f.privatePath)
  const reading = Promise.resolve(f.selection.state())
  void reading.catch(() => {})
  await new Promise<void>(resolve => setImmediate(resolve))
  f.legacy.disable()
  await assert.rejects(reading, /changed/i)
  assert.equal(f.catalog.selected().id, 'legacy')
  assert.equal(f.legacy.status().enabled, false)
  assert.deepEqual(readFileSync(f.privatePath), before)
  assert.equal(f.closes(), 0)
  assert.equal(existsSync(f.marker), false)
})

test('selection waits for complete command/menu/background teardown, then selects without enabling or running', async t => {
  const f = await fixture(t), gate = Promise.withResolvers<void>()
  f.setClose(() => gate.promise)
  const selecting = f.selection.select({ id: f.target.id, digest: f.second.digest }, () => true)
  assert.equal(f.selection.busy, true); assert.equal(f.catalog.selected().id, 'legacy')
  await assert.rejects(f.selection.mutate('disable', { id: 'legacy', digest: f.first.digest }, () => true), /busy/)
  gate.resolve(); const state = await selecting
  assert.equal(state.selectedId, f.target.id); assert.equal(state.enabled, false); assert.equal(f.closes(), 1); assert.equal(f.selection.busy, false)
  assert.equal(f.legacy.status().enabled, true); assert.equal(f.selection.install.status().digest, f.second.digest); assert.equal(existsSync(f.marker), false)
})

test('failed teardown retains the selected installation and allows an explicit safe retry', async t => {
  const f = await fixture(t), request = { id: f.target.id, digest: f.second.digest }
  f.setClose(async () => { throw new Error('Owned group could not stop') })
  await assert.rejects(f.selection.select(request, () => true), /could not stop/)
  assert.equal(f.catalog.selected().id, 'legacy'); assert.equal(f.selection.busy, false); assert.equal(f.legacy.status().enabled, true)
  f.setClose(async () => {}); await f.selection.select(request, () => true)
  assert.equal(f.catalog.selected().id, f.target.id); assert.equal(f.closes(), 2)
})

test('unknown, stale or changed selections fail before retiring a valid current command', async t => {
  const f = await fixture(t)
  for (const request of [{ id: 'd'.repeat(64), digest: f.second.digest }, { id: f.target.id, digest: f.first.digest }, { id: '../install', digest: f.second.digest }]) {
    await assert.rejects(f.selection.select(request, () => true), /Unknown|selection|changed/)
  }
  assert.equal(f.closes(), 0); assert.equal(f.catalog.selected().id, 'legacy')
  await f.selection.select({ id: 'legacy', digest: f.first.digest }, () => true); assert.equal(f.closes(), 0)
})

for (const reason of ['owner', 'bytes', 'blocked'] as const) test(`a ${reason} change during teardown cannot publish a late selection`, async t => {
  const f = await fixture(t); let current = true
  f.setClose(async () => {
    if (reason === 'owner') current = false
    else if (reason === 'blocked') f.block()
    else writeFileSync(join(f.catalogRoot, f.target.id, 'current/run.js'), 'Unreviewed target change')
  })
  await assert.rejects(f.selection.select({ id: f.target.id, digest: f.second.digest }, () => current), /current|changed/)
  assert.equal(f.catalog.selected().id, 'legacy'); assert.equal(f.legacy.status().enabled, true); assert.equal(f.selection.busy, false)
})

test('a foreign previous namespace is rejected before teardown or consuming recovery data', async t => {
  const f = await fixture(t), target = f.target.install
  const foreign = target.prepare(join(f.root, 'first-extension')); target.approve(foreign.digest)
  const current = target.prepare(f.secondSource); target.approve(current.digest); target.enable()
  await f.catalog.select(f.target.id, current.digest)
  await assert.rejects(f.selection.mutate('recover', { id: f.target.id, digest: current.digest }, () => true), /namespace|recovery/i)
  assert.equal(target.status().digest, current.digest, 'A refused recovery must not already have replaced current bytes')
  assert.equal(target.status().hasPrevious, true); assert.equal(target.status().enabled, true); assert.equal(f.closes(), 0)
  assert.equal(f.legacy.status().digest, f.first.digest); assert.equal(existsSync(f.marker), false)
})

test('valid recovery stays scoped to its installation and remains disabled until explicit enablement', async t => {
  const f = await fixture(t)
  writeFileSync(join(f.secondSource, 'run.js'), 'exports.default=function Updated(){}')
  const updated = await f.catalog.prepare(f.secondSource), applied = await f.catalog.approve(updated.digest); applied.install.enable()
  const state = await f.selection.mutate('recover', { id: f.target.id, digest: updated.digest }, () => true)
  assert.equal(state.selectedId, f.target.id); assert.equal(state.digest, f.second.digest); assert.equal(state.enabled, false)
  assert.equal(state.hasPrevious, false); assert.equal(f.closes(), 1); assert.equal(f.legacy.status().enabled, true)
  assert.equal(readFileSync(f.privatePath, 'utf8'), '{"Private":"Keep Legacy"}'); assert.equal(existsSync(f.marker), false)
})

test('management mutations keep exact selected identity and recheck it after teardown', async t => {
  const f = await fixture(t), first = { id: 'legacy', digest: f.first.digest }
  await assert.rejects(f.selection.mutate('disable', { id: f.target.id, digest: f.second.digest }, () => true), /selection changed/)
  assert.equal(f.closes(), 0)
  f.setClose(async () => { await f.catalog.select(f.target.id, f.second.digest) })
  await assert.rejects(f.selection.mutate('disable', first, () => true), /selection changed/)
  assert.equal(f.legacy.status().enabled, true); assert.equal(f.catalog.selected().id, f.target.id)
  f.setClose(async () => {})
  const second = { id: f.target.id, digest: f.second.digest }, enabled = await f.selection.mutate('enable', second, () => true)
  assert.equal(enabled.enabled, true); assert.equal(f.closes(), 1, 'Enablement does not retire another command')
  await f.selection.mutate('disable', second, () => true); assert.equal(f.target.install.status().enabled, false)
  await f.selection.mutate('remove', second, () => true); assert.equal((await f.selection.state()).selectedId, 'legacy')
  assert.equal(f.legacy.status().enabled, true); assert.equal(readFileSync(f.privatePath, 'utf8'), '{"Private":"Keep Legacy"}'); assert.equal(existsSync(f.marker), false)
})
