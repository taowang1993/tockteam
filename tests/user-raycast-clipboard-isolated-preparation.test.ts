import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  publishPreparedUserRaycastClipboard,
  withIsolatedUserRaycastClipboardPreparation,
  type UserRaycastClipboardImagePreparer,
} from '../src/user-raycast-mac-clipboard.ts'

type NativeBridge = Parameters<typeof withIsolatedUserRaycastClipboardPreparation>[0]
type Preparer = Parameters<typeof withIsolatedUserRaycastClipboardPreparation>[1]
const textWire = JSON.stringify({ kind: 'copy', content: { text: 'Plain text' }, concealed: false })
const fileWire = JSON.stringify({ kind: 'copy', content: { file: '/tmp/fixture-image.png' }, concealed: false })
const image = Buffer.from([73, 73, 42, 0, 8, 0, 0, 0])

function fixture(options: {
  current?: () => boolean
  basePrepare?: NativeBridge['prepare']
  workerPrepare?: Preparer['prepareImage']
  attach?: NativeBridge['attachPreparedImage']
  discardAfterCleanup?: Preparer['discardAfterCleanup']
} = {}) {
  const calls: string[] = []
  let current = true
  const receipt = Object.freeze({ receipt: 'main-native' })
  const bridge: NativeBridge = {
    async prepare(wire) { calls.push(`base-prepare:${wire}`); return options.basePrepare ? options.basePrepare(wire) : receipt },
    write(prepared) { calls.push('native-write'); assert.equal(prepared, receipt); return true },
    discard(prepared) { calls.push('native-discard'); assert.equal(prepared, receipt) },
    attachPreparedImage(prepared, bytes) { calls.push('attach-image'); assert.equal(prepared, receipt); assert.equal(bytes, image); options.attach?.(prepared, bytes) },
  }
  const preparer: UserRaycastClipboardImagePreparer = {
    runPreparation: work => work(() => true),
    async prepareImage(wire, isCurrent) {
      calls.push(`worker-prepare:${wire}`)
      assert.equal(isCurrent(), options.current ? options.current() : current)
      return options.workerPrepare ? options.workerPrepare(wire, isCurrent) : undefined
    },
    discardAfterCleanup(discard) {
      calls.push('defer-discard')
      if (options.discardAfterCleanup) options.discardAfterCleanup(discard)
      else discard()
    },
  }
  const wrapped = withIsolatedUserRaycastClipboardPreparation(bridge, preparer, options.current ?? (() => current))
  const publish = (wire: string, isCurrent = options.current ?? (() => current)) => publishPreparedUserRaycastClipboard(wire, isCurrent, wrapped)
  return { calls, publish, receipt, setCurrent(value: boolean) { current = value }, wrapped }
}

test('text, HTML and clear skip the image worker and preserve the native receipt', async () => {
  for (const wire of [
    textWire,
    JSON.stringify({ kind: 'copy', content: { text: 'Rich', html: '<p>Rich</p>' }, concealed: false }),
    JSON.stringify({ kind: 'clear' }),
  ]) {
    const f = fixture()
    assert.equal(await f.publish(wire), true)
    assert.deepEqual(f.calls, [`base-prepare:${wire}`, 'native-write', 'native-discard'])
  }
})

test('a file request without an image fallback keeps the exact main receipt', async () => {
  const f = fixture()
  assert.equal(await f.publish(fileWire), true)
  assert.deepEqual(f.calls, [`base-prepare:${fileWire}`, `worker-prepare:${fileWire}`, 'native-write', 'native-discard'])
})

test('initial staleness and invalid or oversized wires skip base preparation', async () => {
  const stale = fixture({ current: () => false })
  await assert.rejects(stale.publish(textWire), /no longer current/)
  assert.deepEqual(stale.calls, [])
  for (const wire of ['not JSON', JSON.stringify({ kind: 'clear', extra: true }), 'x'.repeat(131073)]) {
    const f = fixture()
    await assert.rejects(f.publish(wire), /Invalid Clipboard preparation request/)
    assert.deepEqual(f.calls, [])
  }
})

test('stale currentness after base preparation discards the acquired receipt without publication', async () => {
  let release!: (value: unknown) => void, started!: () => void, live = true
  const ready = new Promise<void>(resolve => { started = resolve })
  const f = fixture({ current: () => live, basePrepare: wire => { void wire; started(); return new Promise(resolve => { release = resolve }) } })
  const pending = f.publish(textWire)
  await ready; live = false; release(f.receipt)
  await assert.rejects(pending, /preparation is no longer current/)
  assert.deepEqual(f.calls.slice(1), ['defer-discard', 'native-discard'])
  assert.equal(f.calls.includes('native-write'), false)
})

test('stale currentness after worker retirement discards without attaching or publishing', async () => {
  let release!: (value: Buffer | undefined) => void, started!: () => void, live = true
  const ready = new Promise<void>(resolve => { started = resolve })
  const f = fixture({ current: () => live, workerPrepare: wire => { void wire; started(); return new Promise(resolve => { release = resolve }) } })
  const pending = f.publish(fileWire)
  await ready; live = false; release(image)
  await assert.rejects(pending, /preparation is no longer current/)
  assert.deepEqual(f.calls.slice(2), ['defer-discard', 'native-discard'])
  assert.equal(f.calls.includes('attach-image'), false)
  assert.equal(f.calls.includes('native-write'), false)
})

test('currentness revoked during image attachment discards without publication', async () => {
  let live = true
  const f = fixture({ current: () => live, workerPrepare: async () => image, attach: () => { live = false } })
  await assert.rejects(f.publish(fileWire), /preparation is no longer current/)
  assert.deepEqual(f.calls.slice(2), ['attach-image', 'defer-discard', 'native-discard'])
  assert.equal(f.calls.includes('native-write'), false)
})

test('worker failure retains the native receipt until cleanup is confirmed', async () => {
  let cleanup!: () => void, current!: () => boolean
  const f = fixture({
    workerPrepare: async (_wire, isCurrent) => { current = isCurrent; throw Error('Isolated image worker failed') },
    discardAfterCleanup: discard => { cleanup = discard },
  })
  await assert.rejects(f.publish(fileWire), /Isolated image worker failed/)
  assert.equal(current!(), true)
  assert.equal(f.calls.includes('native-discard'), false)
  assert.equal(f.calls.includes('native-write'), false)
  assert.equal(typeof cleanup, 'function')
  cleanup!()
  assert.equal(f.calls.filter(call => call === 'native-discard').length, 1)
})

test('a rejected base preparation has no receipt for the wrapper to release', async () => {
  const f = fixture({ basePrepare: async () => { throw Error('Native base prepare failed') } })
  await assert.rejects(f.publish(textWire), /Native base prepare failed/)
  assert.deepEqual(f.calls, [`base-prepare:${textWire}`])
})

test('attachment refusal releases the base receipt once and never publishes', async () => {
  const f = fixture({ workerPrepare: async () => image, attach: () => { throw Error('Image attachment refused') } })
  await assert.rejects(f.publish(fileWire), /Image attachment refused/)
  assert.deepEqual(f.calls.slice(2), ['attach-image', 'defer-discard', 'native-discard'])
  assert.equal(f.calls.includes('native-write'), false)
})
