import { isAbsolute } from 'node:path'
import { createUserRaycastApplicationHelper } from './user-raycast-application-helper.ts'
import { isUserRaycastFileIconPath, snapshotUserRaycastFileIcon } from './user-raycast-file-icon.ts'
import { isUserRaycastSystemIconPath } from './user-raycast-system-icon-contract.ts'
import { isUserRaycastApplication, isUserRaycastApplicationLookup, snapshotUserRaycastApplicationInfo, snapshotUserRaycastApplications, MAX_USER_RAYCAST_APPLICATION_BYTES, type UserRaycastApplicationInfo, type UserRaycastApplicationLookup } from './user-raycast-contract.ts'

export type NativeApplicationRequest = Exclude<UserRaycastApplicationLookup, { kind: 'all' | 'frontmost' }>
  | Readonly<{ kind: 'all'; roots: readonly string[] }>
  | Readonly<{ kind: 'info'; path: string }>
  | Readonly<{ kind: 'frontmost'; excludeProcessId?: number }>
type ApplicationRead = (request: UserRaycastApplicationLookup, isCurrent: () => boolean, signal: AbortSignal) => Promise<unknown>
type Options = Readonly<{ helperPath: string; roots: () => unknown; platform?: NodeJS.Platform; ownProcessId?: number; query?: (request: NativeApplicationRequest, signal: AbortSignal) => Promise<unknown> }>

function snapshotRoots(value: unknown): readonly string[] {
  const invalid = (): never => { throw new Error('Invalid application search folders') }
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > 16 || Reflect.ownKeys(value).length !== value.length + 1) return invalid()
  const roots: string[] = []
  for (let index = 0; index < value.length; index++) {
    const property = Object.getOwnPropertyDescriptor(value, String(index))
    if (!property || !Object.hasOwn(property, 'value') || !isUserRaycastApplicationLookup({ kind: 'suitable', path: property.value })) return invalid()
    roots.push(property.value as string)
  }
  return Object.freeze(roots)
}

/** Desktop-owned read policy; no app opening, Apple Events or renderer authority. */
export function createUserRaycastApplicationReader(options: Options): Readonly<{
  capture: () => Promise<void>; clear: () => void; close: () => Promise<void>
  application: (path: string, isCurrent: () => boolean, signal: AbortSignal) => Promise<UserRaycastApplicationInfo>
  fileIcon: (path: string, isCurrent: () => boolean, signal: AbortSignal) => Promise<string>
  forSession: (mode: 'view' | 'no-view' | 'menu-bar') => ApplicationRead
}> {
  if (!isAbsolute(options.helperPath) || options.helperPath.includes('\0')) throw new Error('Invalid application helper path')
  const platform = options.platform ?? process.platform, ownProcessId = options.ownProcessId ?? process.pid
  if (!Number.isSafeInteger(ownProcessId) || ownProcessId <= 0 || ownProcessId > 0x7fffffff) throw new Error('Invalid application owner process')
  const helper = options.query ? undefined : createUserRaycastApplicationHelper(options.helperPath)
  const query = options.query ?? helper!.query
  const lifetime = new AbortController(), active = new Set<Promise<unknown>>()
  let closed = false, epoch = 0, captured: UserRaycastApplicationInfo | undefined, capturing: AbortController | undefined
  const clear = (): void => { epoch++; captured = undefined; capturing?.abort(); capturing = undefined }
  const check = (isCurrent: () => boolean, signal: AbortSignal): void => {
    if (closed) throw new Error('Application lookup is closed')
    if (platform !== 'darwin') throw new Error('Application lookup is unsupported on this platform')
    if (!isCurrent() || signal.aborted) throw new Error('Application lookup is no longer current')
  }
  const run = (input: NativeApplicationRequest, signal: AbortSignal, assertCurrent: () => void): Promise<unknown> => {
    const work = Promise.resolve().then(() => { assertCurrent(); return query(Object.freeze(input), signal) }).finally(() => active.delete(work))
    active.add(work)
    return work
  }
  const fileIcon = async (path: string, isCurrent: () => boolean, ownerSignal: AbortSignal, kind: 'file-icon' | 'system-icon' = 'file-icon'): Promise<string> => {
    const signal = AbortSignal.any([ownerSignal, lifetime.signal])
    check(isCurrent, signal)
    if (!(kind === 'system-icon' ? isUserRaycastSystemIconPath(path) : isUserRaycastFileIconPath(path))) throw Error('Invalid file icon path')
    let value: unknown
    try { value = await run({ kind, path }, signal, () => check(isCurrent, signal)) }
    catch { check(isCurrent, signal); throw Error('File icon could not be read') }
    check(isCurrent, signal)
    const source = snapshotUserRaycastFileIcon(value)
    if (source === undefined) throw Error('File icon returned invalid artwork')
    return source
  }
  return {
    clear,
    fileIcon,
    application: async (path, isCurrent, ownerSignal) => {
      const signal = AbortSignal.any([ownerSignal, lifetime.signal])
      check(isCurrent, signal)
      if (!isUserRaycastApplication({ kind: 'path', value: path }) || /[\u0000-\u001f\u007f]/u.test(path)) throw Error('Invalid application preference')
      let value: unknown
      try { value = await run({ kind: 'info', path }, signal, () => check(isCurrent, signal)) }
      catch { check(isCurrent, signal); throw Error('Application preference could not be read') }
      check(isCurrent, signal)
      const result = snapshotUserRaycastApplicationInfo(value)
      if (!result || result.path !== path) throw Error('Application preference returned invalid metadata')
      return Object.freeze(result)
    },
    capture: async () => {
      clear()
      if (closed || platform !== 'darwin') return
      const current = epoch, controller = capturing = new AbortController(), signal = AbortSignal.any([controller.signal, lifetime.signal])
      try {
        const value = await run({ kind: 'frontmost' }, signal, () => check(() => epoch === current, signal))
        if (epoch !== current || closed || signal.aborted) return
        const app = snapshotUserRaycastApplicationInfo(value)
        if (app) captured = Object.freeze(app)
      } catch { /* A failed capture must not guess an app or keep an older opening's target. */ }
      finally { if (capturing === controller) capturing = undefined }
    },
    close: async () => {
      closed = true; clear(); lifetime.abort()
      const results = await Promise.allSettled([...(helper ? [helper.close()] : []), ...active])
      if (helper && results[0]?.status === 'rejected') throw results[0].reason
    },
    forSession: mode => {
      const prior = mode === 'menu-bar' || !captured ? undefined : snapshotUserRaycastApplicationInfo(captured)
      return async (request, isCurrent, ownerSignal) => {
        const signal = AbortSignal.any([ownerSignal, lifetime.signal])
        check(isCurrent, signal)
        if (!isUserRaycastApplicationLookup(request)) throw new Error('Invalid application lookup request')
        if (request.kind === 'file-icon' || request.kind === 'system-icon') return fileIcon(request.path, isCurrent, signal, request.kind)
        if (request.kind === 'frontmost' && prior) return snapshotUserRaycastApplicationInfo(prior)
        const input: NativeApplicationRequest = 'path' in request || 'url' in request ? { ...request }
          : request.kind === 'all' ? { kind: 'all', roots: snapshotRoots(options.roots()) } : { kind: 'frontmost', excludeProcessId: ownProcessId }
        if (Buffer.byteLength(JSON.stringify(input)) > MAX_USER_RAYCAST_APPLICATION_BYTES) throw new Error('Invalid application search folders')
        let value: unknown
        try { value = await run(input, signal, () => check(isCurrent, signal)) }
        catch { check(isCurrent, signal); throw new Error('Application lookup was not accepted') }
        check(isCurrent, signal)
        const result = request.kind === 'all' || request.kind === 'suitable' ? snapshotUserRaycastApplications(value)
          : value === null ? null : snapshotUserRaycastApplicationInfo(value)
        if (result === undefined) throw new Error('Application lookup returned invalid or oversized results')
        return result
      }
    },
  }
}
