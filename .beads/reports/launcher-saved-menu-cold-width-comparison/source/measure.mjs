import { PerformanceObserver } from 'node:perf_hooks'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createSavedMenuComparisonObserver } from "/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-timeline-observer-01.mjs"

const count = 64
const expectedTitles = Array.from({ length: count }, (_, index) => 'Saved benchmark-' + String(index).padStart(3, '0'))
const pngMagic = Buffer.from('89504e470d0a1a0a', 'hex')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')

export async function measureElectronSavedMenus({ createMenus, catalog, probe, createNative, readSavedMenuBatch, nativeImage, current, resourceCheck }) {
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
    catalog, readSavedMenuBatch,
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
      if (handles.length === 0) {
        const guardStarted=now()
        resourceCheck('before-native-create')
        probe.noteNativeGuard(guardStarted,now())
      }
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
          const readbackStarted = now()
          try {
            observed.nativeState = JSON.parse(controller.inspectColdStatusItem())
          } finally {
            observed.beforeCloseReadbackMs = now() - readbackStarted
            const start = now()
            controller.close()
            observed.closeMs = now() - start
          }
          observed.closedState = JSON.parse(controller.inspectColdStatusItem())
        },
      }
    },
    async open() { callbacks.open++; throw new Error('This saved-menu proof cannot launch a command') },
    send() { callbacks.send++; throw new Error('This saved-menu proof cannot send actions') },
    onTracking() { throw new Error('No live menu session is admitted') },
    onError(error) { firstError ??= error },
  })


  let wallMs,closeLoopMs,restoreStarted,teardownStarted,teardownEnded,observation
  const gcEvents=[]
  let gcTruncated=false
  const collectGc=entries=>{
    for(const entry of entries){
      if(gcEvents.length>=128){gcTruncated=true;break}
      const {startTime,duration}=entry
      if(Number.isFinite(startTime)&&Number.isFinite(duration)&&duration>=0){
        gcEvents.push({startMs:startTime,endMs:startTime+duration,kind:entry.detail?.kind??null})
      }
    }
  }
  const gcObserver=new PerformanceObserver(list=>collectGc(list.getEntries()))
  gcObserver.observe({entryTypes:['gc']})
  try {
    observation=await observer.measure(async () => {
      restoreStarted=now()
      try {
        const restored=await menus.restore(current)
        wallMs=now()-restoreStarted
        return restored
      } finally {
        // Keep the original same-continuation close inside the observed interval.
        teardownStarted=now()
        menus.close()
        teardownEnded=now()
        closeLoopMs=teardownEnded-teardownStarted
      }
    })
    await new Promise(resolve=>setImmediate(resolve))
  } finally {
    collectGc(gcObserver.takeRecords())
    gcObserver.disconnect()
  }
  resourceCheck('after-teardown')
  if (firstError) throw firstError
  assert.equal(observation.value, true)
  assert.deepEqual(callbacks, { clicks: 0, tracking: 0, open: 0, send: 0 })
  assert.equal(iconMs.length, count)
  assert.equal(handles.length, count)
  const buttons = handles.map(({ wire, closeAttempts, constructorMs, updateMs, closeMs, beforeCloseReadbackMs, nativeState, closedState }) => {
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
    assert.deepEqual(closedState,{closed:true,released:true})
    assert.equal(nativeState.closed,false)
    assert.equal(nativeState.title,title)
    assert.equal(nativeState.tooltip,presentation.tooltip)
    assert.equal(nativeState.enabled,true)
    assert.ok(Number.isFinite(nativeState.length)&&nativeState.length>=24&&nativeState.length<=240)
    assert.deepEqual(nativeState.rows,[['Loading…',false,false,'',false]])
    assert.ok(nativeState.image.length===3&&nativeState.image[0]>0&&nativeState.image[1]>0&&typeof nativeState.image[2]==='boolean')
    assert.ok(Number.isInteger(nativeState.imagePosition)&&Number.isInteger(nativeState.lineBreak))
    return { title, wireSha256: hash(JSON.stringify(snapshot)), constructorMs, updateMs, closeMs, beforeCloseReadbackMs, closeAttempts, nativeState }
  })
  assert.deepEqual(buttons.map(button => button.title).sort(), expectedTitles)
  const timing=probe.report({gap:observation.maximumGap,restoreStarted,teardownStarted,teardownEnded,gcEvents,gcTruncated})
  assert.ok(Math.abs(timing.timeline.maximumGap.durationMs-observation.maxEventLoopGapMs)<1e-6)
  assert.ok(timing.finalMs<=wallMs)
  return { restored:true,wallMs,closeLoopMs,iconMs,buttons,callbacks,
    maxEventLoopGapThroughTeardownMs:observation.maxEventLoopGapMs,initialTimerLatenessMs:observation.initialTimerLatenessMs,timing }
}
