import assert from 'node:assert/strict'
import test from 'node:test'
import { mapSavedMenuTraceWindows } from './saved-menu-fixed-trace-windows-01.mjs'

const pid = 42, tid = 17
const mark = (event, timeMs, fields = {}) => ({
  event, timeNs: timeMs * 1_000_000, pid, tid, threadName: 'Main Thread', identifier: 'exclusive', ...fields,
})
const markers = (begin, first, end) => [
  mark('Begin', begin), mark('End', first), mark('Begin', first + 0.01), mark('End', end),
]
const sample = (pass, mode, firstTickMs, startMs, endMs) => ({
  pass, mode, observation: { durationMs: 500, firstTickMs, windowElapsedMs: 500,
    maxLaterGap: { startMs, endMs, durationMs: endMs - startMs } },
})

test('maps each later stall against the same Main thread and the matching first callback', () => {
  const signposts = [...markers(1_000, 1_010, 1_500), ...markers(1_800, 1_960, 2_300)].reverse()
  const passes = [sample(1, 'control', 10, 10, 205), sample(2, 'before', 160, 210, 310)]
  const [first, second] = mapSavedMenuTraceWindows(signposts, passes, pid)
  assert.deepEqual(first.first, { beginNs: 1_000_000_000, endNs: 1_010_000_000 })
  assert.deepEqual(first.late, { beginNs: 1_010_010_000, endNs: 1_500_000_000 })
  assert.deepEqual(first.largestLater, { beginNs: 1_010_010_000, endNs: 1_205_000_000 })
  assert.deepEqual(second.largestLater, { beginNs: 2_010_000_000, endNs: 2_110_000_000 })
  assert.equal(first.tid, tid)
  assert.equal(second.tid, tid)
})

test('rejects incomplete, foreign, or misaligned trace markers', () => {
  const signposts = markers(1_000, 1_010, 1_500)
  const passes = [sample(1, 'control', 10, 10, 205)]
  assert.throws(() => mapSavedMenuTraceWindows(signposts.slice(1), passes, pid), /complete signpost intervals/u)
  assert.throws(() => mapSavedMenuTraceWindows([{ ...signposts[0], pid: 77 }, ...signposts.slice(1)], passes, pid), /different process/u)
  assert.throws(() => mapSavedMenuTraceWindows([{ ...signposts[0], tid: 23 }, ...signposts.slice(1)], passes, pid), /different thread/u)
  assert.throws(() => mapSavedMenuTraceWindows(markers(1_000, 1_040, 1_500), passes, pid), /clocks disagree/u)
})

test('reports no later gap when the first callback reaches the end of observation', () => {
  const observation = { durationMs: 500, firstTickMs: 502, windowElapsedMs: 502, maxLaterGap: null }
  const [window] = mapSavedMenuTraceWindows(markers(1_000, 1_502, 1_502.05), [{ pass: 1, mode: 'control', observation }], pid)
  assert.equal(window.largestLater, null)
})
