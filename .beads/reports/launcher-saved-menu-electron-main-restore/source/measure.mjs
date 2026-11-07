import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

export const savedMenuTitles = Object.freeze(['Alpha Button', 'Zeta Button'])
export const savedMenuTooltip = 'Saved Menu Restore Proof'

export async function measureTwoSavedMenus({ createMenus, catalog, probe, createNative, nativeImage, current }) {
  const handles = [], iconMs = [], errors = []
  const callbacks = { clicks: 0, tracking: 0, open: 0, send: 0 }
  const now = () => performance.now()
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
      assert.ok(handles.length < 2, 'Two native controllers are admitted')
      const started = now()
      const controller = createNative(
        (...args) => { callbacks.clicks++; click(...args) },
        (...args) => { callbacks.tracking++; track(...args) },
      )
      const observed = { constructorMs: now() - started, update: [], closeAttempts: 0 }
      handles.push(observed)
      return {
        update(wire) {
          assert.ok(observed.update.length === 0 && typeof wire === 'string' && wire.length <= 65536, 'Only the initial bounded update is admitted')
          const start = now()
          controller.update(wire)
          observed.update.push({ ms: now() - start, wire })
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
    onError(error) { errors.push(error) },
  })

  let restored, wallMs
  const started = now()
  try {
    restored = await menus.restore(current)
    wallMs = now() - started
  } finally { menus.close() }
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(restored, true)
  assert.deepEqual(errors, [])
  assert.deepEqual(callbacks, { clicks: 0, tracking: 0, open: 0, send: 0 })
  assert.equal(iconMs.length, 2)
  assert.equal(handles.length, 2)
  const buttons = handles.map(handle => {
    assert.equal(handle.update.length, 1)
    assert.equal(handle.closeAttempts, 1)
    assert.ok(Number.isFinite(handle.closeMs) && handle.closeMs >= 0)
    const [{ wire, ms: updateMs }] = handle.update
    const { generation, ...snapshot } = JSON.parse(wire)
    assert.match(generation, /^[0-9a-f-]{36}$/u)
    const { image, title, ...presentation } = snapshot
    assert.deepEqual(presentation, { tooltip: savedMenuTooltip, symbol: 'circle', artwork: null, loading: false, busy: false, placeholder: true,
      rows: [{ kind: 'item', title: 'Loading…', subtitle: '', tooltip: '', symbol: '', artwork: null,
        alternate: false, key: '', modifiers: 0, eventId: '', children: [] }] })
    const png = Buffer.from(image, 'base64')
    assert.ok(png.length >= 33 && png.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && png.toString('ascii', 12, 16) === 'IHDR')
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [36, 36])
    return { title, wireSha256: createHash('sha256').update(JSON.stringify(snapshot)).digest('hex'),
      constructorMs: handle.constructorMs, updateMs, closeMs: handle.closeMs, closeAttempts: handle.closeAttempts }
  })
  assert.deepEqual(buttons.map(button => button.title).sort(), savedMenuTitles)
  const timing = probe.report('restored', 2)
  assert.equal(timing.status, 'complete')
  assert.equal(timing.timings.controller.count, 2)
  assert.ok(timing.timings.final.inclusiveMs <= wallMs)
  return { restored, wallMs, iconMs, buttons, callbacks, timing }
}
