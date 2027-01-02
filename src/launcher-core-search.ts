import Fuse from 'fuse.js'
import fuzzysort from 'fuzzysort'
import { snapshotLauncherCommandAliases, type LauncherCommandAlias } from './launcher-command-aliases.ts'
import { launcherExtensionIconInstallation, snapshotLauncherExtensionIcons, type LauncherExtensionIcon } from './launcher-extension-icons.ts'
import { launcherFileSearchFilenameTerm } from './launcher-contract.ts'
import {
  LAUNCHER_MAX_RESULT_ITEMS,
  type LauncherActionRecord,
  type LauncherInternalAction,
  type LauncherInternalResultItem,
} from './launcher-actions.ts'
import {
  LAUNCHER_RECENT_RESULT_LIMIT,
  pruneLauncherRanking,
  rankLauncherItems,
  recordLauncherUsage,
  type LauncherRankingEntry,
} from './launcher-ranking.ts'

const CONTEXTUAL_BROWSER_RESULT_ID = 'web-search:open-in-browser'

export const LAUNCHER_CORE_ACTION_HANDLERS = Object.freeze({
  addFavorite: 'launcher-add-favorite',
  exclude: 'launcher-exclude-result',
  moveFavoriteDown: 'launcher-move-favorite-down',
  moveFavoriteUp: 'launcher-move-favorite-up',
  removeFavorite: 'launcher-remove-favorite',
})

export type LauncherSearchEngineId = 'Fuse.js' | 'fuzzysort'
export type LauncherCorePlatform = 'Linux' | 'macOS' | 'Windows'

export type LauncherSearchOptions = Readonly<{
  fuzziness: number
  maxSearchResultItems: number
  searchEngineId: LauncherSearchEngineId
}>

export type LauncherCoreStatus = Readonly<{
  indexedItemCount: number
  lastError?: string
  rescanStatus: 'error' | 'idle' | 'scanning'
}>

export type LauncherSearchSectionId = 'pinned' | 'recent' | 'commands' | 'applications' | 'results' | 'fallbacks'

export type LauncherCoreSearchSection = Readonly<{
  id: LauncherSearchSectionId
  items: readonly LauncherInternalResultItem[]
}>

type LauncherCoreSearchResult = Readonly<{
  after: readonly LauncherInternalResultItem[]
  before: readonly LauncherInternalResultItem[]
  sections: readonly LauncherCoreSearchSection[]
  status: LauncherCoreStatus
}>

/** Only these existing providers may fill the unpinned opening screen. */
export const LAUNCHER_OPENING_SCREEN_SOURCE_SECTIONS = Object.freeze({
  'User Extensions': 'commands',
  AppearanceSwitcher: 'commands',
  ApplicationSearch: 'applications',
  Base64Conversion: 'commands',
  Calculator: 'commands',
  ColorConverter: 'commands',
  CurrencyConversion: 'commands',
  CustomWebSearch: 'commands',
  DeeplTranslator: 'commands',
  PasswordGenerator: 'commands',
  QuickFormatter: 'commands',
  RowlandTextEditor: 'commands',
  SystemCommands: 'commands',
  SystemSettings: 'commands',
  TerminalLauncher: 'commands',
  TockTeam: 'commands',
  UeliCommand: 'commands',
  UuidGenerator: 'commands',
  WebSearch: 'commands',
  WindowsControlPanel: 'commands',
  Workflow: 'commands',
} as const satisfies Readonly<Record<string, 'commands' | 'applications'>>)

export type LauncherCoreSearchOptions = Readonly<{
  appendLog?: (level: 'ERROR', message: string) => Promise<void>
  initialExcludedItemIds?: readonly string[]
  initialFavoriteItemIds?: readonly string[]
  initialCommandAliases?: readonly LauncherCommandAlias[]
  initialExtensionIcons?: readonly LauncherExtensionIcon[]
  initialInstalledCommandsVisible?: boolean
  initialIndexedItems?: readonly LauncherInternalResultItem[]
  initialRanking?: readonly LauncherRankingEntry[]
  getIndexedError?: () => string | undefined
  loadIndexedItems: (signal: AbortSignal, preserveSignal?: AbortSignal) => Promise<readonly LauncherInternalResultItem[]>
  now?: () => number
  persistIndex?: (items: readonly LauncherInternalResultItem[]) => Promise<void>
  persistSettings?: (values: Readonly<Record<string, unknown>>) => Promise<void>
  persistUsage?: (itemId: string, now: number) => Promise<void>
  platform?: LauncherCorePlatform
  searchInstant?: (searchTerm: string) => Promise<Readonly<{
    after: readonly LauncherInternalResultItem[]
    before: readonly LauncherInternalResultItem[]
    lastError?: string
  }>>
  searchFallbacks?: (searchTerm: string) => readonly LauncherInternalResultItem[] | Promise<readonly LauncherInternalResultItem[]>
}>

function errorMessage(_error: unknown): string {
  // Provider errors are untrusted and may contain paths, URLs, or user input.
  return 'TockLauncher provider failed'
}

function alphabetically(left: LauncherInternalResultItem, right: LauncherInternalResultItem): number {
  return left.name.localeCompare(right.name) || left.id.localeCompare(right.id)
}

function openingSectionFor(item: LauncherInternalResultItem): 'commands' | 'applications' | undefined {
  if (!Object.hasOwn(LAUNCHER_OPENING_SCREEN_SOURCE_SECTIONS, item.sourceExtension)) return undefined
  return LAUNCHER_OPENING_SCREEN_SOURCE_SECTIONS[item.sourceExtension as keyof typeof LAUNCHER_OPENING_SCREEN_SOURCE_SECTIONS]
}

function searchIndexedItems(
  searchResultItems: readonly LauncherInternalResultItem[],
  searchTerm: string,
  options: LauncherSearchOptions,
  ranking: readonly LauncherRankingEntry[],
  favorites: ReadonlySet<string>,
  now: number,
): LauncherInternalResultItem[] {
  const hasAliases = searchResultItems.some(item => item.searchAliases?.length)
  const hasTieBreakers = favorites.size > 0 || ranking.length > 0
  const usageOrder = new Map((ranking.length > 0 ? rankLauncherItems(searchResultItems, ranking, now) : [])
    .map((item, index) => [item.id, index]))
  const compareTie = (left: LauncherInternalResultItem, right: LauncherInternalResultItem): number =>
    Number(favorites.has(right.id)) - Number(favorites.has(left.id))
      || (usageOrder.get(left.id) ?? searchResultItems.length) - (usageOrder.get(right.id) ?? searchResultItems.length)
  if (options.searchEngineId === 'Fuse.js') {
    const results = new Fuse([...searchResultItems], {
      keys: hasAliases ? [{ name: 'name', weight: 0.9 }, { name: 'searchAliases', weight: 0.1 }] : ['name'],
      includeScore: hasTieBreakers,
      shouldSort: true,
      threshold: options.fuzziness,
    }).search(searchTerm)
    return (hasTieBreakers
      ? results.toSorted((left, right) => (left.score ?? 1) - (right.score ?? 1) || compareTie(left.item, right.item))
      : results).slice(0, options.maxSearchResultItems).map(result => result.item)
  }
  // Ueli inverts fuzzysort's strictness scale and rounds it to one decimal.
  const threshold = Math.round((1 - options.fuzziness) * 10) / 10
  const items = [...searchResultItems]
  // Apply tie breakers before the visible limit can discard a pinned or used match.
  const limit = hasTieBreakers ? items.length : options.maxSearchResultItems
  const results = hasAliases ? fuzzysort.go(searchTerm, items, {
    keys: ['name', item => item.searchAliases?.join(' ') ?? ''],
    limit,
    scoreFn: result => Math.max(result[0]?.score ?? 0, (result[1]?.score ?? 0) * 0.98),
    threshold,
  }) : fuzzysort.go(searchTerm, items, { key: 'name', limit, threshold })
  return (hasTieBreakers
    ? results.toSorted((left, right) => right.score - left.score || compareTie(left.obj, right.obj))
    : results).slice(0, options.maxSearchResultItems).map(result => result.obj)
}

function coreAction(
  handlerKey: string,
  argument: string,
  description: string,
  keyboardShortcut: string,
): LauncherInternalAction {
  return Object.freeze({
    argument,
    description,
    handlerKey,
    hideWindowAfterInvocation: false,
    keyboardShortcut,
    requiresConfirmation: false,
  })
}

export function createLauncherCoreSearch(options: LauncherCoreSearchOptions): Readonly<{
  close: () => Promise<void>
  executeAction: (record: LauncherActionRecord) => Promise<boolean>
  flush: () => Promise<void>
  recordUsage: (itemId: string) => Promise<void>
  replaceRanking: (ranking: readonly LauncherRankingEntry[]) => void
  replaceExtensionIcons: (icons: readonly LauncherExtensionIcon[]) => void
  projectExtensionResultImages: (items: readonly LauncherInternalResultItem[]) => readonly LauncherInternalResultItem[]
  invalidate: (reason?: string, preserveSignal?: AbortSignal) => void
  replacePersistentSettings: (settings: Readonly<{
    excludedItemIds: readonly string[]
    favoriteItemIds: readonly string[]
    commandAliases?: readonly LauncherCommandAlias[]
    installedCommandsVisible?: boolean
  }>) => void
  rescan: (signal?: AbortSignal, preserveSignal?: AbortSignal) => Promise<LauncherCoreStatus>
  search: (searchTerm: string, searchOptions: LauncherSearchOptions) => Promise<LauncherCoreSearchResult>
}> {
  const commandModifier = options.platform === 'macOS' ? 'Cmd' : 'Ctrl'
  const now = options.now ?? Date.now
  let indexedItems: readonly LauncherInternalResultItem[] = Object.freeze([...(options.initialIndexedItems ?? [])])
  let ranking: readonly LauncherRankingEntry[] = pruneLauncherRanking(options.initialRanking ?? [], now())
  let indexLoaded = false
  let hasValidatedIndex = false
  let lastError: string | undefined
  let latestSearchToken: object | undefined
  let activeRescan: Readonly<{ controller: AbortController; token: object }> | undefined
  let initialSearchRescan: Promise<LauncherCoreStatus> | undefined
  let settledRescanStatus: 'idle' | 'error' = 'idle'
  const excluded = new Set<string>(options.initialExcludedItemIds ?? [])
  const favorites = new Set<string>()
  const aliasMap = (value: readonly LauncherCommandAlias[]): ReadonlyMap<string, string> => {
    const aliases = snapshotLauncherCommandAliases(value)
    if (!aliases) throw new Error('Command nicknames are invalid')
    return new Map(aliases.map(alias => [`user-raycast:${alias.installationId}:${alias.command}`, alias.alias]))
  }
  let commandAliases = aliasMap(options.initialCommandAliases ?? [])
  const iconMap = (value: readonly LauncherExtensionIcon[]): ReadonlyMap<string, string> => {
    const icons = snapshotLauncherExtensionIcons(value)
    if (!icons) throw Error('Extension icons are invalid')
    return new Map(icons.map(icon => [icon.installationId, icon.imageUrl]))
  }
  let extensionIcons = iconMap(options.initialExtensionIcons ?? [])
  // Keep original image fields without exposing inheritance metadata or reissuing actions.
  const originalIconItems = new WeakMap<LauncherInternalResultItem, LauncherInternalResultItem>()
  const present = (item: LauncherInternalResultItem): LauncherInternalResultItem => {
    const original = originalIconItems.get(item) ?? item
    const installation = launcherExtensionIconInstallation(original)
    const imageUrl = installation === undefined ? undefined : extensionIcons.get(installation)
    if (imageUrl === undefined || imageUrl === original.imageUrl) return original
    const projected = Object.freeze({ ...original, imageUrl })
    originalIconItems.set(projected, original)
    return projected
  }
  let installedCommandsVisible = options.initialInstalledCommandsVisible ?? true
  const favoriteOrder: string[] = []
  for (const id of options.initialFavoriteItemIds ?? []) {
    if (favorites.has(id)) continue
    favorites.add(id)
    favoriteOrder.push(id)
  }
  const knownItemIds = new Set<string>()
  type FavoriteMove = Readonly<{ handlerKey: string; itemId: string; neighborId: string }>
  let favoriteMoves = new Map<string, FavoriteMove>()
  let favoriteMoveSequence = 0
  let indexGeneration = 0
  let indexWriteTail: Promise<void> = Promise.resolve()
  let settingsMutationTail: Promise<void> = Promise.resolve()
  let closed = false
  const activeOperations = new Set<Promise<unknown>>()

  const status = (): LauncherCoreStatus => Object.freeze({
    indexedItemCount: indexedItems.length,
    ...(lastError === undefined ? null : { lastError }),
    rescanStatus: activeRescan && !activeRescan.controller.signal.aborted ? 'scanning' : settledRescanStatus,
  })

  const isInstalledCommandVisible = (item: LauncherInternalResultItem): boolean => {
    if (item.sourceExtension !== 'User Extensions') return true
    const fallbackPrefix = 'user-raycast-fallback:'
    const id = item.id.startsWith(fallbackPrefix) ? `user-raycast:${item.id.slice(fallbackPrefix.length)}` : item.id
    return installedCommandsVisible && !excluded.has(id)
  }

  const queueIndexPersistence = (items: readonly LauncherInternalResultItem[]): Promise<void> => {
    const write = indexWriteTail
      .catch(() => undefined)
      .then(async () => { await options.persistIndex?.(items) })
    indexWriteTail = write.catch(() => undefined)
    return write
  }

  const queueSettingsMutation = (mutation: () => Promise<void>): Promise<void> => {
    const operation = settingsMutationTail.then(mutation)
    settingsMutationTail = operation.catch(() => undefined)
    return operation
  }

  const rescan = async (parentSignal?: AbortSignal, preserveSignal?: AbortSignal): Promise<LauncherCoreStatus> => {
    knownItemIds.clear()
    favoriteMoves.clear()
    activeRescan?.controller.abort(new Error('TockLauncher rescan was superseded'))
    const controller = new AbortController()
    const abortFromParent = (): void => { controller.abort(parentSignal?.reason instanceof Error ? parentSignal.reason : new Error('TockLauncher rescan was canceled')) }
    if (parentSignal?.aborted) abortFromParent()
    else parentSignal?.addEventListener('abort', abortFromParent, { once: true })
    const token = Object.freeze({})
    activeRescan = Object.freeze({ controller, token })
    try {
      if (controller.signal.aborted) throw controller.signal.reason
      const loaded = await options.loadIndexedItems(controller.signal, preserveSignal)
      if (activeRescan?.token !== token || controller.signal.aborted) return status()
      const nextItems = Object.freeze([...loaded])
      const indexedError = options.getIndexedError?.()
      indexedItems = nextItems
      indexGeneration += 1
      if (options.persistIndex !== undefined) await queueIndexPersistence(nextItems)
      if (activeRescan?.token !== token || controller.signal.aborted) return status()
      indexLoaded = true
      hasValidatedIndex = true
      lastError = indexedError
      settledRescanStatus = indexedError === undefined ? 'idle' : 'error'
    } catch (error) {
      if (activeRescan?.token !== token || controller.signal.aborted) return status()
      indexLoaded = true
      if (!hasValidatedIndex) {
        // A persisted cache improves recovery evidence but never grants action authority.
        indexedItems = Object.freeze([])
        knownItemIds.clear()
        indexGeneration += 1
      }
      lastError = errorMessage(error)
      settledRescanStatus = 'error'
      await options.appendLog?.('ERROR', lastError)
    } finally {
      parentSignal?.removeEventListener('abort', abortFromParent)
      if (activeRescan?.token === token) activeRescan = undefined
    }
    return status()
  }

  const decorate = (item: LauncherInternalResultItem, moves: readonly LauncherInternalAction[] = []): LauncherInternalResultItem => {
    if (item.sourceExtension === 'TockTeam' && item.id === CONTEXTUAL_BROWSER_RESULT_ID) return item
    const favoriteAction = favorites.has(item.id)
      ? coreAction(
        LAUNCHER_CORE_ACTION_HANDLERS.removeFavorite,
        item.id,
        'Remove from Favorites',
        `${commandModifier}+F`,
      )
      : coreAction(
        LAUNCHER_CORE_ACTION_HANDLERS.addFavorite,
        item.id,
        'Add to Favorites',
        `${commandModifier}+F`,
      )
    return Object.freeze({
      ...item,
      additionalActions: Object.freeze([
        ...(item.additionalActions ?? []),
        favoriteAction,
        ...moves,
        coreAction(
          LAUNCHER_CORE_ACTION_HANDLERS.exclude,
          item.id,
          'Exclude from Search Results',
          `${commandModifier}+Delete`,
        ),
      ]),
    })
  }

  const search = async (
    searchTerm: string,
    searchOptions: LauncherSearchOptions,
  ): Promise<LauncherCoreSearchResult> => {
    const searchToken = Object.freeze({})
    latestSearchToken = searchToken
    favoriteMoves.clear()
    if (!indexLoaded) {
      const pending = initialSearchRescan ??= rescan()
      try { await pending }
      finally { if (initialSearchRescan === pending) initialSearchRescan = undefined }
      if (!indexLoaded || latestSearchToken !== searchToken) throw new Error('TockLauncher search was superseded')
    }

    const searchGeneration = indexGeneration
    const available = indexedItems.filter(item => !excluded.has(item.id) && isInstalledCommandVisible(item)).map(item => {
      const alias = item.sourceExtension === 'User Extensions' ? commandAliases.get(item.id) : undefined
      return alias === undefined ? item : { ...item, searchAliases: [...(item.searchAliases ?? []), alias] }
    })
    const availableById = new Map<string, LauncherInternalResultItem>()
    for (const item of available) if (!availableById.has(item.id)) availableById.set(item.id, item)
    const trimmedSearchTerm = searchTerm.trim()
    let filtered = trimmedSearchTerm.length > 0
      ? searchIndexedItems(available, trimmedSearchTerm, searchOptions, ranking, favorites, now())
      : available.toSorted(alphabetically)
    if (trimmedSearchTerm) {
      // Fuzzy scoring discounts aliases even at an exact match. Keep personal nicknames first.
      const aliasTerm = trimmedSearchTerm.toLocaleLowerCase('en-US')
      const isNickname = (item: LauncherInternalResultItem) => commandAliases.get(item.id)?.toLocaleLowerCase('en-US') === aliasTerm
      const exact = available.filter(item => item.sourceExtension === 'User Extensions'
        && item.searchAliases?.some(alias => alias.toLocaleLowerCase('en-US') === aliasTerm))
        .sort((left, right) => Number(isNickname(right)) - Number(isNickname(left)))
      if (exact.length) {
        const ids = new Set(exact.map(item => item.id))
        filtered = [...exact, ...filtered.filter(item => !ids.has(item.id))].slice(0, searchOptions.maxSearchResultItems)
      }
    }
    const favoriteItems = trimmedSearchTerm.length > 0
      ? filtered.filter(({ id }) => favorites.has(id))
      : favoriteOrder
        .map(id => availableById.get(id))
        .filter((item): item is LauncherInternalResultItem => item !== undefined)
    const ordinaryItems = trimmedSearchTerm.length > 0
      ? filtered
        .filter(({ id }) => !favorites.has(id))
        .slice(0, searchOptions.maxSearchResultItems)
      : []
    let instantBefore: readonly LauncherInternalResultItem[] = []
    let instantAfter: readonly LauncherInternalResultItem[] = []
    if (trimmedSearchTerm.length > 0 && options.searchInstant !== undefined) {
      try {
        const instant = await options.searchInstant(trimmedSearchTerm)
        if (indexGeneration !== searchGeneration) throw new Error('TockLauncher search was superseded')
        if (latestSearchToken === searchToken) {
          instantBefore = instant.before
          instantAfter = instant.after
          if (instant.lastError !== undefined) lastError = instant.lastError
          else if (settledRescanStatus !== 'error') lastError = undefined
        }
      } catch (error) {
        if (indexGeneration !== searchGeneration) throw new Error('TockLauncher search was superseded')
        if (latestSearchToken === searchToken) lastError = errorMessage(error)
      }
    }
    if (indexGeneration !== searchGeneration) throw new Error('TockLauncher search was superseded')

    const calculation = instantAfter.find(item => item.sourceExtension === 'Calculator' && item.id === 'calculator:instantResult' && !excluded.has(item.id))
    const filenameTerm = launcherFileSearchFilenameTerm(trimmedSearchTerm)
    const indexedFiles = calculation !== undefined
      ? searchIndexedItems(available.filter(item => item.sourceExtension === 'SimpleFileSearch'), filenameTerm, searchOptions, ranking, favorites, now())
      : []
    let beforeItems = calculation === undefined ? favoriteItems.slice(0, LAUNCHER_MAX_RESULT_ITEMS) : []
    const seen = new Set(beforeItems.map(item => item.id))
    let afterItems: readonly LauncherInternalResultItem[] = (calculation === undefined
      ? [...instantBefore, ...ordinaryItems, ...instantAfter]
      : [calculation, ...[...instantAfter, ...filtered, ...indexedFiles].filter(item =>
        (item.sourceExtension === 'FileSearch' && item.id.startsWith('file-search-result:'))
        || (item.sourceExtension === 'SimpleFileSearch' && item.id.startsWith('simple-file-search:')))])
      .filter(item => {
        if (excluded.has(item.id) || seen.has(item.id) || !isInstalledCommandVisible(item)) return false
        seen.add(item.id)
        return true
      })
      .slice(0, calculation === undefined
        ? Math.max(0, LAUNCHER_MAX_RESULT_ITEMS - beforeItems.length)
        : Math.min(LAUNCHER_MAX_RESULT_ITEMS, searchOptions.maxSearchResultItems))
    let fallbackItems: readonly LauncherInternalResultItem[] = Object.freeze([])
    if (trimmedSearchTerm.length > 0 && options.searchFallbacks !== undefined) {
      // Starting an installed fallback scan cancels its predecessor. A late instant
      // provider must not start a scan after a newer query has taken ownership.
      if (latestSearchToken !== searchToken) throw new Error('TockLauncher search was superseded')
      try {
        const requestedFallbacks = await options.searchFallbacks(searchTerm)
        if (indexGeneration !== searchGeneration || latestSearchToken !== searchToken) throw new Error('TockLauncher search was superseded')
        const existingIds = new Set([...beforeItems, ...afterItems].map(item => item.id))
        const fallbackLimit = Math.min(32, Math.max(0, LAUNCHER_MAX_RESULT_ITEMS - beforeItems.length - afterItems.length))
        const unique: LauncherInternalResultItem[] = []
        for (const item of requestedFallbacks) {
          if (unique.length >= fallbackLimit) break
          if (!isInstalledCommandVisible(item)) continue
          if (existingIds.has(item.id)) continue
          existingIds.add(item.id)
          unique.push(item)
        }
        fallbackItems = Object.freeze(unique)
      } catch (error) {
        if (indexGeneration !== searchGeneration || latestSearchToken !== searchToken) throw new Error('TockLauncher search was superseded')
        lastError = errorMessage(error)
      }
    }
    if (indexGeneration !== searchGeneration) throw new Error('TockLauncher search was superseded')
    const fallbackIds = new Set(fallbackItems.map(item => item.id))
    afterItems = Object.freeze([...afterItems, ...fallbackItems])
    let sections: readonly LauncherCoreSearchSection[]
    if (trimmedSearchTerm.length === 0) {
      beforeItems = beforeItems.slice(0, Math.min(searchOptions.maxSearchResultItems, LAUNCHER_MAX_RESULT_ITEMS))
      const pinnedIds = new Set(beforeItems.map(item => item.id))
      const uniqueAvailable = [...availableById.values()]
      const remaining = Math.max(0, Math.min(searchOptions.maxSearchResultItems, LAUNCHER_MAX_RESULT_ITEMS) - beforeItems.length)
      const recentItems = rankLauncherItems(
        uniqueAvailable.filter(item => !pinnedIds.has(item.id)),
        ranking,
        now(),
      ).slice(0, Math.min(LAUNCHER_RECENT_RESULT_LIMIT, remaining))
      const recentIds = new Set(recentItems.map(item => item.id))
      const commands = uniqueAvailable
        .filter(item => !pinnedIds.has(item.id) && !recentIds.has(item.id) && openingSectionFor(item) === 'commands')
        .toSorted(alphabetically)
      const applications = uniqueAvailable
        .filter(item => !pinnedIds.has(item.id) && !recentIds.has(item.id) && openingSectionFor(item) === 'applications')
        .toSorted(alphabetically)
      const commandItems = commands.slice(0, Math.max(0, remaining - recentItems.length))
      const applicationItems = applications.slice(0, Math.max(0, remaining - recentItems.length - commandItems.length))
      afterItems = [...recentItems, ...commandItems, ...applicationItems]
      sections = [
        { id: 'pinned' as const, items: beforeItems },
        { id: 'recent' as const, items: recentItems },
        { id: 'commands' as const, items: commandItems },
        { id: 'applications' as const, items: applicationItems },
      ]
        .filter(section => section.items.length > 0)
        .map(section => Object.freeze({ id: section.id, items: Object.freeze([...section.items]) }))
    } else {
      sections = [
        { id: 'pinned' as const, items: beforeItems },
        { id: 'results' as const, items: afterItems.filter(item => !fallbackIds.has(item.id)) },
        { id: 'fallbacks' as const, items: fallbackItems },
      ]
        .filter(section => section.items.length > 0)
        .map(section => Object.freeze({ id: section.id, items: Object.freeze([...section.items]) }))
    }
    const nextFavoriteMoves = new Map<string, FavoriteMove>()
    const movesById = new Map<string, LauncherInternalAction[]>()
    if (trimmedSearchTerm.length === 0) {
      beforeItems.forEach((item, index) => {
        const moves: LauncherInternalAction[] = []
        for (const [offset, handlerKey, description, key] of [
          [-1, LAUNCHER_CORE_ACTION_HANDLERS.moveFavoriteUp, 'Move Favorite Up', 'ArrowUp'],
          [1, LAUNCHER_CORE_ACTION_HANDLERS.moveFavoriteDown, 'Move Favorite Down', 'ArrowDown'],
        ] as const) {
          const neighbor = beforeItems[index + offset]
          if (neighbor === undefined) continue
          const argument = `favorite-move:${++favoriteMoveSequence}`
          nextFavoriteMoves.set(argument, { handlerKey, itemId: item.id, neighborId: neighbor.id })
          moves.push(coreAction(handlerKey, argument, description, `Alt+${commandModifier}+${key}`))
        }
        movesById.set(item.id, moves)
      })
    }
    const before = Object.freeze(beforeItems.map(item => present(decorate(item, movesById.get(item.id)))))
    const after = Object.freeze(afterItems.map(item => present(fallbackIds.has(item.id) ? item : decorate(item))))
    sections = Object.freeze(sections.map(section => Object.freeze({
      id: section.id,
      items: Object.freeze(section.items.map(item => present(fallbackIds.has(item.id) ? item : decorate(item, movesById.get(item.id))))),
    })))
    if (latestSearchToken === searchToken) {
      knownItemIds.clear()
      for (const item of [...before, ...after]) if (!fallbackIds.has(item.id)) knownItemIds.add(item.id)
      favoriteMoves = nextFavoriteMoves
    }
    return Object.freeze({
      after,
      before,
      sections,
      status: status(),
    })
  }

  const executeAction = async (record: LauncherActionRecord): Promise<boolean> => {
    const handlers = Object.values(LAUNCHER_CORE_ACTION_HANDLERS) as string[]
    if (!handlers.includes(record.handlerKey)) return false
    await queueSettingsMutation(async () => {
      if (record.handlerKey === LAUNCHER_CORE_ACTION_HANDLERS.moveFavoriteUp || record.handlerKey === LAUNCHER_CORE_ACTION_HANDLERS.moveFavoriteDown) {
        const move = favoriteMoves.get(record.argument)
        if (move === undefined || move.handlerKey !== record.handlerKey || !knownItemIds.has(move.itemId) || !knownItemIds.has(move.neighborId)) throw new Error('TockLauncher favorite move is no longer available')
        const index = favoriteOrder.indexOf(move.itemId)
        const neighborIndex = favoriteOrder.indexOf(move.neighborId)
        if (index < 0 || neighborIndex < 0) throw new Error('TockLauncher favorite was not found')
        const nextFavorites = [...favoriteOrder]
        nextFavorites[index] = move.neighborId
        nextFavorites[neighborIndex] = move.itemId
        await options.persistSettings?.({ favorites: nextFavorites })
        favoriteOrder.splice(0, favoriteOrder.length, ...nextFavorites)
        favoriteMoves.clear()
        return
      }
      if (!knownItemIds.has(record.argument)) throw new Error('TockLauncher core item is unknown')

      if (record.handlerKey === LAUNCHER_CORE_ACTION_HANDLERS.addFavorite) {
        if (favorites.has(record.argument)) throw new Error('TockLauncher item is already a favorite')
        const nextFavorites = [...favoriteOrder, record.argument]
        await options.persistSettings?.({ favorites: nextFavorites })
        favorites.add(record.argument)
        if (!favoriteOrder.includes(record.argument)) favoriteOrder.push(record.argument)
        favoriteMoves.clear()
        return
      }
      if (record.handlerKey === LAUNCHER_CORE_ACTION_HANDLERS.removeFavorite) {
        if (!favorites.has(record.argument)) throw new Error('TockLauncher favorite was not found')
        const nextFavorites = favoriteOrder.filter(id => id !== record.argument)
        await options.persistSettings?.({ favorites: nextFavorites })
        favorites.delete(record.argument)
        favoriteOrder.splice(0, favoriteOrder.length, ...nextFavorites)
        favoriteMoves.clear()
        return
      }
      if (excluded.has(record.argument)) throw new Error('TockLauncher item is already excluded')
      await options.persistSettings?.({
        'searchEngine.excludedItems': [...excluded, record.argument],
      })
      excluded.add(record.argument)
      favoriteMoves.clear()
    })
    return true
  }

  const recordUsage = async (itemId: string): Promise<void> => {
    if (itemId === CONTEXTUAL_BROWSER_RESULT_ID) return
    const timestamp = now()
    ranking = recordLauncherUsage(ranking, itemId, timestamp)
    try {
      await options.persistUsage?.(itemId, timestamp)
    } catch { /* ranking remains available in memory when persistence is unavailable */ }
  }

  const replaceRanking = (next: readonly LauncherRankingEntry[]): void => {
    ranking = pruneLauncherRanking(next, now())
  }

  const invalidate = (reason = 'TockLauncher core search was invalidated', _preserveSignal?: AbortSignal): void => {
    ++indexGeneration
    latestSearchToken = undefined
    knownItemIds.clear()
    favoriteMoves.clear()
    activeRescan?.controller.abort(new Error(reason))
  }

  const replacePersistentSettings = (settings: Readonly<{
    excludedItemIds: readonly string[]
    favoriteItemIds: readonly string[]
    commandAliases?: readonly LauncherCommandAlias[]
    installedCommandsVisible?: boolean
  }>): void => {
    const aliases = aliasMap(settings.commandAliases ?? [])
    const nextFavorites = [...new Set(settings.favoriteItemIds)]
    const nextExcluded = new Set(settings.excludedItemIds)
    const nextInstalledCommandsVisible = settings.installedCommandsVisible ?? true
    if (aliases.size !== commandAliases.size || [...aliases].some(([id, alias]) => commandAliases.get(id) !== alias)
      || nextFavorites.length !== favoriteOrder.length || nextFavorites.some((id, index) => id !== favoriteOrder[index])
      || nextExcluded.size !== excluded.size || [...nextExcluded].some(id => !excluded.has(id))
      || nextInstalledCommandsVisible !== installedCommandsVisible) {
      ++indexGeneration
      latestSearchToken = undefined
      knownItemIds.clear()
      favoriteMoves.clear()
    }
    excluded.clear()
    favorites.clear()
    favoriteOrder.splice(0, favoriteOrder.length)
    commandAliases = aliases
    installedCommandsVisible = nextInstalledCommandsVisible
    nextExcluded.forEach(id => excluded.add(id))
    nextFavorites.forEach(id => {
      favorites.add(id)
      favoriteOrder.push(id)
    })
  }

  const replaceExtensionIcons = (value: readonly LauncherExtensionIcon[]): void => {
    const icons = iconMap(value)
    if (icons.size === extensionIcons.size && [...icons].every(([id, image]) => extensionIcons.get(id) === image)) return
    // Images are projected after async matching; they do not change query or action authority.
    extensionIcons = icons
  }

  const track = <T>(operation: () => Promise<T>): Promise<T> => {
    if (closed) return Promise.reject(new Error('TockLauncher core search is closed'))
    const active = operation()
    activeOperations.add(active)
    active.then(
      () => { activeOperations.delete(active) },
      () => { activeOperations.delete(active) },
    )
    return active
  }

  const flush = async (): Promise<void> => {
    while (activeOperations.size > 0) await Promise.allSettled([...activeOperations])
    await Promise.all([indexWriteTail, settingsMutationTail])
  }

  const close = async (): Promise<void> => {
    if (closed) { await flush(); return }
    closed = true
    invalidate('TockLauncher core search is closed')
    await flush()
  }

  return Object.freeze({
    close,
    executeAction: (record: LauncherActionRecord) => track(async () => await executeAction(record)),
    flush,
    recordUsage: (itemId: string) => track(async () => await recordUsage(itemId)),
    replaceRanking,
    invalidate,
    replacePersistentSettings,
    replaceExtensionIcons,
    projectExtensionResultImages: items => Object.freeze(items.map(present)),
    rescan: (signal?: AbortSignal, preserveSignal?: AbortSignal) => track(async () => await rescan(signal, preserveSignal)),
    search: (searchTerm: string, searchOptions: LauncherSearchOptions) => track(async () => await search(searchTerm, searchOptions)),
  })
}

export { LAUNCHER_MAX_RESULT_ITEMS }
