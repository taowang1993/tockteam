import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  USER_RAYCAST_SAVED_TEXT_ACTION_REMOVE_IPC,
  snapshotUserRaycastSavedTextActions,
  snapshotUserRaycastSavedTextActionRemoval,
} from '../src/user-raycast-saved-text-actions-contract.ts'

const id = 'a'.repeat(64)
const action = { installationId: id, command: 'lookup', title: 'Search', extensionTitle: 'Example Extension', available: true }
const fallback = { installationId: id, command: 'lookup' }

test('saved text action contract accepts an empty list and snapshots dense actions', () => {
  assert.equal(USER_RAYCAST_SAVED_TEXT_ACTION_REMOVE_IPC, 'user-raycast:saved-text-action-remove')
  assert.deepEqual(snapshotUserRaycastSavedTextActions([]), [])
  const input = [{ ...action }]
  const result = snapshotUserRaycastSavedTextActions(input)
  assert.deepEqual(result, [action])
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result?.[0]))
  input[0]!.title = 'Changed'
  assert.equal(result?.[0]?.title, 'Search')
})

test('saved text action removals snapshot prior choices and require the target choice', () => {
  const input = { installationId: id, command: 'lookup', previousChoices: [{ ...fallback }] }
  const result = snapshotUserRaycastSavedTextActionRemoval(input)
  assert.deepEqual(result, input)
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result?.previousChoices) && Object.isFrozen(result?.previousChoices[0]))
  input.previousChoices[0]!.command = 'changed'
  assert.equal(result?.previousChoices[0]?.command, 'lookup')
  assert.equal(snapshotUserRaycastSavedTextActionRemoval({ ...input, previousChoices: [] }), undefined)
})

test('selectors, titles, exact records, arrays, and choice roster are strictly validated', () => {
  assert.deepEqual(snapshotUserRaycastSavedTextActions([{ ...action, installationId: 'legacy' }])?.length, 1)
  const invalidActions: unknown[] = [
    [{ ...action, installationId: 'A'.repeat(64) }], [{ ...action, command: 'bad command' }],
    [{ ...action, title: '' }], [{ ...action, extensionTitle: 'x'.repeat(513) }],
    [{ ...action, title: 'x'.repeat(513) }], [{ ...action, title: 'x'.repeat(256) + 'é'.repeat(129) }],
    [{ ...action, title: 'bad\u0000title' }], [{ ...action, title: '\ud800' }],
    [{ ...action, available: 1 }], [{ ...action, extra: true }],
    [action, action], Array.from({ length: 33 }, () => action),
  ]
  for (const invalid of invalidActions) assert.equal(snapshotUserRaycastSavedTextActions(invalid), undefined)
  const sparse = new Array(1)
  assert.equal(snapshotUserRaycastSavedTextActions(sparse), undefined)
  assert.equal(snapshotUserRaycastSavedTextActionRemoval({ installationId: id, command: 'lookup', previousChoices: [fallback, fallback] }), undefined)
  assert.equal(snapshotUserRaycastSavedTextActionRemoval({ installationId: id, command: 'lookup', previousChoices: [{ ...fallback, extra: true }] }), undefined)
  assert.equal(snapshotUserRaycastSavedTextActionRemoval({ installationId: id, command: 'lookup', previousChoices: [fallback], extra: true }), undefined)
  assert.equal(snapshotUserRaycastSavedTextActionRemoval({ installationId: 'legacy', command: 'lookup', previousChoices: [{ installationId: id, command: 'lookup' }] }), undefined)
  assert.equal(snapshotUserRaycastSavedTextActionRemoval({ installationId: id, command: 'lookup', previousChoices: Array.from({ length: 33 }, (_, i) => ({ installationId: `${i}`.padStart(64, '0'), command: `cmd${i}` })) }), undefined)
})

test('accessors, symbols, holes, exotic records, and hostile traps are rejected without getter calls', () => {
  let reads = 0
  const getter = Object.defineProperty({ ...action }, 'title', { enumerable: true, get() { reads++; return 'Search' } })
  assert.equal(snapshotUserRaycastSavedTextActions([getter]), undefined)
  assert.equal(reads, 0)
  assert.equal(snapshotUserRaycastSavedTextActions([Object.assign(Object.create({}), action)]), undefined)
  assert.equal(snapshotUserRaycastSavedTextActions([Object.assign({ [Symbol('extra')]: 1 }, action)]), undefined)
  const hidden = { ...action }
  Object.defineProperty(hidden, 'hidden', { value: 1, enumerable: false })
  assert.equal(snapshotUserRaycastSavedTextActions([hidden]), undefined)
  const hostile = new Proxy([], { ownKeys() { throw Error('private trap') } })
  assert.equal(snapshotUserRaycastSavedTextActions(hostile), undefined)
  const poisoned = new Proxy({ ...action }, { getPrototypeOf() { throw Error('private trap') } })
  assert.equal(snapshotUserRaycastSavedTextActions([poisoned]), undefined)
  assert.equal(snapshotUserRaycastSavedTextActionRemoval(new Proxy({}, { ownKeys() { throw Error('private trap') } })), undefined)
})
