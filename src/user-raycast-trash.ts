import type { BigIntStats } from 'node:fs'
import { lstat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isUserRaycastTrashPaths } from './user-raycast-contract.ts'

type TrashEntry = Pick<BigIntStats, 'dev' | 'ino' | 'birthtimeNs'>

/** Preflight the batch, then recheck each directory entry before handing its path to Electron. */
export async function requestUserRaycastTrash(paths: readonly string[], options: Readonly<{
  isCurrent: () => boolean
  trashItem: (path: string) => Promise<void>
  checkExists?: (path: string) => Promise<TrashEntry>
}>): Promise<void> {
  if (!isUserRaycastTrashPaths(paths) || paths.some(path => resolve(path) !== path)) throw new Error('Invalid Trash filesystem targets')
  const targets = [...paths]
  if (!options.isCurrent()) throw new Error('Trash is unavailable for this owner')
  const statTarget = options.checkExists ?? ((path: string) => lstat(path, { bigint: true }))
  const assertCurrent = (): void => {
    if (!options.isCurrent()) throw new Error('Trash action is no longer current')
  }
  const inspect = async (path: string, failure: string): Promise<TrashEntry> => {
    try {
      const { dev, ino, birthtimeNs } = await statTarget(path)
      return { dev, ino, birthtimeNs }
    } catch { throw new Error(failure) }
  }
  const checked = new Map<string, TrashEntry>()
  for (const path of targets) {
    checked.set(path, await inspect(path, 'Trash target is unavailable'))
    assertCurrent()
  }
  const changed = 'A Trash target changed. Some items may already be in Trash.'
  for (const [path, original] of checked) {
    assertCurrent()
    const current = await inspect(path, changed)
    assertCurrent()
    if (current.dev !== original.dev || current.ino !== original.ino || current.birthtimeNs !== original.birthtimeNs) {
      throw new Error(changed)
    }
    // Electron accepts a path. A successful check cannot lock the entry during the OS call.
    try { await options.trashItem(path) }
    // Errors may contain private paths. Earlier items may already be recoverable in Trash.
    catch { throw new Error('Trash could not be completed; some items may already be in Trash') }
    assertCurrent()
  }
}
