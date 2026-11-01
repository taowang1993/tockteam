import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { encodeSnapshotCheckpoint } from './saved-menu-snapshot-progress.mjs'
import { createSnapshotProgressServer } from './saved-menu-worker-progress.mjs'

test('worker progress is persisted before its request is acknowledged', () => {
  const directory = '/progress-root'
  const identity = {
    phase: 'comparison',
    childPid: 101,
    parentPid: 100,
    ownerSha256: 'a'.repeat(64),
    rootDev: '1',
    rootIno: '2',
    rootUid: '501',
    channelId: 'b'.repeat(64),
  }
  const request = {
    schemaVersion: 1,
    type: 'snapshot-progress-request',
    ...identity,
    requestSequence: 0,
    stage: 'before-case',
    metadata: { comparator: 'current-node', round: 0 },
  }
  const requestSha256 = createHash('sha256')
    .update(JSON.stringify(request) + '\n')
    .digest('hex')
  const expectedMetadata = {
    comparator: 'current-node',
    round: 0,
    workerRequestSequence: 0,
    workerRequestSha256: requestSha256,
    workerChannelId: identity.channelId,
    workerChildPid: 101,
  }
  const writerCalls = []
  const events = []
  let checkpointBytes
  let checkpointSha256

  const server = createSnapshotProgressServer({
    identity,
    directory,
    writeCheckpoint({ stage, metadata }) {
      writerCalls.push({ stage, metadata })
      events.push('persist')
      const bytes = encodeSnapshotCheckpoint({
        sequence: 9,
        stage,
        ownerSha256: identity.ownerSha256,
        metadata,
      })
      checkpointBytes = bytes.length
      checkpointSha256 = createHash('sha256').update(bytes).digest('hex')
      return Object.freeze({
        path: '/progress-root/snapshot-progress-009.json',
        sequence: 9,
        bytes: checkpointBytes,
        sha256: checkpointSha256,
      })
    },
  })

  const acknowledgement = server.receive(request)
  events.push('ack')

  assert.equal(writerCalls.length, 1)
  assert.equal(writerCalls[0].stage, 'worker-before-case')
  assert.deepEqual(writerCalls[0].metadata, expectedMetadata)
  assert.deepEqual(events, ['persist', 'ack'])
  assert.equal(Object.isFrozen(acknowledgement), true)
  assert.deepEqual(acknowledgement, Object.freeze({
    schemaVersion: 1,
    type: 'snapshot-progress-ack',
    ...identity,
    requestSequence: 0,
    requestSha256,
    checkpointSequence: 9,
    checkpointBytes,
    checkpointSha256,
  }))
})
