import { snapshotUserRaycastClipboardPaste, type UserRaycastClipboardWrite } from './user-raycast-clipboard-write.ts'
import { userRaycastMacClipboardBridge, withIsolatedUserRaycastClipboardPreparation, type UserRaycastClipboardImagePreparer, type PreparedClipboardBridge } from './user-raycast-mac-clipboard.ts'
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
  isCurrent: () => boolean; hide: () => void; bridge: PreparedClipboardBridge
  prepareClipboard?: (wire: string, isCurrent: () => boolean) => Promise<unknown>
  signal?: AbortSignal; now?: () => number; wait?: () => Promise<void>
}>
export type UserRaycastPasteTarget = UserRaycastSelectionTargetReader | Readonly<{
  pasteClipboard: (write: () => boolean, isCurrent: () => boolean) => void
  isCurrent?: () => boolean
}>

// The prepared receipt belongs to one synchronous dispatch. A target may check
// its owner again after writing, but must never publish twice or after return.
function dispatchPreparedPaste(check: () => void, publish: () => boolean, dispatch: (write: () => boolean, current: () => boolean) => boolean): void {
  let active = true, attempted = false, written = false
  const current = (): boolean => {
    if (!active) return false
    try { check(); return true } catch { return false }
  }
  const write = (): boolean => {
    if (!active || attempted) return false
    attempted = true
    check()
    written = publish() === true
    return written
  }
  try {
    if (dispatch(write, current) !== true || !written) throw Error('Paste was not accepted')
  } finally { active = false }
}

/** Preparation is inert. Only the captured target and current action may publish and dispatch Paste. */
export async function pastePreparedUserRaycastClipboard(value: unknown, readTarget: UserRaycastPasteTarget, deps: Dependencies): Promise<void> {
  const request = snapshotUserRaycastClipboardPaste(value)
  if (!request) throw Error('Invalid Paste content')
  const signal = AbortSignal.any([deps.signal ?? new AbortController().signal, AbortSignal.timeout(5000)])
  const current = (): void => { if (signal.aborted || !deps.isCurrent()) throw Error('Paste is no longer current') }
  const prepare = (wire: string, check: () => void): Promise<unknown> => deps.prepareClipboard
    ? deps.prepareClipboard(wire, () => { check(); return true }) : deps.bridge.prepare(wire)
  current()
  if (typeof readTarget !== 'function') {
    const check = (): void => { current(); if (readTarget.isCurrent?.() === false) throw Error('The captured Paste target is no longer current') }
    check()
    const prepared = await prepare(JSON.stringify(request), check)
    try {
      check()
      dispatchPreparedPaste(check, () => deps.bridge.write(prepared), (write, live) => {
        readTarget.pasteClipboard(write, live)
        return true
      })
      current()
      deps.hide()
      current()
    } finally { deps.bridge.discard(prepared) }
    return
  }
  const selected = await readTarget(() => !signal.aborted && deps.isCurrent(), signal)
  const check = (): void => { current(); if (!selected.isCurrent() || selected.signal.aborted) throw Error('The captured Paste target is no longer current') }
  check()
  const bridge = deps.bridge as UserRaycastPasteBridge, target = bridge.preparePasteTarget(JSON.stringify(selected.target))
  let prepared: unknown, hasPrepared = false
  try {
    prepared = await prepare(JSON.stringify(request), check); hasPrepared = true
    check()
    if (bridge.activatePasteTarget(target) !== true) throw Error('The captured Paste target could not be activated')
    const now = deps.now ?? (() => performance.now()), deadline = now() + 1000
    const checkActivation = (): void => {
      check()
      if (now() >= deadline) throw Error('The captured Paste target did not become active')
    }
    while (true) {
      checkActivation()
      const ready = bridge.pasteTargetReady(target)
      checkActivation()
      if (ready === true) break
      await (deps.wait?.() ?? new Promise<void>(resolve => setTimeout(resolve, 16)))
    }
    dispatchPreparedPaste(check, () => bridge.write(prepared), (write, live) => bridge.commitPaste(target, live, write))
    check()
    deps.hide()
    check()
  } finally {
    try { if (hasPrepared) bridge.discard(prepared) } finally { bridge.discardPasteTarget(target) }
  }
}

export function pasteUserRaycastMacClipboard(path: string, request: UserRaycastClipboardWrite, target: UserRaycastPasteTarget, isCurrent: () => boolean, hide: () => void, preparer: UserRaycastClipboardImagePreparer): Promise<void> {
  const native = userRaycastMacClipboardBridge(path), bridge = native as Partial<UserRaycastPasteBridge>
  if (typeof target === 'function' && (bridge.pasteAbiVersion !== 1 || ['preparePasteTarget', 'activatePasteTarget', 'pasteTargetReady', 'commitPaste', 'discardPasteTarget'].some(key => typeof (bridge as Record<string, unknown>)[key] !== 'function'))) throw Error('The packaged Paste bridge is unavailable')
  return withIsolatedUserRaycastClipboardPreparation(native, preparer, isCurrent, (prepareClipboard, current) =>
    pastePreparedUserRaycastClipboard(request, target, { isCurrent: current, hide, bridge: native, prepareClipboard }))
}
