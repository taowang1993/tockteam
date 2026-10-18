import assert from 'node:assert/strict'
import test from 'node:test'
const { writingScreenshots, prepareWritingProof, publishWritingProof, runWritingProof, classifyWritingCancellation } = await import(new URL('../scripts/tocktutor-writing-palette-proof.mjs', import.meta.url).href)

test('writing proof requires an exact explicit screenshot allowlist before copying', () => {
  for (const screenshots of [undefined, [], ['all'], [...writingScreenshots, '../extra.png']]) {
    assert.throws(() => prepareWritingProof({ screenshots } as never), /Explicit exact screenshot allowlist/)
  }
})
test('only exact owned-origin lifecycle cancellations are classified, never failed saves or arbitrary errors', () => {
  const origin = 'http://127.0.0.1:12345'
  assert.equal(classifyWritingCancellation(`${origin}/api/tocktutorAssistant/audit`, 'net::ERR_ABORTED', 'note-navigation', origin), 'assistant')
  assert.equal(classifyWritingCancellation(`${origin}/api/tocktutorWorkbench/listTree`, 'net::ERR_ABORTED', 'note-current', origin), 'tree')
  for (const [url, error, step] of [
    [`${origin}/api/tocktutorAssistant/audit`, 'net::ERR_ABORTED', null],
    [`${origin}/api/tocktutorAssistant/audit`, 'net::ERR_FAILED', 'note-navigation'],
    ['http://127.0.0.1:9999/api/tocktutorAssistant/audit', 'net::ERR_ABORTED', 'note-navigation'],
    [`${origin}/api/tocktutorWorkbench/saveDocument`, 'net::ERR_ABORTED', 'note-navigation'],
  ]) assert.equal(classifyWritingCancellation(url, error, step, origin), null)
})

test('writing proof refuses an unowned browser before connection', async () => {
  await assert.rejects(runWritingProof({} as never), /owned extended_display receipt/)
})
test('writing proof refuses failed checks or missing full-tree cleanup before publication', () => {
  assert.throws(() => publishWritingProof({} as never, { checksPassed: false } as never, {} as never, '/tmp/not-allowed'))
  assert.throws(() => publishWritingProof({ owned: { id: 'one', rootPid: 1 } } as never, { checksPassed: true } as never,
    { stopped: true, id: 'another', rootPid: 1, remaining: [] } as never, '/tmp/not-allowed'))
})
