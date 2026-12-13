import { isUserRaycastFilePath } from './user-raycast-contract.ts'
import { posix, win32 } from 'node:path'
import { createUserRaycastApplicationHelper } from './user-raycast-application-helper.ts'
import type { UserRaycastSelectionCapture, UserRaycastSelectionLease } from './user-raycast-selection-helper.ts'
import { isUserRaycastSelectionRequest, snapshotUserRaycastSelectionResult, type UserRaycastSelectionRequest, type UserRaycastSelectionResult } from './user-raycast-selection.ts'

export type UserRaycastSelectionTarget = Readonly<{ pid: number; startedAt: number; bundleId: string; path: string }>
export type UserRaycastNativeSelectionRequest = Readonly<{ kind: 'selection-target'; excludeProcessId: number }>
  | Readonly<{ kind: 'selected-text' | 'selected-finder-items'; target: UserRaycastSelectionTarget }>
export type UserRaycastOwnedSelectionTarget = Readonly<{ target: UserRaycastSelectionTarget; signal: AbortSignal; isCurrent: () => boolean }>
export type UserRaycastSelectionTargetReader = (isCurrent: () => boolean, signal: AbortSignal) => Promise<UserRaycastOwnedSelectionTarget>
type Read = (request: UserRaycastSelectionRequest, isCurrent: () => boolean, signal: AbortSignal) => Promise<UserRaycastSelectionResult>
type Options = Readonly<{ helperPath: string; platform?: NodeJS.Platform; ownProcessId?: number; query?: (request: UserRaycastNativeSelectionRequest, signal: AbortSignal) => Promise<unknown>; captureSelection?: UserRaycastSelectionCapture }>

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
    || !isUserRaycastFilePath(fields.path) || posix.resolve(fields.path) !== fields.path || !fields.path.endsWith('.app')) return
  return Object.freeze(fields) as UserRaycastSelectionTarget
}

/** Desktop owns the target and helper. A child can request a selection, never choose a process or native object. */
export function createUserRaycastSelectedTextReader(options: Options): Readonly<{ capture: () => Promise<void>; clear: () => void; close: () => Promise<void>; targetForSession: (mode: 'view' | 'no-view' | 'menu-bar', launchType?: 'userInitiated' | 'background') => UserRaycastSelectionTargetReader; forSession: (mode: 'view' | 'no-view' | 'menu-bar', launchType?: 'userInitiated' | 'background') => Read }> {
  const platform = options.platform ?? process.platform, ownProcessId = options.ownProcessId ?? process.pid
  // Main constructs the reader on every host. Only the helper uses host paths.
  const { helperPath } = options
  const paths = platform === 'win32' ? win32 : posix
  if (typeof helperPath !== 'string' || !paths.isAbsolute(helperPath) || !helperPath.isWellFormed()
    || helperPath.includes('\0') || Buffer.byteLength(helperPath) > 4096) throw Error('Invalid selected text helper path')
  if (!Number.isSafeInteger(ownProcessId) || ownProcessId < 1 || ownProcessId > 0x7fffffff) throw Error('Invalid selected text owner process')
  const helper = options.query ? undefined : createUserRaycastApplicationHelper(options.helperPath)
  const query = options.query ?? helper!.query
  const captureSelection = options.captureSelection
  const lifetime = new AbortController(), active = new Set<Promise<unknown>>()
  let opening = new AbortController(), captured: UserRaycastSelectionTarget | undefined, capturedLease: UserRaycastSelectionLease | undefined, closed = false
  const clear = (): void => { captured = undefined; capturedLease = undefined; opening.abort(); opening = new AbortController() }
  const check = (isCurrent: () => boolean, signal: AbortSignal): void => {
    if (closed) throw Error('Selection is closed')
    if (platform !== 'darwin') throw Error('Selection is unsupported on this platform')
    if (signal.aborted || !isCurrent()) throw Error('Selection is no longer current')
  }
  const perform = (operation: () => Promise<unknown>, signal: AbortSignal, current: () => boolean): Promise<unknown> => {
    check(current, signal)
    if (active.size >= 8) return Promise.reject(Error('Selection is busy'))
    const work = Promise.resolve().then(async () => {
      check(current, signal)
      try { return await operation() }
      catch { check(current, signal); throw Error('Selection could not be read from the captured application') }
    }).finally(() => active.delete(work))
    active.add(work); return work
  }
  const run = (request: UserRaycastNativeSelectionRequest, signal: AbortSignal, current: () => boolean): Promise<unknown> => perform(() => query(Object.freeze(request), signal), signal, current)
  const target = async (signal: AbortSignal, current: () => boolean): Promise<UserRaycastSelectionTarget | undefined> => {
    const value = await run({ kind: 'selection-target', excludeProcessId: ownProcessId }, signal, current)
    check(current, signal)
    const result = snapshotUserRaycastSelectionTarget(value)
    return result?.pid === ownProcessId ? undefined : result
  }
  const targetForSession = (mode: 'view' | 'no-view' | 'menu-bar', launchType = 'userInitiated'): UserRaycastSelectionTargetReader => {
    const dynamic = mode === 'menu-bar' || launchType === 'background', prior = captured, originalOpening = opening.signal
    return async (isCurrent, ownerSignal) => {
      const signal = AbortSignal.any([ownerSignal, lifetime.signal, ...(dynamic ? [] : [originalOpening])])
      const current = () => !closed && !signal.aborted && isCurrent()
      check(current, signal)
      const selected = dynamic ? await target(signal, current) : prior
      check(current, signal)
      if (!selected) throw Error('No application selection target is available')
      return Object.freeze({ target: selected, signal, isCurrent: current })
    }
  }
  return {
    clear, targetForSession,
    capture: async () => {
      clear()
      if (closed || platform !== 'darwin') return
      const signal = AbortSignal.any([opening.signal, lifetime.signal])
      try {
        if (captureSelection) {
          const lease = await perform(() => captureSelection(ownProcessId, signal), signal, () => !signal.aborted) as UserRaycastSelectionLease
          const result = snapshotUserRaycastSelectionTarget(lease.target)
          if (!signal.aborted && !closed && result && result.pid !== ownProcessId && typeof lease.read === 'function') { captured = result; capturedLease = lease }
        } else {
          const result = await target(signal, () => !signal.aborted)
          if (!signal.aborted && !closed) captured = result
        }
      }
      catch { /* A failed opening never keeps an older application's target. */ }
    },
    close: async () => {
      closed = true; clear(); lifetime.abort()
      const results = await Promise.allSettled([...(helper ? [helper.close()] : []), ...active])
      if (helper && results[0]?.status === 'rejected') throw results[0].reason
    },
    forSession: (mode, launchType = 'userInitiated') => {
      const readTarget = targetForSession(mode, launchType)
      const lease = mode !== 'menu-bar' && launchType !== 'background' ? capturedLease : undefined
      return async (request, isCurrent, ownerSignal) => {
        check(isCurrent, ownerSignal)
        if (!isUserRaycastSelectionRequest(request)) throw Error('Invalid selection request')
        const { target: selected, signal } = await readTarget(isCurrent, ownerSignal)
        check(isCurrent, signal)
        const finder = request.kind === 'finder', label = finder ? 'Finder selection' : 'Selected text'
        if (finder && (selected.bundleId !== 'com.apple.finder' || selected.path !== '/System/Library/CoreServices/Finder.app')) throw Error('Finder must be frontmost before opening this command')
        const value = !finder && lease ? await perform(() => lease.read(signal), signal, isCurrent)
          : await run({ kind: finder ? 'selected-finder-items' : 'selected-text', target: selected }, signal, isCurrent)
        check(isCurrent, signal)
        const result = snapshotUserRaycastSelectionResult(request, value)
        if (result !== undefined) return result
        if (value && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value)) && Reflect.ownKeys(value).length === 1) {
          const unavailable = Object.getOwnPropertyDescriptor(value, 'unavailable')
          if (unavailable?.enumerable && Object.hasOwn(unavailable, 'value')) {
            const messages: Record<string, string> = { permission: finder ? 'macOS Automation permission is required for Finder selection' : 'macOS Accessibility permission is required for selected text', 'no-selection': finder ? 'Finder selection could not be read' : 'No text is selected in the captured application', target: 'The captured selection target is unavailable', unavailable: `${label} could not be read from the captured application` }
            if (typeof unavailable.value === 'string' && Object.hasOwn(messages, unavailable.value)) throw Error(messages[unavailable.value])
          }
        }
        throw Error(`${label} returned invalid or oversized results`)
      }
    },
  }
}
