import assert from 'node:assert/strict'

function ordered(times) {
  assert.ok(times.length >= 2)
  for (const [index, t] of times.entries()) {
    assert.ok(Number.isFinite(t) && (!index || t >= times[index - 1]))
  }
  return times
}

function callbacks(stamps) {
  const times = ordered(stamps.map(([ms]) => ms))
  assert.ok(times[0] >= 0)
  return times.slice(1) // The live clock reads synchronously once before its first callback.
}

const duration = ([start, end]) => end - start
const longest = gaps => gaps.reduce((best, gap) => duration(gap) > duration(best) ? gap : best)

// Times are relative to the last native update. Use actual timer endpoints,
// including any overrun of a deadline. Never insert a callback at a phase boundary.
export function measureGaps({ publication, samples, stamps, settlingStamps }) {
  const early = ordered(samples.map(t => t - publication.end))
  const live = callbacks(stamps)
  const boundary = live.at(-1)
  const settling = callbacks(settlingStamps).map(t => t + boundary)
  const times = [...new Set([...early, ...live, ...settling])].sort((a, b) => a - b)
  assert.ok(times[0] <= 0 && boundary > 0)
  const gaps = times.slice(1).map((end, index) => [times[index], end])
  const crossing = gaps.find(([start, end]) => start <= 0 && end > 0)
  assert.ok(crossing)
  return {
    crossing,
    later: longest(gaps.filter(([start, end]) => start >= crossing[1] && end <= boundary)),
    settling: longest(gaps.filter(([start]) => start >= boundary)),
    full: longest(gaps.filter(([, end]) => end > 0)),
    all: longest(gaps),
  }
}

// A sample belongs to one half-open interval. Keep weights separate from elapsed time.
export function samplesInGap(stream, originNs, [start, end]) {
  assert.ok(Number.isSafeInteger(originNs) && start < end)
  const lo = originNs + Math.round(start * 1e6)
  const hi = originNs + Math.round(end * 1e6)
  return stream.filter(([ns]) => ns >= lo && ns < hi)
}
