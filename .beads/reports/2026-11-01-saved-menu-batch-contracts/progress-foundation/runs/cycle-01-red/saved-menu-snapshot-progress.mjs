// Initial private baseline: the existing checkpoint pattern serializes its input.
export function encodeSnapshotCheckpoint({ sequence, stage, ownerSha256, metadata }) {
  return Buffer.from(JSON.stringify({ schemaVersion: 1, sequence, stage, ownerSha256, metadata }, null, 2) + '\n')
}
