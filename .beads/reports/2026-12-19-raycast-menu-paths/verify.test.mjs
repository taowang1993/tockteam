import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readRun } from './verify.mjs'
import { orders } from './compare.mjs'

function receipt() {
  const totals = { files: 25415, directories: 329, bytes: 3292041188, symlinks: 0 }
  const owner = { path: '/example/catalog', dev: 2, ino: 3 }
  const groups = [orders[0], ...orders].map(group => group.map(name => ({ name })))
  const cleanup = { ...totals, removed: true, verifiedContents: true, verifiedIdentity: true, inventorySha256: 'a'.repeat(64) }
  const rows = groups.map((rows, index) => ({ event: 'block', index, rows: structuredClone(rows) }))
  return [{ event: 'fixture-start', ownedRootReceipt: owner }, ...rows,
    { depth: 13, length: 227, totals, groups, ownedRootReceipt: { ...owner, cleanup } }]
}

test('replay excludes the three warm-ups and binds each timing to its original block and catalog', () => {
  assert.equal(readRun(receipt()).groups.length, 18)
  for (const edit of [
    rows => { rows[1].index = 2 },
    rows => { rows[2].rows[1].name = 'other' },
    rows => { rows[0].ownedRootReceipt.ino = 7 },
    rows => { rows.at(-1).ownedRootReceipt.cleanup.removed = false },
    rows => { rows.at(-1).ownedRootReceipt.cleanup.verifiedContents = false },
    rows => { rows.at(-1).ownedRootReceipt.cleanup.files-- },
  ]) {
    const rows = receipt()
    edit(rows)
    assert.throws(() => readRun(rows), assert.AssertionError)
  }
})
