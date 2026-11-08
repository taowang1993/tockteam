import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { measureElectronSavedMenus } from './tockteam-user-raycast-roster-ef12fd7a-01c7-4745-a9af-3ca57d202f60.noindex/bundle-inputs/measure.mjs'

const count = 64
const expectedTitles = Array.from({ length: count }, (_, index) =>
  'Saved benchmark-' + String(index).padStart(3, '0'))
const resultPath = '/Users/taowang/Documents/Codex/2026-10-31/read/work/first-restore-tick-inert-control-01.result.json'

function png36() {
  const png = Buffer.alloc(33)
  Buffer.from('89504e470d0a1a0a', 'hex').copy(png)
  png.writeUInt32BE(13, 8)
  png.write('IHDR', 12, 'ascii')
  png.writeUInt32BE(36, 16)
  png.writeUInt32BE(36, 20)
  png[24] = 8
  png[25] = 6
  return png
}

const fakePng = png36()
const nativeImage = {
  createFromBuffer(bytes) {
    assert.ok(Buffer.isBuffer(bytes))
    return {
      resize({ width, height }) {
        assert.deepEqual([width, height], [36, 36])
        return { isEmpty: () => false, toPNG: () => fakePng }
      },
    }
  },
}

function wireFor(index) {
  return JSON.stringify({
    generation: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    title: expectedTitles[index],
    image: fakePng.toString('base64'),
    tooltip: 'Saved Menu Help',
    symbol: 'circle',
    artwork: null,
    loading: false,
    busy: false,
    placeholder: true,
    rows: [{
      kind: 'item', title: 'Loading…', subtitle: '', tooltip: '', symbol: '', artwork: null,
      alternate: false, key: '', modifiers: 0, eventId: '', children: [],
    }],
  })
}

function makePorts({ outcome = 'success', current = () => true } = {}) {
  const native = []
  const resources = []
  let firstError
  const probe = {
    noteNativeGuard() {},
    report({ gap, restoreStarted }) {
      assert.ok(gap)
      return {
        finalMs: 0,
        timeline: {
          finalEnded: restoreStarted,
          maximumGap: { startMs: gap.startMs, endMs: gap.endMs, durationMs: gap.endMs - gap.startMs },
        },
      }
    },
  }
  // The factory needs its returned handles for teardown, so bind them in this local wrapper.
  const factory = args => {
    const handles = []
    const menus = {
      async restore(...restoreArgs) {
        for (let index = 0; index < count; index++) {
          const png = args.icon(Buffer.from(`inert-icon-${index}`))
          assert.ok(Buffer.isBuffer(png))
          const item = { updates: 0, closes: 0, wire: undefined }
          native.push(item)
          const handle = args.createNative(() => {}, () => {})
          handles.push(handle)
          const wire = wireFor(index)
          handle.update(wire)
          item.updates++
          item.wire = wire
        }
        if (outcome === 'reject') throw new Error('inert restore rejection')
        if (outcome === 'onError') {
          firstError = new Error('inert reported error')
          args.onError(firstError)
          return true
        }
        return true
      },
      close() {
        for (const handle of handles) handle.close()
      },
    }
    return menus
  }
  const createNative = () => {
    const item = native[native.length - 1]
    return {
      update(wire) { item.wire = wire },
      close() { item.closes++ },
    }
  }
  const run = () => measureElectronSavedMenus({
    createMenus: factory,
    catalog: {},
    probe,
    createNative,
    readSavedMenuBatch: () => { throw new Error('inert fake must not read saved menus') },
    nativeImage,
    current,
    resourceCheck(stage) { resources.push(stage) },
  })
  return { run, native, resources, get firstError() { return firstError } }
}

const successPorts = makePorts()
const success = await successPorts.run()
assert.equal(success.ticks.liveItems, count)
assert.equal(success.buttons.length, count)
assert.deepEqual(success.buttons.map(button => button.title).sort(), expectedTitles)
assert.ok(successPorts.native.every(item => item.updates === 1 && item.closes === 1 && item.wire))
assert.ok(success.ticks.firstLiveTick <= success.ticks.firstAfterCloseTick)
assert.ok(success.ticks.firstAfterCloseTick > success.ticks.firstLiveTick)

const rejectionPorts = makePorts({ outcome: 'reject' })
await assert.rejects(rejectionPorts.run(), /inert restore rejection/u)
assert.equal(rejectionPorts.native.length, count)
assert.ok(rejectionPorts.native.every(item => item.updates === 1 && item.closes === 1))

let currentCalls = 0
const currentnessPorts = makePorts({ current: () => ++currentCalls === 1 })
await assert.rejects(currentnessPorts.run(), /Owned Main retired during measurement/u)
assert.equal(currentnessPorts.native.length, count)
assert.ok(currentnessPorts.native.every(item => item.updates === 1 && item.closes === 1))

assert.deepEqual(successPorts.resources, ['before-restore', 'before-native-create', 'after-teardown'])
assert.equal(successPorts.firstError, undefined)
assert.deepEqual(rejectionPorts.resources, ['before-restore', 'before-native-create'])
assert.deepEqual(currentnessPorts.resources, ['before-restore', 'before-native-create'])

const result = {
  schema: 'first-restore-tick-inert-control/v1',
  generatedModule: '/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-user-raycast-roster-ef12fd7a-01c7-4745-a9af-3ca57d202f60.noindex/bundle-inputs/measure.mjs',
  success: {
    updatedHandles: success.buttons.length,
    firstObserverTickLiveItems: success.ticks.liveItems,
    closeAttemptsPerHandle: [...new Set(success.buttons.map(button => button.closeAttempts))],
    firstLiveTickAt: success.ticks.firstLiveTick,
    firstAfterCloseTickAt: success.ticks.firstAfterCloseTick,
    separateAfterCloseTick: success.ticks.firstAfterCloseTick > success.ticks.firstLiveTick,
  },
  rejection: { rejected: true, updatedHandles: rejectionPorts.native.length, closeAttemptsPerHandle: [...new Set(rejectionPorts.native.map(item => item.closes))] },
  currentnessFailure: { rejected: true, updatedHandles: currentnessPorts.native.length, closeAttemptsPerHandle: [...new Set(currentnessPorts.native.map(item => item.closes))] },
  archivedInlineCloseComparison: 'omitted',
}
const json = JSON.stringify(result, null, 2) + '\n'
writeFileSync(resultPath, json, { flag: 'wx', mode: 0o600 })
console.log(json)
