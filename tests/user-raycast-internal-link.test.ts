import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastInternalLink, isUserRaycastInternalOpenRequest, parseUserRaycastInternalLink } from '../src/user-raycast-internal-link.ts'

test('classifies only the Raycast scheme prefix without normalizing input', () => {
  for (const value of ['raycast:', 'RAYCAST://extensions/Studio/tools/run', 'RaYcAsT:garbage']) assert.equal(isUserRaycastInternalLink(value), true)
  for (const value of [null, 1, ' raycast://extensions/a/b/c', 'com.raycast://extensions/a/b/c', 'tockteam://extensions/a/b/c', 'raycastx://x']) assert.equal(isUserRaycastInternalLink(value), false)
})

test('parses command URLs through the existing launch parser with exact query data', () => {
  assert.deepEqual(parseUserRaycastInternalLink('raycast://extensions/Studio/translate_now/Run?arguments=%7B%22query%22%3A%22%E9%9B%AA%2B%E8%8C%B6%22%7D&fallbackText=hello&launchType=background'), {
    name: 'Run', type: 'background', extensionName: 'translate_now', ownerOrAuthorName: 'Studio', arguments: { query: '雪+茶' }, fallbackText: 'hello',
  })
})

test('malformed owned URLs throw while unrecognized Raycast routes reopen the palette', () => {
  for (const value of [null, 2, 'tockteam://extensions/Studio/tools/run', 'https://example.test']) assert.throws(() => parseUserRaycastInternalLink(value), Error)
  for (const value of ['raycast://', 'raycast://unknown/path', 'raycast://extensions/Studio/Tools/run', 'raycast://extensions/Studio/tools/run?launchType=manual']) assert.equal(parseUserRaycastInternalLink(value), null)
})

test('rejects malformed URL forms and bounded or invalid Unicode input', () => {
  for (const value of [
    'raycast:extensions/Studio/tools/run', 'raycast://extensions/Studio/tools/run\\extra', 'raycast://extensions/Studio/tools/run\n',
    'raycast://extensions/Studio/tools/%2E%2E', 'raycast://extensions/%FF/tools/run', 'raycast://extensions/Studio/tools/run\uD800',
    `raycast://${'a'.repeat(4090)}`,
  ]) assert.throws(() => parseUserRaycastInternalLink(value), Error, value)
  assert.equal(parseUserRaycastInternalLink(`raycast://${'a'.repeat(4086)}`), null)
  assert.throws(() => parseUserRaycastInternalLink(`raycast://${'a'.repeat(4087)}`), Error)
  const multibyteOverflow = `raycast://${'雪'.repeat(1363)}`
  assert.ok(multibyteOverflow.length < 4096)
  assert.throws(() => parseUserRaycastInternalLink(multibyteOverflow), Error)
})

test('accepts only exact data-property open request records', () => {
  assert.equal(isUserRaycastInternalOpenRequest({ url: 'raycast://extensions/Studio/tools/run' }), true)
  assert.equal(isUserRaycastInternalOpenRequest(Object.freeze({ url: 'raycast://extensions/Studio/tools/run' })), true)
  assert.equal(isUserRaycastInternalOpenRequest({ url: 'raycast://unknown/path' }), true)
  assert.equal(isUserRaycastInternalOpenRequest(Object.assign(Object.create(null), { url: 'raycast://extensions/Studio/tools/run' })), true)
  for (const value of [null, [], { url: 'raycast://unknown', other: 1 }, Object.assign(Object.create({ extra: true }), { url: 'raycast://unknown' }), { get url() { return 'raycast://unknown' } }]) assert.equal(isUserRaycastInternalOpenRequest(value), false)
  const symbol = Symbol('extra'), withSymbol = { url: 'raycast://unknown' }; Object.defineProperty(withSymbol, symbol, { value: 1 })
  assert.equal(isUserRaycastInternalOpenRequest(withSymbol), false)
  let getterCalls = 0
  const accessor = Object.defineProperty({}, 'url', { enumerable: true, get() { getterCalls++; return 'raycast://unknown' } })
  const hidden = Object.defineProperty({}, 'url', { enumerable: false, value: 'raycast://unknown' })
  assert.equal(isUserRaycastInternalOpenRequest(accessor), false)
  assert.equal(getterCalls, 0)
  assert.equal(isUserRaycastInternalOpenRequest(hidden), false)
})
