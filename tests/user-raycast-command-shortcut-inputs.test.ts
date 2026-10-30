import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { createUserRaycastLauncherSearch } from '../src/user-raycast-launcher-search.ts'
import { LauncherActionStore, launcherActionCompletion } from '../src/launcher-actions.ts'
import { createLauncherCoreSearch } from '../src/launcher-core-search.ts'
import { registerLauncherIpcHandlers } from '../src/launcher-ipc.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { createLauncherCommandInputs } from '../src/launcher-command-inputs.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const tick = () => new Promise<void>(resolve => setImmediate(resolve))

async function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-shortcut-inputs-')), marker = join(root, 'executed')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const source = mkdtempSync(join(root, 'source-'))
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'shortcut-inputs', title: 'Shortcut Inputs', author: 'First Party', commands: [{ name: 'search', title: 'Search Notes', mode: 'view', arguments: [
    { name: 'query', type: 'text', required: true },
    { name: 'style', type: 'dropdown', required: true, data: [{ title: 'Brief', value: 'brief' }, { title: 'Full', value: 'full' }] },
    { name: 'token', type: 'password', required: false },
  ] }] }))
  writeFileSync(join(source, 'search.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'not authorized by target preparation')`)
  const prepared = await catalog.prepare(source, 'search'), installed = await catalog.approve(prepared.digest)
  installed.install.enable()
  const provider = createUserRaycastLauncherSearch(() => catalog)
  const choice = { installationId: installed.id, command: 'search', accelerator: 'Command+Alt+S' }
  return { root, marker, catalog, installed, provider, choice }
}

test('an explicit shortcut prepares the fresh command row and inputs without selecting or importing it', async t => {
  const f = await fixture(t), selected = f.catalog.selected().id
  const item = await f.provider.shortcutRow(f.choice, () => true)
  assert.equal(item.id, `user-raycast:${f.installed.id}:search`)
  assert.equal(item.name, 'Search Notes')
  assert.equal(item.commandInput, 'command')
  assert.equal(item.defaultAction.acceptsCommandInput, true)
  assert.deepEqual(JSON.parse(item.defaultAction.argument), { installationId: f.installed.id, command: 'search', digest: f.installed.install.status().digest })
  assert.equal(f.catalog.selected().id, selected)
  assert.equal(existsSync(f.marker), false)
})

test('shortcut preparation returns one coherent immutable target and input definition snapshot', async t => {
  const f = await fixture(t), prepared = await f.provider.prepareShortcut(f.choice, () => true)
  assert.equal(prepared.mode, 'view')
  assert.equal(prepared.info.installationId, f.choice.installationId)
  assert.equal(prepared.info.launch.command, f.choice.command)
  assert.equal(prepared.info.fallback, false)
  assert.deepEqual(JSON.parse(prepared.item.defaultAction.argument), { installationId: prepared.info.installationId, command: prepared.info.launch.command, digest: prepared.info.launch.digest })
  assert.equal(prepared.info.launch.arguments.length, 3)
  assert.ok(Object.isFrozen(prepared) && Object.isFrozen(prepared.info) && Object.isFrozen(prepared.info.launch.arguments))
  assert.equal(existsSync(f.marker), false)
})

test('a hidden shortcut target uses opaque actions and the existing required, dropdown and password input path', async t => {
  const f = await fixture(t), otherSource = mkdtempSync(join(f.root, 'other-source-'))
  writeFileSync(join(otherSource, 'package.json'), JSON.stringify({ name: 'other-management', title: 'Other Management', commands: [{ name: 'other', mode: 'view' }] }))
  writeFileSync(join(otherSource, 'other.js'), 'exports.default = function NeverImported() {}')
  const otherPrepared = await f.catalog.prepare(otherSource, 'other'), other = await f.catalog.approve(otherPrepared.digest)
  await f.catalog.select(other.id, otherPrepared.digest)
  const core = createLauncherCoreSearch({ initialInstalledCommandsVisible: false, initialExcludedItemIds: [`user-raycast:${f.installed.id}:search`], loadIndexedItems: () => f.provider.loadIndexedItems() })
  t.after(async () => await core.close())
  const hidden = await core.search('', { fuzziness: 0, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' })
  assert.deepEqual([...hidden.before, ...hidden.after], [])

  const owner = { role: 'launcher' as const, webContentsId: 41 }, admitted: unknown[] = []
  let nextId = 0
  const actions = new LauncherActionStore({ createId: () => `shortcut-input-${++nextId}`, execute: async (record, input) => {
    const target = f.provider.resolve(record)
    const prepared = target.install.prepareCommandLaunch(target.command, input, target.digest)
    admitted.push(prepared.launch.arguments)
    return launcherActionCompletion(true)
  } })
  const handlers = new Map<string, (...args: any[]) => any>()
  const registration = registerLauncherIpcHandlers({
    actions, guard: { assert: () => owner },
    ipcMain: { handle: (name, handler) => { handlers.set(name, handler) }, removeHandler: name => { handlers.delete(name) } },
    search: (term, options) => core.search(term, options), commandInfo: input => f.provider.inspect(actions.inspect(input)),
  })
  t.after(() => registration())
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, input) => await handlers.get(channel)!({ sender: {} }, input) })
  const dom = new JSDOM('<!doctype html><body><input aria-label="Search"></body>', { pretendToBeVisual: true })
  const document = dom.window.document as Document
  const inputs = createLauncherCommandInputs({ document, search: document.querySelector('input')!, bridge, submit: () => {} })
  document.body.append(inputs.element)
  t.after(() => { inputs.dispose(); dom.window.close() })
  registration.supersedeSearch(owner)
  const item = await f.provider.shortcutRow(f.choice, () => true), frame = actions.publish({ owner, items: [item] })
  const actionId = frame.items[0]!.defaultAction.actionId
  inputs.select(frame.items[0], frame.resultSetId)
  assert.equal(inputs.collect(actionId), false)
  await tick()
  assert.equal(inputs.collect(actionId), false, 'the required text argument needs an explicit value')
  const query = document.querySelector<HTMLInputElement>('[name="query"]')!, style = document.querySelector<HTMLSelectElement>('[name="style"]')!, token = document.querySelector<HTMLInputElement>('[name="token"]')!
  query.value = 'shortcut fixture'; style.value = 'full'; token.value = 'fixture-only-password'
  const request = inputs.collect(actionId)
  assert.deepEqual(request, { arguments: { query: query.value, style: 'full', token: token.value } })
  assert.ok(request)
  assert.deepEqual(await bridge.invokeAction(actionId, request), { ok: true })
  assert.deepEqual(admitted, [request.arguments])
  inputs.succeeded()
  assert.equal(token.value, '')
  for (const invalid of [{ style: 'brief' }, { query: 'text', style: 'undeclared-value' }]) {
    const retry = actions.publish({ owner, items: [await f.provider.shortcutRow(f.choice, () => true)] })
    await assert.rejects(bridge.invokeAction(retry.items[0]!.defaultAction.actionId, { arguments: invalid }), /operation failed/i)
  }
  assert.equal(admitted.length, 1)
  assert.equal(f.catalog.selected().id, other.id)
  assert.equal(existsSync(f.marker), false, 'the chain prepares launch arguments and never imports extension code')
  assert.equal(Object.hasOwn(bridge, 'supersedeSearch'), false)
})
