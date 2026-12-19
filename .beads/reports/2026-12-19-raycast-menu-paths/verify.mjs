import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { orders, summarize } from './compare.mjs'

const read = path => JSON.parse(readFileSync(path, 'utf8'))
const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex')
const dir = import.meta.dirname
const totals = { files: 25415, directories: 329, bytes: 3292041188, symlinks: 0 }

export function readRun(rows) {
  const [first] = rows
  const { groups, sources, ownedRootReceipt, length, depth, totals: counts } = rows.at(-1)
  assert.equal(first.event, 'fixture-start')
  const { cleanup, ...owner } = ownedRootReceipt
  assert.deepEqual(first.ownedRootReceipt, owner)
  assert.deepEqual([length, depth, counts], [227, 13, totals])
  const { removed, verifiedIdentity, verifiedContents, inventorySha256, ...verified } = cleanup
  assert.deepEqual([removed, verifiedIdentity, verifiedContents, verified], [true, true, true, totals])
  assert.match(inventorySha256, /^[a-f0-9]{64}$/)
  assert.equal(groups.length, orders.length + 1)
  assert.deepEqual(rows.filter(row => row.event === 'block'),
    groups.map((rows, index) => ({ event: 'block', index, rows })))
  assert.deepEqual(groups[0].map(row => row.name), orders[0])
  return { sources, inventorySha256, groups: groups.slice(1) }
}

function replay(folder) {
  const load = file => read(join(folder, file))
  const owner = load('owner.json'), removed = load('removed.json')
  assert.deepEqual(removed.identity, owner.identity)
  assert.ok(removed.verifiedIdle && removed.removed && !existsSync(owner.path))
  for (const name of ['compile', 'relative', 'four', 'trial']) {
    const start = load(name + '.start.json'), end = load(name + '.end.json')
    assert.ok(end.retired && start.pid === end.pid && end.code === 0)
    assert.equal(hash(join(folder, name + '.log')), end.log)
  }
  const lines = readFileSync(join(folder, 'trial.log'), 'utf8').trim().split('\n').map(line => JSON.parse(line))
  const run = readRun(lines)
  assert.ok(!existsSync(lines[0].ownedRootReceipt.path))
  for (const [name, { hash, source }] of Object.entries(load('variants.json'))) {
    assert.deepEqual(run.sources[name], { hash, source })
  }
  const inputs = load('sources.json')
  for (const [path, digest] of Object.entries(inputs)) assert.equal(hash(join(dir, '../../..', path)), digest)
  return { inputs, log: load('trial.end.json').log, ...run }
}

if (import.meta.main) {
  const run = process.argv[2] ? replay(process.argv[2]) : read(join(dir, 'result.json'))
  const comparison = summarize(run.groups)
  assert.equal(run.sources.current.hash, 'da3b470046466ee32757b807f238cb3028bd41bb0d845c6bb095d8d3f34ddc1e')
  assert.equal(run.sources.current.source, run.inputs['src/user-raycast-menu-bundle-native.h'])
  if (!process.argv[2]) assert.deepEqual(comparison, run.comparison)
  console.log(JSON.stringify({ ...run, comparison }))
}
