import assert from 'node:assert/strict'
import test from 'node:test'
import {
  snapshotUserRaycastBuildStorageListRequest,
  snapshotUserRaycastBuildStorageMeasureRequest,
  snapshotUserRaycastBuildStorageRemovalRequest,
  snapshotUserRaycastBuildStoragePage,
  snapshotUserRaycastBuildStorageMeasurements,
  snapshotUserRaycastBuildStorageRemoval,
  USER_RAYCAST_BUILD_STORAGE_IPC,
} from '../src/user-raycast-build-storage-contract.ts'

const id = (n: number) => n.toString(16).padStart(32, '0')

test('storage IPC and request snapshots expose only bounded browser DTOs', () => {
  assert.deepEqual(USER_RAYCAST_BUILD_STORAGE_IPC, {
    list: 'user-raycast:build-storage-list', measure: 'user-raycast:build-storage-measure', remove: 'user-raycast:build-storage-remove',
  })
  assert.ok(Object.isFrozen(USER_RAYCAST_BUILD_STORAGE_IPC))

  const listInput = { after: id(1) }
  const list = snapshotUserRaycastBuildStorageListRequest(listInput)!
  listInput.after = id(2)
  assert.deepEqual(list, { after: id(1) })
  assert.ok(Object.isFrozen(list))
  assert.deepEqual(snapshotUserRaycastBuildStorageListRequest({}), {})
  const nullList = Object.assign(Object.create(null), { after: id(1) })
  assert.deepEqual(snapshotUserRaycastBuildStorageListRequest(nullList), { after: id(1) })

  const ids = [id(1), id(2)]
  const measure = snapshotUserRaycastBuildStorageMeasureRequest({ ids })!
  ids[0] = id(3)
  assert.deepEqual(measure, { ids: [id(1), id(2)] })
  assert.ok(Object.isFrozen(measure) && Object.isFrozen(measure.ids))
  assert.deepEqual(snapshotUserRaycastBuildStorageRemovalRequest({ id: id(3) }), { id: id(3) })

  assert.ok(snapshotUserRaycastBuildStorageMeasureRequest({ ids: Array.from({ length: 32 }, (_, index) => id(index + 1)) }))
  for (const value of [null, [], { after: undefined }, { after: id(1), pid: 8 }, { path: '/tmp' }, { after: 'f'.repeat(32).toUpperCase() },
    { after: 'a'.repeat(31) }, { after: id(1), cursor: id(2) }]) assert.equal(snapshotUserRaycastBuildStorageListRequest(value), undefined)
  for (const value of [null, { ids: [] }, { ids: [id(1), id(1)] }, { ids: [id(1), 'A'.repeat(32)] },
    { ids: Array.from({ length: 33 }, (_, index) => id(index + 1)) }, { ids: [id(1)], path: '/tmp' }]) {
    assert.equal(snapshotUserRaycastBuildStorageMeasureRequest(value), undefined)
  }
  for (const value of [null, { id: id(1), path: '/tmp' }, { id: 'f'.repeat(32).toUpperCase() }, { id: 'f'.repeat(31) }]) {
    assert.equal(snapshotUserRaycastBuildStorageRemovalRequest(value), undefined)
  }
})

test('page snapshots validate status, cursor order, row fields, copy and deeply freeze', () => {
  const request = { after: id(2) }
  const input = {
    state: 'available', entries: [
      { id: id(3), state: 'known', title: 'Build', command: 'build_cmd-1', createdAt: 0, activity: 'active' },
      { id: id(4), state: 'unknown' },
    ], unknownEntries: 1, truncated: true,
  }
  const snapshot = snapshotUserRaycastBuildStoragePage(input, request)!
  input.entries[0]!.title = 'Changed'
  assert.equal(snapshot.entries[0]!.state, 'known')
  if (snapshot.entries[0]!.state === 'known') assert.equal(snapshot.entries[0]!.title, 'Build')
  assert.ok(Object.isFrozen(snapshot) && Object.isFrozen(snapshot.entries) && snapshot.entries.every(Object.isFrozen))
  assert.deepEqual(snapshot, { ...input, entries: [
    { id: id(3), state: 'known', title: 'Build', command: 'build_cmd-1', createdAt: 0, activity: 'active' }, { id: id(4), state: 'unknown' },
  ] })
  assert.ok(snapshotUserRaycastBuildStoragePage({ state: 'missing', entries: [], unknownEntries: 0, truncated: false }, {}))
  assert.ok(snapshotUserRaycastBuildStoragePage({ state: 'unavailable', entries: [], unknownEntries: 0, truncated: false }, {}))
  const full = Array.from({ length: 32 }, (_, index) => ({ id: id(index + 1), state: 'unknown' }))
  assert.ok(snapshotUserRaycastBuildStoragePage({ state: 'available', entries: full, unknownEntries: 0, truncated: false, next: id(32) }, {}))
  assert.equal(snapshotUserRaycastBuildStoragePage({ state: 'available', entries: [...full, { id: id(33), state: 'unknown' }], unknownEntries: 0, truncated: false }, {}), undefined)
  const nullPage = Object.assign(Object.create(null), { state: 'available', entries: [Object.assign(Object.create(null), { id: id(1), state: 'unknown' })], unknownEntries: 0, truncated: false })
  assert.ok(snapshotUserRaycastBuildStoragePage(nullPage, Object.create(null)))

  const base = { state: 'available', entries: [{ id: id(3), state: 'unknown' }], unknownEntries: 0, truncated: false }
  for (const value of [
    { ...base, entries: [{ id: id(3), state: 'unknown' }, { id: id(2), state: 'unknown' }] },
    { ...base, entries: [base.entries[0], base.entries[0]] },
    { ...base, entries: [{ id: id(3), state: 'unknown', path: '/tmp' }] },
    { ...base, entries: [{ id: id(3), state: 'known', title: '  ', command: 'build', createdAt: 0, activity: 'unknown' }] },
    { ...base, entries: [{ id: id(3), state: 'known', title: 'x'.repeat(257), command: 'build', createdAt: 0, activity: 'unknown' }] },
    { ...base, entries: [{ id: id(3), state: 'known', title: 'Build', command: '../bad', createdAt: 0, activity: 'unknown' }] },
    { ...base, entries: [{ id: id(3), state: 'known', title: 'Build', command: 'build', createdAt: -1, activity: 'unknown' }] },
    { ...base, entries: [{ id: id(3), state: 'known', title: 'Build', command: 'build', createdAt: 0, activity: 'running' }] },
    { ...base, entries: [base.entries[0]], next: id(3) },
    { ...base, state: 'missing', unknownEntries: 1 },
    { ...base, unknownEntries: 2049 }, { ...base, truncated: 1 }, { ...base, extra: true },
  ]) assert.equal(snapshotUserRaycastBuildStoragePage(value, {}), undefined)
  assert.equal(snapshotUserRaycastBuildStoragePage({ ...base, entries: [{ id: id(3), state: 'unknown' }] }, { after: id(3) }), undefined)
  assert.equal(snapshotUserRaycastBuildStoragePage({ state: 'available', entries: full, unknownEntries: 0, truncated: false, next: id(31) }, {}), undefined)
})

test('measurement and removal responses correlate exactly with the snapshotted request', () => {
  const measureRequest = { ids: [id(1), id(2), id(3)] }
  const measurements = [
    { id: id(1), state: 'measured', bytes: 1_099_511_627_776, files: 50_000, directories: 50_000 },
    { id: id(2), state: 'limited' }, { id: id(3), state: 'unavailable' },
  ]
  const result = snapshotUserRaycastBuildStorageMeasurements(measurements, measureRequest)!
  measurements[0]!.bytes = 0
  assert.equal(result[0]!.state, 'measured')
  if (result[0]!.state === 'measured') assert.equal(result[0]!.bytes, 1_099_511_627_776)
  assert.ok(Object.isFrozen(result) && result.every(Object.isFrozen))
  assert.ok(snapshotUserRaycastBuildStorageMeasurements([{ id: id(9), state: 'measured', bytes: 0, files: 0, directories: 1 }], { ids: [id(9)] }))
  for (const value of [
    [{ id: id(2), state: 'limited' }, ...measurements.slice(1)],
    [{ id: id(1), state: 'unavailable', files: 0 }, ...measurements.slice(1)],
    [{ id: id(1), state: 'measured', bytes: 1, files: 0, directories: 0 }, ...measurements.slice(1)],
    [{ id: id(1), state: 'measured', bytes: 1_099_511_627_777, files: 0, directories: 1 }, ...measurements.slice(1)],
    [{ id: id(1), state: 'measured', bytes: 1, files: 100_000, directories: 1 }, ...measurements.slice(1)],
    [{ id: id(1), state: 'measured', bytes: 1, files: -1, directories: 1 }, ...measurements.slice(1)],
    [{ id: id(1), state: 'measured', bytes: 1, files: 0, directories: 1, pid: 7 }, ...measurements.slice(1)],
    measurements.slice(0, 2),
  ]) assert.equal(snapshotUserRaycastBuildStorageMeasurements(value, { ids: [id(1), id(2), id(3)] }), undefined)

  assert.deepEqual(snapshotUserRaycastBuildStorageRemoval({ id: id(7), state: 'removed' }, { id: id(7) }), { id: id(7), state: 'removed' })
  assert.deepEqual(snapshotUserRaycastBuildStorageRemoval({ id: id(7), state: 'preserved', reason: 'limited' }, { id: id(7) }),
    { id: id(7), state: 'preserved', reason: 'limited' })
  for (const value of [{ id: id(8), state: 'removed' }, { id: id(7), state: 'preserved' },
    { id: id(7), state: 'preserved', reason: 'unknown' }, { id: id(7), state: 'removed', path: '/tmp' }]) {
    assert.equal(snapshotUserRaycastBuildStorageRemoval(value, { id: id(7) }), undefined)
  }
})

test('all snapshots reject accessors, exotic arrays, symbols, and hostile reflection traps without getters', () => {
  let called = 0
  const getter = Object.defineProperty({}, 'after', { enumerable: true, get() { called++; return id(1) } })
  assert.equal(snapshotUserRaycastBuildStorageListRequest(getter), undefined)
  assert.equal(called, 0)
  const sparse = new Array(1)
  assert.equal(snapshotUserRaycastBuildStorageMeasureRequest({ ids: sparse }), undefined)
  const getterIds = [id(1)]
  Object.defineProperty(getterIds, '0', { enumerable: true, get() { called++; return id(1) } })
  assert.equal(snapshotUserRaycastBuildStorageMeasureRequest({ ids: getterIds }), undefined)
  const getterEntry = Object.defineProperty({ id: id(1), state: 'unknown' }, 'state', { enumerable: true, get() { called++; return 'unknown' } })
  assert.equal(snapshotUserRaycastBuildStoragePage({ state: 'available', entries: [getterEntry], unknownEntries: 0, truncated: false }, {}), undefined)
  const getterMeasurement = Object.defineProperty({ id: id(1), state: 'measured', files: 0, directories: 1 }, 'bytes', { enumerable: true, get() { called++; return 1 } })
  assert.equal(snapshotUserRaycastBuildStorageMeasurements([getterMeasurement], { ids: [id(1)] }), undefined)
  const getterRemoval = Object.defineProperty({ id: id(1), state: 'removed' }, 'state', { enumerable: true, get() { called++; return 'removed' } })
  assert.equal(snapshotUserRaycastBuildStorageRemoval(getterRemoval, { id: id(1) }), undefined)
  assert.equal(called, 0)
  const extra = Object.defineProperty([id(1)], 'extra', { value: true })
  assert.equal(snapshotUserRaycastBuildStorageMeasureRequest({ ids: extra }), undefined)
  const symbolRequest = { id: id(1), [Symbol('extra')]: true }
  assert.equal(snapshotUserRaycastBuildStorageRemovalRequest(symbolRequest), undefined)
  const hiddenRequest = Object.defineProperty({ id: id(1) }, 'hidden', { value: true })
  assert.equal(snapshotUserRaycastBuildStorageRemovalRequest(hiddenRequest), undefined)
  const customPrototypeArray = [id(1)]
  Object.setPrototypeOf(customPrototypeArray, Object.create(Array.prototype))
  assert.equal(snapshotUserRaycastBuildStorageMeasureRequest({ ids: customPrototypeArray }), undefined)
  const symbol = { id: id(1), state: 'removed', [Symbol('extra')]: true }
  assert.equal(snapshotUserRaycastBuildStorageRemoval(symbol, { id: id(1) }), undefined)
  assert.equal(snapshotUserRaycastBuildStorageListRequest(new Proxy({}, { ownKeys() { throw Error('hostile') } })), undefined)
  assert.equal(snapshotUserRaycastBuildStorageMeasureRequest(new Proxy({}, { getPrototypeOf() { throw Error('hostile') } })), undefined)
  assert.equal(snapshotUserRaycastBuildStorageMeasurements(new Proxy([], { ownKeys() { throw Error('hostile') } }), { ids: [id(1)] }), undefined)
  assert.equal(snapshotUserRaycastBuildStoragePage({ state: 'missing', entries: [], unknownEntries: 0, truncated: false }, new Proxy({}, { ownKeys() { throw Error('hostile') } })), undefined)
})

test('response snapshots reject every invalid expected request and numeric boundary violation', () => {
  const goodPage = { state: 'available', entries: [], unknownEntries: 0, truncated: false }
  assert.equal(snapshotUserRaycastBuildStoragePage(goodPage, { after: undefined }), undefined)
  assert.equal(snapshotUserRaycastBuildStorageMeasurements([], { ids: [] }), undefined)
  assert.equal(snapshotUserRaycastBuildStorageMeasurements([], { ids: [id(1), id(1)] }), undefined)
  assert.equal(snapshotUserRaycastBuildStorageRemoval({ id: id(1), state: 'removed' }, { id: id(1), extra: true }), undefined)

  for (const n of [1.5, Number.NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(snapshotUserRaycastBuildStoragePage({ ...goodPage, unknownEntries: n }, {}), undefined)
    assert.equal(snapshotUserRaycastBuildStoragePage({ ...goodPage, entries: [{ id: id(1), state: 'known', title: 'Build', command: 'build', createdAt: n, activity: 'active' }] }, {}), undefined)
    assert.equal(snapshotUserRaycastBuildStorageMeasurements([{ id: id(1), state: 'measured', bytes: n, files: 0, directories: 1 }], { ids: [id(1)] }), undefined)
    assert.equal(snapshotUserRaycastBuildStorageMeasurements([{ id: id(1), state: 'measured', bytes: 0, files: n, directories: 1 }], { ids: [id(1)] }), undefined)
    assert.equal(snapshotUserRaycastBuildStorageMeasurements([{ id: id(1), state: 'measured', bytes: 0, files: 0, directories: n }], { ids: [id(1)] }), undefined)
  }
  assert.equal(snapshotUserRaycastBuildStorageMeasurements([{ id: id(1), state: 'measured', bytes: 0, files: 1, directories: 100_000 }], { ids: [id(1)] }), undefined)
  assert.equal(snapshotUserRaycastBuildStorageMeasurements([{ id: id(1), state: 'measured', bytes: 1_099_511_627_777, files: 0, directories: 1 }], { ids: [id(1)] }), undefined)
  assert.equal(snapshotUserRaycastBuildStoragePage({ ...goodPage, next: id(1) }, {}), undefined)
  assert.ok(snapshotUserRaycastBuildStoragePage({ state: 'available', entries: Array.from({ length: 32 }, (_, index) => ({ id: id(index + 1), state: 'unknown' })), unknownEntries: 0, truncated: false, next: id(32) }, { after: id(0) }))
  assert.equal(snapshotUserRaycastBuildStorageMeasurements([{ id: id(2), state: 'unavailable' }, { id: id(1), state: 'limited' }], { ids: [id(1), id(2)] }), undefined)
})
