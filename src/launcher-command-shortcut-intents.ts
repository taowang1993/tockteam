import { randomBytes } from 'node:crypto'
import type { LauncherActionOwner, LauncherActionRecord, LauncherActionStore, LauncherInternalResultItem } from './launcher-actions.ts'
import { snapshotLauncherCommandShortcuts, type LauncherCommandShortcut } from './launcher-command-shortcuts.ts'
import { snapshotLauncherCommandShortcutRequest, snapshotLauncherCommandShortcutViewEvent, type LauncherCommandShortcutOpenFrame, type LauncherCommandShortcutRequest, type LauncherCommandShortcutViewEvent } from './launcher-command-shortcut-contract.ts'
import { snapshotUserRaycastRootCommandInfo, type UserRaycastRootCommandInfo, type UserRaycastRootInput } from './user-raycast-contract.ts'
import type { createUserRaycastLauncherSearch, UserRaycastShortcutTarget } from './user-raycast-launcher-search.ts'
import { prepareUserRaycastLaunch } from './user-raycast-launch.ts'

export const USER_RAYCAST_SHORTCUT_HANDLER = 'user-raycast-shortcut'
type ResolvedTarget = ReturnType<ReturnType<typeof createUserRaycastLauncherSearch>['resolve']>
export type LauncherCommandShortcutOwner = Readonly<{
  owner: LauncherActionOwner
  isCurrent: () => boolean
  isVisible: () => boolean
  show: (isCurrent: () => boolean) => Promise<void>
  captureOrigin: (isCurrent: () => boolean) => Promise<void>
  send: (event: LauncherCommandShortcutViewEvent) => void
}>
type Options = Readonly<{
  actions: Pick<LauncherActionStore, 'publish' | 'inspect' | 'currentResultSet' | 'clearOwner' | 'hasActive'>
  captureBinding: (value: unknown) => (() => boolean) | undefined
  prepareTarget: (binding: LauncherCommandShortcut, isCurrent: () => boolean) => Promise<UserRaycastShortcutTarget>
  prepareOwner: (isCurrent: () => boolean) => Promise<LauncherCommandShortcutOwner>
  resolve: (record: LauncherActionRecord) => ResolvedTarget
  supersedeSearch: (owner: LauncherActionOwner) => void
  onPublished?: (owner: LauncherActionOwner, resultSetId: string, items: readonly LauncherInternalResultItem[]) => void
  isAvailable: () => boolean
  createIntentId?: () => string
  now?: () => number
  schedule?: (callback: () => void, delayMs: number) => () => void
  onError?: (error: unknown) => void
}>
type Pending = {
  live: boolean
  generation: number
  binding: LauncherCommandShortcut
  bindingCurrent: () => boolean
  owner: LauncherCommandShortcutOwner
  target: UserRaycastShortcutTarget
  frame: LauncherCommandShortcutOpenFrame
  ordinaryRecord: LauncherActionRecord
  signal: AbortSignal
  abort: () => void
  deadline: number
  stopTimer: () => void
  cleanup: { timer: boolean; listener: boolean; actions: boolean; notice: boolean }
}
const INTENT_LIFETIME_MS = 300_000
const sameOwner = (left: LauncherActionOwner, right: LauncherActionOwner) => left.role === right.role && left.webContentsId === right.webContentsId
const unavailable = () => Error('Shortcut intent is unavailable. Use the shortcut again.')

/** One pending Host intent; accepting an action transfers it to the existing command owner. */
export function createLauncherCommandShortcutIntents(options: Options) {
  const now = options.now ?? (() => performance.now())
  const schedule = options.schedule ?? ((callback, delay) => { const timer = setTimeout(callback, delay); timer.unref(); return () => clearTimeout(timer) })
  let pending: Pending | undefined, retiring: Pending | undefined, openingOwner: LauncherCommandShortcutOwner | undefined
  let generation = 0, closed = false, operation: Promise<unknown> | undefined, closing: Promise<void> | undefined
  const report = (error: unknown): void => { try { options.onError?.(error) } catch { /* Diagnostics cannot grant intent ownership. */ } }
  const available = (): boolean => { try { return !closed && options.isAvailable() === true } catch { return false } }
  const check = (isCurrent: () => boolean): void => { if (!isCurrent()) throw unavailable() }
  const needsVisible = (target: UserRaycastShortcutTarget, activation?: 'automatic' | 'review') => activation === 'review'
    || target.mode === 'view' || target.info.launch.arguments.length > 0
  const sourceCurrent = (entry: Pending): boolean => {
    try {
      return available() && entry.live && pending === entry && entry.generation === generation && !entry.signal.aborted
        && entry.bindingCurrent() && entry.owner.isCurrent() && (!needsVisible(entry.target, entry.frame.activation) || entry.owner.isVisible())
        && now() <= entry.deadline
    } catch { return false }
  }
  const current = (entry: Pending): boolean => {
    try { return sourceCurrent(entry) && options.actions.currentResultSet(entry.owner.owner) === entry.frame.resultSetId }
    catch { return false }
  }
  const throwFailures = (errors: readonly unknown[]): void => {
    if (errors.length === 1) throw errors[0]
    if (errors.length) throw new AggregateError(errors, 'Shortcut intent cleanup could not be confirmed')
  }
  const drainRetiring = (): void => {
    const entry = retiring
    if (!entry) return
    const errors: unknown[] = []
    const attempt = (key: keyof Pending['cleanup'], run: () => void) => {
      if (entry.cleanup[key]) return
      try { run(); entry.cleanup[key] = true } catch (error) { errors.push(error) }
    }
    attempt('timer', entry.stopTimer)
    attempt('listener', () => entry.signal.removeEventListener('abort', entry.abort))
    attempt('actions', () => { if (options.actions.currentResultSet(entry.owner.owner) === entry.frame.resultSetId) options.actions.clearOwner(entry.owner.owner) })
    attempt('notice', () => { if (entry.owner.isCurrent()) entry.owner.send(Object.freeze({ type: 'close', intentId: entry.frame.intentId })) })
    if (!errors.length) retiring = undefined
    throwFailures(errors)
  }
  const retire = (): void => {
    generation++
    if (pending) { pending.live = false; retiring = pending; pending = undefined }
    drainRetiring()
  }
  const safeRetire = (entry: Pending): void => { if (pending === entry) { try { retire() } catch (error) { report(error) } } }
  const run = <T>(task: () => Promise<T>): Promise<T> => {
    if (closed || operation) return Promise.reject(unavailable())
    const work = task()
    operation = work
    void work.finally(() => { if (operation === work) operation = undefined }).catch(() => undefined)
    return work
  }
  const publish = (target: UserRaycastShortcutTarget, owner: LauncherCommandShortcutOwner, intentId: string,
    activation: 'automatic' | 'review', isCurrent: () => boolean) => {
    check(isCurrent)
    if (options.actions.hasActive(owner.owner)) throw Error('Another command is still starting')
    options.supersedeSearch(owner.owner)
    const { additionalActions: _otherActions, ...item } = target.item
    const published = options.actions.publish({ owner: owner.owner, items: [Object.freeze({ ...item,
      defaultAction: Object.freeze({ ...item.defaultAction, handlerKey: USER_RAYCAST_SHORTCUT_HANDLER, argument: intentId }) })] })
    try {
      check(isCurrent)
      const frame = snapshotLauncherCommandShortcutViewEvent({ type: 'open', intentId, resultSetId: published.resultSetId,
        item: published.items[0], info: target.info, activation })
      if (!frame || frame.type !== 'open') throw unavailable()
      const record = options.actions.inspect({ owner: owner.owner, resultSetId: frame.resultSetId, actionId: frame.item.defaultAction.actionId })
      check(isCurrent)
      try { options.onPublished?.(owner.owner, frame.resultSetId, [target.item]) } catch { /* Images cannot change action ownership. */ }
      check(isCurrent)
      return { frame, ordinaryRecord: Object.freeze({ ...record, argument: item.defaultAction.argument, handlerKey: item.defaultAction.handlerKey }) }
    } catch (error) {
      try { if (options.actions.currentResultSet(owner.owner) === published.resultSetId) options.actions.clearOwner(owner.owner) }
      catch (cleanup) { throw new AggregateError([error, cleanup], 'Shortcut publication cleanup could not be confirmed') }
      throw error
    }
  }
  const assertRecord = (record: LauncherActionRecord): Pending => {
    const entry = pending
    if (!entry || !current(entry) || !sameOwner(record.owner, entry.owner.owner) || record.handlerKey !== USER_RAYCAST_SHORTCUT_HANDLER
      || record.sourceExtension !== entry.target.item.sourceExtension || record.isDefaultAction !== true || record.acceptsCommandInput !== true
      || record.argument !== entry.frame.intentId || record.actionId !== entry.frame.item.defaultAction.actionId
      || record.resultSetId !== entry.frame.resultSetId || record.resultItemId !== entry.frame.item.id) throw unavailable()
    return entry
  }
  const matches = (entry: Pending | undefined, owner: LauncherActionOwner, request: LauncherCommandShortcutRequest): entry is Pending =>
    !!entry && sameOwner(entry.owner.owner, owner) && entry.frame.intentId === request.intentId && entry.frame.resultSetId === request.resultSetId
  const parseRequest = (value: unknown) => { const request = snapshotLauncherCommandShortcutRequest(value); if (!request) throw unavailable(); return request }
  return Object.freeze({
    open: (value: unknown, isCurrent: () => boolean, signal: AbortSignal): Promise<LauncherCommandShortcutOpenFrame> => {
      const binding = snapshotLauncherCommandShortcuts([value])?.[0], bindingCurrent = binding && options.captureBinding(binding)
      if (!binding || !bindingCurrent) return Promise.reject(unavailable())
      return run(async () => {
        retire()
        const epoch = generation
        const preparing = () => available() && generation === epoch && !signal.aborted && isCurrent() && bindingCurrent()
        check(preparing)
        const target = await options.prepareTarget(binding, preparing)
        check(preparing)
        const owner = await options.prepareOwner(preparing)
        openingOwner = owner
        const owned = () => preparing() && owner.isCurrent() && !options.actions.hasActive(owner.owner)
        try {
          if (options.actions.hasActive(owner.owner)) throw Error('Another command is still starting')
          check(owned)
          if (needsVisible(target)) { await owner.show(owned); check(owned); if (!owner.isVisible()) throw unavailable() }
          else if (target.mode === 'no-view') { await owner.captureOrigin(owned); check(owned) }
          const intentId = options.createIntentId?.() ?? `launcher-shortcut:${randomBytes(16).toString('hex')}`
          const published = publish(target, owner, intentId, target.info.launch.arguments.length ? 'review' : 'automatic', owned)
          const entry: Pending = { live: true, generation: epoch, binding, bindingCurrent, owner, target, ...published,
            signal, abort: () => {}, deadline: now() + INTENT_LIFETIME_MS, stopTimer: () => {},
            cleanup: { timer: false, listener: false, actions: false, notice: false } }
          pending = entry
          entry.abort = () => safeRetire(entry)
          signal.addEventListener('abort', entry.abort, { once: true })
          try {
            entry.stopTimer = schedule(() => safeRetire(entry), INTENT_LIFETIME_MS)
            check(() => current(entry))
            owner.send(entry.frame)
            return entry.frame
          } catch (error) {
            try { if (pending === entry) retire() } catch (cleanup) { throw new AggregateError([error, cleanup], 'Shortcut intent cleanup could not be confirmed') }
            throw error
          }
        } finally { if (openingOwner === owner) openingOwner = undefined }
      })
    },
    info: (record: LauncherActionRecord): UserRaycastRootCommandInfo => {
      const entry = assertRecord(record), target = options.resolve(entry.ordinaryRecord)
      check(() => current(entry))
      const info = snapshotUserRaycastRootCommandInfo({ installationId: target.installationId, launch: target.launch, fallback: false,
        ...(target.mode === 'menu-bar' ? { savesInputs: true } : {}) })
      if (!info) throw unavailable()
      return info
    },
    claim: (record: LauncherActionRecord, input?: UserRaycastRootInput): ResolvedTarget => {
      const entry = assertRecord(record), target = options.resolve(entry.ordinaryRecord)
      if (input?.fallbackText !== undefined) throw Error('Shortcut commands do not accept fallback text')
      prepareUserRaycastLaunch({ mode: target.mode, arguments: target.launch.arguments }, input ?? {})
      check(() => current(entry))
      entry.live = false; pending = undefined
      try { entry.stopTimer(); entry.signal.removeEventListener('abort', entry.abort) }
      catch (error) { retiring = entry; throw error }
      return target
    },
    refresh: (owner: LauncherActionOwner, value: LauncherCommandShortcutRequest): Promise<LauncherCommandShortcutOpenFrame> => {
      const request = parseRequest(value), entry = pending
      if (!matches(entry, owner, request) || !current(entry) || !entry.owner.isVisible()) return Promise.reject(unavailable())
      return run(async () => {
        check(() => current(entry))
        const target = await options.prepareTarget(entry.binding, () => current(entry))
        check(() => current(entry))
        const published = publish(target, entry.owner, entry.frame.intentId, 'review', () => sourceCurrent(entry))
        entry.target = target; entry.frame = published.frame; entry.ordinaryRecord = published.ordinaryRecord
        return entry.frame
      })
    },
    dismiss: (owner: LauncherActionOwner, value: LauncherCommandShortcutRequest): void => { if (matches(pending, owner, parseRequest(value))) retire() },
    ownsFrame: (owner: LauncherActionOwner): boolean => !!pending && sameOwner(pending.owner.owner, owner),
    ownerHidden: (owner: LauncherActionOwner): void => { if (pending && sameOwner(pending.owner.owner, owner) && needsVisible(pending.target, pending.frame.activation)) retire() },
    closeOwner: (owner: LauncherActionOwner): void => {
      if (pending && sameOwner(pending.owner.owner, owner)) retire()
      else if (openingOwner && sameOwner(openingOwner.owner, owner)) generation++
    },
    revalidate: (): void => { if (pending && !current(pending)) retire(); else drainRetiring() },
    close: (): Promise<void> => {
      closed = true; generation++
      if (pending) { pending.live = false; retiring = pending; pending = undefined }
      if (closing) return closing
      const work = operation
      const completion = Promise.resolve().then(async () => {
        const errors: unknown[] = []
        try { drainRetiring() } catch (error) { errors.push(error) }
        if (work) await Promise.allSettled([work])
        try { drainRetiring() } catch (error) { errors.push(error) }
        throwFailures(errors)
      })
      closing = completion
      void completion.catch(() => { if (closing === completion) closing = undefined })
      return completion
    },
  })
}
