import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { USER_RAYCAST_IPC, type UserRaycastSelection, type UserRaycastStatus } from '../src/user-raycast-contract.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const selectionFixture = async (t: import('node:test').TestContext) => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-alert-reset-')), legacyRoot = join(root, 'legacy'), catalogRoot = join(root, 'catalog')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = (name: string) => { const path = join(root, name); mkdirSync(path); writeFileSync(join(path, 'package.json'), JSON.stringify({ name, title: name, author: 'Fixture', commands: [{ name: 'run', mode: 'view' }] })); writeFileSync(join(path, 'run.js'), 'exports.default=()=>null'); return path }
  const sourcePath = source('first-extension'), targetPath = source('second-extension')
  const legacy = new UserRaycastInstall(legacyRoot), prepared = legacy.prepare(sourcePath)
  legacy.approve(prepared.digest); legacy.enable()
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot }), candidate = await catalog.prepare(targetPath), target = await catalog.approve(candidate.digest)
  await catalog.select('legacy', prepared.digest)
  let closeCount = 0, close = async () => {}
  const selection = new UserRaycastInstallSelection({ catalog, close: async () => { closeCount++; await close() }, blocked: () => false })
  return { prepared, legacy, catalog, target, candidate, selection, closeCount: () => closeCount, setClose: (fn: () => Promise<void>) => { close = fn } }
}
const remembered = { title: 'Allow this?', message: '', primaryAction: { title: 'Yes', style: 'default' as const }, dismissAction: { title: 'No', style: 'cancel' as const }, rememberUserChoice: true }

test('an installed command exposes a command-settings action to reset its confirmation choices', async t => {
  const digest = 'a'.repeat(64), id = 'b'.repeat(64)
  const state: UserRaycastStatus = {
    digest, enabled: true, installed: true, hasPrevious: false, selectedId: id,
    installations: [{ id, digest, enabled: true, installed: true, hasPrevious: false }],
    launch: { digest, command: 'source', title: 'Primary Command', arguments: [] },
  }
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const mutations: unknown[][] = []
  let emit = (_message: unknown) => {}
  const bridge = {
    userRaycastState: async () => state,
    userRaycastMutate: async (...args: unknown[]) => { mutations.push(args); return state },
    userRaycastOpen: async () => {}, userRaycastClose: async () => {},
    onUserRaycastView: (listener: (message: any) => void) => { emit = listener; return () => { emit = () => {} } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element)
  t.after(() => { view.dispose(); dom.window.close() })
  await flush()
  const reset = document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="reset-confirmations"]')
  assert.ok(reset, 'an installed selection with a matching command launch needs a reset control')
  assert.equal(reset.textContent, 'Reset Confirmation Dialogs')
  document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="open"]')!.click(); await flush()
  emit({ type: 'launching', extensionId: 'first-extension', sessionId: 'secondary-run', revision: 0, launch: { digest, command: 'secondary', title: 'Secondary Command', arguments: [] }, mode: 'view' })
  await flush()
  assert.equal(document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="reset-confirmations"]')?.textContent, 'Reset Confirmation Dialogs')
  document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="reset-confirmations"]')!.click(); await flush()
  assert.deepEqual(mutations, [['reset-confirmations', { id, digest }, 'secondary']])
})

test('the preload mutation bridge carries a bounded command only for confirmation resets', async () => {
  const id = 'b'.repeat(64), digest = 'a'.repeat(64), extension = { extensionId: 'first-extension', command: 'run', title: 'First Extension', digest }, selected: UserRaycastStatus = { digest, enabled: false, installed: true, hasPrevious: false, selectedId: id, installations: [{ id, digest, enabled: false, installed: true, hasPrevious: false, extension }] }
  const calls: unknown[] = [], bridge = createLauncherPreloadBridge({ invoke: async (channel, request) => { calls.push({ channel, request }); return selected } })
  const invoke = bridge.userRaycastMutate as (...args: unknown[]) => Promise<UserRaycastStatus>
  await invoke('reset-confirmations', { id, digest }, 'run')
  assert.deepEqual(calls, [{ channel: USER_RAYCAST_IPC.mutate, request: { action: 'reset-confirmations', id, digest, command: 'run' } }])
  for (const args of [
    ['reset-confirmations'], ['reset-confirmations', { id, digest }], ['reset-confirmations', { id, digest }, ''],
    ['reset-confirmations', { id: '../bad', digest }, 'run'], ['reset-confirmations', { id, digest: 'stale' }, 'run'], ['disable', { id, digest }, 'run'],
  ]) await assert.rejects(invoke(...args), /action|selection|command|installation/i)
  await invoke('disable', { id, digest })
  assert.deepEqual(calls[1], { channel: USER_RAYCAST_IPC.mutate, request: { action: 'disable', id, digest } })
  assert.equal(calls.length, 2, 'malformed frames never reach Main')
})

test('private subtitle failure leaves the installed primary command reset available while disabled', async t => {
  const digest = 'a'.repeat(64), id = 'legacy', extension = { extensionId: 'first-extension', command: 'run', title: 'Installed Extension', digest }
  const state: UserRaycastStatus = { digest, selectedId: id, installed: true, enabled: false, hasPrevious: false, launchError: 'Command details could not be read. Review this installation.', installations: [{ id, digest, installed: true, enabled: false, hasPrevious: false, extension }] }
  const dom = new JSDOM('<!doctype html><body></body>'), document = dom.window.document as Document, calls: unknown[] = []
  const bridge = { userRaycastState: async () => state, userRaycastMutate: async (...args: unknown[]) => { calls.push(args); return state }, userRaycastClose: async () => {}, onUserRaycastView: () => () => {} } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element)
  t.after(() => { view.dispose(); dom.window.close() }); await flush()
  const reset = document.querySelector<HTMLButtonElement>('[data-user-raycast-action="reset-confirmations"]')
  assert.ok(reset, 'unrelated private subtitle data must not hide confirmation management')
  reset.click(); await flush(); assert.deepEqual(calls, [['reset-confirmations', { id, digest }, 'run']])
})

test('guarded mutation IPC passes reset command as a fourth Host argument and rejects malformed frames', async t => {
  const owner = { webContentsId: 42 }, event = {}, handlers = new Map<string, (...args: any[]) => unknown>(), calls: unknown[] = []; let ownerCurrent = true
  const digest = 'a'.repeat(64), state: UserRaycastStatus = { digest, installed: true, enabled: true, hasPrevious: false, selectedId: 'legacy', installations: [{ id: 'legacy', digest, installed: true, enabled: true, hasPrevious: false, extension: { extensionId: 'first-extension', command: 'run', title: 'First Extension', digest } }] }
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert: (actual: unknown) => { if (!ownerCurrent || actual !== event) throw Error('Launcher owner denied'); return { role: 'launcher', ...owner } } } as any,
    ipcMain: { handle: (name: string, callback: (...args: any[]) => unknown) => handlers.set(name, callback), removeHandler: (name: string) => handlers.delete(name) } as any,
    getState: () => state, choose: async () => undefined, sourcePrepare: async () => { throw Error('Unused') }, sourceBuild: async () => state,
    approve: async () => state, select: async () => state,
    mutate: async (...args: unknown[]) => { calls.push(args); return state }, open: async () => {}, send: () => {}, close: async () => {},
  })
  t.after(dispose)
  const mutate = handlers.get(USER_RAYCAST_IPC.mutate)!
  await mutate(event, { action: 'reset-confirmations', id: 'legacy', digest: state.digest, command: 'run' })
  assert.deepEqual(calls, [['reset-confirmations', { id: 'legacy', digest: state.digest }, { role: 'launcher', ...owner }, 'run']])
  await mutate(event, { action: 'disable', id: 'legacy', digest: state.digest })
  assert.deepEqual(calls[1], ['disable', { id: 'legacy', digest: state.digest }, { role: 'launcher', ...owner }, undefined])
  for (const frame of [
    { action: 'reset-confirmations', id: 'legacy', digest: state.digest },
    { action: 'reset-confirmations', id: 'legacy', digest: state.digest, command: '../run' },
    { action: 'reset-confirmations', id: 'legacy', digest: state.digest, command: 'run', extra: true },
    { action: 'disable', id: 'legacy', digest: state.digest, command: 'run' },
  ]) await assert.rejects(Promise.resolve(mutate(event, frame)), /action|selection|installation/i)
  assert.equal(calls.length, 2, 'invalid IPC payloads never reach the Host mutation callback')
  ownerCurrent = false
  await assert.rejects(Promise.resolve(mutate(event, { action: 'reset-confirmations', id: 'legacy', digest: state.digest, command: 'run' })), /owner denied/i)
  assert.equal(calls.length, 2, 'a foreign owner cannot request a reset')
})

test('confirmation reset validates the installed command before teardown and clears only that command', async t => {
  const f = await selectionFixture(t), request: UserRaycastSelection = { id: 'legacy', digest: f.prepared.digest }
  const bound = f.legacy.confirmationChoices(f.prepared.extensionId, 'run', f.prepared.digest); bound.set(remembered, true)
  for (const command of ['', '../run', 'x'.repeat(65)]) await assert.rejects(f.selection.mutate('reset-confirmations' as any, request, () => true, command), /action|command|selection|installation/i)
  assert.equal(f.closeCount(), 0); assert.equal(bound.get(remembered), true)
  const choicePath = join(dirname(f.legacy.statePath(f.prepared.extensionId)), `${f.prepared.extensionId}.json.confirmation-dialogs.v1.json`), bytesBefore = readFileSync(choicePath)
  f.legacy.disable()
  const gate = Promise.withResolvers<void>(); f.setClose(() => gate.promise)
  const resetting = f.selection.mutate('reset-confirmations' as any, request, () => true, 'run')
  assert.equal(f.selection.busy, true)
  await assert.rejects(f.selection.mutate('disable', request, () => true), /busy/i)
  assert.deepEqual(readFileSync(choicePath), bytesBefore, 'choices remain intact until full owned teardown finishes')
  gate.resolve(); const state = await resetting
  assert.equal(state.enabled, false, 'reset is available while its installed command is disabled')
  assert.equal(f.closeCount(), 1)
  f.legacy.enable()
  assert.equal(f.legacy.confirmationChoices(f.prepared.extensionId, 'run', f.prepared.digest).get(remembered), undefined)
})

test('owner changes, stale installation identity, and close failures cannot reset a confirmation choice', async t => {
  for (const mode of ['owner', 'stale', 'close'] as const) await t.test(mode, async t => {
    const f = await selectionFixture(t), request: UserRaycastSelection = { id: 'legacy', digest: f.prepared.digest }
    const choices = f.legacy.confirmationChoices(f.prepared.extensionId, 'run', f.prepared.digest); choices.set(remembered, false)
    let current = true
    f.setClose(async () => {
      if (mode === 'owner') current = false
      if (mode === 'stale') await f.catalog.select(f.target.id, f.candidate.digest)
      if (mode === 'close') throw Error('Controlled close failure')
    })
    await assert.rejects(f.selection.mutate('reset-confirmations' as any, request, () => current, 'run'), /current|changed|close|selection|installation/i)
    assert.equal(choices.get(remembered), false, 'a refusal preserves the remembered answer')
    assert.equal((await f.selection.state()).selectedId, mode === 'stale' ? f.target.id : 'legacy')
  })
})
