import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LAUNCHER_RESULT_IMAGES_IPC, snapshotLauncherResultImagePatch } from '../src/launcher-result-images-contract.ts'

const url = (payload: string) => `data:image/png;base64,${payload}`
const firstId = 'user-raycast:legacy:run'
const fallbackId = `user-raycast-fallback:${'a'.repeat(64)}:second_2`
const patch = (overrides: Record<string, unknown> = {}) => ({
  resultSetId: 'launcher-results:1', assets: [url('AAAA')],
  items: [{ id: firstId, imageKey: 'command-icon', asset: 0 }, { id: fallbackId }],
  ...overrides,
})

test('result image patch snapshots a chosen local asset and freezes detached nested data', () => {
  assert.equal(LAUNCHER_RESULT_IMAGES_IPC, 'tocklauncher:result-images')
  const input = patch() as { resultSetId: string; assets: string[]; items: Array<{ id: string; imageKey?: string; asset?: number }> }
  const result = snapshotLauncherResultImagePatch(input)
  assert.deepEqual(result, input)
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result?.assets) && Object.isFrozen(result?.items) && Object.isFrozen(result?.items[0]))
  input.assets[0] = url('AAAB')
  delete input.items[0]!.asset
  input.items.push({ id: 'user-raycast:legacy:third' })
  assert.equal(result?.assets[0], url('AAAA'))
  assert.equal(result?.items.length, 2)
  assert.equal(result?.items[0]?.asset, 0)
})

test('result image patch supports renderer-keyed assets and reset rows with no asset fields', () => {
  const result = snapshotLauncherResultImagePatch({
    resultSetId: 'launcher-results:4', assets: [url('AAAB')], items: [
      { id: firstId, imageKey: 'custom-symbol' }, { id: fallbackId },
    ],
  })
  assert.deepEqual(result?.items, [{ id: firstId, imageKey: 'custom-symbol' }, { id: fallbackId }])
  assert.equal(Object.hasOwn(result?.items[1] ?? {}, 'asset'), false, 'an omitted asset represents clearing the current image URL')
})

test('result image patch enforces asset, item, identity, and PNG data URL bounds', () => {
  const assets = Array.from({ length: 128 }, (_, index) => url(`${index.toString(16).padStart(2, '0')}AA`))
  const items = Array.from({ length: 200 }, (_, index) => ({ id: `user-raycast:legacy:command${index}`, asset: index % 128 }))
  const exactMaximum = snapshotLauncherResultImagePatch({ resultSetId: `launcher-results:${'1'.repeat(47)}`, assets, items })
  assert.equal(exactMaximum?.assets.length, 128)
  assert.equal(exactMaximum?.items.length, 200)
  assert.equal(exactMaximum?.resultSetId.length, 64)
  assert.equal(snapshotLauncherResultImagePatch({ resultSetId: 'launcher-results:1', assets: [...assets, url('zzzz')], items: [] }), undefined)
  assert.equal(snapshotLauncherResultImagePatch({ resultSetId: 'launcher-results:1', assets: [url('AAAA')], items: [...items, { id: 'user-raycast:legacy:extra' }] }), undefined)
  assert.equal(snapshotLauncherResultImagePatch({ resultSetId: 'launcher-results:1', assets: [url('AAAA')], items: [{ id: firstId, asset: 1 }] }), undefined)
  assert.equal(snapshotLauncherResultImagePatch({ resultSetId: 'launcher-results:1', assets: [url('AAAA'), url('AAAA')], items: [] }), undefined)
  assert.equal(snapshotLauncherResultImagePatch({ resultSetId: 'launcher-results:1', assets: [url('A'.repeat(87_480))], items: [] }), undefined)
  assert.equal(snapshotLauncherResultImagePatch({ resultSetId: 'launcher-results:1', assets: [url('A'.repeat(87_476))], items: [] })?.assets[0]?.length, 87_498)
})

test('result image patch rejects malformed selectors, image keys, URLs, duplicate IDs, and authority fields', () => {
  const invalid = [
    patch({ resultSetId: 'launcher-results:0' }), patch({ resultSetId: `launcher-results:${'1'.repeat(48)}` }),
    patch({ resultSetId: 'launcher-results:1', actionId: 'private' }), patch({ assets: ['data:image/jpeg;base64,AAAA'] }),
    patch({ assets: ['data:image/png;base64,AAAA='] }), patch({ assets: ['data:image/png;base64,AA A'] }),
    patch({ assets: ['data:image/png;base64,'] }), patch({ assets: [url('AAAA'), url('AAAA')], items: [] }),
    patch({ items: [{ id: firstId }, { id: firstId }] }), patch({ items: [{ id: 'user-raycast:Legacy:run' }] }),
    patch({ items: [{ id: 'user-raycast:legacy:bad command' }] }), patch({ items: [{ id: firstId, imageKey: 'Bad-Key' }] }),
    patch({ items: [{ id: firstId, imageKey: 'a'.repeat(65) }] }), patch({ items: [{ id: firstId, asset: -1 }] }),
    patch({ items: [{ id: firstId, asset: 0.5 }] }), patch({ items: [{ id: firstId, asset: Number.MAX_SAFE_INTEGER + 1 }] }),
    patch({ items: [{ id: firstId, actionId: 'action', callback: 'private' }] }),
  ]
  for (const value of invalid) assert.equal(snapshotLauncherResultImagePatch(value), undefined)
})

test('result image patch rejects getters, sparse and exotic arrays, symbols, and hostile traps without evaluating getters', () => {
  let reads = 0
  const getter = Object.defineProperty({ resultSetId: 'launcher-results:1', assets: [url('AAAA')], items: [] }, 'resultSetId', {
    enumerable: true, get() { reads++; return 'launcher-results:1' },
  })
  assert.equal(snapshotLauncherResultImagePatch(getter), undefined)
  assert.equal(reads, 0)
  const itemGetter = Object.defineProperty({ id: firstId }, 'imageKey', { enumerable: true, get() { reads++; return 'icon' } })
  assert.equal(snapshotLauncherResultImagePatch(patch({ items: [itemGetter] })), undefined)
  assert.equal(reads, 0)
  const sparse = new Array(1)
  assert.equal(snapshotLauncherResultImagePatch(patch({ assets: sparse })), undefined)
  assert.equal(snapshotLauncherResultImagePatch(patch({ [Symbol('extra')]: true })), undefined)
  assert.equal(snapshotLauncherResultImagePatch(patch({ assets: new Proxy([], { ownKeys() { throw Error('private') } }) })), undefined)
  assert.equal(snapshotLauncherResultImagePatch(new Proxy({}, { getPrototypeOf() { throw Error('private') } })), undefined)
})
