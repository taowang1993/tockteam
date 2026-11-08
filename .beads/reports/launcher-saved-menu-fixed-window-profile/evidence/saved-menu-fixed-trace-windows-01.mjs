import assert from 'node:assert/strict'

const nsPerMs = 1_000_000
const clockToleranceNs = 5 * nsPerMs

export function mapSavedMenuTraceWindows(signposts, passes, expectedPid) {
  assert.ok(Number.isSafeInteger(expectedPid) && expectedPid > 0)
  assert.ok(Array.isArray(passes) && passes.length > 0 && passes.length <= 8)
  assert.equal(signposts.length, passes.length * 4, 'Each pass needs two complete signpost intervals')
  const ordered = [...signposts].sort((left, right) => left.timeNs - right.timeNs)
  const tid = ordered[0].tid
  assert.ok(Number.isSafeInteger(tid) && tid > 0)
  for (const [index, marker] of ordered.entries()) {
    assert.equal(marker.pid, expectedPid, 'Signpost belongs to a different process')
    assert.equal(marker.tid, tid, 'Signpost belongs to a different thread')
    assert.match(marker.threadName, /^Main Thread\b/u)
    assert.ok(Number.isSafeInteger(marker.timeNs) && marker.timeNs >= 0)
    if (index > 0) assert.ok(marker.timeNs > ordered[index - 1].timeNs, 'Ambiguous marker order')
    assert.equal(marker.event, index % 2 === 0 ? 'Begin' : 'End', 'Signpost intervals must alternate')
    assert.equal(marker.identifier, ordered[index - index % 2].identifier)
  }
  return passes.map(({ pass, mode, observation }, index) => {
    assert.equal(pass, index + 1)
    const [published, firstTick, afterFirst, finished] = ordered.slice(index * 4, index * 4 + 4).map(mark => mark.timeNs)
    const { firstTickMs, windowElapsedMs, durationMs, maxLaterGap } = observation
    assert.ok(Number.isFinite(firstTickMs) && firstTickMs > 0)
    assert.ok(Number.isFinite(windowElapsedMs) && windowElapsedMs >= firstTickMs && windowElapsedMs >= durationMs)
    assert.equal(durationMs, 500)
    const firstErrorMs = Math.abs((firstTick - published) / nsPerMs - firstTickMs)
    const wholeErrorMs = Math.abs((finished - published) / nsPerMs - windowElapsedMs)
    assert.ok(firstErrorMs <= 5 && wholeErrorMs <= 5 && afterFirst - firstTick <= clockToleranceNs,
      'Signposts and JavaScript clocks disagree')

    let largestLater = null
    if (maxLaterGap) {
      const { startMs, endMs, durationMs } = maxLaterGap
      assert.ok(Number.isFinite(startMs) && Number.isFinite(endMs) && startMs >= firstTickMs && endMs <= windowElapsedMs && endMs > startMs)
      assert.ok(Math.abs(durationMs - (endMs - startMs)) < 0.000001)
      const project = ms => firstTick + Math.round((ms - firstTickMs) * nsPerMs)
      const projectedBegin = project(startMs), projectedEnd = project(endMs)
      assert.ok(projectedBegin >= afterFirst - clockToleranceNs && projectedEnd <= finished + clockToleranceNs)
      const beginNs = Math.max(afterFirst, projectedBegin), endNs = Math.min(finished, projectedEnd)
      assert.ok(endNs > beginNs, 'Projected gap lies outside the later signpost interval')
      largestLater = { beginNs, endNs }
    }
    return { pass, mode, tid, firstTickMs, windowElapsedMs, firstErrorMs, wholeErrorMs,
      first: { beginNs: published, endNs: firstTick }, late: { beginNs: afterFirst, endNs: finished }, largestLater }
  })
}
