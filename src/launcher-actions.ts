import { randomUUID } from 'node:crypto'
import { isLauncherImageUrl } from './launcher-image-url.ts'
import { snapshotUserRaycastRefreshStatus, snapshotUserRaycastRootInput, type UserRaycastRefreshStatus, type UserRaycastRootInput } from './user-raycast-contract.ts'

export type LauncherRendererRole = 'launcher'

export type LauncherActionOwner = Readonly<{
  role: LauncherRendererRole
  webContentsId: number
}>

export type LauncherInternalAction = Readonly<{
  acceptsCommandInput?: true
  argument: string
  description: string
  handlerKey: string
  hideWindowAfterInvocation?: boolean
  preserveUserInput?: true
  keyboardShortcut?: string
  requiresConfirmation?: boolean
}>

export type LauncherInternalResultItem = Readonly<{
  commandInput?: 'command' | 'fallback'
  backgroundRefresh?: UserRaycastRefreshStatus
  additionalActions?: readonly LauncherInternalAction[]
  defaultAction: LauncherInternalAction
  description: string
  details?: string
  id: string
  imageKey?: string
  imageUrl?: string
  inheritsExtensionIcon?: boolean
  name: string
  searchAliases?: readonly string[]
  sourceExtension: string
}>

export type LauncherPublicAction = Readonly<{
  actionId: string
  description: string
  hideWindowAfterInvocation?: boolean
  preserveUserInput?: true
  keyboardShortcut?: string
  requiresConfirmation?: boolean
}>

export type LauncherPublicResultItem = Readonly<{
  commandInput?: 'command' | 'fallback'
  backgroundRefresh?: UserRaycastRefreshStatus
  additionalActions?: readonly LauncherPublicAction[]
  defaultAction: LauncherPublicAction
  description: string
  details?: string
  id: string
  imageKey?: string
  imageUrl?: string
  name: string
  sourceExtension: string
}>

export type LauncherActionRecord = Readonly<{
  acceptsCommandInput?: true
  actionId: string
  argument: string
  expiresAt: number
  isDefaultAction?: boolean
  handlerKey: string
  hideWindowAfterInvocation: boolean
  owner: LauncherActionOwner
  requiresConfirmation: boolean
  resultItemId?: string
  resultSetId: string
  sourceExtension: string
}>

export type LauncherActionExecutionResult =
  | Readonly<{ handled: false; succeeded: false }>
  | Readonly<{ handled: true; succeeded: boolean }>

export type LauncherProviderActionResult = boolean | LauncherActionExecutionResult

export function launcherActionCompletion(handled: boolean, succeeded = handled): LauncherActionExecutionResult {
  return Object.freeze(handled
    ? { handled: true as const, succeeded }
    : { handled: false as const, succeeded: false as const })
}

export function normalizeLauncherActionResult(value: LauncherProviderActionResult): LauncherActionExecutionResult {
  return typeof value === 'boolean' ? launcherActionCompletion(value) : value
}

export type LauncherActionStoreOptions = Readonly<{
  allowSearchWhileActive?: (record: LauncherActionRecord) => boolean
  cancel?: (record: LauncherActionRecord) => Promise<boolean>
  createId?: () => string
  execute: (record: LauncherActionRecord, commandInput?: UserRaycastRootInput) => Promise<void | LauncherActionExecutionResult>
  onSuccessfulDefaultAction?: (record: LauncherActionRecord) => Promise<void>
  maxActions?: number
  now?: () => number
  ttlMs?: number
  ttlMsForSource?: (sourceExtension: string) => number | undefined
}>

export class LauncherActionExpiredError extends Error {
  constructor() {
    super('TockLauncher action has expired')
    this.name = 'LauncherActionExpiredError'
  }
}

export const LAUNCHER_MAX_RESULT_ITEMS = 200
const DEFAULT_ACTION_TTL_MS = 30_000
const MAX_ACTIONS_PER_ITEM = 16
const DEFAULT_MAX_ACTIONS = 2 * LAUNCHER_MAX_RESULT_ITEMS * (MAX_ACTIONS_PER_ITEM + 1)
const MAX_ARGUMENT_LENGTH = 16_384
const ACTION_ID_PATTERN = /^launcher-action:[0-9A-Za-z-]{1,96}$/u
const MAX_RESULT_SET_ID_LENGTH = 64
const RESULT_SET_ID_PATTERN = /^launcher-results:[1-9][0-9]{0,46}$/u
const HANDLER_KEY_PATTERN = /^[a-z][a-z0-9-]{0,63}$/u
const IMAGE_KEY_PATTERN = /^[a-z][a-z0-9-]{0,63}$/u

function ownerKey(owner: LauncherActionOwner): string {
  return `${owner.role}:${owner.webContentsId}`
}

function assertOwner(owner: LauncherActionOwner): void {
  if (owner.role !== 'launcher'
    || !Number.isSafeInteger(owner.webContentsId)
    || owner.webContentsId <= 0) {
    throw new Error('Invalid launcher action owner')
  }
}

function assertBoundedText(value: unknown, field: string, maxLength: number): asserts value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > maxLength) {
    throw new Error(`Invalid launcher ${field}`)
  }
}

function sameOwner(left: LauncherActionOwner, right: LauncherActionOwner): boolean {
  return left.role === right.role && left.webContentsId === right.webContentsId
}

export class LauncherActionStore {
  private readonly actions = new Map<string, LauncherActionRecord>()
  private readonly activeActions = new Map<string, LauncherActionRecord>()
  private readonly invalidatedActions = new Map<string, LauncherActionRecord>()
  private readonly cancelEffect: (record: LauncherActionRecord) => Promise<boolean>
  private readonly currentResultSets = new Map<string, string>()
  private readonly createId: () => string
  private readonly execute: LauncherActionStoreOptions['execute']
  private readonly maxActions: number
  private readonly now: () => number
  private readonly onSuccessfulDefaultAction: ((record: LauncherActionRecord) => Promise<void>) | undefined
  private readonly ttlMs: number
  private readonly ttlMsForSource: ((sourceExtension: string) => number | undefined) | undefined
  private readonly allowSearchWhileActive: (record: LauncherActionRecord) => boolean
  private nextResultSet = 1

  constructor(options: LauncherActionStoreOptions) {
    this.createId = options.createId ?? randomUUID
    this.cancelEffect = options.cancel ?? (async () => false)
    this.execute = options.execute
    this.maxActions = options.maxActions ?? DEFAULT_MAX_ACTIONS
    this.now = options.now ?? Date.now
    this.onSuccessfulDefaultAction = options.onSuccessfulDefaultAction
    this.ttlMs = options.ttlMs ?? DEFAULT_ACTION_TTL_MS
    this.ttlMsForSource = options.ttlMsForSource
    this.allowSearchWhileActive = options.allowSearchWhileActive ?? (() => false)
    if (!Number.isSafeInteger(this.maxActions) || this.maxActions < 1) {
      throw new Error('TockLauncher action capacity must be a positive integer')
    }
    if (!Number.isSafeInteger(this.ttlMs) || this.ttlMs < 1) {
      throw new Error('TockLauncher action TTL must be a positive integer')
    }
  }

  publish(input: Readonly<{
    items: readonly LauncherInternalResultItem[]
    owner: LauncherActionOwner
  }>): Readonly<{ items: readonly LauncherPublicResultItem[]; resultSetId: string }> {
    assertOwner(input.owner)
    if ([...this.activeActions.values()].some(record => sameOwner(record.owner, input.owner) && !this.allowSearchWhileActive(record))) {
      throw new Error('TockLauncher owner has an active action')
    }
    if (!Array.isArray(input.items) || input.items.length > LAUNCHER_MAX_RESULT_ITEMS) {
      throw new Error('TockLauncher result set exceeds its item limit')
    }
    this.pruneExpiredActions()
    const resultSetId = `launcher-results:${this.nextResultSet}`
    const stagedActions = new Map<string, LauncherActionRecord>()
    const items = input.items.map(item => this.publishItem(item, input.owner, resultSetId, stagedActions))
    const key = ownerKey(input.owner)
    const previousResultSet = this.currentResultSets.get(key)
    const previousActionCount = previousResultSet === undefined
      ? 0
      : [...this.actions.values()].filter(record => record.resultSetId === previousResultSet).length
    if (this.actions.size - previousActionCount + stagedActions.size > this.maxActions) {
      throw new Error('TockLauncher action capacity exceeded')
    }
    if (previousResultSet !== undefined) this.deleteResultSet(previousResultSet)
    this.nextResultSet += 1
    this.currentResultSets.set(key, resultSetId)
    for (const [actionId, record] of stagedActions) this.actions.set(actionId, record)
    return Object.freeze({ items: Object.freeze(items), resultSetId })
  }

  /** Display updates may observe the current frame without renewing or issuing actions. */
  currentResultSet(owner: LauncherActionOwner): string | undefined {
    assertOwner(owner)
    return this.currentResultSets.get(ownerKey(owner))
  }

  /** Host publication can require an idle owner without changing accepted actions. */
  hasActive(owner: LauncherActionOwner): boolean {
    assertOwner(owner)
    return [...this.activeActions.values()].some(record => sameOwner(record.owner, owner))
  }

  /** Read-only metadata uses the same unconsumed action lease as invocation. */
  inspect(input: Readonly<{ actionId: string; owner: LauncherActionOwner; resultSetId: string }>): LauncherActionRecord {
    if (typeof input.resultSetId !== 'string' || !RESULT_SET_ID_PATTERN.test(input.resultSetId) || input.resultSetId.length > MAX_RESULT_SET_ID_LENGTH) throw new Error('Malformed launcher result set ID')
    const record = this.lookup(input.actionId, input.owner)
    if (record.resultSetId !== input.resultSetId) throw new Error('TockLauncher action belongs to a replaced result set')
    return record
  }

  private lookup(actionId: string, owner: LauncherActionOwner): LauncherActionRecord {
    assertOwner(owner)
    if (typeof actionId !== 'string' || !ACTION_ID_PATTERN.test(actionId)) throw new Error('Malformed launcher action ID')
    const record = this.actions.get(actionId)
    if (record === undefined) throw new Error('TockLauncher action is unknown or already consumed')
    if (!sameOwner(record.owner, owner)) throw new Error('TockLauncher action belongs to another window')
    if (record.expiresAt <= this.now()) {
      this.actions.delete(actionId)
      throw new LauncherActionExpiredError()
    }
    if (this.actions.get(actionId) !== record || this.currentResultSets.get(ownerKey(owner)) !== record.resultSetId) throw new Error('TockLauncher action belongs to a replaced result set')
    return record
  }

  async invoke(input: Readonly<{
    actionId: string
    owner: LauncherActionOwner
    commandInput?: UserRaycastRootInput
  }>): Promise<Readonly<{ ok: true }>> {
    const record = this.lookup(input.actionId, input.owner)
    const commandInput = input.commandInput === undefined ? undefined : snapshotUserRaycastRootInput(input.commandInput)
    if (input.commandInput !== undefined && (!record.acceptsCommandInput || !commandInput)) throw new Error('Invalid launcher command inputs')
    // Snapshotting caller data must not revive a lease cleared by a reentrant provider.
    if (this.lookup(input.actionId, input.owner) !== record) throw new Error('TockLauncher action changed')

    // Consume before execution so re-entrant calls and failed effects cannot replay.
    this.actions.delete(input.actionId)
    this.activeActions.set(input.actionId, record)
    try {
      const completion = await this.execute(record, commandInput)
      const succeeded = completion === undefined || completion.succeeded === true
      const canReportSuccess = this.activeActions.get(record.actionId) === record
        || this.invalidatedActions.get(record.actionId) === record
      if (succeeded && canReportSuccess && record.isDefaultAction === true && record.resultItemId !== undefined) {
        try {
          const pending = this.onSuccessfulDefaultAction?.(record)
          void pending?.catch(() => undefined)
        } catch { /* usage observation never changes invocation success */ }
      }
    } finally {
      if (this.activeActions.get(input.actionId) === record) this.activeActions.delete(input.actionId)
      if (this.invalidatedActions.get(input.actionId) === record) this.invalidatedActions.delete(input.actionId)
    }
    return Object.freeze({ ok: true as const })
  }

  async cancel(input: Readonly<{
    actionId: string
    owner: LauncherActionOwner
    resultSetId: string
  }>): Promise<Readonly<{ ok: true }>> {
    assertOwner(input.owner)
    if (typeof input.actionId !== 'string' || !ACTION_ID_PATTERN.test(input.actionId)) {
      throw new Error('Malformed launcher action ID')
    }
    if (typeof input.resultSetId !== 'string'
      || input.resultSetId.length > MAX_RESULT_SET_ID_LENGTH
      || !RESULT_SET_ID_PATTERN.test(input.resultSetId)) {
      throw new Error('Malformed launcher result set ID')
    }
    const record = this.activeActions.get(input.actionId)
    if (record === undefined) throw new Error('TockLauncher action is not active')
    if (!sameOwner(record.owner, input.owner)) throw new Error('TockLauncher action belongs to another window')
    if (record.resultSetId !== input.resultSetId || this.currentResultSets.get(ownerKey(input.owner)) !== record.resultSetId) {
      throw new Error('TockLauncher action belongs to a replaced result set')
    }
    if (!await this.cancelEffect(record)) throw new Error('TockLauncher action is not cancellable')
    this.activeActions.delete(input.actionId)
    return Object.freeze({ ok: true as const })
  }

  clear(): void {
    this.actions.clear()
    for (const [actionId, record] of this.activeActions) this.invalidatedActions.set(actionId, record)
    this.activeActions.clear()
    this.currentResultSets.clear()
  }

  clearOwner(owner: LauncherActionOwner): void {
    assertOwner(owner)
    const key = ownerKey(owner)
    const resultSetId = this.currentResultSets.get(key)
    if (resultSetId !== undefined) this.deleteResultSet(resultSetId)
    this.currentResultSets.delete(key)
    for (const [actionId, record] of this.activeActions) {
      if (sameOwner(record.owner, owner)) this.activeActions.delete(actionId)
    }
    for (const [actionId, record] of this.invalidatedActions) {
      if (sameOwner(record.owner, owner)) this.invalidatedActions.delete(actionId)
    }
  }

  private pruneExpiredActions(): void {
    const now = this.now()
    for (const [actionId, record] of this.actions) {
      if (record.expiresAt <= now) this.actions.delete(actionId)
    }
  }

  private publishItem(
    item: LauncherInternalResultItem,
    owner: LauncherActionOwner,
    resultSetId: string,
    stagedActions: Map<string, LauncherActionRecord>,
  ): LauncherPublicResultItem {
    const hasBackgroundRefresh = Object.hasOwn(item, 'backgroundRefresh')
    const backgroundRefreshDescriptor = hasBackgroundRefresh ? Object.getOwnPropertyDescriptor(item, 'backgroundRefresh') : undefined
    const backgroundRefresh = backgroundRefreshDescriptor && Object.hasOwn(backgroundRefreshDescriptor, 'value')
      ? snapshotUserRaycastRefreshStatus(backgroundRefreshDescriptor.value)
      : undefined
    if (hasBackgroundRefresh && backgroundRefresh === undefined) {
      throw new Error('Invalid launcher background refresh status')
    }
    assertBoundedText(item.id, 'result ID', 512)
    assertBoundedText(item.name, 'result name', 512)
    assertBoundedText(item.description, 'result description', 2_048)
    assertBoundedText(item.sourceExtension, 'source extension', 128)
    if (item.details !== undefined && (typeof item.details !== 'string' || item.details.length > 8_192)) {
      throw new Error('Invalid launcher result details')
    }
    if (item.imageKey !== undefined
      && (typeof item.imageKey !== 'string' || !IMAGE_KEY_PATTERN.test(item.imageKey))) {
      throw new Error('Invalid launcher result image key')
    }
    if (item.imageUrl !== undefined && !isLauncherImageUrl(item.imageUrl)) {
      throw new Error('Invalid launcher result image URL')
    }
    if (item.additionalActions !== undefined
      && (!Array.isArray(item.additionalActions) || item.additionalActions.length > MAX_ACTIONS_PER_ITEM)) {
      throw new Error('TockLauncher result exceeds its action limit')
    }
    if (item.commandInput !== undefined && (!['command', 'fallback'].includes(item.commandInput) || item.defaultAction.acceptsCommandInput !== true)) throw new Error('Invalid launcher command input marker')
    const defaultAction = this.publishAction(item.defaultAction, item.sourceExtension, item.id, true, owner, resultSetId, stagedActions)
    const additionalActions = item.additionalActions?.map(action => this.publishAction(
      action,
      item.sourceExtension,
      item.id,
      false,
      owner,
      resultSetId,
      stagedActions,
    ))
    return Object.freeze({
      ...(additionalActions === undefined ? null : { additionalActions: Object.freeze(additionalActions) }),
      ...(backgroundRefresh === undefined ? null : { backgroundRefresh }),
      defaultAction,
      ...(item.commandInput === undefined ? {} : { commandInput: item.commandInput }),
      description: item.description,
      ...(item.details === undefined ? null : { details: item.details }),
      id: item.id,
      ...(item.imageKey === undefined ? null : { imageKey: item.imageKey }),
      ...(item.imageUrl === undefined ? null : { imageUrl: item.imageUrl }),
      name: item.name,
      sourceExtension: item.sourceExtension,
    })
  }

  private publishAction(
    action: LauncherInternalAction,
    sourceExtension: string,
    resultItemId: string,
    isDefaultAction: boolean,
    owner: LauncherActionOwner,
    resultSetId: string,
    stagedActions: Map<string, LauncherActionRecord>,
  ): LauncherPublicAction {
    assertBoundedText(action.description, 'action description', 512)
    if (typeof action.handlerKey !== 'string' || !HANDLER_KEY_PATTERN.test(action.handlerKey)) {
      throw new Error('Invalid launcher action handler key')
    }
    if (typeof action.argument !== 'string' || action.argument.length > MAX_ARGUMENT_LENGTH) {
      throw new Error('Invalid launcher action argument')
    }
    if (action.hideWindowAfterInvocation !== undefined && typeof action.hideWindowAfterInvocation !== 'boolean') {
      throw new Error('Invalid launcher action window policy')
    }
    if (action.preserveUserInput !== undefined && action.preserveUserInput !== true) throw new Error('Invalid launcher action input policy')
    if (action.keyboardShortcut !== undefined
      && (typeof action.keyboardShortcut !== 'string'
        || action.keyboardShortcut.length === 0
        || action.keyboardShortcut.length > 128)) {
      throw new Error('Invalid launcher action keyboard shortcut')
    }
    if (action.requiresConfirmation !== undefined && typeof action.requiresConfirmation !== 'boolean') {
      throw new Error('Invalid launcher action confirmation policy')
    }
    if (action.acceptsCommandInput !== undefined && action.acceptsCommandInput !== true) throw new Error('Invalid launcher command input policy')

    const actionId = `launcher-action:${this.createId()}`
    if (!ACTION_ID_PATTERN.test(actionId) || this.actions.has(actionId) || stagedActions.has(actionId)) {
      throw new Error('TockLauncher action ID generator returned an invalid or duplicate ID')
    }
    const ttlMs = this.ttlMsForSource?.(sourceExtension) ?? this.ttlMs
    if (!Number.isSafeInteger(ttlMs) || ttlMs < 1) throw new Error('TockLauncher action TTL must be a positive integer')
    const record = Object.freeze({
      actionId,
      ...(action.acceptsCommandInput === true ? { acceptsCommandInput: true as const } : {}),
      argument: action.argument,
      expiresAt: this.now() + ttlMs,
      handlerKey: action.handlerKey,
      hideWindowAfterInvocation: action.hideWindowAfterInvocation === true,
      isDefaultAction,
      owner: Object.freeze({ ...owner }),
      requiresConfirmation: action.requiresConfirmation === true,
      resultItemId,
      resultSetId,
      sourceExtension,
    })
    stagedActions.set(actionId, record)
    return Object.freeze({
      actionId,
      description: action.description,
      ...(action.hideWindowAfterInvocation === undefined ? null : { hideWindowAfterInvocation: action.hideWindowAfterInvocation }),
      ...(action.preserveUserInput === true ? { preserveUserInput: true as const } : {}),
      ...(action.keyboardShortcut === undefined ? null : { keyboardShortcut: action.keyboardShortcut }),
      ...(action.requiresConfirmation === undefined ? null : { requiresConfirmation: action.requiresConfirmation }),
    })
  }

  private deleteResultSet(resultSetId: string): void {
    for (const [actionId, record] of this.actions) {
      if (record.resultSetId === resultSetId) this.actions.delete(actionId)
    }
  }
}
