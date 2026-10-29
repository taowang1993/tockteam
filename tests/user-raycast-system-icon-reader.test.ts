import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'
import { createUserRaycastApplicationReader, type NativeApplicationRequest } from '../src/user-raycast-applications.ts'
import { isUserRaycastApplicationLookup } from '../src/user-raycast-contract.ts'

const systemIconPath = '/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/ExecutableBinaryIcon.icns'
const request = { kind: 'system-icon', path: systemIconPath } as const
const makeReader = (query: (request: NativeApplicationRequest, signal: AbortSignal) => Promise<unknown>, platform: NodeJS.Platform = 'darwin') =>
  createUserRaycastApplicationReader({ helperPath: '/fixture/helper', roots: () => [], platform, query })
const lookup = (reader: ReturnType<typeof makeReader>, value: unknown, current: () => boolean = () => true, signal = new AbortController().signal) =>
  reader.forSession('view')(value as never, current, signal)

test('the lookup contract admits the fixed macOS system icon path', async () => {
  assert.equal(isUserRaycastApplicationLookup(request), true)
  const otherFlatIcon = { kind: 'system-icon', path: '/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/Application Icon 2.icns' } as const
  assert.equal(isUserRaycastApplicationLookup(otherFlatIcon), true)
  const received: unknown[] = []
  const reader = makeReader(async value => { received.push(value); return { source: fileIconPNG } })
  try {
    assert.equal(await lookup(reader, request), fileIconPNG)
    assert.equal(await lookup(reader, otherFlatIcon), fileIconPNG)
    assert.deepEqual(received, [request, otherFlatIcon])
    assert.equal(Object.isFrozen(received[0]), true)
  } finally { await reader.close() }
})

test('system icon paths outside the exact flat ICNS allowlist reject before dispatch', async () => {
  const invalid = [
    '/System/Library/CoreServices/Other.icns',
    '/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/Nested/Icon.icns',
    '/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/./ExecutableBinaryIcon.icns',
    '/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/../ExecutableBinaryIcon.icns',
    '/System//Library/CoreServices/CoreTypes.bundle/Contents/Resources/ExecutableBinaryIcon.icns',
    '/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/ExecutableBinaryIcon.icns/',
    '/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources\\ExecutableBinaryIcon.icns',
    '/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/ExecutableBinaryIcon.png',
    '/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/ExecutableBinaryIcon.ICNS',
    '/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/Éxecutable.icns',
    '/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/Icon\0.icns',
    `/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/${'a'.repeat(129)}.icns`,
  ]
  let calls = 0
  const reader = makeReader(async () => { calls++; return { source: fileIconPNG } })
  try {
    for (const path of invalid) {
      const value = { kind: 'system-icon', path }
      assert.equal(isUserRaycastApplicationLookup(value), false, path)
      await assert.rejects(lookup(reader, value))
    }
    assert.equal(calls, 0)
  } finally { await reader.close() }
})

test('system icon artwork must pass the existing PNG validator and failures stay generic', async () => {
  const reader = makeReader(async () => ({ source: 'data:image/png;base64,AA==' }))
  try { await assert.rejects(lookup(reader, request), /invalid artwork/i) }
  finally { await reader.close() }

  const failed = makeReader(async () => { throw new Error('private provider detail') })
  try {
    await assert.rejects(lookup(failed, request), error => (error as Error).message === 'File icon could not be read')
  } finally { await failed.close() }
})

test('system icon reads reject on unsupported platforms without calling the provider', async () => {
  let calls = 0
  const reader = makeReader(async () => { calls++; return { source: fileIconPNG } }, 'linux')
  try {
    await assert.rejects(lookup(reader, request), /unsupported/i)
    assert.equal(calls, 0)
  } finally { await reader.close() }
})

test('owner loss or abort before queued system icon dispatch prevents the query', async () => {
  for (const retirement of ['stale', 'abort'] as const) {
    let current = true, calls = 0
    const controller = new AbortController()
    const reader = makeReader(async () => { calls++; return { source: fileIconPNG } })
    try {
      const pending = lookup(reader, request, () => current, controller.signal)
      if (retirement === 'stale') current = false
      else controller.abort()
      await assert.rejects(pending, /current/i)
      assert.equal(calls, 0)
    } finally { await reader.close() }
  }
})

test('stale and aborted owners cannot publish an in-flight system icon result', async () => {
  for (const retirement of ['stale', 'abort'] as const) {
    let release!: (value: unknown) => void
    let started!: () => void
    const entered = new Promise<void>(resolve => { started = resolve })
    const reader = makeReader(async () => { started(); return new Promise(resolve => { release = resolve }) })
    const controller = new AbortController()
    let current = true
    const pending = lookup(reader, request, () => current, controller.signal)
    try {
      await entered
      if (retirement === 'stale') current = false
      else controller.abort()
      release({ source: fileIconPNG })
      await assert.rejects(pending, /current/i)
    } finally { if (release) release({ source: fileIconPNG }); await reader.close() }
  }
})

test('close aborts lifetime, retains an in-flight system icon read until settle, and rejects later reads', async () => {
  let release!: (value: unknown) => void
  let querySignal!: AbortSignal
  let started!: () => void
  const entered = new Promise<void>(resolve => { started = resolve })
  const reader = makeReader(async (_request, signal) => {
    querySignal = signal
    started()
    return new Promise(resolve => { release = resolve })
  })
  const pending = lookup(reader, request)
  await entered
  let closeFinished = false
  const closing = reader.close().then(() => { closeFinished = true })
  try {
    assert.equal(querySignal.aborted, true)
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(closeFinished, false)
  } finally { release({ source: fileIconPNG }) }
  await assert.rejects(pending, /closed|current/i)
  await closing
  assert.equal(closeFinished, true)
  await assert.rejects(lookup(reader, request), /closed/i)
})
