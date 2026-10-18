import assert from 'node:assert/strict'
import test from 'node:test'
const { supportScreenshots, prepareWritingProof, publishWritingProof, runWritingProof, sourceDocumentText } = await import(new URL('../scripts/tocktutor-writing-palette-proof.mjs', import.meta.url).href)

test('support proof reads the native Source document, not embed-widget display text', () => {
  assert.equal(typeof sourceDocumentText, 'function')
  const source = '![[Untitled.base]]\n'
  const element = { textContent: 'Untitled.baseviews: table', cmTile: { root: { view: { state: { doc: { toString: () => source } } } } } }
  assert.equal(sourceDocumentText(element), source)
  assert.throws(() => sourceDocumentText({ textContent: source }), /native Source document/)
})

test('support proof requires its separate exact allowlist before copying any resources', () => {
  assert.deepEqual(supportScreenshots, ['insert-new-base.png', 'help.png', 'release-notes.png', 'diagnostics.png'])
  for (const screenshots of [undefined, [], ['all'], ['editor-tools.png'], [...supportScreenshots, '../extra.png']]) {
    assert.throws(() => prepareWritingProof({ batch: 'support', screenshots } as never), /Explicit exact screenshot allowlist/)
  }
})

test('support proof cannot attach without an owned extended-display receipt', async () => {
  await assert.rejects(runWritingProof({ approvedSurfaces: ['support'], screenshots: supportScreenshots } as never), /owned extended_display receipt/)
})

test('support publication refuses failed checks, missing full-tree cleanup, or another run identity', () => {
  assert.throws(() => publishWritingProof({ approvedSurfaces: ['support'] } as never, { checksPassed: false } as never, {} as never, '/tmp/not-allowed'))
  assert.throws(() => publishWritingProof({ approvedSurfaces: ['support'], owned: { id: 'one', rootPid: 1 } } as never,
    { checksPassed: true } as never, { stopped: true, id: 'another', rootPid: 1, remaining: [] } as never, '/tmp/not-allowed'))
})
