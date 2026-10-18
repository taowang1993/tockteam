import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastCommandOwner } from '../src/user-raycast-command-owner.ts'
import type { UserRaycastCommandLaunchOrigin, UserRaycastManager, UserRaycastOwner } from '../src/user-raycast-manager.ts'
import type { UserRaycastWindowCloseProvider } from '../src/user-raycast-window-contract.ts'

async function fixture(t: import('node:test').TestContext, mode: 'view' | 'no-view' = 'view') {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-window-owner-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source'); mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'window-owner-fixture', title: 'Window Owner Fixture', commands: [{ name: 'run', mode }] }))
  writeFileSync(join(source, 'run.js'), "throw Error('Command source must not execute')")
  const install = new UserRaycastInstall(join(root, 'install')), candidate = install.prepare(source)
  install.approve(candidate.digest); install.enable()
  const sourceOwner: UserRaycastOwner = { webContentsId: 42 }, ready = Promise.withResolvers<void>()
  let callbacks!: Parameters<ConstructorParameters<typeof UserRaycastCommandOwner>[0]['createManager']>[1]
  let providerCalls = 0, closes = 0
  const providerStart = Promise.withResolvers<void>(), providerGate = Promise.withResolvers<void>()
  const closeMainWindow: UserRaycastWindowCloseProvider = async (...args) => { providerCalls++; providerStart.resolve(); await providerGate.promise; return args[5]() }
  const owner = new UserRaycastCommandOwner({ install,
    createManager: (_context, next) => {
      callbacks = next
      return { start: async (actual: UserRaycastOwner) => { callbacks.onSession(actual, 'source-session'); ready.resolve() }, close: async () => { closes++ } } as unknown as UserRaycastManager
    },
    isOwnerCurrent: (actual: UserRaycastOwner) => actual.webContentsId === 42,
    closeMainWindow,
    onMessage: () => {},
  })
  t.after(async () => { providerGate.resolve(); await owner.close() })
  await owner.start(sourceOwner); await ready.promise
  const origin: UserRaycastCommandLaunchOrigin = { extensionId: candidate.extensionId, command: 'run', digest: candidate.digest, sessionId: 'source-session', mode, launchType: 'userInitiated' }
  return { owner, sourceOwner, origin, providerGate, providerStart, get callbacks() { return callbacks }, get providerCalls() { return providerCalls }, get closes() { return closes } }
}

test('closeMainWindow stays bound to the exact source slot and waits for the desktop provider', async t => {
  for (const mode of ['view', 'no-view'] as const) {
    const f = await fixture(t, mode)
    const call = f.callbacks.closeMainWindow as UserRaycastWindowCloseProvider
    assert.equal(typeof call, 'function', 'the live manager receives its source-bound close provider')
    const options = Object.freeze({ clearRootSearch: true, popToRootType: 'immediate' as const })
    let applied = 0
    const pending = Promise.resolve(call(f.sourceOwner, f.origin, options, () => true, new AbortController().signal, async () => { applied++ }))
    try {
      await f.providerStart.promise
      assert.equal(f.providerCalls, 1); assert.equal(applied, 0); assert.equal(f.closes, 0)
      f.providerGate.resolve(); await pending
      assert.equal(applied, 1); assert.equal(f.closes, 0, 'closing the launcher never retires the active source command')
    } finally { f.providerGate.resolve(); await pending.catch(() => {}) }
  }
})

test('foreign, mismatched, menu, background and stale origins are denied before desktop publication', async t => {
  const f = await fixture(t)
  const call = f.callbacks.closeMainWindow as UserRaycastWindowCloseProvider
  assert.equal(typeof call, 'function')
  const wrong = [
    [ { webContentsId: 43 }, f.origin ],
    [ f.sourceOwner, { ...f.origin, extensionId: 'foreign' } ],
    [ f.sourceOwner, { ...f.origin, command: 'other' } ],
    [ f.sourceOwner, { ...f.origin, digest: '0'.repeat(64) } ],
    [ f.sourceOwner, { ...f.origin, sessionId: 'stale-session' } ],
    [ f.sourceOwner, { ...f.origin, mode: 'menu-bar' } ],
    [ f.sourceOwner, { ...f.origin, launchType: 'background' } ],
  ] as const
  for (const [owner, origin] of wrong) await assert.rejects(Promise.resolve(call(owner, origin as UserRaycastCommandLaunchOrigin, { clearRootSearch: false, popToRootType: 'default' }, () => true, new AbortController().signal, async () => {})))
  assert.equal(f.providerCalls, 0)
})

test('source cancellation and replacement during provider wait cannot apply late options', async t => {
  const f = await fixture(t)
  const call = f.callbacks.closeMainWindow as UserRaycastWindowCloseProvider
  assert.equal(typeof call, 'function')
  const controller = new AbortController(); let current = true, applied = 0
  const pending = Promise.resolve(call(f.sourceOwner, f.origin, { clearRootSearch: false, popToRootType: 'default' }, () => current, controller.signal, async () => { applied++ }))
  try {
    await f.providerStart.promise
    current = false; controller.abort(); f.providerGate.resolve()
    await assert.rejects(pending, /cancel|current|source|owner/i)
    assert.equal(applied, 0)
  } finally { controller.abort(); f.providerGate.resolve(); await pending.catch(() => {}) }
})
