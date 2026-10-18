import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastCommandOwner } from '../src/user-raycast-command-owner.ts'

test('the command owner derives preferences from its live source installation and waits for the launcher', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-preferences-command-owner-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source'); mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'caller-extension', title: 'Caller Extension', commands: [{ name: 'run', mode: 'view' }] }))
  writeFileSync(join(source, 'run.js'), "throw Error('Metadata must not execute')")
  const install = new UserRaycastInstall(join(root, 'install')), candidate = install.prepare(source)
  install.approve(candidate.digest); install.enable()
  let callbacks: any, closes = 0, published = 0
  const ready = Promise.withResolvers<void>(), accepted = Promise.withResolvers<void>(), shown = Promise.withResolvers<void>()
  const owner = new UserRaycastCommandOwner({ install,
    createManager: (_context: unknown, next: unknown) => {
      callbacks = next
      return { start: async (actual: unknown) => { callbacks.onSession(actual, 'source-session'); ready.resolve() }, close: async () => { closes++ } } as any
    },
    isOwnerCurrent: (actual: { webContentsId: number }) => [42, 43].includes(actual.webContentsId),
    foregroundOwner: async () => { await shown.promise; return { webContentsId: 43 } },
    openPreferences: async (actual: unknown, target: UserRaycastInstall, origin: unknown, current: () => boolean, signal: AbortSignal) => {
      assert.deepEqual(actual, { webContentsId: 43 }); assert.equal(target.sameInstallation(install), true)
      assert.deepEqual(origin, { extensionId: candidate.extensionId, command: 'run', digest: candidate.digest, sessionId: 'source-session', mode: 'view', launchType: 'userInitiated' })
      assert.equal(current(), true); assert.equal(signal.aborted, false); published++; await accepted.promise
    },
    onMessage: () => {},
  } as any)
  t.after(async () => { shown.resolve(); accepted.resolve(); await owner.close() })
  await owner.start({ webContentsId: 42 }); await ready.promise
  assert.equal(typeof callbacks.openPreferences, 'function', 'A live command receives its bound settings opener')
  const origin = { extensionId: candidate.extensionId, command: 'run', digest: candidate.digest, sessionId: 'source-session', mode: 'view', launchType: 'userInitiated' }
  const controller = new AbortController(), pending = callbacks.openPreferences({ webContentsId: 42 }, origin, () => true, controller.signal)
  void pending.catch(() => {})
  assert.equal(published, 0); shown.resolve(); await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(published, 1); assert.equal(closes, 0, 'Opening settings keeps the source runtime alive')
  accepted.resolve(); await pending
  await owner.close(); assert.equal(closes, 1)
  await assert.rejects(callbacks.openPreferences({ webContentsId: 42 }, origin, () => true, controller.signal), /current|cancelled/)
})

test('the preference opener rejects mismatched command origins before reaching the provider', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-preferences-command-owner-origin-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source'); mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'caller-extension', title: 'Caller Extension', commands: [{ name: 'run', mode: 'view' }] }))
  writeFileSync(join(source, 'run.js'), "throw Error('Metadata must not execute')")
  const install = new UserRaycastInstall(join(root, 'install')), candidate = install.prepare(source)
  install.approve(candidate.digest); install.enable()
  let callbacks: any, providerCalls = 0, resolveProvider!: () => void
  const started = Promise.withResolvers<void>(), provider = Promise.withResolvers<void>()
  resolveProvider = provider.resolve
  const owner = new UserRaycastCommandOwner({ install,
    createManager: (_context: unknown, next: unknown) => { callbacks = next; return { start: async (actual: unknown) => { callbacks.onSession(actual, 'session-a'); started.resolve() }, close: async () => {} } as any },
    isOwnerCurrent: (actual: { webContentsId: number }) => [42, 43].includes(actual.webContentsId),
    foregroundOwner: async () => ({ webContentsId: 43 }),
    openPreferences: async () => { providerCalls++; await provider.promise }, onMessage: () => {},
  } as any)
  t.after(async () => { resolveProvider(); await owner.close() })
  await owner.start({ webContentsId: 42 }); await started.promise
  const origin = { extensionId: candidate.extensionId, command: 'run', digest: candidate.digest, sessionId: 'session-a', mode: 'view', launchType: 'userInitiated' }
  const controller = new AbortController()
  const cases = [
    [{ webContentsId: 43 }, origin],
    [{ webContentsId: 42 }, { ...origin, extensionId: 'other-extension' }],
    [{ webContentsId: 42 }, { ...origin, command: 'other' }],
    [{ webContentsId: 42 }, { ...origin, digest: '0'.repeat(64) }],
    [{ webContentsId: 42 }, { ...origin, sessionId: 'session-b' }],
    [{ webContentsId: 42 }, { ...origin, mode: 'no-view' }],
    [{ webContentsId: 42 }, { ...origin, launchType: 'background' }],
  ] as const
  for (const [actual, value] of cases) await assert.rejects(callbacks.openPreferences(actual, value, () => true, controller.signal))
  assert.equal(providerCalls, 0)
  const pending = callbacks.openPreferences({ webContentsId: 42 }, origin, () => true, controller.signal)
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(providerCalls, 1)
  resolveProvider(); await pending
  await owner.close()
  await assert.rejects(callbacks.openPreferences({ webContentsId: 42 }, origin, () => true, controller.signal))
})

test('preference opening rechecks source liveness after foreground-owner and provider awaits', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-preferences-command-owner-live-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source'); mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'caller-extension', title: 'Caller Extension', commands: [{ name: 'run', mode: 'view' }] }))
  writeFileSync(join(source, 'run.js'), "throw Error('Metadata must not execute')")
  const install = new UserRaycastInstall(join(root, 'install')), candidate = install.prepare(source)
  install.approve(candidate.digest); install.enable()
  let callbacks: any, foreground!: () => void, opened!: () => void, current = true, providerCalls = 0
  const started = Promise.withResolvers<void>(), foregroundGate = Promise.withResolvers<void>(), openGate = Promise.withResolvers<void>()
  foreground = foregroundGate.resolve; opened = openGate.resolve
  const owner = new UserRaycastCommandOwner({ install,
    createManager: (_context: unknown, next: unknown) => { callbacks = next; return { start: async (actual: unknown) => { callbacks.onSession(actual, 'session-a'); started.resolve() }, close: async () => {} } as any },
    isOwnerCurrent: (actual: { webContentsId: number }) => current && [42, 43].includes(actual.webContentsId),
    foregroundOwner: async () => { await foregroundGate.promise; return { webContentsId: 43 } },
    openPreferences: async () => { providerCalls++; await openGate.promise }, onMessage: () => {},
  } as any)
  t.after(async () => { foreground(); opened(); await owner.close() })
  await owner.start({ webContentsId: 42 }); await started.promise
  const origin = { extensionId: candidate.extensionId, command: 'run', digest: candidate.digest, sessionId: 'session-a', mode: 'view', launchType: 'userInitiated' }
  const controller = new AbortController()
  const beforeProvider = callbacks.openPreferences({ webContentsId: 42 }, origin, () => true, controller.signal)
  current = false; foreground(); await assert.rejects(beforeProvider); assert.equal(providerCalls, 0)
  current = true
  const pending = callbacks.openPreferences({ webContentsId: 42 }, origin, () => true, controller.signal)
  foreground()
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(providerCalls, 1)
  current = false; opened(); await assert.rejects(pending)
  await owner.close()
})

async function commandOwnerFixture(t: import('node:test').TestContext, mode: 'view' | 'menu-bar' = 'view', providerPresent = true) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-preferences-command-owner-cases-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source'); mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'caller-extension', title: 'Caller Extension', ...(mode === 'menu-bar' ? { icon: 'icon.png' } : {}), commands: [{ name: 'run', ...(mode === 'menu-bar' ? { mode: 'menu-bar' } : { mode: 'view' }) }] }))
  if (mode === 'menu-bar') copyFileSync(resolve('assets/icon.png'), join(source, 'icon.png'))
  writeFileSync(join(source, 'run.js'), "throw Error('Metadata must not execute')")
  const install = new UserRaycastInstall(join(root, 'install')), candidate = install.prepare(source)
  install.approve(candidate.digest); install.enable()
  let callbacks: any, providerCalls = 0, isOwner = true, destination = 43, providerInstall: UserRaycastInstall | undefined, primary = install
  const ready = Promise.withResolvers<void>(), provider = Promise.withResolvers<void>(), foreground = Promise.withResolvers<void>()
  let foregroundCalls = 0
  const owner = new UserRaycastCommandOwner({ get install() { return primary },
    createManager: (_context: unknown, next: unknown) => { callbacks = next; return { start: async (actual: { webContentsId: number }) => { callbacks.onSession(actual, 'source-session'); ready.resolve() }, close: async () => {} } as any },
    isOwnerCurrent: (actual: { webContentsId: number }) => isOwner && actual.webContentsId > 0 && actual.webContentsId <= 43,
    foregroundOwner: async () => { foregroundCalls++; await foreground.promise; return { webContentsId: destination } },
    ...(providerPresent ? { openPreferences: async (_actual: unknown, target: UserRaycastInstall) => { providerInstall = target; providerCalls++; await provider.promise } } : {}),
    onMessage: () => {},
  } as any)
  const ownerId = mode === 'menu-bar' ? -1 : 42
  t.after(async () => { foreground.resolve(); provider.resolve(); await owner.close() })
  await owner.start({ webContentsId: ownerId }); await ready.promise
  const origin = { extensionId: candidate.extensionId, command: 'run', digest: candidate.digest, sessionId: 'source-session', mode, launchType: 'userInitiated' }
  return { root, install, candidate, owner, callbacks, origin, ownerId, provider, foreground, setPrimary: (value: UserRaycastInstall) => { primary = value }, get providerCalls() { return providerCalls }, get providerInstall() { return providerInstall }, get foregroundCalls() { return foregroundCalls }, loseOwner: () => { isOwner = false }, setDestination: (value: number) => { destination = value } }
}

test('the preferences provider targets the exact source installation after the primary owner changes', async t => {
  const f = await commandOwnerFixture(t)
  const otherRoot = join(f.root, 'other-source'); mkdirSync(otherRoot)
  writeFileSync(join(otherRoot, 'package.json'), JSON.stringify({ name: 'other-extension', title: 'Other Extension', commands: [{ name: 'run', mode: 'view' }] }))
  writeFileSync(join(otherRoot, 'run.js'), "throw Error('Metadata must not execute')")
  const other = new UserRaycastInstall(join(f.root, 'other-install')), candidate = other.prepare(otherRoot)
  other.approve(candidate.digest); other.enable()
  f.setPrimary(other)
  const pending = f.callbacks.openPreferences({ webContentsId: f.ownerId }, f.origin, () => true, new AbortController().signal)
  f.foreground.resolve()
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(f.providerCalls, 1)
  assert.equal(f.providerInstall?.sameInstallation(f.install), true)
  assert.equal(f.providerInstall?.sameInstallation(other), false)
  f.provider.resolve(); await pending
})

test('source retirement and destination loss while foreground ownership is pending prevent preference publication', async t => {
  const f = await commandOwnerFixture(t)
  const beforeDisable = f.callbacks.openPreferences({ webContentsId: f.ownerId }, f.origin, () => true, new AbortController().signal)
  // foregroundOwner is already held; changing the source status must be observed after the await.
  f.install.disable(); f.foreground.resolve()
  await assert.rejects(beforeDisable); assert.equal(f.providerCalls, 0)

  const g = await commandOwnerFixture(t)
  g.setDestination(43)
  const pending = g.callbacks.openPreferences({ webContentsId: g.ownerId }, g.origin, () => true, new AbortController().signal)
  g.loseOwner(); g.foreground.resolve()
  await assert.rejects(pending); assert.equal(g.providerCalls, 0)
})

test('missing settings provider is rejected before resolving a foreground owner', async t => {
  const f = await commandOwnerFixture(t, 'view', false)
  await assert.rejects(f.callbacks.openPreferences({ webContentsId: f.ownerId }, f.origin, () => true, new AbortController().signal))
  assert.equal(f.foregroundCalls, 0)
})

test('menu source owner -1 can open preferences through a live positive launcher owner', async t => {
  const f = await commandOwnerFixture(t, 'menu-bar')
  const pending = f.callbacks.openPreferences({ webContentsId: -1 }, f.origin, () => true, new AbortController().signal)
  f.foreground.resolve()
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(f.providerCalls, 1)
  f.provider.resolve(); await pending
  assert.equal(f.owner.busy, true, 'Opening settings keeps the menu command alive')
  await f.owner.close(); assert.equal(f.owner.busy, false)
})

test('concurrent preference requests reserve one opener before any foregrounding await', async t => {
  const f = await commandOwnerFixture(t)
  const first = f.callbacks.openPreferences({ webContentsId: f.ownerId }, f.origin, () => true, new AbortController().signal)
  const second = f.callbacks.openPreferences({ webContentsId: f.ownerId }, f.origin, () => true, new AbortController().signal)
  void second.catch(() => {})
  try {
    assert.equal(f.foregroundCalls, 1, 'A duplicate request cannot independently foreground the launcher')
    await assert.rejects(second, /busy|already/)
    f.foreground.resolve(); f.provider.resolve(); await first
  } finally { f.foreground.resolve(); f.provider.resolve(); await Promise.allSettled([first, second]) }
})

test('cancelling a stalled foreground wait promptly releases the preference opener', async t => {
  const f = await commandOwnerFixture(t), controller = new AbortController()
  const first = f.callbacks.openPreferences({ webContentsId: f.ownerId }, f.origin, () => true, controller.signal)
  let outcome = 'pending'
  const finished = first.then(() => { outcome = 'resolved' }, () => { outcome = 'rejected' })
  let second: Promise<void> | undefined
  try {
    controller.abort(); await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(outcome, 'rejected', 'The request must not hold its reservation behind window loading')
    second = f.callbacks.openPreferences({ webContentsId: f.ownerId }, f.origin, () => true, new AbortController().signal)
    assert.equal(f.foregroundCalls, 2)
    f.foreground.resolve(); f.provider.resolve(); await second
  } finally { f.foreground.resolve(); f.provider.resolve(); await finished; await second?.catch(() => {}) }
})
