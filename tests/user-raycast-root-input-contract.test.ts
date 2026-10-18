import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as contract from '../src/user-raycast-contract.ts'

const digest = 'a'.repeat(64)
const baseLaunch = Object.freeze({ digest, command: 'search', title: 'Search', arguments: Object.freeze([
  Object.freeze({ name: 'query', type: 'text' as const, placeholder: 'Query', required: false }),
]) })

test('root input snapshots are a public inert contract', () => {
  assert.equal(typeof contract.snapshotUserRaycastRootInput, 'function')
  assert.equal(typeof contract.snapshotUserRaycastRootCommandInfo, 'function')
})

test('root input copies and freezes the bounded scalar arguments and fallback text', () => {
  const input = { arguments: Object.assign(Object.create(null), { query: 'term', count: '2' }), fallbackText: 'Fallback' }
  const result = contract.snapshotUserRaycastRootInput(input)
  assert.deepEqual(result, { arguments: { query: 'term', count: '2' }, fallbackText: 'Fallback' })
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result!.arguments))
  assert.equal(Object.getPrototypeOf(result!.arguments), Object.prototype)
  input.arguments.query = 'changed'
  assert.equal(result!.arguments.query, 'term')
  assert.equal(contract.snapshotUserRaycastRootInput({ arguments: { query: '' } })!.fallbackText, undefined)
})

test('root input rejects malformed shapes, values, accessor properties, and byte overflow without invoking accessors', () => {
  let invoked = false
  const accessor = Object.defineProperty({}, 'query', { enumerable: true, get() { invoked = true; return 'x' } })
  const cases: unknown[] = [undefined, null, [], {}, { arguments: { 'bad name': 'x' } },
    { arguments: { query: 1 } }, { arguments: { query: '\ud800' } },
    { arguments: { query: 'x', second: 'x', third: 'x', fourth: 'x' } },
    { arguments: { query: 'x' }, extra: true }, { arguments: accessor },
    { arguments: Object.assign(Object.create({ inherited: 'x' }), { query: 'x' }) },
    { arguments: { query: 'x' }, fallbackText: '\0' },
    { arguments: { query: 'x' }, fallbackText: '\ud800' },
    { arguments: { query: 'x' }, fallbackText: '🙂'.repeat(4097) },
    { arguments: { query: '🙂'.repeat(16384) } },
  ]
  for (const value of cases) assert.equal(contract.snapshotUserRaycastRootInput(value), undefined)
  assert.equal(invoked, false)
  assert.equal(contract.snapshotUserRaycastRootInput({ arguments: { a1: 'x'.repeat(16384), a2: 'x'.repeat(16384), a3: 'x'.repeat(16384) }, fallbackText: 'x'.repeat(16384) }), undefined)
  const symbols = Object.defineProperty({ arguments: {} }, Symbol('extra'), { value: 1 })
  assert.equal(contract.snapshotUserRaycastRootInput(symbols), undefined)
  const nonenumerable = Object.defineProperty({ arguments: {} }, 'extra', { value: 1 })
  assert.equal(contract.snapshotUserRaycastRootInput(nonenumerable), undefined)
  const hostile = new Proxy({}, { getPrototypeOf() { throw Error('must not escape') } })
  assert.equal(contract.snapshotUserRaycastRootInput(hostile), undefined)
})

test('root command info contains only canonical frozen launch metadata and installation identity', () => {
  assert.equal(typeof contract.snapshotUserRaycastRootCommandInfo, 'function')
  const result = contract.snapshotUserRaycastRootCommandInfo({ installationId: 'legacy', launch: baseLaunch, fallback: false })
  assert.deepEqual(result, { installationId: 'legacy', launch: baseLaunch, fallback: false })
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result!.launch) && Object.isFrozen(result!.launch.arguments)
    && Object.isFrozen(result!.launch.arguments[0]))
  const namespaced = contract.snapshotUserRaycastRootCommandInfo({ installationId: digest, launch: baseLaunch, fallback: true })
  assert.equal(namespaced?.fallback, true)
  assert.equal(contract.snapshotUserRaycastRootCommandInfo({ installationId: 'legacy', launch: baseLaunch, fallback: false, savesInputs: true })?.savesInputs, true)
  assert.equal(contract.snapshotUserRaycastRootCommandInfo({ installationId: 'legacy', launch: baseLaunch, fallback: false, savesInputs: false }), undefined)
  for (const value of [
    { installationId: 'other', launch: baseLaunch, fallback: false },
    { installationId: 'legacy', launch: { ...baseLaunch, path: '/Applications/Hidden.app' }, fallback: false },
    { installationId: 'legacy', launch: baseLaunch, fallback: 0 },
    { installationId: 'legacy', launch: baseLaunch, fallback: false, arguments: { token: 'secret' } },
    Object.assign(Object.create({ inherited: true }), { installationId: 'legacy', launch: baseLaunch, fallback: false }),
  ]) assert.equal(contract.snapshotUserRaycastRootCommandInfo(value), undefined)
  const hostile = new Proxy({}, { getPrototypeOf() { throw Error('must not escape') } })
  assert.equal(contract.snapshotUserRaycastRootCommandInfo(hostile), undefined)
})
