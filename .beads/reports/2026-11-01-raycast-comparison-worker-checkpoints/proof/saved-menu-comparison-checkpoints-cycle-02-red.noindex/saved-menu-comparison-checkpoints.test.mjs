import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import test from 'node:test'
import { assessComparisonWorkerCheckpoints } from './saved-menu-comparison-checkpoints.mjs'
import { createSnapshotProgressServer } from './saved-menu-worker-progress.mjs'
import { encodeSnapshotCheckpoint } from './saved-menu-snapshot-progress.mjs'

const identity = Object.freeze({ phase: 'comparison', childPid: 301301, parentPid: 301302,
  ownerSha256: 'a'.repeat(64), rootDev: '1', rootIno: '2', rootUid: '3', channelId: 'b'.repeat(64) })
const directory = '/comparison-evidence-fixture'
const controls = Object.freeze({ matrixFinished: true, sourceIntegrity: true, fixtureIntegrity: true,
  resourcesPassed: true, actorsStopped: true, fixtureRemoved: true, resultSaved: true })
const comparators = ['current-node', 'batched-node', 'batched-native-four']
function afterOnlyTranscript() {
  const checkpoints = []
  const server = createSnapshotProgressServer({ identity, directory, writeCheckpoint(stage, metadata) {
    const sequence = checkpoints.length
    const content = encodeSnapshotCheckpoint({ sequence, stage, ownerSha256: identity.ownerSha256, metadata })
    const value = JSON.parse(content.toString('utf8'))
    const receipt = { path: join(directory, 'snapshot-progress-' + String(sequence).padStart(3, '0') + '.json'),
      sequence, bytes: content.length, sha256: createHash('sha256').update(content).digest('hex') }
    checkpoints.push({ path: receipt.path, bytes: receipt.bytes, sha256: receipt.sha256, value })
    return receipt
  } })
  let requestSequence = 0
  const send = (stage, metadata) => server.receive({ schemaVersion: 1, type: 'snapshot-progress-request', ...identity,
    requestSequence: requestSequence++, stage, metadata })
  for (let round = 0; round < 3; round++) {
    for (let order = 0; order < 3; order++) {
      const comparator = comparators[(round + order) % 3]
      const duration = comparator === 'batched-native-four' ? 70 : comparator === 'batched-node' ? 95 : 100
      const row = { round, comparator, wallMs: duration, maxEventLoopGapMs: duration, restoredButtons: 64,
        closedControllers: 64, runtimeCalls: 0, nativeCallMs: comparator === 'batched-native-four' ? Array(8).fill(1) : [] }
      send('after-case', { round, comparator, rowJson: JSON.stringify(row) })
    }
  }
  send('finished', { completedCases: 9 })
  return checkpoints
}

test('a worker matrix cannot complete without its before-case checkpoints', () => {
  const checkpoints = afterOnlyTranscript()
  assert.equal(checkpoints.length, 10)
  assert.throws(() => assessComparisonWorkerCheckpoints({ identity, directory, expectedButtons: 64, checkpoints, controls }), TypeError)
})
