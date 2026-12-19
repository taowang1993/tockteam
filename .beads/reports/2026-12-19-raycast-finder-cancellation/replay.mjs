import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const file = name => readFileSync(new URL(name, import.meta.url))
const { original, repeat } = JSON.parse(file('record.json'))
const ms = ns => (ns / 1e6).toFixed(3)

assert.equal(original.revision, 'f84b497d96de316e080fbdf67955e7c8f055ee5f')
for (const key of ['revision', 'bundle', 'helper', 'archive', 'timingPatch']) {
  assert.deepEqual(original[key], repeat[key])
}
const src = execFileSync('git', ['show', original.revision + ':src/user-raycast-applications.m'], { cwd: import.meta.dirname })
const patch = file('../2026-12-19-raycast-finder-timing/timing.patch')
const timestamps = patch.toString().split('\n').filter(line => line.startsWith('+    ')).map(line => line.slice(1))
const send = '    OSStatus status = AESendMessage(event.aeDesc, &reply, mode, ticks);'
assert.equal(timestamps.length, 2)
assert.equal(hash('sha256', src), original.timingPatch.original)
assert.equal(hash('sha256', patch), original.timingPatch.diff)
assert.equal(hash('sha256', src.toString().replace(send, [timestamps[0], send, timestamps[1]].join('\n'))), original.timingPatch.timed)

function measure(read, index) {
  assert.equal(read.requestId, 'selection-' + (index + 1))
  assert.ok(read.retired && !read.invalid && read.started < read.ended)
  let prev = read.started
  let inside = false
  for (const [i, [event, at]] of read.events.entries()) {
    assert.equal(event, i % 2 ? 'return' : 'send')
    assert.ok(Number.isSafeInteger(at) && at > prev && at < read.ended)
    if (i % 2 && prev < read.aborted && read.aborted < at) inside = true
    prev = at
  }
  const first = read.events[0]?.[1]
  console.log(read.requestId, read.mode, ms(read.ended - read.started), 'ms total,',
    first ? ms(first - read.started) + ' ms to first send,' : 'no sends,', read.events.length, 'markers')
  return inside
}

function verifyRace(round) {
  const { files, reads } = round
  assert.ok(round.passed && !round.failure && round.phase === 'fresh')
  assert.deepEqual(round.tags, ['target', 'control', 'cancel', 'crossed', 'fresh'])
  assert.deepEqual(reads.map(read => read.mode), ['control', 'cancel', 'crossed', 'control'])
  assert.equal(new Set(reads.map(read => read.pid)).size, 4)
  for (const [i, read] of reads.entries()) {
    const inside = measure(read, i)
    if (read.mode !== 'cancel') {
      assert.equal(read.items, files)
      assert.equal(read.events.length, 2 * (files + 1))
      assert.equal(read.replies, 1)
    }
    if (read.mode === 'control') {
      assert.ok(read.delivered && !read.cancels && read.settled >= read.ended)
      continue
    }
    assert.equal(read.cancels, 1)
    assert.ok(read.cancelled && !read.delivered && read.observation.inRead)
    assert.ok(inside && read.events[2][1] < read.aborted && read.settled < read.events[3][1])
    assert.ok(read.aborted <= read.cancelSent && read.cancelSent <= read.settled)
    assert.equal(read.observation.insideEvent, inside)
    assert.equal(read.observation.fullReply, read.mode === 'crossed')
    if (read.mode === 'cancel') {
      assert.ok(read.ownerCancelled && !read.replies && !read.late)
    } else {
      assert.ok(read.late && read.settled < read.ended && read.ended <= read.lateSent)
      assert.ok(read.unsettledAfterReply && read.lateSent < reads[3].started)
    }
    console.log('Cancellation settled in', ms(read.settled - read.aborted), 'ms. Native timestamps bracket the abort?', inside)
  }
}

for (const session of [original, repeat]) {
  assert.deepEqual(session.cleaned, { installationAndProfile: 2, verifiedIdle: true, buildRemoved: true })
  for (const round of session.rounds) {
    assert.ok(session.receipts['samples-' + round.id + '.png'])
    if (round.failure === 'permission') {
      assert.equal(round.reads[0].events.length, 0)
      assert.equal(session.menu.verdict, 'granted')
      assert.ok(session.menu.at > round.end)
    }
    console.log('Selection size', round.files, round.passed ? 'completed' : 'stopped at ' + round.phase)
    if (round.passed) verifyRace(round)
    else {
      round.reads.forEach(measure)
      const last = round.reads.at(-1)
      assert.ok(!last.delivered && !last.replies)
    }
  }
}

assert.ok(original.menu.viaSheet && original.menu.at < original.rounds[1].at)
assert.equal(original.rounds[0].failure, 'permission')
assert.equal(repeat.menu, null)
assert.notEqual(repeat.appPid, original.appPid)
assert.ok(repeat.rounds[0].files === 4 && repeat.rounds[0].passed)
for (const { rounds } of [original, repeat]) {
  assert.equal(rounds.length, 2)
  const large = rounds[1]
  assert.equal(large.files, 24)
  assert.equal(large.phase, 'control')
  assert.equal(large.passed, false)
  assert.equal(large.failure, 'Error')
  assert.equal(large.reads.length, 1)
  const [read] = large.reads
  assert.equal(read.mode, 'control')
  assert.equal(read.events.length, 36)
  assert.equal(read.cancels, 0)
  assert.equal(read.items, undefined)
}
assert.equal(repeat.rounds[1].reads[0].unavailable, 'unavailable')
console.log('Saved records verified. No Finder requests were made during the replay.')
