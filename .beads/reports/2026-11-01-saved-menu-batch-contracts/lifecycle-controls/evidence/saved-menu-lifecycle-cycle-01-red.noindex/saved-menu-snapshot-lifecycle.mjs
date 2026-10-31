/** New private lifecycle API scaffold; the initial test supplies inert ports only. */
export async function runSnapshotLifecycle(ports) {
  return await ports.work()
}
