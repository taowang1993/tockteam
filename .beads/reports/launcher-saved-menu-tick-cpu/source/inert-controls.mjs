import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { measureElectronSavedMenus } from './tockteam-user-raycast-roster-b57a6990-9a21-40fd-a847-3b22af78cec3.noindex/bundle-inputs/measure.mjs'
import * as probe from './tockteam-user-raycast-roster-b57a6990-9a21-40fd-a847-3b22af78cec3.noindex/bundle-inputs/product-restore-timing.mjs'

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const measurePath = `${work}/tockteam-user-raycast-roster-b57a6990-9a21-40fd-a847-3b22af78cec3.noindex/bundle-inputs/measure.mjs`
const probePath = `${work}/tockteam-user-raycast-roster-b57a6990-9a21-40fd-a847-3b22af78cec3.noindex/bundle-inputs/product-restore-timing.mjs`
const resultPath = `${work}/saved-menu-tick-cpu-inert-controls-01.result.json`
const sha256 = path => createHash('sha256').update(readFileSync(path)).digest('hex')
const measureSha256 = sha256(measurePath)
const probeSha256 = sha256(probePath)
assert.equal(measureSha256, '590b594bd19a455595951490ca4bd54f4779c14bf4b8255474e6c54749f76345')
assert.equal(probeSha256, '1c8797ea372b43ada1e3c737d4f348038304dc4f1a4b5e07f6e7337c6b5cbd00')
assert.equal(process.version, 'v24.20.0')
assert.equal(typeof process.threadCpuUsage, 'function')

const count = 64
const expectedTitles = Array.from({ length: count }, (_, index) =>
  'Saved benchmark-' + String(index).padStart(3, '0'))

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

function makePorts({ outcome = 'success', current = () => true, timingProbe } = {}) {
  const native = []
  const resources = []
  const inertProbe = {
    noteNativeGuard() {},
    firstTickCpu() { throw new Error('Unexpected CPU probe call outside the successful sampler case') },
    report() { throw new Error('Unexpected timing report outside the successful sampler case') },
  }
  const selectedProbe = timingProbe ?? inertProbe
  const factory = args => {
    const handles = []
    return {
      async restore() {
        for (let index = 0; index < count; index++) {
          const png = args.icon(Buffer.from(`inert-icon-${index}`))
          assert.ok(Buffer.isBuffer(png))
        }

        if (timingProbe) {
          for (let index = 0; index < count; index++) {
            selectedProbe.startDiscovery()
            selectedProbe.finishDiscovery()
          }
          selectedProbe.startDiscovery()
          selectedProbe.begin()
          for (let batch = 0; batch < 8; batch++) {
            const jobs = Array.from({ length: 8 }, (_, index) => ({ batch, index }))
            selectedProbe.readNative(jobs, rows => rows.map(() => []))
          }
          selectedProbe.beginPublication()
        }

        for (let index = 0; index < count; index++) {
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
        if (timingProbe) selectedProbe.end()
        return true
      },
      close() {
        for (const handle of handles) handle.close()
      },
    }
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
    probe: selectedProbe,
    createNative,
    readSavedMenuBatch: () => { throw new Error('Inert fake must not read saved menus') },
    nativeImage,
    current,
    resourceCheck(stage) { resources.push(stage) },
  })
  return { run, native, resources }
}

const successPorts = makePorts({ timingProbe: probe })
const success = await successPorts.run()
assert.equal(success.ticks.liveItems, count)
assert.equal(success.buttons.length, count)
assert.deepEqual(success.buttons.map(button => button.title).sort(), expectedTitles)
assert.ok(successPorts.native.every(item => item.updates === 1 && item.closes === 1 && item.wire))
assert.ok(success.ticks.firstAfterCloseTick > success.ticks.firstLiveTick)

const cpu = success.ticks.publicationToLiveTickCpu
assert.ok(cpu && typeof cpu === 'object')
for (const [scope, sample] of Object.entries(cpu)) {
  for (const field of ['userUs', 'systemUs', 'totalUs']) {
    assert.ok(Number.isSafeInteger(sample[field]) && sample[field] >= 0, `${scope}.${field} is a nonnegative integer`)
  }
  assert.equal(sample.totalUs, sample.userUs + sample.systemUs)
}
const elapsedClockMs = success.ticks.firstLiveTick - success.timing.timeline.finalEnded
assert.ok(Number.isFinite(elapsedClockMs) && elapsedClockMs >= 0, 'The CPU sample follows the sampler end mark on the monotonic clock')
// This loose clock bound only sanity-checks the thread CPU counter; it is not a product performance threshold.
assert.ok(cpu.thread.totalUs <= elapsedClockMs * 1000 + 10_000,
  'Thread CPU delta is consistent with the elapsed-clock interval within 10 ms of sampling overhead')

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
assert.deepEqual(rejectionPorts.resources, ['before-restore', 'before-native-create'])
assert.deepEqual(currentnessPorts.resources, ['before-restore', 'before-native-create'])

const result = {
  schema: 'saved-menu-tick-cpu-inert-controls/v1',
  node: process.version,
  measureModule: { path: measurePath, sha256: measureSha256 },
  timingProbe: { path: probePath, sha256: probeSha256 },
  success: {
    updatedHandles: success.buttons.length,
    firstObserverTickLiveItems: success.ticks.liveItems,
    closeAttemptsPerHandle: [...new Set(success.buttons.map(button => button.closeAttempts))],
    firstLiveTickAt: success.ticks.firstLiveTick,
    firstAfterCloseTickAt: success.ticks.firstAfterCloseTick,
    cpuDelta: cpu,
    elapsedClockMs,
    threadCpuWithinElapsedClockWith10MsSamplingMargin: true,
  },
  rejection: { rejected: true, updatedHandles: rejectionPorts.native.length, closeAttemptsPerHandle: [...new Set(rejectionPorts.native.map(item => item.closes))] },
  currentnessFailure: { rejected: true, updatedHandles: currentnessPorts.native.length, closeAttemptsPerHandle: [...new Set(currentnessPorts.native.map(item => item.closes))] },
}
const json = JSON.stringify(result, null, 2) + '\n'
writeFileSync(resultPath, json, { flag: 'wx', mode: 0o600 })
console.log(json)
