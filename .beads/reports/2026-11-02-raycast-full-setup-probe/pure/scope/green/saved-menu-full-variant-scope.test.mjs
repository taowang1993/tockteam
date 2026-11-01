import assert from 'node:assert/strict'
import test from 'node:test'
import { captureFullVariantScope } from './saved-menu-full-variant-scope.mjs'

test('full variant accepts only its exact pinned cache fixture and private source directory', () => {
  const repoRoot = '/Users/taowang/projects/tockteam'
  const fixtureRoot = repoRoot + '/.cache/tockteam-user-raycast-roster-01234567-89ab-4cde-8fab-0123456789ab.noindex'
  const rootIdentity = { path: fixtureRoot, dev: 7, ino: 11, uid: 501, mode: 0o40700 }
  const options = { repoRoot, fixtureRoot, directory: fixtureRoot + '/private-src', rootIdentity }
  const selected = captureFullVariantScope(options)
  assert.deepEqual(selected, options)
  assert.notStrictEqual(selected, options); assert.notStrictEqual(selected.rootIdentity, rootIdentity)
  assert.equal(Object.isFrozen(selected), true); assert.equal(Object.isFrozen(selected.rootIdentity), true)
  rootIdentity.ino = 12
  assert.equal(selected.rootIdentity.ino, 11)
  rootIdentity.ino = 11
  for (const directory of [fixtureRoot, fixtureRoot + '/private-src/child', fixtureRoot + '/private-src/../other',
    fixtureRoot + '/private-src/', fixtureRoot + '-other/private-src', '/Users/taowang/Documents/Codex/2026-10-31/read/work/private-src']) {
    assert.throws(() => captureFullVariantScope({ ...options, directory }))
  }
  for (const root of [repoRoot + '/.cache/unknown', repoRoot + '/.cache/nested/' + fixtureRoot.split('/').at(-1),
    repoRoot + '/.cache/../.cache/' + fixtureRoot.split('/').at(-1)]) {
    assert.throws(() => captureFullVariantScope({ ...options, fixtureRoot: root, directory: root + '/private-src',
      rootIdentity: { ...rootIdentity, path: root } }))
  }
  assert.throws(() => captureFullVariantScope({ ...options, repoRoot: '/somewhere' }))
  for (const replacement of [{ ino: -1 }, { uid: NaN }, { dev: Number.MAX_SAFE_INTEGER + 1 },
    { mode: 0o40755 }, { path: fixtureRoot + '-other' }, { extra: true }]) {
    assert.throws(() => captureFullVariantScope({ ...options, rootIdentity: { ...rootIdentity, ...replacement } }))
  }
  let reads = 0
  const accessor = { ...rootIdentity }
  Object.defineProperty(accessor, 'ino', { get() { reads++; throw new Error('No accessor read') } })
  assert.throws(() => captureFullVariantScope({ ...options, rootIdentity: accessor }))
  assert.equal(reads, 0)
  assert.throws(() => captureFullVariantScope({ ...options, extra: true }))
  assert.throws(() => captureFullVariantScope(new Proxy(options, { ownKeys() { throw new Error('No proxy trap') } })))
})
