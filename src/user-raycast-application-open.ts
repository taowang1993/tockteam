import { lstat } from 'node:fs/promises'
import { isUserRaycastApplication, isUserRaycastApplicationOpenTarget, isUserRaycastFilePath, type UserRaycastApplication } from './user-raycast-contract.ts'

/** One fixed macOS dispatch, not observed application rendering, an identity lock or an OS sandbox. */
export async function requestUserRaycastApplicationOpen(target: string, application: UserRaycastApplication, options: Readonly<{
  isCurrent: () => boolean
  open: (args: readonly string[], signal: AbortSignal) => Promise<void>
  checkExists?: (path: string) => Promise<unknown>
  platform?: NodeJS.Platform
}>): Promise<void> {
  if (!isUserRaycastApplicationOpenTarget(target) || !isUserRaycastApplication(application)) throw new Error('Invalid application-opening request')
  const kind = application.kind, value = application.value
  if (!options.isCurrent()) throw new Error('Application opening is unavailable for this owner')
  if ((options.platform ?? process.platform) !== 'darwin') throw new Error('Application opening is unsupported on this platform')
  const paths = [...(isUserRaycastFilePath(target) ? [target] : []), ...(kind === 'path' ? [value] : [])]
  for (const path of paths) {
    try { await (options.checkExists ?? lstat)(path) }
    catch { throw new Error('Application-opening target is unavailable') }
    if (!options.isCurrent()) throw new Error('Application-opening action is no longer current')
  }
  if (!options.isCurrent()) throw new Error('Application-opening action is no longer current')
  const args = Object.freeze([kind === 'bundleId' ? '-b' : '-a', value, '--', target])
  const controller = new AbortController()
  // Revoke the finite subprocess on owner/action retirement, not a later action's lease.
  const watch = setInterval(() => { if (!options.isCurrent()) controller.abort() }, 25)
  watch.unref()
  try { await options.open(args, controller.signal) }
  catch {
    if (!options.isCurrent()) throw new Error('Application-opening action is no longer current')
    // Native diagnostics may contain private paths/application names.
    throw new Error('Application opening was not accepted')
  } finally { clearInterval(watch); controller.abort() }
  if (!options.isCurrent()) throw new Error('Application-opening action is no longer current')
}
