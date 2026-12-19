import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {hash} from 'node:crypto'
import {execFileSync} from 'node:child_process'

const load = path => readFileSync(new URL(path, import.meta.url))
const result = JSON.parse(load('result.json'))
const {evidence, timingPatch, cleanup} = result
assert.ok(result.adHoc && !evidence.passed && evidence.closed && evidence.systemFinder)
assert.ok(cleanup.rootRemoval.rootRemoved && cleanup.rootRemoval.verifiedIdle)
assert.equal(cleanup.appAndProfileRootsRemoved, 2)
assert.equal(result.revision, 'c0045ad8c22b2536f5fa0723ae8186706efad12f')
const original = execFileSync('git', ['show', result.revision + ':src/user-raycast-applications.m'], {cwd:import.meta.dirname})
assert.equal(hash('sha256', original), timingPatch.original)
const patch = load('timing.patch')
assert.equal(hash('sha256', patch), timingPatch.diff)
const markers = patch.toString().split('\n').filter(l => l.startsWith('+    ')).map(l => l.slice(1))
assert.equal(markers.length, 2)
const send = '    OSStatus status = AESendMessage(event.aeDesc, &reply, mode, ticks);'
assert.equal(hash('sha256', original.toString().replace(send, [markers[0], send, markers[1]].join('\n'))), timingPatch.timed)
assert.equal(evidence.failure, 'permission')
assert.equal(evidence.phase, 'control')
assert.equal(evidence.windowSeconds, 480)
assert.equal(evidence.accessMenuResult, 'not observed')
assert.deepEqual(evidence.frontmostChecks.map(x => x.tag), ['target', 'control'])
assert.equal(evidence.reads.length, 1)
const [read] = evidence.reads
assert.equal(read.mode, 'control')
assert.equal(read.requestId, 'selection-1')
assert.ok(read.started < read.ended && read.retired)
assert.ok(!read.delivered && read.replies === 0 && read.cancels === 0)
assert.deepEqual(read.events, [])
assert.equal(result.liveCancellation, 'not reached')
console.log('Verified the saved permission stop. No Finder read event was sent. This run did not reach live cancellation.')
