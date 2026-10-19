import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LauncherActionStore, type LauncherInternalResultItem } from '../src/launcher-actions.ts'
import { parseLauncherSearchResponse } from '../src/launcher-contract.ts'
import { snapshotUserRaycastRefreshStatus } from '../src/user-raycast-contract.ts'

const refresh = { state: 'off' as const }
const owner = { role: 'launcher' as const, webContentsId: 19 }
const item = {
  defaultAction: { argument: 'open', description: 'Open Fixture', handlerKey: 'open-fixture' },
  description: 'A safe fixture result', id: 'fixture', name: 'Fixture', sourceExtension: 'Fixture',
  backgroundRefresh: refresh,
}
const response = (backgroundRefresh: unknown) => {
  const row = { defaultAction: { actionId: 'launcher-action:fixture', description: 'Open Fixture' }, description: 'A safe fixture result', id: 'fixture', name: 'Fixture', sourceExtension: 'Fixture', backgroundRefresh }
  return { after: [row], before: [], resultSetId: 'launcher-results:1', sections: [{ id: 'results', items: [row] }], status: { indexedItemCount: 0, rescanStatus: 'idle' } }
}

test('root refresh status survives Host publication and the search response boundary as inert data', () => {
  const store = new LauncherActionStore({ execute: async () => undefined })
  const published = store.publish({ items: [item], owner })
  assert.deepEqual(published.items[0]?.backgroundRefresh, refresh)
  assert.equal(Object.isFrozen(published.items[0]?.backgroundRefresh), true)

  const parsed = parseLauncherSearchResponse(response(refresh))
  assert.deepEqual(parsed.after[0]?.backgroundRefresh, refresh)
})

test('refresh status snapshots only exact bounded data and leaves caller values untouched', () => {
  for (const value of [
    { state: 'on' }, { state: 'off', error: 'Previous refresh failed.' }, { state: 'unavailable', error: 'Refresh status is unavailable.' },
  ]) {
    const input = { ...value }, snapshot = snapshotUserRaycastRefreshStatus(input)
    assert.deepEqual(snapshot, input)
    assert.notEqual(snapshot, input)
    assert.equal(Object.isFrozen(snapshot), true)
  }
  assert.deepEqual(snapshotUserRaycastRefreshStatus({ state: 'off', error: 'é'.repeat(256) }), { state: 'off', error: 'é'.repeat(256) })
  for (const value of [
    undefined, null, [], 'off', { state: 'unknown' }, { state: 'unavailable' }, { state: 'on', error: undefined }, { state: 'on', error: '' },
    { state: 'on', error: 'é'.repeat(257) }, { state: 'off', error: '\ud800' },
    { state: 'on', path: '/private/profile' }, Object.assign(Object.create({ private: true }), { state: 'on' }),
    Object.defineProperty({ state: 'on' }, 'error', { enumerable: true, get() { throw Error('error getter must stay inert') } }),
    Object.defineProperty({ state: 'on' }, Symbol('private'), { value: 'secret' }),
  ]) assert.equal(snapshotUserRaycastRefreshStatus(value), undefined)
})

test('publication rejects an own invalid status and parser refuses malformed root refresh metadata', () => {
  const store = new LauncherActionStore({ execute: async () => undefined })
  for (const status of [undefined, { state: 'unknown' }, { state: 'unavailable' }, { state: 'on', secret: true }]) {
    assert.throws(() => store.publish({ items: [{ ...item, backgroundRefresh: status } as unknown as LauncherInternalResultItem], owner }), /refresh status/i)
  }
  let getterRuns = 0
  const accessor = { ...item }
  Object.defineProperty(accessor, 'backgroundRefresh', { enumerable: true, get() { getterRuns++; throw Error('must not execute') } })
  assert.throws(() => store.publish({ items: [accessor], owner }), /refresh status/i)
  assert.equal(getterRuns, 0)

  for (const invalid of [{ state: 'unavailable' }, { state: 'off', error: '' }, { state: 'off', secret: true }]) {
    assert.throws(() => parseLauncherSearchResponse(response(invalid)), /search result item/i)
  }
  assert.throws(() => parseLauncherSearchResponse(response(undefined)), /search result item/i)
})
