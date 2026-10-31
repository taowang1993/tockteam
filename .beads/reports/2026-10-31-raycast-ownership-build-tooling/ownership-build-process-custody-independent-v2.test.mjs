import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const helperPath = join(work, 'ownership-build-process-custody.mjs')
const helperSha = '0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41'
const helperBytes = readFileSync(helperPath)
assert.equal(createHash('sha256').update(helperBytes).digest('hex'), helperSha, 'The custody helper must match the pinned source')
const { createOwnedBuildProcessCustody } = await import(pathToFileURL(helperPath).href)
const uid = 501
const rootPid = 41000
const root = (overrides = {}) => ({ pid: rootPid, parent: 40000, group: rootPid, uid, birth: 'Mon Oct 31 10:00:00 2026', session: 'abc123', ...overrides })
const child = (overrides = {}) => ({ pid: 41001, parent: rootPid, group: 9001, uid, birth: 'Mon Oct 31 10:00:01 2026', session: 'def456', ...overrides })
const grandchild = (overrides = {}) => ({ pid: 41002, parent: 41001, group: 9002, uid, birth: 'Mon Oct 31 10:00:02 2026', session: '123abc', ...overrides })
const make = () => createOwnedBuildProcessCustody({ ownerPid: 40000, uid })
const pin = (custody, row = root()) => custody.pinRoot(row)
const ids = rows => rows.map(row => row.pid)

test('live same-snapshot root-child-grandchild ancestry admits descendants deepest first', () => {
  const custody = make(), rootRow = root(), childRow = child(), grandchildRow = grandchild()
  pin(custody, rootRow)
  const observed = custody.observe([rootRow, childRow, grandchildRow], { rootLive: true, rootPid })
  assert.deepEqual(ids(observed.eligible), [41002, 41001])
  assert.deepEqual(observed.unresolved, [])
  assert.deepEqual(ids(observed.remaining), [rootPid, 41001, 41002], 'Still-live actors remain in custody until retirement')
  assert.deepEqual(observed.unknownGroup, [])
  assert.equal(observed.eligible[1].group, 9001, 'Descendant PGID may differ from the root after live ancestry capture')
  assert.equal(observed.eligible[1].session, 'def456', 'Descendant session may differ after live ancestry capture')
  const repeated = custody.observe([rootRow, childRow, grandchildRow], { rootLive: true, rootPid })
  assert.deepEqual(ids(repeated.eligible), [41002, 41001])
})

test('same-birth changes in UID, PGID, session, or parent are unresolved and never eligible', () => {
  for (const [label, change] of [
    ['UID', { uid: 777 }],
    ['PGID', { group: 9003 }],
    ['session', { session: 'fedcba' }],
    ['parent', { parent: 49999 }],
  ]) {
    const custody = make(), rootRow = root(), childRow = child()
    pin(custody, rootRow)
    custody.observe([rootRow, childRow], { rootLive: true, rootPid })
    const changed = { ...childRow, ...change }
    const state = custody.observe([rootRow, changed], { rootLive: true, rootPid })
    assert.deepEqual(state.eligible, [], `${label} change must remove numeric signal eligibility`)
    assert.ok(state.unresolved.some(row => row.pid === childRow.pid), `${label} change must remain unresolved`)
    assert.ok(state.remaining.some(row => row.pid === childRow.pid), `${label} change must retain survivor custody`)
  }
})

test('unknown birth remains unresolved even outside the original process group', () => {
  const custody = make(), rootRow = root(), childRow = child()
  pin(custody, rootRow)
  custody.observe([rootRow, childRow], { rootLive: true, rootPid })
  const unknown = { ...childRow, birth: '-', group: 7777, parent: rootPid }
  const state = custody.observe([rootRow, unknown], { rootLive: true, rootPid })
  assert.deepEqual(state.eligible, [])
  assert.ok(state.unresolved.some(row => row.pid === childRow.pid))
  assert.ok(state.remaining.some(row => row.pid === childRow.pid))
  assert.deepEqual(state.unknownGroup, [])
})

test('root close removes numeric eligibility but keeps surviving actors in custody history', () => {
  const custody = make(), rootRow = root(), childRow = child(), grandchildRow = grandchild()
  pin(custody, rootRow)
  custody.observe([rootRow, childRow, grandchildRow], { rootLive: true, rootPid })
  const state = custody.observe([childRow, grandchildRow], { rootLive: false, rootPid })
  assert.deepEqual(state.eligible, [])
  assert.deepEqual(ids(state.remaining), [41001, 41002])
  assert.ok(state.unresolved.some(row => row.pid === 41001))
  assert.ok(state.unresolved.some(row => row.pid === 41002))
  assert.deepEqual(ids(custody.observed()), [rootPid, 41001, 41002], 'Historical rows remain diagnostic custody, not live signal authority')
})

test('a known-different birth outside the original group means the old PID lifetime is absent', () => {
  const custody = make(), rootRow = root(), childRow = child()
  pin(custody, rootRow)
  custody.observe([rootRow, childRow], { rootLive: true, rootPid })
  const laterLifetime = { ...childRow, birth: 'Tue Nov 01 10:00:01 2026', parent: 49999, group: 7777 }
  const state = custody.observe([rootRow, laterLifetime], { rootLive: true, rootPid })
  assert.deepEqual(state.eligible, [])
  assert.deepEqual(ids(state.remaining), [rootPid], 'The old descendant lifetime is absent; the live root remains')
  assert.deepEqual(state.unresolved, [])
  assert.deepEqual(state.unknownGroup, [])
})

test('a group-only row with no live ancestry is never adopted', () => {
  const custody = make(), rootRow = root(), unrelated = child({ pid: 41055, parent: 49999, group: rootPid })
  pin(custody, rootRow)
  const state = custody.observe([rootRow, unrelated], { rootLive: true, rootPid })
  assert.deepEqual(state.eligible, [])
  assert.deepEqual(state.unknownGroup.map(row => row.pid), [unrelated.pid])
  assert.equal(custody.observed().some(row => row.pid === unrelated.pid), false)
})

test('invalid root pins and duplicate census PIDs are fenced', () => {
  for (const invalid of [root({ parent: 39999 }), root({ group: 123 }), root({ uid: 777 }), root({ birth: '-' }), root({ pid: 1 })]) {
    const custody = make()
    assert.throws(() => custody.pinRoot(invalid))
    assert.deepEqual(custody.observed(), [])
  }
  const custody = make(), rootRow = root()
  pin(custody, rootRow)
  assert.throws(() => custody.pinRoot(rootRow), /invalid/u)
  assert.throws(() => custody.observe([rootRow, { ...rootRow }], { rootLive: true, rootPid }))
  assert.throws(() => custody.observe([{ ...rootRow, pid: Number.NaN }], { rootLive: true, rootPid }))
})

test('actor history limit rejects additional captured actors', () => {
  const custody = make(), rootRow = root()
  pin(custody, rootRow)
  const rows = [rootRow]
  for (let index = 0; index < 4096; index++) rows.push(child({ pid: 42000 + index, parent: rootPid, birth: `Mon Oct 31 11:${String(index % 60).padStart(2, '0')}:00 2026` }))
  assert.throws(() => custody.observe(rows, { rootLive: true, rootPid }), /history exceeded/u)
  assert.equal(custody.observed().length, 4096)
})
