import { lstat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isUserRaycastFilePath } from './user-raycast-contract.ts'

/** A finite default-application request, not confinement or proof of a visible native window. */
export async function requestUserRaycastFileOpen(path: string, options: Readonly<{
  isCurrent: () => boolean
  openPath: (path: string) => Promise<string>
  checkExists?: (path: string) => Promise<unknown>
}>): Promise<void> {
  if (!isUserRaycastFilePath(path) || resolve(path) !== path) throw new Error('Invalid file-opening target')
  if (!options.isCurrent()) throw new Error('File opening is unavailable for this owner')
  try { await (options.checkExists ?? lstat)(path) }
  catch { throw new Error('File-opening target is unavailable') }
  if (!options.isCurrent()) throw new Error('File-opening action is no longer current')
  let result: string
  try { result = await options.openPath(path) }
  // Native errors can contain the private target; do not copy them into the renderer.
  catch { throw new Error('File opening was not accepted') }
  if (!options.isCurrent()) throw new Error('File-opening action is no longer current')
  // Electron returns an empty string for acknowledged dispatch, not observed native rendering.
  if (result !== '') throw new Error('File opening was not accepted')
}
