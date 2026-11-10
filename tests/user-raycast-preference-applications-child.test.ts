import assert from 'node:assert/strict'
import fs, { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { test } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const selected = Object.freeze({ name: 'Fixture Editor', path: '/Applications/Fixture Editor.app', bundleId: 'test.fixture.editor' })
type FixtureOptions = { mode?: 'no-view' | 'menu-bar'; code?: string; applicationLookupForSession?: (owner: { webContentsId: number }, mode: 'view' | 'no-view' | 'menu-bar') => (owner: { webContentsId: number }, request: unknown, isCurrent: () => boolean, signal: AbortSignal) => unknown }

async function fixture(t: import('node:test').TestContext, provider: (owner: { webContentsId: number }, path: string, isCurrent: () => boolean, signal: AbortSignal) => Promise<unknown>, saved = true, defaultApplication: boolean | string = false, options: FixtureOptions = {}) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-preference-application-child-'))
  const source = join(root, 'source'), runtime = join(root, 'runtime'), imported = join(root, 'imported')
  const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const install = new UserRaycastInstall(join(root, 'installed')), messages: any[] = [], errors: Error[] = []
  const managers: UserRaycastManager[] = []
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
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'application-preference-fixture', title: 'Application Preference Fixture',
    preferences: [{ name: 'editor', type: 'appPicker', ...(defaultApplication ? { default: defaultApplication === true ? selected.path : defaultApplication } : {}) }, { name: 'label', type: 'textfield', default: 'ordinary' }], commands: [{ name: 'run', mode: options.mode ?? 'no-view' }],
  }))
  writeFileSync(join(source, 'run.js'), options.code ?? `require('node:fs').writeFileSync(${JSON.stringify(imported)}, 'imported'); const {getPreferenceValues,showHUD}=require('@raycast/api'); global.fetch=()=>{throw Error('Network prohibited')}; exports.default=async()=>showHUD(JSON.stringify(getPreferenceValues()));`)
  if (options.mode === 'menu-bar') writeFileSync(join(source, 'icon.png'), readFileSync(resolve('assets/icon.png')))
  await buildUserRaycast(runtime)
  const candidate = install.prepare(source, 'run'); install.approve(candidate.digest); install.enable()
  if (saved) { const snapshot = install.preferences('run', candidate.digest); install.updatePreferences('run', candidate.digest, snapshot.revision, { editor: selected.path }) }
  const manager = new UserRaycastManager({ install, runtime, nodePath: resolve('.stage/node-runtime/bin/node'), artifact,
    onMessage: (_owner, message) => messages.push(message), onError: (_owner, error) => errors.push(error),
    presentHud: async () => ({ closed: Promise.resolve(), close: () => {} }),
    onSession: () => { retirements.add(children.capture(manager.childPid)) }, preferenceApplication: provider,
    ...(options.applicationLookupForSession ? { applicationLookupForSession: options.applicationLookupForSession } : {}),
  })
  managers.push(manager)
  return { root, imported, install, candidate, manager, messages, errors, retirements }
}

const tick = () => new Promise(resolve => setTimeout(resolve, 10))
const observeResult = async (f: Awaited<ReturnType<typeof fixture>>) => {
  const deadline = Date.now() + 5000
  while (!f.messages.some(message => message.type === 'outcome') && !f.errors.length && Date.now() < deadline) await tick()
  assert.deepEqual(f.errors, [])
  const toast = f.messages.findLast(message => message.type === 'toast')
  assert.ok(toast, `Child did not return preferences: ${JSON.stringify(f.messages)}`)
  assert.ok(f.messages.some(message => message.type === 'outcome' && message.succeeded))
  return JSON.parse(String(toast.title)) as Record<string, unknown>
}

test('a saved appPicker resolves before import and reaches the child as an Application', async t => {
  let release!: (value: unknown) => void, lookupStarted!: () => void, signal!: AbortSignal
  const held = new Promise<unknown>(resolve => { release = resolve }), started = new Promise<void>(resolve => { lookupStarted = resolve })
  const f = await fixture(t, (owner, path, isCurrent, currentSignal) => {
    assert.equal(owner.webContentsId, 424); assert.equal(path, selected.path); assert.equal(isCurrent(), true)
    signal = currentSignal; lookupStarted(); return held
  })
  try {
    const opening = f.manager.start({ webContentsId: 424 })
    await Promise.race([started, opening.then(() => { throw new Error('Command opened before preference resolution') })])
    await assert.rejects(f.manager.start({ webContentsId: 424 }), /busy/u, 'A second launch cannot overlap a held preference lookup')
    await f.manager.closeOwner({ webContentsId: 425 })
    assert.equal(signal.aborted, false, 'Closing another owner leaves this lookup live')
    assert.equal(existsSync(f.imported), false); assert.equal(f.manager.childPid, undefined)
    release(selected); await opening
    assert.deepEqual(await observeResult(f), { editor: selected, label: 'ordinary' })
  } finally { release(selected) }
})

test('closing the appPicker owner cancels and drains its lookup before returning', async t => {
  let release!: (value: unknown) => void, lookupStarted!: () => void, signal!: AbortSignal, closeFinished = false
  const held = new Promise<unknown>(resolve => { release = resolve }), started = new Promise<void>(resolve => { lookupStarted = resolve })
  const f = await fixture(t, (_owner, _path, _current, currentSignal) => { signal = currentSignal; lookupStarted(); return held })
  const opening = f.manager.start({ webContentsId: 424 })
  try {
    await Promise.race([started, opening.then(() => { throw new Error('Command opened before preference resolution') })])
    const closing = f.manager.closeOwner({ webContentsId: 424 }).then(() => { closeFinished = true })
    await tick()
    assert.equal(signal.aborted, true); assert.equal(closeFinished, false, 'Owner cleanup waits for the provider to settle')
    release(selected)
    await Promise.all([assert.rejects(opening), closing])
    assert.equal(existsSync(f.imported), false, 'A late result cannot import extension code')
    assert.equal(f.retirements.size, 0)
  } finally { release(selected) }
})

test('the application lookup factory is captured before appPicker resolution', async t => {
  let generation = 'original', captured = ''
  const f = await fixture(t, async () => { generation = 'changed'; return selected }, true, false, {
    code: `const api=require('@raycast/api'); exports.default=async()=>{const apps=await api.getApplications();await api.showHUD(JSON.stringify(apps))}`,
    applicationLookupForSession: () => {
      captured = generation
      return async () => [{ name: captured, path: '/Applications/Generation.app' }]
    },
  })
  try {
    await f.manager.start({ webContentsId: 424 })
    assert.equal(captured, 'original', 'The session keeps the application reader selected before the preference await')
    assert.deepEqual(JSON.parse(JSON.stringify(await observeResult(f))), [{ name: 'original', path: '/Applications/Generation.app' }])
  } finally { await f.manager.close() }
})

test('the five-second appPicker deadline aborts and close waits for the held provider to drain', async t => {
  let release!: (value: unknown) => void, started!: () => void, signal!: AbortSignal, closeFinished = false
  const held = new Promise<unknown>(resolve => { release = resolve }), ready = new Promise<void>(resolve => { started = resolve })
  const f = await fixture(t, (_owner, _path, _current, currentSignal) => { signal = currentSignal; started(); return held })
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const opening = f.manager.start({ webContentsId: 424 })
  try {
    await Promise.race([ready, opening.then(() => { throw new Error('Command opened before preference resolution') })])
    t.mock.timers.tick(5000)
    assert.equal(signal.aborted, true, 'The complete preflight deadline aborts the metadata read')
    const closing = f.manager.close().then(() => { closeFinished = true })
    await Promise.resolve()
    assert.equal(closeFinished, false, 'Close retains preflight ownership until the provider settles')
    release(selected); await Promise.all([assert.rejects(opening), closing])
    assert.equal(existsSync(f.imported), false); assert.equal(f.retirements.size, 0)
  } finally { release(selected); t.mock.timers.reset() }
})

test('menu owner close preserves pending preparation while manager close cancels and drains it', async t => {
  let release!: (value: unknown) => void, started!: () => void, signal!: AbortSignal, closeFinished = false
  const held = new Promise<unknown>(resolve => { release = resolve }), ready = new Promise<void>(resolve => { started = resolve })
  const f = await fixture(t, (_owner, _path, _current, currentSignal) => { signal = currentSignal; started(); return held }, true, false, {
    mode: 'menu-bar', code: `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Menu Fixture'})`,
  })
  const opening = f.manager.start({ webContentsId: 424 })
  try {
    await Promise.race([ready, opening.then(() => { throw new Error('Command opened before preference resolution') })])
    await f.manager.closeOwner({ webContentsId: 424 })
    assert.equal(signal.aborted, false, 'Owner close does not cancel the shared menu preparation')
    const closing = f.manager.close().then(() => { closeFinished = true })
    assert.equal(signal.aborted, true)
    await Promise.resolve(); assert.equal(closeFinished, false)
    release(selected); await Promise.all([assert.rejects(opening), closing])
    assert.equal(existsSync(f.imported), false); assert.equal(f.retirements.size, 0)
  } finally { release(selected) }
})

test('failed preflight workspace cleanup retains busy state until close retries cleanup', async t => {
  const f = await fixture(t, async () => { throw Error('Controlled preference reader failure') })
  let injected = 0
  const original = fs.rmSync
  const mocked = t.mock.method(fs, 'rmSync', (path: Parameters<typeof fs.rmSync>[0], options?: Parameters<typeof fs.rmSync>[1]) => {
    if (!injected && String(path).startsWith(join(tmpdir(), 'tockteam-user-raycast-'))) { injected++; throw Error('Controlled workspace cleanup failure') }
    return original(path, options)
  })
  syncBuiltinESMExports()
  try { await assert.rejects(f.manager.start({ webContentsId: 424 }), /Controlled workspace cleanup failure/) }
  finally { mocked.mock.restore(); syncBuiltinESMExports() }
  assert.equal(injected, 1); assert.equal(existsSync(f.imported), false)
  await assert.rejects(f.manager.start({ webContentsId: 424 }), /busy/u, 'Failed cleanup keeps the manager unavailable')
  await f.manager.close()
  assert.equal(f.manager.childPid, undefined)
})

test('install or saved-preference changes during lookup prevent import', async t => {
  let pending: { resolve: (value: unknown) => void; started: () => void; promise: Promise<unknown>; ready: Promise<void> } | undefined
  const f = await fixture(t, () => {
    assert.ok(pending, 'The test installs a gate before each launch')
    pending.started(); return pending.promise
  })
  const heldStart = async () => {
    let started!: () => void, resolve!: (value: unknown) => void
    const ready = new Promise<void>(yes => { started = yes }), promise = new Promise<unknown>(yes => { resolve = yes })
    pending = { started, resolve, promise, ready }
    const opening = f.manager.start({ webContentsId: 424 })
    await Promise.race([ready, opening.then(() => { throw new Error('Command opened before preference resolution') })])
    return { opening, resolve }
  }
  const rejectAfter = async (opening: Promise<void>, resolve: (value: unknown) => void) => {
    resolve(selected); await assert.rejects(opening)
    assert.equal(existsSync(f.imported), false); assert.equal(f.manager.childPid, undefined)
  }
  try {
    let held = await heldStart()
    f.install.disable(); await rejectAfter(held.opening, held.resolve)
    f.install.enable()
    held = await heldStart()
    const snapshot = f.install.preferences('run', f.candidate.digest)
    f.install.updatePreferences('run', f.candidate.digest, snapshot.revision, { editor: selected.path })
    await rejectAfter(held.opening, held.resolve)
    held = await heldStart()
    const manifestPath = join(f.root, 'source', 'package.json')
    writeFileSync(manifestPath, JSON.stringify({ name: 'application-preference-fixture', title: 'Application Preference Fixture', version: '2',
      preferences: [{ name: 'editor', type: 'appPicker' }, { name: 'label', type: 'textfield', default: 'ordinary' }], commands: [{ name: 'run', mode: 'no-view' }],
    }))
    const changed = f.install.prepare(join(f.root, 'source'), 'run'); f.install.approve(changed.digest); f.install.enable()
    await rejectAfter(held.opening, held.resolve)
  } finally { pending?.resolve(selected) }
})

test('invalid appPicker metadata is rejected before import and a corrected result can launch', async t => {
  let result: unknown = selected
  const f = await fixture(t, async () => { if (result instanceof Error) throw result; return result })
  try {
    for (const invalid of [new Error('fixture lookup failure'), { name: 'Wrong Path', path: '/Applications/Other.app' }, { name: '', path: selected.path }]) {
      result = invalid
      await assert.rejects(f.manager.start({ webContentsId: 424 }))
      assert.equal(existsSync(f.imported), false); assert.equal(f.manager.childPid, undefined)
    }
    result = selected
    await f.manager.start({ webContentsId: 424 })
    assert.deepEqual(await observeResult(f), { editor: selected, label: 'ordinary' })
  } finally { result = selected }
})

test('an unset appPicker is omitted while scalar preferences keep their existing child behavior', async t => {
  let calls = 0
  const f = await fixture(t, async () => { calls++; return selected }, false)
  const opening = f.manager.start({ webContentsId: 424 })
  assert.ok(f.manager.childPid, 'The no-lookup path starts its child synchronously')
  await opening
  assert.deepEqual(await observeResult(f), { label: 'ordinary' })
  assert.equal(calls, 0, 'An unset appPicker does not invoke the host application reader')
})

test('an appPicker default path is resolved before the child receives preferences', async t => {
  let calls = 0
  const f = await fixture(t, async (_owner, path) => { calls++; assert.equal(path, selected.path); return selected }, false, true)
  const opening = f.manager.start({ webContentsId: 424 })
  assert.equal(f.manager.childPid, undefined, 'Default application metadata resolves before child start')
  await opening
  assert.deepEqual(await observeResult(f), { editor: selected, label: 'ordinary' })
  assert.equal(calls, 1)
})

test('a named appPicker default uses the owned catalog before the child imports', async t => {
  let reads = 0
  const f = await fixture(t, async () => assert.fail('The named default must use the application catalog'), false, selected.name, {
    applicationLookupForSession: (owner, mode) => {
      assert.equal(owner.webContentsId, 424)
      assert.equal(mode, 'no-view')
      return (actual, request, current, signal) => {
        assert.equal(actual, owner)
        assert.deepEqual(request, { kind: 'all' })
        assert.ok(current() && !signal.aborted)
        reads++
        return [selected]
      }
    },
  })
  const opening = f.manager.start({ webContentsId: 424 })
  assert.equal(f.manager.childPid, undefined)
  await opening
  assert.deepEqual(await observeResult(f), { editor: selected, label: 'ordinary' })
  assert.equal(reads, 1)
})
