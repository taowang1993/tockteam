import { setImmediate } from 'node:timers/promises'
import type { LauncherActionRecord, LauncherInternalAction, LauncherInternalResultItem } from './launcher-actions.ts'
import { LAUNCHER_MAX_COMMAND_FALLBACKS, snapshotLauncherCommandFallbacks, type LauncherCommandFallback } from './launcher-command-fallbacks.ts'
import { snapshotLauncherCommandShortcuts } from './launcher-command-shortcuts.ts'
import type { UserRaycastInstallCatalog } from './user-raycast-catalog.ts'
import type { UserRaycastInstalledCommand } from './user-raycast-install.ts'
import { isReadOnlyLinearView, linearActionScope } from './user-raycast-linear-package.ts'
import { isLauncherImageUrl } from './launcher-image-url.ts'
import { snapshotUserRaycastRootCommandInfo, type UserRaycastRootCommandInfo } from './user-raycast-contract.ts'

export const USER_RAYCAST_SEARCH_SOURCE = 'User Extensions'
export const USER_RAYCAST_SEARCH_HANDLER = 'user-raycast-command'
export const USER_RAYCAST_FALLBACK_HANDLER = 'user-raycast-fallback'
const ADD_FALLBACK = 'user-raycast-add-fallback', REMOVE_FALLBACK = 'user-raycast-remove-fallback'
const MOVE_UP = 'user-raycast-fallback-up', MOVE_DOWN = 'user-raycast-fallback-down'
const ENABLE_REFRESH = 'user-raycast-enable-refresh', DISABLE_REFRESH = 'user-raycast-disable-refresh'
const REFRESH_NOW = 'user-raycast-refresh-now'
type CommandTarget = LauncherCommandFallback & Readonly<{ digest: string }>
type AvailableCommand = Extract<UserRaycastInstalledCommand, { launch: unknown }>
export type UserRaycastShortcutTarget = Readonly<{
  item: LauncherInternalResultItem
  info: UserRaycastRootCommandInfo
  mode: 'view' | 'no-view' | 'menu-bar'
}>
type IconScan = Readonly<{ image: (png: Buffer | undefined, isCurrent: () => boolean) => Promise<string | undefined> }>
type Options = Readonly<{
  readFallbacks: () => unknown
  writeFallbacks: (choices: readonly LauncherCommandFallback[], previous: readonly LauncherCommandFallback[]) => void | Promise<void>
  createIconScan?: () => IconScan | undefined
  onIndexedItems?: (items: readonly LauncherInternalResultItem[]) => void
}>
const sameChoice = (left: LauncherCommandFallback, right: LauncherCommandFallback) => left.installationId === right.installationId && left.command === right.command

function targetFrom(argument: string, hasDigest = true): CommandTarget {
  try {
    const value = JSON.parse(argument)
    const keys = hasDigest ? 'command,digest,installationId' : 'command,installationId'
    if (!value || Object.keys(value).sort().join(',') !== keys) throw Error()
    const choice = snapshotLauncherCommandFallbacks([{ installationId: value.installationId, command: value.command }])?.[0]
    if (!choice || hasDigest && (typeof value.digest !== 'string' || !/^[a-f0-9]{64}$/.test(value.digest))) throw Error()
    return Object.freeze({ ...choice, digest: hasDigest ? value.digest : '' })
  } catch { throw new Error('Invalid installed command action') }
}

/** Search reads approved installed bytes; an action still re-admits its exact target at use. */
export function createUserRaycastLauncherSearch(catalog: () => UserRaycastInstallCatalog | undefined, options?: Options) {
  let lastError: string | undefined, scanSequence = 0, fallbackSequence = 0
  let mutationTail: Promise<unknown> = Promise.resolve()
  const readChoices = (): readonly LauncherCommandFallback[] => {
    const choices = snapshotLauncherCommandFallbacks(options ? options.readFallbacks() : [])
    if (!choices) throw Error('Fallback choices could not be read. Review Settings.')
    return choices
  }
  const iconScan = (): IconScan | undefined => {
    try { return options?.createIconScan?.() } catch { return }
  }
  const originalIcon = async (command: AvailableCommand, scan: IconScan | undefined, current: () => void): Promise<string | undefined> => {
    const png = command.launcherArtwork?.png
    if (!scan || !png) return
    current()
    let imageUrl: unknown
    try { imageUrl = await scan.image(png, () => { try { current(); return true } catch { return false } }) }
    catch { current(); return }
    current()
    return isLauncherImageUrl(imageUrl) ? imageUrl : undefined
  }
  const resolveTarget = (target: CommandTarget) => {
    const { install } = catalog()!.reviewSelection(target.installationId, target.digest)
    const inventory = install.inventory()
    const command = inventory?.enabled && inventory.candidate.digest === target.digest ? inventory.commands.find(command => command.command === target.command && command.launch) : undefined
    if (!command?.launch || !command.mode) throw new Error('Installed command changed or is unavailable')
    return Object.freeze({ install, ...target, launch: command.launch, mode: command.mode })
  }
  const resolve = (record: LauncherActionRecord) => {
    if (record.sourceExtension !== USER_RAYCAST_SEARCH_SOURCE || ![USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_FALLBACK_HANDLER].includes(record.handlerKey)
      || record.isDefaultAction !== true || record.acceptsCommandInput !== true) throw new Error('Unknown installed command action')
    const target = targetFrom(record.argument), resolved = resolveTarget(target)
    const fallback = record.handlerKey === USER_RAYCAST_FALLBACK_HANDLER
    if (fallback && (resolved.mode === 'menu-bar' || !readChoices().some(choice => sameChoice(choice, target)))) throw Error('Fallback command changed or is unavailable')
    return Object.freeze({ ...resolved, fallback })
  }
  const isRefreshAction = (record: LauncherActionRecord): boolean => {
    if (record.sourceExtension !== USER_RAYCAST_SEARCH_SOURCE || record.isDefaultAction !== false || record.acceptsCommandInput !== undefined
      || ![ENABLE_REFRESH, DISABLE_REFRESH].includes(record.handlerKey)) return false
    try { targetFrom(record.argument); return true } catch { return false }
  }
  const resolveRefresh = (record: LauncherActionRecord) => {
    if (!isRefreshAction(record)) throw Error('Invalid background refresh action')
    const target = targetFrom(record.argument), { install, mode } = resolveTarget(target), enabled = record.handlerKey === ENABLE_REFRESH
    const setting = install.noViewRefreshSettings(target.digest).find(setting => setting.command === target.command)
    if (mode !== 'no-view' || !setting || setting.enabled === enabled || enabled && setting.requiresManualRun) throw Error('Background refresh choice changed or is unavailable')
    return Object.freeze({ install, ...target, enabled })
  }
  const isRefreshNowAction = (record: LauncherActionRecord): boolean => {
    if (record.sourceExtension !== USER_RAYCAST_SEARCH_SOURCE || record.isDefaultAction !== false || record.acceptsCommandInput !== undefined || record.handlerKey !== REFRESH_NOW) return false
    try { targetFrom(record.argument); return true } catch { return false }
  }
  const resolveRefreshNow = (record: LauncherActionRecord) => {
    if (!isRefreshNowAction(record)) throw Error('Invalid Refresh Now action')
    const target = targetFrom(record.argument), { install } = catalog()!.reviewSelection(target.installationId, target.digest)
    install.prepareNoViewRefreshNow(target.command, target.digest)
    return Object.freeze({ install, ...target })
  }
  const choiceActions = (choice: LauncherCommandFallback, choices: readonly LauncherCommandFallback[], digest?: string): readonly LauncherInternalAction[] => {
    if (!options) return Object.freeze([])
    const index = choices.findIndex(value => sameChoice(value, choice))
    const action = (handlerKey: string, description: string): LauncherInternalAction => Object.freeze({ handlerKey, description,
      argument: JSON.stringify({ installationId: choice.installationId, command: choice.command, ...(handlerKey === ADD_FALLBACK ? { digest } : {}) }) })
    if (index < 0) return Object.freeze(digest && choices.length < LAUNCHER_MAX_COMMAND_FALLBACKS ? [action(ADD_FALLBACK, 'Add to Fallbacks')] : [])
    return Object.freeze([action(REMOVE_FALLBACK, 'Remove From Fallbacks'), ...(index > 0 ? [action(MOVE_UP, 'Move Fallback Up')] : []),
      ...(index < choices.length - 1 ? [action(MOVE_DOWN, 'Move Fallback Down')] : [])])
  }
  const row = (installationId: string, title: string, command: AvailableCommand, choices?: readonly LauncherCommandFallback[], fallback = false, imageUrl?: string): LauncherInternalResultItem => {
    const actions = [...(command.mode !== 'menu-bar' && choices ? choiceActions({ installationId, command: command.command }, choices, command.launch.digest) : [])]
    const state = command.backgroundRefresh?.state
    if (state === 'on' || state === 'off' && command.canEnableBackgroundRefresh) actions.push(Object.freeze({
      handlerKey: state === 'on' ? DISABLE_REFRESH : ENABLE_REFRESH,
      description: state === 'on' ? 'Disable Background Refresh' : 'Enable Background Refresh',
      argument: JSON.stringify({ installationId, digest: command.launch.digest, command: command.command }),
    }))
    if ((state === 'on' || state === 'off') && command.canEnableBackgroundRefresh) actions.push(Object.freeze({
      handlerKey: REFRESH_NOW, description: 'Refresh Now', preserveUserInput: true, hideWindowAfterInvocation: false,
      argument: JSON.stringify({ installationId, digest: command.launch.digest, command: command.command }),
    }))
    return Object.freeze({
      id: `${fallback ? 'user-raycast-fallback' : 'user-raycast'}:${installationId}:${command.command}`,
      name: command.launch.title, description: command.launch.subtitle || title, details: title,
      sourceExtension: USER_RAYCAST_SEARCH_SOURCE, imageKey: 'ueli-command', commandInput: fallback ? 'fallback' : 'command',
      ...(imageUrl === undefined ? {} : { imageUrl }),
      ...(command.launcherArtwork === undefined ? {} : { inheritsExtensionIcon: command.launcherArtwork.inheritsExtensionIcon }),
      ...(command.backgroundRefresh === undefined ? {} : { backgroundRefresh: command.backgroundRefresh }),
      ...(actions.length ? { additionalActions: Object.freeze(actions) } : {}),
      defaultAction: Object.freeze({ argument: JSON.stringify({ installationId, digest: command.launch.digest, command: command.command }),
        description: command.mode === 'menu-bar' ? 'Start Menu and Save Inputs' : fallback ? 'Use Search Text' : 'Open Command',
        handlerKey: fallback ? USER_RAYCAST_FALLBACK_HANDLER : USER_RAYCAST_SEARCH_HANDLER, acceptsCommandInput: true }),
    })
  }
  /** The Host caller still owns saved-binding and window fences at publication and launch. */
  const prepareShortcut = async (value: unknown, isCurrent: () => boolean): Promise<UserRaycastShortcutTarget> => {
    const choice = snapshotLauncherCommandShortcuts([value])?.[0]
    if (!choice || typeof isCurrent !== 'function') throw Error('Invalid command shortcut')
    const current = () => { if (!isCurrent()) throw Error('Shortcut command owner changed') }
    current()
    const scan = iconScan(), inventory = (scan ? catalog()?.entry(choice.installationId, { launcherArtwork: true }) : catalog()?.entry(choice.installationId))?.inventory
    current()
    if (!inventory?.enabled) throw Error('Shortcut command is unavailable')
    const command = inventory.commands.find(command => command.command === choice.command && command.launch)
    if (!command?.launch || !command.mode) throw Error('Shortcut command is unavailable')
    const imageUrl = await originalIcon(command, scan, current)
    current()
    const info = snapshotUserRaycastRootCommandInfo({ installationId: choice.installationId, launch: command.launch, fallback: false,
      ...(command.mode === 'menu-bar' ? { savesInputs: true } : {}) })
    if (!info) throw Error('Shortcut command metadata is unavailable')
    // This explicit target shares ordinary input/admission; it does not retire either search scan.
    return Object.freeze({ item: row(choice.installationId, inventory.candidate.title, command, undefined, false, imageUrl), info, mode: command.mode })
  }
  return Object.freeze({
    get lastError() { return lastError },
    prepareShortcut,
    async shortcutRow(value: unknown, isCurrent: () => boolean): Promise<LauncherInternalResultItem> {
      return (await prepareShortcut(value, isCurrent)).item
    },
    async loadIndexedItems(signal?: AbortSignal): Promise<readonly LauncherInternalResultItem[]> {
      const sequence = ++scanSequence
      ++fallbackSequence
      let scanError: string | undefined, choices: readonly LauncherCommandFallback[] | undefined
      try { choices = readChoices() } catch { scanError = 'Fallback choices could not be read. Review Settings.' }
      const current = () => { if (signal?.aborted || sequence !== scanSequence) throw new Error('Installed command search was canceled') }
      try {
        current()
        const items: LauncherInternalResultItem[] = []
        const scan = iconScan(), entries = scan ? catalog()?.iterateEntries({ launcherArtwork: true }) : catalog()?.iterateEntries()
        for (const entry of entries ?? []) {
          if (entry.inventory?.enabled) {
            for (const command of entry.inventory.commands) {
              current()
              if (!command.launch) { scanError ??= 'Some extension commands are unavailable. Review Extensions.'; continue }
              const imageUrl = await originalIcon(command, scan, current)
              current()
              const { title, extensionId } = entry.inventory.candidate
              const item = row(entry.id, title, command, choices, false, imageUrl)
              items.push(command.mode === 'view' && isReadOnlyLinearView(extensionId, command.launch.digest, command.command)
                || linearActionScope(extensionId, command.launch.digest, command.command, command.mode)
                ? Object.freeze({ ...item, searchAliases: Object.freeze(['Linear']) }) : item)
            }
          }
          await setImmediate(); current()
        }
        current(); lastError = scanError
        const result = Object.freeze(items)
        try { options?.onIndexedItems?.(result) } catch { /* Inventory observers do not own provider results. */ }
        current()
        return result
      } catch {
        current(); lastError = 'Installed commands could not be read. Review Extensions.'
        const result = Object.freeze([]) as readonly LauncherInternalResultItem[]
        try { options?.onIndexedItems?.(result) } catch { /* Inventory observers do not own provider errors. */ }
        current()
        return result
      }
    },
    async searchFallbacks(query: string): Promise<readonly LauncherInternalResultItem[]> {
      const sequence = ++fallbackSequence, choices = readChoices()
      if (typeof query !== 'string' || !query.trim() || !query.isWellFormed() || query.includes('\0') || query.length > 512) return Object.freeze([])
      const current = () => { if (sequence !== fallbackSequence) throw Error('Fallback search was canceled') }
      const scan = iconScan()
      const rows = new Map<LauncherCommandFallback, LauncherInternalResultItem>(), remaining = new Set(choices.map(choice => choice.installationId))
      for (const installationId of remaining) {
        current()
        let inventory
        try { inventory = (scan ? catalog()?.entry(installationId, { launcherArtwork: true }) : catalog()?.entry(installationId))?.inventory } catch { /* Preserve a removable choice when its installation is unavailable. */ }
        for (const choice of choices.filter(choice => choice.installationId === installationId)) {
          current()
          const command = inventory?.commands.find(command => command.command === choice.command)
          if (inventory?.enabled && command?.launch && command.mode !== 'menu-bar') {
            const imageUrl = await originalIcon(command, scan, current)
            current()
            rows.set(choice, row(choice.installationId, inventory.candidate.title, command, choices, true, imageUrl))
          }
          else {
            const actions = choiceActions(choice, choices)
            rows.set(choice, Object.freeze({ id: `user-raycast-fallback:${choice.installationId}:${choice.command}`, name: `${choice.command} (Unavailable)`,
              description: 'Remove this fallback or review Extensions.', sourceExtension: USER_RAYCAST_SEARCH_SOURCE, imageKey: 'ueli-command',
              defaultAction: actions[0]!, ...(actions.length > 1 ? { additionalActions: actions.slice(1) } : {}) }))
          }
        }
        await setImmediate(); current()
      }
      return Object.freeze(choices.map(choice => rows.get(choice)!))
    },
    executeAction(record: LauncherActionRecord): Promise<boolean> {
      if (![ADD_FALLBACK, REMOVE_FALLBACK, MOVE_UP, MOVE_DOWN].includes(record.handlerKey)) return Promise.resolve(false)
      const pending = mutationTail.then(async () => {
        if (!options || record.sourceExtension !== USER_RAYCAST_SEARCH_SOURCE || record.acceptsCommandInput) throw Error('Fallback settings are unavailable')
        const target = targetFrom(record.argument, record.handlerKey === ADD_FALLBACK), choices = readChoices(), next = [...choices]
        const index = choices.findIndex(choice => sameChoice(choice, target))
        if (record.handlerKey === ADD_FALLBACK) {
          if (record.isDefaultAction || index >= 0 || next.length >= LAUNCHER_MAX_COMMAND_FALLBACKS || resolveTarget(target).mode === 'menu-bar') throw Error('Fallback command changed or is unavailable')
          next.push(Object.freeze({ installationId: target.installationId, command: target.command }))
        } else {
          if (index < 0) throw Error('Fallback choice changed; refresh search again')
          if (record.handlerKey === REMOVE_FALLBACK) next.splice(index, 1)
          else {
            const adjacent = index + (record.handlerKey === MOVE_UP ? -1 : 1)
            if (adjacent < 0 || adjacent >= next.length) throw Error('Fallback order changed; refresh search again')
            ;[next[index], next[adjacent]] = [next[adjacent]!, next[index]!]
          }
        }
        await options.writeFallbacks(Object.freeze(next), choices)
        return true
      })
      mutationTail = pending.catch(() => undefined)
      return pending
    },
    inspect(record: LauncherActionRecord) {
      const target = resolve(record)
      return Object.freeze({ installationId: target.installationId, launch: target.launch, fallback: target.fallback, ...(target.mode === 'menu-bar' ? { savesInputs: true as const } : {}) })
    },
    resolve,
    isRefreshAction,
    resolveRefresh,
    isRefreshNowAction,
    resolveRefreshNow,
  })
}
