import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'

async function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-preferences-editor-owner-')), marker = join(root, 'executed')
  let selection: UserRaycastInstallSelection | undefined
  const opened = new Set<Promise<void>>()
  t.after(async () => {
    selection?.dismissPreferences()
    await Promise.all([...opened].map(pending => pending.catch(() => {})))
    rmSync(root, { recursive: true, force: true })
  })
  const source = (name: string) => {
    const path = join(root, name); mkdirSync(path)
    writeFileSync(join(path, 'package.json'), JSON.stringify({ name, title: name, preferences: [
      { name: 'query', type: 'textfield', title: 'Query', default: name }, { name: 'file', type: 'file' }, { name: 'target', type: 'appPicker' },
    ], commands: [{ name: 'run', mode: 'view' }] }))
    writeFileSync(join(path, 'run.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)},'Never execute preferences metadata')`)
    return path
  }
  const legacyRoot = join(root, 'legacy'), legacy = new UserRaycastInstall(legacyRoot), first = legacy.prepare(source('primary-extension'))
  legacy.approve(first.digest); legacy.enable()
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot })
  const candidate = await catalog.prepare(source('caller-extension')), caller = await catalog.approve(candidate.digest)
  caller.install.enable(); await catalog.select('legacy', first.digest)
  let closes = 0, sourceCurrent = true, closeProvider: () => Promise<void> = async () => { closes++; sourceCurrent = false }
  selection = new UserRaycastInstallSelection({ catalog, close: () => closeProvider(), blocked: () => false })
  const request = { id: caller.id, digest: candidate.digest, command: 'run' }
  const publications: unknown[] = [], dismissed: string[] = [], controller = new AbortController(), editorId = 'a'.repeat(32)
  const options = { owner: 42, editorId, isCurrent: () => sourceCurrent, signal: controller.signal, publish: (value: unknown) => { publications.push(value) }, close: (id: string) => { dismissed.push(id) } }
  const open = (install = caller.install, command = 'run', digest = request.digest, editorOptions = options) => {
    const pending = selection!.openPreferences(install, command, digest, editorOptions)
    opened.add(pending)
    void pending.then(() => { opened.delete(pending) }, () => { opened.delete(pending) })
    return pending
  }
  return { root, marker, legacy, first, caller, catalog, selection, request, options, publications, dismissed, controller, open,
    closes: () => closes, sourceCurrent: () => sourceCurrent, setSourceCurrent: (value: boolean) => { sourceCurrent = value },
    setCloseProvider: (provider: () => Promise<void>) => { closeProvider = provider } }
}

test('a caller opens its own settings without selecting it, then saves after its runtime is stopped', async t => {
  const f = await fixture(t)
  assert.equal(typeof f.selection.openPreferences, 'function', 'The Host can open the exact running installation’s settings')
  const pending = f.open()
  let settled = false; void pending.then(() => { settled = true })
  assert.equal(f.selection.busy, true); assert.equal(settled, false)
  assert.deepEqual(f.publications, [{ type: 'open', editorId: f.options.editorId, ...f.request, title: 'caller-extension' }])
  assert.equal(f.catalog.selected().id, 'legacy'); assert.equal(f.closes(), 0)
  assert.equal(f.selection.preferences(f.request, () => true, 42).values.query, 'caller-extension')
  assert.throws(() => f.selection.preferences(f.request, () => true, 43), /selection|owner|busy|current/i)
  f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true })
  await pending
  assert.equal(settled, true); assert.equal(f.selection.busy, false)
  const saved = await f.selection.updatePreferences({ ...f.request, revision: null, patch: { query: 'saved for caller' } }, () => true, 42)
  assert.equal(saved.values.query, 'saved for caller'); assert.equal(f.sourceCurrent(), false); assert.equal(f.closes(), 1)
  assert.equal(f.catalog.selected().id, 'legacy'); assert.equal(f.legacy.preferences('run', f.first.digest).values.query, 'primary-extension')
  f.selection.dismissPreferences(42, f.options.editorId)
  assert.deepEqual(f.dismissed, [f.options.editorId])
  assert.throws(() => f.selection.preferences(f.request, () => true, 42), /selection changed/)
  assert.equal(f.selection.preferences({ id: 'legacy', digest: f.first.digest, command: 'run' }, () => true).values.query, 'primary-extension')
  assert.equal(existsSync(f.marker), false)
})

test('only the selected owner and token can acknowledge; unknown and late acknowledgements are ignored', async t => {
  const f = await fixture(t), pending = f.open()
  let settled = false; void pending.then(() => { settled = true }, () => { settled = true })
  assert.throws(() => f.selection.preferencesPresented(43, { editorId: f.options.editorId, applied: true }), /owner/)
  f.selection.preferencesPresented(42, { editorId: 'b'.repeat(32), applied: true })
  assert.equal(settled, false); assert.equal(f.selection.busy, true)
  f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true })
  await pending; assert.equal(settled, true)
  f.selection.dismissPreferences(42, f.options.editorId)
  f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true })
  assert.equal(f.selection.busy, false); assert.deepEqual(f.dismissed, [f.options.editorId])
})

test('a false presentation acknowledgement revokes the editor and rejects its open promise', async t => {
  const f = await fixture(t), pending = f.open()
  await assert.rejects(Promise.resolve().then(() => f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: false })), /could not be shown/)
  await assert.rejects(pending, /closed before they could be shown/)
  assert.equal(f.selection.busy, false); assert.deepEqual(f.dismissed, [f.options.editorId])
})

test('source or signal loss before acknowledgement rejects the pending open and closes its token', async t => {
  const f = await fixture(t), pending = f.open()
  f.setSourceCurrent(false)
  assert.throws(() => f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true }), /could not be shown/)
  await assert.rejects(pending, /closed before they could be shown/)
  assert.deepEqual(f.dismissed, [f.options.editorId])

  const g = await fixture(t), signalPending = g.open()
  g.controller.abort()
  await assert.rejects(signalPending, /closed before they could be shown/)
  assert.equal(g.selection.busy, false); assert.deepEqual(g.dismissed, [g.options.editorId])
})

test('failed publication releases the reservation and makes a late acknowledgement inert', async t => {
  const f = await fixture(t), options = { ...f.options, publish: () => { throw Error('Fixture publication failure') } }
  await assert.rejects(f.open(f.caller.install, 'run', f.request.digest, options), /Fixture publication failure/)
  f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true })
  assert.equal(f.selection.busy, false); assert.deepEqual(f.dismissed, [f.options.editorId])
})

test('a concurrent open is rejected without replacing the first pending editor', async t => {
  const f = await fixture(t), first = f.open()
  const secondOptions = { ...f.options, editorId: 'b'.repeat(32), publish: (value: unknown) => f.publications.push(value) }
  try {
    await assert.rejects(f.open(f.caller.install, 'run', f.request.digest, secondOptions), /already open|busy/)
    assert.deepEqual(f.publications, [{ type: 'open', editorId: f.options.editorId, ...f.request, title: 'caller-extension' }])
    f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true })
    await first
    assert.equal(f.selection.busy, false)
  } finally { f.selection.dismissPreferences(42, f.options.editorId); await first.catch(() => {}) }
})

test('pre-ack editors cannot save or pick, but acknowledged authority survives source loss', async t => {
  const f = await fixture(t), opening = f.open()
  await assert.rejects(f.selection.updatePreferences({ ...f.request, revision: null, patch: { query: 'Too Early' } }, () => true, 42), /busy/)
  await assert.rejects(f.selection.pickPreferences({ ...f.request, revision: null, name: 'file' }, 42, () => true, async () => '/fixture/early'), /busy/)
  f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true }); await opening
  f.setSourceCurrent(false)
  assert.equal(f.selection.preferences(f.request, () => true, 42).values.query, 'caller-extension')
  assert.throws(() => f.selection.preferences(f.request, () => true, 43), /selection changed/)
  assert.throws(() => f.selection.preferences({ ...f.request, digest: 'c'.repeat(64) }, () => true, 42), /selection changed/)
  assert.throws(() => f.selection.preferences({ ...f.request, command: 'other' }, () => true, 42), /selection changed/)
  await assert.rejects(f.selection.updatePreferences({ ...f.request, revision: 'd'.repeat(64), patch: { query: 'Stale' } }, () => true, 42), /changed/)
  assert.equal(f.closes(), 0, 'denied owner and stale revision checks do not stop the source')
})

test('dismissal during a save or pick revokes the post-await write and result', async t => {
  const f = await fixture(t)
  const open = f.open(); f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true }); await open
  let releaseClose!: () => void, closeStarted!: () => void
  const startedClose = new Promise<void>(resolve => { closeStarted = resolve })
  f.setCloseProvider(async () => { closeStarted(); await new Promise<void>(resolve => { releaseClose = resolve }) })
  const saving = f.selection.updatePreferences({ ...f.request, revision: null, patch: { query: 'Must Not Save' } }, () => true, 42)
  try {
    await startedClose
    f.selection.dismissPreferences(42, f.options.editorId)
    releaseClose()
    await assert.rejects(saving, /current|changed/)
    assert.equal(f.caller.install.preferences('run', f.request.digest).values.query, 'caller-extension')
  } finally { releaseClose?.(); await saving.catch(() => {}) }

  const g = await fixture(t), opening = g.open(); g.selection.preferencesPresented(42, { editorId: g.options.editorId, applied: true }); await opening
  let releasePick!: (path: string | null) => void, entered!: () => void
  const pickStarted = new Promise<void>(resolve => { entered = resolve })
  const picking = g.selection.pickPreferences({ ...g.request, revision: null, name: 'file' }, 42, () => true, () => new Promise(resolve => { releasePick = resolve; entered() }))
  try {
    await pickStarted
    g.selection.dismissPreferences(42, g.options.editorId)
    releasePick('/fixture/late')
    await assert.rejects(picking, /current|changed/)
  } finally { releasePick?.(null); await picking.catch(() => {}) }
})

test('ordinary selection or mutation retires an acknowledged editor', async t => {
  const f = await fixture(t), opening = f.open()
  f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true }); await opening
  await f.selection.select({ id: f.caller.id, digest: f.request.digest }, () => true)
  assert.deepEqual(f.dismissed, [f.options.editorId]); assert.equal(f.catalog.selected().id, f.caller.id)
  assert.equal(f.selection.hasPreferencesEditor(42, f.request), false)
  await f.selection.select({ id: 'legacy', digest: f.first.digest }, () => true)
  assert.throws(() => f.selection.preferences(f.request, () => true, 42), /selection changed/)
  await f.selection.select({ id: f.caller.id, digest: f.request.digest }, () => true)

  const editorId = 'b'.repeat(32), options = { ...f.options, editorId, isCurrent: () => true }
  const next = f.open(f.caller.install, 'run', f.request.digest, options)
  f.selection.preferencesPresented(42, { editorId, applied: true }); await next
  await f.selection.mutate('disable', { id: f.caller.id, digest: f.request.digest }, () => true)
  assert.equal(f.caller.install.status().enabled, false)
  assert.deepEqual(f.dismissed, [f.options.editorId, editorId])
})

test('unknown, disabled and unapproved installations cannot publish an editor', async t => {
  const f = await fixture(t)
  f.caller.install.disable()
  await assert.rejects(f.open(), /disabled/)
  f.caller.install.enable()
  const unknown = new UserRaycastInstall(join(f.root, 'unknown'))
  const candidate = unknown.prepare(join(f.root, 'caller-extension'))
  unknown.approve(candidate.digest); unknown.enable()
  await assert.rejects(f.open(unknown, 'run', candidate.digest), /no longer current/)
  assert.deepEqual(f.publications, [])
})
