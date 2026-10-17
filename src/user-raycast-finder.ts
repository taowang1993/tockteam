import { lstat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isUserRaycastFilePath } from './user-raycast-contract.ts'

/** Finite Host request, not a filesystem sandbox or proof of Finder's visible selection. */
export async function requestUserRaycastFinderReveal(path: string, options: Readonly<{
  isCurrent: () => boolean
  showItemInFolder: (path: string) => void
  checkExists?: (path: string) => Promise<unknown>
}>): Promise<void> {
  if (!isUserRaycastFilePath(path) || resolve(path) !== path) throw new Error('Invalid Finder filesystem target')
  if (!options.isCurrent()) throw new Error('Finder is unavailable for this owner')
  try { await (options.checkExists ?? lstat)(path) }
  catch { throw new Error('Finder target is unavailable') }
  // Closing/replacing the action or its window while the filesystem check waits revokes this request.
  if (!options.isCurrent()) throw new Error('Finder action is no longer current')
  // Electron acknowledges dispatch only: it cannot confirm Finder's actual visible selection.
  options.showItemInFolder(path)
}
