import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const file = name => readFileSync(new URL(name, import.meta.url))
const { pre, overlap, post } = JSON.parse(file('record.json'))
const ms = ns => (ns / 1e6).toFixed(3)
const sha = data => hash('sha256', data)
const source = (run, name) => execFileSync('git', ['show', run.revision + ':src/' + name], { cwd: import.meta.dirname })

assert.equal(pre.revision, '92956bc8ef1e00b5eddcdb85b7a1a2d550efc0e9')
assert.equal(overlap.revision, '380e689d3edec8569e4f37b13ad0722c653f982b')
assert.equal(post.revision, '6e554dd0b2104f1f7c74554a7fbb9ac41ec758b7')
assert.deepEqual(overlap.timing, post.timing)
for (const run of [pre, overlap, post]) {
  assert.equal(run.header, sha(source(run, 'user-raycast-finder-selection.h')))
  assert.deepEqual(run.cleaned, { installationAndProfile: 2, verifiedIdle: true, buildRemoved: true })
  for (const { id } of run.rounds) {
    for (const name of ['samples-' + id + '.png', 'foreground-' + id + '.json', 'proof-' + id + '.json']) {
      assert.match(run.receipts[name], /^[0-9a-f]{64}$/)
    }
  }
}
const src = source(post, 'user-raycast-applications.m')
const patch = file('../2026-12-19-raycast-finder-timing/timing.patch')
const timestamps = patch.toString().split('\n').filter(line => line.startsWith('+    ')).map(line => line.slice(1))
const send = '    OSStatus status = AESendMessage(event.aeDesc, &reply, mode, ticks);'
assert.equal(timestamps.length, 2)
assert.equal(sha(src), pre.timing.helper.original)
assert.equal(pre.header, pre.timing.header.original)
assert.equal(sha(src), post.timing.original)
assert.equal(sha(patch), post.timing.diff)
assert.equal(sha(src.toString().replace(send, [timestamps[0], send, timestamps[1]].join('\n'))), post.timing.timed)

const [before] = pre.rounds
assert.ok(before.files === 24 && !before.passed && before.phase === 'control' && before.reads.length === 1)
const [failed] = before.reads
assert.ok(failed.retired && !failed.delivered && !failed.replies && failed.unavailable === 'unavailable')
const t = failed.timing
assert.ok(failed.started < t.deadlineBegin && t.deadlineBegin < t.addressBegin &&
  t.addressBegin < t.addressEnd && t.addressEnd < t.permissionBegin &&
  t.permissionBegin < t.permissionEnd && t.permissionEnd < failed.events[0][1])
assert.ok(failed.events.at(-1)[1] - t.deadlineBegin >= 4e9)
assert.equal(failed.events.length, 40)
console.log('Original address lookup', ms(t.addressEnd - t.addressBegin), 'ms, first permission check',
  ms(t.permissionEnd - t.permissionBegin), 'ms, incomplete after', ms(failed.ended - failed.started), 'ms')

// Several URLs can be in flight together. Count outstanding sends without guessing which reply belongs to a file.
function verifyEvents(read, width) {
  const events = [...read.events].sort((a, b) => a[1] - b[1])
  assert.deepEqual(events.slice(0, 3).map(([name]) => name), ['send', 'return', 'send'])
  let active = 0, peak = 0, returns = 0
  for (const [name, at] of events) {
    assert.ok(Number.isSafeInteger(at) && read.started < at && at < read.ended)
    if (name === 'send') active++
    else {
      assert.equal(name, 'return')
      active--
      returns++
    }
    assert.ok(active >= 0 && active <= width)
    peak = Math.max(peak, active)
  }
  if (read.mode !== 'cancel') assert.equal(active, 0)
  if (read.observation) assert.equal(read.observation.completeEvents, returns)
  return { peak, firstURL: events[2][1], last: events.at(-1)[1] }
}
verifyEvents(failed, 1)
const [experiment] = overlap.rounds
assert.ok(experiment.files === 24 && !experiment.passed && experiment.phase === 'control')
const [concurrent] = experiment.reads
assert.ok(concurrent.retired && !concurrent.delivered && !concurrent.replies && concurrent.unavailable === 'unavailable')
assert.equal(concurrent.events.length, 50)
const trial = verifyEvents(concurrent, 4)
assert.equal(trial.peak, 4)
assert.ok(trial.last - concurrent.started >= 4e9)
console.log('Four concurrent requests, last return', ms(trial.last - concurrent.started), 'ms, no delivery')

assert.deepEqual(post.rounds.map(r => r.files), [4, 24])
for (const { files, reads, passed, phase, tags } of post.rounds) {
  assert.ok(passed && phase === 'fresh')
  assert.deepEqual(tags, ['target', 'control', 'cancel', 'crossed', 'fresh'])
  assert.deepEqual(reads.map(r => r.mode), ['control', 'cancel', 'crossed', 'control'])
  assert.equal(new Set(reads.map(r => r.pid)).size, reads.length)
  for (const [i, r] of reads.entries()) {
    assert.equal(r.requestId, 'selection-' + (i + 1))
    assert.ok(r.retired && !r.invalid)
    const { peak, firstURL, last } = verifyEvents(r, 1)
    if (r.mode !== 'cancel') {
      assert.equal(r.items, files)
      assert.equal(r.events.length, 2 * (files + 1))
      assert.equal(r.replies, 1)
      assert.ok(last - r.started < 4.5e9)
    }
    console.log(files, 'files,', tags[i + 1], ms(r.ended - r.started), 'ms, first send',
      ms(r.events[0][1] - r.started), 'ms, peak', peak)
    if (r.mode === 'control') {
      assert.ok(r.delivered && !r.cancels && r.settled >= r.ended)
      continue
    }
    assert.ok(r.cancelled && !r.delivered && r.cancels === 1 && r.observation.inRead)
    assert.ok(firstURL < r.aborted && r.aborted <= r.cancelSent && r.cancelSent <= r.settled && r.settled < r.ended)
    assert.ok(r.observation.insideEvent && r.events[3][0] === 'return' && r.settled < r.events[3][1])
    if (r.mode === 'cancel') {
      assert.ok(r.ownerCancelled && !r.replies && !r.late)
    } else {
      assert.ok(r.late && r.observation.fullReply && r.settled < last && r.ended <= r.lateSent)
      assert.ok(r.unsettledAfterReply && r.lateSent < reads[3].started)
    }
    console.log('Cancellation settled in', ms(r.settled - r.aborted), 'ms')
  }
}
console.log('Verified recorded Finder reads, cancellations, late replies and cleanup.')
