import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-02.mjs'
import { createDeclaredGraphNodeFixture } from './launcher-package-declared-graph-node-fixture-02.mjs'
import { createCapturedReadSetVerifier } from './launcher-package-captured-read-set-verifier-01.mjs'

test('accepts every sealed read-set row from a foreign-prototype JSON realm', () => {
  const fixture = createDeclaredGraphNodeFixture('mixed')
  try {
    const result = collectDeclaredSiblingGraph(fixture.ports, {
      rootPrefix: fixture.rootPrefix,
      roots: [fixture.parentRoot],
      maxNodes: 2,
      maxEdges: 2,
    })
    assert.equal(result.sourceSeal.complete, true)
    const rows = result.sourceSeal.witnesses
    const kinds = new Set(rows.map(row => row.kind))
    assert.deepEqual(kinds, new Set(['alias', 'absent-alias', 'directory', 'manifest']))
    assert.equal(rows.filter(row => row.kind === 'manifest').length, 2)
    assert.equal(rows.filter(row => row.kind === 'alias').length, 1)
    assert.equal(rows.filter(row => row.kind === 'absent-alias').length, 1)
    assert.ok(rows.filter(row => row.kind === 'directory').length > 0)

    const verifyCapturedRow = createCapturedReadSetVerifier({ rootPrefix: fixture.rootPrefix })
    let accepted = 0
    for (const row of rows) {
      const foreign = runInNewContext('JSON.parse(text)', { text: JSON.stringify(row) }, { timeout: 1000 })
      assert.notEqual(Object.getPrototypeOf(foreign), Object.prototype)
      verifyCapturedRow(foreign)
      accepted += 1
    }
    assert.equal(accepted, rows.length)
  } finally {
    fixture.cleanup()
  }
})
