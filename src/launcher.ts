import { isLauncherExtensionId, launcherExtensionLabel, launcherProviderAlerts } from './launcher-extension-settings.ts'
import { launcherFixedText } from './launcher-i18n.ts'
import { launcherCalculatorCaptions, launcherCalculatorDisplayAnswer } from './launcher-calculator-caption.ts'
import { createTrustedRaycastView } from './trusted-raycast-renderer.ts'
import { createUserRaycastView } from './user-raycast-renderer.ts'
import { createUserRaycastPreferencesDialog } from './launcher-user-raycast-preferences.ts'
import { createLauncherCommandInputs } from './launcher-command-inputs.ts'
import type { LauncherCommandShortcutOpenFrame, LauncherCommandShortcutViewEvent } from './launcher-command-shortcut-contract.ts'
import { isUserRaycastViewMessage, LinearRegistrationRequiredError } from './user-raycast-contract.ts'
import { createTrustedRaycastFirstUseView, createTrustedRaycastTrustView } from './trusted-raycast-trust-view.ts'
import { trustedRaycastCommands, trustedRaycastSetupId, trustedRaycastAssetUrl, TRUSTED_RAYCAST_TRUST_RESULT_ID } from './trusted-raycast-catalog.ts'
import {
  ArrowRight,
  CircleAlert,
  History as HistoryIcon,
  Notebook,
  Search,
  Settings,
  Star,
  StarOff,
  Trash2,
  createElement,
} from 'lucide'
import type { IconNode } from 'lucide'
import type { LauncherPublicAction, LauncherPublicResultItem } from './launcher-actions.ts'
import {
  LAUNCHER_FILE_SEARCH_ACTION_ID,
  LAUNCHER_HIDE_WINDOW_ON_DEFAULT,
  launcherEffectiveScrollBehavior,
  launcherSelectedResultId,
  launcherShortcutAriaLabel,
  launcherShortcutMatches,
  type LauncherProviderState,
  type LauncherSearchSection,
  type LauncherInvokeResult,
  type LauncherSurfacePlatform,
  type LauncherSurfaceSettings,
} from './launcher-contract.ts'
import type { LauncherPreloadBridge } from './launcher-preload-bridge.ts'
import type { LauncherResultImagePatch } from './launcher-result-images-contract.ts'
import { launcherOriginalThemeTokens, type LauncherThemeProjection } from './launcher-theme.ts'
import type { LauncherOsThemeMode } from './launcher-os-assets.ts'
import { createLauncherLocalTool, LAUNCHER_LOCAL_TOOL_IDS, type LauncherLocalToolId } from './launcher-local-tools.ts'
import { createLauncherFileSearchTool } from './launcher-file-search-tool.ts'
import { createLauncherNetworkExtensionTool } from './launcher-network-extension-tool.ts'
import { LAUNCHER_LOCAL_EXTENSION_ASSET_URLS } from './launcher-local-extension-assets.ts'
import { launcherDiscoveryAssetUrl } from './launcher-discovery-assets.ts'
import { launcherFileSearchAssetUrl } from './launcher-file-search-assets.ts'
import { launcherNetworkAssetUrl } from './launcher-network-assets.ts'
import { launcherOsAssetUrl } from './launcher-os-assets.ts'
import { launcherTerminalAssetUrl } from './launcher-terminal-assets.ts'
import { launcherWorkflowAssetUrl } from './launcher-workflow-assets.ts'
import { isLauncherImageUrl } from './launcher-image-url.ts'
import type { LauncherLocalExtensionSettings } from './launcher-local-extension-contract.ts'
import { tockTeamSkin } from '../plugins/skins/src/skins.ts'
import { installButtonHintPolicy } from '../plugins/shared/button-hints.ts'

type LauncherBridge = LauncherPreloadBridge
type RenderedLauncherItem = Omit<LauncherPublicResultItem, 'imageKey' | 'imageUrl'> & { imageKey?: string; imageUrl?: string }
type RenderedLauncherSection = Readonly<{ id: LauncherSearchSection['id']; items: readonly RenderedLauncherItem[] }>

declare global {
  interface Window {
    tockteamLauncher?: LauncherBridge
  }
}

const FOCUS_SEARCH_EVENT = 'tockteam-launcher-focus-search'

type LauncherMessages = Readonly<{
  actions: string
  actionsFor: string
  applications: string
  cancel: string
  commands: string
  cancelFailed: string
  canceling: string
  canceled: string
  cancelWorkflow: string
  calculator: string
  copyAnswer: string
  equals: string
  files: string
  fileSearchUnavailable: string
  indexed: (count: number) => string
  invokeFailed: (action: string) => string
  linearRegistrationRequired: string
  linearActionRegistrationRequired: string
  invoking: (action: string) => string
  history: string
  noHistory: string
  noResults: string
  searchHint: string
  startSearch: string
  tryAnother: string
  searchUnavailable: string
  openCommand: string
  pinned: string
  providerAlert: (label: string, state: LauncherProviderState) => string
  recent: string
  refreshed: string
  results: string
  fallbacks: string
  search: string
  searching: string
  unavailable: string
}>

const LAUNCHER_MESSAGES: Readonly<Record<'en' | 'zh', LauncherMessages>> = Object.freeze({
  en: Object.freeze({
    actions: 'Actions',
    actionsFor: 'Actions for',
    applications: 'Applications',
    cancel: 'Cancel',
    commands: 'Commands',
    cancelFailed: 'Workflow could not be canceled.',
    canceling: 'Canceling workflow…',
    canceled: 'Workflow canceled.',
    cancelWorkflow: 'Cancel workflow',
    calculator: 'Calculator',
    copyAnswer: 'Copy Answer',
    equals: 'equals',
    files: 'Files',
    fileSearchUnavailable: 'Local extension settings are unavailable.',
    history: 'History',
    indexed: (count: number) => `${count} indexed destinations`,
    invokeFailed: (action: string) => `${action} could not be completed.`,
    linearRegistrationRequired: 'Linear sign-in isn’t set up for this installation. Add a read-only registration, then restart TockTeam Desktop.',
    linearActionRegistrationRequired: 'Add a separate registration for Linear actions, then restart TockTeam Desktop.',
    invoking: (action: string) => `${action}…`,
    noHistory: 'No Recent Searches',
    noResults: 'No Results',
    searchHint: 'Search for an app, file, or command.',
    startSearch: 'Start Typing',
    tryAnother: 'Try a different name or a shorter search.',
    searchUnavailable: 'Search Unavailable',
    openCommand: 'Open Command',
    refreshed: 'Results Refreshed. Try Again.',
    pinned: 'Pinned',
    providerAlert: (label: string, state: LauncherProviderState) => `${label} is ${state}.`,
    recent: 'Recent',
    results: 'Results',
    fallbacks: 'Use Search Text With',
    search: 'Search TockTeam',
    unavailable: 'TockLauncher destinations are unavailable.',
    searching: 'Searching…',
  }),
  zh: Object.freeze({
    actions: '操作',
    actionsFor: '操作：',
    applications: '应用程序',
    cancel: '取消',
    commands: '命令',
    cancelFailed: '无法取消工作流。',
    canceling: '正在取消工作流…',
    canceled: '工作流已取消。',
    cancelWorkflow: '取消工作流',
    calculator: '计算器',
    copyAnswer: '复制答案',
    equals: '等于',
    files: '文件',
    fileSearchUnavailable: '本地扩展设置不可用。',
    history: '历史',
    indexed: (count: number) => `${count} 个已索引目标`,
    invokeFailed: (action: string) => `${action} 无法完成。`,
    linearRegistrationRequired: '此安装尚未配置 Linear 登录。请添加只读应用注册信息，然后重启 TockTeam Desktop。',
    linearActionRegistrationRequired: '请单独配置 Linear 操作的应用注册信息，然后重启 TockTeam Desktop。',
    invoking: (action: string) => `${action}…`,
    noHistory: '没有最近搜索',
    noResults: '没有匹配结果',
    searchHint: '搜索应用、文件或命令。',
    startSearch: '开始搜索',
    tryAnother: '请尝试其他名称或更短的关键词。',
    searchUnavailable: '搜索不可用',
    openCommand: '打开命令',
    refreshed: '结果已刷新，请重试。',
    pinned: '置顶',
    providerAlert: (label: string, state: LauncherProviderState) => state === 'unsupported'
      ? `不支持 ${label}。`
      : `${label}${{ disabled: '已禁用', unavailable: '不可用', ready: '已就绪' }[state]}。`,
    recent: '最近',
    results: '结果',
    fallbacks: '将搜索内容用于',
    search: '搜索 TockTeam',
    unavailable: 'TockLauncher 目标不可用。',
    searching: '正在搜索…',
  }),
})

let focusSearchHandler = (): void => { document.getElementById('launcher-search')?.focus() }
document.addEventListener(FOCUS_SEARCH_EVENT, () => { focusSearchHandler() })

let appliedThemeTokens = new Set<string>()
let appliedThemeRevision = -1
let appliedThemeMode: LauncherOsThemeMode = 'light'
let launcherThemeRerender: ((previousMode: LauncherOsThemeMode) => void) | undefined

function applyLauncherTheme(projection: LauncherThemeProjection): void {
  if (projection.revision < appliedThemeRevision) return
  appliedThemeRevision = projection.revision
  const previousMode = appliedThemeMode
  appliedThemeMode = projection.mode
  const root = document.documentElement
  root.style.colorScheme = projection.mode
  if (projection.skinId === null) delete root.dataset.tockteamSkin
  else root.dataset.tockteamSkin = projection.skinId
  for (const token of appliedThemeTokens) root.style.removeProperty(token)
  appliedThemeTokens = new Set<string>()
  const skin = projection.skinId === null ? undefined : tockTeamSkin(projection.skinId)
  for (const [token, value] of Object.entries(skin?.palettes[projection.mode].tokens ?? launcherOriginalThemeTokens(projection.mode))) {
    root.style.setProperty(token, value)
    appliedThemeTokens.add(token)
  }
  launcherThemeRerender?.(previousMode)
}

function setReady(ready: boolean): void {
  const value = String(ready)
  document.documentElement.dataset.launcherReady = value
  if (document.body !== null) document.body.dataset.launcherReady = value
  document.getElementById('launcher-root')?.setAttribute('data-launcher-ready', value)
}

function icon(definition: IconNode): SVGSVGElement {
  const svg = createElement(definition) as SVGSVGElement
  svg.setAttribute('width', '18')
  svg.setAttribute('height', '18')
  svg.setAttribute('aria-hidden', 'true')
  svg.classList.add('size-[18px]', 'shrink-0')
  return svg
}

function createLauncherShortcut(shortcut: string): HTMLSpanElement {
  const normalized = shortcut
    .replace('Cmd', '⌘')
    .replace('Shift', '⇧')
    .replace('Alt', '⌥')
    .replace('Enter', '↵')
    .replace('Backspace', '⌫')
    .replace('Delete', 'Del')
  const wrapper = document.createElement('span')
  wrapper.className = 'inline-flex shrink-0 items-center gap-px'
  wrapper.setAttribute('aria-hidden', 'true')
  for (const part of normalized.split('+')) {
    const key = document.createElement('kbd')
    key.className = 'inline-grid box-border h-4 min-w-4 place-items-center rounded-[3px] border border-[color-mix(in_srgb,var(--dsw-alias-label-primary,CanvasText)_12%,var(--dsw-alias-border-l1,CanvasText))] bg-[color-mix(in_srgb,var(--dsw-alias-label-primary,CanvasText)_9%,transparent)] px-[1.5px] font-sans text-[9px] leading-none text-[var(--dsw-alias-label-secondary,CanvasText)] shadow-[0_1px_0_0_var(--dsw-alias-border-l1,CanvasText)]'
    key.textContent = part
    wrapper.append(key)
  }
  return wrapper
}

async function bootstrap(): Promise<void> {
  const root = document.getElementById('launcher-root') as HTMLElement
  const search = document.getElementById('launcher-search') as HTMLInputElement
  const searchForm = document.getElementById('launcher-search-form') as HTMLElement
  const searchIcon = document.getElementById('launcher-search-icon') as HTMLElement
  const results = document.getElementById('launcher-results') as HTMLUListElement
  const status = document.getElementById('launcher-status') as HTMLElement
  const providerStatuses = document.getElementById('launcher-provider-statuses') as HTMLElement
  const historyToggle = document.getElementById('launcher-history-toggle') as HTMLButtonElement
  const localExtensions = document.getElementById('launcher-local-extensions') as HTMLButtonElement
  const historyPanel = document.getElementById('launcher-history') as HTMLElement
  const details = document.getElementById('launcher-details') as HTMLElement
  const footer = document.getElementById('launcher-footer') as HTMLElement
  const footerSelection = document.getElementById('launcher-footer-selection') as HTMLElement
  const bridge = window.tockteamLauncher as LauncherBridge
  if (!(root instanceof HTMLElement)
    || !(search instanceof HTMLInputElement)
    || !(searchForm instanceof HTMLElement)
    || !(searchIcon instanceof HTMLElement)
    || !(results instanceof HTMLUListElement)
    || !(status instanceof HTMLElement)
    || !(providerStatuses instanceof HTMLElement)
    || !(historyToggle instanceof HTMLButtonElement)
    || !(localExtensions instanceof HTMLButtonElement)
    || !(historyPanel instanceof HTMLElement)
    || !(details instanceof HTMLElement)
    || !(footer instanceof HTMLElement)
    || !(footerSelection instanceof HTMLElement)
    || bridge === undefined) {
    throw new Error('TockLauncher renderer is missing its required controls')
  }

  const stopButtonHints = installButtonHintPolicy(document)
  window.addEventListener('pagehide', stopButtonHints, { once: true })
  searchIcon.append(icon(Search))
  historyToggle.prepend(icon(HistoryIcon))
  bridge.onTheme(applyLauncherTheme)
  void bridge.getTheme().then(applyLauncherTheme).catch(() => {})

  const isMac = navigator.platform.startsWith('Mac')
  localExtensions.hidden = !isMac
  const modifier = isMac ? 'Meta' : 'Control'
  const hasPrimaryModifier = (event: KeyboardEvent): boolean => (
    (modifier === 'Meta' ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey)
    && !event.altKey && !event.shiftKey
  )
  let revision = 0
  let refreshSearchPending = false
  let selectedItemId = ''
  let displayedTerm = ''
  // An input method may display marked text before it commits the next search.
  let committedSearchTerm = search.value
  let composingSearch = false
  let compositionEcho: number | undefined
  const setSearchValue = (value: string): void => {
    search.value = value
    committedSearchTerm = value
    composingSearch = false
    compositionEcho = undefined
  }
  let currentItems: RenderedLauncherItem[] = []
  let currentSections: RenderedLauncherSection[] = []
  let currentResultSetId = ''
  let retriedInputActionId: string | undefined
  let pendingImageSearchRevision = 0
  const pendingResultImagePatches = new Map<string, LauncherResultImagePatch>()
  let actionMenuOpen = false
  let historyOpen = false
  let invoking = false
  let invokingWorkflow = false
  let invokingInstalledCommand = false
  let commandShortcut: LauncherCommandShortcutOpenFrame | undefined
  let commandShortcutEpoch = 0, shortcutAutomaticAction = '', shortcutUnavailable = false
  let installedInvocationView: ReturnType<typeof createUserRaycastView> | undefined
  let installedInvocationSession: string | undefined
  let userFeedback: ReturnType<typeof createUserRaycastView> | undefined
  let userFeedbackShortcutActionId: string | undefined
  const clearUserFeedback = (): void => {
    userFeedback?.dispose()
    userFeedback?.element.remove()
    userFeedback = undefined
    userFeedbackShortcutActionId = undefined
  }
  const currentInstalledInvocationView = (): ReturnType<typeof createUserRaycastView> | undefined => userView && userView === installedInvocationView ? userView : undefined
  let cancellationPending = false
  let cancellationRequested = false
  let activeCancellation: Readonly<{ actionId: string; resultSetId: string }> | undefined
  let trustManagement: ReturnType<typeof createTrustedRaycastTrustView> | undefined
  let firstUseView: ReturnType<typeof createTrustedRaycastFirstUseView> | undefined
  let trustedClosePending: Promise<unknown> = Promise.resolve()
  let closingTrusted = false
  const closeTrusted = (): void => {
    if (closingTrusted) return
    closingTrusted = true
    trustedClosePending = bridge.trustedRaycastClose().finally(() => { closingTrusted = false })
    void trustedClosePending.catch(() => undefined)
  }
  let trustedOpening = false
  let trustedInvocation = false
  let toolSequence = 0
  let trustedView: ReturnType<typeof createTrustedRaycastView> | undefined
  let userView: ReturnType<typeof createUserRaycastView> | undefined
  let userHudOwner: { extensionId: string; sessionId: string; revision: number; suspended: boolean; popped: boolean; linearSignIn?: 'pending' | 'return' } | undefined
  let activeLocalTool: HTMLElement | undefined
  let activeLocalToolId: LauncherLocalToolId | undefined

  const resultMarkers = () => [
    ...results.querySelectorAll<HTMLElement>('[data-launcher-result-marker]'),
    ...footerSelection.querySelectorAll<HTMLElement>('[data-launcher-result-marker]'),
  ]

  const applyResultImagePatch = (patch: LauncherResultImagePatch): void => {
    if (patch.resultSetId !== currentResultSetId || currentResultSetId === '') return
    const rows = new Map(currentItems.filter(item => item.sourceExtension === 'User Extensions').map(item => [item.id, item]))
    const markers = new Map<string, HTMLElement[]>()
    for (const marker of resultMarkers()) {
      const id = marker.dataset.launcherResultMarker
      if (id === undefined || marker.dataset.launcherResultSource !== 'User Extensions') continue
      const matches = markers.get(id) ?? []
      matches.push(marker); markers.set(id, matches)
    }
    for (const entry of patch.items) {
      const item = rows.get(entry.id)
      if (!item) continue
      const asset = entry.asset === undefined ? undefined : patch.assets[entry.asset]
      if (asset === undefined) delete item.imageUrl
      else item.imageUrl = asset
      if (entry.imageKey === undefined) delete item.imageKey
      else item.imageKey = entry.imageKey
      for (const marker of markers.get(entry.id) ?? []) updateResultMarker(marker, item)
    }
  }
  bridge.onResultImages?.(patch => {
    if (patch.resultSetId === currentResultSetId && currentResultSetId !== '') applyResultImagePatch(patch)
    else if (pendingImageSearchRevision === revision && pendingImageSearchRevision !== 0) {
      pendingResultImagePatches.delete(patch.resultSetId)
      pendingResultImagePatches.set(patch.resultSetId, patch)
      while (pendingResultImagePatches.size > 4) pendingResultImagePatches.delete(pendingResultImagePatches.keys().next().value!)
    }
  })
  let surfaceSettings: LauncherSurfaceSettings = Object.freeze({
    doubleClickBehavior: 'invokeSearchResultItem',
    dragAndDropEnabled: false,
    fuzziness: 0.5,
    history: Object.freeze([]),
    historyEnabled: false,
    historyLimit: 10,
    hideWindowOn: LAUNCHER_HIDE_WINDOW_ON_DEFAULT,
    locale: 'en-US',
    maxSearchResultItems: 50,
    placeholder: 'Type here...',
    preserveUserInput: true,
    providerStatuses: Object.freeze([]),
    searchBarAppearance: 'auto',
    searchBarSize: 'large',
    searchEngineId: 'fuzzysort',
    searchResultLayout: 'compact',
    scrollBehavior: 'smooth',
    showSearchIcon: false,
    singleClickBehavior: 'selectSearchResultItem',
  })
  document.documentElement.lang = surfaceSettings.locale
  try { surfaceSettings = await bridge.getSurfaceSettings() } catch { /* retain bounded defaults */ }
  let history: string[] = surfaceSettings.historyEnabled ? [...surfaceSettings.history] : []
  const surfacePlatform: LauncherSurfacePlatform = isMac ? 'macOS' : /Windows/iu.test(`${navigator.platform} ${navigator.userAgent}`) ? 'Windows' : 'Linux'
  const messages = (): typeof LAUNCHER_MESSAGES.en => surfaceSettings.locale === 'zh-CN' ? LAUNCHER_MESSAGES.zh : LAUNCHER_MESSAGES.en
  const calculatorActive = (): boolean => currentItems[0]?.sourceExtension === 'Calculator'
    && currentItems[0]?.id === 'calculator:instantResult'
  const syncProviderStatuses = (): void => {
    providerStatuses.textContent = launcherProviderAlerts(surfaceSettings.providerStatuses, surfacePlatform)
      .map(provider => messages().providerAlert(launcherFixedText(launcherExtensionLabel(provider.extensionId), surfaceSettings.locale), provider.state))
      .join(surfaceSettings.locale === 'zh-CN' ? '' : ' ')
    providerStatuses.hidden = calculatorActive() || providerStatuses.textContent.length === 0
  }
  const syncScrollBehavior = (): void => {
    // The media rule owns CSS scrolling; programmatic scrolling uses the effective behavior below.
    results.style.removeProperty('scroll-behavior')
  }
  const applySurfaceSettings = (): void => {
    const copy = messages()
    document.documentElement.lang = surfaceSettings.locale
    document.title = 'TockLauncher'
    search.placeholder = surfaceSettings.placeholder
    document.getElementById('launcher-search-label')?.replaceChildren(document.createTextNode(copy.search))
    search.setAttribute('aria-label', copy.search)
    historyToggle.setAttribute('aria-label', copy.history)
    results.setAttribute('aria-label', copy.results)
    searchIcon.hidden = !surfaceSettings.showSearchIcon
    searchIcon.classList.toggle('hidden', !surfaceSettings.showSearchIcon)
    searchIcon.classList.toggle('flex', surfaceSettings.showSearchIcon)
    search.classList.toggle('pl-7', surfaceSettings.showSearchIcon)
    search.dataset.searchBarAppearance = surfaceSettings.searchBarAppearance
    search.dataset.searchBarSize = surfaceSettings.searchBarSize
    search.classList.remove('h-8', 'h-10', 'h-12')
    search.classList.add(surfaceSettings.searchBarSize === 'small' ? 'h-8' : surfaceSettings.searchBarSize === 'large' ? 'h-12' : 'h-10')
    results.dataset.layout = surfaceSettings.searchResultLayout
    syncScrollBehavior()
    const setButtonLabel = (button: HTMLButtonElement, label: string): void => {
      const textNode = [...button.childNodes].find(node => node.nodeType === Node.TEXT_NODE)
      if (textNode !== undefined) textNode.textContent = label
      else button.append(document.createTextNode(label))
    }
    setButtonLabel(historyToggle, copy.history)
    setButtonLabel(localExtensions, surfaceSettings.locale === 'zh-CN' ? '本地扩展' : 'Local Extensions')
    localExtensions.setAttribute('aria-label', surfaceSettings.locale === 'zh-CN' ? '管理本地 Raycast 扩展' : 'Manage Local Raycast Extensions')
    syncProviderStatuses()
  }
  applySurfaceSettings()

  const setStatus = (message: string, tone: 'error' | 'muted' | 'ready' = 'muted', heading?: string): void => {
    status.dataset.tone = tone
    if (heading) {
      const title = document.createElement('strong')
      title.textContent = heading
      const hint = document.createElement('span')
      hint.textContent = message
      status.className = 'launcher-search-feedback'
      status.replaceChildren(icon(tone === 'error' ? CircleAlert : Search), title, ' ', hint)
    } else {
      status.className = tone === 'ready' ? 'sr-only' : 'launcher-search-notice'
      status.textContent = message
    }
    if (status.hidden) status.classList.add('hidden')
  }

  const selectedItem = (): LauncherPublicResultItem | undefined => (
    currentItems.find(item => item.id === selectedItemId)
  )

  const focusShortcutDialog = (): void => {
    if (shortcutUnavailable) shortcutCancel.focus()
    else if (!commandInputs.focusFirst()) shortcutRun.focus()
  }

  const restoreSearchFocus = (): void => {
    if (shortcutDialog.open) { focusShortcutDialog(); return }
    if (firstUseView !== undefined) { firstUseView.focus(); return }
    if (trustedView !== undefined) { trustedView.focus(); return }
    if (userView !== undefined) { userView.focus(); return }
    search.focus()
    search.select()
  }

  const setWorkflowBusy = (busy: boolean): void => {
    search.disabled = busy
    historyToggle.disabled = busy || !surfaceSettings.historyEnabled
  }

  const workflowInteractionBlocked = (): boolean => invokingWorkflow || invokingInstalledCommand || activeCancellation !== undefined || cancellationPending
  const resultControlBlocked = (control: HTMLElement): boolean => !control.isConnected || workflowInteractionBlocked()
  const commandInputs = createLauncherCommandInputs({ document, search, bridge, submit: () => {
    const item = selectedItem()
    if (item) void invoke(item.defaultAction)
  }, refreshResults: async reason => {
    if (displayedTerm !== committedSearchTerm || pendingImageSearchRevision !== 0) return
    if (reason === 'automatic' && selectedItem()?.defaultAction.actionId === retriedInputActionId) return
    await renderSearch('input-retry')
  }, onReady: (item, resultSetId) => {
    const frame = commandShortcut
    if (!frame || frame.resultSetId !== resultSetId || frame.item.defaultAction.actionId !== item.defaultAction.actionId) return
    if (frame.activation === 'automatic' && !shortcutUnavailable && shortcutAutomaticAction !== item.defaultAction.actionId) {
      shortcutAutomaticAction = item.defaultAction.actionId
      void invoke(item.defaultAction)
    } else if (shortcutDialog.open) focusShortcutDialog()
  } })
  const commandPanel = document.createElement('div')
  commandPanel.dataset.launcherCommandPanel = 'true'; commandPanel.hidden = true
  commandInputs.element.classList.add('px-5', 'pb-3')
  commandPanel.append(commandInputs.element); searchForm.after(commandPanel)
  const shortcutDialog = document.createElement('dialog'), shortcutHeading = document.createElement('h2'), shortcutMessage = document.createElement('p')
  shortcutDialog.dataset.launcherCommandShortcut = 'true'
  shortcutDialog.className = 'm-auto box-border max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-lg border border-border bg-overlay p-4 text-foreground shadow-xl backdrop:bg-[#0006]'
  shortcutHeading.id = 'launcher-command-shortcut-heading'; shortcutHeading.className = 'm-0 break-words text-lg font-semibold'; shortcutHeading.tabIndex = -1
  shortcutDialog.setAttribute('aria-labelledby', shortcutHeading.id)
  shortcutMessage.className = 'my-3 text-sm text-muted-foreground'; shortcutMessage.setAttribute('role', 'status'); shortcutMessage.setAttribute('aria-live', 'polite')
  const shortcutButtons = document.createElement('div'); shortcutButtons.className = 'mt-4 flex justify-end gap-2'
  const shortcutCancel = document.createElement('button'), shortcutRun = document.createElement('button')
  for (const button of [shortcutCancel, shortcutRun]) {
    button.type = 'button'; button.className = 'rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
  }
  shortcutCancel.textContent = 'Cancel'; shortcutCancel.dataset.commandShortcutCancel = 'true'; shortcutRun.dataset.commandShortcutRun = 'true'
  shortcutButtons.append(shortcutCancel, shortcutRun); shortcutDialog.append(shortcutHeading, shortcutMessage, shortcutButtons); root.append(shortcutDialog)
  let shortcutPreviousFocus: HTMLElement | null = null
  const closeCommandShortcut = (notify: boolean): Promise<void> => {
    const frame = commandShortcut
    if (!frame) return Promise.resolve()
    if (shortcutUnavailable && userFeedbackShortcutActionId === frame.item.defaultAction.actionId) clearUserFeedback()
    commandShortcut = undefined; commandShortcutEpoch++; shortcutAutomaticAction = ''; shortcutUnavailable = false
    revision++; pendingImageSearchRevision = 0; pendingResultImagePatches.clear()
    if (shortcutDialog.open) shortcutDialog.close()
    commandInputs.clear(); commandInputs.element.classList.add('px-5', 'pb-3'); commandPanel.append(commandInputs.element)
    if (currentResultSetId === frame.resultSetId) {
      currentItems = []; currentSections = []; currentResultSetId = ''; selectedItemId = ''; renderResults()
    }
    const focus = shortcutPreviousFocus; shortcutPreviousFocus = null
    if (focus?.isConnected) focus.focus()
    return notify ? bridge.commandShortcutDismiss({ intentId: frame.intentId, resultSetId: frame.resultSetId }) : Promise.resolve()
  }
  const cancelCommandShortcut = (): void => {
    if (!commandShortcut) return
    void closeCommandShortcut(true).then(() => {
      if (!commandShortcut && !workflowInteractionBlocked()) void renderSearch().then(restoreSearchFocus)
    }).catch(() => setStatus('The command inputs could not be closed. Use the shortcut again.', 'error'))
  }
  const needsShortcutDialog = (frame: LauncherCommandShortcutOpenFrame): boolean =>
    frame.activation === 'review' || frame.info.launch.arguments.length > 0
  const presentCommandShortcut = (frame: LauncherCommandShortcutOpenFrame): void => {
    if (workflowInteractionBlocked()) { void bridge.commandShortcutDismiss({ intentId: frame.intentId, resultSetId: frame.resultSetId }).catch(() => {}); return }
    const wasOpen = shortcutDialog.open
    if (!wasOpen) shortcutPreviousFocus = document.activeElement as HTMLElement | null
    commandShortcut = frame; commandShortcutEpoch++; shortcutAutomaticAction = ''; shortcutUnavailable = false
    revision++; pendingImageSearchRevision = 0; pendingResultImagePatches.clear()
    currentSections = [{ id: 'commands', items: [{ ...frame.item }] }]; currentItems = currentSections.flatMap(section => section.items)
    currentResultSetId = frame.resultSetId; selectedItemId = frame.item.id
    actionMenuOpen = false; historyOpen = false; historyPanel.hidden = true; historyToggle.setAttribute('aria-expanded', 'false')
    setStatus('', 'ready')
    shortcutHeading.textContent = frame.item.name; shortcutRun.textContent = frame.item.defaultAction.description; shortcutRun.disabled = false
    shortcutMessage.textContent = frame.activation === 'review' && !frame.info.launch.arguments.length ? 'Review this command before running it.' : 'Enter the command inputs, then run it.'
    renderResults()
    if (needsShortcutDialog(frame)) {
      commandInputs.element.classList.remove('px-5', 'pb-3'); shortcutButtons.before(commandInputs.element)
      try { if (!shortcutDialog.open) shortcutDialog.showModal(); shortcutHeading.focus() }
      catch { cancelCommandShortcut() }
    } else if (wasOpen) {
      shortcutDialog.close()
      commandPanel.append(commandInputs.element)
    }
  }
  shortcutRun.addEventListener('click', () => { if (commandShortcut && !shortcutUnavailable) void invoke(commandShortcut.item.defaultAction) })
  shortcutCancel.addEventListener('click', cancelCommandShortcut)
  shortcutDialog.addEventListener('cancel', event => { event.preventDefault(); cancelCommandShortcut() })
  shortcutDialog.addEventListener('close', () => {
    // A queued close can arrive after another review opens or a command starts without a dialog.
    if (!shortcutDialog.open && commandShortcut && (shortcutUnavailable || needsShortcutDialog(commandShortcut))) {
      cancelCommandShortcut()
    }
  })
  shortcutDialog.addEventListener('keydown', event => {
    event.stopPropagation()
    if (event.key === 'Escape' && !event.isComposing) { event.preventDefault(); cancelCommandShortcut() }
  })
  window.addEventListener('pagehide', () => { commandInputs.dispose(); userFeedback?.dispose() }, { once: true })
  document.addEventListener('visibilitychange', () => { if (document.hidden) commandInputs.clear() })

  const closeLocalTool = (options: Readonly<{ runtimeStopped?: true }> = {}): void => {
    userHudOwner = undefined
    toolSequence++
    if (trustedInvocation) invoking = false
    if (invokingInstalledCommand) {
      invoking = false; invokingInstalledCommand = false
      installedInvocationView = undefined; installedInvocationSession = undefined
      commandInputs.clear(); setWorkflowBusy(false)
    }
    trustManagement?.dispose(); trustManagement = undefined
    if (firstUseView || trustedOpening || trustedInvocation || trustedView) closeTrusted()
    firstUseView?.dispose(); firstUseView = undefined
    trustedOpening = false; trustedInvocation = false
    if (trustedView) { trustedView.dispose(); trustedView = undefined }
    if (userView) { userView.dispose(); userView = undefined; if (!options.runtimeStopped) void bridge.userRaycastClose().catch(() => undefined) }
    const tool = activeLocalTool
    activeLocalTool = undefined
    activeLocalToolId = undefined
    tool?.remove()
    for (const element of [searchForm, commandPanel, providerStatuses, results, status, footer]) { element.hidden = false; element.classList.remove('hidden') }
    syncProviderStatuses()
    historyOpen = false
    historyPanel.hidden = true
    historyToggle.setAttribute('aria-expanded', 'false')
    historyToggle.hidden = !surfaceSettings.historyEnabled
    void renderSearch().finally(restoreSearchFocus)
  }

  const preferencesDialog = createUserRaycastPreferencesDialog(document, bridge, {
    saved: () => { if (userView) closeLocalTool({ runtimeStopped: true }) }, closed: restoreSearchFocus,
  })
  root.append(preferencesDialog.element)
  window.addEventListener('pagehide', () => preferencesDialog.dispose(), { once: true })

  const canRefreshSearch = (): boolean => !composingSearch && !invoking && !workflowInteractionBlocked() && !searchForm.hidden
    && !commandShortcut && !historyOpen && !actionMenuOpen && !preferencesDialog.element.open
    && !details.contains(document.activeElement) && !results.contains(document.activeElement)
  const refreshSearchWhenReady = (): void => {
    if (refreshSearchPending && canRefreshSearch()) void renderSearch('background')
  }

  const hideLauncherControls = (): void => {
    historyOpen = false
    historyPanel.hidden = true
    historyToggle.setAttribute('aria-expanded', 'false')
    for (const element of [searchForm, commandPanel, providerStatuses, results, status, footer]) { element.hidden = true; element.classList.add('hidden') }
  }
  bridge.onTrustedRaycastView(message => {
    if (message.type === 'ready') {
      if (!trustedOpening) { closeTrusted(); return }
      firstUseView?.dispose(); firstUseView = undefined
      trustedView?.dispose()
      activeLocalTool?.remove()
      trustedView = createTrustedRaycastView(document, bridge, closeLocalTool, surfaceSettings.locale)
      activeLocalTool = trustedView.element
      activeLocalToolId = undefined
      hideLauncherControls()
      root.append(trustedView.element)
    }
    trustedView?.update(message)
  })
  const openUserRaycastTool = (hostHandoff = false): ReturnType<typeof createUserRaycastView> | undefined => {
    if (!isMac || activeLocalTool !== undefined || !hostHandoff && workflowInteractionBlocked()) return
    if (!hostHandoff) userFeedback?.dismissWhenSettled()
    userHudOwner = undefined
    userView = createUserRaycastView(document, bridge, closeLocalTool, hostHandoff ? { presentation: 'command' } : {})
    activeLocalTool = userView.element
    activeLocalToolId = undefined
    hideLauncherControls()
    root.append(userView.element)
    userView.focus()
    return userView
  }
  localExtensions.addEventListener('click', () => openUserRaycastTool())
  bridge.onUserRaycastView(message => {
    if (!isUserRaycastViewMessage(message)) return
    if (message.type === 'hud-close' || message.type === 'window-close') {
      const owner = userHudOwner
      const owned = () => owner && userHudOwner === owner && owner.extensionId === message.extensionId && owner.sessionId === message.sessionId && owner.revision >= message.revision
        && (userView !== undefined || owner.popped && activeLocalTool === undefined)
      const apply = async (): Promise<'applied' | 'discarded'> => {
        if (!owned() || !owner) return 'discarded'
        const options = message.type === 'window-close' ? message.windowOptions! : message.hudOptions!
        if (options.clearRootSearch) {
          setSearchValue(''); results.scrollTop = 0
          const rendered = renderSearch('owned-command')
          if (message.type === 'window-close') {
            if (!await rendered || !owned()) return 'discarded'
          } else void rendered
        }
        // Default preserves TockLauncher's existing return-to-search policy. Suspended explicitly keeps this screen.
        owner.suspended = options.popToRootType === 'suspended' && userView !== undefined
        if (!owner.suspended && userView) {
          userView.dispose(); userView = undefined
          activeLocalTool?.remove(); activeLocalTool = undefined; activeLocalToolId = undefined
          owner.popped = true
          for (const element of [searchForm, commandPanel, providerStatuses, results, status, footer]) { element.hidden = false; element.classList.remove('hidden') }
          syncProviderStatuses()
          historyOpen = false; historyPanel.hidden = true; historyToggle.setAttribute('aria-expanded', 'false'); historyToggle.hidden = !surfaceSettings.historyEnabled
        }
        return 'applied'
      }
      const reply = (disposition: 'applied' | 'discarded'): void => {
        const identity = { sessionId: message.sessionId, revision: message.revision, disposition }
        void bridge.userRaycastEvent(message.type === 'window-close'
          ? { ...identity, eventId: 'window-close', kind: 'windowApplied', windowRequestId: message.windowRequestId! }
          : { ...identity, eventId: 'hud-close', kind: 'hudApplied', hudRequestId: message.hudRequestId! }).catch(() => undefined)
      }
      void apply().then(reply, () => reply('discarded'))
      return
    }
    if (message.type === 'launching') {
      clearUserFeedback()
      if (message.mode === 'no-view' && (!userView || invokingInstalledCommand)) {
        const feedback = createUserRaycastView(document, bridge, () => {
          if (userFeedback === feedback) clearUserFeedback()
        }, { presentation: 'feedback' })
        userFeedback = feedback
        if (invokingInstalledCommand && commandShortcut && message.launch?.digest === commandShortcut.info.launch.digest
          && message.launch.command === commandShortcut.info.launch.command) {
          userFeedbackShortcutActionId = commandShortcut.item.defaultAction.actionId
        }
        footer.before(feedback.element); feedback.update(message)
        userHudOwner = { extensionId: message.extensionId, sessionId: message.sessionId, revision: 0, suspended: false, popped: true }
        installedInvocationSession = message.sessionId
        return
      }
      if (!userView) {
        if (activeLocalTool !== undefined) closeLocalTool()
        if (!openUserRaycastTool(true)) return
        userView!.update(message)
      }
      userHudOwner = { extensionId: message.extensionId, sessionId: message.sessionId, revision: 0, suspended: false, popped: false }
      if (invokingInstalledCommand && installedInvocationSession === undefined) { installedInvocationView = userView; installedInvocationSession = message.sessionId }
    } else if (userHudOwner?.sessionId === message.sessionId && userHudOwner.extensionId === message.extensionId) {
      if (message.type === 'auth-url' && !userHudOwner.popped && message.revision === userHudOwner.revision) {
        userHudOwner.linearSignIn = 'pending'
      }
      if (message.type === 'ready' && userHudOwner.linearSignIn === 'pending') {
        if (document.hidden) userHudOwner.linearSignIn = 'return'
        else delete userHudOwner.linearSignIn
      }
      if (message.type === 'ready' || message.type === 'patch') userHudOwner.revision = Math.max(userHudOwner.revision, message.revision)
      else if (message.type === 'retired' || message.type === 'error') {
        userHudOwner = undefined
        if (message.type === 'retired') clearUserFeedback()
      }
    }
  })
  const openLocalTool = async (extensionId: LauncherLocalToolId): Promise<void> => {
    let localSettings: LauncherLocalExtensionSettings
    try { localSettings = await bridge.getLocalExtensionSettings() } catch { setStatus(messages().fileSearchUnavailable, 'error'); restoreSearchFocus(); return }
    const tool = createLauncherLocalTool({ document, extensionId, locale: surfaceSettings.locale, onClose: closeLocalTool, settings: localSettings })
    activeLocalTool = tool
    activeLocalToolId = extensionId
    hideLauncherControls()
    root.append(tool)
  }
  const openFileSearchTool = async (initialSearchTerm: string): Promise<void> => {
    const tool = createLauncherFileSearchTool({ bridge, document, initialSearchTerm, locale: surfaceSettings.locale, onClose: closeLocalTool, searchOptions: {
      fuzziness: surfaceSettings.fuzziness,
      maxSearchResultItems: surfaceSettings.maxSearchResultItems,
      searchEngineId: surfaceSettings.searchEngineId,
    } })
    activeLocalTool = tool
    activeLocalToolId = undefined
    hideLauncherControls()
    root.append(tool)
  }
  const openNetworkTool = async (extensionId: 'DeeplTranslator' | 'WebSearch'): Promise<void> => {
    const tool = createLauncherNetworkExtensionTool({ bridge, document, extensionId, locale: surfaceSettings.locale, onClose: closeLocalTool, searchOptions: {
      fuzziness: surfaceSettings.fuzziness,
      maxSearchResultItems: surfaceSettings.maxSearchResultItems,
      searchEngineId: surfaceSettings.searchEngineId,
    } })
    activeLocalTool = tool
    activeLocalToolId = undefined
    hideLauncherControls()
    root.append(tool)
  }
  const openTrustedRaycastTrustView = (): void => {
    const tool = createTrustedRaycastTrustView(document, bridge, closeLocalTool, surfaceSettings.locale)
    trustManagement = tool
    activeLocalTool = tool.element
    activeLocalToolId = undefined
    hideLauncherControls()
    root.append(tool.element)
    tool.focus()
  }

  const openFirstUse = (extensionId: typeof trustedRaycastCommands[number]['extensionId']): void => {
    const sequence = toolSequence
    const tool = createTrustedRaycastFirstUseView(document, bridge, extensionId, closeLocalTool, async (digest, mode) => {
      if (sequence !== toolSequence) return
      await trustedClosePending
      if (sequence !== toolSequence) return
      trustedOpening = true
      try {
        const result = await bridge.trustedRaycastFirstUse({ extensionId, digest, mode })
        if (sequence !== toolSequence) return
        if (!result.ok) throw new Error(result.error)
      } catch (error) {
        if (sequence === toolSequence) trustedOpening = false
        throw error
      }
    }, () => {
      firstUseView?.dispose(); firstUseView = undefined
      activeLocalTool?.remove()
      closeTrusted()
      openTrustedRaycastTrustView()
    }, surfaceSettings.locale)
    firstUseView = tool; activeLocalTool = tool.element; activeLocalToolId = undefined
    hideLauncherControls(); root.append(tool.element)
  }

  const updateSelection = (): void => {
    for (const button of results.querySelectorAll<HTMLElement>('[data-result-id]')) {
      const selected = button.dataset.resultId === selectedItemId
      button.setAttribute('aria-selected', String(selected))
      if (selected) {
        search.setAttribute('aria-activedescendant', button.id)
        const reducedMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        button.scrollIntoView?.({ behavior: launcherEffectiveScrollBehavior(surfaceSettings.scrollBehavior, reducedMotion), block: 'nearest' })
      }
    }
    if (!selectedItem()) search.removeAttribute('aria-activedescendant')
    renderDetails()
  }

  const closeActionMenu = (focus = true): void => {
    if (!actionMenuOpen) return
    actionMenuOpen = false
    renderDetails()
    if (focus) restoreSearchFocus()
  }

  const renderHistory = (): void => {
    historyToggle.hidden = !surfaceSettings.historyEnabled
    historyToggle.disabled = invokingWorkflow || !surfaceSettings.historyEnabled
    if (!surfaceSettings.historyEnabled) {
      history = []
      historyOpen = false
      historyPanel.hidden = true
      historyToggle.setAttribute('aria-expanded', 'false')
    }
    historyPanel.replaceChildren()
    if (history.length === 0) {
      const empty = document.createElement('div')
      empty.className = 'launcher-command-menu-item grid-cols-[18px_minmax(0,1fr)] text-[var(--dsw-alias-label-secondary,CanvasText)]'
      empty.tabIndex = 0
      empty.setAttribute('role', 'menuitem')
      empty.setAttribute('aria-disabled', 'true')
      empty.append(icon(HistoryIcon), document.createTextNode(messages().noHistory))
      historyPanel.append(empty)
      return
    }
    for (const query of history) {
      const button = document.createElement('button')
      button.className = 'launcher-command-menu-item grid-cols-[18px_minmax(0,1fr)]'
      button.type = 'button'
      button.setAttribute('role', 'menuitem')
      const label = document.createElement('span')
      label.className = 'truncate'
      label.textContent = query
      button.append(icon(HistoryIcon), label)
      button.title = query
      button.addEventListener('click', () => {
        if (invokingWorkflow) return
        setSearchValue(query)
        historyOpen = false
        historyPanel.hidden = true
        historyToggle.setAttribute('aria-expanded', 'false')
        void renderSearch()
        restoreSearchFocus()
      })
      historyPanel.append(button)
    }
  }

  const closeHistory = (focus = true): void => {
    if (!historyOpen) return
    historyOpen = false
    historyPanel.hidden = true
    historyToggle.setAttribute('aria-expanded', 'false')
    if (focus) restoreSearchFocus()
  }

  focusSearchHandler = (): void => {
    if (commandShortcut) { restoreSearchFocus(); return }
    if (userView && userHudOwner?.suspended) {
      if (!userView.element.contains(document.activeElement)) userView.focus()
      return
    }
    // Switching to the browser can hide the launcher. Keep the pending link or resume
    // the search once if this session completed sign-in while hidden.
    if (userView && userHudOwner?.linearSignIn) {
      const pending = userHudOwner.linearSignIn === 'pending'
      const input = userView.element.querySelector<HTMLInputElement>(pending
        ? 'input[aria-label="Linear Sign-In Link"]' : 'input[aria-label="Search Extension"]')
      if (!pending) delete userHudOwner.linearSignIn
      if (input && !input.closest('[hidden], [inert]')) { input.focus(); return }
    }
    if (trustedView || trustedOpening || trustedInvocation || firstUseView || userView) { closeLocalTool(); return }
    actionMenuOpen = false
    historyOpen = false
    historyPanel.hidden = true
    historyToggle.setAttribute('aria-expanded', 'false')
    if (invokingWorkflow) return
    const focusedSearchValue = committedSearchTerm
    void bridge.getSurfaceSettings().then(current => {
      surfaceSettings = current
      history = current.historyEnabled ? [...current.history] : []
      applySurfaceSettings()
      renderHistory()
      if (committedSearchTerm === focusedSearchValue && currentItems.length === 0 && document.documentElement.dataset.launcherReady === 'true') void renderSearch()
    }).catch(() => { renderHistory() })
    renderDetails()
    restoreSearchFocus()
    refreshSearchWhenReady()
  }

  const rememberSearch = async (): Promise<void> => {
    const raw = committedSearchTerm
    if (raw.trim().length === 0) return
    try {
      surfaceSettings = await bridge.recordSearch(raw)
      history = surfaceSettings.historyEnabled ? [...surfaceSettings.history] : []
      renderHistory()
    } catch {
      // Search invocation remains usable when history persistence is unavailable.
    }
  }

  const invocationSearchTerm = (action: LauncherPublicAction): string => surfaceSettings.preserveUserInput || action.preserveUserInput ? committedSearchTerm : ''

  const setupCommandFor = (id: string) => trustedRaycastCommands.find(command => id === trustedRaycastSetupId(command.extensionId))
  const actionLabel = (action: LauncherPublicAction): string => (
    action.keyboardShortcut === undefined
      ? action.description
      : `${action.description} (${action.keyboardShortcut})`
  )
  const actionAriaShortcut = (action: LauncherPublicAction, defaultShortcut = false): string | undefined => {
    if (action.keyboardShortcut !== undefined) return launcherShortcutAriaLabel(action.keyboardShortcut)
    return defaultShortcut ? 'Enter' : undefined
  }

  const invoke = async (action: LauncherPublicAction): Promise<void> => {
    if (invoking || workflowInteractionBlocked()) return
    const invocationShortcut = commandShortcut?.item.defaultAction.actionId === action.actionId ? commandShortcut : undefined
    if (invocationShortcut && shortcutUnavailable) return
    const candidate = selectedItem()
    const fallbackResult = currentSections.some(section => section.id === 'fallbacks' && section.items.some(item => item.id === candidate?.id))
    const commandInput = commandInputs.collect(action.actionId, committedSearchTerm)
    if (commandInput === false) return
    // A successful action uses the displayed result before focus leaves Search.
    if (composingSearch) setSearchValue(committedSearchTerm)
    const isInstalledCommand = candidate?.commandInput !== undefined && candidate.defaultAction.actionId === action.actionId
    const setupCommand = candidate?.defaultAction.actionId === action.actionId ? setupCommandFor(candidate.id) : undefined
    const runtimeCommand = trustedRaycastCommands.find(command => candidate?.defaultAction.actionId === action.actionId && candidate.id === command.id)
    const sequence = ++toolSequence
    trustedInvocation = !!(setupCommand || runtimeCommand)
    trustedOpening = false
    // Drain already-sent ready messages before a new intent may own the renderer.
    if (trustedInvocation) closeTrusted()
    const isWorkflowAction = candidate?.sourceExtension === 'Workflow'
    const invocationResultSetId = currentResultSetId
    const candidateId = candidate?.id.slice('ueli-local:'.length)
    const toolId = candidate !== undefined
      && candidate.id === `ueli-local:${candidate.sourceExtension}`
      && action.actionId === candidate.defaultAction.actionId
      && typeof candidateId === 'string'
      && (LAUNCHER_LOCAL_TOOL_IDS as readonly string[]).includes(candidateId)
      ? candidateId as LauncherLocalToolId
      : undefined
    const fileSearchTool = candidate?.id === LAUNCHER_FILE_SEARCH_ACTION_ID
      && candidate.sourceExtension === 'FileSearch'
      && action.actionId === candidate.defaultAction.actionId
    const fileSearchQuery = fileSearchTool ? committedSearchTerm.trim() : ''
    const networkTool = candidate !== undefined
      && (candidate.id === 'ueli-network:DeeplTranslator' || candidate.id === 'ueli-network:WebSearch')
      && candidate.sourceExtension === (candidate.id.endsWith('DeeplTranslator') ? 'DeeplTranslator' : 'WebSearch')
      && action.actionId === candidate.defaultAction.actionId
    const trustTool = candidate !== undefined
      && candidate.id === TRUSTED_RAYCAST_TRUST_RESULT_ID
      && action.actionId === candidate.defaultAction.actionId
    invoking = true
    invokingWorkflow = isWorkflowAction
    invokingInstalledCommand = isInstalledCommand
    if (invocationShortcut) shortcutRun.disabled = true
    installedInvocationView = undefined; installedInvocationSession = undefined
    commandInputs.setBusy(isInstalledCommand)
    if (invokingWorkflow || invokingInstalledCommand) {
      // A search started before invocation may resolve after the workflow owns the UI.
      // Fence its revision before any asynchronous history write or native effect.
      revision += 1
      setWorkflowBusy(true)
      renderResults()
    }
    closeActionMenu(false)
    if (!invokingWorkflow) renderDetails()
    let pending: Promise<LauncherInvokeResult>
    let invocationStarted = false
    try {
      pending = trustedInvocation ? trustedClosePending.then(() => {
        if (sequence !== toolSequence) throw new Error('Extension opening canceled')
        trustedOpening = !!runtimeCommand
        return bridge.invokeAction(action.actionId)
      }) : Promise.resolve(bridge.invokeAction(action.actionId, commandInput))
      invocationStarted = true
    } catch (error) {
      pending = Promise.reject(error)
    }
    // Keep a handler attached while history persistence is pending; the invocation
    // must be reserved before that await, but a fast rejection must stay contained.
    void pending.catch(() => undefined)
    if (isWorkflowAction && invocationStarted) {
      activeCancellation = Object.freeze({ actionId: action.actionId, resultSetId: invocationResultSetId })
      renderDetails()
    }
    const historyPending = fallbackResult || invocationShortcut ? Promise.resolve() : rememberSearch()
    setStatus(messages().invoking(action.description), 'muted')
    try {
      await historyPending
      let result: LauncherInvokeResult
      try { result = await pending }
      finally {
        if (sequence === toolSequence && isInstalledCommand) {
          invokingInstalledCommand = false
          commandInputs.setBusy(false)
          setWorkflowBusy(false)
        }
        if (sequence === toolSequence && isWorkflowAction) {
          invokingWorkflow = false
          activeCancellation = undefined
          cancellationPending = false
          setWorkflowBusy(false)
        }
      }
      if (sequence !== toolSequence) return
      if (!result.ok) {
        if (result.reason === 'linear-registration-required') throw new LinearRegistrationRequiredError()
        if (result.reason === 'linear-action-registration-required') throw new LinearRegistrationRequiredError(true)
        if (invocationShortcut) {
          if (commandShortcut !== invocationShortcut) return
          const epoch = commandShortcutEpoch
          const refreshed = await bridge.commandShortcutRefresh({ intentId: invocationShortcut.intentId, resultSetId: invocationShortcut.resultSetId })
          if (commandShortcut !== invocationShortcut || commandShortcutEpoch !== epoch) return
          commandInputs.clearPasswords()
          presentCommandShortcut(refreshed)
          shortcutMessage.textContent = 'These inputs were refreshed. Review them and run the command again.'
          return
        }
        const refreshed = await renderSearch()
        if (refreshed) setStatus(messages().refreshed, 'muted')
        restoreSearchFocus()
        return
      }
      if (isInstalledCommand) {
        commandInputs.succeeded()
        if (invocationShortcut && commandShortcut === invocationShortcut) await closeCommandShortcut(false)
        const startedView = currentInstalledInvocationView()
        if (startedView) {
          // The ready view may have already focused a field while the launch reply was pending.
          if (!startedView.element.contains(document.activeElement)) startedView.focus()
          return
        }
      }
      if (invocationShortcut) {
        if (!commandShortcut) await renderSearch()
        restoreSearchFocus()
        return
      }
      if (trustedView !== undefined) { trustedView.focus(); return }
      if (setupCommand) { openFirstUse(setupCommand.extensionId); return }
      if (!surfaceSettings.preserveUserInput && !action.preserveUserInput) setSearchValue('')
      if (toolId !== undefined) {
        await openLocalTool(toolId)
        return
      }
      if (fileSearchTool) {
        await openFileSearchTool(fileSearchQuery)
        return
      }
      if (networkTool) {
        await openNetworkTool(candidate!.sourceExtension as 'DeeplTranslator' | 'WebSearch')
        return
      }
      if (trustTool) {
        openTrustedRaycastTrustView()
        return
      }
      setSearchValue(invocationSearchTerm(action))
      await renderSearch()
      restoreSearchFocus()
    } catch (error) {
      if (sequence !== toolSequence) return
      trustedOpening = false
      const needsRegistration = isInstalledCommand && error instanceof LinearRegistrationRequiredError
      const failure = needsRegistration
        ? error.action ? messages().linearActionRegistrationRequired : messages().linearRegistrationRequired
        : messages().invokeFailed(action.description)
      if (isInstalledCommand) {
        const failedView = currentInstalledInvocationView()
        if (failedView && (!userHudOwner || userHudOwner.sessionId === installedInvocationSession)) {
          failedView.dispose(); userView = undefined; userHudOwner = undefined
          activeLocalTool?.remove(); activeLocalTool = undefined; activeLocalToolId = undefined
          for (const element of [searchForm, commandPanel, providerStatuses, results, status, footer]) { element.hidden = false; element.classList.remove('hidden') }
        }
        commandInputs.failed()
      } else setSearchValue(invocationSearchTerm(action))
      if (invocationShortcut) {
        if (commandShortcut === invocationShortcut) {
          shortcutUnavailable = true; shortcutRun.disabled = true
          shortcutMessage.textContent = needsRegistration ? failure : 'Could not run this command. Use the shortcut again to retry.'
          if (!shortcutDialog.open) {
            commandInputs.element.classList.remove('px-5', 'pb-3'); shortcutButtons.before(commandInputs.element)
            try { shortcutDialog.showModal() } catch { cancelCommandShortcut() }
          }
          if (shortcutDialog.open) focusShortcutDialog()
        }
        setStatus(failure, 'error')
        return
      }
      await renderSearch().catch(() => undefined)
      setStatus(cancellationRequested && isWorkflowAction ? messages().canceled : failure, cancellationRequested && isWorkflowAction ? 'muted' : 'error')
      restoreSearchFocus()
    } finally {
      if (sequence === toolSequence) {
        trustedInvocation = false
        invoking = false
        invokingWorkflow = false
        invokingInstalledCommand = false
        installedInvocationView = undefined; installedInvocationSession = undefined
        commandInputs.setBusy(false)
        activeCancellation = undefined
        cancellationPending = false
        cancellationRequested = false
        setWorkflowBusy(false)
        renderDetails()
        if (invocationShortcut && !commandShortcut && currentResultSetId === '') void renderSearch()
        else refreshSearchWhenReady()
      }
    }
  }

  const cancelActiveWorkflow = async (): Promise<void> => {
    const cancellation = activeCancellation
    if (cancellation === undefined || cancellationPending) return
    cancellationRequested = true
    cancellationPending = true
    setStatus(messages().canceling, 'muted')
    renderDetails()
    try {
      await bridge.cancelAction(cancellation.actionId, cancellation.resultSetId)
      setStatus(messages().canceled, 'muted')
    } catch {
      cancellationRequested = false
      setStatus(messages().cancelFailed, 'error')
    } finally {
      cancellationPending = false
      renderDetails()
    }
  }

  const createResultMarker = (item: LauncherPublicResultItem): HTMLImageElement | HTMLSpanElement => {
    const imageUrl = resultMarkerImageUrl(item)
    return imageUrl === undefined ? createFallbackResultMarker(item) : createImageResultMarker(item, imageUrl)
  }

  const resultMarkerImageUrl = (item: LauncherPublicResultItem, mode = appliedThemeMode): string | undefined => {
    const localAsset = Object.hasOwn(LAUNCHER_LOCAL_EXTENSION_ASSET_URLS, item.sourceExtension) && item.imageKey !== undefined
      ? LAUNCHER_LOCAL_EXTENSION_ASSET_URLS[item.sourceExtension as keyof typeof LAUNCHER_LOCAL_EXTENSION_ASSET_URLS]
      : undefined
    const packagedAsset = item.imageKey === undefined
      ? undefined
      : item.imageKey === 'tockcoder' ? './launcher-assets/tockteam-logo.svg'
      : launcherDiscoveryAssetUrl(item.imageKey) ?? launcherFileSearchAssetUrl(item.imageKey) ?? launcherNetworkAssetUrl(item.imageKey) ?? launcherOsAssetUrl(item.imageKey, mode) ?? launcherTerminalAssetUrl(item.imageKey) ?? launcherWorkflowAssetUrl(item.imageKey) ?? trustedRaycastAssetUrl(item.imageKey)
    return isLauncherImageUrl(item.imageUrl) ? item.imageUrl : localAsset ?? packagedAsset
  }

  const createFallbackResultMarker = (item: LauncherPublicResultItem): HTMLSpanElement => {
    const marker = document.createElement('span')
    marker.className = 'launcher-command-row-icon text-[10px] font-semibold'
    marker.setAttribute('aria-hidden', 'true')
    marker.dataset.launcherResultMarker = item.id
    marker.dataset.launcherResultSource = item.sourceExtension
    if (item.imageKey === 'tocktutor') marker.append(icon(Notebook))
    else marker.textContent = item.name.slice(0, 1).toLocaleUpperCase()
    return marker
  }

  const createImageResultMarker = (item: LauncherPublicResultItem, imageUrl: string): HTMLImageElement => {
    const marker = document.createElement('img')
    marker.className = 'launcher-command-row-icon text-[10px] font-semibold'
    marker.setAttribute('aria-hidden', 'true')
    marker.dataset.launcherResultMarker = item.id
    marker.dataset.launcherResultSource = item.sourceExtension
    marker.alt = ''
    marker.src = imageUrl
    marker.onerror = () => {
      if (marker.getAttribute('src') !== imageUrl) return
      marker.replaceWith(createFallbackResultMarker(item))
    }
    return marker
  }

  const updateResultMarker = (marker: HTMLElement, item: LauncherPublicResultItem): void => {
    const imageUrl = resultMarkerImageUrl(item)
    if (imageUrl === undefined) {
      marker.replaceWith(createFallbackResultMarker(item))
      return
    }
    if (!(marker instanceof HTMLImageElement)) {
      marker.replaceWith(createImageResultMarker(item, imageUrl))
      return
    }
    marker.onerror = () => {
      if (marker.getAttribute('src') !== imageUrl) return
      marker.replaceWith(createFallbackResultMarker(item))
    }
    marker.src = imageUrl
  }

  const createBackgroundRefreshIndicator = (item: LauncherPublicResultItem): HTMLSpanElement | undefined => {
    const status = item.backgroundRefresh
    if (status === undefined) return
    const indicator = document.createElement('span')
    indicator.className = 'inline-flex shrink-0 items-center text-muted-foreground'
    indicator.dataset.userRaycastRefreshState = status.state
    indicator.setAttribute('role', 'img')
    const label = `Background Refresh ${status.state === 'on' ? 'On' : status.state === 'off' ? 'Off' : 'Unavailable'}`
    const accessibleLabel = status.error === undefined ? label : `${label}: ${status.error}`
    indicator.setAttribute('aria-label', accessibleLabel)
    indicator.setAttribute('title', accessibleLabel)
    if (status.state === 'unavailable' || status.error !== undefined) {
      indicator.setAttribute('data-tockteam-error-tooltip', '')
      const warning = icon(CircleAlert)
      warning.setAttribute('width', '12')
      warning.setAttribute('height', '12')
      warning.classList.remove('size-[18px]')
      warning.classList.add('size-3', 'text-warning')
      indicator.append(warning)
    } else {
      const dot = document.createElement('span')
      dot.className = 'size-1.5 rounded-full bg-[var(--dsw-alias-state-success-primary,CanvasText)]'
      dot.setAttribute('aria-hidden', 'true')
      if (status.state === 'off') dot.classList.add('opacity-50')
      indicator.append(dot)
    }
    return indicator
  }

  function renderDetails(): void {
    details.replaceChildren()
    footerSelection.replaceChildren()
    const item = selectedItem()
    commandInputs.select(item, currentResultSetId, commandShortcut?.resultSetId === currentResultSetId ? commandShortcut.info : undefined)
    commandPanel.hidden = activeLocalTool !== undefined || item?.commandInput === undefined
    if (item === undefined) return
    const displayName = item.sourceExtension === 'Calculator' && item.id === 'calculator:instantResult'
      ? launcherCalculatorDisplayAnswer(item.name)
      : item.name

    const selectionName = document.createElement('span')
    selectionName.className = 'min-w-0 truncate text-xs text-[var(--dsw-alias-label-secondary,CanvasText)]'
    selectionName.textContent = displayName
    footerSelection.append(createResultMarker(item), selectionName)

    const open = document.createElement('button')
    open.className = 'launcher-command-footer-action'
    open.type = 'button'
    open.disabled = workflowInteractionBlocked()
    open.setAttribute('aria-label', actionLabel(item.defaultAction))
    const openShortcut = actionAriaShortcut(item.defaultAction, true)
    if (openShortcut !== undefined) open.setAttribute('aria-keyshortcuts', openShortcut)
    const openText = document.createElement('span')
    const fallbackResult = currentSections.some(section => section.id === 'fallbacks' && section.items.some(row => row.id === item.id))
    const setupCommand = setupCommandFor(item.id)
    openText.textContent = item.commandInput || fallbackResult || setupCommand
      ? item.defaultAction.description
      : item.sourceExtension === 'Calculator' ? messages().copyAnswer : messages().openCommand
    open.append(openText, createLauncherShortcut('Enter'))
    open.addEventListener('pointerdown', event => {
      // Moving focus finalizes marked text and can replace the pressed button before click.
      if (event.button === 0 && composingSearch && document.activeElement === search) event.preventDefault()
    })
    open.addEventListener('click', () => {
      if (resultControlBlocked(open)) return
      void invoke(item.defaultAction)
    })

    const toggle = document.createElement('button')
    toggle.className = 'launcher-command-footer-action text-[var(--dsw-alias-label-secondary,CanvasText)]'
    toggle.type = 'button'
    toggle.disabled = workflowInteractionBlocked()
    toggle.setAttribute('aria-label', `${messages().actionsFor} ${displayName}`)
    toggle.setAttribute('aria-haspopup', 'menu')
    toggle.setAttribute('aria-expanded', String(actionMenuOpen))
    toggle.setAttribute('aria-controls', 'launcher-actions-menu')
    toggle.setAttribute('aria-keyshortcuts', `${modifier}+K`)
    const toggleText = document.createElement('span')
    toggleText.textContent = messages().actions
    toggle.append(toggleText, createLauncherShortcut(`${isMac ? 'Cmd' : 'Ctrl'}+K`))
    toggle.addEventListener('click', () => {
      if (resultControlBlocked(toggle)) return
      if (!actionMenuOpen) {
        historyOpen = false
        historyPanel.hidden = true
        historyToggle.setAttribute('aria-expanded', 'false')
      }
      actionMenuOpen = !actionMenuOpen
      renderDetails()
      if (actionMenuOpen) details.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
      else restoreSearchFocus()
    })

    const row = document.createElement('div')
    row.className = 'launcher-command-footer-actions'
    row.append(open)
    if (activeCancellation !== undefined && item.sourceExtension === 'Workflow') {
      const cancel = document.createElement('button')
      cancel.className = 'launcher-command-footer-action text-[var(--dsw-alias-label-secondary,CanvasText)]'
      cancel.type = 'button'
      cancel.disabled = cancellationPending
      cancel.dataset.testid = 'tocklauncher-cancel-workflow'
      cancel.setAttribute('aria-label', messages().cancelWorkflow)
      cancel.textContent = messages().cancel
      cancel.addEventListener('click', () => { void cancelActiveWorkflow() })
      row.append(cancel)
    }
    row.append(toggle)
    details.append(row)
    if (!actionMenuOpen) return

    const menu = document.createElement('div')
    menu.className = 'launcher-command-menu bottom-[calc(100%+10px)] right-0'
    menu.id = 'launcher-actions-menu'
    menu.setAttribute('role', 'menu')
    menu.setAttribute('aria-label', `${messages().actionsFor} ${displayName}`)
    const actions = [item.defaultAction, ...(item.additionalActions ?? [])]
    for (const action of actions) {
      const actionButton = document.createElement('button')
      actionButton.className = 'launcher-command-menu-item grid-cols-[18px_minmax(0,1fr)_auto]'
      actionButton.type = 'button'
      actionButton.disabled = workflowInteractionBlocked()
      actionButton.setAttribute('role', 'menuitem')
      actionButton.setAttribute('aria-label', actionLabel(action))
      actionButton.title = action.description
      const ariaShortcut = actionAriaShortcut(action, true)
      if (ariaShortcut !== undefined) actionButton.setAttribute('aria-keyshortcuts', ariaShortcut)
      const description = action.description.toLowerCase()
      const actionIcon = description.includes('favorite')
        ? description.includes('remove') ? StarOff : Star
        : description.includes('exclude') ? Trash2 : ArrowRight
      const actionText = document.createElement('span')
      actionText.className = 'min-w-0 truncate font-medium'
      actionText.textContent = action.description
      actionButton.append(icon(actionIcon), actionText, createLauncherShortcut(action.keyboardShortcut ?? 'Enter'))
      actionButton.addEventListener('click', () => {
        if (resultControlBlocked(actionButton)) return
        void invoke(action)
      })
      menu.append(actionButton)
    }
    menu.addEventListener('keydown', event => {
      const buttons = [...menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')]
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
      let next: number | undefined
      if (event.key === 'ArrowDown') next = (Math.max(index, 0) + 1) % buttons.length
      else if (event.key === 'ArrowUp') next = (Math.max(index, 0) - 1 + buttons.length) % buttons.length
      else if (event.key === 'Home') next = 0
      else if (event.key === 'End') next = buttons.length - 1
      else if (event.key === 'Escape' || event.key === 'Tab') {
        event.preventDefault()
        event.stopPropagation()
        closeActionMenu()
        return
      }
      if (next !== undefined) {
        event.preventDefault()
        buttons[next]?.focus()
      }
    })
    const extensionId = isLauncherExtensionId(item.sourceExtension) ? item.sourceExtension
      : setupCommand?.extensionId ?? trustedRaycastCommands.find(command => command.id === item.id)?.extensionId
    if (extensionId) {
      const settingsAction = document.createElement('button')
      settingsAction.type = 'button'
      settingsAction.className = 'launcher-command-menu-item grid-cols-[18px_minmax(0,1fr)]'
      settingsAction.setAttribute('role', 'menuitem')
      settingsAction.textContent = surfaceSettings.locale === 'zh-CN' ? '扩展设置' : 'Extension Settings'
      settingsAction.prepend(icon(Settings))
      settingsAction.disabled = workflowInteractionBlocked()
      settingsAction.addEventListener('click', () => { if (!resultControlBlocked(settingsAction)) void bridge.openSettings(extensionId).catch(() => undefined) })
      menu.append(settingsAction)
    }
    details.append(menu)
  }

  const renderGroup = (id: string, name: string, items: readonly LauncherPublicResultItem[], start: number): void => {
    if (items.length === 0) return
    const group = document.createElement('li')
    group.className = 'mb-0.5'
    group.setAttribute('role', 'group')
    const heading = document.createElement('h2')
    heading.id = `launcher-group-${id}`
    heading.className = 'launcher-command-group-title'
    heading.textContent = name
    group.setAttribute('aria-labelledby', heading.id)
    const list = document.createElement('ul')
    list.className = 'm-0 list-none p-0'
    list.setAttribute('role', 'presentation')
    for (const [index, item] of items.entries()) {
      const listItem = document.createElement('li')
      listItem.setAttribute('role', 'presentation')
      const button = document.createElement('button')
      const calculator = item.sourceExtension === 'Calculator' && item.id === 'calculator:instantResult'
      const displayName = calculator ? launcherCalculatorDisplayAnswer(item.name) : item.name
      button.className = calculator ? 'launcher-command-row min-h-28 border-border bg-surface-muted px-5 py-4' : 'launcher-command-row'
      if (calculator) button.dataset.testid = 'tocklauncher-calculator-result'
      button.type = 'button'
      button.disabled = workflowInteractionBlocked()
      button.id = `launcher-result-${encodeURIComponent(item.id)}`
      button.dataset.resultId = item.id
      button.title = calculator ? `${displayedTerm} = ${displayName}` : displayName
      button.setAttribute('role', 'option')
      button.setAttribute('aria-selected', String(item.id === selectedItemId))
      button.tabIndex = -1
      const resultIndex = start + index
      if (resultIndex < 9) button.setAttribute('aria-keyshortcuts', `${modifier}+${resultIndex + 1}`)
      const compact = surfaceSettings.searchResultLayout === 'compact'
      if (calculator) {
        const equation = document.createElement('span')
        equation.className = 'grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2'
        const expression = document.createElement('span')
        expression.className = 'col-start-1 row-start-1 min-w-0 truncate text-center text-[22px] font-semibold tabular-nums'
        expression.textContent = displayedTerm
        const equals = document.createElement('span')
        equals.className = 'sr-only'
        equals.textContent = messages().equals
        const answer = document.createElement('strong')
        answer.className = 'col-start-3 row-start-1 min-w-0 truncate text-center text-[26px] font-semibold tabular-nums'
        answer.textContent = displayName
        const captions = launcherCalculatorCaptions(displayedTerm, item.name)
        equation.append(expression)
        if (captions.operation) {
          const operation = document.createElement('small')
          operation.className = 'col-start-1 row-start-2 max-w-full justify-self-center truncate rounded bg-[var(--dsw-alias-bg-layer-3,color-mix(in_srgb,CanvasText_12%,transparent))] px-2 py-0.5 text-[11px] font-medium text-muted-foreground'
          operation.textContent = captions.operation
          equation.append(operation)
        }
        const arrow = icon(ArrowRight)
        arrow.classList.add('col-start-2', 'row-start-1')
        equation.append(arrow, equals, answer)
        if (captions.answerWords) {
          const words = document.createElement('small')
          words.className = 'col-start-3 row-start-2 max-w-full justify-self-center truncate rounded bg-[var(--dsw-alias-bg-layer-3,color-mix(in_srgb,CanvasText_12%,transparent))] px-2 py-0.5 text-[11px] font-medium text-muted-foreground'
          words.textContent = captions.answerWords
          equation.append(words)
        }
        button.append(equation)
      } else {
        const copy = document.createElement('span')
        copy.className = compact ? 'flex min-w-0 flex-1 items-baseline gap-2' : 'min-w-0 flex-1'
        const nameLine = document.createElement('span')
        nameLine.className = compact ? 'contents' : 'flex min-w-0 items-center gap-1'
        const nameElement = document.createElement('strong')
        nameElement.className = compact ? 'min-w-0 max-w-[70%] shrink-0 truncate text-[13px] font-medium tracking-[0.004em]' : 'block truncate text-sm font-medium'
        nameElement.textContent = displayName
        const description = document.createElement('span')
        description.className = compact ? 'min-w-0 flex-1 truncate text-xs font-medium text-[var(--dsw-alias-label-secondary,CanvasText)]' : 'block truncate text-xs text-[var(--dsw-alias-label-secondary,CanvasText)]'
        description.classList.add('launcher-result-hint')
        description.textContent = item.description
        nameLine.append(nameElement)
        const refreshIndicator = createBackgroundRefreshIndicator(item)
        if (refreshIndicator) nameLine.append(refreshIndicator)
        copy.append(nameLine, description)
        if (!compact && item.details !== undefined) {
          const itemDetails = document.createElement('span')
          itemDetails.className = 'launcher-result-hint block truncate text-xs text-[var(--dsw-alias-label-secondary,CanvasText)]'
          itemDetails.textContent = item.details
          copy.append(itemDetails)
        }
        button.append(createResultMarker(item), copy)
      }
      if (!calculator && resultIndex < 9) {
        const shortcut = createLauncherShortcut(`${isMac ? 'Cmd' : 'Ctrl'}+${resultIndex + 1}`)
        shortcut.classList.add('launcher-result-shortcut', 'ml-auto')
        button.append(shortcut)
      }
      button.addEventListener('pointerdown', event => { event.preventDefault() })
      button.addEventListener('click', () => {
        if (resultControlBlocked(button)) return
        const wasActionMenuOpen = actionMenuOpen
        selectedItemId = item.id
        actionMenuOpen = false
        updateSelection()
        if (surfaceSettings.singleClickBehavior === 'invokeSearchResultItem') void invoke(item.defaultAction)
        else if (wasActionMenuOpen) restoreSearchFocus()
      })
      button.addEventListener('dblclick', () => {
        if (resultControlBlocked(button)) return
        if (surfaceSettings.singleClickBehavior !== 'invokeSearchResultItem' && surfaceSettings.doubleClickBehavior === 'invokeSearchResultItem') void invoke(item.defaultAction)
      })
      listItem.append(button)
      list.append(listItem)
    }
    group.append(heading, list)
    results.append(group)
  }

  function renderResults(): void {
    results.replaceChildren()
    const copy = messages()
    let start = 0
    for (const section of currentSections) {
      const name = section.id === 'pinned'
        ? copy.pinned
        : section.id === 'recent'
          ? copy.recent
          : section.id === 'commands'
            ? copy.commands
            : section.id === 'applications'
              ? copy.applications
              : section.id === 'fallbacks' ? copy.fallbacks : copy.results
      if (section.id === 'results' && section.items[0]?.sourceExtension === 'Calculator' && section.items[0]?.id === 'calculator:instantResult') {
        renderGroup('calculator', copy.calculator, section.items.slice(0, 1), start)
        renderGroup('files', copy.files, section.items.slice(1), start + 1)
      } else renderGroup(section.id, name, section.items, start)
      start += section.items.length
    }
    updateSelection()
  }

  async function renderSearch(mode: 'interactive' | 'owned-command' | 'background' | 'input-retry' = 'interactive'): Promise<boolean> {
    const term = committedSearchTerm
    const passive = mode === 'background' || mode === 'input-retry'
    const blocked = () => workflowInteractionBlocked() && !(mode === 'owned-command' && invokingInstalledCommand && !invokingWorkflow && activeCancellation === undefined && !cancellationPending)
    if (blocked() || passive && !canRefreshSearch()) return false
    if (commandShortcut) {
      try { await closeCommandShortcut(true) } catch { return false }
      if (blocked() || commandShortcut) return false
    }
    refreshSearchPending = false
    const currentRevision = ++revision
    pendingImageSearchRevision = currentRevision
    pendingResultImagePatches.clear()
    if (term !== displayedTerm && currentItems.length) {
      // Keep only the selection ID for ranking the next reply. The previous
      // actions must expire before a key or pointer event can reach them.
      actionMenuOpen = false
      if ([results, details, commandPanel].some(panel => panel.contains(document.activeElement))) search.focus()
      currentItems = []
      currentSections = []
      currentResultSetId = ''
      search.setAttribute('aria-expanded', 'false')
      renderResults()
    }
    if (!passive) setStatus(messages().searching, 'muted')
    const preserveSearch = (): false => {
      refreshSearchPending = true
      pendingImageSearchRevision = 0
      pendingResultImagePatches.clear()
      return false
    }
    try {
      const response = await bridge.search(term, {
        fuzziness: surfaceSettings.fuzziness,
        maxSearchResultItems: surfaceSettings.maxSearchResultItems,
        searchEngineId: surfaceSettings.searchEngineId,
      })
      if (currentRevision !== revision) return false
      if (passive && !canRefreshSearch()) return preserveSearch()
      if (blocked()) return false
      const previous = selectedItemId
      currentSections = response.sections.map(section => ({ id: section.id, items: section.items.map(item => ({ ...item })) }))
      currentItems = currentSections.flatMap(section => section.items)
      syncProviderStatuses()
      currentResultSetId = response.resultSetId
      const pendingPatch = pendingResultImagePatches.get(currentResultSetId)
      pendingResultImagePatches.clear()
      pendingImageSearchRevision = 0
      if (pendingPatch) applyResultImagePatch(pendingPatch)
      selectedItemId = launcherSelectedResultId(currentItems, previous, term !== displayedTerm)
      // Limit retries to one round even when the refreshed list selects a different row.
      retriedInputActionId = mode === 'input-retry' ? selectedItem()?.defaultAction.actionId : undefined
      displayedTerm = term
      search.setAttribute('aria-expanded', String(currentItems.length > 0))
      renderResults()
      const error = calculatorActive() ? undefined : response.status.lastError
      const copy = messages()
      if (error) setStatus(error, 'error', currentItems.length ? undefined : copy.searchUnavailable)
      else if (!currentItems.length) setStatus(term.trim() ? copy.tryAnother : copy.searchHint, 'ready', term.trim() ? copy.noResults : copy.startSearch)
      else setStatus(copy.indexed(response.status.indexedItemCount), 'ready')
      document.documentElement.dataset.launcherResultRevision = String(currentRevision)
      return error === undefined
    } catch {
      if (currentRevision !== revision) return false
      if (passive) return preserveSearch()
      if (blocked()) return false
      currentItems = []
      currentSections = []
      currentResultSetId = ''
      pendingResultImagePatches.clear()
      pendingImageSearchRevision = 0
      syncProviderStatuses()
      selectedItemId = ''
      search.setAttribute('aria-expanded', 'false')
      renderResults()
      setStatus(messages().unavailable, 'error', messages().searchUnavailable)
      return false
    }
  }

  launcherThemeRerender = previousMode => {
    if (trustedView !== undefined) { trustedView.refreshTheme(); return }
    if (previousMode === appliedThemeMode) return
    // Keep the selected row, scroll position and open action menu intact.
    const rows = new Map(currentItems.map(item => [item.id, item]))
    for (const marker of resultMarkers()) {
      const item = rows.get(marker.dataset.launcherResultMarker ?? '')
      if (!item || item.sourceExtension !== marker.dataset.launcherResultSource || item.imageKey === undefined) continue
      if (resultMarkerImageUrl(item, previousMode) !== resultMarkerImageUrl(item)) updateResultMarker(marker, item)
    }
  }
  historyToggle.addEventListener('click', () => {
    if (invokingWorkflow || !surfaceSettings.historyEnabled) return
    actionMenuOpen = false
    historyOpen = !historyOpen
    renderDetails()
    historyPanel.hidden = !historyOpen
    historyToggle.setAttribute('aria-expanded', String(historyOpen))
    if (historyOpen) {
      renderHistory()
      historyPanel.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    } else restoreSearchFocus()
  })
  historyPanel.addEventListener('keydown', event => {
    const buttons = [...historyPanel.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')]
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault()
      event.stopPropagation()
      closeHistory()
      return
    }
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const next = event.key === 'ArrowDown'
      ? (Math.max(index, 0) + 1) % buttons.length
      : event.key === 'ArrowUp'
        ? (Math.max(index, 0) - 1 + buttons.length) % buttons.length
        : event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? buttons.length - 1
        : undefined
    if (next !== undefined && buttons.length > 0) {
      event.preventDefault()
      buttons[next]?.focus()
    }
  })
  const scrollbarHideTimers = new WeakMap<HTMLElement, number>()
  root.addEventListener('scroll', event => {
    const target = event.target
    if (!(target instanceof HTMLElement)) return
    target.dataset.scrolling = 'true'
    window.clearTimeout(scrollbarHideTimers.get(target))
    scrollbarHideTimers.set(target, window.setTimeout(() => {
      delete target.dataset.scrolling
      scrollbarHideTimers.delete(target)
    }, 300))
  }, { capture: true, passive: true })
  const commitSearchInput = (): void => {
    // A same-value edit still requests fresh results. Reuse the background
    // refresh rules so a late reply cannot replace a focused action menu.
    if (!commandShortcut && currentItems.length && search.value === displayedTerm && search.value === committedSearchTerm) {
      refreshSearchPending = true
      refreshSearchWhenReady()
      return
    }
    committedSearchTerm = search.value
    if (!workflowInteractionBlocked()) void renderSearch()
  }
  search.addEventListener('compositionstart', () => {
    composingSearch = true
    compositionEcho = undefined
  })
  search.addEventListener('compositionend', () => {
    if (!composingSearch) return
    composingSearch = false
    // Some input methods send a final input event after compositionend.
    const echo = window.setTimeout(() => { if (compositionEcho === echo) compositionEcho = undefined }, 0)
    compositionEcho = echo
    if (committedSearchTerm !== search.value) commitSearchInput()
    else refreshSearchWhenReady()
  })
  search.addEventListener('input', event => {
    if (composingSearch || event.isComposing) return
    const isEcho = compositionEcho !== undefined && event instanceof InputEvent && committedSearchTerm === search.value
    compositionEcho = undefined
    if (!isEcho) commitSearchInput()
  })
  // Preserve native composition before any root, menu, or nested tool shortcut.
  root.addEventListener('keydown', event => {
    if (event.isComposing || event.keyCode === 229 || (event.target === search && composingSearch)) event.stopImmediatePropagation()
  }, { capture: true })
  search.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      if (activeLocalTool !== undefined || trustedInvocation || trustedOpening) closeLocalTool()
      else if (actionMenuOpen) closeActionMenu()
      else if (historyOpen) closeHistory()
      else if (surfaceSettings.hideWindowOn.includes('escapePressed')) void bridge.dismiss().catch(() => undefined)
      return
    }
    if (workflowInteractionBlocked()) return
    if (!event.metaKey && !event.ctrlKey && !event.altKey && (event.key === 'Tab' || !event.shiftKey && event.key === 'ArrowRight' && search.selectionStart === search.value.length && search.selectionEnd === search.value.length)) {
      if (event.shiftKey ? commandInputs.focusLast() : commandInputs.focusFirst()) { event.preventDefault(); return }
    }
    if (hasPrimaryModifier(event) && event.key === ',') {
      event.preventDefault()
      void bridge.openSettings().catch(() => undefined)
      return
    }
    const shortcutAction = selectedItem() === undefined ? undefined : [selectedItem()!.defaultAction, ...(selectedItem()!.additionalActions ?? [])]
      .find(action => action.keyboardShortcut !== undefined && launcherShortcutMatches(event, action.keyboardShortcut, surfacePlatform))
    if (shortcutAction !== undefined) {
      event.preventDefault()
      void invoke(shortcutAction)
      return
    }
    if (event.key === 'ArrowDown' || (hasPrimaryModifier(event) && event.key.toLowerCase() === 'n')) {
      event.preventDefault()
      if (currentItems.length > 0) {
        const index = currentItems.findIndex(item => item.id === selectedItemId)
        selectedItemId = currentItems[(Math.max(index, -1) + 1) % currentItems.length]?.id ?? ''
        updateSelection()
      }
    } else if (event.key === 'ArrowUp' || (hasPrimaryModifier(event) && event.key.toLowerCase() === 'p')) {
      event.preventDefault()
      if (currentItems.length > 0) {
        const index = currentItems.findIndex(item => item.id === selectedItemId)
        selectedItemId = currentItems[(Math.max(index, 0) - 1 + currentItems.length) % currentItems.length]?.id ?? ''
        updateSelection()
      }
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      if (currentItems.length > 0) {
        selectedItemId = currentItems[event.key === 'Home' ? 0 : currentItems.length - 1]?.id ?? ''
        updateSelection()
      }
    } else if (event.key === 'Enter' && !event.repeat && !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey) {
      event.preventDefault()
      const item = selectedItem()
      if (item !== undefined) void invoke(item.defaultAction)
    } else if (hasPrimaryModifier(event) && event.key.toLowerCase() === 'k') {
      event.preventDefault()
      if (selectedItem() === undefined) return
      historyOpen = false
      historyPanel.hidden = true
      historyToggle.setAttribute('aria-expanded', 'false')
      actionMenuOpen = !actionMenuOpen
      renderDetails()
      if (actionMenuOpen) details.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
      else restoreSearchFocus()
    } else if (hasPrimaryModifier(event) && event.key.toLowerCase() === 'f') {
      const action = selectedItem()?.additionalActions?.find(item => /favorite/u.test(item.description.toLowerCase()))
      if (action !== undefined) {
        event.preventDefault()
        void invoke(action)
      }
    } else if (hasPrimaryModifier(event) && event.key === 'Delete') {
      const action = selectedItem()?.additionalActions?.find(item => /exclude/u.test(item.description.toLowerCase()))
      if (action !== undefined) {
        event.preventDefault()
        void invoke(action)
      }
    } else if (hasPrimaryModifier(event) && /^[1-9]$/u.test(event.key)) {
      const item = currentItems[Number(event.key) - 1]
      if (item !== undefined) {
        event.preventDefault()
        selectedItemId = item.id
        updateSelection()
        void invoke(item.defaultAction)
      }
    } else if ((event.key === 'l' || event.key === 'L') && hasPrimaryModifier(event)) {
      event.preventDefault()
      restoreSearchFocus()
    }
  })
  root.addEventListener('keydown', event => {
    if (event.target instanceof Node && commandPanel.contains(event.target) && event.key !== 'Escape') return
    const eventInsideTool = activeLocalTool !== undefined
      && event.target instanceof Node
      && activeLocalTool.contains(event.target)
    if (eventInsideTool && event.key !== 'Escape') return
    if (event.target !== search && !workflowInteractionBlocked() && hasPrimaryModifier(event) && event.key === ',') {
      event.preventDefault()
      void bridge.openSettings().catch(() => undefined)
      return
    }
    if (event.target !== search && !workflowInteractionBlocked()) {
      if (hasPrimaryModifier(event) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (selectedItem() === undefined) return
        historyOpen = false
        historyPanel.hidden = true
        historyToggle.setAttribute('aria-expanded', 'false')
        actionMenuOpen = !actionMenuOpen
        renderDetails()
        if (actionMenuOpen) details.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
        else restoreSearchFocus()
        return
      }
      if (hasPrimaryModifier(event) && event.key.toLowerCase() === 'l') {
        event.preventDefault()
        closeActionMenu(false)
        closeHistory(false)
        restoreSearchFocus()
        return
      }
      if (activeLocalTool === undefined) {
        const item = selectedItem()
        const action = item === undefined ? undefined : [item.defaultAction, ...(item.additionalActions ?? [])]
          .find(candidate => candidate.keyboardShortcut !== undefined && launcherShortcutMatches(event, candidate.keyboardShortcut, surfacePlatform))
        if (action !== undefined) {
          event.preventDefault()
          void invoke(action)
          return
        }
      }
    }
    if (event.key !== 'Escape' || event.target === search) return
    event.preventDefault()
    event.stopPropagation()
    if (event.repeat) return
    if (activeLocalTool !== undefined || trustedInvocation || trustedOpening) closeLocalTool()
    else if (actionMenuOpen) closeActionMenu()
    else if (historyOpen) closeHistory()
    else if (surfaceSettings.hideWindowOn.includes('escapePressed')) void bridge.dismiss().catch(() => undefined)
  })
  document.addEventListener('pointerdown', event => {
    const target = event.target
    const insideToolMenu = target instanceof Element
      && activeLocalTool !== undefined
      && activeLocalTool.contains(target)
      && target.closest('[role="menu"], [aria-haspopup="menu"]') !== null
    if (activeLocalTool !== undefined && !insideToolMenu) {
      activeLocalTool.dispatchEvent(new Event('tockteam-launcher-close-tool-menu'))
    }
    if (!(target instanceof Element)) return
    if (historyOpen && target.closest('#launcher-history, #launcher-history-toggle') === null) closeHistory()
    if (actionMenuOpen && target.closest('#launcher-details') === null) closeActionMenu()
  })
  bridge.onLocale(locale => {
    surfaceSettings = Object.freeze({ ...surfaceSettings, locale })
    history = surfaceSettings.historyEnabled ? [...surfaceSettings.history] : []
    applySurfaceSettings()
    renderHistory()
    renderResults()
  })

  renderHistory()
  const stopShortcutView = bridge.onCommandShortcutView?.((event: LauncherCommandShortcutViewEvent) => {
    if (event.type === 'open') presentCommandShortcut(event)
    else if (commandShortcut?.intentId === event.intentId) {
      void closeCommandShortcut(false).then(() => {
        if (!commandShortcut && !workflowInteractionBlocked()) void renderSearch().then(restoreSearchFocus)
      })
    }
  })
  const stopRefreshSearch = bridge.onRefreshSearch?.(() => {
    refreshSearchPending = true
    refreshSearchWhenReady()
  })
  root.addEventListener('focusin', refreshSearchWhenReady)
  window.addEventListener('pagehide', () => {
    stopRefreshSearch?.(); stopShortcutView?.()
    root.removeEventListener('focusin', refreshSearchWhenReady)
    void closeCommandShortcut(false)
  }, { once: true })
  if (!commandShortcut) await renderSearch()
  setReady(true)
  if (!commandShortcut) search.focus()
}

setReady(false)
void bootstrap().catch(() => { setReady(false) })
