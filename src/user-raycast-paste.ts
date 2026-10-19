import { snapshotUserRaycastClipboardPaste, type UserRaycastClipboardWrite } from './user-raycast-clipboard-write.ts'
import { userRaycastMacClipboardBridge, type PreparedClipboardBridge } from './user-raycast-mac-clipboard.ts'
import type { UserRaycastSelectionTargetReader } from './user-raycast-selected-text.ts'

export type UserRaycastPasteBridge = PreparedClipboardBridge & Readonly<{
  pasteAbiVersion: 1
  preparePasteTarget: (wire: string) => unknown
  activatePasteTarget: (target: unknown) => boolean
  pasteTargetReady: (target: unknown) => boolean
  commitPaste: (target: unknown, current: () => boolean, write: () => boolean) => boolean
  discardPasteTarget: (target: unknown) => void
}>
type Dependencies = Readonly<{
  isCurrent: () => boolean; hide: () => void; bridge: UserRaycastPasteBridge
  signal?: AbortSignal; now?: () => number; wait?: () => Promise<void>
}>

/** Preparation is inert. Only the captured target and current action may publish and dispatch Paste. */
export async function pastePreparedUserRaycastClipboard(value: unknown, readTarget: UserRaycastSelectionTargetReader, deps: Dependencies): Promise<void> {
  const request = snapshotUserRaycastClipboardPaste(value)
  if (!request) throw Error('Invalid Paste content')
  const signal = AbortSignal.any([deps.signal ?? new AbortController().signal, AbortSignal.timeout(5000)])
  const current = (): void => { if (signal.aborted || !deps.isCurrent()) throw Error('Paste is no longer current') }
  current()
  const selected = await readTarget(() => !signal.aborted && deps.isCurrent(), signal)
  const check = (): void => { current(); if (!selected.isCurrent() || selected.signal.aborted) throw Error('The captured Paste target is no longer current') }
  check()
  const bridge = deps.bridge, target = bridge.preparePasteTarget(JSON.stringify(selected.target))
  let prepared: unknown, hasPrepared = false
  try {
    prepared = await bridge.prepare(JSON.stringify(request)); hasPrepared = true
    check()
    if (bridge.activatePasteTarget(target) !== true) throw Error('The captured Paste target could not be activated')
    const now = deps.now ?? (() => performance.now()), deadline = now() + 1000
    while (bridge.pasteTargetReady(target) !== true) {
      check()
      if (now() >= deadline) throw Error('The captured Paste target did not become active')
      await (deps.wait?.() ?? new Promise<void>(resolve => setTimeout(resolve, 16)))
    }
    check()
    if (bridge.commitPaste(target, () => { check(); return true }, () => { check(); return bridge.write(prepared) }) !== true) throw Error('Paste was not accepted')
    check()
    deps.hide()
    check()
  } finally {
    try { if (hasPrepared) bridge.discard(prepared) } finally { bridge.discardPasteTarget(target) }
  }
}

export function pasteUserRaycastMacClipboard(path: string, request: UserRaycastClipboardWrite, target: UserRaycastSelectionTargetReader, isCurrent: () => boolean, hide: () => void): Promise<void> {
  const bridge = userRaycastMacClipboardBridge(path) as Partial<UserRaycastPasteBridge>
  if (bridge.pasteAbiVersion !== 1 || ['preparePasteTarget', 'activatePasteTarget', 'pasteTargetReady', 'commitPaste', 'discardPasteTarget'].some(key => typeof (bridge as Record<string, unknown>)[key] !== 'function')) throw Error('The packaged Paste bridge is unavailable')
  return pastePreparedUserRaycastClipboard(request, target, { isCurrent, hide, bridge: bridge as UserRaycastPasteBridge })
}
