import assert from 'node:assert/strict'
import test from 'node:test'
import { snapshotLauncherCommandAliases } from '../src/launcher-command-aliases.ts'

test('snapshots a valid command alias without retaining caller data', () => {
  const input = [{ installationId: 'legacy', command: 'search', alias: 'Find Notes' }]
  const result = snapshotLauncherCommandAliases(input)

  assert.deepEqual(result, [{ installationId: 'legacy', command: 'search', alias: 'Find Notes' }])
  assert.notEqual(result?.[0], input[0])
  assert.ok(Object.isFrozen(result))
  assert.ok(Object.isFrozen(result?.[0]))
})

test('accepts Unicode aliases within both bounds and plain or null-prototype records', () => {
  const exactBytes = 'é'.repeat(32)
  const result = snapshotLauncherCommandAliases([
    Object.assign(Object.create(null), { installationId: 'a'.repeat(64), command: 'command_1', alias: exactBytes }),
    { installationId: 'legacy', command: 'other', alias: '📝'.repeat(16) },
  ])
  assert.equal(result?.length, 2)
  assert.equal(result?.[0]?.alias, exactBytes)
})

test('rejects invalid selectors, aliases, duplicate selectors, and oversized input', () => {
  const valid = { installationId: 'legacy', command: 'run', alias: 'Run' }
  const invalid = [
    { ...valid, installationId: 'Legacy' },
    { ...valid, command: 'not valid' },
    { ...valid, alias: '' },
    { ...valid, alias: ' padded ' },
    { ...valid, alias: 'a'.repeat(65) },
    { ...valid, alias: '📝'.repeat(33) },
    { ...valid, alias: '\u0001bad' },
    { ...valid, alias: '\u007fbad' },
    { ...valid, alias: '\ud800' },
  ]
  for (const item of invalid) assert.equal(snapshotLauncherCommandAliases([item]), undefined, JSON.stringify(item))
  assert.equal(snapshotLauncherCommandAliases([valid, { ...valid, alias: 'Different' }]), undefined)
  assert.equal(snapshotLauncherCommandAliases(Array.from({ length: 513 }, (_, index) => ({ ...valid, command: `c${index}` }))), undefined)
})

test('rejects sparse, subclassed, extended, symbol-keyed, and accessor arrays without invoking getters', () => {
  const valid = { installationId: 'legacy', command: 'run', alias: 'Run' }
  const sparse = new Array(1)
  const subclassed = Object.assign(Object.setPrototypeOf([valid], Object.create(Array.prototype)), {})
  const extended = [valid] as Array<typeof valid> & { extra?: boolean }
  extended.extra = true
  const symbolArray = [valid]
  Object.defineProperty(symbolArray, Symbol('extra'), { value: true })
  let called = false
  const accessorArray = [] as unknown[]
  Object.defineProperty(accessorArray, 0, { enumerable: true, get() { called = true; return valid } })
  const accessorRecord = { installationId: 'legacy', command: 'run' } as Record<string, unknown>
  Object.defineProperty(accessorRecord, 'alias', { enumerable: true, get() { called = true; return 'Run' } })

  for (const input of [sparse, subclassed, extended, symbolArray, accessorArray, [accessorRecord]]) {
    assert.equal(snapshotLauncherCommandAliases(input), undefined)
  }
  assert.equal(called, false)
})

test('rejects records with extra or symbol keys', () => {
  const extra = { installationId: 'legacy', command: 'run', alias: 'Run', other: true }
  const symbol = { installationId: 'legacy', command: 'run', alias: 'Run', [Symbol('extra')]: true }
  assert.equal(snapshotLauncherCommandAliases([extra]), undefined)
  assert.equal(snapshotLauncherCommandAliases([symbol]), undefined)
})
