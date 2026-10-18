import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastStatus } from '../src/user-raycast-contract.ts'

const digest = 'a'.repeat(64), otherDigest = 'b'.repeat(64), otherId = 'c'.repeat(64)
const extension = { extensionId: 'first-extension', command: 'run', title: 'First Extension', digest }
const entry = { id: 'legacy', digest, installed: true, enabled: true, hasPrevious: false, extension, ownerOrAuthorName: 'First Author' }
const state = () => ({ digest, installed: true, enabled: true, hasPrevious: false, selectedId: 'legacy', installations: [entry] })

test('installed-extension state carries a bounded inert roster and its exact selected installation', () => {
  assert.equal(isUserRaycastStatus(state()), true, 'Desktop selection metadata is not admitted by the shared state boundary')
  assert.equal(isUserRaycastStatus({ ...state(), installations: [entry, { ...entry, id: otherId, digest: otherDigest, extension: { ...extension, extensionId: 'second-extension', digest: otherDigest }, enabled: false }] }), true)
  assert.equal(isUserRaycastStatus({ ...state(), selectedId: otherId, digest: otherDigest, enabled: false, installations: [{ ...entry, id: otherId, digest: otherDigest, extension: { ...extension, digest: otherDigest }, enabled: false }] }), true)
})

test('selection state refuses mismatched, duplicate, unbounded or authority-bearing roster entries', () => {
  for (const changed of [
    { ...state(), selectedId: otherId },
    { ...state(), digest: otherDigest },
    { ...state(), enabled: false },
    { ...state(), installations: [entry, entry] },
    { ...state(), installations: Array.from({ length: 66 }, (_, index) => ({ ...entry, id: index.toString(16).padStart(64, '0') })) },
    { ...state(), installations: [{ ...entry, id: '/private/user/install' }] },
    { ...state(), installations: [{ ...entry, path: '/private/user/install' }] },
    { ...state(), installations: [{ ...entry, extension: { ...extension, digest: otherDigest } }] },
    { ...state(), installations: [{ ...entry, ownerOrAuthorName: 'Bad\nCreator' }] },
    { ...state(), installations: [{ ...entry, ownerOrAuthorName: '界'.repeat(342) }] },
    { ...state(), installations: [{ ...entry, installed: false }] },
    { ...state(), installations: [entry], selectedPath: '/private/user/install' },
  ]) assert.equal(isUserRaycastStatus(changed), false)
})

test('empty and recoverable installations remain distinct from approved or enabled commands', () => {
  const empty = { digest: '', installed: false, enabled: false, hasPrevious: false, selectedId: 'legacy', installations: [] }
  assert.equal(isUserRaycastStatus(empty), true)
  const recovery = { id: otherId, digest: '', installed: false, enabled: false, hasPrevious: true }
  assert.equal(isUserRaycastStatus({ ...empty, selectedId: otherId, hasPrevious: true, installations: [recovery] }), true)
  assert.equal(isUserRaycastStatus({ ...empty, selectedId: otherId }), false)
  assert.equal(isUserRaycastStatus({ ...empty, enabled: true }), false)
  assert.equal(isUserRaycastStatus({ ...state(), installations: undefined }), false)
  assert.equal(isUserRaycastStatus({ ...empty, installations: [{ ...recovery, enabled: true }] }), false)
})

test('roster validation does not execute getters or accept inherited selection data', () => {
  let invoked = 0
  const accessor = { ...entry }
  Object.defineProperty(accessor, 'extension', { enumerable: true, get: () => { invoked++; return extension } })
  assert.equal(isUserRaycastStatus({ ...state(), installations: [accessor] }), false)
  const inherited = Object.assign(Object.create({ selectedId: 'legacy' }), { digest, installed: true, enabled: true, hasPrevious: false, installations: [entry] })
  assert.equal(isUserRaycastStatus(inherited), false)
  assert.equal(invoked, 0)
})
