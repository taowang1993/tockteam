// Check the retained ledger, optionally comparing the full measurement directory.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { actions, scenarios } from '../2026-12-19-raycast-menu-recovery/cases.mjs'
import { checkCase, counts, memory } from '../2026-12-19-raycast-menu-recovery/evidence.mjs'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const tasks = scenarios()
const hash = data => createHash('sha256').update(data).digest('hex')
const bridge = 'da3b470046466ee32757b807f238cb3028bd41bb0d845c6bb095d8d3f34ddc1e'
const fields = ['attempts', 'reserved', 'updates', 'reads', 'joins', 'walks']
const sum = rows => Object.fromEntries(fields.map(k => [k, rows.reduce((s, row) => s + row[k], 0)]))
const jobs = ['expectations', 'compile', 'exercise']

function checkInputs(inputs) {
  // Pin the complete list of source files along with the Node binary, reader and src tree.
  assert.equal(hash(JSON.stringify(inputs)), '4abd6eef3e0624cec9d382e4f77e2b4eaeeca4bcc14e3159808c1a8d1dd65c7c')
  for (const [name, digest] of Object.entries(inputs.exercise)) {
    assert.equal(hash(readFileSync(join(root, name))), digest, name)
  }
}

function fromLogs(dir) {
  const bytes = name => readFileSync(join(dir, name))
  const read = name => JSON.parse(bytes(name))
  const inputs = read('inputs.json')
  checkInputs(inputs)
  const logs = {}
  for (const label of jobs) {
    const end = read(label + '.end.json')
    assert.equal(read(label + '.start.json').pid, end.pid)
    assert.equal(end.code, 0)
    assert.equal(end.retired, true)
    logs[label] = hash(bytes(label + '.log'))
    assert.equal(end.log, logs[label])
  }
  assert.equal(read('cleanup.json').removed, true)
  assert.equal(read('cleanup.json').idle, true)
  assert.ok(!existsSync(read('start.json').path))
  const tap = bytes('expectations.log').toString().split('\n')
  for (const stat of ['tests 12', 'pass 12', 'fail 0', 'skipped 0', 'cancelled 0']) {
    assert.ok(tap.includes('# ' + stat))
  }
  const rows = bytes('exercise.log').toString().trimEnd().split('\n').map(s => JSON.parse(s))
  let cursor = 0
  function next(event) {
    const record = rows[cursor++]
    assert.equal(record.event, event)
    assert.ok(Number.isFinite(Date.parse(record.at)))
    if (cursor > 1) assert.ok(Date.parse(record.at) >= Date.parse(rows[cursor - 2].at))
    return record
  }
  const start = next('start')
  assert.equal(start.count, tasks.length)
  assert.equal(start.mode, 'overnight')
  assert.equal(start.pid, read('exercise.start.json').pid)
  assert.equal(start.bridge, bridge)
  const samples = [next('checkpoint')], batches = []
  const pending = []
  for (const [i, task] of tasks.entries()) {
    const { index, action, delay, sequence } = next('begin')
    assert.equal(sequence, i)
    assert.deepEqual({ index, action, delay }, task)
    const result = next('pass')
    assert.equal(result.sequence, i)
    checkCase(task, result)
    pending.push(result)
    if (pending.length === 30) {
      batches.push(sum(pending.splice(0)))
      samples.push(next('checkpoint'))
    }
  }
  const done = next('done')
  assert.equal(done.count, 960)
  assert.equal(cursor, rows.length)
  assert.ok(Math.abs(Date.parse(done.at) - Date.parse(start.at) - done.elapsedMs) < 1000)
  memory(samples)
  return { revision: read('start.json').source, inputs, logs, started: start.at, ended: done.at,
    cadence: start.pace, batches, samples, removed: true }
}

if (process.argv[2] === '--summarize') {
  console.log(JSON.stringify(fromLogs(process.argv[3]), null, 2))
} else {
  const record = JSON.parse(readFileSync(new URL('restore.json', import.meta.url)))
  assert.equal(record.revision, 'b056b2e109b41a571e49e9184ad6c202fdf31216')
  checkInputs(record.inputs)
  for (const job of jobs) assert.match(record.logs[job], /^[0-9a-f]{64}$/)
  assert.equal(record.removed, true)
  assert.ok(record.cadence >= 1000 && record.cadence <= 45000)
  const start = Date.parse(record.started), end = Date.parse(record.ended)
  assert.ok(end - start >= (tasks.length - 1) * record.cadence)
  const resources = memory(record.samples)
  for (const [i, sample] of record.samples.entries()) {
    assert.equal(sample.event, 'checkpoint')
    const at = Date.parse(sample.at)
    assert.ok(at >= start && at <= end)
    if (i) assert.ok(at > Date.parse(record.samples[i - 1].at))
  }
  assert.equal(record.batches.length, 32)
  for (const [i, batch] of record.batches.entries()) {
    assert.deepEqual(batch, sum(tasks.slice(i * 30, i * 30 + 30).map(counts)))
  }
  for (const action of actions) {
    const cases = tasks.filter(row => row.action === action)
    for (const delay of [0, 1]) {
      const indexes = cases.filter(row => row.delay === delay).map(row => row.index).sort((a, b) => a - b)
      const expected = Array.from({ length: 64 }, (_, i) => i).slice(delay ? 0 : 8)
      assert.deepEqual(indexes, expected)
    }
  }
  if (process.argv[2]) assert.deepEqual(record, fromLogs(process.argv[2]))
  console.log(JSON.stringify({ cases: tasks.length, ...sum(record.batches), files: resources.files, removed: record.removed }))
}
