import { UserRaycastInstallCatalog } from './user-raycast-catalog.ts'
import { isUserRaycastApplication, isUserRaycastMutation, snapshotUserRaycastSelection, type UserRaycastInstallation, type UserRaycastMutation, type UserRaycastSelection, type UserRaycastStatus } from './user-raycast-contract.ts'
import { redactUserRaycastPreferences, snapshotUserRaycastPreferencePick, snapshotUserRaycastPreferencePicked, snapshotUserRaycastPreferenceRequest, snapshotUserRaycastPreferenceUpdate, type UserRaycastPreferencePick, type UserRaycastPreferencePicked, type UserRaycastPreferenceRequest, type UserRaycastPreferenceUpdate, type UserRaycastPreferenceView } from './user-raycast-preference-contract.ts'
import { userRaycastPreferencePatch } from './user-raycast-preferences.ts'

/** One Desktop mutation owner over the catalog; no runtime, import or enablement on selection. */
export class UserRaycastInstallSelection {
  private changing = false
  private picking: Readonly<{ owner: number; controller: AbortController; done: Promise<void> }> | undefined
  private readonly options: Readonly<{ catalog: UserRaycastInstallCatalog; close: () => Promise<void>; blocked: () => boolean }>
  constructor(options: UserRaycastInstallSelection['options']) { this.options = options }
  get busy(): boolean { return this.changing }
  get install() { return this.options.catalog.selected().install }
  state(): UserRaycastStatus {
    const catalog = this.options.catalog, selected = catalog.selected(), { candidate: _staged, ...status } = selected.install.status()
    const installations: UserRaycastInstallation[] = catalog.entries().map(entry => {
      const inventory = entry.inventory, install = catalog.installation(entry.id)
      const current = inventory ? { digest: inventory.candidate.digest, hasPrevious: install.previousIdentity() !== undefined } : install.status()
      return Object.freeze({ id: entry.id, digest: current.digest, enabled: inventory?.enabled ?? false, installed: !!inventory, hasPrevious: current.hasPrevious,
        ...(inventory ? { extension: inventory.candidate, ...(inventory.ownerOrAuthorName === undefined ? {} : { ownerOrAuthorName: inventory.ownerOrAuthorName }) } : {}) })
    })
    const pending = catalog.pending(), base: UserRaycastStatus = { ...status, enabled: status.installed && status.enabled, selectedId: selected.id, installations: Object.freeze(installations), ...(pending ? { candidate: pending } : {}) }
    if (!status.installed) return Object.freeze(base)
    try {
      const launch = selected.install.launchInfo()
      return Object.freeze(launch?.digest === status.digest ? { ...base, launch } : base)
    } catch (error) {
      return Object.freeze({ ...base, launchError: error instanceof Error && error.message === 'This command declares unsupported argument metadata.' ? error.message : 'Command details could not be read. Review this installation.' })
    }
  }
  private async change<T>(operation: () => Promise<T>): Promise<T> {
    if (this.changing || this.options.blocked()) throw new Error('Local extensions are unavailable or busy')
    this.changing = true
    try { return await operation() } finally { this.changing = false }
  }
  private target(value: unknown, selected = false) {
    const request = snapshotUserRaycastSelection(value)
    if (!request) throw new Error('Invalid installation selection')
    const catalog = this.options.catalog, target = catalog.reviewSelection(request.id, request.digest), status = target.install.status()
    if (!status.installed && !status.hasPrevious || selected && catalog.selected().id !== request.id) throw new Error('The installed selection changed. Refresh it again.')
    return target
  }
  private current(isCurrent: () => boolean): void {
    if (this.options.blocked() || !isCurrent()) throw new Error('Installation selection is no longer current')
  }
  preferences(value: UserRaycastPreferenceRequest, isCurrent: () => boolean): UserRaycastPreferenceView {
    const request = snapshotUserRaycastPreferenceRequest(value)
    if (this.changing) throw Error('Local extensions are unavailable or busy')
    this.current(isCurrent)
    const { install } = this.target({ id: request.id, digest: request.digest }, true)
    const snapshot = install.preferences(request.command, request.digest)
    this.current(isCurrent)
    return redactUserRaycastPreferences(request.id, snapshot)
  }
  pickPreferences(value: UserRaycastPreferencePick, owner: number, isCurrent: () => boolean,
    choose: (kind: 'file' | 'directory' | 'appPicker', isCurrent: () => boolean, signal: AbortSignal) => Promise<string | null>): Promise<UserRaycastPreferencePicked> {
    const request = snapshotUserRaycastPreferencePick(value), controller = new AbortController(), done = Promise.withResolvers<void>()
    const work = this.change(async () => {
      this.current(isCurrent)
      if (!Number.isSafeInteger(owner) || owner < 0) throw Error('Invalid preference owner')
      const { install } = this.target({ id: request.id, digest: request.digest }, true)
      const before = install.preferences(request.command, request.digest), definition = before.definitions.find(field => field.name === request.name)
      if (before.revision !== request.revision) throw Error('Extension preferences changed. Reopen their settings.')
      if (!definition || !['file', 'directory', 'appPicker'].includes(definition.kind)) throw Error('This preference has no chooser')
      const pending = { owner, controller, done: done.promise }
      this.picking = pending
      const current = (): boolean => this.picking === pending && !controller.signal.aborted && !this.options.blocked() && isCurrent()
      try {
        const path = await choose(definition.kind as 'file' | 'directory' | 'appPicker', current, controller.signal)
        this.current(current)
        const target = this.target({ id: request.id, digest: request.digest }, true)
        if (target.install.preferences(request.command, request.digest).revision !== request.revision) throw Error('Extension preferences changed. Reopen their settings.')
        const result = snapshotUserRaycastPreferencePicked({ ...request, path })
        if (path !== null) {
          userRaycastPreferencePatch(before.definitions, { [request.name]: path })
          if (definition.kind === 'appPicker' && !isUserRaycastApplication({ kind: 'path', value: path })) throw Error('Choose a supported application')
        }
        return result
      } finally { if (this.picking === pending) this.picking = undefined }
    })
    void work.then(() => done.resolve(), () => done.resolve())
    return work
  }
  async closePreferences(owner?: number): Promise<void> {
    const pending = this.picking
    if (!pending || owner !== undefined && pending.owner !== owner) return
    pending.controller.abort()
    // Open dialogs have no Electron cancellation signal. Keep the reservation until they settle.
    await pending.done
  }
  updatePreferences(value: UserRaycastPreferenceUpdate, isCurrent: () => boolean): Promise<UserRaycastPreferenceView> {
    const request = snapshotUserRaycastPreferenceUpdate(value)
    return this.change(async () => {
      this.current(isCurrent)
      const { install } = this.target({ id: request.id, digest: request.digest }, true)
      const before = install.preferences(request.command, request.digest)
      if (before.revision !== request.revision) throw Error('Extension preferences changed. Reopen their settings.')
      userRaycastPreferencePatch(before.definitions, request.patch)
      await this.options.close()
      this.current(isCurrent)
      const target = this.target({ id: request.id, digest: request.digest }, true)
      return redactUserRaycastPreferences(request.id, target.install.updatePreferences(request.command, request.digest, request.revision, request.patch))
    })
  }
  select(value: UserRaycastSelection, isCurrent: () => boolean): Promise<UserRaycastStatus> {
    const request = snapshotUserRaycastSelection(value)
    if (!request) return Promise.reject(new Error('Invalid installation selection'))
    return this.change(async () => {
      this.target(request); this.current(isCurrent)
      if (this.options.catalog.selected().id === request.id) return this.state()
      await this.options.close()
      this.current(isCurrent); this.target(request)
      await this.options.catalog.select(request.id, request.digest)
      return this.state()
    })
  }
  mutate(action: UserRaycastMutation, value: UserRaycastSelection, isCurrent: () => boolean, command?: string): Promise<UserRaycastStatus> {
    const request = snapshotUserRaycastSelection(value)
    if (!request || !isUserRaycastMutation(action) || (action === 'reset-confirmations'
      ? typeof command !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(command) : command !== undefined)) return Promise.reject(new Error('Invalid installation action or selection'))
    return this.change(async () => {
      const target = this.target(request, true); this.current(isCurrent)
      if (action === 'reset-confirmations') {
        const inventory = target.install.inventory(), selected = inventory?.commands.find(entry => entry.command === command)
        if (!inventory || inventory.candidate.digest !== request.digest || !selected || selected.mode === undefined
          && !['metadata-unavailable', 'unsupported-metadata'].includes(selected.unavailableReason)) throw Error('Confirmation command changed or is unavailable')
      }
      if (action === 'recover') this.options.catalog.reviewRecovery(request.id, request.digest)
      if (action !== 'enable') await this.options.close()
      this.current(isCurrent)
      const { install } = this.target(request, true)
      if (action === 'enable') install.enable()
      else if (action === 'disable') install.disable()
      else if (action === 'remove') await this.options.catalog.remove(request.id)
      else if (action === 'reset-confirmations') install.resetConfirmationDialogs(command!, request.digest)
      else await this.options.catalog.recover(request.id, request.digest)
      return this.state()
    })
  }
}
