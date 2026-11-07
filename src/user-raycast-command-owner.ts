import type { UserRaycastEvent } from './user-raycast-contract.ts'
import type { UserRaycastInstall, UserRaycastPreparedCommand } from './user-raycast-install.ts'
import { UserRaycastCommandLaunchError, type UserRaycastCommandLaunch, type UserRaycastLaunchInput, type UserRaycastLaunchProps } from './user-raycast-launch.ts'
import { userRaycastMenuButton, type UserRaycastMenuButton } from './user-raycast-menu.ts'
import type { UserRaycastSavedMenu } from './user-raycast-menu-state.ts'
import type { UserRaycastNoViewRefresh, UserRaycastNoViewRefreshTarget } from './user-raycast-no-view-refresh.ts'
import type { UserRaycastCommandLaunchOrigin, UserRaycastInternalOpenProvider, UserRaycastCommandLaunchProvider, UserRaycastPreferenceOpenProvider, UserRaycastManager, UserRaycastMessage, UserRaycastOwner } from './user-raycast-manager.ts'
import { parseUserRaycastInternalLink, isUserRaycastInternalOpenRequest } from './user-raycast-internal-link.ts'
import { isUserRaycastWindowCloseRequest, type UserRaycastWindowCloseProvider } from './user-raycast-window-contract.ts'

type Lane = 'foreground' | 'transient'
export type UserRaycastCommandRun = Readonly<{ install: UserRaycastInstall; command: string; digest: string; launch: UserRaycastLaunchProps }>
export type UserRaycastMenuCommand = UserRaycastCommandRun
export type UserRaycastCommandContext = Readonly<{ mode: 'view' | 'no-view' | 'menu-bar'; launchType: 'userInitiated' | 'background'; scheduled?: true; menu?: UserRaycastMenuCommand }>
export type UserRaycastCommandLaunchApproval = Readonly<{
  source: Readonly<{ extensionId: string; command: string; digest: string; sessionId: string; ownerOrAuthorName?: string }>
  target: Readonly<{ extensionId: string; command: string; digest: string; title: string; ownerOrAuthorName?: string } & UserRaycastCommandContext>
}>
type Target = Readonly<{ install: UserRaycastInstall; command: UserRaycastPreparedCommand; fromSearchFallback?: boolean; savedLaunch?: UserRaycastLaunchProps; refresh?: { signal?: AbortSignal; started?: () => void } }>
type Callbacks = Readonly<{ onMenuIdle?: (owner: UserRaycastOwner, sessionId: string) => void; onSession: (owner: UserRaycastOwner, sessionId: string) => void; openInternalLink: UserRaycastInternalOpenProvider; launchCommand: UserRaycastCommandLaunchProvider; openPreferences: UserRaycastPreferenceOpenProvider; closeMainWindow: UserRaycastWindowCloseProvider; onMessage: (owner: UserRaycastOwner, message: UserRaycastMessage) => void; onError: (owner: UserRaycastOwner, error: Error) => void }>
type Transaction = { owner: UserRaycastOwner; controller: AbortController; slot?: Slot }
type Slot = { finishRun?: (error?: unknown) => void; runSucceeded?: boolean; starting?: Promise<void>; completion?: ReturnType<typeof Promise.withResolvers<void>>; failure?: Error; savedButton?: UserRaycastMenuButton | null; owner: UserRaycastOwner; lane: Lane; install: UserRaycastInstall; command: UserRaycastPreparedCommand; context: UserRaycastCommandContext; manager: UserRaycastManager; transaction: Transaction; cleanupFailed?: boolean; sessionId?: string; retirement?: Promise<void>; handoff?: Promise<void> }
type Source = { slot: Slot; origin: UserRaycastCommandLaunchOrigin; crossExtension: boolean; current: () => boolean; signal: AbortSignal }
type SavedOpen = { owner: UserRaycastOwner; install: UserRaycastInstall; saved: UserRaycastSavedMenu; fresh?: true; refresh?: { started?: () => void }; signal?: AbortSignal; commit?: () => void; abort?: () => void; resolve: () => void; reject: (error: unknown) => void }

/** Desktop command ownership only; UserRaycastManager remains the sole approved child engine. */
export class UserRaycastCommandOwner {
  private readonly slots = new Set<Slot>()
  private readonly transactions = new Set<Transaction>()
  private readonly savedOpens: SavedOpen[] = []
  private pumpingMenus = false
  private transition: Transaction | undefined
  private closing: Promise<void> | undefined
  private preferencesOpening = false
  private readonly options: Readonly<{
    install: UserRaycastInstall
    createManager: (command: UserRaycastCommandContext, callbacks: Callbacks, install: UserRaycastInstall) => UserRaycastManager
    resolveInstall?: (namespace: Readonly<{ extensionName: string; ownerOrAuthorName: string }>) => UserRaycastInstall | undefined
    approveLaunch?: (owner: UserRaycastOwner, approval: UserRaycastCommandLaunchApproval, isCurrent: () => boolean, signal: AbortSignal) => Promise<boolean>
    isOwnerCurrent: (owner: UserRaycastOwner) => boolean
    foregroundOwner?: (owner: UserRaycastOwner, isCurrent?: () => boolean, signal?: AbortSignal) => Promise<UserRaycastOwner>
    openPreferences?: (owner: UserRaycastOwner, install: UserRaycastInstall, origin: UserRaycastCommandLaunchOrigin, isCurrent: () => boolean, signal: AbortSignal) => Promise<void>
    closeMainWindow?: UserRaycastWindowCloseProvider
    onMessage: (owner: UserRaycastOwner, message: UserRaycastMessage, command: UserRaycastCommandContext) => void
    onError?: (owner: UserRaycastOwner, error: Error, command: UserRaycastCommandContext) => void
    onMenuRun?: (command: UserRaycastMenuCommand) => ((error?: unknown) => void) | undefined
    onNoViewRun?: (command: UserRaycastCommandRun) => ((error?: unknown) => void) | undefined
    onRetire?: (owner: UserRaycastOwner, sessionId: string | undefined, command: UserRaycastCommandContext, released?: Promise<void>) => void | Promise<void>
  }>
  constructor(options: UserRaycastCommandOwner['options']) { this.options = options }
  get childPid(): number | undefined { return [...this.slots].map(slot => slot.manager.childPid).find(pid => pid !== undefined) }
  get liveCommandCount(): number { return this.slots.size }
  get busy(): boolean { return this.slots.size > 0 || this.transactions.size > 0 || this.savedOpens.length > 0 || this.closing !== undefined }
  get menuActive(): boolean { return [...this.slots].some(slot => slot.context.mode === 'menu-bar' && !slot.retirement) }
  menuIcon(): Buffer {
    const slot = [...this.slots].find(slot => slot.context.mode === 'menu-bar' && !slot.retirement)
    if (!slot) throw new Error('Menu is not active')
    return slot.manager.menuIcon()
  }
  async start(owner: UserRaycastOwner, input?: UserRaycastLaunchInput, expectedDigest?: string): Promise<void> {
    const install = this.options.install
    return this.launch(owner, { install, command: install.prepareCommandLaunch(undefined, input, expectedDigest) })
  }
  /** Explicit launcher activation does not change the management installation or its primary command. */
  async startInstalledCommand(owner: UserRaycastOwner, install: UserRaycastInstall, commandName: string, input: UserRaycastLaunchInput | undefined, expectedDigest: string, fromSearchFallback = false): Promise<void> {
    const current = () => !this.closing && this.options.isOwnerCurrent(owner)
    if (!current()) throw new UserRaycastCommandLaunchError('cancelled')
    const command = install.prepareCommandLaunch(commandName, input, expectedDigest)
    if (!current()) throw new UserRaycastCommandLaunchError('cancelled')
    if (command.candidate.mode !== 'menu-bar') return this.launch(owner, { install, command, fromSearchFallback })
    if (fromSearchFallback) throw new UserRaycastCommandLaunchError('invalid-input')
    if (this.savedOpens.length >= 64 || [...this.slots].some(slot => slot.cleanupFailed)) throw new UserRaycastCommandLaunchError('busy')
    const active = [...this.slots].find(slot => !slot.retirement && slot.context.mode === 'menu-bar' && slot.install.sameInstallation(install)
      && slot.command.candidate.command === commandName && slot.command.candidate.digest === expectedDigest && JSON.stringify(slot.context.menu?.launch) === JSON.stringify(command.launch))
    if (active?.starting) return active.starting
    return this.queueSavedMenu(owner, install, command, undefined, () => { if (!current()) throw new UserRaycastCommandLaunchError('cancelled') }, undefined, true)
  }
  private savedCommand(install: UserRaycastInstall, saved: UserRaycastSavedMenu): UserRaycastPreparedCommand {
    const active = install.menuRecords().find(entry => entry.command === saved.command && entry.digest === saved.digest)
    if (!active || JSON.stringify(active.launch) !== JSON.stringify(saved.launch)) throw new Error('Saved menu activation changed')
    const command = install.prepareCommandLaunch(active.command, active.launch, active.digest)
    if (command.candidate.mode !== 'menu-bar') throw new Error('Saved menu command changed')
    return command
  }
  async startSavedMenu(owner: UserRaycastOwner, install: UserRaycastInstall, saved: UserRaycastSavedMenu, signal?: AbortSignal, commit?: () => void): Promise<void> {
    if (signal?.aborted || this.closing) throw new UserRaycastCommandLaunchError('cancelled')
    if ([...this.slots].some(slot => slot.cleanupFailed)) throw new UserRaycastCommandLaunchError('busy')
    const command = this.savedCommand(install, saved)
    const active = [...this.slots].find(slot => !slot.retirement && slot.context.mode === 'menu-bar' && slot.install.sameInstallation(install)
      && slot.command.candidate.command === command.candidate.command && slot.command.candidate.digest === command.candidate.digest && JSON.stringify(slot.context.menu?.launch) === JSON.stringify(command.launch))
    if (active?.starting) { commit?.(); return active.starting }
    return this.queueSavedMenu(owner, install, command, signal, commit)
  }
  /** Scheduled work shares the explicit-open lane, but waits behind every explicit request and live command. */
  async refreshSavedMenu(owner: UserRaycastOwner, install: UserRaycastInstall, saved: UserRaycastSavedMenu, signal?: AbortSignal, started?: () => void): Promise<void> {
    if (signal?.aborted || this.closing) throw new UserRaycastCommandLaunchError('cancelled')
    if ([...this.slots].some(slot => slot.cleanupFailed)) throw new UserRaycastCommandLaunchError('busy')
    const command = this.savedCommand(install, saved)
    if (command.candidate.extensionId === 'color-picker') throw new UserRaycastCommandLaunchError('not-permitted')
    return this.queueSavedMenu(owner, install, command, signal, undefined, started ? { started } : {})
  }
  /** Automatic no-view work uses the existing command runtime and awaits complete retirement. */
  async refreshNoViewCommand(owner: UserRaycastOwner, install: UserRaycastInstall, saved: UserRaycastNoViewRefresh, signal?: AbortSignal, started?: () => void): Promise<void> {
    if (owner.webContentsId !== -1) throw new UserRaycastCommandLaunchError('not-permitted')
    if (signal?.aborted || this.busy) throw new UserRaycastCommandLaunchError('cancelled')
    const actual = install.noViewRefresh(saved.command, saved.digest).record
    if (!actual?.enabled || !actual.launch || actual.revision !== saved.revision || JSON.stringify(actual.launch) !== JSON.stringify(saved.launch)) throw new UserRaycastCommandLaunchError('cancelled')
    return this.runNoViewRefresh(owner, install, { command: actual.command, digest: actual.digest, launch: actual.launch }, signal, started)
  }
  /** Explicit one-shot requests keep their captured choice; they cannot loosen scheduled opt-in. */
  async refreshNoViewCommandOnce(owner: UserRaycastOwner, install: UserRaycastInstall, target: UserRaycastNoViewRefreshTarget, signal?: AbortSignal, started?: () => void): Promise<void> {
    if (owner.webContentsId !== -1) throw new UserRaycastCommandLaunchError('not-permitted')
    if (signal?.aborted || this.busy) throw new UserRaycastCommandLaunchError('cancelled')
    const actual = install.prepareNoViewRefreshNow(target.command, target.digest)
    if (actual.revision !== target.revision || actual.interval !== target.interval || JSON.stringify(actual.launch) !== JSON.stringify(target.launch)) throw new UserRaycastCommandLaunchError('cancelled')
    return this.runNoViewRefresh(owner, install, actual, signal, started)
  }
  private runNoViewRefresh(owner: UserRaycastOwner, install: UserRaycastInstall, target: Pick<UserRaycastNoViewRefreshTarget, 'command' | 'digest' | 'launch'>, signal?: AbortSignal, started?: () => void): Promise<void> {
    const command = install.prepareCommandLaunch(target.command, { ...target.launch, launchType: 'background' }, target.digest)
    if (command.candidate.mode !== 'no-view' || command.interval === undefined) throw new UserRaycastCommandLaunchError('not-permitted')
    return this.launch(owner, { install, command, refresh: { ...(signal ? { signal } : {}), ...(started ? { started } : {}) } })
  }
  private queueSavedMenu(owner: UserRaycastOwner, install: UserRaycastInstall, command: UserRaycastPreparedCommand, signal?: AbortSignal, commit?: () => void, refresh?: SavedOpen['refresh'], fresh = false): Promise<void> {
    if (this.savedOpens.length >= 64) throw new UserRaycastCommandLaunchError('busy')
    if (refresh && this.savedOpens.some(entry => entry.refresh && entry.install.sameInstallation(install) && entry.saved.command === command.candidate.command && entry.saved.digest === command.candidate.digest)) throw new UserRaycastCommandLaunchError('busy')
    const captured = Object.freeze({ command: command.candidate.command, digest: command.candidate.digest, launch: command.launch })
    return new Promise<void>((resolve, reject) => {
      const opening: SavedOpen = { owner: Object.freeze({ ...owner }), install, saved: captured, ...(fresh ? { fresh: true } : {}), ...(signal ? { signal } : {}), ...(commit ? { commit } : {}), ...(refresh ? { refresh } : {}), resolve, reject }
      opening.abort = () => {
        const index = this.savedOpens.indexOf(opening)
        if (index < 0) return
        this.savedOpens.splice(index, 1); signal?.removeEventListener('abort', opening.abort!)
        reject(new UserRaycastCommandLaunchError('cancelled')); this.pumpSavedMenus()
      }
      this.savedOpens.push(opening); signal?.addEventListener('abort', opening.abort, { once: true })
      if (signal?.aborted) opening.abort(); else this.pumpSavedMenus()
    })
  }
  private cancelSavedMenus(error: Error): void {
    for (const opening of this.savedOpens.splice(0)) { if (opening.abort) opening.signal?.removeEventListener('abort', opening.abort); opening.reject(error) }
  }
  private pumpSavedMenus(): void {
    if (this.pumpingMenus || this.closing) return
    if ([...this.slots].some(slot => slot.cleanupFailed)) { this.cancelSavedMenus(new UserRaycastCommandLaunchError('busy')); return }
    if (this.transition || [...this.slots].some(slot => slot.lane === 'transient')) return
    const explicit = this.savedOpens.findIndex(entry => !entry.refresh)
    if (explicit < 0 && this.slots.size) return
    const opening = this.savedOpens.splice(explicit < 0 ? 0 : explicit, 1)[0]
    if (!opening) return
    this.pumpingMenus = true
    if (opening.abort) opening.signal?.removeEventListener('abort', opening.abort)
    try {
      if (opening.signal?.aborted) throw new UserRaycastCommandLaunchError('cancelled')
      let command: UserRaycastPreparedCommand
      if (opening.fresh) {
        opening.commit?.()
        if (opening.signal?.aborted) throw new UserRaycastCommandLaunchError('cancelled')
        opening.install.activateMenu(opening.saved.command, opening.saved.launch, opening.saved.digest)
        command = this.savedCommand(opening.install, opening.saved)
      } else {
        command = this.savedCommand(opening.install, opening.saved)
        opening.commit?.()
      }
      if (opening.signal?.aborted) throw new UserRaycastCommandLaunchError('cancelled')
      if (opening.refresh) command = opening.install.prepareCommandLaunch(command.candidate.command, { ...command.launch, launchType: 'background' }, command.candidate.digest)
      void this.launch(opening.owner, { install: opening.install, command, savedLaunch: opening.saved.launch,
        ...(opening.refresh ? { refresh: { ...opening.refresh, ...(opening.signal ? { signal: opening.signal } : {}) } } : {}) }, undefined, true).then(opening.resolve, opening.reject).finally(() => this.pumpSavedMenus())
    } catch (error) { opening.reject(error) }
    finally { this.pumpingMenus = false }
    // Invalid or cancelled entries must not strand a healthy following request.
    if (!this.transition && ![...this.slots].some(slot => slot.lane === 'transient')) this.pumpSavedMenus()
  }
  send(owner: UserRaycastOwner, event: UserRaycastEvent): void | Promise<void> {
    const slot = [...this.slots].find(slot => !slot.retirement && slot.owner.webContentsId === owner.webContentsId && slot.sessionId === event.sessionId)
    if (!slot || !event.sessionId) throw new Error('Extension owner is stale')
    return slot.manager.send(owner, event)
  }
  setMenuTracking(owner: UserRaycastOwner, sessionId: string, open: boolean): void {
    const slot = [...this.slots].find(slot => !slot.retirement && slot.context.mode === 'menu-bar' && slot.owner.webContentsId === owner.webContentsId && slot.sessionId === sessionId)
    slot?.manager.setMenuTracking(owner, sessionId, open)
  }
  private async windowFromSource(slot: Slot, ...[owner, value, request, current, signal, applyCloseOptions]: Parameters<UserRaycastWindowCloseProvider>): Promise<void> {
    const origin = Object.freeze({ ...value }), close = this.options.closeMainWindow
    const sourceCurrent = (): boolean => {
      if (!this.slots.has(slot) || slot.retirement || this.closing || slot.transaction.controller.signal.aborted || signal.aborted || !current()
        || !Number.isSafeInteger(owner.webContentsId) || owner.webContentsId <= 0 || owner.webContentsId !== slot.owner.webContentsId
        || slot.lane !== 'foreground' || slot.context.scheduled || slot.context.mode === 'menu-bar' || slot.context.launchType !== 'userInitiated'
        || origin.extensionId !== slot.command.candidate.extensionId || origin.command !== slot.command.candidate.command || origin.digest !== slot.command.candidate.digest
        || origin.mode !== slot.context.mode || origin.launchType !== slot.context.launchType || slot.sessionId !== undefined && origin.sessionId !== slot.sessionId
        || !this.options.isOwnerCurrent(owner)) return false
      const status = slot.install.status()
      return status.installed && status.enabled && status.digest === origin.digest
    }
    if (!close || !isUserRaycastWindowCloseRequest(request) || !sourceCurrent()) throw Error('Window close caller is unavailable or no longer current')
    slot.sessionId ??= origin.sessionId
    const options = Object.freeze({ ...request }), cancelled = Promise.withResolvers<never>()
    const abort = () => cancelled.reject(Error('Window close caller is no longer current'))
    signal.addEventListener('abort', abort, { once: true })
    try {
      if (!sourceCurrent()) throw Error('Window close caller is no longer current')
      await Promise.race([close(owner, origin, options, sourceCurrent, signal, async () => {
        if (!sourceCurrent()) throw Error('Window close caller is no longer current')
        await applyCloseOptions()
        if (!sourceCurrent()) throw Error('Window close caller is no longer current')
      }), cancelled.promise])
      if (!sourceCurrent()) throw Error('Window close caller is no longer current')
    } finally { signal.removeEventListener('abort', abort) }
  }
  private async internalLinkFromSource(slot: Slot, ...[owner, origin, request, current, signal]: Parameters<UserRaycastInternalOpenProvider>): Promise<void> {
    const live = (): boolean => {
      if (!this.slots.has(slot) || slot.retirement || this.closing || slot.transaction.controller.signal.aborted || signal.aborted || !current()
        || owner.webContentsId !== slot.owner.webContentsId || origin.extensionId !== slot.command.candidate.extensionId || origin.command !== slot.command.candidate.command
        || origin.digest !== slot.command.candidate.digest || origin.mode !== slot.context.mode || origin.launchType !== slot.context.launchType
        || slot.sessionId !== undefined && origin.sessionId !== slot.sessionId || slot.context.mode !== 'menu-bar' && (!this.options.isOwnerCurrent(owner) || slot.context.launchType !== 'userInitiated')) return false
      const status = slot.install.status()
      return status.installed && status.enabled && status.digest === origin.digest
    }
    if (!isUserRaycastInternalOpenRequest(request) || !live()) throw new UserRaycastCommandLaunchError('cancelled')
    slot.sessionId ??= origin.sessionId
    const intent = parseUserRaycastInternalLink(request.url)
    if (intent) {
      try { await this.fromSource(slot, owner, origin, intent, live, signal); return }
      catch (error) { if (!(error instanceof UserRaycastCommandLaunchError) || error.code !== 'not-installed') throw error }
    }
    // Unknown routes and absent commands reopen only our own palette. Denied,
    // disabled, changed or failed launches never become a successful fallback.
    if (!live()) throw new UserRaycastCommandLaunchError('cancelled')
    const show = this.options.foregroundOwner
    if (!show) throw new UserRaycastCommandLaunchError('unavailable')
    const cancelled = Promise.withResolvers<never>(), abort = () => cancelled.reject(new UserRaycastCommandLaunchError('cancelled'))
    signal.addEventListener('abort', abort, { once: true })
    try {
      if (!live()) throw new UserRaycastCommandLaunchError('cancelled')
      const destination = await Promise.race([show(owner, live, signal), cancelled.promise])
      if (!live() || !this.options.isOwnerCurrent(destination)) throw new UserRaycastCommandLaunchError('cancelled')
    } finally { signal.removeEventListener('abort', abort) }
  }
  private async preferencesFromSource(slot: Slot, owner: UserRaycastOwner, value: UserRaycastCommandLaunchOrigin, current: () => boolean, signal: AbortSignal): Promise<void> {
    const origin = Object.freeze({ ...value })
    const sourceCurrent = (): boolean => {
      if (!this.slots.has(slot) || slot.retirement || this.closing || slot.transaction.controller.signal.aborted || signal.aborted || !current()
        || owner.webContentsId !== slot.owner.webContentsId || origin.extensionId !== slot.command.candidate.extensionId || origin.command !== slot.command.candidate.command
        || origin.digest !== slot.command.candidate.digest || origin.mode !== slot.context.mode || origin.launchType !== slot.context.launchType
        || slot.sessionId !== undefined && origin.sessionId !== slot.sessionId || slot.context.mode !== 'menu-bar' && !this.options.isOwnerCurrent(owner)) return false
      const status = slot.install.status()
      return status.installed && status.enabled && status.digest === origin.digest
    }
    if (!sourceCurrent()) throw Error('Extension preference caller is no longer current')
    slot.sessionId ??= origin.sessionId
    const open = this.options.openPreferences
    if (!open) throw Error('Extension preferences are unavailable')
    if (this.preferencesOpening) throw Error('Extension preferences are already opening or busy')
    this.preferencesOpening = true
    const cancelled = Promise.withResolvers<never>(), abort = () => cancelled.reject(Error('Extension preference caller is no longer current'))
    signal.addEventListener('abort', abort, { once: true })
    try {
      if (signal.aborted) throw Error('Extension preference caller is no longer current')
      const destination = await Promise.race([this.options.foregroundOwner ? this.options.foregroundOwner(owner, sourceCurrent, signal) : owner, cancelled.promise])
      const live = (): boolean => sourceCurrent() && this.options.isOwnerCurrent(destination)
      if (!live()) throw Error('Extension preference caller is no longer current')
      await Promise.race([open(destination, slot.install, origin, live, signal), cancelled.promise])
      if (!live()) throw Error('Extension preference caller is no longer current')
    } finally { signal.removeEventListener('abort', abort); this.preferencesOpening = false }
  }
  private async fromSource(slot: Slot, owner: UserRaycastOwner, origin: UserRaycastCommandLaunchOrigin, request: UserRaycastCommandLaunch, current: () => boolean, signal: AbortSignal): Promise<void> {
    if (!this.slots.has(slot) || slot.retirement || signal.aborted || !current() || owner.webContentsId !== slot.owner.webContentsId
      || origin.extensionId !== slot.command.candidate.extensionId || origin.command !== slot.command.candidate.command || origin.digest !== slot.command.candidate.digest
      || origin.mode !== slot.context.mode || origin.launchType !== slot.context.launchType || slot.sessionId !== undefined && origin.sessionId !== slot.sessionId) throw new UserRaycastCommandLaunchError('cancelled')
    slot.sessionId ??= origin.sessionId
    const crossExtension = request.extensionName !== undefined && (request.extensionName !== origin.extensionId || request.ownerOrAuthorName !== slot.command.ownerOrAuthorName)
    const install = crossExtension && typeof request.ownerOrAuthorName === 'string'
      ? this.options.resolveInstall?.(Object.freeze({ extensionName: request.extensionName!, ownerOrAuthorName: request.ownerOrAuthorName }))
      : slot.install
    if (!install) throw new UserRaycastCommandLaunchError('not-installed')
    const prepared = install.prepareCommandLaunch(request.name, { launchType: request.type,
      ...(request.arguments === undefined ? {} : { arguments: request.arguments }), ...(request.context === undefined ? {} : { launchContext: request.context }),
      ...(request.fallbackText === undefined ? {} : { fallbackText: request.fallbackText }),
    }, crossExtension ? undefined : origin.digest)
    if (crossExtension && (prepared.candidate.extensionId !== request.extensionName || prepared.ownerOrAuthorName !== request.ownerOrAuthorName)) throw new UserRaycastCommandLaunchError('not-installed')
    const destination = prepared.candidate.mode === undefined && this.options.foregroundOwner ? await this.options.foregroundOwner(owner, current, signal) : owner
    if (!this.slots.has(slot) || slot.retirement || signal.aborted || !current()) throw new UserRaycastCommandLaunchError('cancelled')
    const pending = this.launch(destination, { install, command: prepared }, { slot, origin, crossExtension, current, signal })
    if (this.lane(prepared) === slot.lane) slot.handoff = pending
    return pending
  }
  private lane(command: UserRaycastPreparedCommand): Lane { return command.candidate.mode === 'menu-bar' || command.candidate.mode === 'no-view' && command.launch.launchType === 'background' ? 'transient' : 'foreground' }
  private async launch(owner: UserRaycastOwner, target: Target, source?: Source, restored = false): Promise<void> {
    const { install } = target
    let prepared = target.command
    const headless = target.refresh !== undefined && prepared.candidate.mode === 'no-view' && prepared.launch.launchType === 'background'
    const lane = headless ? 'foreground' : this.lane(prepared), transitioning = this.transition?.slot
    const preemptsAutomatic = !headless && !source && lane === 'foreground' && transitioning?.context.scheduled === true && transitioning.context.mode === 'no-view'
    if (this.closing || [...this.slots].some(slot => slot.cleanupFailed) || this.transition && (!source || this.transition.slot !== source.slot) && !preemptsAutomatic || this.transactions.size >= 8) throw new UserRaycastCommandLaunchError('busy')
    const previous = [...this.slots].find(slot => slot.lane === lane), replacesSource = previous !== undefined && previous === source?.slot
    if (lane === 'transient' && previous && !replacesSource) throw new UserRaycastCommandLaunchError('busy')
    if (!headless && !this.options.isOwnerCurrent(owner) && prepared.candidate.mode !== 'menu-bar') throw new UserRaycastCommandLaunchError('cancelled')
    if (source && (source.signal.aborted || !source.current())) throw new UserRaycastCommandLaunchError('cancelled')
    const transaction: Transaction = { owner: Object.freeze({ ...owner }), controller: new AbortController() }
    this.transactions.add(transaction); this.transition = transaction
    const cancel = () => { transaction.controller.abort(); if (transaction.slot) { transaction.slot.failure ??= new UserRaycastCommandLaunchError('cancelled'); void this.retire(transaction.slot).catch(error => this.options.onError?.(owner, error, transaction.slot!.context)) } }
    if (source) source.signal.addEventListener('abort', cancel, { once: true })
    target.refresh?.signal?.addEventListener('abort', cancel, { once: true })
    let slot: Slot | undefined, errorForwarded = false, committed = false
    const current = () => !target.refresh?.signal?.aborted && !transaction.controller.signal.aborted && !this.closing && (headless || prepared.candidate.mode === 'menu-bar' || this.options.isOwnerCurrent(owner))
    try {
      if (source?.crossExtension) {
        const approve = this.options.approveLaunch
        if (!approve) throw new UserRaycastCommandLaunchError('not-permitted')
        const approval = Object.freeze({
          source: Object.freeze({ extensionId: source.origin.extensionId, command: source.origin.command, digest: source.origin.digest, sessionId: source.origin.sessionId, ...(source.slot.command.ownerOrAuthorName === undefined ? {} : { ownerOrAuthorName: source.slot.command.ownerOrAuthorName }) }),
          target: Object.freeze({ extensionId: prepared.candidate.extensionId, command: prepared.candidate.command, digest: prepared.candidate.digest, title: prepared.info.title, ...(prepared.ownerOrAuthorName === undefined ? {} : { ownerOrAuthorName: prepared.ownerOrAuthorName }), mode: prepared.candidate.mode ?? 'view', launchType: prepared.launch.launchType }),
        })
        const approvalCurrent = () => current() && !source.signal.aborted && source.current() && this.slots.has(source.slot) && !source.slot.retirement
        const aborted = Promise.withResolvers<boolean>(), abort = () => aborted.reject(new UserRaycastCommandLaunchError('cancelled'))
        transaction.controller.signal.addEventListener('abort', abort, { once: true })
        try {
          if (!approvalCurrent()) throw new UserRaycastCommandLaunchError('cancelled')
          const allowed = await Promise.race([Promise.resolve().then(() => {
            if (!approvalCurrent()) throw new UserRaycastCommandLaunchError('cancelled')
            return approve(owner, approval, approvalCurrent, transaction.controller.signal)
          }), aborted.promise])
          if (!approvalCurrent()) throw new UserRaycastCommandLaunchError('cancelled')
          if (allowed !== true) throw new UserRaycastCommandLaunchError('not-permitted')
        } finally { transaction.controller.signal.removeEventListener('abort', abort) }
        prepared = install.prepareCommandLaunch(prepared.candidate.command, prepared.launch, prepared.candidate.digest)
      }
      if (source && (source.signal.aborted || !source.current())) throw new UserRaycastCommandLaunchError('cancelled')
      committed = true
      // A validated same-lane handoff commits before retiring its caller; external owner teardown still cancels it.
      if (source && replacesSource) source.signal.removeEventListener('abort', cancel)
      if (previous) {
        if (previous.context.scheduled && previous.context.mode === 'no-view') {
          previous.failure ??= new UserRaycastCommandLaunchError('cancelled')
          previous.transaction.controller.abort()
        }
        await this.retire(previous)
      }
      if (!current() || this.slots.size >= 2) throw new UserRaycastCommandLaunchError(current() ? 'busy' : 'cancelled')
      const savedMenu = !source && prepared.candidate.mode === 'menu-bar'
      if (savedMenu && !restored) install.activateMenu(prepared.candidate.command, prepared.launch, prepared.candidate.digest)
      const context: UserRaycastCommandContext = Object.freeze({ mode: prepared.candidate.mode ?? 'view', launchType: prepared.launch.launchType,
        ...(target.refresh ? { scheduled: true } : {}),
        ...(prepared.candidate.mode === 'menu-bar' ? { menu: Object.freeze({ install, command: prepared.candidate.command, digest: prepared.candidate.digest, launch: target.savedLaunch ?? prepared.launch }) } : {}) })
      const manager = this.options.createManager(context, {
        ...(savedMenu && prepared.candidate.extensionId !== 'color-picker' ? { onMenuIdle: (actual: UserRaycastOwner, sessionId: string) => {
          if (!slot || !this.slots.has(slot) || slot.retirement || actual.webContentsId !== slot.owner.webContentsId || sessionId !== slot.sessionId) return
          void this.retire(slot, true).catch(error => this.options.onError?.(actual, error, context))
        } } : {}),
        onSession: (actual, sessionId) => {
          if (!slot || slot.retirement || !current() || actual.webContentsId !== slot.owner.webContentsId) return
          slot.sessionId = sessionId
          if (lane === 'foreground' && !headless) this.options.onMessage(actual, { type: 'launching', extensionId: prepared.candidate.extensionId, sessionId, revision: 0, launch: prepared.info, mode: context.mode }, context)
        },
        openInternalLink: (...args) => this.internalLinkFromSource(slot!, ...args),
        launchCommand: (actual, origin, request, live, signal) => this.fromSource(slot!, actual, origin, request, live, signal),
        openPreferences: (actual, origin, live, signal) => this.preferencesFromSource(slot!, actual, origin, live, signal),
        closeMainWindow: (...args) => this.windowFromSource(slot!, ...args),
        onMessage: (actual, message) => {
          if (!slot || !this.slots.has(slot) || slot.retirement || actual.webContentsId !== slot.owner.webContentsId) return
          slot.sessionId ??= message.sessionId
          if (message.sessionId !== slot.sessionId || message.extensionId !== prepared.candidate.extensionId) return
          if (message.type === 'ready' && this.transition === transaction) this.transition = undefined
          if (message.type === 'error') { errorForwarded = true; slot.failure ??= new Error(message.message ?? 'Extension menu refresh failed') }
          if (context.mode === 'no-view' && message.type === 'outcome' && message.eventId === 'run') {
            if (message.succeeded === true) slot.runSucceeded = true
            if (message.succeeded === false) { slot.runSucceeded = false; slot.failure ??= new Error('The background refresh failed.') }
          }
          if (lane === 'foreground' && !headless || context.mode === 'menu-bar' || message.type === 'metadata') this.options.onMessage(actual, message, context)
          if (savedMenu && this.slots.has(slot) && !slot.retirement && (message.type === 'ready' || message.type === 'patch')) {
            const button = userRaycastMenuButton(message.root)
            if (button !== undefined && JSON.stringify(button) !== JSON.stringify(slot.savedButton)) {
              install.updateMenuButton(prepared.candidate.extensionId, prepared.candidate.command, prepared.candidate.digest, context.menu!.launch, message.root)
              slot.savedButton = button
            }
          }
          if (message.type === 'error' || message.type === 'retired' || message.type === 'outcome' && message.eventId === 'run' && !message.feedbackPending) void this.retire(slot).catch(error => this.options.onError?.(actual, error, context))
        },
        onError: (actual, error) => { if (slot) slot.failure ??= error; this.options.onError?.(actual, error, context) },
      }, install)
      slot = { owner: transaction.owner, lane, install, command: prepared, context, manager, transaction }
      if (target.refresh) { slot.completion = Promise.withResolvers<void>(); void slot.completion.promise.catch(() => {}) }
      transaction.slot = slot; this.slots.add(slot)
      if (!current()) throw new UserRaycastCommandLaunchError('cancelled')
      target.refresh?.started?.()
      if (savedMenu && !target.refresh) { const finish = this.options.onMenuRun?.(context.menu!); if (finish) slot.finishRun = finish }
      // Use Search Text is a single invocation. It cannot replace saved refresh inputs or opt in.
      if (!target.fromSearchFallback && context.mode === 'no-view' && prepared.launch.launchType === 'userInitiated' && prepared.interval !== undefined) {
        try {
          const finish = this.options.onNoViewRun?.({ install, command: prepared.candidate.command, digest: prepared.candidate.digest, launch: prepared.launch })
          if (finish) slot.finishRun = finish
        } catch { this.options.onError?.(owner, new Error('Background refresh history could not be saved.'), context) }
      }
      try { slot.starting = manager.start(transaction.owner, prepared.launch, prepared.candidate.digest, prepared.candidate.command); await slot.starting }
      catch (error) { if (slot.handoff) await slot.handoff; else throw error }
      if (!current() && !slot.handoff) throw new UserRaycastCommandLaunchError('cancelled')
    } catch (error) {
      target.refresh?.signal?.removeEventListener('abort', cancel)
      if (slot && error instanceof Error) slot.failure ??= error
      if (slot) await this.retire(slot)
      if (committed && lane === 'foreground' && !headless && !slot?.handoff && !errorForwarded && current()) this.options.onMessage(owner, { type: 'error', extensionId: prepared.candidate.extensionId, sessionId: slot?.sessionId ?? previous?.sessionId ?? '', revision: 0, message: 'The target command could not be started.' }, slot?.context ?? { mode: prepared.candidate.mode ?? 'view', launchType: prepared.launch.launchType })
      throw headless && slot?.failure instanceof UserRaycastCommandLaunchError ? slot.failure : error
    } finally {
      if (source) source.signal.removeEventListener('abort', cancel)
      this.transactions.delete(transaction); if (this.transition === transaction) this.transition = undefined
      this.pumpSavedMenus()
    }
    if (slot?.completion) {
      try { await slot.completion.promise } finally { target.refresh?.signal?.removeEventListener('abort', cancel) }
    } else target.refresh?.signal?.removeEventListener('abort', cancel)
  }
  private retire(slot: Slot, idle = false): Promise<void> {
    if (slot.retirement) return slot.retirement
    const released = idle ? Promise.withResolvers<void>() : undefined
    if (released) void released.promise.catch(() => { /* A native reopen may never arrive; preserve failed cleanup custody. */ })
    const pending = Promise.allSettled([slot.manager.close(), Promise.resolve().then(() => this.options.onRetire?.(slot.owner, slot.sessionId, slot.context, released?.promise))]).then(results => {
      const failed = results.find(result => result.status === 'rejected')
      if (failed?.status === 'rejected') throw failed.reason
      this.slots.delete(slot)
      released?.resolve()
      try {
        let outcome = slot.failure
        if (slot.context.mode === 'no-view') {
          if (slot.runSucceeded === true) outcome = undefined
          else if (slot.runSucceeded === false) outcome ??= new Error('The background refresh failed.')
          else outcome ??= new UserRaycastCommandLaunchError('cancelled')
        }
        slot.finishRun?.(outcome)
      } catch (error) { this.options.onError?.(slot.owner, error instanceof Error ? error : new Error('Command refresh history could not be saved'), slot.context) }
      if (slot.failure) slot.completion?.reject(slot.failure); else slot.completion?.resolve()
      this.pumpSavedMenus()
    })
    slot.retirement = pending
    void pending.catch(error => { released?.reject(error); slot.completion?.reject(error); slot.cleanupFailed = true; if (slot.retirement === pending) delete slot.retirement; this.pumpSavedMenus() })
    return pending
  }
  async closeOwner(owner: UserRaycastOwner): Promise<void> {
    for (let index = this.savedOpens.length - 1; index >= 0; index--) {
      const opening = this.savedOpens[index]!
      if (opening.owner.webContentsId !== owner.webContentsId) continue
      this.savedOpens.splice(index, 1)
      if (opening.abort) opening.signal?.removeEventListener('abort', opening.abort)
      opening.reject(new UserRaycastCommandLaunchError('cancelled'))
    }
    for (const transaction of this.transactions) if (transaction.owner.webContentsId === owner.webContentsId && transaction.slot?.context.mode !== 'menu-bar') transaction.controller.abort()
    const results = await Promise.allSettled([...this.slots].filter(slot => slot.owner.webContentsId === owner.webContentsId && slot.context.mode !== 'menu-bar').map(slot => this.retire(slot)))
    if (results.some(result => result.status === 'rejected')) throw new Error('Command teardown could not be completed')
  }
  async close(): Promise<void> {
    if (this.closing) return this.closing
    this.cancelSavedMenus(new UserRaycastCommandLaunchError('cancelled'))
    for (const transaction of this.transactions) transaction.controller.abort()
    for (const slot of this.slots) slot.failure ??= new UserRaycastCommandLaunchError('cancelled')
    this.closing = (async () => {
      const results = await Promise.allSettled([...this.slots].map(slot => this.retire(slot)))
      if (results.some(result => result.status === 'rejected')) throw new Error('Command teardown could not be completed')
    })()
    try { await this.closing } finally { this.closing = undefined }
  }
}
