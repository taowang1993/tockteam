import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { UserRaycastColor, UserRaycastIcon, USER_RAYCAST_CONSTANTS_CANONICAL_SHA256, USER_RAYCAST_CONSTANTS_SOURCE_SHA256, USER_RAYCAST_CONSTANTS_SOURCE_VERSION } from '../src/user-raycast-image-constants.ts'

test('exposes the pinned SDK icon and color names as frozen literal maps', () => {
  assert.equal(USER_RAYCAST_CONSTANTS_SOURCE_VERSION, 'raycast-api-2.0.3')
  assert.equal(USER_RAYCAST_CONSTANTS_SOURCE_SHA256, '1784c5f2adec5676e34d75950ebe25c12c4615df0d91a4ed596903a18bf4a2b3')
  assert.equal(Object.keys(UserRaycastIcon).length, 477)
  assert.equal(Object.keys(UserRaycastColor).length, 9)
  assert.equal(Object.isFrozen(UserRaycastIcon), true)
  assert.equal(Object.isFrozen(UserRaycastColor), true)
  assert.equal(UserRaycastIcon.AddPerson, 'add-person-16')
  assert.equal(UserRaycastIcon.Circle, 'circle-16')
  assert.equal(UserRaycastIcon.Window, 'app-window-16')
  assert.equal(UserRaycastIcon.AppWindow, 'app-window-16')
  assert.equal(UserRaycastIcon.BlankDocument, 'blank-document-16')
  assert.equal(UserRaycastIcon.Document, UserRaycastIcon.BlankDocument)
  assert.equal(UserRaycastIcon.TextDocument, UserRaycastIcon.BlankDocument)
  assert.equal(UserRaycastColor.Blue, 'raycast-blue')
  assert.equal(UserRaycastColor.SecondaryText, 'raycast-secondary-text')
  assert.equal((UserRaycastIcon as Record<PropertyKey, unknown>).UnknownIcon, undefined)
  assert.equal((UserRaycastIcon as Record<PropertyKey, unknown>)[Symbol.toStringTag], undefined)
  assert.equal(String(UserRaycastIcon.AddPerson), 'add-person-16')
  assert.deepEqual(Reflect.ownKeys(UserRaycastIcon).filter(key => typeof key === 'symbol'), [])
})

test('the public map entries preserve the complete declaration order and aliases', () => {
  const canonical = JSON.stringify({ icon: Object.entries(UserRaycastIcon), color: Object.entries(UserRaycastColor) })
  assert.equal(createHash('sha256').update(canonical).digest('hex'), USER_RAYCAST_CONSTANTS_CANONICAL_SHA256)
  assert.equal(USER_RAYCAST_CONSTANTS_CANONICAL_SHA256, 'bbf8ecd439ecb33283e22fc3ff1e9ac68aff4f5e8cb38a956f54ee386def9eb2')
})
