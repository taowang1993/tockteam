// Unwired first TDD slice: no persistence port has been connected yet.
export function createSnapshotProgressServer({ identity }) {
  return Object.freeze({
    receive() { return Object.freeze({ schemaVersion: 1, type: 'snapshot-progress-ack', ...identity }) },
  })
}
