import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { crc32, deflateSync } from 'node:zlib'
import test from 'node:test'
import { launcherExtensionIconInstallation, snapshotLauncherExtensionIcons } from '../src/launcher-extension-icons.ts'
import type { LauncherInternalResultItem } from '../src/launcher-actions.ts'

function chunk(type: string, payload: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), payload]), result = Buffer.alloc(payload.length + 12)
  result.writeUInt32BE(payload.length); body.copy(result, 4); result.writeUInt32BE(crc32(body), payload.length + 8)
  return result
}
function png(width = 80, height = 80): Buffer {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.alloc(height * (width * 4 + 1)))), chunk('IEND', Buffer.alloc(0))])
}
const validPNG = png(), imageUrl = `data:image/png;base64,${validPNG.toString('base64')}`
const icon = () => ({ installationId: 'legacy', imageUrl })

test('prepared icon rows are bounded, independently snapshotted and immutable', () => {
  const source = [icon()], result = snapshotLauncherExtensionIcons(source)
  assert.ok(result)
  source[0]!.installationId = 'a'.repeat(64); source.length = 0
  assert.deepEqual(result, [{ installationId: 'legacy', imageUrl }])
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result[0]))
  const maximum = Array.from({ length: 128 }, (_, i) => ({ installationId: i.toString(16).padStart(64, '0'), imageUrl }))
  assert.equal(snapshotLauncherExtensionIcons(maximum)?.length, 128)
  assert.equal(snapshotLauncherExtensionIcons([...maximum, { installationId: 'legacy', imageUrl }]), undefined)
  assert.deepEqual(snapshotLauncherExtensionIcons([]), [])
})

test('invalid selectors, duplicate rows, exotic records and malformed arrays fail closed', () => {
  for (const input of [null, {}, [null], [icon(), icon()], [{ ...icon(), installationId: 'a/b' }],
    [{ ...icon(), installationId: 'A'.repeat(64) }], [{ ...icon(), extra: true }],
    [{ ...icon(), [Symbol('extra')]: true }], new Array(1), Object.assign([icon()], { extra: true }),
    [Object.create(icon())], runInNewContext('[]')]) assert.equal(snapshotLauncherExtensionIcons(input), undefined)
  assert.ok(snapshotLauncherExtensionIcons([Object.assign(Object.create(null), icon())]))
})

test('getter records are rejected without reads and hostile traps are contained', () => {
  let reads = 0
  const record = { installationId: 'legacy', get imageUrl() { reads++; throw Error('/private/getter') } }
  const array: unknown[] = []
  Object.defineProperty(array, '0', { enumerable: true, get() { reads++; throw Error('/private/index') } })
  assert.equal(snapshotLauncherExtensionIcons([record]), undefined)
  assert.equal(snapshotLauncherExtensionIcons(array), undefined)
  assert.equal(snapshotLauncherExtensionIcons([new Proxy({}, { ownKeys() { throw Error('/private/keys') } })]), undefined)
  assert.equal(snapshotLauncherExtensionIcons(new Proxy([], { getPrototypeOf() { throw Error('/private/prototype') } })), undefined)
  assert.equal(reads, 0)
})

test('only exact canonical bounded 80px PNG data is admitted', () => {
  const corrupt = Buffer.from(validPNG)
  corrupt.writeUInt8(corrupt.readUInt8(corrupt.length - 1) ^ 1, corrupt.length - 1)
  const metadata = Buffer.concat([validPNG.subarray(0, 33), chunk('tEXt', Buffer.from('Note\0Metadata')), validPNG.subarray(33)])
  for (const source of ['https://example.test/icon.png', 'file:///private/icon.png', imageUrl + '\n',
    imageUrl + '=', imageUrl.replace('image/png', 'image/jpeg'), 'data:image/png;base64,AAAA',
    ...[corrupt, metadata, png(79, 80), png(80, 0), png(1025, 1), Buffer.concat([validPNG, Buffer.alloc(65537)])]
      .map(bytes => 'data:image/png;base64,' + bytes.toString('base64'))]) {
    assert.equal(snapshotLauncherExtensionIcons([{ installationId: 'legacy', imageUrl: source }]), undefined)
  }
})

test('inheritance requires both the private marker and an exact installed result selector', () => {
  const base: LauncherInternalResultItem = {
    id: 'user-raycast:legacy:Run_1', name: 'Run', description: '', sourceExtension: 'User Extensions', inheritsExtensionIcon: true,
    defaultAction: { handlerKey: 'inert', argument: '', description: 'Open Command' },
  }
  assert.equal(launcherExtensionIconInstallation(base), 'legacy')
  assert.equal(launcherExtensionIconInstallation({ ...base, id: `user-raycast-fallback:${'a'.repeat(64)}:Run_1` }), 'a'.repeat(64))
  for (const id of ['user-raycast:legacy:', 'user-raycast:legacy:../run', 'user-raycast:legacy:run:extra',
    'user-raycast:other:run', `user-raycast:${'A'.repeat(64)}:run`, 'application:legacy:run']) {
    assert.equal(launcherExtensionIconInstallation({ ...base, id }), undefined)
  }
  assert.equal(launcherExtensionIconInstallation({ ...base, inheritsExtensionIcon: false }), undefined)
  const unmarked = { ...base }
  delete unmarked.inheritsExtensionIcon
  assert.equal(launcherExtensionIconInstallation(unmarked), undefined)
  assert.equal(launcherExtensionIconInstallation({ ...base, sourceExtension: 'Workflow' }), undefined)
})
