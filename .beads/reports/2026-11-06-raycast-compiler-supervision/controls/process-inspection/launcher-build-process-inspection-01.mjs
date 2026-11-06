/** Diagnostic uncertainty never expands descendant signal authority. */
export function assertOwnedBuildProcessState(state, { rootPid, rootLive, cleanupFinished }) {
  if (cleanupFinished && (state.remaining.length || state.unknownGroup.length || state.unresolved.length)) throw Error('Observed CPU build actors remain after cleanup')
  if (rootLive && (!Number.isSafeInteger(rootPid) || state.unresolved.some(row => row.pid === rootPid))) throw Error('The retained live build root lacks its captured identity')
}
