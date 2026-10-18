import assert from 'node:assert/strict'
import { test } from 'node:test'
const { classifyGraphCancellation, graphFilterScreenshots, prepareGraphFilterProof, publishGraphFilterProof, runGraphFilterProof } = await import(new URL('../scripts/tocktutor-graph-filters-proof.mjs', import.meta.url).href)

test('graph-filter preparation requires the exact new screenshot allowlist before copying inputs', () => {
  assert.deepEqual(graphFilterScreenshots, ['local-directions.png', 'local-neighbors.png', 'linked-local-graph.png', 'filtered-orphans.png'])
  assert.throws(() => prepareGraphFilterProof({ screenshots: ['tocktutor-graph.png'] }), /screenshot allowlist/u)
})

test('graph proof records only exact owned read cancellations during explicit graph or note changes', () => {
  const origin = 'http://127.0.0.1:34567'
  assert.equal(classifyGraphCancellation(`${origin}/api/tocktutorWorkbench/graph`, 'net::ERR_ABORTED', 'direction', origin), 'superseded-graph-read')
  assert.equal(classifyGraphCancellation(`${origin}/api/tocktutorWorkbench/listTree`, 'net::ERR_ABORTED', 'reload', origin), 'superseded-tree-read')
  assert.equal(classifyGraphCancellation(`${origin}/api/tocktutorWorkbench/links`, 'net::ERR_ABORTED', 'note-navigation', origin), 'superseded-note-inspection')
  assert.equal(classifyGraphCancellation(`${origin}/api/tocktutorWorkbench/outline`, 'net::ERR_ABORTED', 'note-navigation', origin), 'superseded-note-inspection')
  for (const [url, error, step] of [
    [`${origin}/api/tocktutorWorkbench/graph`, 'net::ERR_FAILED', 'direction'],
    ['http://127.0.0.1:34568/api/tocktutorWorkbench/graph', 'net::ERR_ABORTED', 'direction'],
    [`${origin}/api/tocktutorWorkbench/graph`, 'net::ERR_ABORTED', null],
    [`${origin}/api/tocktutorWorkbench/save`, 'net::ERR_ABORTED', 'direction'],
    [`${origin}/api/tocktutorWorkbench/listTree`, 'net::ERR_ABORTED', 'direction'],
    [`${origin}/api/tocktutorWorkbench/graph?secret=not-recorded`, 'net::ERR_ABORTED', 'save'],
    [`${origin}/api/tocktutorWorkbench/links`, 'net::ERR_FAILED', 'note-navigation'],
    [`${origin}/api/tocktutorWorkbench/outline`, 'net::ERR_ABORTED', null],
    [`${origin}/api/tocktutorWorkbench/saveDocument`, 'net::ERR_ABORTED', 'note-navigation'],
  ]) assert.equal(classifyGraphCancellation(url, error, step, origin), null)
})

test('graph-filter proof refuses an unowned browser before connection', async () => {
  await assert.rejects(runGraphFilterProof({}), /owned extended_display receipt/u)
})

test('graph-filter publication refuses incomplete checks or an unverified app tree', () => {
  const plan = { owned: { id: 'owned-test', rootPid: 123 } }
  assert.throws(() => publishGraphFilterProof(plan, { checksPassed: false }, {}, '/tmp/not-published'), /checks and verified owned cleanup/u)
  assert.throws(() => publishGraphFilterProof(plan, { checksPassed: true }, { stopped: true, id: 'other', rootPid: 123, remaining: [] }, '/tmp/not-published'), /checks and verified owned cleanup/u)
  assert.throws(() => publishGraphFilterProof(plan, { checksPassed: true }, { stopped: true, id: 'owned-test', rootPid: 123, remaining: [456] }, '/tmp/not-published'), /remaining/u)
})
