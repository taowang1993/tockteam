import assert from 'node:assert/strict'

const parentKind = {
  final: null,
  validation: 'final',
  catalog: 'validation',
  lookup: 'catalog',
  install: 'catalog',
  files: 'install',
  digest: 'install',
  trust: 'install',
  state: 'install',
  namespace: 'catalog',
  publication: 'final',
  controller: 'publication',
}

const hasKinds = (spans, indexes, kinds) => indexes.length === kinds.length
  && indexes.every((index, position) => spans[index].kind === kinds[position])

function completeTree(spans, children, catalogCalls, expectedSnapshots) {
  if (!Number.isSafeInteger(expectedSnapshots) || catalogCalls !== expectedSnapshots) return false
  if (!hasKinds(spans, children[0], ['validation', 'publication'])) return false
  for (const index of children[children[0][0]]) {
    if (!hasKinds(spans, children[index], ['lookup', 'install', 'namespace'])) return false
    if (!hasKinds(spans, children[children[index][1]], ['files', 'digest', 'trust', 'state'])) return false
  }
  return true
}

function totals(spans, children) {
  const timings = {}
  for (const [index, span] of spans.entries()) {
    const inclusiveMs = span.end - span.start
    let exclusiveMs = inclusiveMs
    for (const child of children[index]) exclusiveMs -= spans[child].end - spans[child].start
    const total = timings[span.kind] ??= { count: 0, inclusiveMs: 0, exclusiveMs: 0 }
    total.count++
    total.inclusiveMs += inclusiveMs
    total.exclusiveMs += Math.max(0, exclusiveMs)
  }
  return timings
}

export function createRestoreTiming(now, maxSpans = 2048) {
  assert.equal(typeof now, 'function')
  assert.ok(Number.isSafeInteger(maxSpans) && maxSpans > 0 && maxSpans <= 2048)
  const spans = []
  let active = null, last = 0, fault = null

  function clock() {
    try {
      const tick = now()
      if (Number.isFinite(tick) && tick >= last) {
        last = tick
        return tick
      }
    } catch { /* The clock is an observer. */ }
    fault = 'clock'
    return null
  }

  function start(kind) {
    if (fault || (active === null && kind !== 'final')) return null
    const parent = active === null ? null : spans[active].kind
    if (typeof kind !== 'string' || !Object.hasOwn(parentKind, kind) || parentKind[kind] !== parent
      || (kind === 'final' && spans.length !== 0)) {
      fault = 'span-parent'
      return null
    }
    if (spans.length === maxSpans) {
      fault = 'span-limit'
      return null
    }
    const tick = clock()
    if (tick === null) return null
    const token = spans.length
    spans.push({ kind, parent: active, start: tick, end: null })
    active = token
    return token
  }

  function end(token) {
    if (fault || token === null) return
    if (token !== active) {
      fault = 'span-close-order'
      return
    }
    const tick = clock()
    if (tick === null) return
    const span = spans[token]
    span.end = tick
    active = span.parent
  }

  function measure(kind, operation) {
    const token = start(kind)
    try { return operation() }
    finally { end(token) }
  }

  function report(outcome, expectedSnapshots) {
    const snapshot = spans.map(span => ({ ...span }))
    const catalogCalls = snapshot.filter(span => span.kind === 'catalog').length
    const publicationStarted = snapshot.some(span => span.kind === 'publication')
    const evidence = (status, problem = null, timings = null) => ({
      status, fault: problem, publicationStarted: problem ? null : publicationStarted,
      catalogCalls, spans: snapshot, timings,
    })
    if (fault) return evidence('invalid', fault)
    if (active !== null) return evidence('invalid', 'open-span')
    if (!['restored', 'refused', 'threw'].includes(outcome)) return evidence('invalid', 'outcome')
    if (outcome !== 'restored') return evidence(spans.length === 0 ? 'before-final' : outcome)
    if (spans.length === 0) return evidence('invalid', 'missing-spans')

    const children = spans.map(() => [])
    for (const [index, span] of spans.entries()) {
      if (span.parent !== null) children[span.parent].push(index)
    }
    if (!completeTree(spans, children, catalogCalls, expectedSnapshots)) return evidence('invalid', 'missing-spans')
    return evidence('complete', null, totals(spans, children))
  }

  return Object.freeze({ start, end, measure, report })
}
