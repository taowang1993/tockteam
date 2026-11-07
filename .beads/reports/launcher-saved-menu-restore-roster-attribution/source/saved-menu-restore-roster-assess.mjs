import assert from 'node:assert/strict'

const expectedOrder = [[1, 'ordinary'], [1, 'probe'], [2, 'probe'], [2, 'ordinary'], [3, 'ordinary'], [3, 'probe']]
const expectedCounts = { final: 1, validation: 1, publication: 1, catalog: 64, lookup: 64,
  install: 64, files: 64, digest: 64, trust: 64, state: 64, namespace: 64, controller: 64 }
const expectedChildren = {
  final: ['validation', 'publication'],
  validation: Array(64).fill('catalog'),
  publication: Array(64).fill('controller'),
  catalog: ['lookup', 'install', 'namespace'],
  install: ['files', 'digest', 'trust', 'state'],
}
const kinds = Object.keys(expectedCounts).sort()
const epsilonMs = 1e-6
const finiteNonnegative = value => Number.isFinite(value) && value >= 0
const near = (actual, expected, label) => assert.ok(Math.abs(actual - expected) <= epsilonMs, label)
const medianOfThree = values => [...values].sort((left, right) => left - right)[1]

function validateTiming(timing, wallMs, maxEventLoopGapMs) {
  assert.equal(timing.status, 'complete')
  assert.equal(timing.fault, null)
  assert.equal(timing.publicationStarted, true)
  assert.equal(timing.catalogCalls, 64)
  const { spans, timings } = timing
  assert.equal(spans.length, 579)
  assert.equal(spans[0].kind, 'final')
  assert.equal(spans[0].parent, null)
  const children = spans.map(() => [])
  let previousStart = 0
  for (const [index, span] of spans.entries()) {
    assert.ok(Object.hasOwn(expectedCounts, span.kind))
    assert.ok(finiteNonnegative(span.start) && finiteNonnegative(span.end))
    assert.ok(span.start >= previousStart && span.end >= span.start)
    previousStart = span.start
    if (index === 0) continue
    assert.ok(Number.isSafeInteger(span.parent) && span.parent >= 0 && span.parent < index, 'Invalid span parent index')
    const parent = spans[span.parent], siblings = children[span.parent]
    assert.ok(expectedChildren[parent.kind]?.includes(span.kind), 'Unexpected span parent kind')
    assert.ok(span.start >= parent.start && span.end <= parent.end, 'Child span crosses its parent')
    assert.ok(siblings.length === 0 || span.start >= siblings.at(-1).end, 'Sibling spans overlap')
    siblings.push(span)
  }

  const observed = Object.fromEntries(kinds.map(kind => [kind, { count: 0, inclusiveMs: 0, exclusiveMs: 0 }]))
  for (const [index, span] of spans.entries()) {
    const direct = children[index]
    assert.deepEqual(direct.map(child => child.kind), expectedChildren[span.kind] ?? [])
    const duration = span.end - span.start
    const childDuration = direct.reduce((sum, child) => sum + (child.end - child.start), 0)
    const row = observed[span.kind]
    row.count++
    row.inclusiveMs += duration
    row.exclusiveMs += duration - childDuration
  }
  assert.deepEqual(Object.keys(timings).sort(), kinds)
  for (const kind of kinds) {
    assert.equal(observed[kind].count, expectedCounts[kind])
    assert.equal(timings[kind].count, observed[kind].count)
    for (const field of ['inclusiveMs', 'exclusiveMs']) {
      assert.ok(finiteNonnegative(timings[kind][field]))
      near(timings[kind][field], observed[kind][field], `${kind} ${field} differs from its span arithmetic`)
    }
  }
  const finalMs = observed.final.inclusiveMs
  near(Object.values(observed).reduce((sum, row) => sum + row.exclusiveMs, 0), finalMs, 'Exclusive totals must partition the final span')
  assert.ok(finalMs <= wallMs + epsilonMs, 'Final span exceeds the restore wall time')
  assert.ok(finalMs <= maxEventLoopGapMs + epsilonMs, 'Final span exceeds the maximum event-loop gap')
  return timings
}

/** Independently account for every direct span, then summarize the matched observations. */
export function assessRestoreRosterSamples(samples) {
  assert.ok(Array.isArray(samples) && samples.length === expectedOrder.length)
  const { wireSha256 } = samples[0]
  assert.match(wireSha256, /^[a-f0-9]{64}$/u)
  const rows = samples.map(({ timing, ...row }, index) => {
    assert.equal(row.event, 'sample')
    assert.deepEqual([row.round, row.comparator], expectedOrder[index])
    assert.equal(row.restoredButtons, 64)
    assert.equal(row.closed, 64)
    assert.equal(row.runtimeCalls, 0)
    assert.equal(row.errors, 0)
    assert.equal(row.wireSha256, wireSha256, 'Restore samples differ in stable wire SHA-256')
    for (const field of ['wallMs', 'maxEventLoopGapMs', 'initialTimerLatenessMs']) assert.ok(finiteNonnegative(row[field]), field)
    assert.ok(row.initialTimerLatenessMs <= row.maxEventLoopGapMs)
    if (row.comparator === 'ordinary') {
      assert.equal(timing, null)
      return { ...row, timing: null }
    }
    return { ...row, timing: { timings: validateTiming(timing, row.wallMs, row.maxEventLoopGapMs) } }
  })
  const ordinary = rows.filter(row => row.comparator === 'ordinary')
  const probe = rows.filter(row => row.comparator === 'probe')
  const matchedObserverDeltas = probe.map((row, index) => ({ round: row.round,
    wallMs: row.wallMs - ordinary[index].wallMs, maxEventLoopGapMs: row.maxEventLoopGapMs - ordinary[index].maxEventLoopGapMs }))
  const medians = Object.fromEntries(['wallMs', 'maxEventLoopGapMs'].map(field => [field, {
    ordinary: medianOfThree(ordinary.map(row => row[field])), probe: medianOfThree(probe.map(row => row[field])),
  }]))
  const timingMedians = Object.fromEntries(kinds.map(kind => [kind, {
    count: expectedCounts[kind],
    inclusiveMs: medianOfThree(probe.map(row => row.timing.timings[kind].inclusiveMs)),
    exclusiveMs: medianOfThree(probe.map(row => row.timing.timings[kind].exclusiveMs)),
  }]))
  return { wireSha256, rows, matchedObserverDeltas, medians, timingMedians }
}
