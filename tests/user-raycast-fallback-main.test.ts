import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error First-party production binding helper.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { LauncherActionStore, launcherActionCompletion } from '../src/launcher-actions.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { createUserRaycastLauncherSearch, USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_FALLBACK_HANDLER } from '../src/user-raycast-launcher-search.ts'
import { USER_RAYCAST_SHORTCUT_HANDLER } from '../src/launcher-command-shortcut-intents.ts'
import type { LauncherCommandFallback } from '../src/launcher-command-fallbacks.ts'

async function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-fallback-main-')), source = join(root, 'source'), marker = join(root, 'imported')
  t.after(() => rmSync(root, { recursive: true, force: true })); mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'main-fallback-fixture', title: 'Main Fallback', commands: [{ name: 'run', mode: 'view', arguments: [{ name: 'query', type: 'text' }] }] }))
  writeFileSync(join(source, 'run.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'Never Import Discovery')`)
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const staged = await catalog.prepare(source, 'run'), installed = await catalog.approve(staged.digest); installed.install.enable()
  let saved: readonly LauncherCommandFallback[] = []
  const provider = createUserRaycastLauncherSearch(() => catalog, { readFallbacks: () => saved, writeFallbacks: next => { saved = next } })
  const calls: unknown[][] = [], owner = { role: 'launcher' as const, webContentsId: 61 }
  const execute = runInNewContext(ts.transpileModule(`(${rootSearchMainBindings('execute')})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText,
    { USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_FALLBACK_HANDLER, USER_RAYCAST_SHORTCUT_HANDLER, launcherActionCompletion, userRaycastSearch: provider,
      userRaycast: { startInstalledCommand: async (...args: unknown[]) => { calls.push(args) } }, userRaycastSelection: { busy: false }, userRaycastSourceBusy: false, quitting: false, restoreUserRaycastMenus() {}, assertDesktopPresentationAllowed() {} })
  const actions = new LauncherActionStore({ execute })
  const choose = async () => {
    const row = (await provider.loadIndexedItems())[0]!, published = actions.publish({ items: [row], owner })
    await actions.invoke({ actionId: published.items[0]!.additionalActions![0]!.actionId, owner })
  }
  return { provider, installed, calls, actions, owner, marker, choose, saved: () => saved }
}

test('production Main forwards a chosen fallback with exact transient query and arguments', async t => {
  const f = await fixture(t)
  // Configure through the real provider to isolate launch behavior before testing the Main setting route below.
  const normal = (await f.provider.loadIndexedItems())[0]!, add = normal.additionalActions![0]!
  await f.provider.executeAction({ ...add, actionId: 'launcher-action:add', expiresAt: Date.now() + 10000, owner: f.owner, sourceExtension: normal.sourceExtension, resultSetId: 'launcher-results:1', hideWindowAfterInvocation: false, requiresConfirmation: false })
  const row = (await f.provider.searchFallbacks('  Original 李 🙂  '))[0]!, published = f.actions.publish({ items: [row], owner: f.owner })
  const id = published.items[0]!.defaultAction.actionId
  assert.equal(f.provider.inspect(f.actions.inspect({ actionId: id, resultSetId: published.resultSetId, owner: f.owner })).fallback, true)
  const input = { arguments: { query: 'Separate Argument' }, fallbackText: '  Original 李 🙂  ' }
  await f.actions.invoke({ owner: f.owner, actionId: id, commandInput: input })
  assert.equal(f.calls.length, 1)
  assert.deepEqual(f.calls[0]![0], f.owner); assert.equal(f.calls[0]![2], 'run')
  assert.deepEqual(f.calls[0]![3], input); assert.equal(f.calls[0]![4], f.installed.install.status().digest)
  assert.equal(JSON.stringify(f.saved()).includes('Original'), false); assert.equal(existsSync(f.marker), false)
})

test('Main applies an explicit fallback choice without launching and rejects missing or stale fallback input', async t => {
  const f = await fixture(t)
  await f.choose(); assert.equal(f.saved().length, 1); assert.equal(f.calls.length, 0)
  for (const input of [undefined, { arguments: {} }, { arguments: {}, fallbackText: '  ' }, { arguments: {}, fallbackText: 'x'.repeat(513) }]) {
    const row = (await f.provider.searchFallbacks('Query'))[0]!, published = f.actions.publish({ items: [row], owner: f.owner })
    await assert.rejects(f.actions.invoke({ owner: f.owner, actionId: published.items[0]!.defaultAction.actionId, ...(input ? { commandInput: input } : {}) }), /fallback|query|search text/i)
  }
  const row = (await f.provider.searchFallbacks('Query'))[0]!, published = f.actions.publish({ items: [row], owner: f.owner })
  const removal = published.items[0]!.additionalActions!.find(action => action.description === 'Remove From Fallbacks')!
  await f.actions.invoke({ owner: f.owner, actionId: removal.actionId })
  await assert.rejects(f.actions.invoke({ owner: f.owner, actionId: published.items[0]!.defaultAction.actionId, commandInput: { arguments: {}, fallbackText: 'Query' } }), /fallback|changed|unavailable/i)
  assert.equal(f.calls.length, 0); assert.deepEqual(f.saved(), []); assert.equal(existsSync(f.marker), false)
})
