import { lstat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isUserRaycastTrashPaths } from './user-raycast-contract.ts'

/** Move to the system Trash, never permanent deletion; not an identity lock or OS sandbox. */
export async function requestUserRaycastTrash(paths: readonly string[], options: Readonly<{
  isCurrent: () => boolean
  trashItem: (path: string) => Promise<void>
  checkExists?: (path: string) => Promise<unknown>
}>): Promise<void> {
  if (!isUserRaycastTrashPaths(paths) || paths.some(path => resolve(path) !== path)) throw new Error('Invalid Trash filesystem targets')
  const targets = [...paths]
  if (!options.isCurrent()) throw new Error('Trash is unavailable for this owner')
  // Check the entire batch before the first mutation; do not replay a partly accepted batch.
  for (const path of targets) {
    try { await (options.checkExists ?? lstat)(path) }
    catch { throw new Error('Trash target is unavailable') }
    if (!options.isCurrent()) throw new Error('Trash action is no longer current')
  }
  for (const path of targets) {
    if (!options.isCurrent()) throw new Error('Trash action is no longer current')
    try { await options.trashItem(path) }
    // Errors may contain private paths. Earlier items may already be recoverable in Trash.
    catch { throw new Error('Trash could not be completed; some items may already be in Trash') }
    if (!options.isCurrent()) throw new Error('Trash action is no longer current')
  }
}
