import assert from 'node:assert/strict'
import { setImmediate as turn } from 'node:timers/promises'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { createUserRaycastMarkdownImageResources } from '../src/user-raycast-markdown-image-resources.ts'
import { userRaycastImageResourceTarget } from '../src/user-raycast-image-resource-target.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'

const target = (path: string) => userRaycastImageResourceTarget({ fileIcon: path }, '/not-read').target
const systemTarget = userRaycastImageResourceTarget('/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/ExecutableBinaryIcon.icns', '/not-read').target
const wait = async (check: () => boolean): Promise<void> => {
  for (let count = 0; count < 100 && !check(); count++) await turn()
  assert.ok(check())
}

test('system artwork shares image ownership and has no file-icon or network fallback', async t => {
  let reads = 0
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, {
    systemIcon: async path => { reads++; assert.equal(path, systemTarget.source); return fileIconPNG },
    fileIcon: async () => { throw Error('Wrong image reader') }, fetch: async () => { throw Error('Unexpected network') },
  })
  t.after(() => resources.close())
  assert.equal(resources.read(systemTarget).status, 'loading')
  resources.prepare([systemTarget]); await turn(); assert.equal(reads, 0)
  resources.commit([systemTarget]); await wait(() => resources.read(systemTarget).status === 'ready')
  assert.deepEqual(resources.read(systemTarget), { status: 'ready', source: fileIconPNG })
  assert.equal(reads, 1)
})

test('missing system artwork becomes unavailable and retired reads cannot replace its owner', async t => {
  let release!: (value: unknown) => void, signal!: AbortSignal
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, {
    systemIcon: async (_path, owner) => { signal = owner; return new Promise(resolve => { release = resolve }) },
  })
  t.after(() => resources.close())
  resources.read(systemTarget); resources.commit([systemTarget]); await wait(() => !!release)
  resources.commit([]); assert.equal(signal.aborted, true)
  release(fileIconPNG); await turn()
  assert.equal(resources.read(systemTarget).status, 'loading')
  resources.commit([systemTarget]); await turn(); release(undefined)
  await wait(() => resources.read(systemTarget).status === 'unavailable')
})

test('Finder resources deduplicate paths and start only after the owning packet commits', async t => {
  let calls = 0
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, { fileIcon: async () => { calls++; return fileIconPNG } })
  t.after(() => resources.close())
  const icon = target('/fixture/App.app')
  assert.equal(resources.read(icon).status, 'loading')
  resources.prepare([icon]); await turn(); assert.equal(calls, 0)
  resources.commit([]); await turn(); assert.equal(calls, 0)
  resources.read(icon); resources.read(target('/fixture/App.app')); resources.commit([icon])
  await wait(() => resources.read(icon).status === 'ready')
  assert.deepEqual(resources.read(icon), { status: 'ready', source: fileIconPNG })
  resources.commit([icon]); await turn(); assert.equal(calls, 1)
})

test('removing a queued Finder resource before dispatch starts no private read', async t => {
  let calls = 0
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, { fileIcon: async () => { calls++; return fileIconPNG } })
  t.after(() => resources.close())
  const icon = target('/fixture/App.app')
  resources.read(icon); resources.commit([icon]); resources.commit([])
  await turn(); assert.equal(calls, 0)
})

test('Finder and HTTP image resources share the same four-flight queue', async t => {
  const calls: string[] = [], signals: AbortSignal[] = [], releases: Array<() => void> = []
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, {
    fileIcon: (path, signal) => { calls.push(path); signals.push(signal); return new Promise(resolve => releases.push(() => resolve(fileIconPNG))) },
    fetch: async (source, options) => { calls.push(String(source)); signals.push(options!.signal!); return new Promise(resolve => releases.push(() => resolve(new Response(Buffer.from(fileIconPNG.split(',')[1]!, 'base64'))))) },
  })
  t.after(async () => { resources.close(); releases.forEach(release => release()); await turn() })
  const targets = [target('/fixture/One.app'), target('/fixture/Two.app'), userRaycastImageResourceTarget('https://image.example.test/three.png', '/not-read').target,
    target('/fixture/Four.app'), userRaycastImageResourceTarget('https://image.example.test/five.png', '/not-read').target]
  targets.forEach(value => resources.read(value)); resources.commit(targets)
  await wait(() => calls.length === 4)
  assert.equal(calls.includes('https://image.example.test/five.png'), false)
  // The existing work meter reserves 64 KiB per flight. A partial refund cannot
  // reserve a fifth full image while the other three reservations remain live.
  releases.slice(0, 4).forEach(release => release()); await wait(() => calls.length === 5)
  resources.close()
  assert.equal(signals[4]!.aborted, true)
  assert.ok(signals.slice(0, 4).every(signal => !signal.aborted))
})

test('retiring and reinserting the same path ignores a late reply from its previous owner', async t => {
  const signals: AbortSignal[] = [], releases: Array<(value: unknown) => void> = []
  let changes = 0
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => { changes++ }, { fileIcon: (_path, signal) => {
    signals.push(signal); return new Promise(resolve => releases.push(resolve))
  } })
  t.after(async () => { resources.close(); releases.forEach(release => release(fileIconPNG)); await turn() })
  const icon = target('/fixture/App.app')
  resources.read(icon); resources.commit([icon]); await wait(() => releases.length === 1)
  resources.commit([]); assert.equal(signals[0]!.aborted, true)
  resources.read(icon); resources.commit([icon]); await wait(() => releases.length === 2)
  releases[1]!(fileIconPNG); await wait(() => resources.read(icon).status === 'ready')
  const before = changes
  releases[0]!('invalid old reply'); await turn(); await turn()
  assert.deepEqual(resources.read(icon), { status: 'ready', source: fileIconPNG })
  assert.equal(changes, before)
})

test('queued Finder work expires at its original deadline even when an adapter ignores abort', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
  const signals: AbortSignal[] = [], releases: Array<(value: unknown) => void> = []
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, { timeoutMs: 15, fileIcon: (_path, signal) => {
    signals.push(signal); return new Promise(resolve => releases.push(resolve))
  } })
  t.after(async () => { resources.close(); releases.forEach(release => release(fileIconPNG)); await turn() })
  const targets = Array.from({ length: 5 }, (_, index) => target(`/fixture/${index}.app`))
  targets.forEach(value => resources.read(value)); resources.commit(targets)
  await wait(() => signals.length === 4)
  t.mock.timers.tick(15)
  await wait(() => targets.every(value => resources.read(value).status === 'unavailable'))
  assert.equal(signals.length, 4); assert.ok(signals.every(signal => signal.aborted))
})

test('missing or malformed Finder providers become unavailable image resources', async t => {
  for (const value of [undefined, { source: fileIconPNG }, 'file:///private/icon.png', fileIconPNG.replace('image/png', 'image/jpeg')]) {
    const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, value === undefined ? {} : { fileIcon: async () => value })
    t.after(() => resources.close())
    const icon = target('/fixture/App.app')
    resources.read(icon); resources.commit([icon])
    await wait(() => resources.read(icon).status === 'unavailable')
  }
})

test('Finder PNGs share the encoded work and retained byte allowance and recover after retirement', async t => {
  const png = Buffer.from(fileIconPNG.split(',')[1]!, 'base64')
  const metadata = Buffer.alloc(32768 - png.length, 120)
  metadata.writeUInt32BE(metadata.length - 12, 0); metadata.write('tEXtnote\0', 4)
  metadata.writeUInt32BE(crc32(metadata.subarray(4, -4)), metadata.length - 4)
  const source = `data:image/png;base64,${Buffer.concat([png.subarray(0, -12), metadata, png.subarray(-12)]).toString('base64')}`
  let calls = 0
  const resources = createUserRaycastMarkdownImageResources('/not-read', () => {}, { fileIcon: async () => { calls++; return source } })
  t.after(() => resources.close())
  const icons = Array.from({ length: 6 }, (_, index) => target(`/fixture/${index}.app`))
  icons.forEach(icon => resources.read(icon)); resources.commit(icons)
  await wait(() => icons.every(icon => resources.read(icon).status !== 'loading'))
  assert.ok(icons.slice(0, 5).every(icon => resources.read(icon).status === 'ready'))
  assert.deepEqual(resources.read(icons[5]!), { status: 'unavailable' }); assert.equal(calls, 6)
  resources.commit(icons); await turn(); assert.equal(calls, 6, 'An unchanged frame cannot restart exhausted image work')
  resources.commit(icons.slice(1))
  await wait(() => resources.read(icons[5]!).status === 'ready')
  assert.equal(calls, 7)
  assert.ok(icons.slice(1).every(icon => resources.read(icon).status === 'ready'))
})
