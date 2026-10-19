import { isAbsolute } from 'node:path'
import { execFile } from 'node:child_process'
// @ts-expect-error Shared first-party cleanup operates on the exact owned child object.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'
import { isUserRaycastApplication, isUserRaycastApplicationLookup, snapshotUserRaycastApplicationInfo, snapshotUserRaycastApplications, MAX_USER_RAYCAST_APPLICATION_BYTES, type UserRaycastApplicationInfo, type UserRaycastApplicationLookup } from './user-raycast-contract.ts'
import type { UserRaycastNativeSelectionRequest } from './user-raycast-selected-text.ts'

export type NativeApplicationRequest = Readonly<{ kind: 'all'; roots: readonly string[] }>
  | Readonly<{ kind: 'suitable' | 'default' | 'info'; path: string }>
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

export async function queryUserRaycastApplicationHelper(helperPath: string, request: NativeApplicationRequest | UserRaycastNativeSelectionRequest, signal: AbortSignal): Promise<unknown> {
  if (signal.aborted) throw new Error('Application lookup is no longer current')
  const input = JSON.stringify(request)
  if (Buffer.byteLength(input) > MAX_USER_RAYCAST_APPLICATION_BYTES) throw new Error('Application lookup request exceeded its bound')
  let complete!: (error: Error | null, stdout: string) => void
  const pending = new Promise<string>((resolve, reject) => { complete = (error, stdout) => { if (error) reject(error); else resolve(stdout) } })
  void pending.catch(() => {})
  // Retain execFile's actual child; instrumentation need not preserve promisify's extra properties.
  const child = execFile(helperPath, [], { encoding: 'utf8', shell: false, signal, timeout: 5000, maxBuffer: MAX_USER_RAYCAST_APPLICATION_BYTES + 1 }, (error, stdout) => complete(error, stdout))
  try {
    // An early helper refusal can close stdin before its bounded input is written.
    child.stdin?.on('error', () => {})
    child.stdin?.end(input)
    return JSON.parse(await pending) as unknown
  } finally { await stopOwnedChild(child) }
}

/** Desktop-owned read policy; no app opening, Apple Events or renderer authority. */
export function createUserRaycastApplicationReader(options: Options): Readonly<{
  capture: () => Promise<void>; clear: () => void; close: () => Promise<void>
  application: (path: string, isCurrent: () => boolean, signal: AbortSignal) => Promise<UserRaycastApplicationInfo>
  forSession: (mode: 'view' | 'no-view' | 'menu-bar') => ApplicationRead
}> {
  if (!isAbsolute(options.helperPath) || options.helperPath.includes('\0')) throw new Error('Invalid application helper path')
  const platform = options.platform ?? process.platform, ownProcessId = options.ownProcessId ?? process.pid
  if (!Number.isSafeInteger(ownProcessId) || ownProcessId <= 0 || ownProcessId > 0x7fffffff) throw new Error('Invalid application owner process')
  const query = options.query ?? ((request: NativeApplicationRequest, signal: AbortSignal) => queryUserRaycastApplicationHelper(options.helperPath, request, signal))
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
  return {
    clear,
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
    close: async () => { closed = true; clear(); lifetime.abort(); await Promise.allSettled([...active]) },
    forSession: mode => {
      const prior = mode === 'menu-bar' || !captured ? undefined : snapshotUserRaycastApplicationInfo(captured)
      return async (request, isCurrent, ownerSignal) => {
        const signal = AbortSignal.any([ownerSignal, lifetime.signal])
        check(isCurrent, signal)
        if (!isUserRaycastApplicationLookup(request)) throw new Error('Invalid application lookup request')
        if (request.kind === 'frontmost' && prior) return snapshotUserRaycastApplicationInfo(prior)
        const input: NativeApplicationRequest = 'path' in request ? { ...request }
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
