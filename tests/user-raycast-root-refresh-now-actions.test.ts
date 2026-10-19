import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import type { LauncherActionRecord, LauncherInternalAction, LauncherInternalResultItem } from '../src/launcher-actions.ts'
import { LauncherActionStore } from '../src/launcher-actions.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { createUserRaycastLauncherSearch } from '../src/user-raycast-launcher-search.ts'

const REFRESH_NOW = 'user-raycast-refresh-now'
const ENABLE = 'user-raycast-enable-refresh', DISABLE = 'user-raycast-disable-refresh'
type Search = ReturnType<typeof createUserRaycastLauncherSearch>

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-root-refresh-now-actions-'))
  const identity = lstatSync(root), real = realpathSync(root)
  const source = join(root, 'source'), catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  mkdirSync(source, { mode: 0o700 })
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'refresh-now-actions', title: 'Refresh Now Actions', author: 'Fixture Author', version: '1.0.0', commands: [
    { name: 'daily', mode: 'no-view', title: 'Daily Summary', interval: '1m' },
    { name: 'required', mode: 'no-view', title: 'Saved Inputs', interval: '1m', arguments: [{ name: 'secret', type: 'password', required: true }] },
    { name: 'view', mode: 'view', interval: '1m' }, { name: 'bad', mode: 'no-view', interval: 'soon' },
  ] }))
  for (const command of ['daily', 'required', 'view', 'bad']) writeFileSync(join(source, `${command}.js`), '/* inert first-party command fixture */')
  t.diagnostic('Owned Refresh Now fixture: ' + JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino }))
  t.after(() => {
    const current = lstatSync(root)
    assert.equal(current.isSymbolicLink(), false); assert.equal(current.dev, identity.dev); assert.equal(current.ino, identity.ino); assert.equal(realpathSync(root), real)
    rmSync(root, { recursive: true, force: false }); assert.equal(existsSync(root), false)
    t.diagnostic('Removed Refresh Now fixture: ' + root)
  })
  return { root, source, catalog }
}

async function admit(f: ReturnType<typeof fixture>) {
  const candidate = await f.catalog.prepare(f.source, 'view'), installed = await f.catalog.approve(candidate.digest)
  installed.install.enable()
  return { id: installed.id, digest: candidate.digest, install: installed.install }
}

function searchFor(f: ReturnType<typeof fixture>, fallbackId?: string): Search {
  return createUserRaycastLauncherSearch(() => f.catalog, {
    readFallbacks: () => fallbackId ? [{ installationId: fallbackId, command: 'daily' }] : [],
    writeFallbacks: () => undefined,
  })
}

const action = (item: LauncherInternalResultItem, handler: string): LauncherInternalAction | undefined => [item.defaultAction, ...(item.additionalActions ?? [])].find(value => value.handlerKey === handler)
function recordFor(item: LauncherInternalResultItem, value: LauncherInternalAction): LauncherActionRecord {
  return { actionId: 'launcher-action:refresh-now', argument: value.argument, expiresAt: Date.now() + 60_000,
    handlerKey: value.handlerKey, hideWindowAfterInvocation: value.hideWindowAfterInvocation ?? false, isDefaultAction: false,
    owner: { role: 'launcher', webContentsId: 9 }, requiresConfirmation: value.requiresConfirmation ?? false,
    resultItemId: item.id, resultSetId: 'launcher-results:1', sourceExtension: item.sourceExtension }
}

test('eligible no-view root rows publish a Refresh Now action without changing the recurring choice', async t => {
  const f = fixture(t), installed = await admit(f), search = searchFor(f, installed.id)
  const rows = await search.loadIndexedItems(), daily = rows.find(item => item.id === `user-raycast:${installed.id}:daily`)!
  const refresh = action(daily, REFRESH_NOW)
  assert.ok(refresh, 'an eligible cold command offers Refresh Now')
  assert.equal(refresh.description, 'Refresh Now')
  assert.equal(refresh.preserveUserInput, true)
  assert.equal(refresh.hideWindowAfterInvocation, false)
  assert.equal(refresh.acceptsCommandInput, undefined)
  assert.deepEqual(JSON.parse(refresh.argument), { installationId: installed.id, digest: installed.digest, command: 'daily' })
  assert.equal(typeof search.isRefreshNowAction, 'function')
  assert.equal(installed.install.noViewRefresh('daily', installed.digest).record, undefined)

  assert.ok(action(daily, ENABLE)); assert.equal(action(daily, DISABLE), undefined)
  assert.equal(action(rows.find(item => item.id === `user-raycast:${installed.id}:required`)!, REFRESH_NOW), undefined, 'cold required-input commands wait for a manual run')
  assert.equal(action(rows.find(item => item.id === `user-raycast:${installed.id}:view`)!, REFRESH_NOW), undefined)
  assert.equal(action(rows.find(item => item.id === `user-raycast:${installed.id}:bad`)!, REFRESH_NOW), undefined)
  assert.ok(daily.additionalActions?.some(value => value.handlerKey === 'user-raycast-remove-fallback'))

  const secret = 'Private Password Fixture', context = 'Private Context Fixture', fallbackText = 'Private Fallback Fixture'
  installed.install.recordNoViewManualRun('required', installed.digest, { arguments: { secret }, launchContext: { private: context }, fallbackText }, 100_000)
  installed.install.setNoViewRefresh('daily', installed.digest, true)
  const refreshed = await search.loadIndexedItems(), on = refreshed.find(item => item.id === `user-raycast:${installed.id}:daily`)!, savedRequired = refreshed.find(item => item.id === `user-raycast:${installed.id}:required`)!
  assert.ok(action(on, REFRESH_NOW)); assert.ok(action(on, DISABLE)); assert.equal(action(on, ENABLE), undefined)
  assert.ok(action(savedRequired, REFRESH_NOW), 'saved required inputs make Refresh Now available')
  const fallbackRows = await search.searchFallbacks('Daily'), fallbackRow = fallbackRows.find(item => item.id === `user-raycast-fallback:${installed.id}:daily`)!
  assert.ok(action(fallbackRow, REFRESH_NOW)); assert.ok(action(fallbackRow, DISABLE))
  assert.ok(fallbackRow.additionalActions?.some(value => value.handlerKey === 'user-raycast-remove-fallback'))
  assert.doesNotMatch(JSON.stringify([...rows, ...refreshed, ...fallbackRows]), new RegExp(`${secret}|${context}|${fallbackText}`))

  const published = new LauncherActionStore({ execute: async () => undefined }).publish({ items: [on], owner: { role: 'launcher', webContentsId: 9 } })
  const publicNow = published.items[0]?.additionalActions?.find(value => value.description === 'Refresh Now')
  assert.ok(publicNow)
  assert.equal(publicNow.preserveUserInput, true); assert.equal(publicNow.hideWindowAfterInvocation, false)
  assert.equal(JSON.stringify(publicNow).includes(installed.id), false)
  assert.equal(JSON.stringify(publicNow).includes(action(on, REFRESH_NOW)!.argument), false)
  assert.equal(JSON.stringify(published).includes('handlerKey'), false)
})

test('Refresh Now resolver returns only the frozen exact target and keeps selection independent', async t => {
  const f = fixture(t), installed = await admit(f), otherSource = join(f.root, 'other-source')
  mkdirSync(otherSource, { mode: 0o700 })
  writeFileSync(join(otherSource, 'package.json'), JSON.stringify({ name: 'other-refresh-now', title: 'Other Refresh', author: 'Other Fixture', version: '1', commands: [{ name: 'daily', mode: 'no-view', interval: '1m' }] }))
  writeFileSync(join(otherSource, 'daily.js'), '/* inert other command */')
  const otherCandidate = await f.catalog.prepare(otherSource, 'daily'), other = await f.catalog.approve(otherCandidate.digest)
  other.install.enable(); await f.catalog.select(other.id, otherCandidate.digest)
  const search = searchFor(f, installed.id), rows = await search.loadIndexedItems(), item = rows.find(value => value.id === `user-raycast:${installed.id}:daily`)!
  const value = action(item, REFRESH_NOW)
  assert.ok(value)
  const record = recordFor(item, value), resolved = search.resolveRefreshNow(record)
  assert.equal(search.isRefreshNowAction(record), true)
  assert.deepEqual(resolved, { install: installed.install, installationId: installed.id, digest: installed.digest, command: 'daily' })
  assert.equal(Object.isFrozen(resolved), true)
  assert.deepEqual(Reflect.ownKeys(resolved).sort(), ['command', 'digest', 'install', 'installationId'])
  assert.equal(Object.hasOwn(resolved, 'launch'), false)
  assert.equal(f.catalog.selected().id, other.id, 'resolving the action does not retarget the selected installation')

  for (const invalid of [
    { ...record, sourceExtension: 'Other Provider' }, { ...record, isDefaultAction: true },
    { ...record, acceptsCommandInput: true as const }, { ...record, handlerKey: 'user-raycast-command' },
    { ...record, argument: JSON.stringify({ installationId: installed.id, digest: installed.digest, command: 'daily', path: '/private/install' }) },
  ]) {
    assert.equal(search.isRefreshNowAction(invalid), false)
    assert.throws(() => search.resolveRefreshNow(invalid), /refresh|action|installation|command/i)
  }
})

test('Refresh Now rechecks current install and required inputs and is absent when state is unavailable', async t => {
  {
    const f = fixture(t), installed = await admit(f), search = searchFor(f), rows = await search.loadIndexedItems()
    const item = rows.find(value => value.id.endsWith(`:${installed.id}:daily`))!, value = action(item, REFRESH_NOW)
    assert.ok(value); const stale = recordFor(item, value)
    installed.install.disable()
    assert.throws(() => search.resolveRefreshNow(stale), /disabled|unavailable|installed|refresh/i)
  }
  {
    const f = fixture(t), installed = await admit(f), search = searchFor(f), rows = await search.loadIndexedItems()
    const item = rows.find(value => value.id.endsWith(`:${installed.id}:daily`))!, value = action(item, REFRESH_NOW)
    assert.ok(value); const stale = recordFor(item, value)
    writeFileSync(join(f.source, 'daily.js'), '/* changed inert bytes */')
    const update = await f.catalog.prepare(f.source, 'view'); await f.catalog.approve(update.digest)
    assert.throws(() => search.resolveRefreshNow(stale), /changed|digest|refresh|installation/i)
  }
  {
    const f = fixture(t), installed = await admit(f), search = searchFor(f), rows = await search.loadIndexedItems()
    const item = rows.find(value => value.id.endsWith(`:${installed.id}:daily`))!, value = action(item, REFRESH_NOW)
    assert.ok(value); const stale = recordFor(item, value)
    await f.catalog.remove(installed.id)
    assert.throws(() => search.resolveRefreshNow(stale), /unknown|changed|refresh|installation/i)
  }
  {
    const f = fixture(t), installed = await admit(f), search = searchFor(f), rows = await search.loadIndexedItems()
    const item = rows.find(value => value.id.endsWith(`:${installed.id}:required`))!
    assert.equal(action(item, REFRESH_NOW), undefined)
    installed.install.recordNoViewManualRun('required', installed.digest, { arguments: { secret: 'Private Password' } }, 100_000)
    const withInput = (await search.loadIndexedItems()).find(value => value.id.endsWith(`:${installed.id}:required`))!, value = action(withInput, REFRESH_NOW)
    assert.ok(value)
    const stale = recordFor(withInput, value)
    const statePath = installed.install.statePath('refresh-now-actions') + '.command-refresh.v1.json'
    writeFileSync(statePath, JSON.stringify({ version: 1, extensionId: 'refresh-now-actions', records: [] }))
    assert.throws(() => search.resolveRefreshNow(stale), /required|argument|refresh|saved|input/i)
  }
  {
    const f = fixture(t), installed = await admit(f), search = searchFor(f)
    installed.install.setNoViewRefresh('daily', installed.digest, true)
    const statePath = installed.install.statePath('refresh-now-actions') + '.command-refresh.v1.json'
    writeFileSync(statePath, '{invalid private state')
    const row = (await search.loadIndexedItems()).find(value => value.id.endsWith(`:${installed.id}:daily`))!
    assert.deepEqual(row.backgroundRefresh, { state: 'unavailable', error: 'Background refresh details could not be read. Review this installation.' })
    assert.equal(action(row, REFRESH_NOW), undefined)
    assert.equal(action(row, ENABLE), undefined); assert.equal(action(row, DISABLE), undefined)
  }
})
