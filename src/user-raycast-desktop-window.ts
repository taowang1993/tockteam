import type { UserRaycastCommandLaunchOrigin, UserRaycastOwner } from './user-raycast-manager.ts'
import { isUserRaycastWindowCloseRequest, type UserRaycastWindowCloseProvider } from './user-raycast-window-contract.ts'

export type UserRaycastWindowCloseOwner = Readonly<{
  current: () => boolean; canHide: () => boolean; hide: () => void; watch: (invalidate: () => void) => () => void;
}>

/** Close the captured launcher after its own renderer has applied the requested navigation state. */
export function createUserRaycastDesktopWindowCloser(options: { captureOwner: (owner: UserRaycastOwner, origin: UserRaycastCommandLaunchOrigin) => UserRaycastWindowCloseOwner }) {
  return async (...[owner, origin, request, isCurrent, signal, applyCloseOptions]: Parameters<UserRaycastWindowCloseProvider>): Promise<void> => {
    if (!Number.isSafeInteger(owner.webContentsId) || owner.webContentsId <= 0) throw Error('Window close owner is invalid')
    if (origin.mode !== 'view' && origin.mode !== 'no-view') throw Error('Window closing is unsupported for this command mode')
    if (origin.launchType !== 'userInitiated') throw Error('Window closing is unsupported for background launches')
    if (!isUserRaycastWindowCloseRequest(request)) throw Error('Invalid window close options')
    if (signal.aborted || !isCurrent()) throw Error('Window close owner is no longer current')
    const captured = options.captureOwner(owner, origin), cancelled = Promise.withResolvers<never>()
    let revoked = false, unwatch: (() => void) | undefined
    void cancelled.promise.catch(() => {})
    const invalidate = (): void => { revoked = true; cancelled.reject(Error('Window close owner changed')) }
    const current = (): boolean => !revoked && !signal.aborted && isCurrent() && captured.current()
    try {
      unwatch = captured.watch(invalidate)
      signal.addEventListener('abort', invalidate, { once: true })
      if (!current() || !captured.canHide()) throw Error('Window close owner is unavailable or held')
      await Promise.race([Promise.resolve().then(() => {
        if (!current() || !captured.canHide()) throw Error('Window close owner is unavailable or held')
        return applyCloseOptions()
      }), cancelled.promise])
      if (!current() || !captured.canHide()) throw Error('Window close owner is unavailable or held')
      captured.hide()
      if (!current()) throw Error('Window close owner changed')
    } finally {
      signal.removeEventListener('abort', invalidate)
      unwatch?.()
    }
  }
}
