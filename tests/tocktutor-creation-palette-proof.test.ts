import assert from 'node:assert/strict'
import test from 'node:test'
const { creationScreenshots, prepareCreationProof, publishCreationProof, runCreationProof } = await import(new URL('../scripts/tocktutor-creation-palette-proof.mjs', import.meta.url).href)

test('creation proof requires its exact explicit screenshot allowlist before copying anything', () => {
  for (const screenshots of [undefined, [], ['all'], [...creationScreenshots, '../extra.png']]) {
    assert.throws(() => prepareCreationProof({ screenshots } as never), /Explicit exact screenshot allowlist/)
  }
})

test('creation proof refuses an unowned browser endpoint before connection', async () => {
  await assert.rejects(runCreationProof({} as never), /owned extended_display receipt/)
})

test('creation proof cannot publish failed checks or an unclosed process tree', () => {
  assert.throws(() => publishCreationProof({} as never, { checksPassed: false } as never, {} as never, '/tmp/not-allowed'))
  assert.throws(() => publishCreationProof({ owned: { id: 'one', rootPid: 1 } } as never, { checksPassed: true } as never,
    { stopped: true, id: 'another', rootPid: 1, remaining: [] } as never, '/tmp/not-allowed'))
})
