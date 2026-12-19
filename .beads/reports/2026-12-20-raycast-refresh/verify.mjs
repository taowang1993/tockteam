// Offline check. No app, extension or timer is started.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const read = name => readFileSync(new URL(name, import.meta.url))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const timeline = read('timeline.jsonl')
const rows = timeline.toString().trimEnd().split('\n').map(line => JSON.parse(line))
const events = name => rows.filter(row => row.event === name)
const first = rows[0], last = rows.at(-1), stopped = rows.at(-2)
const hour = 3_600_000

// The executed copy had one extra blank line at EOF. Reconstruct its exact bytes.
const executed = Buffer.concat([read('exercise.mjs'), Buffer.from('\n')])
assert.equal(hash(executed), '9b08eaf9e1ab1bbc510883a3cbff4bf823a83b95d67b12c9bb49e7606f08ae3d')
assert.equal(first.event, 'start')
assert.equal(first.mode, 'overnight')
assert.equal(first.duration, 8 * hour + 180_000)
assert.equal(last.event, 'pass')
assert.ok(last.ms >= first.duration)
assert.ok(rows.every((row, i) => row.ms >= (rows[i - 1]?.ms ?? 0)))
assert.equal(events('unexpected').length + events('violation').length, 0)
assert.equal(events('sample').length, 35)
assert.equal(events('unblocked').length, 16)
assert.deepEqual(events('restart').map(r => r.count), [1, 2, 3, 4, 5])
assert.deepEqual(events('retry').map(r => [r.command, r.minGap]), [['menu-0', 20000], ['job-3', 120000]])
assert.ok(events('retry').every(r => r.gap >= r.minGap))
assert.equal(events('deadline').length, 1)
assert.ok(events('deadline')[0].delay >= 54_950)
assert.equal(stopped.event, 'stopped')
assert.deepEqual(stopped.stats, last.stats)
assert.equal(stopped.missed, 0)
assert.equal(stopped.timers + stopped.inFlight, 0)
assert.equal(last.hits.length, 64)
assert.equal(stopped.jobs.length, 4)
assert.ok([...last.hits, ...stopped.jobs].every(n => Number.isSafeInteger(n) && n > 0))
const s = last.stats
assert.equal(s.peak, 1)
assert.equal(s.stops, 5)
assert.equal(s.cancelled, 4)
assert.equal(s.edits, 1)
assert.equal(s.failed, 1)
assert.equal(s.timeouts, 1)
assert.equal(s.recovered, 2)
assert.ok(s.blockedChecks >= 16)
for (const row of rows.filter(r => r.stats)) {
  const m = row.stats
  assert.equal(m.discoveries, m.retired)
  assert.equal(m.starts, m.callbacks)
  assert.equal(m.settled, m.callbacks)
  assert.ok(m.peak <= 1)
  if (row.event !== 'pass') assert.ok(row.timers <= 1 && row.inFlight === 0)
}
for (const [i, hours] of [1, 2, 4, 8].entries()) {
  const eventsDue = events('long').filter(r => r.index === 60 + i)
  assert.equal(eventsDue.length, 8 / hours)
  assert.equal(last.hits[60 + i], eventsDue.length)
  eventsDue.forEach((r, j) => {
    assert.equal(r.period, hours + 'h')
    assert.equal(r.count, j + 1)
    assert.ok(r.gap >= hours * hour)
  })
}
const sum = a => a.reduce((x, y) => x + y, 0)
assert.equal(sum(last.hits) + sum(stopped.jobs), s.callbacks)
assert.equal(hash(timeline), '2f5b6f4366c1276fe4aa8423108122e6b7c45a91c3196a6f892437ab9746a3e6')
console.log('Verified %d menu and %d background callbacks, %d restarts and clean shutdown.',
  sum(last.hits), sum(stopped.jobs), s.stops)
