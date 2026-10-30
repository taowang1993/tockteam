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
  const publicationsReady = new WeakMap<Promise<void>, Promise<void>>()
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
  let closes = 0, sourceCurrent = true, blocked = false, closeProvider: () => Promise<void> = async () => { closes++; sourceCurrent = false }
  const closeReasons: unknown[] = []
  selection = new UserRaycastInstallSelection({ catalog, close: (reason?: 'preferences') => { closeReasons.push(reason); return closeProvider() }, blocked: () => blocked })
  const request = { id: caller.id, digest: candidate.digest, command: 'run' }
  const publications: unknown[] = [], dismissed: string[] = [], controller = new AbortController(), editorId = 'a'.repeat(32)
  const options = { owner: 42, editorId, isCurrent: () => sourceCurrent, signal: controller.signal, publish: (value: unknown) => { publications.push(value) }, close: (id: string) => { dismissed.push(id) } }
  const open = (install = caller.install, command = 'run', digest = request.digest, editorOptions = options) => {
    const publication = Promise.withResolvers<void>()
    const pending = selection!.openPreferences(install, command, digest, { ...editorOptions, publish: value => { editorOptions.publish(value); publication.resolve() } })
    const ready = Promise.race([publication.promise, pending.then(() => { throw Error('Preferences completed before publication') })])
    void ready.catch(() => {})
    publicationsReady.set(pending, ready)
    opened.add(pending)
    void pending.then(() => { opened.delete(pending) }, () => { opened.delete(pending) })
    return pending
  }
  return { root, marker, legacy, first, caller, catalog, selection, request, options, publications, dismissed, controller, open, published: (pending: Promise<void>) => publicationsReady.get(pending)!,
    closes: () => closes, closeReasons, sourceCurrent: () => sourceCurrent, setSourceCurrent: (value: boolean) => { sourceCurrent = value },
    setBlocked: (value: boolean) => { blocked = value },
    setCloseProvider: (provider: () => Promise<void>) => { closeProvider = provider } }
}

test('a caller opens its own settings without selecting it, then saves after its runtime is stopped', async t => {
  const f = await fixture(t)
  assert.equal(typeof f.selection.openPreferences, 'function', 'The Host can open the exact running installation’s settings')
  const pending = f.open()
  let settled = false; void pending.then(() => { settled = true })
  assert.equal(f.selection.busy, true); assert.equal(settled, false)
  await f.published(pending)
  assert.deepEqual(f.publications, [{ type: 'open', editorId: f.options.editorId, ...f.request, title: 'caller-extension' }])
  assert.equal(f.catalog.selected().id, 'legacy'); assert.equal(f.closes(), 0)
  assert.equal(f.selection.preferences(f.request, () => true, 42).values.query, 'caller-extension')
  assert.throws(() => f.selection.preferences(f.request, () => true, 43), /selection|owner|busy|current/i)
  f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true })
  await pending
  assert.equal(settled, true); assert.equal(f.selection.busy, false)
  const saved = await f.selection.updatePreferences({ ...f.request, revision: null, patch: { query: 'saved for caller' } }, () => true, 42)
  assert.equal(saved.values.query, 'saved for caller'); assert.equal(f.sourceCurrent(), false); assert.equal(f.closes(), 1)
  assert.deepEqual(f.closeReasons, ['preferences'], 'stopping for preferences preserves the installed command inventory')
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
  await f.published(pending)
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
  await f.published(pending)
  await assert.rejects(Promise.resolve().then(() => f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: false })), /could not be shown/)
  await assert.rejects(pending, /closed before they could be shown/)
  assert.equal(f.selection.busy, false); assert.deepEqual(f.dismissed, [f.options.editorId])
})

test('source or signal loss before acknowledgement rejects the pending open and closes its token', async t => {
  const f = await fixture(t), pending = f.open()
  await f.published(pending)
  f.setSourceCurrent(false)
  assert.throws(() => f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true }), /could not be shown/)
  await assert.rejects(pending, /closed before they could be shown/)
  assert.deepEqual(f.dismissed, [f.options.editorId])

  const g = await fixture(t), signalPending = g.open()
  await g.published(signalPending)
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
    await f.published(first)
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
  await f.published(opening)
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
  const open = f.open(); await f.published(open); f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true }); await open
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

  const g = await fixture(t), opening = g.open(); await g.published(opening); g.selection.preferencesPresented(42, { editorId: g.options.editorId, applied: true }); await opening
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
  await f.published(opening)
  f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true }); await opening
  await f.selection.select({ id: f.caller.id, digest: f.request.digest }, () => true)
  assert.deepEqual(f.dismissed, [f.options.editorId]); assert.equal(f.catalog.selected().id, f.caller.id)
  assert.equal(f.selection.hasPreferencesEditor(42, f.request), false)
  await f.selection.select({ id: 'legacy', digest: f.first.digest }, () => true)
  assert.throws(() => f.selection.preferences(f.request, () => true, 42), /selection changed/)
  await f.selection.select({ id: f.caller.id, digest: f.request.digest }, () => true)

  const editorId = 'b'.repeat(32), options = { ...f.options, editorId, isCurrent: () => true }
  const next = f.open(f.caller.install, 'run', f.request.digest, options)
  await f.published(next)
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

test('opening caller preferences lets other work run between admitted installations', async t => {
  const f = await fixture(t), published = Promise.withResolvers<void>()
  const installationCount = f.catalog.entries().length
  let ticks = 0, active = true
  const tick = () => { if (active) { ticks++; setImmediate(tick) } }
  setImmediate(tick)
  const pending = f.open(f.caller.install, 'run', f.request.digest, { ...f.options, publish: value => {
    f.publications.push(value)
    assert.ok(ticks >= installationCount + 1, 'The full roster must not be read in one uninterrupted turn')
    published.resolve()
  } })
  try {
    await Promise.race([published.promise, pending])
    f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true })
    await pending
    assert.equal(f.publications.length, 1)
    assert.equal(f.catalog.selected().id, 'legacy')
    assert.equal(existsSync(f.marker), false)
  } finally { active = false }
})

test('preparing preferences reserve admission without granting command or acknowledgement authority', async t => {
  const f = await fixture(t), pending = f.open()
  assert.equal(f.selection.busy, true); assert.equal(f.selection.preferencesOpen, true)
  assert.equal(f.selection.hasPreferencesEditor(42, f.request), false)
  assert.deepEqual(f.publications, [])
  f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true })
  assert.equal(f.selection.busy, true, 'An early acknowledgement cannot complete preparation')
  assert.throws(() => f.selection.preferences(f.request, () => true, 42), /busy/)
  await assert.rejects(f.selection.select({ id: f.request.id, digest: f.request.digest }, () => true), /busy/)
  await assert.rejects(f.selection.mutate('disable', { id: 'legacy', digest: f.first.digest }, () => true), /busy/)
  await assert.rejects(f.selection.updatePreferences({ ...f.request, revision: null, patch: { query: 'Too Early' } }, () => true, 42), /busy/)
  let chooserCalls = 0
  await assert.rejects(f.selection.pickPreferences({ ...f.request, revision: null, name: 'file' }, 42, () => true, async () => { chooserCalls++; return '/fixture/early' }), /busy/)
  assert.equal(chooserCalls, 0); assert.equal(f.closes(), 0)
  assert.equal(f.catalog.selected().id, 'legacy'); assert.equal(f.legacy.status().enabled, true)
  assert.equal(f.selection.dismissPreferences(43, f.options.editorId), false)
  assert.equal(f.selection.dismissPreferences(42, 'b'.repeat(32)), false)
  await f.published(pending)
  f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true }); await pending
})

for (const reason of ['source', 'blocked', 'signal', 'dismiss'] as const) {
  test(`preference preparation stops after ${reason} retirement between installations`, async t => {
    const f = await fixture(t), entered = new Promise<void>(resolve => setImmediate(() => setImmediate(resolve)))
    const pending = f.open()
    await entered
    assert.deepEqual(f.publications, [])
    if (reason === 'source') f.setSourceCurrent(false)
    else if (reason === 'blocked') f.setBlocked(true)
    else if (reason === 'signal') f.controller.abort()
    else assert.equal(f.selection.dismissPreferences(42, f.options.editorId), true)
    await assert.rejects(pending, /current|closed before/)
    assert.equal(f.selection.busy, false); assert.equal(f.selection.preferencesOpen, false)
    assert.equal(f.selection.hasPreferencesEditor(42, f.request), false)
    assert.deepEqual(f.publications, []); assert.deepEqual(f.dismissed, [f.options.editorId])
    assert.equal(f.closes(), 0); assert.equal(f.catalog.selected().id, 'legacy')
    assert.equal(existsSync(f.marker), false)
  })
}

test('a retired preference preparation cannot dismiss a replacement with the same owner and token', async t => {
  const f = await fixture(t), first = f.open()
  assert.equal(f.selection.dismissPreferences(42, f.options.editorId), true)
  const second = f.open()
  await assert.rejects(first, /current|closed before/)
  assert.equal(f.selection.busy, true); assert.deepEqual(f.dismissed, [f.options.editorId])
  await f.published(second)
  assert.equal(f.publications.length, 1)
  f.selection.preferencesPresented(42, { editorId: f.options.editorId, applied: true }); await second
  assert.equal(f.selection.hasPreferencesEditor(42, f.request), true)
})

test('the target must remain enabled and approved through preparation', async t => {
  const f = await fixture(t), entered = new Promise<void>(resolve => setImmediate(() => setImmediate(() => setImmediate(resolve))))
  const pending = f.open()
  await entered; f.caller.install.disable()
  await assert.rejects(pending, /disabled/)
  assert.deepEqual(f.publications, []); assert.deepEqual(f.dismissed, [f.options.editorId])
  assert.equal(f.selection.busy, false); assert.equal(f.closes(), 0)

  const g = await fixture(t), other = g.open(g.caller.install, 'run', 'c'.repeat(64))
  await assert.rejects(other, /current|changed/)
  assert.deepEqual(g.publications, []); assert.equal(g.selection.busy, false)
})
