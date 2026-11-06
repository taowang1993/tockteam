import assert from 'node:assert/strict'

const schema = 'native-pending-quit-event/v1'
const lowerSha256 = /^[a-f0-9]{64}$/
const decimalNs = /^(?:0|[1-9][0-9]{0,23})$/
const nodeVersionPattern = /^v[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value))
}

function exactKeys(value, keys, label) {
  assert.ok(isRecord(value), `${label} must be an object`)
  assert.deepEqual(Object.keys(value).sort(), [...keys].sort(), `${label} fields`)
}

function positiveSafeInteger(value, label) {
  assert.ok(Number.isSafeInteger(value) && value > 0, `${label} must be a positive safe integer`)
}

function validateExpected(expected) {
  exactKeys(expected, ['nonce', 'pid', 'windowId', 'helperSha256', 'nativeSha256'], 'expected identity')
  assert.equal(typeof expected.nonce, 'string')
  assert.match(expected.nonce, lowerSha256, 'expected nonce')
  positiveSafeInteger(expected.pid, 'expected pid')
  positiveSafeInteger(expected.windowId, 'expected windowId')
  assert.match(expected.helperSha256, lowerSha256, 'expected helper SHA-256')
  assert.match(expected.nativeSha256, lowerSha256, 'expected native SHA-256')
}

function readCanonicalUtf8(input) {
  assert.ok(typeof input === 'string' || Buffer.isBuffer(input), 'log must be a Buffer or string')
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8')
  assert.ok(bytes.length <= 65_536, 'log exceeds 65536 bytes')
  let text
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new Error('log is not valid canonical UTF-8')
  }
  assert.ok(Buffer.from(text, 'utf8').equals(bytes), 'log is not canonical UTF-8')
  assert.ok(!text.includes('\r'), 'log must use LF line endings')
  assert.ok(!text.startsWith('\uFEFF'), 'log must not contain a UTF-8 BOM')
  assert.ok(text.endsWith('\n'), 'log must end with a newline')
  const lines = text.slice(0, -1).split('\n')
  assert.ok(lines.length > 0 && lines.length <= 64, 'log must contain 1 to 64 rows')
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    assert.ok(line !== undefined && line.length > 0, `row ${index + 1} must not be empty`)
    assert.ok(Buffer.byteLength(line, 'utf8') <= 4096, `row ${index + 1} exceeds 4096 bytes`)
  }
  return lines
}

function sameOrLaterDecimal(current, previous) {
  if (current.length !== previous.length) return current.length > previous.length
  return current >= previous
}

function expectDetails(row, keys) {
  exactKeys(row.details, keys, `${row.event} details`)
}

export function assessNativeQuitEvents(bytes, expected, exit) {
  exactKeys(exit, ['code', 'signal'], 'process exit')
  assert.equal(exit.code, 0, 'process exit code must be zero')
  assert.equal(exit.signal, null, 'process must not exit from a signal')
  validateExpected(expected)

  const lines = readCanonicalUtf8(bytes)
  let previousTimeNs
  const rows = lines.map((line, index) => {
    let row
    try {
      row = JSON.parse(line)
    } catch {
      throw new Error(`row ${index + 1} is not valid JSON`)
    }
    exactKeys(row, ['schema', 'nonce', 'pid', 'sequence', 'timeNs', 'event', 'details'], `row ${index + 1}`)
    assert.equal(row.schema, schema, `row ${index + 1} schema`)
    assert.equal(row.nonce, expected.nonce, `row ${index + 1} nonce`)
    assert.equal(row.pid, expected.pid, `row ${index + 1} pid`)
    assert.ok(Number.isSafeInteger(row.sequence) && row.sequence === index + 1, `row ${index + 1} sequence`)
    assert.equal(typeof row.timeNs, 'string', `row ${index + 1} timeNs`)
    assert.match(row.timeNs, decimalNs, `row ${index + 1} timeNs format`)
    if (previousTimeNs !== undefined) assert.ok(sameOrLaterDecimal(row.timeNs, previousTimeNs), `row ${index + 1} timeNs must be nondecreasing`)
    previousTimeNs = row.timeNs
    assert.equal(typeof row.event, 'string', `row ${index + 1} event`)
    assert.ok(isRecord(row.details), `row ${index + 1} details`)
    return row
  })

  let armed = false
  let queued = false
  let busy = false
  let beforeQuitAttempts = 0
  let pending = 0
  let pendingAtFirstQuit = 0
  let pendingAtWillQuit = -1
  let pendingAtQuit = -1
  let nodeVersion
  let ownerAlive = true
  const settled = new Set()
  let allSettled = false
  let willQuit = false
  let quit = false
  let processExit = false
  const observeOwnerAlive = (value, label) => {
    assert.equal(typeof value, 'boolean', `${label} ownerAlive must be boolean`)
    assert.ok(ownerAlive || value === false, `${label} ownerAlive cannot become true again`)
    if (!value) ownerAlive = false
    return value
  }

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex]
    assert.ok(row)
    const details = row.details
    switch (row.event) {
      case 'armed': {
        assert.equal(rowIndex, 0, 'armed must be first')
        assert.equal(armed, false, 'armed must occur exactly once')
        expectDetails(row, ['windowId', 'delayMs', 'nodeVersion', 'helperSha256', 'nativeSha256', 'menuAbiVersion', 'ownerAlive'])
        positiveSafeInteger(details.windowId, 'armed windowId')
        assert.equal(details.windowId, expected.windowId, 'armed windowId')
        assert.equal(details.delayMs, 5000, 'armed delayMs')
        assert.equal(typeof details.nodeVersion, 'string')
        assert.match(details.nodeVersion, nodeVersionPattern, 'armed nodeVersion')
        assert.equal(details.helperSha256, expected.helperSha256, 'armed helper SHA-256')
        assert.equal(details.nativeSha256, expected.nativeSha256, 'armed native SHA-256')
        assert.equal(details.menuAbiVersion, 6, 'armed menu ABI version')
        assert.equal(details.ownerAlive, true, 'owner must be alive when armed')
        nodeVersion = details.nodeVersion
        armed = true
        break
      }
      case 'queued': {
        assert.equal(armed, true, 'queued must follow armed')
        assert.equal(queued, false, 'queued must occur exactly once')
        assert.equal(busy, false, 'queued must precede busy')
        expectDetails(row, ['jobs', 'pending'])
        assert.equal(details.jobs, 8, 'queued native job count')
        assert.equal(details.pending, 8, 'queued pending count')
        pending = 8
        queued = true
        break
      }
      case 'busy': {
        assert.equal(queued, true, 'busy must follow queued')
        assert.equal(busy, false, 'busy must occur exactly once')
        assert.equal(beforeQuitAttempts, 0, 'busy must precede before-quit')
        expectDetails(row, ['symbolRefused', 'artworkRefused', 'pending'])
        assert.equal(details.symbolRefused, true, 'busy symbol refusal')
        assert.equal(details.artworkRefused, true, 'busy artwork refusal')
        assert.equal(details.pending, 8, 'busy pending count')
        busy = true
        break
      }
      case 'before-quit': {
        assert.equal(busy, true, 'before-quit must follow busy')
        assert.equal(willQuit, false, 'before-quit must precede will-quit')
        assert.equal(quit, false, 'before-quit must precede quit')
        assert.ok(beforeQuitAttempts < 4, 'at most four before-quit attempts are allowed')
        expectDetails(row, ['attempt', 'pending', 'ownerAlive'])
        beforeQuitAttempts++
        assert.equal(details.attempt, beforeQuitAttempts, 'before-quit attempts must be contiguous')
        assert.ok(Number.isSafeInteger(details.pending) && details.pending >= 0 && details.pending <= 8, 'before-quit pending count')
        assert.equal(details.pending, pending, 'before-quit pending must match current pending count')
        if (beforeQuitAttempts === 1) assert.equal(details.ownerAlive, true, 'owner must be alive for the first before-quit')
        observeOwnerAlive(details.ownerAlive, 'before-quit')
        if (beforeQuitAttempts === 1) {
          assert.equal(details.pending, 8, 'first before-quit must observe eight pending jobs')
          assert.equal(settled.size, 0, 'first before-quit must precede job settlement')
          pendingAtFirstQuit = details.pending
        }
        break
      }
      case 'job-settled': {
        assert.equal(busy, true, 'job-settled must follow busy')
        assert.ok(beforeQuitAttempts > 0, 'job-settled must follow first before-quit')
        assert.equal(processExit, false, 'job-settled must precede process-exit')
        expectDetails(row, ['index', 'kind', 'status', 'message', 'pending', 'ownerAlive'])
        assert.ok(Number.isSafeInteger(details.index) && details.index >= 0 && details.index < 8, 'job-settled index')
        assert.equal(settled.has(details.index), false, 'job-settled index must be unique')
        const kind = details.index < 4 ? 'symbol' : 'artwork'
        assert.equal(details.kind, kind, 'job-settled kind')
        assert.equal(details.status, 'rejected', 'stale native completion status')
        assert.equal(details.message, kind === 'symbol' ? 'The extension symbol is no longer current.' : 'The extension icon is no longer current.', 'stale native completion message')
        assert.ok(pending > 0, 'job-settled requires pending work')
        pending--
        assert.equal(details.pending, pending, 'job-settled pending must decrement by one')
        observeOwnerAlive(details.ownerAlive, 'job-settled')
        settled.add(details.index)
        break
      }
      case 'all-settled': {
        assert.equal(allSettled, false, 'all-settled must occur exactly once')
        assert.equal(settled.size, 8, 'all-settled must follow eight settled jobs')
        assert.equal(pending, 0, 'all-settled requires zero pending jobs')
        expectDetails(row, ['jobs', 'pending', 'staleRejections'])
        assert.equal(details.jobs, 8, 'all-settled jobs')
        assert.equal(details.pending, 0, 'all-settled pending')
        assert.equal(details.staleRejections, 8, 'all-settled stale rejections')
        allSettled = true
        break
      }
      case 'will-quit': {
        assert.equal(beforeQuitAttempts > 0, true, 'will-quit must follow before-quit')
        assert.equal(willQuit, false, 'will-quit must occur exactly once')
        expectDetails(row, ['pending', 'ownerAlive'])
        assert.equal(details.pending, pending, 'will-quit pending must match current pending count')
        assert.ok(Number.isSafeInteger(details.pending) && details.pending >= 0 && details.pending <= 8, 'will-quit pending range')
        assert.equal(observeOwnerAlive(details.ownerAlive, 'will-quit'), false, 'owner must be closed at will-quit')
        pendingAtWillQuit = details.pending
        willQuit = true
        break
      }
      case 'quit': {
        assert.equal(willQuit, true, 'quit must follow will-quit')
        assert.equal(quit, false, 'quit must occur exactly once')
        expectDetails(row, ['pending', 'ownerAlive', 'code'])
        assert.equal(details.pending, pending, 'quit pending must match current pending count')
        assert.ok(Number.isSafeInteger(details.pending) && details.pending >= 0 && details.pending <= 8, 'quit pending range')
        assert.equal(observeOwnerAlive(details.ownerAlive, 'quit'), false, 'owner must remain closed at quit')
        assert.equal(details.code, 0, 'quit code')
        pendingAtQuit = details.pending
        quit = true
        break
      }
      case 'process-exit': {
        assert.equal(quit, true, 'process-exit must follow quit')
        assert.equal(processExit, false, 'process-exit must occur at most once')
        assert.equal(rowIndex, rows.length - 1, 'process-exit must be the final event')
        expectDetails(row, ['pending', 'code', 'ownerAlive'])
        assert.equal(details.pending, pending, 'process-exit pending must match current pending count')
        assert.ok(Number.isSafeInteger(details.pending) && details.pending >= 0 && details.pending <= 8, 'process-exit pending range')
        assert.equal(details.code, 0, 'process-exit code')
        assert.equal(observeOwnerAlive(details.ownerAlive, 'process-exit'), false, 'owner must remain closed at process-exit')
        processExit = true
        break
      }
      case 'error':
        throw new Error('native quit event log contains an error event')
      default:
        throw new Error(`unknown native quit event: ${row.event}`)
    }
  }

  assert.equal(armed, true, 'armed event is required')
  assert.equal(queued, true, 'queued event is required')
  assert.equal(busy, true, 'busy event is required')
  assert.ok(beforeQuitAttempts >= 1 && beforeQuitAttempts <= 4, 'one to four before-quit attempts are required')
  assert.equal(willQuit, true, 'will-quit event is required')
  assert.equal(quit, true, 'quit event is required')
  assert.equal(allSettled, settled.size === 8, 'all-settled must appear exactly when all eight jobs settled')
  assert.equal(pending, 8 - settled.size, 'pending count must track observed native settlements')
  const lastEvent = rows[rows.length - 1]?.event
  if (processExit) assert.equal(lastEvent, 'process-exit')
  else assert.ok(lastEvent === 'quit' || lastEvent === 'job-settled' || lastEvent === 'all-settled', 'last event without process-exit')

  return {
    passed: true,
    nativeJobs: 8,
    peakPendingNativeJobs: 8,
    pendingAtFirstQuit,
    beforeQuitAttempts,
    settledJobs: settled.size,
    staleCompletionRefusals: settled.size,
    pendingAtWillQuit,
    pendingAtQuit,
    pendingAtLastObservation: pending,
    nodeVersion,
    ownerWindowId: expected.windowId,
    ownerWindowClosedBeforeWillQuit: true,
    nativeWorkCancelled: false,
    quitRequestedWhileNativeJobsPending: true,
    nativeJobsDrainedBeforeEnvironmentExit: settled.size === 8,
    nativeJobsDrainedBeforeWillQuit: pendingAtWillQuit === 0,
    exactEnvironmentDestroyedWhileJobsPending: false,
    fullNativeArtworkMatrix: false,
    wholeGoalComplete: false,
  }
}
