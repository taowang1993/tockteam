import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUserRaycastSelectedTextReader } from '../src/user-raycast-selected-text.ts'

const finder = { pid: 101, startedAt: 1700000000123456, bundleId: 'com.apple.finder', path: '/System/Library/CoreServices/Finder.app' }
const signal = (): AbortSignal => new AbortController().signal

test('Finder paths use the exact captured System Finder target and keep empty selections', async t => {
  const requests: unknown[] = [], items = [{ path: '/fixture/Selected 李.txt' }]
  const reader = createUserRaycastSelectedTextReader({ helperPath: '/fixture/helper', platform: 'darwin', ownProcessId: 99, query: async request => {
    requests.push(request)
    return request.kind === 'selection-target' ? finder : requests.length === 2 ? items : []
  } })
  t.after(() => reader.close())
  await reader.capture()
  const read = reader.forSession('view')
  assert.deepEqual(await read({ kind: 'finder' }, () => true, signal()), items)
  assert.deepEqual(await read({ kind: 'finder' }, () => true, signal()), [])
  assert.deepEqual(requests, [{ kind: 'selection-target', excludeProcessId: 99 }, { kind: 'selected-finder-items', target: finder }, { kind: 'selected-finder-items', target: finder }])
})

for (const target of [{ ...finder, bundleId: 'example.Editor' }, { ...finder, path: '/fixture/Impostor.app' }]) test('a non-System-Finder captured target cannot trigger a Finder query', async t => {
  let queries = 0
  const reader = createUserRaycastSelectedTextReader({ helperPath: '/fixture/helper', platform: 'darwin', ownProcessId: 99, query: async request => { queries++; return request.kind === 'selection-target' ? target : [] } })
  t.after(() => reader.close())
  await reader.capture()
  await assert.rejects(reader.forSession('view')({ kind: 'finder' }, () => true, signal()), /Finder.*frontmost|frontmost.*Finder/)
  assert.equal(queries, 1)
})
