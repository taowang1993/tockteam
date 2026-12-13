import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage, type UserRaycastOwner } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => { resolve = done })
  return { promise, resolve }
}

async function waitFor(f: { messages: UserRaycastMessage[]; errors: Error[] }, predicate: () => boolean, message: string) {
  const deadline = Date.now() + 5000
  while (!predicate() && !f.messages.some(item => item.type === 'outcome') && !f.errors.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
  assert.ok(predicate(), `${message}; messages=${JSON.stringify(f.messages)} errors=${f.errors.map(error => error.message).join(', ')}`)
}

async function fixture(t: TestContext, code: (root: string) => string,
  preferenceApplication: (owner: UserRaycastOwner, path: string, current: () => boolean, signal: AbortSignal) => Promise<unknown> = async (_owner, path) => ({ path, name: 'Fake App', bundleId: 'com.fixture.fake' })) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-preferences-open-child-'))
  const runtime = join(root, 'runtime'), source = join(root, 'source'), installRoot = join(root, 'installed')
  const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const managers: UserRaycastManager[] = [], messages: UserRaycastMessage[] = [], errors: Error[] = []
  t.after(async () => {
    try {
      for (const manager of managers) await manager.close()
      for (const receipt of retirements) {
        receipt.assertRetired()
        t.diagnostic(`Retired preference fixture child: ${receipt.pid}`)
      }
      rmSync(root, { recursive: true })
      assert.equal(existsSync(root), false)
      t.diagnostic(`Removed preference fixture root: ${basename(root)}`)
    } finally { await stop() }
  })
  await buildUserRaycast(runtime)
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'preferences-open-child', title: 'Preferences Open Child',
    preferences: [{ name: 'application', type: 'appPicker', required: true, default: '/Applications/Fake.app' }],
    commands: [{ name: 'run', mode: 'no-view' }],
  }))
  writeFileSync(join(source, 'run.js'), code(root))
  const install = new UserRaycastInstall(installRoot), candidate = install.prepare(source, 'run')
  install.approve(candidate.digest); install.enable()
  const makeManagerWithSharedOptions = (options: Record<string, unknown> = {}) => {
    let manager!: UserRaycastManager
    const shared = { install, runtime, nodePath: process.execPath,
      artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
      onMessage: (_owner: UserRaycastOwner, message: UserRaycastMessage) => messages.push(message), onError: (_owner: UserRaycastOwner, error: Error) => errors.push(error),
      onSession: (_owner: UserRaycastOwner, _sessionId: string) => { retirements.add(children.capture(manager.childPid)) },
      preferenceApplication,
      presentHud: async () => ({ closed: Promise.resolve(), close: () => {} }),
      ...options,
    }
    manager = new UserRaycastManager(shared as any)
    managers.push(manager)
    return { manager, options: shared as Record<string, unknown> }
  }
  const makeManager = (options: Record<string, unknown> = {}) => makeManagerWithSharedOptions(options).manager
  return { root, install, candidate, messages, errors, retirements, makeManager, makeManagerWithSharedOptions }
}

for (const method of ['openExtensionPreferences', 'openCommandPreferences'] as const) {
test(`${method} waits for the Host-owned settings provider before continuing`, async t => {
  const gate = deferred<void>(), started = deferred<unknown>(), marker = 'after-preferences-open'
  const f = await fixture(t, root => `
    const fs = require('node:fs');
    const { ${method}, showHUD } = require('@raycast/api');
    exports.default = async () => {
      await ${method}();
      fs.writeFileSync(${JSON.stringify(join(root, marker))}, 'resolved');
      await showHUD('done');
    };
  `)
  const manager = f.makeManager({ openPreferences: (_owner: unknown, origin: unknown, isCurrent: unknown, signal: unknown) => {
    started.resolve({ origin, isCurrent, signal })
    return gate.promise
  } })
  let opening: Promise<void> | undefined
  try {
    opening = manager.start({ webContentsId: 901 })
    let captured: unknown
    const signaled = started.promise.then(value => { captured = value })
    await waitFor(f, () => captured !== undefined, 'The child called the approved settings provider')
    await signaled
    assert.ok(f.retirements.size > 0, 'The actual child process group is recorded for teardown')
    const call = captured as { origin: Record<string, unknown>; isCurrent: () => boolean; signal: AbortSignal }
    assert.deepEqual(call.origin, { extensionId: 'preferences-open-child', command: 'run', digest: f.candidate.digest,
      sessionId: f.messages.find(message => message.type === 'ready')?.sessionId, mode: 'no-view', launchType: 'userInitiated' })
    assert.equal(call.isCurrent(), true)
    assert.equal(call.signal.aborted, false)
    assert.equal(existsSync(join(f.root, marker)), false, 'The child waits before continuing its command')
    gate.resolve()
    await opening
    await waitFor(f, () => existsSync(join(f.root, marker)), 'The command continued after the provider settled')
    assert.equal(readFileSync(join(f.root, marker), 'utf8'), 'resolved')
    assert.deepEqual(f.errors, [])
  } finally {
    gate.resolve()
    await opening?.catch(() => {})
  }
})
}

test('an unavailable or failed settings provider rejects inside the child API', async t => {
  for (const [name, provider] of [
    ['unavailable', undefined],
    ['failed', async () => { throw new Error('fixture provider failure') }],
  ] as const) {
    const marker = `${name}-provider-result`
    const f = await fixture(t, root => `
      const fs = require('node:fs');
      const { openExtensionPreferences, showHUD } = require('@raycast/api');
      exports.default = async () => {
        try { await openExtensionPreferences(); fs.writeFileSync(${JSON.stringify(join(root, marker))}, 'resolved'); }
        catch (error) { fs.writeFileSync(${JSON.stringify(join(root, marker))}, String(error)); }
        await showHUD('done');
      };
    `)
    const manager = f.makeManager(provider === undefined ? {} : { openPreferences: provider })
    const opening = manager.start({ webContentsId: 901 })
    try {
      await opening
      await waitFor(f, () => existsSync(join(f.root, marker)), `${name} provider result reached the child`)
      assert.ok(f.retirements.size > 0, 'The actual child process group is recorded for teardown')
      const result = readFileSync(join(f.root, marker), 'utf8')
      assert.notEqual(result, 'resolved', `${name} preferences access rejects explicitly`)
      assert.match(result, /preferences|provider/iu)
      assert.equal(f.errors.length, 0, 'The command catches its provider rejection')
    } finally { await manager.close() }
  }
})

test('disabling the caller while its preferences are pending rejects a late successful provider result', async t => {
  const gate = deferred<void>(), started = deferred<{ current: () => boolean; signal: AbortSignal }>(), marker = 'disabled-provider-result'
  const f = await fixture(t, root => `
    const fs = require('node:fs'), { openExtensionPreferences } = require('@raycast/api');
    exports.default = async () => {
      try { await openExtensionPreferences(); fs.writeFileSync(${JSON.stringify(join(root, marker))}, 'resolved'); }
      catch (error) { fs.writeFileSync(${JSON.stringify(join(root, marker))}, 'rejected'); }
    };
  `)
  const manager = f.makeManager({ openPreferences: (_owner: unknown, _origin: unknown, current: () => boolean, signal: AbortSignal) => {
    started.resolve({ current, signal }); return gate.promise
  } })
  const opening = manager.start({ webContentsId: 901 })
  try {
    const call = await started.promise
    f.install.disable(); assert.equal(call.current(), false)
    gate.resolve(); await opening
    await waitFor(f, () => existsSync(join(f.root, marker)), 'The disabled preference request rejected in its child')
    assert.equal(readFileSync(join(f.root, marker), 'utf8'), 'rejected')
    assert.equal(call.signal.aborted, true)
  } finally { gate.resolve(); await opening.catch(() => {}); await manager.close() }
})

test('closing the owning surface aborts a held settings request and suppresses late continuation', async t => {
  const gate = deferred<void>(), started = deferred<{ signal: AbortSignal; current: () => boolean }>(), marker = 'cancelled-open'
  const f = await fixture(t, root => `
    const fs = require('node:fs');
    const { openExtensionPreferences, showHUD } = require('@raycast/api');
    exports.default = async () => { await openExtensionPreferences(); fs.writeFileSync(${JSON.stringify(join(root, marker))}, 'late'); await showHUD('late'); };
  `)
  const manager = f.makeManager({ openPreferences: (_owner: unknown, _origin: unknown, current: () => boolean, signal: AbortSignal) => {
    started.resolve({ signal, current })
    return gate.promise
  } })
  const opening = manager.start({ webContentsId: 901 })
  const call = await started.promise
  try {
    assert.ok(f.retirements.size > 0, 'The actual child process group is recorded for teardown')
    const closing = manager.closeOwner({ webContentsId: 901 })
    assert.equal(call.signal.aborted, true)
    assert.equal(call.current(), false)
    gate.resolve()
    await closing
    await opening.catch(() => {})
    assert.equal(existsSync(join(f.root, marker)), false, 'Late provider completion cannot resume the retired child command')
  } finally {
    gate.resolve()
    await manager.close()
  }
})

test('background no-view work rejects preferences before reaching the provider or presenting UI', async t => {
  const marker = 'background-preferences-result'
  const f = await fixture(t, root => `
    const fs = require('node:fs');
    const { openExtensionPreferences } = require('@raycast/api');
    exports.default = async () => {
      try { await openExtensionPreferences(); fs.writeFileSync(${JSON.stringify(join(root, marker))}, 'resolved'); }
      catch (error) { fs.writeFileSync(${JSON.stringify(join(root, marker))}, String(error)); }
    };
  `)
  let providerCalls = 0, hudCalls = 0
  const manager = f.makeManager({
    openPreferences: () => { providerCalls++ },
    presentHud: async () => { hudCalls++; return { closed: Promise.resolve(), close: () => {} } },
  })
  await manager.start({ webContentsId: 901 }, { launchType: 'background' })
  await waitFor(f, () => existsSync(join(f.root, marker)) && f.messages.some(message => message.type === 'outcome'), 'The background command handled the unavailable preferences request and finished')
  assert.ok(f.retirements.size > 0, 'The actual background child process group is recorded for teardown')
  assert.match(readFileSync(join(f.root, marker), 'utf8'), /no longer current|active user command/iu)
  assert.equal(providerCalls, 0, 'Background refresh cannot invoke a settings UI provider')
  assert.equal(hudCalls, 0, 'Background refresh cannot present or steal focus')
  assert.equal(f.messages.findLast(message => message.type === 'outcome')?.succeeded, true, 'The command handles its rejected call')
})

test('the approved settings provider is captured before app-picker metadata lookup awaits', async t => {
  const applicationGate = deferred<unknown>(), applicationStarted = deferred<{ current: () => boolean; signal: AbortSignal; path: string }>()
  const marker = 'captured-provider-result', originalCalls: unknown[] = [], replacementCalls: unknown[] = []
  const f = await fixture(t, root => `
    const fs = require('node:fs');
    const { openExtensionPreferences } = require('@raycast/api');
    exports.default = async () => { await openExtensionPreferences(); fs.writeFileSync(${JSON.stringify(join(root, marker))}, 'continued'); };
  `, (_owner, path, current, signal) => {
    applicationStarted.resolve({ path, current, signal })
    return applicationGate.promise
  })
  const originalProvider = (_owner: unknown, origin: unknown, current: () => boolean, signal: AbortSignal) => {
    originalCalls.push({ origin, current: current(), aborted: signal.aborted })
  }
  const replacementProvider = () => { replacementCalls.push('replacement') }
  const { manager, options } = f.makeManagerWithSharedOptions({ openPreferences: originalProvider })
  const opening = manager.start({ webContentsId: 901 })
  try {
    let appCaptured: Awaited<typeof applicationStarted.promise> | undefined, startSettled = false
    void applicationStarted.promise.then(value => { appCaptured = value })
    void opening.then(() => { startSettled = true }, () => { startSettled = true })
    const deadline = Date.now() + 5000
    while (!appCaptured && !startSettled && !f.errors.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
    assert.ok(appCaptured, `The application preflight provider did not start: ${JSON.stringify(f.messages)} ${f.errors.map(error => error.message).join(', ')}`)
    const app = appCaptured
    assert.equal(app.path, '/Applications/Fake.app')
    assert.equal(app.current(), true)
    assert.equal(app.signal.aborted, false)
    assert.equal(manager.childPid, undefined, 'Command import waits for private application metadata')
    assert.equal(existsSync(join(f.root, marker)), false)
    options.openPreferences = replacementProvider
    applicationGate.resolve({ path: app.path, name: 'Fake App', bundleId: 'com.fixture.fake' })
    await opening
    await waitFor(f, () => existsSync(join(f.root, marker)), 'The child continued after the captured provider settled')
    assert.deepEqual(originalCalls, [{ origin: { extensionId: 'preferences-open-child', command: 'run', digest: f.candidate.digest,
      sessionId: f.messages.find(message => message.type === 'ready')?.sessionId, mode: 'no-view', launchType: 'userInitiated' }, current: true, aborted: false }])
    assert.deepEqual(replacementCalls, [])
    assert.equal(readFileSync(join(f.root, marker), 'utf8'), 'continued')
  } finally {
    applicationGate.resolve({ path: '/Applications/Fake.app', name: 'Fake App', bundleId: 'com.fixture.fake' })
    await opening.catch(() => {})
    await manager.close()
  }
})
