const pending = state => state.remaining.length || state.unresolved.length || state.unknownGroup.length
/** Passive census only. Callers retain all signal and final acceptance decisions. */
export async function waitForBuildProcessDrain({ sample, delay, now = () => performance.now(), timeoutMs = 65000, pollMs = 100 }) {
  const deadline = now() + timeoutMs
  let state = sample()
  while (pending(state)) {
    const remainingMs = deadline - now()
    if (remainingMs <= 0) break
    await delay(Math.min(pollMs, remainingMs))
    state = sample()
  }
  return state
}
