/** Inspect build metadata without expanding descendant signal authority. */
export function assertOwnedBuildProcessState(state, { rootPid, rootLive, cleanupFinished }) {
  if (rootPid !== undefined && (state.unresolved.length || state.unknownGroup.length)) throw Error('Current build actor ownership is unavailable or changed')
  if (cleanupFinished && (state.remaining.length || state.unknownGroup.length || state.unresolved.length)) throw Error('Observed CPU build actors remain after cleanup')
}
