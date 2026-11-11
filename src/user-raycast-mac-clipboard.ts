import { lstatSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, isAbsolute } from 'node:path'
import { MAX_USER_RAYCAST_CLIPBOARD_WRITE_BYTES, snapshotUserRaycastClipboardWrite } from './user-raycast-clipboard-write.ts'
import type { createUserRaycastClipboardPreparer } from './user-raycast-clipboard-preparer.ts'

export type PreparedClipboardBridge = Readonly<{
  prepare: (wire: string) => Promise<unknown>
  write: (prepared: unknown) => boolean
  discard: (prepared: unknown) => void
}>
type NativeClipboardBridge = PreparedClipboardBridge & Readonly<{ attachPreparedImage: (prepared: unknown, image: Buffer) => void }>
export type UserRaycastClipboardImagePreparer = Pick<ReturnType<typeof createUserRaycastClipboardPreparer>, 'prepareImage' | 'discardAfterCleanup' | 'runPreparation'>
type PrepareClipboard = (wire: string, isTargetCurrent?: () => boolean) => Promise<unknown>

/** Track the Main operation through publication or discard, including an asynchronous Paste target wait. */
export function withIsolatedUserRaycastClipboardPreparation<T>(bridge: NativeClipboardBridge, preparer: UserRaycastClipboardImagePreparer,
  isCurrent: () => boolean, use: (prepare: PrepareClipboard, isCurrent: () => boolean) => Promise<T>): Promise<T> {
  return preparer.runPreparation(isOpen => {
    const current = (): boolean => isOpen() && isCurrent()
    const prepare: PrepareClipboard = async (wire, isTargetCurrent = current) => {
      const live = (): boolean => isOpen() && isTargetCurrent()
      const check = (): void => { if (!live()) throw Error('Clipboard preparation is no longer current') }
      check()
      let request
      try { request = wire.length <= MAX_USER_RAYCAST_CLIPBOARD_WRITE_BYTES && Buffer.byteLength(wire) <= MAX_USER_RAYCAST_CLIPBOARD_WRITE_BYTES ? snapshotUserRaycastClipboardWrite(JSON.parse(wire)) : undefined } catch { /* Native preparation accepts the same finite request only. */ }
      if (!request) throw Error('Invalid Clipboard preparation request')
      const receipt = await bridge.prepare(wire)
      try {
        check()
        if (request.kind === 'copy' && request.content.file !== undefined) {
          const image = await preparer.prepareImage(wire, live)
          check()
          if (image) bridge.attachPreparedImage(receipt, image)
          check()
        }
        return receipt
      } catch (error) {
        // A failed process-group stop retains the receipt and its capacity until cleanup is confirmed.
        preparer.discardAfterCleanup(() => bridge.discard(receipt))
        throw error
      }
    }
    return use(prepare, current)
  })
}

/** Preparation grants no publication authority; recheck the original owner after every wait. */
export async function publishPreparedUserRaycastClipboard(wire: string, isCurrent: () => boolean, bridge: PreparedClipboardBridge): Promise<boolean> {
  const current = (): void => { if (!isCurrent()) throw Error('Clipboard write is no longer current') }
  current()
  const prepared = await bridge.prepare(wire)
  try {
    current()
    if (bridge.write(prepared) !== true) throw Error('Clipboard write was not accepted')
    current()
    return true
  } finally { bridge.discard(prepared) }
}

/** A fixed first-party Main bridge, never an extension-supplied module or clipboard format. */
export function userRaycastMacClipboardBridge(path: string): NativeClipboardBridge {
  if (process.platform !== 'darwin' || (process as NodeJS.Process & { type?: string }).type !== 'browser') throw Error('Clipboard writes require macOS Desktop Main')
  if (!isAbsolute(path) || basename(path) !== 'clipboard-native.node') throw Error('The packaged Clipboard bridge is unavailable')
  try {
    const file = lstatSync(path)
    if (!file.isFile() || file.size <= 0 || file.size > 8 * 1024 * 1024) throw Error()
    const module = createRequire(import.meta.url)(path) as Partial<NativeClipboardBridge> & { abiVersion?: unknown }
    if (module.abiVersion !== 3 || ['prepare', 'write', 'discard', 'attachPreparedImage'].some(key => typeof (module as Record<string, unknown>)[key] !== 'function')) throw Error()
    return module as NativeClipboardBridge
  } catch { throw Error('Clipboard write was not accepted') }
}

export function writeUserRaycastMacClipboard(path: string, wire: string, isCurrent: () => boolean, preparer: UserRaycastClipboardImagePreparer): Promise<boolean> {
  const bridge = userRaycastMacClipboardBridge(path)
  return withIsolatedUserRaycastClipboardPreparation(bridge, preparer, isCurrent, (prepare, current) =>
    publishPreparedUserRaycastClipboard(wire, current, { ...bridge, prepare }))
}
