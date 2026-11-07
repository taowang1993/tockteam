import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { createSavedMenuComparisonObserver } from './saved-menu-comparison-observer.mjs'

const count = 64
const expectedTitles = Array.from({ length: count }, (_, index) => 'Saved benchmark-' + String(index).padStart(3, '0'))
const pngMagic = Buffer.from('89504e470d0a1a0a', 'hex')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')

export async function measureElectronSavedMenus({ createMenus, catalog, probe, createNative, nativeImage, current, resourceCheck }) {
  const handles = [], iconMs = []
  const callbacks = { clicks: 0, tracking: 0, open: 0, send: 0 }
  let firstError
  const now = () => performance.now()
  const observer = createSavedMenuComparisonObserver({
    ensureCurrent: () => assert.equal(current(), true, 'Owned Main retired during measurement'),
    performance, setImmediate, clearImmediate,
  })
  resourceCheck('before-restore')
  const menus = createMenus({
    catalog,
    icon(bytes) {
      const started = now()
      const image = nativeImage.createFromBuffer(bytes).resize({ width: 36, height: 36 })
      if (image.isEmpty()) throw new Error('Approved menu icon is invalid')
      const png = image.toPNG()
      iconMs.push(now() - started)
      return png
    },
    createNative(click, track) {
      if (firstError) throw firstError
      assert.ok(handles.length < count, '64 native controllers are admitted')
      if (handles.length === 0) resourceCheck('before-native-create')
      const started = now()
      const controller = createNative(
        (...args) => { callbacks.clicks++; click(...args) },
        (...args) => { callbacks.tracking++; track(...args) },
      )
      const observed = { constructorMs: now() - started, closeAttempts: 0 }
      handles.push(observed)
      return {
        update(wire) {
          assert.equal(observed.wire, undefined, 'Only the initial native update is admitted')
          assert.ok(typeof wire === 'string' && Buffer.byteLength(wire) <= 65536, 'Native wire exceeds its bound')
          const start = now()
          controller.update(wire)
          observed.updateMs = now() - start
          observed.wire = wire
        },
        close() {
          observed.closeAttempts++
          const start = now()
          controller.close()
          observed.closeMs = now() - start
        },
      }
    },
    async open() { callbacks.open++; throw new Error('This saved-menu proof cannot launch a command') },
    send() { callbacks.send++; throw new Error('This saved-menu proof cannot send actions') },
    onTracking() { throw new Error('No live menu session is admitted') },
    onError(error) { firstError ??= error },
  })

  let wallMs, closeLoopMs
  const observation = await observer.measure(async () => {
    const started = now()
    try {
      const restored = await menus.restore(current)
      wallMs = now() - started
      return restored
    } finally {
      // Close in the restore continuation, before the observer waits for its next tick.
      const closing = now()
      menus.close()
      closeLoopMs = now() - closing
    }
  })
  resourceCheck('after-teardown')
  if (firstError) throw firstError
  assert.equal(observation.value, true)
  assert.deepEqual(callbacks, { clicks: 0, tracking: 0, open: 0, send: 0 })
  assert.equal(iconMs.length, count)
  assert.equal(handles.length, count)
  const buttons = handles.map(({ wire, closeAttempts, constructorMs, updateMs, closeMs }) => {
    assert.equal(closeAttempts, 1)
    assert.ok([constructorMs, updateMs, closeMs].every(ms => Number.isFinite(ms) && ms >= 0))
    const { generation, ...snapshot } = JSON.parse(wire)
    assert.match(generation, /^[0-9a-f-]{36}$/u)
    const { image, title, ...presentation } = snapshot
    assert.deepEqual(presentation, { tooltip: 'Saved Menu Help', symbol: 'circle', artwork: null, loading: false, busy: false, placeholder: true,
      rows: [{ kind: 'item', title: 'Loading…', subtitle: '', tooltip: '', symbol: '', artwork: null,
        alternate: false, key: '', modifiers: 0, eventId: '', children: [] }] })
    const png = Buffer.from(image, 'base64')
    assert.ok(png.length >= 33 && png.subarray(0, 8).equals(pngMagic) && png.toString('ascii', 12, 16) === 'IHDR')
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [36, 36])
    return { title, wireSha256: hash(JSON.stringify(snapshot)), constructorMs, updateMs, closeMs, closeAttempts }
  })
  assert.deepEqual(buttons.map(button => button.title).sort(), expectedTitles)
  const { status, fault, catalogCalls, publicationStarted, timings, spans } = probe.report('restored', count)
  assert.equal(status, 'complete')
  assert.equal(catalogCalls, count)
  assert.equal(timings.controller.count, count)
  assert.equal(spans.length, 579)
  const bytes = Buffer.from(JSON.stringify(spans))
  assert.ok(bytes.length <= 128 * 1024)
  const spansGzipBase64 = gzipSync(bytes).toString('base64')
  assert.ok(spansGzipBase64.length <= 24 * 1024)
  return { restored: true, wallMs, closeLoopMs, iconMs, buttons, callbacks,
    maxEventLoopGapThroughTeardownMs: observation.maxEventLoopGapMs, initialTimerLatenessMs: observation.initialTimerLatenessMs,
    timing: { status, fault, catalogCalls, publicationStarted, timings, spanCount: spans.length, spanBytes: bytes.length,
      spansSha256: hash(bytes), spansGzipBase64 } }
}
