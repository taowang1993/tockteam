import { lstatSync, realpathSync } from 'node:fs'
import { removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

// This body is the pinned existing cleanup policy, not the benchmark entrypoint.
export function finalizeFixture({ createdRoot, rootIdentity, rootRealPath, fixtureSnapshot, report, failure }) {
  let cleanup
  try {
    const current = lstatSync(createdRoot)
    if (current.isSymbolicLink() || !current.isDirectory() || current.dev !== rootIdentity.dev || current.ino !== rootIdentity.ino || realpathSync(createdRoot) !== rootRealPath) {
      throw Error('Fixture root identity changed; preserving it for inspection')
    }
    if (!fixtureSnapshot) throw Error('Fixture setup did not seal its expected contents; preserving data for inspection')
    cleanup = Object.freeze(removeRosterFixture(createdRoot, fixtureSnapshot))
  } catch (error) {
    cleanup = Object.freeze({ removed: false, verifiedIdentity: false, error: error instanceof Error ? error.message : String(error) })
    failure ??= cleanup.error
  }
  const output = {
    ...(report ?? {}),
    ...(failure ? { error: failure } : {}),
    ownedRootReceipt: Object.freeze({ path: createdRoot, ...rootIdentity, cleanup }),
  }
  return { output, exitCode: failure ? 1 : 0 }
}
