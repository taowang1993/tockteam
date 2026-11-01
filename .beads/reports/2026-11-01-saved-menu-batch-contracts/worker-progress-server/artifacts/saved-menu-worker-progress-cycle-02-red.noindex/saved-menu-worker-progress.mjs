import { createHash } from 'node:crypto'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')

// First persistence slice. Boundary validation and transport are still pending.
export function createSnapshotProgressServer({ identity, writeCheckpoint }) {
  return Object.freeze({
    receive(request) {
      const requestSha256 = sha(JSON.stringify(request) + '\n')
      const metadata = Object.freeze({ ...request.metadata,
        workerRequestSequence: request.requestSequence, workerRequestSha256: requestSha256,
        workerChannelId: identity.channelId, workerChildPid: identity.childPid })
      const receipt = writeCheckpoint('worker-' + request.stage, metadata)
      return Object.freeze({ schemaVersion: 1, type: 'snapshot-progress-ack', ...identity,
        requestSequence: request.requestSequence, requestSha256,
        checkpointSequence: receipt.sequence, checkpointBytes: receipt.bytes, checkpointSha256: receipt.sha256 })
    },
  })
}
