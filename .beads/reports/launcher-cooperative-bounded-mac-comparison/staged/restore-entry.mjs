import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, realpathSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'
import { createUserRaycastDesktopMenus } from '/Users/taowang/projects/tockteam/src/user-raycast-desktop-menus.ts'
import { createUserRaycastMacMenu, readUserRaycastMacMenuBatch } from '/Users/taowang/projects/tockteam/src/user-raycast-mac-menu.ts'
import { UserRaycastInstallCatalog } from '/Users/taowang/projects/tockteam/src/user-raycast-catalog.ts'
import { createSavedMenuComparisonObserver } from '/Users/taowang/projects/tockteam/scripts/user-raycast-menu-comparison-observer.mjs'
import { observeSavedMenuLiveWindow } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixed-live-window-01.mjs'
import { createSnapshotResourceBoundary } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-resources.mjs'
import { readSnapshotSystemResources } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-system-sampler.mjs'
import { requireRestoreResources, waitForRestoreResources } from './proof-observation.mjs'
import { createMacProofMemoryReader } from '/Users/taowang/projects/tockteam/scripts/user-raycast-proof-mac-resources.mjs'

const count = 64
const expectedTitles = Array.from({ length: count }, (_, index) => 'Saved benchmark-' + String(index).padStart(3, '0'))
const pngMagic = Buffer.from('89504e470d0a1a0a', 'hex')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const now = () => performance.now()
const nextTurn = () => new Promise(resolve => setImmediate(resolve))
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const cpuMs = (start, end) => (end.user - start.user + end.system - start.system) / 1000
const roster = __FIXTURE_OWNER__
const expectedStart = __EXPECT_PENDING__

export async function runSavedMenuRestore(moduleRoot, nativePath, nativeImage, current) {
  assert.equal(moduleRoot, dirname(fileURLToPath(import.meta.url)))
  assert.equal(process.type, 'browser')
  assert.equal(process.platform, 'darwin')
  assert.equal(process.arch, 'arm64')
  assert.equal(typeof process.threadCpuUsage, 'function')
  const ensure = () => assert.equal(current(), true, 'Owned Main retired during measurement')
  const checkRoster = () => {
    const stat = lstatSync(roster.path)
    assert.ok(stat.isDirectory() && realpathSync(roster.path) === roster.path)
    for (const key of ['dev', 'ino', 'uid', 'mode']) assert.equal(stat[key], roster[key])
  }
  checkRoster()
  const memoryPin = __MAC_MEMORY_PROOF__
  const verifyMemory = () => {
    assert.equal(realpathSync(memoryPin.path), memoryPin.path)
    const stat = lstatSync(memoryPin.path, { bigint: true })
    assert.ok(stat.isFile() && stat.nlink === 1n && stat.size > 0n && stat.size < 1048576n)
    const identity = value => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(value[key])]))
    assert.deepEqual(identity(stat), memoryPin.identity)
    assert.equal(createHash('sha256').update(readFileSync(memoryPin.path)).digest('hex'), memoryPin.sha256)
    assert.deepEqual(identity(lstatSync(memoryPin.path, { bigint: true })), memoryPin.identity)
  }
  verifyMemory()
  const memoryModule = require(memoryPin.path)
  verifyMemory()
  assert.deepEqual(Reflect.ownKeys(memoryModule), ['readMemory'])
  const readMacMemory = createMacProofMemoryReader(memoryModule.readMemory)
  const memoryEstimates = []
  const createResources = () => createSnapshotResourceBoundary({ readResources() {
    const sample = readSnapshotSystemResources(roster.path)
    assert.deepEqual(sample.failures, [])
    const memory = readMacMemory()
    assert.equal(memory.totalMemory, sample.values.totalMemory)
    assert.ok(memory.availableMemory <= sample.values.totalMemory)
    assert.ok(memory.freeMemory <= sample.values.totalMemory)
    assert.ok(memoryEstimates.length < 32)
    memoryEstimates.push({ ...memory, nativeAvailableMemory: sample.values.availableMemory,
      nativeFreeMemory: sample.values.freeMemory, nativeLibuv: process.versions.uv })
    return { ...sample.values, availableMemory: memory.availableMemory }
  } })
  const resources = createResources()
  const catalog = new UserRaycastInstallCatalog({ root: join(roster.path, 'catalog'), legacyRoot: join(roster.path, 'legacy') })
  let validationStart, validationEnd, validationCpu, validationCalls = 0
  const beginValidation = ids => {
    assert.equal(++validationCalls, 1)
    assert.equal(ids.length, count)
    assert.equal(new Set(ids).size, count)
    validationStart = now()
    return process.threadCpuUsage()
  }
  const endValidation = before => {
    validationEnd = now()
    validationCpu = cpuMs(before, process.threadCpuUsage())
  }
  if (typeof catalog.prepareFinalSavedMenuSnapshots === 'function') {
    const prepareSnapshots = catalog.prepareFinalSavedMenuSnapshots.bind(catalog)
    catalog.prepareFinalSavedMenuSnapshots = (ids, readBatch, isCurrent) => {
      const before = beginValidation(ids)
      const wrapFinish = finish => {
        assert.equal(typeof finish, 'function')
        return visit => {
          try { return finish(visit) }
          finally { endValidation(before) }
        }
      }
      const prepared = prepareSnapshots(ids, readBatch, isCurrent)
      return typeof prepared === 'function' ? wrapFinish(prepared) : prepared.then(wrapFinish)
    }
  } else {
    const visitSnapshots = catalog.visitFinalSavedMenuSnapshots.bind(catalog)
    catalog.visitFinalSavedMenuSnapshots = (ids, visit, readBatch) => {
      const before = beginValidation(ids)
      try { return visitSnapshots(ids, visit, readBatch) }
      finally { endValidation(before) }
    }
  }

  const reads = [], revisions = [], joins = [], handles = [], iconMs = []
  let readyCalls = 0, missingReady = 0
  const callbacks = { clicks: 0, tracking: 0, open: 0, send: 0 }
  let active = 0, firstError, publicationStart, publicationCpuStart, publicationEnd, publicationCpuEnd, guardMs, closeLoopMs, livePromise
  const assertAllLive = () => {
    ensure()
    assert.equal(handles.length, count)
    assert.ok(handles.every(handle => handle.wire && handle.closeAttempts === 0))
  }
  function verifiedResult(result, jobs) {
    assert.ok(Array.isArray(result))
    assert.equal(result.length, jobs)
    const verify = Object.getOwnPropertyDescriptor(result, 'verifyRevisions')?.value
    assert.equal(typeof verify, 'function')
    Object.defineProperty(result, 'verifyRevisions', { value() {
      assert.equal(reads.length, 8); assert.equal(handles.length, 0); assert.equal(active, 0)
      if (expectedStart) assert.equal(joins.length, 8)
      const started = now(), verdicts = verify()
      assert.deepEqual(verdicts, Array(jobs).fill(true))
      revisions.push({ jobs, ms: now() - started })
      return verdicts
    } })
    return result
  }
  const menus = createUserRaycastDesktopMenus({
    catalog,
    readSavedMenuBatch(jobs) {
      assert.equal(jobs.length, 8); assert.equal(active, 0); assert.equal(handles.length, 0)
      assert.ok(reads.length < 8)
      const started = now(), pending = readUserRaycastMacMenuBatch(nativePath, jobs)
      const index = reads.push({ jobs: jobs.length, ms: now() - started })
      assert.equal(typeof pending === 'function', expectedStart)
      if (!expectedStart) return verifiedResult(pending, jobs.length)
      const readyDescriptor = Object.getOwnPropertyDescriptor(pending, 'ready')
      let ready
      if (readyDescriptor === undefined) missingReady++
      else {
        assert.deepEqual(Object.keys(readyDescriptor).sort(), ['configurable', 'enumerable', 'value', 'writable'])
        assert.equal(typeof readyDescriptor.configurable, 'boolean')
        assert.equal(typeof readyDescriptor.enumerable, 'boolean')
        assert.equal(typeof readyDescriptor.writable, 'boolean')
        assert.equal(typeof readyDescriptor.value, 'function')
        ready = readyDescriptor.value
      }
      active++
      const join = () => {
        assert.equal(active, 1); assert.equal(index, joins.length + 1)
        const joinStart = now()
        try {
          const result = pending()
          joins.push({ group: index, ms: now() - joinStart })
          return verifiedResult(result, jobs.length)
        } finally { active-- }
      }
      if (ready) Object.defineProperty(join, 'ready', { configurable: false, enumerable: readyDescriptor.enumerable, writable: false,
        value() {
          readyCalls++
          const value = ready.call(pending)
          assert.equal(typeof value, 'boolean')
          return value
        } })
      return join
    },
    icon(bytes) {
      const started = now(), image = nativeImage.createFromBuffer(bytes).resize({ width: 36, height: 36 })
      assert.equal(image.isEmpty(), false)
      const png = image.toPNG()
      iconMs.push(now() - started)
      return png
    },
    createNative(click, track) {
      if (firstError) throw firstError
      assert.ok(handles.length < count)
      if (handles.length === 0) {
        assert.equal(revisions.length, 8); assert.equal(active, 0)
        assert.ok(Number.isFinite(validationEnd))
        publicationStart = now(); publicationCpuStart = process.threadCpuUsage()
        requireRestoreResources(resources, 'before-native-create')
        guardMs = now() - publicationStart
      }
      const started = now()
      const owner = createUserRaycastMacMenu(nativePath, (...args) => { callbacks.clicks++; click(...args) },
        (...args) => { callbacks.tracking++; track(...args) })
      const observed = { constructorMs: now() - started, closeAttempts: 0 }
      handles.push(observed)
      return {
        update(wire) {
          assert.equal(observed.wire, undefined)
          assert.ok(typeof wire === 'string' && Buffer.byteLength(wire) <= 65536)
          const begin = now()
          owner.update(wire)
          publicationEnd = now()
          observed.updateMs = publicationEnd - begin
          observed.wire = wire
          if (handles.length === count) publicationCpuEnd = process.threadCpuUsage()
        },
        close() {
          observed.closeAttempts++
          const begin = now()
          owner.close()
          observed.closeMs = now() - begin
        },
      }
    },
    async open() { callbacks.open++; throw new Error('This proof cannot start a command') },
    send() { callbacks.send++; throw new Error('This proof cannot send an action') },
    onTracking() { throw new Error('This proof admits no live menu session') },
    onError(error) { firstError ??= error },
  })
  const observer = createSavedMenuComparisonObserver({ ensureCurrent: ensure, performance, setImmediate, clearImmediate, setTimeout, clearTimeout, sampleMs: 8 })
  let throughFirstTick, window
  const admissionStart = now()
  const admissionRecords = await waitForRestoreResources(createResources, ensure, wait)
  const admission = { elapsedMs: now() - admissionStart, records: admissionRecords }
  requireRestoreResources(resources, 'before-restore')
  try {
    throughFirstTick = await observer.measure(async () => {
      const restored = await menus.restore(current)
      if (firstError) throw firstError
      assert.equal(restored, true)
      assertAllLive()
      assert.ok(Number.isFinite(publicationEnd))
      livePromise = observeSavedMenuLiveWindow({ publishedAt: publicationEnd, now, nextTurn, delay: wait,
        sampleCpu: () => process.threadCpuUsage(), ensureCurrent: assertAllLive, durationMs: 500, stepMs: 8 })
      livePromise.catch(() => {})
      return restored
    })
    window = await livePromise
  } finally {
    if (livePromise) await livePromise.catch(() => {})
    const closing = now()
    menus.close()
    closeLoopMs = now() - closing
  }
  requireRestoreResources(resources, 'after-teardown')
  checkRoster()
  assert.equal(iconMs.length, count)
  assert.equal(validationCalls, 1)
  assert.equal(reads.length, 8)
  assert.equal(revisions.length, 8)
  assert.equal(joins.length, expectedStart ? 8 : 0)
  assert.equal(active, 0)
  assert.deepEqual(callbacks, { clicks: 0, tracking: 0, open: 0, send: 0 })
  assert.ok(window.windowElapsedMs >= 500)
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
  return { restored: true, reader: expectedStart ? 'joined' : 'synchronous', count, validation: {
    ms: validationEnd - validationStart, cpuMs: validationCpu, start: validationStart, end: validationEnd, reads, joins, revisions,
  }, publication: { start: publicationStart, end: publicationEnd, ms: publicationEnd - publicationStart,
    cpuMs: cpuMs(publicationCpuStart, publicationCpuEnd), guardMs },
    wallMs: throughFirstTick.wallMs, maxThroughFirstTickMs: throughFirstTick.maxEventLoopGapMs,
    longestThroughFirstTick: throughFirstTick.maximumGap,
    maxThroughFixedWindowMs: Math.max(throughFirstTick.maxEventLoopGapMs, window.maxPostPublicationGap.durationMs),
    window, closeLoopMs, buttons, callbacks, admission, readiness: { readyCalls, missingReady }, resources: resources.snapshots(), memoryEstimates }
}
