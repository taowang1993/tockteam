const pending = state => state.remaining.length || state.unresolved.length || state.unknownGroup.length
/** Passive census only. Callers retain all signal and final acceptance decisions. */
export async function waitForBuildProcessDrain({ sample, delay, now = Date.now, timeoutMs = 65000, pollMs = 100 }) {
  let state = sample()
  for (let poll = 0; poll < 10 && pending(state); poll++) { await delay(100); state = sample() }
  return state
}
