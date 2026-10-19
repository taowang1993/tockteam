import { isUserRaycastFilePath } from './user-raycast-contract.ts'
import { resolve } from 'node:path'
import { createUserRaycastApplicationHelper } from './user-raycast-application-helper.ts'
import { isUserRaycastSelectionRequest, snapshotUserRaycastSelectedText, type UserRaycastSelectionRequest } from './user-raycast-selection.ts'

export type UserRaycastSelectionTarget = Readonly<{ pid: number; startedAt: number; bundleId: string; path: string }>
export type UserRaycastNativeSelectionRequest = Readonly<{ kind: 'selection-target'; excludeProcessId: number }>
  | Readonly<{ kind: 'selected-text'; target: UserRaycastSelectionTarget }>
type Read = (request: UserRaycastSelectionRequest, isCurrent: () => boolean, signal: AbortSignal) => Promise<string>
type Options = Readonly<{ helperPath: string; platform?: NodeJS.Platform; ownProcessId?: number; query?: (request: UserRaycastNativeSelectionRequest, signal: AbortSignal) => Promise<unknown> }>

export function snapshotUserRaycastSelectionTarget(value: unknown): UserRaycastSelectionTarget | undefined {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value)) || Reflect.ownKeys(value).length !== 4) return
  const fields: Record<string, unknown> = {}
  for (const key of ['pid', 'startedAt', 'bundleId', 'path']) {
    const property = Object.getOwnPropertyDescriptor(value, key)
    if (!property?.enumerable || !Object.hasOwn(property, 'value')) return
    fields[key] = property.value
  }
  if (!Number.isSafeInteger(fields.pid) || (fields.pid as number) < 1 || (fields.pid as number) > 0x7fffffff
    || !Number.isSafeInteger(fields.startedAt) || (fields.startedAt as number) <= 0
    || typeof fields.bundleId !== 'string' || !fields.bundleId.length || !fields.bundleId.isWellFormed() || Buffer.byteLength(fields.bundleId) > 256 || /[\u0000-\u001f\u007f]/u.test(fields.bundleId)
    || !isUserRaycastFilePath(fields.path) || resolve(fields.path) !== fields.path || !fields.path.endsWith('.app')) return
  return Object.freeze(fields) as UserRaycastSelectionTarget
}

/** Desktop owns the target and helper. A child can request text, never choose a process or AX object. */
export function createUserRaycastSelectedTextReader(options: Options): Readonly<{ capture: () => Promise<void>; clear: () => void; close: () => Promise<void>; forSession: (mode: 'view' | 'no-view' | 'menu-bar', launchType?: 'userInitiated' | 'background') => Read }> {
  if (!isUserRaycastFilePath(options.helperPath)) throw Error('Invalid selected text helper path')
  const platform = options.platform ?? process.platform, ownProcessId = options.ownProcessId ?? process.pid
  if (!Number.isSafeInteger(ownProcessId) || ownProcessId < 1 || ownProcessId > 0x7fffffff) throw Error('Invalid selected text owner process')
  const helper = options.query ? undefined : createUserRaycastApplicationHelper(options.helperPath)
  const query = options.query ?? helper!.query
  const lifetime = new AbortController(), active = new Set<Promise<unknown>>()
  let opening = new AbortController(), captured: UserRaycastSelectionTarget | undefined, closed = false
  const clear = (): void => { captured = undefined; opening.abort(); opening = new AbortController() }
  const check = (isCurrent: () => boolean, signal: AbortSignal): void => {
    if (closed) throw Error('Selected text is closed')
    if (platform !== 'darwin') throw Error('Selected text is unsupported on this platform')
    if (signal.aborted || !isCurrent()) throw Error('Selected text is no longer current')
  }
  const run = (request: UserRaycastNativeSelectionRequest, signal: AbortSignal, current: () => boolean): Promise<unknown> => {
    check(current, signal)
    if (active.size >= 8) return Promise.reject(Error('Selected text is busy'))
    const work = Promise.resolve().then(async () => {
      check(current, signal)
      try { return await query(Object.freeze(request), signal) }
      catch { check(current, signal); throw Error('Selected text could not be read from the captured application') }
    }).finally(() => active.delete(work))
    active.add(work); return work
  }
  const target = async (signal: AbortSignal, current: () => boolean): Promise<UserRaycastSelectionTarget | undefined> => {
    const value = await run({ kind: 'selection-target', excludeProcessId: ownProcessId }, signal, current)
    check(current, signal)
    const result = snapshotUserRaycastSelectionTarget(value)
    return result?.pid === ownProcessId ? undefined : result
  }
  return {
    clear,
    capture: async () => {
      clear()
      if (closed || platform !== 'darwin') return
      const signal = AbortSignal.any([opening.signal, lifetime.signal])
      try { const result = await target(signal, () => !signal.aborted); if (!signal.aborted && !closed) captured = result }
      catch { /* A failed opening never keeps an older application's target. */ }
    },
    close: async () => {
      closed = true; clear(); lifetime.abort()
      const results = await Promise.allSettled([...(helper ? [helper.close()] : []), ...active])
      if (helper && results[0]?.status === 'rejected') throw results[0].reason
    },
    forSession: (mode, launchType = 'userInitiated') => {
      const dynamic = mode === 'menu-bar' || launchType === 'background', prior = captured, originalOpening = opening.signal
      return async (request, isCurrent, ownerSignal) => {
        const signal = AbortSignal.any([ownerSignal, lifetime.signal, ...(dynamic ? [] : [originalOpening])])
        check(isCurrent, signal)
        if (!isUserRaycastSelectionRequest(request)) throw Error('Invalid selected text request')
        const selected = dynamic ? await target(signal, isCurrent) : prior
        check(isCurrent, signal)
        if (!selected) throw Error('No application selection target is available')
        const value = await run({ kind: 'selected-text', target: selected }, signal, isCurrent)
        check(isCurrent, signal)
        const result = snapshotUserRaycastSelectedText(value)
        if (result !== undefined) return result
        if (value && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value)) && Reflect.ownKeys(value).length === 1) {
          const unavailable = Object.getOwnPropertyDescriptor(value, 'unavailable')
          if (unavailable?.enumerable && Object.hasOwn(unavailable, 'value')) {
            const messages: Record<string, string> = { permission: 'macOS Accessibility permission is required for selected text', 'no-selection': 'No text is selected in the captured application', target: 'The captured selection target is unavailable', unavailable: 'Selected text could not be read from the captured application' }
            if (typeof unavailable.value === 'string' && Object.hasOwn(messages, unavailable.value)) throw Error(messages[unavailable.value])
          }
        }
        throw Error('Selected text returned invalid or oversized results')
      }
    },
  }
}
