import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assessNativeQuitEvents, type NativeQuitExpected } from '../scripts/raycast-native-quit-events.mjs'

type QuitRow = {
  schema: 'native-pending-quit-event/v1'
  nonce: string
  pid: number
  sequence: number
  timeNs: string
  event: string
  details: Record<string, unknown>
}

const expected: NativeQuitExpected = {
  nonce: 'a'.repeat(64), pid: 12345, windowId: 23,
  helperSha256: 'b'.repeat(64), nativeSha256: 'c'.repeat(64),
}
const exit = { code: 0, signal: null } as const
const staleMessage = (index: number) => index < 4 ? 'The extension symbol is no longer current.' : 'The extension icon is no longer current.'

type Scenario = {
  beforeQuitAttempts?: number
  settledBeforeWillQuit?: number
  settledBetweenWillQuitAndQuit?: number
  settledAfterQuit?: number
  processExit?: boolean
  destroyAfterFirstQuit?: boolean
}

function makeRows(scenario: Scenario = {}): QuitRow[] {
  const beforeQuitAttempts = scenario.beforeQuitAttempts ?? 2
  const rows: QuitRow[] = []
  const add = (event: string, details: Record<string, unknown>) => rows.push({
    schema: 'native-pending-quit-event/v1', nonce: expected.nonce, pid: expected.pid,
    sequence: rows.length + 1, timeNs: String(1000 + rows.length), event, details,
  })
  add('armed', { windowId: expected.windowId, delayMs: 5000, nodeVersion: 'v24.20.0', helperSha256: expected.helperSha256, nativeSha256: expected.nativeSha256, menuAbiVersion: 6, ownerAlive: true })
  add('queued', { jobs: 8, pending: 8 })
  add('busy', { symbolRefused: true, artworkRefused: true, pending: 8 })
  let settled = 0
  let ownerAlive = true
  const addAttempt = (attempt: number) => {
    add('before-quit', { attempt, pending: 8 - settled, ownerAlive })
    if (attempt === 1 && scenario.destroyAfterFirstQuit) ownerAlive = false
  }
  addAttempt(1)
  const addSettlements = (count: number) => {
    const end = settled + count
    for (let index = settled; index < end; index++) {
      const jobIndex = [5, 2, 7, 0, 1, 3, 4, 6][index]
      assert.ok(jobIndex !== undefined)
      settled++
      add('job-settled', { index: jobIndex, kind: jobIndex < 4 ? 'symbol' : 'artwork', status: 'rejected', message: staleMessage(jobIndex), pending: 8 - settled, ownerAlive })
    }
    if (settled === 8 && !rows.some(row => row.event === 'all-settled')) add('all-settled', { jobs: 8, pending: 0, staleRejections: 8 })
  }
  if (beforeQuitAttempts >= 2) addAttempt(2)
  addSettlements(scenario.settledBeforeWillQuit ?? 8)
  for (let attempt = 3; attempt <= beforeQuitAttempts; attempt++) addAttempt(attempt)
  ownerAlive = false
  add('will-quit', { pending: 8 - settled, ownerAlive })
  addSettlements(scenario.settledBetweenWillQuitAndQuit ?? 0)
  add('quit', { pending: 8 - settled, ownerAlive: false, code: 0 })
  addSettlements(scenario.settledAfterQuit ?? 0)
  if (scenario.processExit) add('process-exit', { pending: 8 - settled, ownerAlive: false, code: 0 })
  return rows
}

function rowAt(rows: QuitRow[], index: number): QuitRow {
  const row = rows[index]
  assert.ok(row, `expected row ${index}`)
  return row
}

function eventRow(rows: QuitRow[], event: string, occurrence = 0): QuitRow {
  const matches = rows.filter(row => row.event === event)
  const row = matches[occurrence]
  assert.ok(row, `expected ${event} occurrence ${occurrence}`)
  return row
}

function renumber(rows: QuitRow[]) {
  rows.forEach((row, index) => { row.sequence = index + 1; row.timeNs = String(1000 + index) })
}

const encode = (rows: readonly QuitRow[]) => Buffer.from(`${rows.map(row => JSON.stringify(row)).join('\n')}\n`, 'utf8')
const assess = (rows: readonly QuitRow[] = makeRows(), expectedInput: NativeQuitExpected = expected, exitInput: { code: number | null; signal: string | null } = exit) => assessNativeQuitEvents(encode(rows), expectedInput, exitInput)

test('accepts normal quit while all eight native requests remain pending', () => {
  const summary = assess(makeRows({ settledBeforeWillQuit: 0 }))
  assert.equal(summary.passed, true)
  assert.equal(summary.pendingAtFirstQuit, 8)
  assert.equal(summary.pendingAtWillQuit, 8)
  assert.equal(summary.pendingAtQuit, 8)
  assert.equal(summary.settledJobs, 0)
  assert.equal(summary.nativeJobsDrainedBeforeWillQuit, false)
  assert.equal(summary.nativeJobsDrainedBeforeEnvironmentExit, false)
  assert.equal(summary.exactEnvironmentDestroyedWhileJobsPending, false)
})

test('tracks partial stale rejections before, during, and after normal quit', () => {
  const summary = assess(makeRows({ settledBeforeWillQuit: 3, settledBetweenWillQuitAndQuit: 1, settledAfterQuit: 1 }))
  assert.equal(summary.settledJobs, 5)
  assert.equal(summary.staleCompletionRefusals, 5)
  assert.equal(summary.pendingAtWillQuit, 5)
  assert.equal(summary.pendingAtQuit, 4)
  assert.equal(summary.pendingAtLastObservation, 3)
  assert.equal(summary.nativeJobsDrainedBeforeWillQuit, false)
  assert.equal(summary.nativeJobsDrainedBeforeEnvironmentExit, false)
})

test('accepts all jobs settling after quit and an optional final process-exit observation', () => {
  const summary = assess(makeRows({ settledBeforeWillQuit: 0, settledAfterQuit: 8, processExit: true }))
  assert.equal(summary.settledJobs, 8)
  assert.equal(summary.pendingAtWillQuit, 8)
  assert.equal(summary.pendingAtQuit, 8)
  assert.equal(summary.pendingAtLastObservation, 0)
  assert.equal(summary.nativeJobsDrainedBeforeWillQuit, false)
  assert.equal(summary.nativeJobsDrainedBeforeEnvironmentExit, true)
})

test('allows retries before will-quit while pending counts follow observed settlement', () => {
  const rows = makeRows({ beforeQuitAttempts: 4, settledBeforeWillQuit: 2 })
  const summary = assess(rows)
  assert.equal(summary.beforeQuitAttempts, 4)
  assert.equal(summary.pendingAtWillQuit, 6)
})

test('accepts owner destruction between quit attempts and settlement before will-quit', () => {
  const rows = makeRows({ beforeQuitAttempts: 3, destroyAfterFirstQuit: true, settledBeforeWillQuit: 2 })
  const summary = assess(rows)
  assert.equal(summary.beforeQuitAttempts, 3)
  assert.equal(summary.settledJobs, 2)
  assert.equal(summary.pendingAtWillQuit, 6)
})

test('rejects owner liveness returning after observed destruction', () => {
  const rows = makeRows({ beforeQuitAttempts: 3, destroyAfterFirstQuit: true, settledBeforeWillQuit: 1 })
  const attempts = rows.filter(row => row.event === 'before-quit')
  const thirdAttempt = attempts[2]
  assert.ok(thirdAttempt)
  thirdAttempt.details.ownerAlive = true
  assert.throws(() => assess(rows), /cannot become true again/i)
})

test('rejects invalid process exits', () => {
  assert.throws(() => assessNativeQuitEvents(encode(makeRows()), expected, { code: 1, signal: null }), /exit code/i)
  assert.throws(() => assessNativeQuitEvents(encode(makeRows()), expected, { code: 0, signal: 'SIGTERM' }), /signal/i)
  assert.throws(() => assessNativeQuitEvents(encode(makeRows()), expected, { code: null, signal: null }), /exit code/i)
})

test('rejects byte, UTF-8, line, and row-count violations', () => {
  const bytes = encode(makeRows())
  assert.throws(() => assessNativeQuitEvents(Buffer.from([0xff, 0x0a]), expected, exit), /UTF-8/i)
  assert.throws(() => assessNativeQuitEvents(bytes.subarray(0, bytes.length - 1), expected, exit), /newline/i)
  assert.throws(() => assessNativeQuitEvents(bytes.toString('utf8').replace('\n', '\n\n'), expected, exit), /empty/i)
  assert.throws(() => assessNativeQuitEvents(Buffer.alloc(65_537, 0x61), expected, exit), /65536/i)
  assert.throws(() => assessNativeQuitEvents('{}\n'.repeat(65), expected, exit), /64 rows/i)
  const firstLineEnd = bytes.indexOf(0x0a)
  assert.ok(firstLineEnd > 0)
  const longLine = Buffer.concat([bytes.subarray(0, firstLineEnd), Buffer.alloc(4097, 0x20), bytes.subarray(firstLineEnd)])
  assert.throws(() => assessNativeQuitEvents(longLine, expected, exit), /4096/i)
})

test('rejects unexpected fields, unknown events, and error events', () => {
  const extraRow = makeRows()
  Object.assign(rowAt(extraRow, 0), { unexpected: true })
  assert.throws(() => assess(extraRow), /row 1 fields/i)
  const extraDetails = makeRows()
  Object.assign(eventRow(extraDetails, 'armed').details, { unexpected: true })
  assert.throws(() => assess(extraDetails), /armed details fields/i)
  const unknown = makeRows({ settledBeforeWillQuit: 0 })
  rowAt(unknown, 3).event = 'mystery'
  assert.throws(() => assess(unknown), /unknown native quit event/i)
  const error = makeRows({ settledBeforeWillQuit: 0 })
  rowAt(error, 3).event = 'error'
  assert.throws(() => assess(error), /contains an error event/i)
})

test('rejects identity, sequence, and timestamp changes', () => {
  const badNonce = makeRows()
  rowAt(badNonce, 0).nonce = 'd'.repeat(64)
  assert.throws(() => assess(badNonce), /nonce/i)
  const badPid = makeRows()
  rowAt(badPid, 0).pid = 12346
  assert.throws(() => assess(badPid), /pid/i)
  const badSequence = makeRows()
  rowAt(badSequence, 1).sequence = 3
  assert.throws(() => assess(badSequence), /sequence/i)
  const badTime = makeRows()
  rowAt(badTime, 2).timeNs = '999'
  assert.throws(() => assess(badTime), /nondecreasing/i)
  const nonCanonicalTime = makeRows()
  rowAt(nonCanonicalTime, 2).timeNs = '01002'
  assert.throws(() => assess(nonCanonicalTime), /timeNs format/i)
  assert.throws(() => assess(makeRows(), { ...expected, nonce: 'A'.repeat(64) }), /expected nonce/i)
})

test('requires first before-quit at eight pending and rejects missing lifecycle events', () => {
  const firstPending = makeRows({ settledBeforeWillQuit: 0 })
  eventRow(firstPending, 'before-quit').details.pending = 7
  assert.throws(() => assess(firstPending), /first before-quit|current pending/i)
  const noBeforeQuit = makeRows({ settledBeforeWillQuit: 0 }).filter(row => row.event !== 'before-quit')
  renumber(noBeforeQuit)
  assert.throws(() => assess(noBeforeQuit), /before-quit/i)
  const missingQuit = makeRows({ settledBeforeWillQuit: 0 }).filter(row => row.event !== 'quit')
  renumber(missingQuit)
  assert.throws(() => assess(missingQuit), /quit event is required/i)
})

test('rejects duplicated or malformed settlements and inconsistent pending counts', () => {
  const duplicate = makeRows()
  const jobs = duplicate.filter(row => row.event === 'job-settled')
  const firstJob = jobs[0]
  const secondJob = jobs[1]
  assert.ok(firstJob && secondJob)
  secondJob.details.index = firstJob.details.index
  assert.throws(() => assess(duplicate), /unique/i)
  const badKind = makeRows()
  eventRow(badKind, 'job-settled').details.kind = 'symbol'
  assert.throws(() => assess(badKind), /kind/i)
  const badMessage = makeRows()
  eventRow(badMessage, 'job-settled').details.message = 'cancelled'
  assert.throws(() => assess(badMessage), /message/i)
  const badPending = makeRows()
  eventRow(badPending, 'job-settled').details.pending = 8
  assert.throws(() => assess(badPending), /pending must decrement/i)
  const partialWithAllSettled = makeRows({ settledBeforeWillQuit: 3 })
  const prematureMarker = { ...eventRow(makeRows(), 'all-settled'), sequence: 0, timeNs: '0' }
  const quitIndex = partialWithAllSettled.findIndex(row => row.event === 'quit')
  partialWithAllSettled.splice(quitIndex, 0, prematureMarker)
  renumber(partialWithAllSettled)
  assert.throws(() => assess(partialWithAllSettled), /eight settled jobs|stale rejections/i)
})

test('requires all-settled exactly when every job rejection was observed', () => {
  const eightWithoutMarker = makeRows({ settledBeforeWillQuit: 7, settledAfterQuit: 1 })
  const markerIndex = eightWithoutMarker.findIndex(row => row.event === 'all-settled')
  assert.ok(markerIndex >= 0)
  eightWithoutMarker.splice(markerIndex, 1)
  renumber(eightWithoutMarker)
  assert.throws(() => assess(eightWithoutMarker), /all-settled must appear/i)
  const partialWithMarker = makeRows({ settledBeforeWillQuit: 3 })
  const marker = { ...eventRow(makeRows(), 'all-settled'), sequence: 0, timeNs: '0' }
  const quitIndex = partialWithMarker.findIndex(row => row.event === 'quit')
  partialWithMarker.splice(quitIndex, 0, marker)
  renumber(partialWithMarker)
  assert.throws(() => assess(partialWithMarker), /eight settled jobs/i)
})

test('requires before-quit attempts to precede will-quit and keeps pending observations coherent', () => {
  const lateAttempt = makeRows({ settledBeforeWillQuit: 0 })
  const willIndex = lateAttempt.findIndex(row => row.event === 'will-quit')
  const attemptIndex = lateAttempt.findIndex(row => row.event === 'before-quit')
  assert.ok(willIndex >= 0 && attemptIndex >= 0)
  const [attempt] = lateAttempt.splice(attemptIndex, 1)
  assert.ok(attempt)
  lateAttempt.splice(willIndex + 1, 0, attempt)
  renumber(lateAttempt)
  assert.throws(() => assess(lateAttempt), /before-quit attempts must be contiguous/i)
  const mismatch = makeRows({ settledBeforeWillQuit: 0 })
  eventRow(mismatch, 'will-quit').details.pending = 7
  assert.throws(() => assess(mismatch), /will-quit pending/i)
  const mismatchQuit = makeRows({ settledBeforeWillQuit: 0 })
  eventRow(mismatchQuit, 'quit').details.pending = 7
  assert.throws(() => assess(mismatchQuit), /quit pending/i)
})

test('allows settlement after quit but rejects events after a final process-exit row', () => {
  const afterExit = makeRows({ settledBeforeWillQuit: 0, processExit: true })
  const lastJob = { ...eventRow(makeRows(), 'job-settled'), sequence: 0, timeNs: '0' }
  afterExit.push(lastJob)
  renumber(afterExit)
  assert.throws(() => assess(afterExit), /process-exit must be the final event/i)
  const badProcessExit = makeRows({ settledBeforeWillQuit: 0, processExit: true })
  eventRow(badProcessExit, 'process-exit').details.pending = 7
  assert.throws(() => assess(badProcessExit), /process-exit pending/i)
})
