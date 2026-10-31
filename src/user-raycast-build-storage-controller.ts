import type { createUserRaycastBuildWorkspaceStore, UserRaycastBuildRecoveryClaim, UserRaycastBuildRecoveryInspection } from './user-raycast-build-workspaces.ts'
import type { UserRaycastBuildStorageOwner } from './user-raycast-build-storage-owner.ts'
import type { UserRaycastBuildRecoveryOwner } from './user-raycast-build-recovery-owner.ts'
import type { UserRaycastBuildStorageMeasurement } from './user-raycast-build-storage-protocol.ts'
import { classifyUserRaycastBuildRecovery } from './user-raycast-build-recovery.ts'

export type UserRaycastBuildStorageContext = Readonly<{ isCurrent: () => boolean; signal?: AbortSignal }>
export type UserRaycastBuildStorageEntry = Readonly<{ id: string; state: 'unknown' }> | Readonly<{
  id: string; state: 'known'; title: string; command: string; createdAt: number; activity: 'active' | 'released' | 'unknown'
}>
export type UserRaycastBuildStoragePage = Readonly<{ state: 'available' | 'missing' | 'unavailable'; entries: readonly UserRaycastBuildStorageEntry[]
  unknownEntries: number; truncated: boolean; next?: string }>
export type UserRaycastBuildStorageRemoval = Readonly<{ id: string; state: 'removed' }> | Readonly<{ id: string; state: 'preserved'; reason: 'limited' }>
type Store = ReturnType<typeof createUserRaycastBuildWorkspaceStore>
type Owner = { close: () => Promise<void> }
type Owned = { owner: Owner; closing?: Promise<void> }
type Claimed = { claim: UserRaycastBuildRecoveryClaim; original: UserRaycastBuildRecoveryInspection; result: 'unknown' | 'removed' | 'preserved' | 'release' }
const validId = (value: unknown): value is string => typeof value === 'string' && value.length === 32 && /^[a-f0-9]{32}$/u.test(value)
const unavailable = () => Error('Build storage is unavailable or busy')
function snapshotIds(value: readonly string[]): readonly string[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) throw Error('Invalid build storage targets')
  const length: unknown = Object.getOwnPropertyDescriptor(value, 'length')?.value
  if (typeof length !== 'number' || !Number.isInteger(length) || length < 1 || length > 32 || Reflect.ownKeys(value).length !== length + 1) throw Error('Invalid build storage targets')
  const ids = Array.from({ length }, (_, index) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
    if (!descriptor || !Object.hasOwn(descriptor, 'value') || !validId(descriptor.value)) throw Error('Invalid build storage targets')
    return descriptor.value as string
  })
  if (new Set(ids).size !== ids.length) throw Error('Invalid build storage targets')
  return Object.freeze(ids)
}

/** Host-only coordinator. Main must also reject build admission while this controller is busy. */
export function createUserRaycastBuildStorageController(options: Readonly<{
  store: Store; probe: Parameters<typeof classifyUserRaycastBuildRecovery>[0]['probe']; buildBusy: () => boolean
  createMeasurementOwner: () => UserRaycastBuildStorageOwner; createRecoveryOwner: () => UserRaycastBuildRecoveryOwner
}>) {
  const { store, probe, buildBusy, createMeasurementOwner, createRecoveryOwner } = options
  if (![probe, buildBusy, createMeasurementOwner, createRecoveryOwner].every(value => typeof value === 'function')) throw unavailable()
  const lifetime = new AbortController(), owned = new Set<Owned>(), claims = new Map<string, Claimed>()
  let sealed = false, running: Promise<unknown> | undefined, closing: Promise<void> | undefined
  const retain = <T extends Owner>(owner: T): T => { owned.add({ owner }); return owner }
  const stop = (entry: Owned): Promise<void> => {
    if (entry.closing) return entry.closing
    const task = Promise.resolve().then(() => entry.owner.close()).then(() => { owned.delete(entry) })
    entry.closing = task
    void task.finally(() => { if (entry.closing === task) delete entry.closing }).catch(() => {})
    return task
  }
  const finish = (entry: Claimed): 'removed' | 'preserved' | undefined => {
    if (entry.result === 'unknown') throw unavailable()
    const result = entry.result
    if (result === 'removed') entry.claim.retireRemoved()
    else {
      try { entry.claim.cancel() }
      catch (error) {
        // Partial cancellation cannot re-prove an unmoved source through the ordinary active-claim API.
        // Keep its fence instead of treating an earlier preserved/release check as retry authority.
        entry.result = 'unknown'; throw error
      }
    }
    claims.delete(entry.claim.id)
    return result === 'release' ? undefined : result
  }
  const releaseUnmoved = (entry: Claimed) => {
    if (entry.result !== 'unknown') return
    try {
      entry.original.assertCurrent()
      const inspected = store.inspectRecoveryActor(entry.claim.id, entry.claim.nonce)
      inspected.assertCurrent()
      if (inspected.actor.phase === 'stopped') entry.claim.assertUnmoved()
      else if (inspected.actor.phase === 'none' || inspected.actor.phase === 'not-started') entry.claim.assertCurrent()
      else return
    } catch { return }
    entry.result = 'release'; finish(entry)
  }
  const run = <T>(context: UserRaycastBuildStorageContext, work: (signal: AbortSignal, current: () => void) => Promise<T>): Promise<T> => {
    if (sealed || running || owned.size) return Promise.reject(unavailable())
    const { isCurrent, signal } = context
    if (typeof isCurrent !== 'function') return Promise.reject(unavailable())
    const combined = AbortSignal.any([lifetime.signal, ...(signal ? [signal] : []), AbortSignal.timeout(32_000)])
    const current = () => { if (sealed || combined.aborted || buildBusy() || !isCurrent()) throw unavailable() }
    const task = Promise.resolve().then(async () => {
      const errors: unknown[] = []
      let result: T | undefined
      try { current(); result = await work(combined, current); current() } catch (error) { errors.push(error) }
      // A caller disappearing cannot skip retirement of actual worker ownership.
      const stopped = await Promise.allSettled([...owned].map(stop))
      for (const row of stopped) if (row.status === 'rejected') errors.push(row.reason)
      if (errors.length === 1) throw errors[0]
      if (errors.length) throw new AggregateError(errors, 'Build storage operation and cleanup failed')
      current(); return result!
    }).finally(() => { if (running === task) running = undefined })
    // Reserve the whole operation, including preparation and projection, before its first await.
    running = task; return task
  }
  return Object.freeze({
    get busy() { return running !== undefined || owned.size > 0 },
    list: (context: UserRaycastBuildStorageContext, after?: string): Promise<UserRaycastBuildStoragePage> => {
      if (after !== undefined && !validId(after)) return Promise.reject(Error('Invalid build storage cursor'))
      return run(context, async (signal, current) => {
        const page = await store.list({ ...(after ? { after } : {}), limit: 32, signal }); current()
        if (page.entries.length > 32) throw Error('Build storage page exceeded its bound')
        const entries = page.entries.map((row): UserRaycastBuildStorageEntry => row.state === 'unknown' || claims.has(row.id)
          ? Object.freeze({ id: row.id, state: 'unknown' })
          : Object.freeze({ id: row.id, state: 'known', title: row.info.title, command: row.info.command, createdAt: row.info.createdAt, activity: row.activity.state }))
        return Object.freeze({ state: page.state, entries: Object.freeze(entries), unknownEntries: page.unknownEntries, truncated: page.truncated, ...(page.next ? { next: page.next } : {}) })
      })
    },
    measure: (context: UserRaycastBuildStorageContext, input: readonly string[]): Promise<readonly UserRaycastBuildStorageMeasurement[]> => {
      let ids: readonly string[]
      try { ids = snapshotIds(input) } catch (error) { return Promise.reject(error) }
      return run(context, async (signal, current) => {
        if (ids.some(id => claims.has(id))) throw unavailable()
        const owner = retain(createMeasurementOwner()), result = await owner.measure(ids, signal)
        current()
        return Object.freeze(result.map(row => row.state === 'measured'
          ? Object.freeze({ id: row.id, state: row.state, bytes: row.bytes, files: row.files, directories: row.directories })
          : Object.freeze({ id: row.id, state: row.state })))
      })
    },
    remove: (context: UserRaycastBuildStorageContext, id: string): Promise<UserRaycastBuildStorageRemoval> => {
      if (!validId(id)) return Promise.reject(Error('Invalid build storage target'))
      return run(context, async (signal, current) => {
        const project = (state: 'removed' | 'preserved'): UserRaycastBuildStorageRemoval => state === 'removed'
          ? Object.freeze({ id, state }) : Object.freeze({ id, state, reason: 'limited' })
        const retained = claims.get(id)
        if (retained) { const state = finish(retained); if (state) return project(state); current() }
        if (claims.size >= 32) throw unavailable()
        const original = store.inspectRecovery(id)
        const readiness = await classifyUserRaycastBuildRecovery({ ownerPid: original.info.ownerPid, activity: original.activity, probe, signal })
        current(); original.assertCurrent()
        if (readiness !== 'ready') throw unavailable()
        const entry: Claimed = { claim: store.claimRecovery(original), original, result: 'unknown' }
        claims.set(id, entry)
        try {
          current()
          const owner = retain(createRecoveryOwner()), result = await owner.remove(entry.claim, signal)
          if (result.id !== id) throw unavailable()
          // A confirmed result already includes child closure/stopped proof. Finish owned metadata even if the view retired.
          if (result.state === 'removed') entry.result = 'removed'
          else { entry.claim.assertUnmoved(); entry.result = 'preserved' }
          return project(finish(entry)!)
        } catch (error) {
          try { releaseUnmoved(entry) } catch (cleanup) { throw new AggregateError([error, cleanup], 'Build removal and claim retirement failed') }
          throw error
        }
      })
    },
    close: (): Promise<void> => {
      sealed = true; lifetime.abort()
      if (closing) return closing
      const task = (async () => {
        const stopped = [...owned].map(stop)
        const results = await Promise.allSettled([...(running ? [running.catch(() => {})] : []), ...stopped])
        const errors: unknown[] = results.flatMap(row => row.status === 'rejected' ? [row.reason] : [])
        if (!owned.size) for (const entry of [...claims.values()]) {
          try { if (entry.result === 'unknown') releaseUnmoved(entry); else finish(entry) } catch (error) { errors.push(error) }
        }
        if (owned.size || errors.length) throw new AggregateError(errors, 'Build storage cleanup is still pending')
      })()
      closing = task; void task.finally(() => { if (closing === task) closing = undefined }).catch(() => {})
      return task
    },
  })
}
