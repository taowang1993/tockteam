import { LAUNCHER_MAX_RESULT_ITEMS, type LauncherActionOwner, type LauncherInternalResultItem } from './launcher-actions.ts'
import { launcherExtensionIconInstallation } from './launcher-extension-icons.ts'
import { snapshotLauncherResultImagePatch, type LauncherResultImagePatch } from './launcher-result-images-contract.ts'

type Image = Readonly<{ imageKey?: string; imageUrl?: string }>
type Frame = Readonly<{
  owner: LauncherActionOwner
  resultSetId: string
  items: readonly LauncherInternalResultItem[]
  images: Map<string, Image>
}>

/** Bounded display observers; the action store remains the only owner of action authority. */
export function createLauncherResultImages(options: Readonly<{
  currentResultSet: (owner: LauncherActionOwner) => string | undefined
  project: (items: readonly LauncherInternalResultItem[]) => readonly LauncherInternalResultItem[]
  send: (owner: LauncherActionOwner, patch: LauncherResultImagePatch) => boolean
}>): Readonly<{
  observe: (owner: LauncherActionOwner, resultSetId: string, items: readonly LauncherInternalResultItem[]) => void
  refresh: () => void
  clearOwner: (owner: LauncherActionOwner) => void
  close: () => void
}> {
  const frames = new Map<number, Frame>()
  let closed = false
  const current = (frame: Frame): boolean => options.currentResultSet(frame.owner) === frame.resultSetId
  const refresh = (): void => {
    if (closed) return
    for (const [id, frame] of frames) {
      try {
        if (!current(frame)) { frames.delete(id); continue }
        const assets: string[] = [], items: LauncherResultImagePatch['items'][number][] = []
        const changed = new Map<string, Image>()
        for (const item of options.project(frame.items)) {
          const previous = frame.images.get(item.id)
          if (previous === undefined) continue
          if (previous.imageKey !== item.imageKey || previous.imageUrl !== item.imageUrl) changed.set(item.id, item)
          let asset: number | undefined
          if (item.imageUrl !== undefined) {
            asset = assets.indexOf(item.imageUrl)
            if (asset < 0) { asset = assets.length; assets.push(item.imageUrl) }
          }
          items.push({ id: item.id, ...(item.imageKey === undefined ? {} : { imageKey: item.imageKey }), ...(asset === undefined ? {} : { asset }) })
        }
        if (changed.size === 0) continue
        // Complete image snapshots let a not-yet-delivered search reply keep only the latest packet.
        const patch = snapshotLauncherResultImagePatch({ resultSetId: frame.resultSetId, assets, items })
        if (!patch || !current(frame) || !options.send(frame.owner, patch)) { frames.delete(id); continue }
        for (const [itemId, image] of changed) frame.images.set(itemId, image)
      } catch { frames.delete(id) }
    }
  }
  return Object.freeze({
    observe: (owner, resultSetId, items) => {
      if (closed || owner.role !== 'launcher' || !Number.isSafeInteger(owner.webContentsId) || owner.webContentsId <= 0
        || items.length > LAUNCHER_MAX_RESULT_ITEMS || options.currentResultSet(owner) !== resultSetId) return
      const eligible = items.filter(item => launcherExtensionIconInstallation(item) !== undefined)
      frames.delete(owner.webContentsId)
      if (eligible.length === 0) return
      frames.set(owner.webContentsId, {
        owner: Object.freeze({ role: owner.role, webContentsId: owner.webContentsId }), resultSetId,
        items: Object.freeze(eligible), images: new Map(eligible.map(item => [item.id, item])),
      })
      while (frames.size > 8) frames.delete(frames.keys().next().value!)
      // A prepared icon may have completed after matching but before IPC publication.
      refresh()
    },
    refresh,
    clearOwner: owner => { frames.delete(owner.webContentsId) },
    close: () => { closed = true; frames.clear() },
  })
}
