import assert from 'node:assert/strict'
import test from 'node:test'
import { isUserRaycastCommandAliasSettings, snapshotUserRaycastCommandAliasUpdate } from '../src/user-raycast-command-alias-contract.ts'

test('snapshots a valid user command alias update', () => {
  const input = { id: 'legacy', digest: 'a'.repeat(64), command: 'search', alias: 'Find Notes', previousAlias: '' }
  const result = snapshotUserRaycastCommandAliasUpdate(input)

  assert.deepEqual(result, input)
  assert.notEqual(result, input)
  assert.ok(Object.isFrozen(result))
})

test('accepts valid alias settings with an empty alias', () => {
  assert.equal(isUserRaycastCommandAliasSettings([{ command: 'search', title: 'Search', alias: '' }]), true)
})

test('snapshots empty aliases, valid installed selectors, and immutable output', () => {
  const result = snapshotUserRaycastCommandAliasUpdate({
    id: 'a'.repeat(64), digest: 'b'.repeat(64), command: 'command_2', alias: '', previousAlias: 'Old Name',
  })
  assert.deepEqual(result, { id: 'a'.repeat(64), digest: 'b'.repeat(64), command: 'command_2', alias: '', previousAlias: 'Old Name' })
  assert.ok(Object.isFrozen(result))
})

test('rejects invalid update selectors, digest, nicknames, and record shapes', () => {
  const base = { id: 'legacy', digest: 'a'.repeat(64), command: 'run', alias: 'Run', previousAlias: '' }
  const invalid = [
    { ...base, id: 'Legacy' },
    { ...base, digest: 'A'.repeat(64) },
    { ...base, command: 'bad name' },
    { ...base, alias: ' padded ' },
    { ...base, alias: 'x'.repeat(65) },
    { ...base, previousAlias: '\u0000' },
    { ...base, previousAlias: '\ud800' },
    { ...base, extra: true },
  ]
  for (const value of invalid) assert.equal(snapshotUserRaycastCommandAliasUpdate(value), undefined)
  assert.equal(snapshotUserRaycastCommandAliasUpdate({ ...base, [Symbol('extra')]: true }), undefined)
})

test('accepts bounded Unicode settings and rejects invalid, duplicate, or oversized settings', () => {
  assert.equal(isUserRaycastCommandAliasSettings([
    { command: 'first', title: 'é'.repeat(256), alias: '📝'.repeat(32) },
    { command: 'second', title: 'A title', alias: '' },
  ]), true)
  const row = { command: 'first', title: 'Title', alias: 'Nick' }
  assert.equal(isUserRaycastCommandAliasSettings([row, { ...row, alias: 'Other' }]), false)
  assert.equal(isUserRaycastCommandAliasSettings([{ ...row, title: '\u0001bad' }]), false)
  assert.equal(isUserRaycastCommandAliasSettings([{ ...row, title: '\ud800' }]), false)
  assert.equal(isUserRaycastCommandAliasSettings([{ ...row, title: '📝'.repeat(129) }]), false)
  assert.equal(isUserRaycastCommandAliasSettings([{ ...row, alias: 'x'.repeat(65) }]), false)
  assert.equal(isUserRaycastCommandAliasSettings(Array.from({ length: 129 }, (_, index) => ({ ...row, command: `c${index}` }))), false)
})

test('rejects malformed arrays and getters without invoking them', () => {
  const sparse = new Array(1)
  const subclassed = Object.setPrototypeOf([{ command: 'run', title: 'Run', alias: '' }], Object.create(Array.prototype))
  const extra = [{ command: 'run', title: 'Run', alias: '' }] as Array<{ command: string; title: string; alias: string }> & { extra?: boolean }
  extra.extra = true
  const symbols = [{ command: 'run', title: 'Run', alias: '' }]
  Object.defineProperty(symbols, Symbol('extra'), { value: true })
  let called = false
  const getterRow = { command: 'run', title: 'Run' } as Record<string, unknown>
  Object.defineProperty(getterRow, 'alias', { enumerable: true, get() { called = true; return '' } })
  const getterArray = [] as unknown[]
  Object.defineProperty(getterArray, 0, { enumerable: true, get() { called = true; return getterRow } })

  for (const value of [sparse, subclassed, extra, symbols, [getterRow], getterArray]) {
    assert.equal(isUserRaycastCommandAliasSettings(value), false)
  }
  assert.equal(called, false)
})

test('rejects update accessors without invoking them', () => {
  let called = false
  const value = { id: 'legacy', digest: 'a'.repeat(64), command: 'run', previousAlias: '' } as Record<string, unknown>
  Object.defineProperty(value, 'alias', { enumerable: true, get() { called = true; return 'Run' } })
  assert.equal(snapshotUserRaycastCommandAliasUpdate(value), undefined)
  assert.equal(called, false)
})
