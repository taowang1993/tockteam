import { setImmediate } from 'node:timers/promises'
import { UserRaycastInstallCatalog } from './user-raycast-catalog.ts'
import { isUserRaycastApplication, snapshotUserRaycastMutation, snapshotUserRaycastSelection, type UserRaycastInstallation, type UserRaycastMutation, type UserRaycastSelection, type UserRaycastStatus } from './user-raycast-contract.ts'
import { redactUserRaycastPreferences, snapshotUserRaycastPreferencePick, snapshotUserRaycastPreferencePicked, snapshotUserRaycastPreferenceRequest, snapshotUserRaycastPreferenceUpdate, snapshotUserRaycastPreferencePresentation, snapshotUserRaycastPreferencePresented, type UserRaycastPreferencePick, type UserRaycastPreferencePicked, type UserRaycastPreferenceRequest, type UserRaycastPreferenceUpdate, type UserRaycastPreferenceView, type UserRaycastPreferencePresentation, type UserRaycastPreferencePresented } from './user-raycast-preference-contract.ts'
import { userRaycastPreferencePatch } from './user-raycast-preferences.ts'
import type { UserRaycastInstall } from './user-raycast-install.ts'
import type { UserRaycastInstalledInventory } from './user-raycast-install.ts'
import { snapshotLauncherCommandAliases, type LauncherCommandAlias } from './launcher-command-aliases.ts'
import { isUserRaycastCommandAliasSettings, snapshotUserRaycastCommandAliasUpdate, type UserRaycastCommandAliasUpdate } from './user-raycast-command-alias-contract.ts'
import type { createLauncherCommandAliasStore } from './launcher-command-alias-store.ts'
import type { createLauncherCommandShortcutStore } from './launcher-command-shortcut-store.ts'
import { snapshotLauncherCommandShortcuts } from './launcher-command-shortcuts.ts'
import { snapshotUserRaycastCommandShortcutSettings, snapshotUserRaycastCommandShortcutUpdate, type UserRaycastCommandShortcutSetting, type UserRaycastCommandShortcutUpdate } from './user-raycast-command-shortcut-contract.ts'
import { snapshotUserRaycastCommandShortcutRecordingStart, type UserRaycastCommandShortcutRecordingStart } from './user-raycast-command-shortcut-recording-contract.ts'
import type { createLauncherCommandVisibilityStore } from './launcher-command-visibility-store.ts'
import { isUserRaycastCommandVisibilitySettings, snapshotUserRaycastCommandVisibilityUpdate, type UserRaycastCommandVisibilityUpdate } from './user-raycast-command-visibility-contract.ts'
import type { createLauncherCommandSettingsRetirement } from './launcher-command-settings-retirement.ts'
import { snapshotUserRaycastExtensionVisibilityUpdate, type UserRaycastExtensionVisibilityUpdate } from './user-raycast-extension-visibility-contract.ts'
import type { createLauncherInstalledCommandVisibilityStore } from './launcher-installed-command-visibility-store.ts'
import { snapshotUserRaycastLauncherVisibilityUpdate, type UserRaycastLauncherVisibilityUpdate } from './user-raycast-launcher-visibility-contract.ts'
import type { createLauncherCommandFallbackStore } from './launcher-command-fallback-store.ts'
import { snapshotUserRaycastSavedTextActions, snapshotUserRaycastSavedTextActionRemoval, type UserRaycastSavedTextActionRemoval } from './user-raycast-saved-text-actions-contract.ts'
import type { createLauncherExtensionAppearanceStore } from './launcher-extension-appearance-store.ts'
import { snapshotLauncherExtensionAppearance } from './launcher-extension-appearances.ts'
import { snapshotUserRaycastExtensionAppearanceUpdate, type UserRaycastExtensionAppearanceUpdate } from './user-raycast-extension-appearance-contract.ts'

type PreferenceEditorOptions = Readonly<{ owner: number; editorId: string; isCurrent: () => boolean; signal: AbortSignal; publish: (view: UserRaycastPreferencePresentation) => void; close: (editorId: string) => void }>
type PreferenceEditor = { request?: UserRaycastPreferenceRequest; owner: number; editorId: string; close: (editorId: string) => void;
  pending?: { completion: ReturnType<typeof Promise.withResolvers<void>>; isCurrent: () => boolean; signal: AbortSignal; abort: () => void } }

/** One Desktop mutation owner over the catalog; no runtime, import or enablement on selection. */
export class UserRaycastInstallSelection {
  private changing = false
  private recordingEpoch: object = {}
  private picking: Readonly<{ owner: number; controller: AbortController; done: Promise<void> }> | undefined
  private editor: PreferenceEditor | undefined
  private readonly options: Readonly<{ catalog: UserRaycastInstallCatalog; close: (reason?: 'preferences') => Promise<void>; blocked: () => boolean;
    onIdle?: () => void; onBusy?: () => void;
    commandAliases?: ReturnType<typeof createLauncherCommandAliasStore>; commandVisibility?: ReturnType<typeof createLauncherCommandVisibilityStore>;
    commandShortcuts?: ReturnType<typeof createLauncherCommandShortcutStore>;
    retireCommandSettings?: ReturnType<typeof createLauncherCommandSettingsRetirement>; launcherVisibility?: ReturnType<typeof createLauncherInstalledCommandVisibilityStore>;
    savedTextActions?: ReturnType<typeof createLauncherCommandFallbackStore>; extensionAppearance?: ReturnType<typeof createLauncherExtensionAppearanceStore> }>
  constructor(options: UserRaycastInstallSelection['options']) { this.options = options }
  get busy(): boolean { return this.changing || this.editor?.pending !== undefined }
  get preferencesOpen(): boolean { return this.editor !== undefined }
  get install() { return this.options.catalog.selected().install }
  async state(isCurrent: () => boolean = () => true): Promise<UserRaycastStatus> {
    const current = () => { if (!isCurrent()) throw new Error('Extension state read is no longer current') }
    current()
    await setImmediate(); current()
    const catalog = this.options.catalog, selected = catalog.selected(), { candidate: _staged, ...status } = selected.install.status()
    await setImmediate(); current()
    const installations: UserRaycastInstallation[] = []
    let selectedInventory: UserRaycastInstalledInventory | undefined
    const inventories = new Map<string, UserRaycastInstalledInventory>()
    for (const entry of catalog.iterateEntries()) {
      if (entry.inventory || entry.recoveryAvailable) {
        const inventory = entry.inventory, install = catalog.installation(entry.id)
        if (inventory) inventories.set(entry.id, inventory)
        if (entry.id === selected.id) selectedInventory = inventory
        const entryStatus = inventory ? { digest: inventory.candidate.digest, hasPrevious: install.previousIdentity() !== undefined } : install.status()
        installations.push(Object.freeze({ id: entry.id, digest: entryStatus.digest, enabled: inventory?.enabled ?? false, installed: !!inventory, hasPrevious: entryStatus.hasPrevious,
          ...(inventory ? { extension: inventory.candidate, ...(inventory.ownerOrAuthorName === undefined ? {} : { ownerOrAuthorName: inventory.ownerOrAuthorName }) } : {}) }))
      }
      await setImmediate(); current()
    }
    const pending = catalog.pending(), base: UserRaycastStatus = { ...status, enabled: status.installed && status.enabled, selectedId: selected.id, installations: Object.freeze(installations), ...(pending ? { candidate: pending } : {}) }
    await setImmediate(); current()
    let result = base
    if (this.options.savedTextActions) {
      try {
        const savedTextActions = snapshotUserRaycastSavedTextActions(this.options.savedTextActions.read().map(choice => {
          const inventory = inventories.get(choice.installationId), command = inventory?.commands.find(command => command.command === choice.command)
          return { ...choice, title: command?.launch?.title ?? choice.command, extensionTitle: inventory?.candidate.title ?? 'Unavailable Extension',
            available: inventory?.enabled === true && !!command?.launch && command.mode !== 'menu-bar' }
        }))
        if (!savedTextActions) throw Error('Saved text actions are unavailable')
        result = { ...result, savedTextActions }
      } catch { result = { ...result, savedTextActionError: 'Saved text actions could not be read. Reload the extension details.' } }
    }
    if (this.options.launcherVisibility) {
      try { result = { ...result, launcherCommandsVisible: this.options.launcherVisibility.read() } }
      catch { result = { ...result, launcherVisibilityError: 'Launcher visibility could not be read. Reload the extension details.' } }
    }
    if (status.installed) {
      if (this.options.commandShortcuts) {
        try {
          const saved = snapshotLauncherCommandShortcuts(this.options.commandShortcuts.read())
          if (!saved || !selectedInventory || selectedInventory.candidate.digest !== status.digest) throw Error('Command shortcut identity changed')
          const choices = new Map(saved.filter(row => row.installationId === selected.id).map(row => [row.command, row]))
          const rows = new Map<string, UserRaycastCommandShortcutSetting>()
          for (const command of selectedInventory.commands) if (command.launch) rows.set(command.command, {
            command: command.command, title: command.launch.title, accelerator: choices.get(command.command)?.accelerator ?? '', canAssign: true,
          })
          for (const choice of choices.values()) if (!rows.has(choice.command)) rows.set(choice.command, {
            command: choice.command, title: choice.command, accelerator: choice.accelerator, canAssign: false,
          })
          const commandShortcuts = snapshotUserRaycastCommandShortcutSettings([...rows.values()])
          if (!commandShortcuts) throw Error('Command shortcuts are unavailable')
          result = { ...result, commandShortcuts }
        } catch { result = { ...result, commandShortcutError: 'Command shortcuts could not be read. Reload the extension details.' } }
      }
      if (this.options.extensionAppearance) {
        try {
          const saved = this.options.extensionAppearance.read().find(row => row.installationId === selected.id)
          const extensionAppearance = saved ? snapshotLauncherExtensionAppearance({ symbol: saved.symbol, tint: saved.tint }) : null
          if (extensionAppearance === undefined) throw Error('Extension appearance is unavailable')
          result = { ...result, extensionAppearance }
        } catch { result = { ...result, extensionAppearanceError: 'Extension icon choices could not be read. Reload the extension details.' } }
      }
      if (this.options.commandVisibility) {
        try {
          const excluded = new Set(this.options.commandVisibility.read())
          if (!selectedInventory || selectedInventory.candidate.digest !== status.digest) throw Error('Command identity changed')
          const commandVisibility = selectedInventory.commands.flatMap(command => command.launch ? [Object.freeze({
            command: command.command, title: command.launch.title,
            visible: !excluded.has(`user-raycast:${selected.id}:${command.command}`),
          })] : [])
          if (!isUserRaycastCommandVisibilitySettings(commandVisibility)) throw Error('Command visibility is unavailable')
          result = { ...result, commandVisibility: Object.freeze(commandVisibility) }
        } catch { result = { ...result, commandVisibilityError: 'Command visibility could not be read. Reload the extension details.' } }
      }
      if (this.options.commandAliases) {
        try {
          const aliases = this.readCommandAliases()
          if (!selectedInventory || selectedInventory.candidate.digest !== status.digest) throw Error('Command identity changed')
          const commandAliases = selectedInventory.commands.flatMap(command => command.launch ? [Object.freeze({
            command: command.command, title: command.launch.title,
            alias: aliases.find(alias => alias.installationId === selected.id && alias.command === command.command)?.alias ?? '',
          })] : [])
          if (!isUserRaycastCommandAliasSettings(commandAliases)) throw Error('Command nicknames are unavailable')
          result = { ...result, commandAliases: Object.freeze(commandAliases) }
        } catch { result = { ...result, commandAliasError: 'Command nicknames could not be read. Reload the extension details.' } }
      }
      try {
        const launch = selected.install.launchInfo()
        if (launch?.digest === status.digest) result = { ...result, launch }
      } catch (error) {
        result = { ...result, launchError: error instanceof Error && error.message === 'This command declares unsupported argument metadata.' ? error.message : 'Command details could not be read. Review this installation.' }
      }
      try { result = { ...result, backgroundRefresh: selected.install.noViewRefreshSettings(status.digest) } }
      catch { result = { ...result, backgroundRefreshError: 'Background refresh details could not be read. Review this installation.' } }
    }
    await setImmediate(); current()
    const latest = catalog.selected(), latestStatus = latest.install.status(), selectedEntry = installations.find(entry => entry.id === selected.id)
    if (latest.id !== selected.id || !(['digest', 'enabled', 'hasPrevious', 'installed', 'mode'] as const).every(key => latestStatus[key] === status[key])
      || selectedEntry && !(['digest', 'enabled', 'hasPrevious', 'installed'] as const).every(key => selectedEntry[key] === base[key])) throw new Error('The installed selection changed. Read its settings again.')
    return Object.freeze(result)
  }
  private readCommandAliases(): readonly LauncherCommandAlias[] {
    const aliases = snapshotLauncherCommandAliases(this.options.commandAliases?.read())
    if (!aliases) throw Error('Command nicknames could not be read')
    return aliases
  }
  updateLauncherVisibility(value: UserRaycastLauncherVisibilityUpdate, isCurrent: () => boolean): Promise<UserRaycastStatus> {
    const request = snapshotUserRaycastLauncherVisibilityUpdate(value)
    if (!request) return Promise.reject(Error('Invalid launcher visibility'))
    return this.change(async () => {
      if (!this.options.launcherVisibility) throw Error('Launcher visibility is unavailable')
      const current = () => { try { this.current(isCurrent); return true } catch { return false } }
      this.current(isCurrent)
      await this.options.launcherVisibility.write(request, current)
      this.current(isCurrent)
      return this.state(isCurrent)
    })
  }
  removeSavedTextAction(value: UserRaycastSavedTextActionRemoval, isCurrent: () => boolean): Promise<UserRaycastStatus> {
    const request = snapshotUserRaycastSavedTextActionRemoval(value)
    if (!request) return Promise.reject(Error('Invalid saved text-action removal'))
    return this.change(async () => {
      if (!this.options.savedTextActions) throw Error('Saved text actions are unavailable')
      const current = () => { try { this.current(isCurrent); return true } catch { return false } }
      this.current(isCurrent)
      await this.options.savedTextActions.remove(request, current)
      this.current(isCurrent)
      return this.state(isCurrent)
    })
  }
  updateExtensionAppearance(value: UserRaycastExtensionAppearanceUpdate, isCurrent: () => boolean): Promise<UserRaycastStatus> {
    const request = snapshotUserRaycastExtensionAppearanceUpdate(value)
    if (!request) return Promise.reject(Error('Invalid extension icon choice'))
    return this.change(async () => {
      if (!this.options.extensionAppearance) throw Error('Extension icon choices are unavailable')
      const current = () => {
        this.current(isCurrent)
        const { install } = this.target({ id: request.id, digest: request.digest }, true), identity = install.installedIdentity()
        if (!identity || identity.candidate.digest !== request.digest) throw Error('The installed extension changed. Reload its icon choices.')
      }
      current()
      const previous = this.options.extensionAppearance.read()
      await this.options.extensionAppearance.write(request, () => { try { current(); return true } catch { return false } }, previous)
      current()
      return this.state(isCurrent)
    })
  }
  updateExtensionVisibility(value: UserRaycastExtensionVisibilityUpdate, isCurrent: () => boolean): Promise<UserRaycastStatus> {
    const request = snapshotUserRaycastExtensionVisibilityUpdate(value)
    if (!request) return Promise.reject(Error('Invalid extension visibility'))
    return this.change(async () => {
      if (!this.options.commandVisibility) throw Error('Command visibility is unavailable')
      const current = () => {
        this.current(isCurrent)
        const { install } = this.target({ id: request.id, digest: request.digest }, true), inventory = install.inventory()
        const commands = inventory?.commands.filter(command => command.launch)
        if (inventory?.candidate.digest !== request.digest || commands?.length !== request.previousVisibility.length
          || !commands.every((command, index) => command.command === request.previousVisibility[index]?.command)) throw Error('The installed command list changed. Reload its visibility.')
      }
      current()
      const excluded = this.options.commandVisibility.read()
      await this.options.commandVisibility.writeExtension(request, () => { try { current(); return true } catch { return false } }, excluded)
      current()
      return this.state(isCurrent)
    })
  }
  updateCommandVisibility(value: UserRaycastCommandVisibilityUpdate, isCurrent: () => boolean): Promise<UserRaycastStatus> {
    const request = snapshotUserRaycastCommandVisibilityUpdate(value)
    if (!request) return Promise.reject(Error('Invalid command visibility'))
    return this.change(async () => {
      if (!this.options.commandVisibility) throw Error('Command visibility is unavailable')
      const current = () => {
        this.current(isCurrent)
        const { install } = this.target({ id: request.id, digest: request.digest }, true), inventory = install.inventory()
        if (inventory?.candidate.digest !== request.digest || !inventory.commands.some(command => command.command === request.command && command.launch)) throw Error('The installed command changed. Reload its visibility.')
      }
      current()
      const excluded = this.options.commandVisibility.read()
      await this.options.commandVisibility.write(request, () => { try { current(); return true } catch { return false } }, excluded)
      current()
      return this.state(isCurrent)
    })
  }
  updateCommandAlias(value: UserRaycastCommandAliasUpdate, isCurrent: () => boolean): Promise<UserRaycastStatus> {
    const request = snapshotUserRaycastCommandAliasUpdate(value)
    if (!request) return Promise.reject(Error('Invalid command nickname'))
    return this.change(async () => {
      if (!this.options.commandAliases) throw Error('Command nicknames are unavailable')
      const current = () => {
        this.current(isCurrent)
        const { install } = this.target({ id: request.id, digest: request.digest }, true), inventory = install.inventory()
        if (inventory?.candidate.digest !== request.digest || !inventory.commands.some(command => command.command === request.command && command.launch)) throw Error('The installed command changed. Reload its nickname.')
      }
      current()
      const aliases = this.readCommandAliases()
      const matches = (alias: LauncherCommandAlias) => alias.installationId === request.id && alias.command === request.command
      if ((aliases.find(matches)?.alias ?? '') !== request.previousAlias) throw Error('This nickname changed. Reload it before saving.')
      const next = snapshotLauncherCommandAliases([...aliases.filter(alias => !matches(alias)), ...(request.alias ? [{ installationId: request.id, command: request.command, alias: request.alias }] : [])])
      if (!next) throw Error('Too many command nicknames')
      await this.options.commandAliases.write(next, () => { try { current(); return true } catch { return false } }, aliases)
      current()
      return this.state(isCurrent)
    })
  }
  prepareCommandShortcutRecording(value: UserRaycastCommandShortcutRecordingStart, isPreparing: () => boolean): () => boolean {
    const request = snapshotUserRaycastCommandShortcutRecordingStart(value), epoch = this.recordingEpoch
    if (!request || !this.options.commandShortcuts) throw Error('Invalid command shortcut recording')
    const current = () => {
      this.current(isPreparing)
      if (this.busy || this.preferencesOpen || this.recordingEpoch !== epoch) throw Error('The recording selection changed')
    }
    current()
    const { install } = this.target({ id: request.id, digest: request.digest }, true), inventory = install.inventory()
    if (!inventory || inventory.candidate.digest !== request.digest
      || !inventory.commands.some(command => command.command === request.command && command.launch)) throw Error('The recording command is unavailable')
    const shortcuts = snapshotLauncherCommandShortcuts(this.options.commandShortcuts.read())
    if (!shortcuts || (shortcuts.find(row => row.installationId === request.id && row.command === request.command)?.accelerator ?? '') !== request.previousAccelerator) throw Error('The recording shortcut changed')
    current()
    // Admission has finished. This proof deliberately does not retain the preparation-only check.
    return () => this.recordingEpoch === epoch && !this.busy && !this.preferencesOpen && !this.options.blocked()
  }
  updateCommandShortcut(value: UserRaycastCommandShortcutUpdate, isCurrent: () => boolean): Promise<void> {
    const request = snapshotUserRaycastCommandShortcutUpdate(value)
    if (!request) return Promise.reject(Error('Invalid command shortcut'))
    return this.change(async () => {
      if (!this.options.commandShortcuts) throw Error('Command shortcuts are unavailable')
      const current = () => {
        this.current(isCurrent)
        const { install } = this.target({ id: request.id, digest: request.digest }, true), inventory = install.inventory()
        if (!inventory || inventory.candidate.digest !== request.digest || request.accelerator
          && !inventory.commands.some(command => command.command === request.command && command.launch)) throw Error('The installed command changed. Reload its shortcuts.')
      }
      current()
      const previous = snapshotLauncherCommandShortcuts(this.options.commandShortcuts.read())
      if (!previous) throw Error('Command shortcuts could not be read. Reload the extension details.')
      const index = previous.findIndex(row => row.installationId === request.id && row.command === request.command)
      if ((previous[index]?.accelerator ?? '') !== request.previousAccelerator) throw Error('This shortcut changed. Reload it before saving.')
      if (!request.accelerator && index < 0) {
        const { install } = this.target({ id: request.id, digest: request.digest }, true)
        if (!install.inventory()?.commands.some(command => command.command === request.command && command.launch)) throw Error('The installed command changed. Reload its shortcuts.')
        return
      }
      const next = [...previous]
      if (request.accelerator) {
        const choice = { installationId: request.id, command: request.command, accelerator: request.accelerator }
        if (index < 0) next.push(choice)
        else next[index] = choice
      } else next.splice(index, 1)
      const choices = snapshotLauncherCommandShortcuts(next)
      if (!choices) throw Error('This shortcut is already assigned, or too many shortcuts are saved.')
      await this.options.commandShortcuts.write(choices, () => { try { current(); return true } catch { return false } }, previous)
      current()
    })
  }
  private async change<T>(operation: () => Promise<T>): Promise<T> {
    if (this.busy || this.options.blocked()) throw new Error('Local extensions are unavailable or busy')
    this.changing = true
    this.recordingEpoch = {}
    try { this.options.onBusy?.(); return await operation() } finally {
      this.changing = false
      try { this.options.onIdle?.() } catch { /* Bookkeeping cannot change a settled mutation's outcome. */ }
    }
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
  /** Only the exact Host-opened editor may address a command outside the management selection. */
  hasPreferencesEditor(owner: number | undefined, request: UserRaycastPreferenceRequest): boolean {
    const editor = this.editor
    return !!editor?.request && owner === editor.owner && request.id === editor.request.id && request.digest === editor.request.digest
      && request.command === editor.request.command && !this.options.blocked()
      && (!editor.pending || !editor.pending.signal.aborted && editor.pending.isCurrent())
  }
  private preferenceTarget(request: UserRaycastPreferenceRequest, owner?: number) {
    return this.target({ id: request.id, digest: request.digest }, !this.hasPreferencesEditor(owner, request))
  }
  async openPreferences(install: UserRaycastInstall, command: string, digest: string, options: PreferenceEditorOptions): Promise<void> {
    options = Object.freeze({ ...options })
    if (this.busy || this.editor) throw Error('Extension preferences are already open or busy')
    this.current(options.isCurrent)
    if (!Number.isSafeInteger(options.owner) || options.owner < 0 || options.signal.aborted) throw Error('Preference owner is no longer current')
    const pending = Promise.withResolvers<void>()
    // Dismissal can reject the completion while the read is still yielding.
    void pending.promise.catch(() => {})
    const abort = () => { if (this.editor === editor) this.dismissPreferences(options.owner, options.editorId) }
    // Reserve admission now; command authority is granted only immediately before publication.
    const editor: PreferenceEditor = { owner: options.owner, editorId: options.editorId, close: options.close,
      pending: { completion: pending, isCurrent: options.isCurrent, signal: options.signal, abort } }
    this.editor = editor
    options.signal.addEventListener('abort', abort, { once: true })
    const current = () => {
      this.current(options.isCurrent)
      if (this.editor !== editor || options.signal.aborted) throw Error('Preference owner is no longer current')
    }
    try {
      current(); await setImmediate(); current()
      let match: { id: string; digest: string; title: string } | undefined, matches = 0
      for (const entry of this.options.catalog.iterateEntries()) {
        if ((entry.inventory || entry.recoveryAvailable) && this.options.catalog.installation(entry.id).sameInstallation(install)) {
          matches++
          if (entry.inventory) match = { id: entry.id, digest: entry.inventory.candidate.digest, title: entry.inventory.candidate.title }
        }
        await setImmediate(); current()
      }
      if (matches !== 1 || !match || match.digest !== digest) throw Error('Preference installation is no longer current')
      const request = snapshotUserRaycastPreferenceRequest({ id: match.id, command, digest })
      const target = this.target({ id: request.id, digest })
      if (!target.install.status().enabled) throw Error('Preference installation is disabled')
      target.install.preferences(command, digest)
      const view = snapshotUserRaycastPreferencePresentation({ ...request, type: 'open', editorId: options.editorId, title: match.title })
      current()
      editor.request = request
      options.publish(view)
      await pending.promise
    } catch (error) { if (this.editor === editor) this.dismissPreferences(options.owner, options.editorId); throw error }
  }
  preferencesPresented(owner: number, value: UserRaycastPreferencePresented): void {
    const request = snapshotUserRaycastPreferencePresented(value), editor = this.editor
    if (!editor?.request || editor.editorId !== request.editorId || !editor.pending) return
    if (owner !== editor.owner) throw Error('Preference owner is no longer current')
    try {
      if (!request.applied || !this.hasPreferencesEditor(owner, editor.request)) throw Error('Extension preferences could not be shown')
      const target = this.target({ id: editor.request.id, digest: editor.request.digest })
      if (!target.install.status().enabled) throw Error('Preference installation is disabled')
      target.install.preferences(editor.request.command, editor.request.digest)
      const pending = editor.pending
      delete editor.pending
      pending.signal.removeEventListener('abort', pending.abort)
      pending.completion.resolve()
    } catch (error) { this.dismissPreferences(owner, request.editorId); throw error }
  }
  dismissPreferences(owner?: number, editorId?: string): boolean {
    const editor = this.editor
    if (!editor || owner !== undefined && owner !== editor.owner || editorId !== undefined && editorId !== editor.editorId) return false
    this.editor = undefined
    editor.pending?.signal.removeEventListener('abort', editor.pending.abort)
    editor.pending?.completion.reject(Error('Extension preferences were closed before they could be shown'))
    // Revoke authority before notifying the renderer; a failed delivery cannot retain a grant.
    try { editor.close(editor.editorId) } catch { /* The window may already have gone away. */ }
    return true
  }
  preferences(value: UserRaycastPreferenceRequest, isCurrent: () => boolean, owner?: number): UserRaycastPreferenceView {
    const request = snapshotUserRaycastPreferenceRequest(value)
    if (this.changing) throw Error('Local extensions are unavailable or busy')
    if (this.editor?.pending && !this.hasPreferencesEditor(owner, request)) throw Error('Local extensions are unavailable or busy')
    this.current(isCurrent)
    const { install } = this.preferenceTarget(request, owner)
    const snapshot = install.preferences(request.command, request.digest)
    this.current(isCurrent)
    return redactUserRaycastPreferences(request.id, snapshot)
  }
  pickPreferences(value: UserRaycastPreferencePick, owner: number, isCurrent: () => boolean,
    choose: (kind: 'file' | 'directory' | 'appPicker', isCurrent: () => boolean, signal: AbortSignal) => Promise<string | null>): Promise<UserRaycastPreferencePicked> {
    const request = snapshotUserRaycastPreferencePick(value), controller = new AbortController(), done = Promise.withResolvers<void>()
    const editor = this.hasPreferencesEditor(owner, request) ? this.editor : undefined
    const ownerCurrent = (): boolean => isCurrent() && (!editor || this.editor === editor)
    const work = this.change(async () => {
      this.current(ownerCurrent)
      if (!Number.isSafeInteger(owner) || owner < 0) throw Error('Invalid preference owner')
      const { install } = this.preferenceTarget(request, owner)
      const before = install.preferences(request.command, request.digest), definition = before.definitions.find(field => field.name === request.name)
      if (before.revision !== request.revision) throw Error('Extension preferences changed. Reopen their settings.')
      if (!definition || !['file', 'directory', 'appPicker'].includes(definition.kind)) throw Error('This preference has no chooser')
      const pending = { owner, controller, done: done.promise }
      this.picking = pending
      const current = (): boolean => this.picking === pending && !controller.signal.aborted && !this.options.blocked() && ownerCurrent()
      try {
        const path = await choose(definition.kind as 'file' | 'directory' | 'appPicker', current, controller.signal)
        this.current(current)
        const target = this.preferenceTarget(request, owner)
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
  updatePreferences(value: UserRaycastPreferenceUpdate, isCurrent: () => boolean, owner?: number): Promise<UserRaycastPreferenceView> {
    const request = snapshotUserRaycastPreferenceUpdate(value)
    const editor = this.hasPreferencesEditor(owner, request) ? this.editor : undefined
    const ownerCurrent = (): boolean => isCurrent() && (!editor || this.editor === editor)
    return this.change(async () => {
      this.current(ownerCurrent)
      const { install } = this.preferenceTarget(request, owner)
      const before = install.preferences(request.command, request.digest)
      if (before.revision !== request.revision) throw Error('Extension preferences changed. Reopen their settings.')
      userRaycastPreferencePatch(before.definitions, request.patch)
      await this.options.close('preferences')
      this.current(ownerCurrent)
      const target = this.preferenceTarget(request, owner)
      return redactUserRaycastPreferences(request.id, target.install.updatePreferences(request.command, request.digest, request.revision, request.patch))
    })
  }
  select(value: UserRaycastSelection, isCurrent: () => boolean): Promise<UserRaycastStatus> {
    const request = snapshotUserRaycastSelection(value)
    if (!request) return Promise.reject(new Error('Invalid installation selection'))
    return this.change(async () => {
      this.target(request); this.current(isCurrent)
      if (this.options.catalog.selected().id === request.id) return this.state(() => !this.options.blocked() && isCurrent())
      this.dismissPreferences()
      await this.options.close()
      this.current(isCurrent); this.target(request)
      await this.options.catalog.select(request.id, request.digest)
      return this.state(() => !this.options.blocked() && isCurrent())
    })
  }
  private async applyBackgroundRefresh(request: UserRaycastSelection, command: string, enabled: boolean, isCurrent: () => boolean, selected: boolean): Promise<void> {
    const target = this.target(request, selected); this.current(isCurrent)
    const setting = target.install.noViewRefreshSettings(request.digest).find(entry => entry.command === command)
    if (!setting || enabled && (!target.install.status().enabled || setting.requiresManualRun)) throw new Error('Run this enabled command once before enabling background refresh')
    this.dismissPreferences()
    await this.options.close()
    this.current(isCurrent)
    this.target(request, selected).install.setNoViewRefresh(command, request.digest, enabled)
  }
  /** Host result actions may change this choice without changing the management selection. */
  setCommandBackgroundRefresh(value: UserRaycastSelection, command: string, enabled: boolean, isCurrent: () => boolean): Promise<void> {
    const request = snapshotUserRaycastSelection(value)
    if (typeof enabled !== 'boolean' || !request || !snapshotUserRaycastMutation({ action: enabled ? 'enable-background-refresh' : 'disable-background-refresh', ...request, command })) return Promise.reject(new Error('Invalid background refresh action or selection'))
    return this.change(() => this.applyBackgroundRefresh(request, command, enabled, isCurrent, false))
  }
  mutate(action: UserRaycastMutation, value: UserRaycastSelection, isCurrent: () => boolean, command?: string): Promise<UserRaycastStatus> {
    const request = snapshotUserRaycastSelection(value)
    if (!request || !snapshotUserRaycastMutation({ action, ...request, ...(command === undefined ? {} : { command }) })) return Promise.reject(new Error('Invalid installation action or selection'))
    const refresh = action === 'enable-background-refresh' || action === 'disable-background-refresh'
    return this.change(async () => {
      if (refresh) {
        await this.applyBackgroundRefresh(request, command!, action === 'enable-background-refresh', isCurrent, true)
        return this.state(() => !this.options.blocked() && isCurrent())
      }
      const target = this.target(request, true); this.current(isCurrent)
      if (action === 'reset-confirmations') {
        const inventory = target.install.inventory(), selected = inventory?.commands.find(entry => entry.command === command)
        if (!inventory || inventory.candidate.digest !== request.digest || !selected || selected.mode === undefined
          && !['metadata-unavailable', 'unsupported-metadata'].includes(selected.unavailableReason)) throw Error('Confirmation command changed or is unavailable')
      }
      if (action === 'recover') this.options.catalog.reviewRecovery(request.id, request.digest)
      this.dismissPreferences()
      if (action !== 'enable') await this.options.close()
      this.current(isCurrent)
      const { install } = this.target(request, true)
      if (action === 'enable') install.enable()
      else if (action === 'disable') install.disable()
      else if (action === 'remove') {
        const remove = async () => { this.current(isCurrent); this.target(request, true); await this.options.catalog.remove(request.id) }
        const currentRemoval = () => { try { this.current(isCurrent); this.target(request, true); return true } catch { return false } }
        if (this.options.retireCommandSettings) await this.options.retireCommandSettings.retireInstallation(request.id, currentRemoval, remove)
        else if (this.options.commandAliases || this.options.commandVisibility || this.options.extensionAppearance) throw Error('Command display cleanup is unavailable')
        else await remove()
      }
      else if (action === 'reset-confirmations') install.resetConfirmationDialogs(command!, request.digest)
      else await this.options.catalog.recover(request.id, request.digest)
      return this.state(() => !this.options.blocked() && isCurrent())
    })
  }
}
