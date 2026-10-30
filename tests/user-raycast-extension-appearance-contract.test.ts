import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  USER_RAYCAST_EXTENSION_APPEARANCE_IPC,
  snapshotUserRaycastExtensionAppearanceUpdate,
} from '../src/user-raycast-extension-appearance-contract.ts'

const id = 'a'.repeat(64), digest = 'b'.repeat(64)

test('appearance update snapshots both current and prior choices, including null', () => {
  assert.equal(USER_RAYCAST_EXTENSION_APPEARANCE_IPC, 'user-raycast:extension-appearance')
  const input = { id, digest, appearance: { symbol: 'folder.fill', tint: 'blue' }, previousAppearance: { symbol: 'star', tint: 'amber' } }
  const result = snapshotUserRaycastExtensionAppearanceUpdate(input)
  assert.deepEqual(result, input)
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result?.appearance) && Object.isFrozen(result?.previousAppearance))
  input.appearance.symbol = 'trash'
  input.previousAppearance.tint = 'red'
  assert.equal(result?.appearance?.symbol, 'folder.fill')
  assert.equal(result?.previousAppearance?.tint, 'amber')
  assert.deepEqual(snapshotUserRaycastExtensionAppearanceUpdate({ id: 'legacy', digest, appearance: null, previousAppearance: null }), {
    id: 'legacy', digest, appearance: null, previousAppearance: null,
  })
})

test('appearance request accepts future OS symbol names without consulting local availability', () => {
  const result = snapshotUserRaycastExtensionAppearanceUpdate({
    id: 'legacy', digest, appearance: { symbol: 'future.symbol.name', tint: 'mint' }, previousAppearance: null,
  })
  assert.equal(result?.appearance?.symbol, 'future.symbol.name')
})

test('appearance update rejects malformed selectors, nested choices, extra fields, accessors and hostile traps', () => {
  const valid = { id, digest, appearance: { symbol: 'folder', tint: 'blue' }, previousAppearance: null }
  for (const value of [
    { ...valid, id: 'Legacy' }, { ...valid, digest: 'A'.repeat(64) }, { ...valid, digest: '' },
    { ...valid, extra: true }, { ...valid, appearance: { symbol: 'Folder', tint: 'blue' } },
    { ...valid, appearance: { symbol: 'folder', tint: '#2563eb' } }, { ...valid, appearance: { symbol: 'folder', tint: 'unknown' } },
    { ...valid, appearance: { symbol: 'folder', tint: 'blue', extra: 1 } }, { ...valid, previousAppearance: false },
  ]) assert.equal(snapshotUserRaycastExtensionAppearanceUpdate(value), undefined)
  let reads = 0
  const getter = Object.defineProperty({ id, digest, appearance: null, previousAppearance: null }, 'id', { enumerable: true, get() { reads++; return id } })
  assert.equal(snapshotUserRaycastExtensionAppearanceUpdate(getter), undefined)
  assert.equal(reads, 0)
  let nestedReads = 0
  const nestedGetter = Object.defineProperty({ symbol: 'folder', tint: 'blue' }, 'symbol', { enumerable: true, get() { nestedReads++; return 'folder' } })
  assert.equal(snapshotUserRaycastExtensionAppearanceUpdate({ ...valid, appearance: nestedGetter }), undefined)
  assert.equal(nestedReads, 0)
  assert.deepEqual(snapshotUserRaycastExtensionAppearanceUpdate(Object.assign(Object.create(null), { id: 'legacy', digest, appearance: null, previousAppearance: null })), {
    id: 'legacy', digest, appearance: null, previousAppearance: null,
  })
  assert.equal(snapshotUserRaycastExtensionAppearanceUpdate({ ...valid, [Symbol('extra')]: 1 }), undefined)
  assert.equal(snapshotUserRaycastExtensionAppearanceUpdate(Object.assign(Object.create({ inherited: true }), valid)), undefined)
  assert.equal(snapshotUserRaycastExtensionAppearanceUpdate(new Proxy({}, { ownKeys() { throw Error('private') } })), undefined)
  assert.equal(snapshotUserRaycastExtensionAppearanceUpdate({ ...valid, appearance: new Proxy({}, { getPrototypeOf() { throw Error('private') } }) }), undefined)
})
