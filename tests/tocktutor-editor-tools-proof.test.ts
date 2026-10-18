import assert from 'node:assert/strict'
import test from 'node:test'
const { editorToolsScreenshots, prepareWritingProof, publishWritingProof, runWritingProof, classifyWritingCancellation } = await import(new URL('../scripts/tocktutor-writing-palette-proof.mjs', import.meta.url).href)

test('editor tools use a separate exact screenshot allowlist', () => {
  assert.deepEqual(editorToolsScreenshots, ['editor-tools.png', 'multiple-cursors.png', 'reading-default.png'])
  for (const screenshots of [undefined, [], ['all'], ['writing-preferences.png'], [...(editorToolsScreenshots ?? []), '../extra.png']]) {
    assert.throws(() => prepareWritingProof({ batch: 'editor-tools', screenshots } as never), /Explicit exact screenshot allowlist/)
  }
  assert.throws(() => prepareWritingProof({ batch: 'unknown', screenshots: editorToolsScreenshots } as never), /Unknown command batch/)
})

test('appearance navigation classifies only the exact owned tree read cancellation', () => {
  const origin = 'http://127.0.0.1:12345'
  assert.equal(classifyWritingCancellation(`${origin}/api/tocktutorWorkbench/listTree`, 'net::ERR_ABORTED', 'appearance-navigation', origin), 'tree')
  for (const [url, error] of [
    [`${origin}/api/tocktutorWorkbench/saveDocument`, 'net::ERR_ABORTED'],
    [`${origin}/api/tocktutorWorkbench/createDocument`, 'net::ERR_ABORTED'],
    [`${origin}/api/tocktutorAssistant/audit`, 'net::ERR_ABORTED'],
    [`${origin}/api/tocktutorWorkbench/listTree`, 'net::ERR_FAILED'],
    ['http://127.0.0.1:9999/api/tocktutorWorkbench/listTree', 'net::ERR_ABORTED'],
  ]) assert.equal(classifyWritingCancellation(url, error, 'appearance-navigation', origin), null)
})

test('editor tools cannot connect without an owned extended-display receipt', async () => {
  await assert.rejects(runWritingProof({ approvedSurfaces: ['editor-tools'], screenshots: editorToolsScreenshots } as never), /owned extended_display receipt/)
})

test('editor tools cannot publish failed checks or another run\'s cleanup', () => {
  assert.throws(() => publishWritingProof({ approvedSurfaces: ['editor-tools'] } as never, { checksPassed: false } as never, {} as never, '/tmp/not-allowed'))
  assert.throws(() => publishWritingProof({ approvedSurfaces: ['editor-tools'], owned: { id: 'one', rootPid: 1 } } as never,
    { checksPassed: true } as never, { stopped: true, id: 'another', rootPid: 1, remaining: [] } as never, '/tmp/not-allowed'))
})
