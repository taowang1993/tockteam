import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { LauncherActionStore, type LauncherActionExecutionResult, type LauncherActionOwner, type LauncherActionRecord, type LauncherInternalResultItem } from '../src/launcher-actions.ts'
import { LAUNCHER_IPC_CHANNELS } from '../src/launcher-contract.ts'
import { registerLauncherIpcHandlers } from '../src/launcher-ipc.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import type { UserRaycastRootCommandInfo, UserRaycastRootInput } from '../src/user-raycast-contract.ts'
import { createUserRaycastLauncherSearch, USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_SEARCH_SOURCE } from '../src/user-raycast-launcher-search.ts'

class MemoryIpc {
  readonly handlers = new Map<string, (...args: any[]) => unknown>()
  handle(channel: string, handler: (...args: any[]) => unknown): void { this.handlers.set(channel, handler) }
  removeHandler(channel: string): void { this.handlers.delete(channel) }
}

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-command-transport-'))
  const catalogRoot = join(root, 'catalog'), legacyRoot = join(root, 'legacy'), source = join(root, 'source'), marker = join(root, 'executed')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const commandFile = `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'executed')`
  const manifest = { name: 'transport-extension', author: 'Transport Owner', title: 'Transport Fixture', commands: [{ name: 'run', mode: 'view', arguments: [{ name: 'query', type: 'text', placeholder: 'Query', required: true }] }] }
  const make = () => {
    mkdirSync(source, { recursive: true })
    writeFileSync(join(source, 'package.json'), JSON.stringify(manifest))
    writeFileSync(join(source, 'run.js'), commandFile)
  }
  make()
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  return { root, catalog, source, marker, make }
}

function item(argument = 'opaque extension target'): LauncherInternalResultItem {
  return {
    commandInput: 'command', description: 'Transport Fixture', id: 'user-raycast:legacy:run', name: 'Run', sourceExtension: USER_RAYCAST_SEARCH_SOURCE,
    defaultAction: { acceptsCommandInput: true, argument, description: 'Open Command', handlerKey: USER_RAYCAST_SEARCH_HANDLER },
  }
}

function info(): UserRaycastRootCommandInfo {
  return { installationId: 'legacy', fallback: false, launch: { digest: 'a'.repeat(64), command: 'run', title: 'Run', arguments: [] } }
}

function harness(owner: LauncherActionOwner, commandInfo: (input: { actionId: string; owner: LauncherActionOwner; resultSetId: string }) => UserRaycastRootCommandInfo,
  execute: (record: LauncherActionRecord, input?: UserRaycastRootInput) => Promise<void | LauncherActionExecutionResult>, options: { now?: () => number } = {}) {
  const ipc = new MemoryIpc(), event = { sender: {} }
  let activeOwner = owner
  const actions = new LauncherActionStore({ execute, ...(options.now ? { now: options.now } : {}) })
  const dispose = registerLauncherIpcHandlers({
    actions, guard: { assert: () => activeOwner }, ipcMain: ipc,
    search: async () => ({ after: [], before: [], sections: [], status: { indexedItemCount: 0, rescanStatus: 'idle' } }),
    commandInfo: input => commandInfo(input),
  })
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, input) => {
    const handler = ipc.handlers.get(channel)
    if (!handler) throw new Error(`No handler: ${channel}`)
    return handler(event, input)
  } })
  return { ipc, actions, bridge, event, dispose, setOwner: (next: LauncherActionOwner) => { activeOwner = next } }
}

test('command details and bounded inputs cross preload and IPC using one live action lease', async t => {
  const f = fixture(t), staged = await f.catalog.prepare(f.source, 'run'), approved = await f.catalog.approve(staged.digest)
  approved.install.enable()
  const search = createUserRaycastLauncherSearch(() => f.catalog), indexed = await search.loadIndexedItems()
  const owner = { role: 'launcher' as const, webContentsId: 41 }
  let executed: unknown
  const h = harness(owner, input => search.inspect(h.actions.inspect(input)), async (_record, commandInput) => { executed = commandInput })
  t.after(h.dispose)
  const published = h.actions.publish({ items: indexed, owner }), row = published.items.find(value => value.id === `user-raycast:${approved.id}:run`)!
  assert.equal(row.commandInput, 'command')
  assert.equal('acceptsCommandInput' in row.defaultAction, false)
  assert.deepEqual(await h.bridge.commandInfo(row.defaultAction.actionId, published.resultSetId), {
    installationId: approved.id,
    launch: { digest: staged.digest, command: 'run', title: 'run', arguments: [{ name: 'query', type: 'text', placeholder: 'Query', required: true }] },
    fallback: false,
  })
  const input = { arguments: { query: 'TockTeam' } }
  Object.freeze(input.arguments); Object.freeze(input)
  assert.deepEqual(await h.bridge.invokeAction(row.defaultAction.actionId, input), { ok: true })
  assert.deepEqual(executed, input)
  assert.equal(existsSync(f.marker), false, 'Catalog metadata and transport must not import installed code')
  await assert.rejects(h.bridge.commandInfo(row.defaultAction.actionId, published.resultSetId), /operation failed|unknown|consumed/i)
  await assert.rejects(h.bridge.invokeAction(row.defaultAction.actionId, input), /unknown|consumed|operation failed/i)
})

test('command details reject foreign owners, replaced result sets, and expired leases', async t => {
  let now = 100
  const owner = { role: 'launcher' as const, webContentsId: 4 }
  const h = harness(owner, input => { h.actions.inspect(input); return info() }, async () => {}, { now: () => now })
  t.after(h.dispose)
  const first = h.actions.publish({ items: [item()], owner }), actionId = first.items[0]!.defaultAction.actionId
  const original = h.bridge.commandInfo.bind(h.bridge)
  h.setOwner({ role: 'launcher', webContentsId: 5 })
  await assert.rejects(original(actionId, first.resultSetId), /operation failed/i)
  h.setOwner(owner)
  const replacement = h.actions.publish({ items: [item()], owner })
  await assert.rejects(original(actionId, first.resultSetId), /operation failed|replaced|result set/i)
  const secondId = replacement.items[0]!.defaultAction.actionId
  now += 31_000
  await assert.rejects(original(secondId, replacement.resultSetId), /operation failed|expired/i)
})

test('preload rejects malformed command input before transport and ordinary invocation omits it', async t => {
  const owner = { role: 'launcher' as const, webContentsId: 10 }
  let invocations = 0, received: unknown
  const h = harness(owner, input => { h.actions.inspect(input); return info() }, async (_record, input) => { received = input })
  t.after(h.dispose)
  const published = h.actions.publish({ items: [item()], owner }), actionId = published.items[0]!.defaultAction.actionId
  const invoke = h.bridge.invokeAction as (...args: unknown[]) => Promise<unknown>
  const getterInput = Object.defineProperty({}, 'arguments', { enumerable: true, get: () => { invocations += 1; return {} } })
  const invalid = [
    { arguments: { query: 'x' }, extra: true },
    Object.assign(Object.create({ inherited: true }), { arguments: { query: 'x' } }),
    getterInput,
    { arguments: { a1: '1', a2: '2', a3: '3', a4: '4' } },
    { arguments: { query: 'x'.repeat(16_385) } },
    { arguments: { a1: 'x'.repeat(16_384), a2: 'x'.repeat(16_384), a3: 'x'.repeat(16_384) }, fallbackText: 'x'.repeat(16_384) },
  ]
  for (const value of invalid) await assert.rejects(invoke(actionId, value), /command input|inputs|action/i)
  assert.equal(invocations, 0, 'Accessors in untrusted input must not run')
  assert.equal(received, undefined)
  await h.bridge.invokeAction(actionId)
  assert.equal(received, undefined)
})

test('commandInfo IPC rejects extra arguments and malformed descriptors without exposing targets', async t => {
  const owner = { role: 'launcher' as const, webContentsId: 11 }
  const h = harness(owner, input => { h.actions.inspect(input); return info() }, async () => {})
  t.after(h.dispose)
  const published = h.actions.publish({ items: [item()], owner }), actionId = published.items[0]!.defaultAction.actionId
  const handler = h.ipc.handlers.get(LAUNCHER_IPC_CHANNELS.commandInfo)!
  assert.throws(() => handler(h.event, { actionId, resultSetId: published.resultSetId }, 'extra'), /arguments/i)
  const path = '/private/user/secret'
  let failure: unknown
  try { handler(h.event, { actionId, resultSetId: published.resultSetId, path }) } catch (error) { failure = error }
  assert.ok(failure instanceof Error)
  assert.equal(failure.message.includes(path), false)
  let getters = 0
  const accessor = Object.defineProperties({}, {
    actionId: { enumerable: true, get: () => { getters++; return actionId } },
    resultSetId: { enumerable: true, value: published.resultSetId },
  })
  assert.throws(() => handler(h.event, accessor), /invalid|operation/i)
  assert.equal(getters, 0)
})
