import { mkdirSync, writeFileSync } from 'node:fs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

/** Non-observing TDD stub; it grants no mutation ownership or cleanup authority. */
export function installFixtureMutationWitness({ root, rootIdentity, ensureCurrent }) {
  let restored = false
  const snapshot = () => Object.freeze({
    installed: !restored, restored, failed: false,
    trackedEntries: 0, liveFiles: 0, liveDirectories: 0,
    createdFiles: 0, createdDirectories: 0, removedFiles: 0, removedDirectories: 0,
    mutationEvents: 0, eventSha256: '0'.repeat(64),
    openDescriptors: 0, openFileHandles: 0, pendingOperations: 0,
  })
  return Object.freeze({
    fixtureIO: Object.freeze({ mkdirSync, writeFileSync, captureRosterFixture, removeRosterFixture }),
    snapshot,
    drain: () => Promise.resolve(),
    restore: () => { restored = true; return true },
    sealAndRestore: fixtureSnapshot => { restored = true; return Object.freeze({ fixtureSnapshot, witness: snapshot() }) },
  })
}
