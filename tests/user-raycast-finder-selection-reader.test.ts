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

test('foreground sessions keep their original target while menu and background reads capture Finder afresh', async t => {
  let frontmost = { ...finder, bundleId: 'example.Editor', path: '/fixture/Editor.app' }
  const requests: unknown[] = [], items = [{ path: '/fixture/Fresh.txt' }]
  const reader = createUserRaycastSelectedTextReader({ helperPath: '/fixture/helper', platform: 'darwin', ownProcessId: 99, query: async request => {
    requests.push(request); return request.kind === 'selection-target' ? frontmost : items
  } })
  t.after(() => reader.close())
  await reader.capture()
  const foreground = reader.forSession('view')
  frontmost = { ...finder }
  await assert.rejects(foreground({ kind: 'finder' }, () => true, signal()), /Finder.*frontmost/)
  for (const read of [reader.forSession('menu-bar'), reader.forSession('no-view', 'background')]) {
    assert.deepEqual(await read({ kind: 'finder' }, () => true, signal()), items)
  }
  assert.equal(requests.length, 5)
})

test('Finder permission failures stay distinct and never expose helper diagnostics', async t => {
  let result: unknown = { unavailable: 'permission' }
  const reader = createUserRaycastSelectedTextReader({ helperPath: '/fixture/private-helper', platform: 'darwin', ownProcessId: 99, query: async request => {
    if (request.kind === 'selection-target') return finder
    if (result instanceof Error) throw result
    return result
  } })
  t.after(() => reader.close())
  await reader.capture()
  const read = reader.forSession('view')
  await assert.rejects(read({ kind: 'finder' }, () => true, signal()), /Automation permission.*Finder/)
  result = { unavailable: 'target' }
  await assert.rejects(read({ kind: 'finder' }, () => true, signal()), /target is unavailable/)
  result = Error('Private pid101 /fixture/private-helper: selected secret path')
  await assert.rejects(read({ kind: 'finder' }, () => true, signal()), error => error instanceof Error && error.message === 'Selection could not be read from the captured application')
})

test('opening replacement and lost currentness reject late Finder path records', async t => {
  let release!: (value: unknown) => void, started!: () => void
  const pending = new Promise(resolve => { release = resolve }), reading = new Promise<void>(resolve => { started = resolve })
  let current = true, held = true
  const reader = createUserRaycastSelectedTextReader({ helperPath: '/fixture/helper', platform: 'darwin', ownProcessId: 99, query: async request => {
    if (request.kind === 'selection-target') return finder
    if (held) { started(); return pending }
    current = false; return [{ path: '/fixture/No-Longer-Current' }]
  } })
  t.after(() => reader.close())
  await reader.capture()
  const old = reader.forSession('view')({ kind: 'finder' }, () => current, signal())
  await reading
  reader.clear(); release([{ path: '/fixture/Old-Opening' }])
  await assert.rejects(old, /no longer current/)
  await reader.capture(); held = false
  await assert.rejects(reader.forSession('view')({ kind: 'finder' }, () => current, signal()), /no longer current/)
})
