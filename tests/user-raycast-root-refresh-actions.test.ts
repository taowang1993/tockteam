import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import type { LauncherActionRecord, LauncherInternalAction, LauncherInternalResultItem } from '../src/launcher-actions.ts'
import { LauncherActionStore } from '../src/launcher-actions.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { createUserRaycastLauncherSearch } from '../src/user-raycast-launcher-search.ts'

const ENABLE = 'user-raycast-enable-refresh', DISABLE = 'user-raycast-disable-refresh'
type Search = ReturnType<typeof createUserRaycastLauncherSearch>

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-root-refresh-actions-'))
  const identity = lstatSync(root), real = realpathSync(root)
  const source = join(root, 'source'), legacyRoot = join(root, 'legacy'), catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot })
  mkdirSync(source, { mode: 0o700 })
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'refresh-actions', title: 'Refresh Actions', author: 'Fixture Author', version: '1.0.0', commands: [
    { name: 'daily', mode: 'no-view', title: 'Daily Summary', interval: '1m' },
    { name: 'required', mode: 'no-view', title: 'Saved Inputs', interval: '1m', arguments: [{ name: 'secret', type: 'password', required: true }] },
    { name: 'view', mode: 'view', interval: '1m' }, { name: 'bad', mode: 'no-view', interval: 'soon' },
  ] }))
  for (const command of ['daily', 'required', 'view', 'bad']) writeFileSync(join(source, `${command}.js`), '/* inert first-party command fixture */')
  const dispose = () => {
    const current = lstatSync(root)
    assert.equal(current.isSymbolicLink(), false)
    assert.equal(current.dev, identity.dev); assert.equal(current.ino, identity.ino); assert.equal(realpathSync(root), real)
    rmSync(root, { recursive: true, force: false }); assert.equal(existsSync(root), false)
  }
  t.diagnostic('Owned root refresh action fixture: ' + JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino }))
  t.after(() => { dispose(); t.diagnostic('Removed root refresh action fixture: ' + root) })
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
  return {
    actionId: 'launcher-action:refresh-choice', argument: value.argument, expiresAt: Date.now() + 60_000,
    handlerKey: value.handlerKey, hideWindowAfterInvocation: value.hideWindowAfterInvocation ?? false,
    isDefaultAction: false, owner: { role: 'launcher', webContentsId: 9 }, requiresConfirmation: value.requiresConfirmation ?? false,
    resultItemId: item.id, resultSetId: 'launcher-results:1', sourceExtension: item.sourceExtension,
  }
}

test('eligible root and fallback rows expose state-correct refresh actions beside fallback settings', async t => {
  const f = fixture(t), installed = await admit(f), search = searchFor(f, installed.id)
  const rows = await search.loadIndexedItems(), row = (command: string) => rows.find(item => item.id === `user-raycast:${installed.id}:${command}`)!
  const daily = row('daily'), required = row('required')
  assert.ok(action(daily, ENABLE), 'an eligible cold no-view command offers Enable Background Refresh')
  assert.equal(action(daily, DISABLE), undefined)
  assert.equal(action(required, ENABLE), undefined, 'cold required-input commands cannot opt in before a manual run')
  assert.equal(action(required, DISABLE), undefined)
  assert.equal(action(row('view'), ENABLE), undefined); assert.equal(action(row('bad'), ENABLE), undefined)
  assert.ok(daily.additionalActions?.some(value => value.handlerKey === 'user-raycast-remove-fallback'), 'existing fallback action remains available')
  assert.deepEqual(JSON.parse(action(daily, ENABLE)!.argument), { installationId: installed.id, digest: installed.digest, command: 'daily' })

  const secret = 'Private Password Fixture', context = 'Private Context Fixture', fallback = 'Private Fallback Fixture'
  installed.install.recordNoViewManualRun('required', installed.digest, { arguments: { secret }, launchContext: { private: context }, fallbackText: fallback }, 100_000)
  installed.install.setNoViewRefresh('daily', installed.digest, true)
  const refreshed = await search.loadIndexedItems(), on = refreshed.find(item => item.id.endsWith(`:${installed.id}:daily`))!, saved = refreshed.find(item => item.id.endsWith(`:${installed.id}:required`))!
  assert.equal(action(on, ENABLE), undefined); assert.ok(action(on, DISABLE))
  assert.equal(action(saved, ENABLE), undefined); assert.ok(action(saved, DISABLE))
  const fallbackRows = await search.searchFallbacks('Daily')
  const fallbackRow = fallbackRows.find(item => item.id === `user-raycast-fallback:${installed.id}:daily`)!
  assert.equal(action(fallbackRow, ENABLE), undefined); assert.ok(action(fallbackRow, DISABLE))
  assert.ok(fallbackRow.additionalActions?.some(value => value.handlerKey === 'user-raycast-remove-fallback'))
  assert.doesNotMatch(JSON.stringify([...rows, ...refreshed, ...fallbackRows]), new RegExp(`${secret}|${context}|${fallback}`))

  const published = new LauncherActionStore({ execute: async () => undefined }).publish({ items: [on], owner: { role: 'launcher', webContentsId: 9 } })
  assert.deepEqual(published.items[0]?.additionalActions?.map(value => value.description).filter(value => /Background Refresh/.test(value)).sort(), ['Disable Background Refresh'])
  assert.equal(JSON.stringify(published).includes(action(on, DISABLE)!.argument), false)
  assert.equal(JSON.stringify(published).includes('handlerKey'), false)
})

test('refresh resolver pins exact action intent and exact installation across selection changes', async t => {
  const f = fixture(t), installed = await admit(f), otherSource = join(f.root, 'other-source')
  mkdirSync(otherSource, { mode: 0o700 })
  writeFileSync(join(otherSource, 'package.json'), JSON.stringify({ name: 'other-refresh-actions', title: 'Other Refresh', author: 'Other Fixture', version: '1', commands: [{ name: 'daily', mode: 'no-view', interval: '1m' }] }))
  writeFileSync(join(otherSource, 'daily.js'), '/* inert other command */')
  const otherCandidate = await f.catalog.prepare(otherSource, 'daily'), other = await f.catalog.approve(otherCandidate.digest)
  other.install.enable(); other.install.setNoViewRefresh('daily', otherCandidate.digest, true)
  await f.catalog.select(other.id, otherCandidate.digest)
  const search = searchFor(f, installed.id), rootRows = await search.loadIndexedItems(), first = rootRows.find(item => item.id === `user-raycast:${installed.id}:daily`)!
  const enable = action(first, ENABLE)
  assert.ok(enable, 'eligible cold command exposes an Enable Background Refresh action')
  const valid = recordFor(first, enable)
  assert.equal(search.isRefreshAction(valid), true)
  assert.deepEqual(search.resolveRefresh(valid), { install: installed.install, installationId: installed.id, digest: installed.digest, command: 'daily', enabled: true })
  assert.deepEqual(JSON.parse(enable.argument), { installationId: installed.id, digest: installed.digest, command: 'daily' })
  assert.equal(f.catalog.selected().id, other.id, 'resolving another installation does not retarget selection')

  for (const invalid of [
    { ...valid, sourceExtension: 'Other Provider' }, { ...valid, isDefaultAction: true },
    { ...valid, acceptsCommandInput: true as const }, { ...valid, handlerKey: 'user-raycast-command' },
    { ...valid, argument: JSON.stringify({ installationId: installed.id, digest: installed.digest, command: 'daily', path: '/private/install' }) },
  ]) {
    assert.equal(search.isRefreshAction(invalid), false)
    assert.throws(() => search.resolveRefresh(invalid), /refresh|action|installation|command/i)
  }
  installed.install.setNoViewRefresh('daily', installed.digest, true)
  assert.throws(() => search.resolveRefresh(valid), /changed|enabled|choice|state|action/i, 'an Enable intent cannot apply after the command became On')
})

test('unavailable, disabled, updated, removed, and ineligible targets cannot resolve stale refresh actions', async t => {
  {
    const f = fixture(t), installed = await admit(f), search = searchFor(f), rows = await search.loadIndexedItems()
    const row = rows.find(item => item.id.endsWith(`:${installed.id}:daily`))!, enable = action(row, ENABLE)
    assert.ok(enable, 'eligible cold command exposes an Enable Background Refresh action')
    const stale = recordFor(row, enable)
    installed.install.setNoViewRefresh('daily', installed.digest, true)
    const statePath = installed.install.statePath('refresh-actions') + '.command-refresh.v1.json'
    writeFileSync(statePath, '{private invalid bytes')
    const unavailable = (await search.loadIndexedItems()).find(item => item.id.endsWith(`:${installed.id}:daily`))!
    assert.deepEqual(unavailable.backgroundRefresh, { state: 'unavailable', error: 'Background refresh details could not be read. Review this installation.' })
    assert.equal(action(unavailable, ENABLE), undefined); assert.equal(action(unavailable, DISABLE), undefined)
    assert.throws(() => search.resolveRefresh(stale), /refresh|state|changed|command/i)
  }
  {
    const f = fixture(t), installed = await admit(f), search = searchFor(f), rows = await search.loadIndexedItems()
    const row = rows.find(item => item.id.endsWith(`:${installed.id}:daily`))!, enable = action(row, ENABLE)
    assert.ok(enable, 'eligible cold command exposes an Enable Background Refresh action')
    const stale = recordFor(row, enable)
    installed.install.disable()
    assert.throws(() => search.resolveRefresh(stale), /disabled|refresh|installation|command/i)
  }
  {
    const f = fixture(t), installed = await admit(f), search = searchFor(f), rows = await search.loadIndexedItems()
    const row = rows.find(item => item.id.endsWith(`:${installed.id}:daily`))!, enable = action(row, ENABLE)
    assert.ok(enable, 'eligible cold command exposes an Enable Background Refresh action')
    const stale = recordFor(row, enable)
    writeFileSync(join(f.source, 'daily.js'), '/* updated inert command bytes */')
    const updatedCandidate = await f.catalog.prepare(f.source, 'view'), updated = await f.catalog.approve(updatedCandidate.digest)
    updated.install.enable()
    assert.throws(() => search.resolveRefresh(stale), /changed|digest|refresh|installation/i)
  }
  {
    const f = fixture(t), installed = await admit(f), search = searchFor(f), rows = await search.loadIndexedItems()
    const row = rows.find(item => item.id.endsWith(`:${installed.id}:daily`))!, enable = action(row, ENABLE)
    assert.ok(enable, 'eligible cold command exposes an Enable Background Refresh action')
    const stale = recordFor(row, enable)
    await f.catalog.remove(installed.id)
    assert.throws(() => search.resolveRefresh(stale), /unknown|changed|refresh|installation/i)
  }
  {
    const f = fixture(t), installed = await admit(f), search = searchFor(f), rows = await search.loadIndexedItems()
    const row = rows.find(item => item.id.endsWith(`:${installed.id}:daily`))!, actionValue = action(row, ENABLE)
    assert.ok(actionValue, 'eligible cold command exposes an Enable Background Refresh action')
    const viewTarget = { ...recordFor(row, actionValue), argument: JSON.stringify({ installationId: installed.id, digest: installed.digest, command: 'view' }) }
    const badIntervalTarget = { ...viewTarget, argument: JSON.stringify({ installationId: installed.id, digest: installed.digest, command: 'bad' }) }
    assert.throws(() => search.resolveRefresh(viewTarget), /eligible|refresh|command|available/i)
    assert.throws(() => search.resolveRefresh(badIntervalTarget), /eligible|refresh|command|available/i)
  }
})
