// Isolated CPU lifecycle loop; callers supply trusted local callbacks.
// No GUI, process, filesystem, or application modules are imported.
export async function superviseCpuBuild({ run, inspect, stop, cleanup, intervalMs = 200 }) {
  const controller = new AbortController()
  let timer, stopPromise, rejectFault
  const errors = []
  const recordFailure = error => {
    if (!errors.some(saved => saved === error || saved instanceof Error && error instanceof Error && saved.name === error.name && saved.message === error.message)) errors.push(error)
  }
  const fault = new Promise((_resolve, reject) => { rejectFault = reject })
  const stopOnce = () => { stopPromise ??= Promise.resolve().then(stop).catch(recordFailure) }
  const interrupt = error => { recordFailure(error); controller.abort(error); stopOnce() }
  const fail = error => { interrupt(error); rejectFault(error) }
  const inspectTerminal = () => { try { inspect() } catch (error) { interrupt(error) } }
  try {
    inspect()
    timer = setInterval(() => { try { inspect() } catch (error) { fail(error) } }, intervalMs)
    return await Promise.race([Promise.resolve().then(() => run(controller.signal)), fault])
  } catch (error) {
    interrupt(error)
    throw error
  } finally {
    try {
      try { await stopPromise; await cleanup?.(controller.signal) }
      catch (error) { interrupt(error) }
      await stopPromise
      const previousStop = stopPromise
      inspectTerminal()
      await stopPromise
      if (stopPromise !== previousStop) inspectTerminal()
    } finally { clearInterval(timer) }
    if (errors.length > 1) throw new AggregateError(errors, 'CPU build or cleanup failed')
    if (errors.length) throw errors[0]
  }
}
