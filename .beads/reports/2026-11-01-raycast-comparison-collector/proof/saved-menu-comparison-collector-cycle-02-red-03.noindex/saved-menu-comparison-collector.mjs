import { isDeepStrictEqual } from 'node:util'
import { readSnapshotCheckpoint } from './saved-menu-snapshot-custody-collect.mjs'
import { assessComparisonWorkerCheckpoints } from './saved-menu-comparison-checkpoints.mjs'

/** Read only original parent receipts; origin and lifecycle controls remain caller obligations. */
export function collectComparisonWorkerCheckpoints({ identity, directory, directoryIdentity, expectedButtons, reads, controls }) {
  const files = []
  const checkpoints = reads.map(({ receipt, identity: originalIdentity }) => {
    const selected = readSnapshotCheckpoint(receipt.path)
    if (!isDeepStrictEqual(selected.identity, originalIdentity)) throw new TypeError('Checkpoint file identity does not match its original read')
    if (selected.bytes !== receipt.bytes || selected.sha256 !== receipt.sha256) throw new TypeError('Checkpoint receipt does not match')
    files.push(Object.freeze({ receipt, identity: Object.freeze({ ...selected.identity }) }))
    return { path: receipt.path, bytes: selected.bytes, sha256: selected.sha256, value: JSON.parse(selected.content.toString('utf8')) }
  })
  const result = assessComparisonWorkerCheckpoints({ identity, directory, expectedButtons, checkpoints, controls })
  return Object.freeze({ ...result, files: Object.freeze(files) })
}
