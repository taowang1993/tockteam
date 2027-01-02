import fuzzysort from 'fuzzysort'
import { createUserRaycastActionPanel } from './user-raycast-action-panel.ts'
import { createUserRaycastToasts } from './user-raycast-toast-renderer.ts'
import { createUserRaycastArguments } from './launcher-user-raycast-arguments.ts'
import { createUserRaycastInstallations } from './launcher-user-raycast-installations.ts'
import { createUserRaycastRefreshSettings } from './launcher-user-raycast-refresh-settings.ts'
import { createUserRaycastCommandAliases } from './launcher-user-raycast-command-aliases.ts'
import { createUserRaycastCommandShortcuts } from './launcher-user-raycast-command-shortcuts.ts'
import { createUserRaycastExtensionAppearance } from './launcher-user-raycast-extension-appearance.ts'
import { createUserRaycastCommandVisibility } from './launcher-user-raycast-command-visibility.ts'
import { createUserRaycastExtensionVisibility } from './launcher-user-raycast-extension-visibility.ts'
import { createUserRaycastLauncherVisibility } from './launcher-user-raycast-launcher-visibility.ts'
import { createUserRaycastSavedTextActions } from './launcher-user-raycast-saved-text-actions.ts'
import { createUserRaycastBuildStorage } from './launcher-user-raycast-build-storage.ts'
import { createUserRaycastPreferencesEditor } from './launcher-user-raycast-preferences.ts'
import { createUserRaycastAllDayControl, createUserRaycastField, createUserRaycastSearchAccessory, type UserRaycastField as Field, type UserRaycastFieldNode as Node, type UserRaycastFieldInteraction } from './launcher-user-raycast-fields.ts'
import { isUserRaycastFileNames } from './user-raycast-files.ts'
import { isUserRaycastCalendarDay, userRaycastDate, userRaycastDateKey } from './user-raycast-date.ts'
import { createUserRaycastLocalDateCalendar, type UserRaycastDateExpressionContext } from './user-raycast-date-expression.ts'
import { createUserRaycastDateControl, type UserRaycastDateControl } from './user-raycast-date-renderer.ts'
import { renderUserRaycastDetailMarkdown } from './user-raycast-detail-markdown.ts'
import { USER_RAYCAST_GRID_COLOR_FIELDS, USER_RAYCAST_GRID_IMAGE_FIELDS } from './user-raycast-grid-content.ts'
import { createUserRaycastGridColor, paintUserRaycastGridColor } from './user-raycast-grid-color-renderer.ts'
import { createUserRaycastGridImage, paintUserRaycastGridImage } from './user-raycast-grid-image-renderer.ts'
import { hasUserRaycastItemIcon, userRaycastItemIconContent } from './user-raycast-item-icon.ts'
import { createUserRaycastEmptyView } from './user-raycast-empty-view-renderer.ts'
import { USER_RAYCAST_LIST_ACCESSORY_LIMIT } from './user-raycast-list-accessories.ts'
import { createUserRaycastListAccessory, paintUserRaycastListAccessory } from './user-raycast-list-accessory-renderer.ts'
import { isUserRaycastGridAccessoryProjection } from './user-raycast-grid-accessory.ts'
import { decorateUserRaycastDetailMetadataValue, paintUserRaycastDetailMetadataValue } from './user-raycast-detail-metadata-renderer.ts'
import type { LauncherPreloadBridge } from './launcher-preload-bridge.ts'
import { isUserRaycastViewMessage, type UserRaycastLaunchInfo, type UserRaycastFieldEvent, type UserRaycastFieldValue, type UserRaycastStatus } from './user-raycast-contract.ts'
import type { UserRaycastMessage } from './user-raycast-manager.ts'
import type { UserRaycastPreferenceRequest } from './user-raycast-preference-contract.ts'

import { userRaycastShortcut as actionShortcut, type UserRaycastShortcut as ActionShortcut } from './user-raycast-shortcut.ts'
const dateControlValue = (raw: unknown, type: unknown): { value: string; number: number } => {
  if (typeof raw !== 'string') return { value: '', number: NaN }
  let date: Date
  try { date = userRaycastDate(raw) } catch { return { value: '', number: NaN } }
  const wall = new Date(0)
  wall.setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate())
  wall.setUTCHours(type === 'date' ? 0 : date.getHours(), type === 'date' ? 0 : date.getMinutes(), type === 'date' ? 0 : date.getSeconds(), type === 'date' ? 0 : date.getMilliseconds())
  if (wall.getUTCFullYear() < 1 || !Number.isFinite(wall.getTime())) return { value: '', number: NaN }
  const pad = (value: number, width = 2) => String(value).padStart(width, '0')
  const day = `${pad(wall.getUTCFullYear(), 4)}-${pad(wall.getUTCMonth() + 1)}-${pad(wall.getUTCDate())}`
  const time = `${pad(wall.getUTCHours())}:${pad(wall.getUTCMinutes())}${wall.getUTCSeconds() || wall.getUTCMilliseconds() ? `:${pad(wall.getUTCSeconds())}${wall.getUTCMilliseconds() ? `.${pad(wall.getUTCMilliseconds(), 3)}` : ''}` : ''}`
  return { value: type === 'date' ? day : `${day}T${time}`, number: wall.getTime() }
}
const dateModeValue = (value: string, fullDay: boolean): string => {
  if (!value) return ''
  const day = value.split('T')[0]!
  if (fullDay) return day
  // Choosing a time starts at the first representable instant of that day, including midnight jumps.
  try { return dateControlValue(userRaycastDate(day).toISOString(), 'date_time').value }
  catch { return `${day}T00:00` } // Keep an unrepresentable draft visible for validation and repair.
}

/** Inert native controls only: extension code and React never enter the launcher renderer. */
export function createUserRaycastView(document: Document, bridge: LauncherPreloadBridge, onClose: () => void, options: Readonly<{ presentation?: 'command' | 'feedback'; dateNow?: () => number }> = {}) {
  const dateCalendar = createUserRaycastLocalDateCalendar(), dateNow = options.dateNow ?? Date.now
  const dateContext = (type: unknown, min: unknown, max: unknown): UserRaycastDateExpressionContext => ({ now: dateNow(), calendar: dateCalendar, type: type === 'date' ? 'date' : 'date_time', ...typeof min === 'string' ? { min } : {}, ...typeof max === 'string' ? { max } : {} })
  const element = document.createElement('section')
  element.className = 'flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-4 text-foreground'
  element.setAttribute('aria-label', 'Raycast-Compatible Extensions')
  element.tabIndex = -1
  if (options.presentation === 'feedback') {
    element.dataset.userRaycastFeedback = 'true'
    element.className = 'flex max-h-[40%] min-h-0 flex-none flex-col gap-2 overflow-auto px-4 py-2 text-foreground'
  } else element.dataset.userRaycast = 'true'
  const title = document.createElement('h2')
  title.className = 'm-0 min-w-0 truncate text-sm font-semibold'
  title.textContent = 'Raycast-Compatible Extensions'
  const subtitle = document.createElement('p')
  subtitle.className = 'm-0 text-sm text-muted-foreground'
  subtitle.textContent = 'Choose a built folder or fetch one public source command. Building public source requires npm on your computer; installation does not prove compatibility.'
  const warning = document.createElement('p')
  warning.className = 'm-0 text-sm text-warning'
  warning.textContent = 'Approved extensions run as local programs and can access files, the network, and processes using your account. A separate process is not a security sandbox.'
  const sourceInputs = document.createElement('div')
  sourceInputs.className = 'flex flex-wrap gap-2'
  const sourceInput = (name: string, example: string): HTMLInputElement => {
    const label = document.createElement('label')
    label.className = 'flex min-w-0 flex-1 flex-col gap-1 text-sm'
    label.textContent = name
    const input = document.createElement('input')
    input.type = 'text'; input.maxLength = 64; input.placeholder = example; input.setAttribute('aria-label', name)
    input.className = 'min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring'
    label.append(input); sourceInputs.append(label)
    return input
  }
  const extensionInput = sourceInput('Public Extension', 'uuid-generator')
  const commandInput = sourceInput('Command Name', 'generate')
  const sourceSummary = document.createElement('div')
  sourceSummary.className = 'min-w-0 break-words text-sm text-muted-foreground'
  const summary = document.createElement('div')
  summary.className = 'min-w-0 break-words text-sm text-muted-foreground'
  const commandSubtitle = document.createElement('p')
  commandSubtitle.className = 'm-0 min-w-0 whitespace-pre-wrap break-words text-sm text-muted-foreground'
  commandSubtitle.dataset.userRaycastCommandSubtitle = 'true'; commandSubtitle.hidden = true
  commandSubtitle.setAttribute('role', 'status'); commandSubtitle.setAttribute('aria-live', 'polite'); commandSubtitle.setAttribute('aria-atomic', 'true')
  const controls = document.createElement('div')
  controls.className = 'flex flex-wrap gap-2'
  const rendered = document.createElement('div')
  // Keep the command scrollable even when the Local Extensions controls fill the window.
  rendered.className = options.presentation ? '-mx-1 min-h-0 overflow-auto px-1 py-1' : 'max-h-full shrink-0 overflow-auto'
  const gridColorError = { selector: '[data-grid-color-error]', message: 'This Grid color cannot be displayed.' }
  const gridImageError = { selector: '[data-grid-image-error]', message: 'This Grid image cannot be displayed.' }
  const gridAccessoryError = { selector: '[data-grid-accessory-error]', message: 'An extension Grid accessory could not be displayed.' }
  const itemIconError = { selector: '[data-item-icon-error]', message: 'This item icon cannot be displayed.' }
  const listAccessoryError = { selector: '[data-list-accessory-error]', message: 'These item accessories cannot be displayed.' }
  const actionIconError = { selector: '[data-action-icon-error]', message: 'This action icon cannot be displayed.' }
  const detailMetadataError = { selector: '[data-detail-metadata-error]', message: 'Some Detail metadata could not be displayed.' }
  const formChoiceIconError = { selector: 'form [data-dropdown-icon-error]', message: 'Some choice icons could not be displayed.' }
  const filterIconError = { selector: '[data-dropdown-icon-error]:not(form *)', message: 'Some filter icons could not be displayed.' }
  const emptyImageError = { selector: '[data-empty-image-error]', message: 'Some empty view artwork could not be displayed.' }
  const artworkErrors = [gridColorError, gridImageError, gridAccessoryError, itemIconError, listAccessoryError,
    actionIconError, detailMetadataError, formChoiceIconError, filterIconError, emptyImageError]
  type ArtworkError = (typeof artworkErrors)[number]
  let accessoryClock: ReturnType<typeof setInterval> | undefined
  const stopAccessoryClock = (): void => { clearInterval(accessoryClock); accessoryClock = undefined }
  const syncAccessoryClock = (): void => {
    const dated = !disposed && active !== undefined && rendered.isConnected && rendered.querySelector('[data-accessory-date]') !== null
    if (!dated) stopAccessoryClock()
    else if (accessoryClock === undefined) accessoryClock = setInterval(() => {
      if (disposed || active === undefined || !rendered.isConnected) { stopAccessoryClock(); return }
      for (const entry of rendered.querySelectorAll<HTMLElement>('[data-accessory-date]')) paintUserRaycastListAccessory(entry)
    }, 60000)
  }
  const themeObserver = new document.defaultView!.MutationObserver(() => {
    if (disposed) return
    for (const swatch of rendered.querySelectorAll<HTMLElement>('[data-grid-color-light]')) paintUserRaycastGridColor(swatch)
    for (const image of element.querySelectorAll<HTMLElement>('[data-grid-image-light]')) paintUserRaycastGridImage(image)
    for (const entry of rendered.querySelectorAll<HTMLElement>('[data-slot="list-accessory"]')) paintUserRaycastListAccessory(entry)
    for (const entry of rendered.querySelectorAll<HTMLElement>('[data-slot="detail-metadata-value"]')) paintUserRaycastDetailMetadataValue(entry)
  })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
  const feedback = document.createElement('p')
  feedback.className = 'm-0 text-sm text-muted-foreground empty:-mb-3'
  feedback.setAttribute('role', 'status')
  feedback.setAttribute('aria-live', 'polite')
  let feedbackRevision = 0
  let linearSignInFeedback: number | undefined
  let artworkFeedback: { revision: number; error: ArtworkError } | undefined
  const setFeedback = (text: string, role?: 'status' | 'alert'): void => {
    feedbackRevision++
    const row = rendered.querySelector<HTMLElement>('[aria-selected="true"]'), bounds = row?.getBoundingClientRect(), viewport = rendered.getBoundingClientRect()
    const visible = bounds !== undefined && bounds.top >= viewport.top && bounds.bottom <= viewport.bottom
    feedback.textContent = text
    if (role) feedback.setAttribute('role', role)
    if (visible) row?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }
  const reportArtworkError = (error: ArtworkError): void => {
    setFeedback(error.message, 'alert')
    artworkFeedback = { revision: feedbackRevision, error }
  }
  const hasArtworkError = ({ selector }: ArtworkError): boolean =>
    Boolean(rendered.querySelector(selector) || actionsMenu?.element.querySelector(selector))
  const reconcileArtworkFeedback = (): void => {
    if (artworkFeedback?.revision !== feedbackRevision || hasArtworkError(artworkFeedback.error)) return
    const remaining = artworkErrors.find(hasArtworkError)
    if (remaining) reportArtworkError(remaining)
    else setFeedback('', 'status')
  }
  const close = document.createElement('button')
  close.type = 'button'; close.textContent = 'Back to Search'; close.className = 'launcher-command-footer-action'
  const header = document.createElement('header')
  header.className = 'launcher-command-header -mx-4 -mt-4 justify-between'
  header.append(title, close)
  close.addEventListener('click', () => goBack())
  const argumentInputs = createUserRaycastArguments(document, () => controls.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')?.click())
  let preferencesBusy = false, recordingBusy = false, storageBusy = false
  let preferenceRequest: UserRaycastPreferenceRequest | undefined
  const preferenceControl = document.createElement('button')
  preferenceControl.type = 'button'; preferenceControl.textContent = 'Edit Preferences'; preferenceControl.dataset.userRaycastAction = 'preferences'
  preferenceControl.className = 'rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'
  preferenceControl.addEventListener('click', () => {
    if (!disposed && !busy && !recordingBusy && !storageBusy && !preferencesBusy && preferenceRequest && preferenceControl.isConnected) void preferences.open(preferenceRequest)
  })
  const preferences = createUserRaycastPreferencesEditor(document, bridge, {
    busy: (value, operation) => { preferencesBusy = value && operation !== 'load'; if (!disposed) paint() },
    closed: () => { if (!disposed) { paint(); controls.querySelector<HTMLButtonElement>('[data-user-raycast-action="preferences"]')?.focus() } },
    saved: () => { if (!disposed) { running = active = undefined; acceptViews = false; retireView(); argumentInputs.clearPasswords() } },
  })
  const installations = createUserRaycastInstallations(document, request => {
    if (busy || recordingBusy || storageBusy || preferencesBusy || disposed) return
    void execute(async () => {
      selecting = true
      try {
        const next = await bridge.userRaycastSelect(request)
        if (!disposed) { applyInstallation(next); reviewed = reviewedSource = removing = false }
      } catch (error) {
        if (!disposed) {
          try {
            const next = await bridge.userRaycastState()
            if (!disposed) {
              if (next.selectedId !== state.selectedId || next.digest !== state.digest) { applyInstallation(next); reviewed = reviewedSource = removing = false }
              else state = next
            }
          } catch { /* Retain drafts if refreshing also fails. */ }
          installations.update(state, true); installations.reset()
        }
        throw error
      } finally { selecting = false }
    })
  })
  const reloadDetails = () => {
    if (disposed || busy || recordingBusy || storageBusy || preferencesBusy || preferences.opened) return
    void execute(async () => {
      const operation = operationRevision
      let next: UserRaycastStatus
      try { next = await bridge.userRaycastState() }
      catch (error) { if (!disposed && operation === operationRevision) markRefreshSettingsUnavailable(); throw error }
      if (disposed || operation !== operationRevision) return
      if (next.selectedId !== state.selectedId || next.digest !== state.digest || next.enabled !== state.enabled || next.installed !== state.installed) applyInstallation(next)
      else {
        if (next.candidate?.digest !== state.candidate?.digest || next.sourceCandidate?.digest !== state.sourceCandidate?.digest) reviewed = reviewedSource = removing = false
        state = next
      }
    })
  }
  const savedTextActions = createUserRaycastSavedTextActions(document, async request => {
    if (disposed || busy || preferencesBusy || preferences.opened) throw Error('Saved text actions are unavailable')
    await execute(async () => {
      const operation = operationRevision
      const next = await bridge.userRaycastSavedTextActionRemove(request)
      if (!disposed && operation === operationRevision) applyInstallationMetadata(next)
    }, { rethrow: true })
  }, reloadDetails)
  const buildStorage = createUserRaycastBuildStorage(document, {
    list: request => bridge.userRaycastBuildStorageList(request),
    measure: request => bridge.userRaycastBuildStorageMeasure(request),
    remove: request => bridge.userRaycastBuildStorageRemove(request),
  }, value => { storageBusy = value; if (!disposed) paint() })
  const launcherVisibility = createUserRaycastLauncherVisibility(document, async request => {
    if (disposed || busy || preferencesBusy || preferences.opened) throw Error('The visibility editor is unavailable')
    await execute(async () => {
      const operation = operationRevision
      const next = await bridge.userRaycastLauncherVisibilityUpdate(request)
      if (!disposed && operation === operationRevision) applyInstallationMetadata(next)
    }, { rethrow: true })
  }, reloadDetails)
  const commandAliases = createUserRaycastCommandAliases(document, async request => {
    if (disposed || busy || preferencesBusy || preferences.opened) throw Error('The nickname editor is unavailable')
    await execute(async () => {
      const operation = operationRevision
      const next = await bridge.userRaycastCommandAliasUpdate(request)
      if (!disposed && operation === operationRevision) applyInstallationMetadata(next)
    }, { rethrow: true })
  }, reloadDetails)
  const commandShortcuts = createUserRaycastCommandShortcuts(document, async request => {
    if (disposed || busy || preferencesBusy || preferences.opened) throw Error('The shortcut editor is unavailable')
    await execute(async () => {
      const operation = operationRevision
      const next = await bridge.userRaycastCommandShortcutUpdate(request)
      if (disposed || operation !== operationRevision || state.selectedId !== request.id || state.digest !== request.digest) throw Error('The shortcut editor changed. Reload its details.')
      applyInstallationMetadata(next)
    }, { rethrow: true })
  }, reloadDetails, {
    ...((['userRaycastCommandShortcutRecordingBegin', 'userRaycastCommandShortcutRecordingEnd', 'userRaycastCommandShortcutRecordingAck', 'onUserRaycastCommandShortcutRecordingView'] as const)
      .every(method => typeof bridge[method] === 'function') ? { recording: bridge } : {}),
    onRecordingChange: value => { recordingBusy = value; if (!disposed) paint() },
  })
  const assertAppearanceEditor = (): void => {
    if (disposed || busy || storageBusy || preferencesBusy || preferences.opened) throw Error('The icon editor is unavailable')
  }
  const extensionAppearance = createUserRaycastExtensionAppearance(document, {
    catalog: async request => { assertAppearanceEditor(); return bridge.userRaycastSymbolCatalog(request) },
    preview: async appearance => { assertAppearanceEditor(); return bridge.userRaycastSymbolPreview(appearance) },
    save: async request => {
      assertAppearanceEditor()
      let confirmed: UserRaycastStatus | undefined
      await execute(async () => {
        const operation = operationRevision
        const next = await bridge.userRaycastExtensionAppearanceUpdate(request)
        if (disposed || operation !== operationRevision || state.selectedId !== request.id || state.digest !== request.digest) throw Error('The icon editor changed. Reload its details.')
        // Appearance replies refresh selected metadata; keep the independent source review on screen.
        const sourceCandidate = next.sourceCandidate ?? state.sourceCandidate
        state = confirmed = sourceCandidate ? { ...next, sourceCandidate } : next
      }, { rethrow: true })
      if (!confirmed) throw Error('The icon choice could not be confirmed. Reload its details.')
      return confirmed
    },
    reload: async () => {
      assertAppearanceEditor()
      let confirmed: UserRaycastStatus | undefined
      await execute(async () => {
        const operation = operationRevision
        const next = await bridge.userRaycastState()
        if (disposed || operation !== operationRevision) throw Error('The icon editor changed. Reload its details.')
        if (next.selectedId !== state.selectedId || next.digest !== state.digest || next.enabled !== state.enabled || next.installed !== state.installed) applyInstallation(next)
        else state = next
        confirmed = next
      }, { rethrow: true })
      if (!confirmed) throw Error('The icon details could not be confirmed. Try again.')
      return confirmed
    },
  })
  const appearanceRegion = document.createElement('div')
  appearanceRegion.className = 'min-w-0'
  appearanceRegion.append(extensionAppearance.element)
  const extensionVisibility = createUserRaycastExtensionVisibility(document, async request => {
    if (disposed || busy || preferencesBusy || preferences.opened) throw Error('The visibility editor is unavailable')
    await execute(async () => {
      const operation = operationRevision
      const next = await bridge.userRaycastExtensionVisibilityUpdate(request)
      if (!disposed && operation === operationRevision) applyInstallationMetadata(next)
    }, { rethrow: true })
  }, reloadDetails)
  const commandVisibility = createUserRaycastCommandVisibility(document, async request => {
    if (disposed || busy || preferencesBusy || preferences.opened) throw Error('The visibility editor is unavailable')
    await execute(async () => {
      const operation = operationRevision
      const next = await bridge.userRaycastCommandVisibilityUpdate(request)
      if (!disposed && operation === operationRevision) applyInstallationMetadata(next)
    }, { rethrow: true })
  }, reloadDetails, extensionVisibility.element)
  const refreshSettings = createUserRaycastRefreshSettings(document, (selection, command, enabled) => {
    if (disposed || busy || preferencesBusy || preferences.opened) return
    void execute(async () => {
      const operation = operationRevision
      try {
        const next = await bridge.userRaycastMutate(enabled ? 'enable-background-refresh' : 'disable-background-refresh', selection, command)
        if (!disposed && operation === operationRevision) applyInstallation(next)
      } catch (error) {
        if (!disposed && operation === operationRevision) {
          try { const next = await bridge.userRaycastState(); if (!disposed && operation === operationRevision) applyInstallation(next) }
          catch { if (!disposed && operation === operationRevision) markRefreshSettingsUnavailable() }
        }
        throw error
      }
    })
  }, reloadDetails)
  if (options.presentation === 'feedback') element.append(feedback)
  else if (options.presentation === 'command') element.append(header, commandSubtitle, preferences.element, feedback, rendered)
  else element.append(header, subtitle, warning, installations.element, sourceInputs, sourceSummary, summary, commandSubtitle, argumentInputs.element, controls, buildStorage.element, launcherVisibility.element, savedTextActions.element, commandVisibility.element, commandAliases.element, commandShortcuts.element, appearanceRegion, refreshSettings.element, preferences.element, feedback, rendered)
  let state: UserRaycastStatus = { digest: '', enabled: false, hasPrevious: false, installed: false }
  let busy = false, selecting = false, acceptViews = true
  let operationRevision = 0
  let running: { sessionId: string; launch: UserRaycastLaunchInfo; mode: 'view' | 'no-view' | 'menu-bar' } | undefined
  const runtimeMode = () => running?.mode ?? state.mode
  let reviewed = false
  let reviewedSource = false
  let removing = false
  let active: { extensionId: string; sessionId: string; revision: number } | undefined
  let completedRun: { text: string; role: 'status' | 'alert' } | undefined
  let dismissFeedbackOnSettlement = false
  const dismissSettledFeedback = (): void => {
    if (!disposed && !active && dismissFeedbackOnSettlement) onClose()
  }
  const dismissWhenSettled = (): void => {
    if (options.presentation !== 'feedback') return
    dismissFeedbackOnSettlement = true
    dismissSettledFeedback()
  }
  let searchText = ''
  let collectionPage = 0
  let navigationEventId: string | undefined, navigationKey = 0, navigationDepth = 0, searchRequest = 0
  let selectedItem: string | null = null, selectionSeed: string | undefined, reportedSelection: string | null | undefined
  let selectionEventId: string | undefined, acknowledgedSearch = false
  let selectionInFlight: { sessionId: string; screen: number; value: string | null } | undefined
  let selectionItems = new Set<string>(), collectionFailure: string | undefined
  const screenPositions: Array<{ scroll: number; page: number; item: string | null; seed?: string; accessory?: { id: string; query: string; seeded: boolean } }> = []
  let searchAccessory: Field | undefined
  let disposed = false
  let formMode = false
  let actionPending = false
  let actionRoot: Node | undefined
  let actionsMenu: ReturnType<typeof createUserRaycastActionPanel> | undefined
  let fieldSequence = 0
  let submenuSequence = 0
  let queuedFields = 0
  const maxQueuedFields = 32
  let fieldQueue = Promise.resolve()
  const fieldFailures = new Map<string, Readonly<{ error: Error; staleNotificationRevision?: number }>>()
  let fieldFeedback: Error | undefined
  const clearFieldFailure = (key: string): void => {
    const previous = fieldFailures.get(key); fieldFailures.delete(key)
    if (!previous || previous.error !== fieldFeedback) return
    fieldFeedback = [...fieldFailures.values()].at(-1)?.error
    if (feedback.textContent === previous.error.message.slice(0, 512)) setFeedback(fieldFeedback?.message.slice(0, 512) ?? '', fieldFeedback ? 'alert' : 'status')
  }
  const fields = new Map<string, Field>()
  const forms = new Map<string, { element: HTMLFormElement; group: HTMLElement; actions: HTMLElement; initialFocusPending: boolean }>()
  type FormFocus = { control: HTMLElement; formId: string; sessionId: string }
  let lastFormFocus: FormFocus | undefined
  let pendingFormActionFocus: { sessionId: string; screen: number; formId: string; actions: HTMLElement; actionId: string } | undefined
  const createButton = (text: string, action: string, onClick: () => void, disabled = false): HTMLButtonElement => {
    const result = document.createElement('button')
    result.type = 'button'; result.textContent = text; result.dataset.userRaycastAction = action
    result.className = 'rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'
    result.disabled = disabled || busy || recordingBusy || storageBusy || preferencesBusy
    result.addEventListener('click', () => {
      if (busy || recordingBusy || storageBusy || preferencesBusy || disposed || !result.isConnected) return
      onClick()
    })
    return result
  }
  const button = (text: string, action: string, run: () => Promise<unknown> | void, disabled = false): HTMLButtonElement =>
    createButton(text, action, () => { void execute(run) }, disabled)
  // Some composition keys arrive without isComposing. Only the control editing the draft owns them.
  const composing = new WeakSet<EventTarget>()
  const searchHandlers = new WeakMap<HTMLInputElement, AbortController>()
  const inputMethodOwnsKey = (event: KeyboardEvent): boolean =>
    event.isComposing || event.keyCode === 229 || event.getModifierState('AltGraph') || (event.target !== null && composing.has(event.target))
  const actionShortcuts = new WeakMap<HTMLButtonElement, ActionShortcut>()
  const setActionPresentation = (control: HTMLButtonElement, props: Node['props'], formPrimary = false): void => {
    const label = control.textContent ?? ''
    const warningColor = props.style === 'destructive' ? 'var(--dsw-alias-state-error-primary)' : undefined
    if (hasUserRaycastItemIcon(props)) {
      const icon = document.createElement('span'), sessionId = active?.sessionId
      icon.dataset.slot = 'action-icon'; icon.setAttribute('aria-hidden', 'true')
      icon.style.width = icon.style.height = '16px'; icon.className = 'inline-flex shrink-0 items-center justify-center'
      const fail = (): void => {
        icon.dataset.actionIconError = 'true'
        reportArtworkError(actionIconError)
      }
      try {
        icon.append(createUserRaycastGridImage(document, { ...userRaycastItemIconContent(props), title: '' }, 'contain', () => !disposed && active?.sessionId === sessionId, {
          failed: fail,
          recovered: () => { delete icon.dataset.actionIconError; reconcileArtworkFeedback() },
        }, 'span', warningColor ? { templateColor: warningColor } : undefined))
      } catch { icon.textContent = '?'; fail() }
      control.classList.add('inline-flex', 'items-center', 'gap-2'); control.prepend(icon); control.setAttribute('aria-label', label)
    }
    if (warningColor) {
      control.style.color = warningColor
      control.setAttribute('aria-description', 'Destructive Action')
    }
    const windows = /^win/i.test(document.defaultView!.navigator.platform)
    const shortcut = actionShortcut(props.shortcut, windows)
    const modifier = windows ? 'Control' : 'Meta'
    const hints: Array<{ aria: string; label: string }> = []
    if (formPrimary) hints.push({ aria: modifier + '+Enter', label: windows ? 'Ctrl ↵' : '⌘ ↵' })
    if (shortcut && !(formPrimary && shortcut.aria === modifier + '+K')) {
      actionShortcuts.set(control, shortcut)
      if (shortcut.aria !== hints[0]?.aria) hints.push(shortcut)
    }
    if (!hints.length) return
    control.setAttribute('aria-label', label)
    control.setAttribute('aria-keyshortcuts', hints.map(hint => hint.aria).join(' '))
    for (const hint of hints) {
      const badge = document.createElement('kbd')
      badge.setAttribute('aria-hidden', 'true'); badge.className = 'ml-2 text-xs text-muted-foreground'; badge.textContent = hint.label
      control.append(badge)
    }
  }
  const toasts = createUserRaycastToasts(document, {
    dismiss: async (frame, current) => {
      if (disposed || active?.sessionId !== frame.sessionId || !current()) throw new Error('Toast is no longer visible')
      await bridge.userRaycastEvent({ sessionId: frame.sessionId, revision: active.revision, eventId: 'toast-dismiss', kind: 'toastDismiss', toastId: frame.toastId, toastRevision: frame.toastRevision })
    },
    restoreFocus: () => { (rendered.querySelector<HTMLElement>('[aria-label="Search Extension"]') ?? close).focus() },
    run: async (frame, action, current) => {
      // A reply must not wait behind the action or field callback that is awaiting it.
      if (disposed || active?.sessionId !== frame.sessionId || !current()) throw new Error('Toast action is no longer visible')
      await bridge.userRaycastEvent({ sessionId: frame.sessionId, revision: active.revision, eventId: action.eventId, kind: 'toastAction', toastId: frame.toastId, toastRevision: frame.toastRevision })
    },
    decorate: (control, action) => setActionPresentation(control, { title: action.title, ...(action.shortcut === undefined ? {} : { shortcut: action.shortcut }) }),
    error: error => { if (!disposed) setFeedback(String(error).slice(0, 512), 'alert') },
  })
  element.append(toasts.element)
  const execute = async (action: () => Promise<unknown> | void, execution: Readonly<{ rethrow?: boolean }> = {}): Promise<void> => {
    if (recordingBusy || storageBusy) { if (execution.rethrow) throw Error(recordingBusy ? 'Finish recording the shortcut first.' : 'Wait for build storage to finish.'); return }
    const argumentFocus = argumentInputs.element.contains(document.activeElement) ? document.activeElement as HTMLElement : undefined
    const installationFocus = installations.element.contains(document.activeElement)
    const refreshFocus = refreshSettings.element.contains(document.activeElement) ? document.activeElement as HTMLElement : undefined
    const aliasFocus = commandAliases.element.contains(document.activeElement) ? document.activeElement as HTMLElement : undefined
    const shortcutFocus = commandShortcuts.element.contains(document.activeElement) ? document.activeElement as HTMLElement : undefined
    const appearanceFocus = extensionAppearance.element.contains(document.activeElement) ? document.activeElement as HTMLElement : undefined
    const visibilityFocus = commandVisibility.element.contains(document.activeElement) ? document.activeElement as HTMLElement : undefined
    const launcherVisibilityFocus = launcherVisibility.element.contains(document.activeElement) ? document.activeElement as HTMLElement : undefined
    const savedTextActionsFocus = savedTextActions.element.contains(document.activeElement) ? document.activeElement as HTMLElement : undefined
    const storageFocus = buildStorage.element.contains(document.activeElement) ? document.activeElement as HTMLElement : undefined
    const feedbackAtStart = feedbackRevision, operation = ++operationRevision
    busy = true; paint()
    try { await action(); if (!disposed && operation === operationRevision && feedbackRevision === feedbackAtStart && (!state.enabled || runtimeMode() !== 'menu-bar') && !(runtimeMode() === 'no-view' && active) && !artworkErrors.some(hasArtworkError)) setFeedback('') }
    catch (error) {
      if (!disposed && operation === operationRevision) setFeedback(error instanceof Error ? error.message.slice(0, 512) : 'Extension operation failed', 'alert')
      if (execution.rethrow) throw error
    } finally {
      if (!disposed && operation === operationRevision) {
        busy = false; paint()
        if (document.activeElement === document.body) {
          if (argumentFocus?.isConnected) argumentFocus.focus()
          else if (storageFocus?.isConnected && !storageFocus.matches(':disabled') && !storageFocus.closest('[hidden]')) storageFocus.focus()
          else if (storageFocus) buildStorage.focus()
          else if (launcherVisibilityFocus?.isConnected) launcherVisibilityFocus.focus()
          else if (savedTextActionsFocus?.isConnected) savedTextActionsFocus.focus()
          else if (savedTextActionsFocus) savedTextActions.focus()
          else if (visibilityFocus?.isConnected) visibilityFocus.focus()
          else if (aliasFocus?.isConnected) aliasFocus.focus()
          else if (shortcutFocus?.isConnected && !shortcutFocus.matches(':disabled') && !shortcutFocus.closest('[hidden]')) shortcutFocus.focus()
          else if (appearanceFocus?.isConnected && !appearanceFocus.matches(':disabled') && !appearanceFocus.closest('[hidden]')) appearanceFocus.focus()
          else if (appearanceFocus) extensionAppearance.focus()
          else if (refreshFocus?.isConnected && refreshSettings.element.contains(refreshFocus)) refreshFocus.focus()
          else if (refreshFocus) refreshSettings.focus()
          else if (installationFocus) installations.focus()
        }
      }
    }
  }
  const paintSubtitle = (): void => {
    const launch = running?.launch ?? state.launch
    commandSubtitle.hidden = !launch?.subtitle || !running && !state.installed
    commandSubtitle.textContent = launch?.subtitle ?? ''
  }
  const paint = (): void => {
    const interactionBusy = busy || recordingBusy || storageBusy
    title.textContent = running?.launch.title ?? 'Raycast-Compatible Extensions'
    installations.update(state, interactionBusy || preferencesBusy)
    preferences.setBlocked(interactionBusy)
    rendered.hidden = preferences.opened
    rendered.inert = recordingBusy || storageBusy; toasts.element.inert = recordingBusy || storageBusy
    extensionInput.disabled = commandInput.disabled = interactionBusy || preferencesBusy
    actionsMenu?.setBlocked(interactionBusy || preferencesBusy || preferences.opened || actionPending || !active)
    if (preferences.opened) actionsMenu?.close(false)
    toasts.setBlocked(recordingBusy || storageBusy || !active || preferences.opened)
    paintSubtitle()
    if (options.presentation) return
    buildStorage.update({ blocked: busy || recordingBusy || preferencesBusy || preferences.opened, visible: !preferences.opened })
    launcherVisibility.update(state, interactionBusy || preferencesBusy || preferences.opened)
    if (preferences.opened) launcherVisibility.element.hidden = true
    savedTextActions.update(state, interactionBusy || preferencesBusy || preferences.opened)
    if (preferences.opened) savedTextActions.element.hidden = true
    extensionVisibility.update(state, interactionBusy || preferencesBusy || preferences.opened)
    if (preferences.opened) extensionVisibility.element.hidden = true
    commandVisibility.update(state, interactionBusy || preferencesBusy || preferences.opened)
    if (preferences.opened) commandVisibility.element.hidden = true
    commandAliases.update(state, interactionBusy || preferencesBusy || preferences.opened)
    if (preferences.opened) commandAliases.element.hidden = true
    commandShortcuts.update(state, busy || storageBusy || preferencesBusy || preferences.opened)
    if (preferences.opened) commandShortcuts.element.hidden = true
    appearanceRegion.hidden = preferences.opened
    extensionAppearance.update(state, interactionBusy || preferencesBusy || preferences.opened)
    appearanceRegion.hidden = preferences.opened || extensionAppearance.element.hidden
    refreshSettings.update(state, interactionBusy || preferencesBusy || preferences.opened)
    if (preferences.opened) refreshSettings.element.hidden = true
    argumentInputs.update(state.launch, interactionBusy || preferencesBusy || !state.installed || !state.enabled, state.launchError)
    if (preferences.opened) argumentInputs.element.hidden = true
    argumentInputs.element.style.display = argumentInputs.element.hidden ? 'none' : ''
    if (!state.enabled || !state.installed) argumentInputs.clearPasswords()
    argumentInputs.element.setAttribute('aria-busy', String(interactionBusy))
    controls.replaceChildren()
    const candidate = state.candidate
    const source = state.sourceCandidate
    sourceSummary.textContent = source ? `Public Source: ${source.title} · ${source.extensionId} / ${source.command} · MIT (declared) · ${source.files} files · Revision: ${source.revision} · Source SHA-256: ${source.digest} · ${source.source}. Review this exact source before building. Compatibility is not guaranteed.` : 'No public source selected.'
    summary.textContent = candidate ? `${state.installed ? `Current Installed SHA-256: ${state.digest}. ` : ''}${candidate.title} · ${candidate.extensionId} / ${candidate.command} · Version: ${candidate.version ?? 'not specified'} · License: ${candidate.license ?? 'not specified'} · Declared source: ${candidate.source ?? 'chosen local folder'} · SHA-256: ${candidate.digest}. These declarations and compatibility have not been verified by TockTeam.` : state.installed ? `Installed digest: ${state.digest}` : 'No built extension selected.'
    controls.append(button('Fetch Public Source', 'source-prepare', async () => {
      await bridge.userRaycastSourcePrepare({ extensionId: extensionInput.value.trim(), command: commandInput.value.trim() })
      state = await bridge.userRaycastState(); reviewedSource = false
    }))
    if (source) {
      const label = document.createElement('label')
      label.className = 'flex items-start gap-2 text-sm'
      const checkbox = document.createElement('input')
      checkbox.type = 'checkbox'; checkbox.checked = reviewedSource; checkbox.dataset.userRaycastSourceReview = 'true'; checkbox.className = 'mt-1 accent-primary'
      checkbox.disabled = interactionBusy || preferencesBusy
      checkbox.addEventListener('change', () => { reviewedSource = checkbox.checked; paint() })
      label.append(checkbox, document.createTextNode('I reviewed this exact public source and want to download build packages.'))
      controls.append(label, button('Build Reviewed Source', 'source-build', async () => { state = await bridge.userRaycastSourceBuild(source.digest); reviewedSource = false; reviewed = false }, !reviewedSource))
    }
    controls.append(button('Choose Built Folder', 'choose', async () => { const chosen = await bridge.userRaycastChoose(); if (chosen) { state = await bridge.userRaycastState(); reviewed = false; removing = false } }))
    if (candidate && (!state.installed || candidate.digest !== state.digest)) {
      const label = document.createElement('label')
      label.className = 'flex items-start gap-2 text-sm'
      const checkbox = document.createElement('input')
      checkbox.type = 'checkbox'; checkbox.checked = reviewed; checkbox.dataset.userRaycastBuiltReview = 'true'; checkbox.className = 'mt-1 accent-primary'
      checkbox.disabled = interactionBusy || preferencesBusy
      checkbox.addEventListener('change', () => { reviewed = checkbox.checked; paint() })
      label.append(checkbox, document.createTextNode('I reviewed the selected source and accept account-level access.'))
      controls.append(label, button('Review and Install', 'approve', async () => { const next = await bridge.userRaycastApprove(candidate.digest); if (!disposed) applyInstallation(next); reviewed = false }, !reviewed))
    }
    const selected = state.selectedId === undefined ? undefined : Object.freeze({ id: state.selectedId, digest: state.digest })
    const mutate = async (action: 'enable' | 'disable' | 'remove' | 'recover'): Promise<void> => {
      if (!selected && action !== 'enable') await bridge.userRaycastClose()
      const next = await bridge.userRaycastMutate(action, selected)
      if (!disposed) { if (action === 'enable') state = next; else applyInstallation(next) }
    }
    if (state.hasPrevious) controls.append(button('Restore Previous Version', 'recover', () => mutate('recover')))
    if (!state.installed) return
    if (state.enabled) {
      controls.append(button(running && running.launch.command !== state.launch?.command ? 'Open Primary Command' : state.mode === 'menu-bar' ? 'Activate Menu Bar' : state.mode === 'no-view' ? 'Run Command' : 'Open Command', 'open', async () => {
        const values = argumentInputs.collect(state.digest)
        if (!values) return
        const request = state.selectedId === undefined ? values : { ...values, installationId: state.selectedId }
        acceptViews = true
        try { await bridge.userRaycastOpen(request) }
        catch {
          let changed = false
          if (!disposed) {
            try { const next = await bridge.userRaycastState(); if (!disposed) { state = next; changed = next.digest !== request.digest || next.selectedId !== request.installationId } }
            catch { /* Keep existing drafts when state cannot be refreshed. */ }
          }
          throw new Error(changed ? 'The installed command changed. Review its inputs again.' : 'Could not open this command. Your inputs are still here.')
        }
        if (!disposed) { argumentInputs.clearPasswords(); if (state.mode === 'menu-bar') setFeedback('Menu Bar Active') }
      }, state.launchError !== undefined))
      controls.append(button('Disable', 'disable', () => mutate('disable')))
    } else controls.append(button('Enable', 'enable', () => mutate('enable')))
    const confirmationCommand = running?.launch ?? state.launch ?? state.installations?.find(entry => entry.id === selected?.id)?.extension
    preferenceRequest = selected && confirmationCommand?.digest === selected.digest ? Object.freeze({ ...selected, command: confirmationCommand.command }) : undefined
    preferenceControl.disabled = interactionBusy || preferencesBusy
    if (preferenceRequest) controls.append(preferenceControl)
    if (selected && confirmationCommand?.digest === selected.digest) controls.append(button('Reset Confirmation Dialogs', 'reset-confirmations', async () => {
      const next = await bridge.userRaycastMutate('reset-confirmations', selected, confirmationCommand.command)
      if (!disposed) { applyInstallation(next); setFeedback('Saved confirmation choices were reset for this command.') }
    }))
    controls.append(button(removing ? 'Confirm Remove' : 'Remove Extension', 'remove', async () => {
      if (!removing) { removing = true; setFeedback('Select Confirm Remove to remove this extension.'); return }
      await mutate('remove'); removing = false
    }))
  }
  const collect = (node: Node | string, type: string, output: Node[], excludeType?: string): void => {
    // Private Markdown rows are data leaves, including malformed packets.
    if (typeof node === 'string' || node.type === excludeType || node.type === 'raycast-detail-markdown-link' || node.type === 'raycast-detail-markdown-image') return
    if (type === 'raycast-action' && node.type === 'raycast-action-submenu') return
    if (node.type === type) output.push(node)
    for (const child of node.children) collect(child, type, output, excludeType)
  }
  const selectValue = (field: Field, value: unknown): void => {
    const select = field.input as HTMLSelectElement
    if (select.multiple) {
      field.selection = Array.isArray(value) ? [...value] : []
      for (const option of Array.from(select.options)) option.selected = field.selection.includes(option.value)
    } else select.value = typeof value === 'string' ? value : ''
  }
  const syncChoices = (field: Field): void => {
    const select = field.input as HTMLSelectElement
    field.choiceNodes = new WeakMap()
    const value = field.dirty === undefined ? field.node.props.value : fieldValue(field)
    const options = new Map(Array.from(select.options).map(option => [option.value, option]))
    const groups = new Map(Array.from(select.querySelectorAll('optgroup')).map(group => [group.dataset.groupKey, group]))
    const declared = new Set<string>()
    const query = field.searchText?.trim() ?? '', filtering = select.multiple || field.node.props.filtering !== false
    const ranks = new Map<HTMLElement, number>(), ranked = field.formId !== undefined && Boolean(query) && filtering
    let matches = 0
    const children = (nodes: Array<Node | string>, path = '', sectionTitle = ''): HTMLElement[] => {
      const desired = nodes.flatMap((node, index) => {
        if (typeof node === 'string') return []
        const key = `${path}-${index}`
        if (node.type === 'raycast-section') {
          const group = groups.get(key) ?? document.createElement('optgroup'); group.label = String(node.props.title ?? ''); group.dataset.groupKey = key
          reorder(group, children(node.children, key, group.label)); group.hidden = Array.from(group.children).every(option => (option as HTMLOptionElement).hidden)
          ranks.set(group, Math.max(0, ...Array.from(group.children).map(child => ranks.get(child as HTMLElement) ?? 0))); return [group]
        }
        if (node.type !== 'raycast-form-dropdown-item' && node.type !== 'raycast-dropdown-item') return children(node.children, key, sectionTitle)
        const id = String(node.props.value ?? '')
        const option = options.get(id) ?? document.createElement('option'); option.value = id; option.textContent = String(node.props.title ?? id); delete option.dataset.missing
        field.choiceNodes!.set(option, node)
        let keywords: string[] = [sectionTitle]
        if (typeof node.props.keywords === 'string') { try { const parsed: unknown = JSON.parse(node.props.keywords); keywords = Array.isArray(parsed) ? parsed.filter((word): word is string => typeof word === 'string') : [] } catch { keywords = [] } }
        const match = query && filtering ? fuzzysort.single(query, [option.textContent, ...(select.multiple ? [] : keywords)].join(' ')) : undefined
        const matched = !filtering || !query || Boolean(match)
        ranks.set(option, match?.score ?? 0)
        if (matched) matches++
        option.hidden = !matched
        declared.add(id); return [option]
      })
      if (ranked && (field.node.props.keepSectionOrder !== true || desired.every(node => node.tagName !== 'OPTGROUP'))) desired.sort((left, right) => (ranks.get(right) ?? 0) - (ranks.get(left) ?? 0))
      return desired
    }
    const desired = children(field.node.children)
    for (const id of Array.isArray(value) ? value : typeof value === 'string' ? [value] : []) if (!declared.has(id)) {
      const option = options.get(id) ?? document.createElement('option')
      option.value = id
      // Collection values can be opaque IDs. Keep a known label while choices reload.
      option.textContent ||= !id ? 'No Options' : field.formId === undefined ? 'Selection Unavailable' : id
      option.dataset.missing = 'true'
      option.hidden = Boolean(query) && filtering && !select.multiple; desired.push(option)
    }
    reorder(select, desired); selectValue(field, value)
    if (select.multiple) select.size = Math.min(6, Math.max(2, Array.from(select.options).filter(option => !option.hidden).length))
    if (field.results) { field.results.textContent = field.node.props.isLoading === true ? 'Loading Options…' : query && matches === 0 ? 'No Matching Options' : ''; field.results.hidden = !field.results.textContent }
    field.search?.setAttribute('aria-busy', String(field.node.props.isLoading === true))
    field.accessory?.update()
    if (field.row.isConnected) reconcileArtworkFeedback()
  }
  const queryField = (field: Field): void => {
    const search = field.search!, id = String(field.node.props.fieldEventId)
    if (disposed || active?.sessionId !== field.sessionId || fields.get(id) !== field || search.disabled && search.value !== '' || (field.searchText ?? '') === search.value) return
    field.searchText = search.value; syncChoices(field)
    if (field.node.props.searchable === true && field.node.props.fieldKind === 'dropdown') {
      clearTimeout(field.searchTimer); field.searchPending = true
      if (field.node.props.throttle === true) field.searchTimer = setTimeout(() => flushSearch(field), 300)
      else flushSearch(field)
    }
  }
  const syncDateFieldMode = (field: Field, node = field.node): void => {
    const input = field.input as HTMLInputElement, dated = node.props.dateType === 'date', allDay = field.allDay!
    if (field.node.props.dateType !== node.props.dateType) delete field.emptyFullDay
    let draft: UserRaycastFieldValue | undefined, invalidDraft = false
    if (field.dirty !== undefined) { try { draft = fieldValue(field) } catch { invalidDraft = true } }
    const fullDay = !dated && (field.dirty === undefined
      ? node.props.value === null ? field.emptyFullDay === true : isUserRaycastCalendarDay(node.props.value)
      : field.node.props.dateType === 'date_time' ? field.fullDay === true : isUserRaycastCalendarDay(draft))
    const type = dated || fullDay ? 'date' : 'datetime-local'
    if (input.type !== type) {
      const value = invalidDraft ? type === 'date' ? input.value.split('T')[0]! : `${input.value}T00:00`
        : dateControlValue(field.dirty === undefined ? node.props.value : draft, type).value
      if (invalidDraft) field.dateModeError = true
      input.type = type; input.value = value
    }
    field.fullDay = fullDay; allDay.input.checked = fullDay; allDay.setHidden(dated)
    allDay.input.disabled = dated || fieldDisabled(field)
    input.step = 'any'; input.min = dateControlValue(node.props.min, type).value; input.max = dateControlValue(node.props.max, type).value
  }
  const applyValue = (field: Field): void => {
    if (field.dirty !== undefined || field.node.props.fieldKind === 'file') return
    const input = field.input
    if (input.tagName === 'SELECT') { syncChoices(field); return }
    if (field.node.props.fieldKind === 'checkbox') { (input as HTMLInputElement).checked = field.node.props.value === true; return }
    if (field.node.props.fieldKind === 'date') {
      delete field.dateChoice
      syncDateFieldMode(field)
      const control = input as HTMLInputElement, next = dateControlValue(field.node.props.value, control.type)
      if (control.valueAsNumber !== next.number) control.value = next.value
      return
    }
    const text = input as HTMLInputElement | HTMLTextAreaElement
    const next = String(field.node.props.value ?? '')
    if (text.value === next) return
    const focused = document.activeElement === text
    const start = text.selectionStart, end = text.selectionEnd, direction = text.selectionDirection
    text.value = next
    if (focused && start !== null && end !== null) text.setSelectionRange(Math.min(start, next.length), Math.min(end, next.length), direction ?? undefined)
  }
  const orderedFormFields = (formId: string, sessionId: string): Field[] => {
    const form = forms.get(formId)
    if (!form || form.element.parentElement !== rendered) return []
    const eligible = new Map<HTMLElement, Field>()
    for (const field of fields.values()) {
      const control = field.accessory?.control ?? field.input
      if (field.formId === formId && field.sessionId === sessionId && control.isConnected && !control.disabled
        && !control.closest('[hidden], [inert], [aria-hidden="true"]')) eligible.set(field.row, field)
    }
    return Array.from(form.group.children).map(row => eligible.get(row as HTMLElement)).filter((field): field is Field => field !== undefined)
  }
  const applyFocusRequests = (): void => {
    if (actionPending) return
    for (const field of fields.values()) {
      const requested = Number(field.node.props.focusRequest ?? 0)
      if (requested <= field.focused && (field.node.props.autoFocus !== true || field.autoFocused)) continue
      field.focused = requested; field.autoFocused = true; (field.accessory?.control ?? field.input).focus()
    }
    if (disposed || preferences.opened || !active) return
    const pendingForms = new Map([...forms].filter(([, form]) => form.initialFocusPending).map(([id, form]) => [form.element, { id, form }]))
    for (const shell of rendered.querySelectorAll<HTMLFormElement>(':scope > form')) {
      const pending = pendingForms.get(shell)
      if (!pending) continue
      const first = orderedFormFields(pending.id, active.sessionId)[0]
      if (!first) continue
      pending.form.initialFocusPending = false
      if (!rendered.contains(document.activeElement)) (first.accessory?.control ?? first.input).focus()
    }
  }
  const readDateInput = (input: HTMLInputElement, type: unknown, projected?: unknown, fullDay = false): string | null => {
    if (!input.value) return null
    if (fullDay) {
      if (!isUserRaycastCalendarDay(input.value)) throw new Error('Enter a valid date.')
      userRaycastDate(input.value); return input.value
    }
    if (type !== 'date' && isUserRaycastCalendarDay(projected)) projected = undefined
    if (typeof projected === 'string' && input.valueAsNumber === dateControlValue(projected, type).number) return projected
    const wall = new Date(input.valueAsNumber), local = new Date(0)
    local.setFullYear(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate())
    local.setHours(wall.getUTCHours(), wall.getUTCMinutes(), wall.getUTCSeconds(), wall.getUTCMilliseconds())
    if (!Number.isFinite(local.getTime())) throw new Error('Enter a valid date and time.')
    const value = local.toISOString()
    if (input.valueAsNumber !== dateControlValue(value, type).number) throw new Error('This local date or time does not exist in your time zone.')
    return value
  }
  const fieldValue = (field: Field): UserRaycastFieldValue => {
    if (field.node.props.fieldKind === 'file') return null
    if (field.node.props.fieldKind === 'tagpicker') {
      const selected = Array.from((field.input as HTMLSelectElement).selectedOptions).map(option => option.value)
      const previous = field.selection ?? []
      field.selection = [...previous.filter(value => selected.includes(value)), ...selected.filter(value => !previous.includes(value))]
      return [...field.selection]
    }
    if (field.node.props.fieldKind === 'date') return readDateInput(field.input as HTMLInputElement, field.fullDay ? 'date' : field.node.props.dateType, field.dateChoice === undefined ? field.node.props.value : field.dateChoice, field.node.props.dateType === 'date_time' && field.fullDay === true)
    return field.node.props.fieldKind === 'checkbox' ? (field.input as HTMLInputElement).checked : field.input.value
  }
  const dateError = (field: Field): string | undefined => {
    if (field.node.props.fieldKind !== 'date') return
    const expressionError = field.dateControl?.error()
    if (expressionError) return expressionError
    if (field.dateModeError) return 'The date mode changed while the draft was invalid. Re-enter the date to continue.'
    const input = field.input as HTMLInputElement, props = field.node.props
    if (input.validity.badInput) return 'Enter a valid date and time.'
    if (field.dirty === undefined && typeof props.value === 'string') {
      try { userRaycastDate(props.value) } catch (error) { return error instanceof Error ? error.message : 'Enter a valid date and time.' }
      if (!Number.isFinite(dateControlValue(props.value, props.dateType).number)) return 'The native calendar cannot display this year.'
    }
    try {
      const value = fieldValue(field)
      if (value === null) return
      const key = (raw: string): number => userRaycastDateKey(raw, props.dateType)
      if (typeof value === 'string' && (typeof props.min === 'string' && key(value) < key(props.min) || typeof props.max === 'string' && key(value) > key(props.max))) return 'The date is outside the allowed range.'
    } catch (error) { return error instanceof Error ? error.message : 'Enter a valid date and time.' }
  }
  const paintFieldError = (field: Field): void => {
    field.error.textContent = field.dateError ?? String(field.node.props.error ?? ''); field.error.hidden = !field.error.textContent
    field.input.setAttribute('aria-invalid', field.error.textContent ? 'true' : 'false')
    field.row.toggleAttribute('data-invalid', Boolean(field.error.textContent))
    const descriptions = [...(field.fileNames ? [field.fileNames] : []), field.info, field.error].filter(item => !item.hidden).map(item => item.id)
    if (descriptions.length) field.input.setAttribute('aria-describedby', descriptions.join(' ')); else field.input.removeAttribute('aria-describedby')
    if (field.accessory) {
      field.accessory.control.setAttribute('aria-invalid', field.input.getAttribute('aria-invalid')!)
      if (descriptions.length) field.accessory.control.setAttribute('aria-describedby', descriptions.join(' ')); else field.accessory.control.removeAttribute('aria-describedby')
    }
  }
  const enqueueField = (field: Field, kind: UserRaycastFieldInteraction, initialSelection = false): boolean => {
    if (disposed || actionPending || queuedFields >= maxQueuedFields || !active || active.sessionId !== field.sessionId || fields.get(String(field.node.props.fieldEventId)) !== field || kind === 'fileRequested' && field.filePending) {
      if (kind === 'dateModeChanged' && field.allDay) field.allDay.input.checked = field.fullDay === true
      return false
    }
    if (kind === 'dateModeChanged') {
      const checkbox = field.allDay?.input, input = field.input as HTMLInputElement
      if (!checkbox || checkbox.disabled || !checkbox.isConnected || checkbox.closest('[hidden], [inert], [aria-hidden="true"]') || field.node.props.dateType !== 'date_time' || input.validity.badInput) {
        if (checkbox) checkbox.checked = field.fullDay === true
        return false
      }
      if (checkbox.checked === field.fullDay) return true
      const value = input.value
      delete field.dateChoice; field.dateControl?.reset()
      field.fullDay = field.emptyFullDay = checkbox.checked
      input.type = checkbox.checked ? 'date' : 'datetime-local'; input.value = dateModeValue(value, checkbox.checked)
      input.min = dateControlValue(field.node.props.min, input.type).value; input.max = dateControlValue(field.node.props.max, input.type).value
      if (!value) { field.dateControl?.update(); return true }
      kind = 'fieldChanged'
    }
    if (kind === 'fileRequested') field.filePending = true
    const version = ++field.version
    if (kind === 'fieldChanged') field.dirty = version
    if (field.node.props.fieldKind === 'date') {
      if (kind === 'fieldChanged') delete field.dateModeError
      field.dateError = dateError(field); paintFieldError(field)
      if (kind === 'fieldChanged' && field.dateError) return false
      if (field.dateError && typeof field.node.props.value === 'string') {
        try { userRaycastDate(field.node.props.value) } catch { return false }
      }
    }
    const value = kind === 'fieldSearchChanged' ? field.searchText ?? '' : field.dateError ? field.node.props.value as UserRaycastFieldValue : fieldValue(field)
    queuedFields++
    if (queuedFields === maxQueuedFields) setFeedback('Waiting for field edits.', 'status')
    setFieldAvailability()
    const id = String(field.node.props.fieldEventId), sessionId = field.sessionId, notification = kind === 'fieldFocused' || kind === 'fieldBlurred'
    let sentRevision: number | undefined
    fieldQueue = fieldQueue.then(async () => {
      if (disposed || active?.sessionId !== sessionId || fields.get(id) !== field) throw new Error('Extension field is no longer open')
      const identity = { sessionId, revision: active.revision, eventId: id, requestId: `field-request-${++fieldSequence}` }
      sentRevision = identity.revision
      await bridge.userRaycastEvent(kind === 'fileRequested' ? { ...identity, kind } : { ...identity, kind, value, ...(initialSelection ? { initialSelection: true as const } : {}) })
      if (disposed || active?.sessionId !== sessionId || fields.get(id) !== field) return
      clearFieldFailure(`${id}:${kind}`)
      if (kind === 'fieldChanged') {
        if (field.dirty === version) { delete field.dirty; applyValue(field) }
      }
    }).catch(error => {
      if (disposed || active?.sessionId !== sessionId || fields.get(id) !== field) return
      const failure = error instanceof Error ? error : new Error('Field callback failed')
      const staleNotification = notification && (failure.message === 'Extension event is stale or busy' || failure.message === "Error invoking remote method 'user-raycast:event': Error: Extension event is stale or busy")
      if (staleNotification && sentRevision !== undefined && active.revision > sentRevision) return
      fieldFailures.set(`${id}:${kind}`, { error: failure, ...(staleNotification && sentRevision !== undefined ? { staleNotificationRevision: sentRevision } : {}) }); fieldFeedback = failure
      setFeedback(failure.message.slice(0, 512), 'alert')
    }).finally(() => {
      if (disposed || active?.sessionId !== sessionId) return
      if (kind === 'fileRequested') field.filePending = false
      queuedFields--; setFieldAvailability()
      for (const current of fields.values()) if (current.searchPending && !current.searchTimer) flushSearch(current)
      seedSearchAccessory()
      if (queuedFields === 0 && feedback.textContent === 'Waiting for field edits.') setFeedback('Fields Updated')
    })
    return true
  }
  const chooseDateField = (field: Field, value: string | null): boolean => {
    if (disposed || active?.sessionId !== field.sessionId || fields.get(String(field.node.props.fieldEventId)) !== field || fieldDisabled(field)) return false
    const input = field.input as HTMLInputElement
    const previous = { fullDay: field.fullDay, emptyFullDay: field.emptyFullDay, dateChoice: field.dateChoice, dirty: field.dirty, dateError: field.dateError, dateModeError: field.dateModeError }
    const before = { type: input.type, value: input.value, min: input.min, max: input.max }
    if (value !== null) field.fullDay = field.emptyFullDay = field.node.props.dateType === 'date_time' && isUserRaycastCalendarDay(value)
    input.type = field.node.props.dateType === 'date' || field.fullDay ? 'date' : 'datetime-local'
    input.value = dateControlValue(value, input.type).value
    input.min = dateControlValue(field.node.props.min, input.type).value; input.max = dateControlValue(field.node.props.max, input.type).value
    field.dateChoice = value; field.allDay!.input.checked = field.fullDay === true
    if (enqueueField(field, 'fieldChanged')) return true
    Object.assign(field, previous); Object.assign(input, before); field.allDay!.input.checked = field.fullDay === true; paintFieldError(field)
    return false
  }
  const flushSearch = (field: Field): void => {
    clearTimeout(field.searchTimer); delete field.searchTimer
    if (field.searchPending && enqueueField(field, 'fieldSearchChanged')) delete field.searchPending
  }
  const retireField = (field: Field): void => {
    if (lastFormFocus && field.row.contains(lastFormFocus.control)) lastFormFocus = undefined
    clearTimeout(field.searchTimer); field.accessory?.dispose()
    if (searchAccessory === field) searchAccessory = undefined
    const id = String(field.node.props.fieldEventId); fields.delete(id)
    for (const key of fieldFailures.keys()) if (key.slice(0, key.lastIndexOf(':')) === id) clearFieldFailure(key)
  }
  const fieldDisabled = (field: Field): boolean => actionPending || queuedFields >= maxQueuedFields || field.filePending === true
    || field.node.props.fieldKind === 'file' && field.node.props.canChooseFiles === false && field.node.props.canChooseDirectories === false
  const paintFileStatus = (field: Field): void => {
    if (field.node.props.fieldKind !== 'file') return
    const target = field.node.props.canChooseFiles === false ? 'Folders' : field.node.props.canChooseDirectories === true ? 'Files or Folders' : 'Files'
    field.input.textContent = field.filePending ? `Choosing ${target}…` : `Choose ${target}`
    field.input.setAttribute('aria-busy', String(field.filePending === true))
  }
  const setFieldAvailability = (): void => {
    const search = rendered.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')
    if (search) search.disabled = actionPending || queuedFields >= maxQueuedFields
    for (const page of rendered.querySelectorAll<HTMLButtonElement>('[aria-label="Result Pages"] button')) page.disabled = actionPending || queuedFields >= maxQueuedFields || page.dataset.boundary === 'true'
    for (const field of fields.values()) {
      field.input.disabled = fieldDisabled(field); paintFileStatus(field)
      if (field.allDay) field.allDay.input.disabled = field.input.disabled || field.node.props.dateType !== 'date_time'
      if (field.search) field.search.disabled = field.input.disabled
      field.row.toggleAttribute('data-disabled', field.input.disabled); field.accessory?.update()
    }
    actionsMenu?.setBlocked(actionPending || queuedFields >= maxQueuedFields || busy || storageBusy || preferencesBusy || preferences.opened || !active)
  }
  const queueCollectionEvent = (input: Readonly<{ kind: 'searchChanged'; value: string }> | Readonly<{ kind: 'selectionChanged'; value: string | null }>): void => {
    const { kind, value } = input
    if (!active || disposed || queuedFields >= maxQueuedFields) return
    const sessionId = active.sessionId, screen = navigationKey
    queuedFields++; setFieldAvailability()
    fieldQueue = fieldQueue.then(async () => {
      if (disposed || active?.sessionId !== sessionId || navigationKey !== screen) return
      const eventId = kind === 'searchChanged' ? 'search' : selectionEventId
      if (!eventId || kind === 'selectionChanged' && value !== null && !selectionItems.has(value)) return
      const selection = kind === 'selectionChanged' ? { sessionId, screen, value } : undefined
      if (selection) selectionInFlight = selection
      try {
        await bridge.userRaycastEvent({ ...input, sessionId, revision: active.revision, eventId, requestId: `collection-request-${++fieldSequence}` })
        if (!disposed && active?.sessionId === sessionId && navigationKey === screen && collectionFailure && feedback.textContent === collectionFailure) {
          setFeedback('', 'status'); collectionFailure = undefined
        }
      } finally {
        if (selectionInFlight === selection) selectionInFlight = undefined
      }
    }).catch(error => {
      if (disposed || active?.sessionId !== sessionId || navigationKey !== screen) return
      if (kind === 'selectionChanged') reportedSelection = undefined
      collectionFailure = String(error).slice(0, 512); setFeedback(collectionFailure, 'alert')
    }).finally(() => { if (!disposed && active?.sessionId === sessionId) { queuedFields--; setFieldAvailability() } })
  }
  const enqueueSubmenu = (request: Readonly<{ node: Node; kind: 'open' | 'search'; query?: string }>, current: () => boolean): Promise<void> => {
    if (disposed || actionPending || !active || !current()) return Promise.resolve()
    if (queuedFields >= maxQueuedFields) return Promise.reject(new Error('Waiting for extension callbacks.'))
    const sessionId = active.sessionId, eventId = String(request.node.props.submenuEventId), kind = request.kind, value = request.query ?? ''
    queuedFields++; setFieldAvailability()
    const completion = fieldQueue.then(async () => {
      // Pop/close retires unadmitted work; an admitted callback keeps the shared lane until its reply.
      if (disposed || active?.sessionId !== sessionId || !current() || !actionRoot) return
      const nodes: Node[] = []; collect(actionRoot, 'raycast-action-submenu', nodes)
      const node = nodes.find(node => node.props.submenuEventId === eventId)
      if (!node || node.props[kind === 'open' ? 'hasOnOpen' : 'searchable'] !== true) return
      if (!Number.isSafeInteger(submenuSequence + 1)) throw new Error('Reopen the command to continue.')
      const identity = { sessionId, revision: active.revision, eventId, requestId: `submenu-request-${++submenuSequence}` }
      await bridge.userRaycastEvent(kind === 'open' ? { ...identity, kind: 'submenuOpened' } : { ...identity, kind: 'submenuSearchChanged', value })
    })
    fieldQueue = completion.catch(error => {
      if (!disposed && active?.sessionId === sessionId && current()) setFeedback(error instanceof Error ? error.message.slice(0, 512) : 'Submenu callback failed.', 'alert')
    }).finally(() => {
      if (disposed || active?.sessionId !== sessionId) return
      queuedFields--; setFieldAvailability()
      for (const field of fields.values()) if (field.searchPending && !field.searchTimer) flushSearch(field)
      seedSearchAccessory()
    })
    return completion
  }
  function seedSearchAccessory(): void {
    const field = searchAccessory
    if (!field || field.seeded || field.node.props.seedSelection !== true || !field.row.isConnected || !Array.from((field.input as HTMLSelectElement).options).some(option => option.selected && option.dataset.missing !== 'true')) return
    field.seeded = true
    if (!enqueueField(field, 'fieldChanged', true)) field.seeded = false
  }
  const setActionPending = (pending: boolean): void => {
    actionPending = pending
    if (pending) {
      const owner = formFocusOwner(document.activeElement), actionId = owner?.control.dataset.userRaycastAction
      const actions = owner && forms.get(owner.formId)?.actions
      if (owner && actionId && actions?.contains(owner.control)) {
        pendingFormActionFocus = { sessionId: owner.sessionId, screen: navigationKey, formId: owner.formId, actions, actionId }
        // Disabling or rebuilding the action button can otherwise send focus to the page body.
        element.focus({ preventScroll: true })
      }
    }
    actionsMenu?.setBlocked(pending || busy || storageBusy || preferencesBusy || preferences.opened || !active)
    if (pending) actionsMenu?.close(false)
    toasts.setBlocked(storageBusy || !active || preferences.opened)
    close.disabled = Boolean(navigationEventId && pending)
    const search = rendered.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')
    if (search) search.disabled = pending
    for (const control of rendered.querySelectorAll<HTMLButtonElement>('button[data-user-raycast-action]')) control.disabled = pending
    setFieldAvailability()
    for (const form of forms.values()) for (const control of Array.from(form.actions.querySelectorAll<HTMLButtonElement>('button'))) control.disabled = pending
    if (!pending) {
      for (const field of fields.values()) if (field.searchPending && !field.searchTimer) flushSearch(field)
      seedSearchAccessory()
      const returning = pendingFormActionFocus
      pendingFormActionFocus = undefined
      if (returning && document.activeElement === element && active?.sessionId === returning.sessionId && navigationKey === returning.screen) {
        const actions = forms.get(returning.formId)?.actions
        const replacement = actions === returning.actions && Array.from(actions.querySelectorAll<HTMLButtonElement>('button[data-user-raycast-action]'))
          .find(button => button.dataset.userRaycastAction === returning.actionId)
        if (replacement && formFocusOwner(replacement)?.formId === returning.formId) replacement.focus({ preventScroll: true })
        else focus()
      }
    }
  }
  let closeDatePicker: (() => void) | undefined
  const runAction = async (actionId: string | (() => string | undefined), sessionId: string, submitForm?: string, isCurrent?: () => boolean, date?: { revision: number; value: string | null }): Promise<void> => {
    if (recordingBusy || storageBusy) return
    if (submitForm !== undefined) for (const field of fields.values()) if (field.formId === submitForm && field.dateControl && !field.dateControl.commit()) {
      field.dateError = dateError(field); paintFieldError(field); field.dateControl.control.focus(); throw new Error(field.dateError ?? 'Choose a date suggestion.')
    }
    for (const field of fields.values()) flushSearch(field)
    let pending: Promise<void>
    do { pending = fieldQueue; await pending } while (pending !== fieldQueue)
    if (disposed || active?.sessionId !== sessionId) throw new Error('Extension is no longer open')
    if (isCurrent && !isCurrent()) throw new Error('Detail action is no longer visible')
    if (submitForm !== undefined) for (const field of fields.values()) {
      if (field.formId !== submitForm) continue
      if (field.node.props.fieldKind === 'date') {
        field.dateError = dateError(field)
        paintFieldError(field)
      }
      if (field.dateError || field.node.props.error) {
        (field.accessory?.control ?? field.input).focus()
        if (field.dateError) throw new Error(field.dateError)
        return
      }
    }
    if (fieldFailures.size) throw fieldFailures.values().next().value!.error
    if (recordingBusy || storageBusy) return
    if (actionPending) return
    const id = typeof actionId === 'string' ? actionId : actionId()
    if (id === undefined) return
    setActionPending(true)
    if (date && active.revision !== date.revision) { setActionPending(false); throw new Error('Date action changed. Open the picker again.') }
    try { await bridge.userRaycastEvent(date ? { sessionId, revision: date.revision, eventId: id, kind: 'datePicked', value: date.value } : { sessionId, revision: active.revision, eventId: id, kind: 'action' }) }
    catch (error) { if (!disposed && active?.sessionId === sessionId) { setActionPending(false); throw error } }
  }
  const activateAction = (action: Node, control: HTMLButtonElement, sessionId: string, submitForm?: string, isVisible?: () => boolean): Promise<void> | void => {
    if (disposed || actionPending || active?.sessionId !== sessionId || !control.isConnected || control.closest('[hidden], [inert], [aria-hidden="true"]') || isVisible && !isVisible()) return
    const id = String(action.props.actionEventId)
    if (action.props.pickDateType === undefined) return runAction(id, sessionId, submitForm, isVisible)
    if (actionPending || active?.sessionId !== sessionId || !control.isConnected || control.closest('[hidden], [inert], [aria-hidden="true"]') || isVisible && !isVisible()) return
    closeDatePicker?.()
    const revision = active.revision, type = action.props.pickDateType, group = document.createElement('div'), label = document.createElement('label'), caption = document.createElement('span'), input = document.createElement('input'), error = document.createElement('p'), footer = document.createElement('div'), actions = document.createElement('div')
    let fullDay = false, dateControl: UserRaycastDateControl | undefined
    group.setAttribute('role', 'group'); group.setAttribute('aria-label', 'Pick a Date'); group.className = 'flex min-w-0 flex-col gap-2 rounded-md border border-border bg-surface p-3'; group.dataset.dateActionPicker = 'true'
    caption.textContent = type === 'date' ? 'Date' : 'Date and Time'; label.className = 'flex min-w-0 flex-col gap-1 text-sm text-foreground'
    input.type = type === 'date' ? 'date' : 'datetime-local'; input.step = 'any'; input.required = true; input.className = 'min-w-0 rounded-md border border-border bg-surface px-3 py-2 text-foreground focus-visible:outline-2 focus-visible:outline-ring'; input.setAttribute('aria-label', caption.textContent)
    for (const key of ['min', 'max'] as const) if (typeof action.props[key] === 'string') input[key] = dateControlValue(action.props[key], type).value
    error.className = 'm-0 text-sm'; error.style.color = 'var(--dsw-alias-state-error-primary)'; error.hidden = true; error.setAttribute('role', 'alert')
    const allDay = createUserRaycastAllDayControl(document, () => {
      if (!current() || allDay.input.disabled || input.validity.badInput) { allDay.input.checked = fullDay; return }
      if (allDay.input.checked === fullDay) return
      const value = input.value
      fullDay = allDay.input.checked
      input.type = fullDay ? 'date' : 'datetime-local'; input.value = dateModeValue(value, fullDay)
      caption.textContent = fullDay ? 'Date' : 'Date and Time'; input.setAttribute('aria-label', caption.textContent)
      for (const key of ['min', 'max'] as const) input[key] = dateControlValue(action.props[key], input.type).value
      dateControl?.reset(); dateControl?.update(); validate()
    })
    allDay.input.setAttribute('aria-label', 'All Day'); allDay.setHidden(type === 'date'); allDay.input.disabled = type === 'date'
    footer.className = 'flex min-w-0 flex-col gap-2'; actions.className = 'flex flex-wrap gap-2'
    label.append(caption, input); footer.append(allDay.element, error, actions); group.append(label, footer)
    const current = () => !disposed && active?.sessionId === sessionId && active.revision === revision && group.isConnected && control.isConnected && !control.closest('[hidden], [inert], [aria-hidden="true"]') && (!isVisible || isVisible())
    const dismiss = () => { const restore = current(); dateControl?.dispose(); group.remove(); if (closeDatePicker === dismiss) closeDatePicker = undefined; if (restore) control.focus() }; closeDatePicker = dismiss
    const read = (): string => {
      if (!input.value || input.validity.badInput) throw new Error('Choose a valid date and time.')
      const value = readDateInput(input, fullDay ? 'date' : type, undefined, fullDay)!
      const key = (raw: string) => userRaycastDateKey(raw, type)
      if (typeof action.props.min === 'string' && key(value) < key(action.props.min) || typeof action.props.max === 'string' && key(value) > key(action.props.max)) throw new Error('The date is outside the allowed range.')
      return value
    }
    const send = (value: string | null) => { if (!current()) { dismiss(); throw new Error('Date action changed. Open the picker again.') } dismiss(); return runAction(id, sessionId, undefined, () => control.isConnected && (!isVisible || isVisible()), { revision, value }) }
    const apply = button('Apply Date', id, () => send(read()), true), clear = button('Clear Date', id, () => send(null))
    const cancel = createButton('Cancel', 'date-cancel', dismiss)
    const validate = () => { if (!current()) return; try { read(); error.textContent = ''; apply.disabled = false } catch (failure) { error.textContent = input.value ? failure instanceof Error ? failure.message : 'Choose a valid date and time.' : ''; apply.disabled = true }; error.hidden = !error.textContent; input.setAttribute('aria-invalid', String(!error.hidden)) }
    input.addEventListener('input', validate)
    dateControl = createUserRaycastDateControl(document, input, {
      label: () => caption.textContent!, context: () => dateContext(type, action.props.min, action.props.max),
      value: () => { try { return read() } catch { return null } }, current, disabled: () => actionPending,
      choose: value => { if (!current()) return false; void send(value).catch(failure => { if (!disposed && active?.sessionId === sessionId) setFeedback(failure instanceof Error ? failure.message : String(failure), 'alert') }); return true },
      changed() {},
      commitDraftOnLeave: false,
      popupBottomBoundary: footer,
    })
    label.htmlFor = dateControl.control.id
    group.addEventListener('keydown', event => {
      // The editor and its enclosing Actions panel have separate Escape handlers.
      if (inputMethodOwnsKey(event)) { event.stopPropagation(); return }
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (!event.repeat) dismiss() }
      else if (event.key === 'Enter' && event.target === input) { event.preventDefault(); event.stopPropagation(); if (!event.repeat) apply.click() }
    })
    clear.disabled = cancel.disabled = false
    actions.append(apply, clear, cancel); (control.closest('[data-slot="action-panel"]') ?? rendered).append(group); dateControl.update(); dateControl.control.focus()
  }
  actionsMenu = createUserRaycastActionPanel(document, {
    retire: () => closeDatePicker?.(),
    restoreFocus: target => {
      const selected = target === 'selection' ? rendered.querySelector<HTMLElement>('[data-item-id][aria-selected="true"]') : undefined
      if (selected) selected.focus()
      else element.focus()
    },
    changed: reconcileArtworkFeedback,
    submenu: enqueueSubmenu,
    decorate: (control, node) => setActionPresentation(control, node.props),
    create: (action, visible, formId) => {
      const { sessionId, revision } = active!, screen = navigationKey, selection = selectedItem
      const current = () => visible() && active?.sessionId === sessionId && active.revision === revision && navigationKey === screen && selectedItem === selection
      const control = button(String(action.props.title ?? 'Run Action'), String(action.props.actionEventId), () => activateAction(action, control, sessionId, action.props.submitForm === true ? formId : undefined, current))
      setActionPresentation(control, action.props); control.disabled = actionPending; return control
    },
  })
  if (options.presentation !== 'feedback') element.append(actionsMenu.element)
  let itemActions: Node[] = []
  const activateItemAction = (action: Node, anchor: HTMLButtonElement): Promise<void> | void => {
    if (!active || actionsMenu?.primary !== anchor) return
    const selection = selectedItem, screen = navigationKey
    // A selection callback can repaint and reorder commands before runAction drains its queue.
    // Follow the clicked handle only while the same item still owns it, never its new position.
    return activateAction(action, anchor, active.sessionId, undefined, () =>
      selectedItem === selection && navigationKey === screen && Boolean(actionsMenu?.primary?.isConnected)
        && itemActions.some(current => current.props.actionEventId === action.props.actionEventId && current.props.pickDateType === action.props.pickDateType))
  }
  const syncActions = (item?: Node): void => {
    itemActions = []
    const scopes: Array<{ node: Node; formId?: string }> = []
    if (actionRoot && active && !preferences.opened) {
      const projectedForms: Node[] = []; collect(actionRoot, 'raycast-form', projectedForms)
      if (projectedForms.length) for (const [index, node] of projectedForms.entries()) scopes.push({ node, formId: String(node.props.formId ?? `form-${index}`) })
      else {
        const collections: Node[] = []; collect(actionRoot, 'raycast-list', collections); collect(actionRoot, 'raycast-grid', collections)
        // Older projections put items directly under the root.
        const collection = collections[0] ?? (item ? actionRoot : undefined)
        if (collection) {
          if (item) {
            collect(item, 'raycast-action', itemActions, 'raycast-detail')
            scopes.push({ node: { ...item, children: item.children.filter(child => typeof child === 'string' || child.type !== 'raycast-detail' || collection.type === 'raycast-list' && collection.props.isShowingDetail === true) } })
          } else if (rendered.querySelector('[data-slot="empty-view"]')) for (const node of collection.children) if (typeof node !== 'string' && node.type === 'raycast-empty') scopes.push({ node })
          for (const node of collection.children) if (typeof node !== 'string' && node.type === 'raycast-action-panel') scopes.push({ node })
        } else {
          const details: Node[] = []; collect(actionRoot, 'raycast-detail', details)
          if (details[0]) scopes.push({ node: details[0] })
        }
      }
    }
    const first = itemActions.find(action => typeof action.props.actionEventId === 'string')
    let primary: HTMLButtonElement | undefined
    if (first) {
      const control = button(String(first.props.title ?? 'Run Action'), String(first.props.actionEventId), () => activateItemAction(first, control))
      setActionPresentation(control, first.props)
      control.disabled = actionPending
      primary = control
    }
    actionsMenu!.update(scopes, JSON.stringify([active?.sessionId, navigationKey, selectedItem]), item && {
      title: String(item.props.title ?? ''), ...(primary && { primary }),
    })
    actionsMenu!.setBlocked(busy || storageBusy || preferencesBusy || preferences.opened || actionPending || queuedFields >= maxQueuedFields || !active)
  }
  const reorder = (parent: HTMLElement, desired: HTMLElement[]): void => {
    // Remove retired siblings first so a text-only patch never moves a focused control.
    const wanted = new Set(desired)
    for (const child of Array.from(parent.children)) if (!wanted.has(child as HTMLElement)) child.remove()
    desired.forEach((child, index) => { if (parent.children[index] !== child) parent.insertBefore(child, parent.children[index] ?? null) })
  }
  const renderForms = (nodes: Node[]): void => {
    if (!active) return
    if (!formMode) { rendered.replaceChildren(); formMode = true }
    const sessionId = active.sessionId, liveFields = new Set<string>(), liveForms = new Set<string>()
    for (const [index, form] of nodes.entries()) {
      const formId = String(form.props.formId ?? `form-${index}`)
      liveForms.add(formId)
      let current = forms.get(formId)
      if (!current) {
        const shell = document.createElement('form'), group = document.createElement('div'), actions = document.createElement('div')
        shell.className = 'flex min-w-0 flex-col gap-4'; shell.setAttribute('aria-label', 'Extension Form')
        group.className = 'flex min-w-0 flex-col gap-3'; group.dataset.slot = 'field-group'
        actions.className = 'flex flex-wrap gap-2 border-t border-border pt-3'
        shell.append(group, actions); current = { element: shell, group, actions, initialFocusPending: true }; forms.set(formId, current)
        shell.addEventListener('submit', event => { event.preventDefault(); current!.actions.querySelector<HTMLButtonElement>('button')?.click() })
        shell.addEventListener('keydown', event => {
          if (disposed || preferences.opened || active?.sessionId !== sessionId || forms.get(formId) !== current || shell.parentElement !== rendered) return
          if (event.defaultPrevented || inputMethodOwnsKey(event)) return
          const target = event.target as HTMLElement | null
          const platform = document.defaultView!.navigator.platform
          const submitChord = !event.altKey && !event.shiftKey && event.metaKey !== event.ctrlKey
            && (!platform || (/^win/i.test(platform) ? event.ctrlKey : event.metaKey))
          const bareEnter = !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey
          if (event.key === 'Enter' && event.repeat && target && target === document.activeElement && !target.closest('[hidden], [inert], [aria-hidden="true"]')
            && (submitChord || bareEnter && target.tagName !== 'TEXTAREA')) { event.preventDefault(); event.stopPropagation(); return }
          if (event.key === 'Enter' && bareEnter) {
            const checkbox = orderedFormFields(formId, sessionId).find(field => field.node.props.fieldKind === 'checkbox' && field.input === target && field.input === document.activeElement)
            if (checkbox) { event.preventDefault(); event.stopPropagation(); if (!event.repeat) checkbox.input.click(); return }
          }
          const tab = event.key === 'Tab', arrow = !event.shiftKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')
          if ((tab || arrow) && !event.metaKey && !event.ctrlKey && !event.altKey) {
            if (!target || target !== document.activeElement || target.closest('[hidden], [inert], [aria-hidden="true"]')) return
            const ordered = orderedFormFields(formId, sessionId)
            const controls = tab
              ? [...ordered.flatMap(field => Array.from(field.row.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | HTMLButtonElement>('input,textarea,select,button'))),
                ...(current!.actions.childElementCount > 1 ? Array.from(current!.actions.querySelectorAll<HTMLButtonElement>('button')) : []),
                ...Array.from(toasts.element.querySelectorAll<HTMLButtonElement>('button'))]
                .filter(control => control.isConnected && !control.disabled && control.tabIndex >= 0 && !control.closest('[hidden], [inert], [aria-hidden="true"]'))
              : ordered.map(field => field.accessory?.control ?? field.input)
            const index = controls.findIndex((control, index) => control === target || arrow && ordered[index]!.allDay?.input === target)
            if (index < 0 || arrow && ordered[index]!.node.props.fieldKind === 'textarea') return
            const direction = event.shiftKey || event.key === 'ArrowUp' ? -1 : 1
            const nextIndex = tab ? (index + direction + controls.length) % controls.length : Math.max(0, Math.min(controls.length - 1, index + direction))
            event.preventDefault(); event.stopPropagation(); controls[nextIndex]!.focus()
            return
          }
          if (event.key === 'Enter' && submitChord) { event.preventDefault(); if (!event.repeat) current!.actions.querySelector<HTMLButtonElement>('button')?.click() }
        })
      }
      const projected: Node[] = []
      const collectRows = (node: Node | string): void => {
        if (typeof node === 'string') return
        if (['raycast-text-field', 'raycast-form-description', 'raycast-form-separator'].includes(node.type)) projected.push(node)
        else if (node.type !== 'raycast-form' && !node.type.startsWith('raycast-action')) for (const child of node.children) collectRows(child)
      }
      for (const child of form.children) collectRows(child)
      const rows: HTMLElement[] = []
      for (const node of projected) {
        if (node.type === 'raycast-form-separator') {
          const rule = document.createElement('hr'); rule.className = 'm-0 w-full border-0 border-t border-border'; rows.push(rule); continue
        }
        if (node.type === 'raycast-form-description') {
          const row = document.createElement('div'), label = document.createElement('span'), text = document.createElement('p')
          row.className = 'flex min-w-0 flex-col gap-1'; row.dataset.slot = 'form-description'
          label.className = 'min-w-0 break-words text-sm font-medium'; label.textContent = String(node.props.title ?? ''); label.hidden = !label.textContent
          text.className = 'm-0 min-w-0 whitespace-pre-wrap break-words text-sm text-muted-foreground'; text.textContent = String(node.props.text ?? '')
          row.append(label, text); rows.push(row); continue
        }
        const id = node.props.fieldEventId
        if (typeof id !== 'string') continue
        liveFields.add(id)
        let field = fields.get(id)
        if (field && field.node.props.fieldKind !== node.props.fieldKind) { field.row.remove(); retireField(field); field = undefined }
        if (!field) {
          field = createUserRaycastField(document, node, sessionId, enqueueField, queryField); fields.set(id, field)
          const choiceField = field
          if (field.input.tagName === 'SELECT') field.accessory = createUserRaycastSearchAccessory(document, field, () => enqueueField(choiceField, 'fieldChanged'), {
            failed: () => reportArtworkError(formChoiceIconError),
            recovered: reconcileArtworkFeedback,
          }, 'form')
          if (node.props.fieldKind === 'date') {
            field.dateControl = createUserRaycastDateControl(document, field.input as HTMLInputElement, {
              label: () => choiceField.label.textContent || String(choiceField.node.props.title ?? 'Date'),
              context: () => dateContext(choiceField.node.props.dateType, choiceField.node.props.min, choiceField.node.props.max),
              value: () => fieldValue(choiceField) as string | null,
              current: () => !disposed && active?.sessionId === choiceField.sessionId && fields.get(String(choiceField.node.props.fieldEventId)) === choiceField,
              disabled: () => fieldDisabled(choiceField), choose: value => chooseDateField(choiceField, value),
              changed: () => { choiceField.dateError = dateError(choiceField); paintFieldError(choiceField) },
            })
            field.accessory = field.dateControl; field.label.htmlFor = field.dateControl.control.id
          }
        }
        if (node.props.fieldKind === 'date') {
          const reset = Number(node.props.resetRequest ?? 0)
          if (reset > (field.resetRequest ?? 0)) { delete field.emptyFullDay; field.dateControl?.reset() }
          if (reset > (field.resetRequest ?? 0) && field.dateError) { delete field.dirty; delete field.dateModeError }
          field.resetRequest = reset
          syncDateFieldMode(field, node)
        }
        field.node = node; field.formId = formId
        field.title.textContent = node.props.fieldKind === 'checkbox' ? String(node.props.title ?? '') : ''; field.title.hidden = !field.title.textContent
        field.label.textContent = String(node.props.fieldKind === 'checkbox' ? node.props.label ?? node.props.title ?? node.props.id : node.props.title ?? node.props.id ?? 'Field')
        field.input.setAttribute('aria-label', field.label.textContent)
        if (field.allDay) field.allDay.input.setAttribute('aria-label', `All Day for ${field.label.textContent}`)
        if (field.search) field.search.disabled = actionPending || queuedFields >= maxQueuedFields
        if (field.input.tagName === 'SELECT') syncChoices(field)
        else if (node.props.fieldKind === 'file') {
          paintFileStatus(field)
          const names: string[] | undefined = isUserRaycastFileNames(node.props.fileNames) ? JSON.parse(node.props.fileNames) : undefined
          const rows = (names?.length ? names : [names ? 'No Files Selected' : 'Files Unavailable']).map(name => { const row = document.createElement('li'); row.className = 'min-w-0 break-words'; row.textContent = name; return row })
          field.fileNames?.replaceChildren(...rows)
        } else (field.input as HTMLInputElement | HTMLTextAreaElement).placeholder = String(node.props.placeholder ?? '')
        field.input.disabled = fieldDisabled(field)
        field.row.toggleAttribute('data-disabled', field.input.disabled)
        field.info.textContent = String(node.props.info ?? (node.props.fieldKind === 'tagpicker' ? (field.input as HTMLSelectElement).options.length === 0 ? 'No tags are available.' : 'Choose one or more tags.' : '')); field.info.hidden = !field.info.textContent
        applyValue(field)
        field.dateError = dateError(field); paintFieldError(field)
        field.accessory?.update()
        rows.push(field.row)
      }
      reorder(current.group, rows)
      const actions: Node[] = []; collect(form, 'raycast-action', actions)
      const directActions = actions.slice(0, 16)
      const windows = /^win/i.test(document.defaultView!.navigator.platform)
      const primaryKeys = windows ? 'Control+Enter' : 'Meta+Enter'
      const assigned = directActions.find(action => typeof action.props.actionEventId === 'string' && actionShortcut(action.props.shortcut, windows)?.aria === primaryKeys)
      current.actions.replaceChildren()
      for (const action of directActions) if (typeof action.props.actionEventId === 'string') {
        const id = action.props.actionEventId
        const control = button(String(action.props.title ?? 'Run Action'), id, () => activateAction(action, control, sessionId, action.props.submitForm === true ? formId : undefined))
        setActionPresentation(control, action.props, current.actions.childElementCount === 0 && (!assigned || assigned === action))
        control.disabled = actionPending; current.actions.append(control)
      }
    }
    for (const [id, field] of fields) if (!liveFields.has(id)) retireField(field)
    for (const [id] of forms) if (!liveForms.has(id)) {
      forms.delete(id)
      if (lastFormFocus?.formId === id) lastFormFocus = undefined
    }
    reorder(rendered, [...liveForms].map(id => forms.get(id)!.element))
    reconcileArtworkFeedback()
    applyFocusRequests()
    syncActions()
  }
  const collectionToolbar = '[role="group"][aria-label="Extension Actions"]'
  const contentActionRegions = [collectionToolbar, '[data-slot="empty-view"]', '[aria-label="Extension Detail"]']
  const captureContentActionFocus = () => {
    const control = document.activeElement as HTMLButtonElement | null
    if (!active || !control?.matches('button[data-user-raycast-action]') || control.disabled || !rendered.contains(control)) return
    const selector = contentActionRegions.find(region => control.closest(region))
    if (!selector) return
    const selected = Boolean(control.closest('[aria-label="Selected Item Detail"]'))
    const item = selected ? rendered.querySelector<HTMLElement>('[data-item-id][aria-selected="true"]')?.dataset.itemId : undefined
    if (selected && item === undefined) return
    return { control, sessionId: active.sessionId, extensionId: active.extensionId, screen: navigationKey,
      selected, item, selector, action: control.dataset.userRaycastAction }
  }
  const restoreContentActionFocus = (focus: ReturnType<typeof captureContentActionFocus>): void => {
    if (!focus || disposed || focus.control.isConnected || document.activeElement !== document.body || active?.sessionId !== focus.sessionId || active.extensionId !== focus.extensionId || navigationKey !== focus.screen) return
    const region = rendered.querySelector<HTMLElement>(focus.selector)
    if (!region || Boolean(region.closest('[aria-label="Selected Item Detail"]')) !== focus.selected || region.closest('[hidden]')) return
    if (focus.selected && rendered.querySelector<HTMLElement>('[data-item-id][aria-selected="true"]')?.dataset.itemId !== focus.item) return
    const control = [...region.querySelectorAll<HTMLButtonElement>('button[data-user-raycast-action]')].find(button => button.dataset.userRaycastAction === focus.action)
    if (control?.isConnected && !control.disabled && !control.closest('[hidden]')) control.focus()
  }
  const renderDetail = (node: Node, sessionId: string, selected = false): HTMLElement => {
    const region = document.createElement('section'), format = document.createElement('span')
    const markdown = String(node.props.markdown ?? '')
    const isLoading = node.props.isLoading === true
    let text: HTMLElement
    try { text = renderUserRaycastDetailMarkdown(document, markdown, {
      links: node.children.filter(child => typeof child !== 'string' && child?.type === 'raycast-detail-markdown-link'),
      images: node.children.filter(child => typeof child !== 'string' && child?.type === 'raycast-detail-markdown-image'),
      createImage: (source, size, alt, title) => {
        const screen = navigationKey, revision = active?.revision
        let frame: HTMLElement
        frame = createUserRaycastGridImage(document, { contentLight: source, contentDark: source }, 'contain',
          () => !disposed && active?.sessionId === sessionId && active.revision === revision && navigationKey === screen,
          () => { if (frame?.isConnected) { const notice = document.createElement('span'); notice.dataset.slot = 'detail-image-unavailable'; notice.textContent = `${alt}${alt ? ' ' : ''}Image Unavailable`; frame.replaceWith(notice) } },
          'span', { natural: { ...size, alt, ...(typeof title === 'string' ? { title } : {}) } })
        frame.dataset.slot = 'detail-markdown-image'
        return frame
      },
      createLink: id => {
        const screen = navigationKey, revision = active?.revision
        const control = button('', id, () => runAction(id, sessionId, undefined, () => control.isConnected && !control.closest('[hidden], [inert], [aria-hidden="true"]') && navigationKey === screen && active?.revision === revision))
        control.disabled = actionPending
        return control
      },
    }) }
    catch {
      text = document.createElement('p'); text.className = 'm-0 min-w-0 break-words text-sm'; text.setAttribute('role', 'alert')
      text.textContent = 'This Markdown could not be displayed.'
    }
    region.setAttribute('aria-label', 'Extension Detail'); region.setAttribute('aria-busy', String(isLoading))
    region.className = 'relative flex min-w-0 flex-col gap-3 rounded-md border border-border p-3'
    format.dataset.slot = 'detail-format'; format.className = 'sr-only'; format.textContent = 'Markdown'
    text.dataset.slot = 'detail-text'
    const content = document.createElement('div'), body = document.createElement('div')
    content.className = selected ? 'flex min-w-0 flex-col gap-4' : 'flex min-w-0 flex-col gap-4 sm:flex-row'; body.className = 'flex min-w-0 flex-1 flex-col gap-2'
    body.append(format, text)
    if (isLoading) {
      const progress = document.createElement('progress')
      progress.setAttribute('aria-label', 'Loading Detail')
      progress.className = 'pointer-events-none absolute inset-x-0 top-0 h-1 w-full accent-primary'
      region.append(progress)
      if (markdown.length === 0) {
        const status = document.createElement('p')
        status.className = 'm-0 text-sm text-muted-foreground'; status.setAttribute('role', 'status'); status.textContent = 'Loading…'
        body.append(status)
      }
    }
    content.append(body); region.append(content)
    const metadata = node.children.find((child): child is Node => typeof child !== 'string' && child.type === 'raycast-detail-metadata')
    if (metadata) {
      const panel = document.createElement('section'); panel.setAttribute('aria-label', 'Detail Metadata'); panel.dataset.slot = 'detail-metadata'
      panel.className = selected ? 'flex min-w-0 flex-col gap-3 border-t border-border pt-3' : 'flex min-w-0 flex-1 flex-col gap-3 border-t border-border pt-3 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0'
      for (const child of metadata.children) {
        if (typeof child === 'string') continue
        if (child.type === 'raycast-detail-separator') {
          const rule = document.createElement('hr'); rule.className = 'm-0 border-0 border-t border-border'; panel.append(rule); continue
        }
        if (child.type !== 'raycast-detail-label' && child.type !== 'raycast-detail-tag-list' && child.type !== 'raycast-detail-link') continue
        const row = document.createElement('dl'), label = document.createElement('dt'), value = document.createElement('dd')
        row.className = 'm-0 flex min-w-0 flex-col gap-1'; label.className = 'min-w-0 break-words text-xs text-muted-foreground'; label.textContent = String(child.props.title ?? '')
        value.className = 'm-0 min-w-0 break-words text-sm'
        const decorate = (element: HTMLElement, kind: 'label' | 'tag', props: Node['props']): void => decorateUserRaycastDetailMetadataValue(document, element, kind, props,
          () => !disposed && active?.sessionId === sessionId, () => reportArtworkError(detailMetadataError), reconcileArtworkFeedback)
        if (child.type === 'raycast-detail-label') { value.textContent = String(child.props.text ?? ''); decorate(value, 'label', child.props) }
        else if (child.type === 'raycast-detail-link' && typeof child.props.actionEventId === 'string') {
          const id = child.props.actionEventId, screen = navigationKey
          const text = String(child.props.text ?? ''), fallback = label.textContent.trim() || 'Open Link'
          const control = button(text.trim() ? text : fallback, id, () => runAction(id, sessionId, undefined, () => control.isConnected && navigationKey === screen))
          control.setAttribute('role', 'link')
          control.className = 'min-w-0 break-words rounded-sm text-left text-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
          control.disabled = actionPending; value.append(control)
        }
        else {
          value.className = 'm-0 flex min-w-0 flex-wrap gap-1'; value.setAttribute('role', 'list'); value.setAttribute('aria-label', String(child.props.title ?? 'Tags'))
          for (const tag of child.children) if (typeof tag !== 'string' && tag.type === 'raycast-detail-tag') {
            const label = document.createElement('span'); label.setAttribute('role', 'listitem')
            if (typeof tag.props.actionEventId === 'string' && tag.props.actionEventId) {
              const id = tag.props.actionEventId, screen = navigationKey
              const control = button(String(tag.props.text ?? ''), id, () => runAction(id, sessionId, undefined, () => control.isConnected && navigationKey === screen))
              control.className = 'min-w-0 break-words rounded-md border border-border bg-surface px-2 py-1 text-xs text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
              control.disabled = actionPending; decorate(control, 'tag', tag.props); label.append(control)
            } else { label.className = 'min-w-0 break-words rounded-md border border-border px-2 py-1 text-xs'; label.textContent = String(tag.props.text ?? ''); decorate(label, 'tag', tag.props) }
            value.append(label)
          }
        }
        row.append(label, value); panel.append(row)
      }
      content.append(panel)
    }
    const actions: Node[] = []
    for (const child of node.children) if (typeof child !== 'string' && child.type === 'raycast-action-panel') collect(child, 'raycast-action', actions)
    const panel = document.createElement('div'); panel.dataset.slot = 'detail-actions'; panel.className = 'flex flex-wrap gap-2 border-t border-border pt-3'
    for (const action of actions.slice(0, 16)) if (typeof action.props.actionEventId === 'string') {
      const id = action.props.actionEventId, screen = navigationKey
      const control = button(String(action.props.title ?? 'Run Action'), id, () => activateAction(action, control, sessionId, undefined, () => control.isConnected && navigationKey === screen))
      setActionPresentation(control, action.props); control.disabled = actionPending; panel.append(control)
    }
    if (panel.childElementCount) region.append(panel)
    return region
  }
  const retireView = (): void => {
    stopAccessoryClock()
    toasts.clear()
    completedRun = undefined
    linearSignInFeedback = undefined
    closeDatePicker?.()
    lastFormFocus = pendingFormActionFocus = undefined
    actionRoot = undefined; actionsMenu?.update([], '')
    for (const field of fields.values()) retireField(field)
    selectionInFlight = undefined
    forms.clear(); formMode = false; actionPending = false; queuedFields = 0; fieldQueue = Promise.resolve(); navigationKey = navigationDepth = searchRequest = 0; navigationEventId = selectionEventId = undefined; reportedSelection = selectionSeed = collectionFailure = undefined; selectedItem = null; screenPositions.length = 0; searchText = ''; collectionPage = 0; rendered.replaceChildren()
    close.textContent = 'Back to Search'; close.disabled = false; delete close.dataset.userRaycastAction
  }
  const markRefreshSettingsUnavailable = (): void => {
    const { backgroundRefresh: _unconfirmed, ...known } = state
    state = { ...known, backgroundRefreshError: 'Background refresh details could not be confirmed. Reload details to try again.' }
  }
  const applyInstallation = (next: UserRaycastStatus): void => {
    preferences.close()
    reviewed = reviewedSource = removing = false
    state = next; running = active = undefined; acceptViews = false
    retireView(); argumentInputs.clearPasswords()
  }
  const applyInstallationMetadata = (next: UserRaycastStatus): void => {
    if (next.selectedId !== state.selectedId || next.digest !== state.digest || next.enabled !== state.enabled || next.installed !== state.installed) applyInstallation(next)
    else {
      const sourceCandidate = next.sourceCandidate ?? state.sourceCandidate
      state = sourceCandidate ? { ...next, sourceCandidate } : next
    }
  }
  const update = (message: UserRaycastMessage): void => {
    if (message.type === 'toast' && message.toastId !== undefined) {
      if (!isUserRaycastViewMessage(message)) return
      let disposition: 'applied' | 'discarded' = 'discarded'
      if (!disposed && !selecting && acceptViews && active && message.extensionId === active.extensionId && message.sessionId === active.sessionId && message.revision === active.revision) {
        try { disposition = toasts.update(message as UserRaycastMessage & { toastId: string; toastRevision: number }); toasts.setBlocked(storageBusy || !active || preferences.opened) }
        catch { setFeedback('Could not display the extension notification.', 'alert') }
      }
      void bridge.userRaycastEvent({ sessionId: message.sessionId, revision: message.revision, eventId: 'toast-presentation', kind: 'toastApplied', toastId: message.toastId, toastRevision: message.toastRevision!, toastOperation: message.toastOperation!, disposition }).catch(() => {
        if (!disposed && !selecting && acceptViews && active?.sessionId === message.sessionId) setFeedback('Could not confirm the extension notification.', 'alert')
      })
      return
    }
    if (disposed || selecting || !acceptViews) return
    if (message.type === 'launching') {
      if (!isUserRaycastViewMessage(message) || running?.sessionId === message.sessionId) return
      retireView(); operationRevision++; busy = false
      running = { sessionId: message.sessionId, launch: message.launch!, mode: message.mode! }
      active = { extensionId: message.extensionId, sessionId: message.sessionId, revision: -1 }
      argumentInputs.clearPasswords(); paint(); setFeedback('Starting Command')
      return
    }
    if (running && message.sessionId !== running.sessionId) return
    if (message.type === 'auth-url') {
      if (message.extensionId !== 'linear' || !message.url) return
      active = { extensionId: message.extensionId, sessionId: message.sessionId, revision: message.revision }
      const label = document.createElement('label')
      label.className = 'flex min-w-0 flex-col gap-2 text-sm'
      label.textContent = 'Linear Sign-In Link'
      const field = document.createElement('input')
      field.type = 'text'; field.readOnly = true; field.value = message.url; field.setAttribute('aria-label', 'Linear Sign-In Link')
      field.className = 'w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring'
      label.append(field)
      const hint = document.createElement('p')
      hint.className = 'm-0 text-sm text-muted-foreground'
      hint.textContent = 'Select and copy this link into your browser to sign in. Return here afterward. This test does not open a browser for you.'
      // Selecting text must not complete the pending sign-in or clear its feedback.
      const select = createButton('Select Sign-In Link', 'select-sign-in-link', () => { field.focus(); field.select() })
      select.disabled = false
      stopAccessoryClock()
      rendered.replaceChildren(label, hint, select)
      setFeedback('Waiting for Linear sign-in.')
      linearSignInFeedback = feedbackRevision
      return
    }
    if (message.type !== 'ready' && active && message.sessionId !== active.sessionId) return
    if (message.type === 'metadata') {
      const current = running?.launch ?? state.launch
      if (!isUserRaycastViewMessage(message) || !running && (!state.installed || !state.enabled) || !current || message.digest !== current.digest || message.command !== current.command
        || active && (message.extensionId !== active.extensionId || message.revision < active.revision)) return
      const { subtitle: _previous, ...previous } = current, launch = message.subtitle === null ? previous : { ...previous, subtitle: message.subtitle! }
      if (running) running.launch = launch
      if (state.launch?.command === message.command && state.digest === message.digest) state = { ...state, launch }
      paintSubtitle(); return
    }
    if (message.type === 'error') {
      if (options.presentation === 'feedback' && (!active || message.extensionId !== active.extensionId || message.revision < active.revision)) return
      retireView()
      active = undefined
      setFeedback(message.message ?? 'Extension failed', 'alert')
      dismissSettledFeedback()
      return
    }
    if (message.type === 'feedback-expired') {
      if (isUserRaycastViewMessage(message) && active && message.extensionId === active.extensionId && message.sessionId === active.sessionId && message.revision === active.revision) toasts.expire()
      return
    }
    if (message.type === 'toast-dismissed') {
      if (isUserRaycastViewMessage(message) && active && message.extensionId === active.extensionId && message.sessionId === active.sessionId) toasts.dismissed(message)
      return
    }
    if (message.type === 'retired') {
      if (!isUserRaycastViewMessage(message) || !active || message.extensionId !== active.extensionId || message.sessionId !== active.sessionId || message.revision !== active.revision) return
      stopAccessoryClock(); active = undefined; actionRoot = undefined; actionsMenu?.update([], ''); toasts.clear(); setActionPending(false)
      if (completedRun) setFeedback(completedRun.text, completedRun.role)
      dismissSettledFeedback()
      return
    }
    if (message.type === 'outcome') {
      if (!isUserRaycastViewMessage(message) || !active || message.extensionId !== active.extensionId || message.sessionId !== active.sessionId) return
      const toastOutcome = toasts.complete(message.eventId!)
      const text = message.succeeded ? message.eventId === 'run' ? 'Command Complete' : 'Action Complete' : message.message ?? 'Action failed', role = message.succeeded ? 'status' : 'alert'
      if (message.eventId === 'run' && runtimeMode() === 'no-view') { completedRun = { text, role }; if (!message.feedbackPending) active = undefined }
      if (!toastOutcome && (message.eventId !== 'run' || !message.feedbackPending)) setActionPending(false)
      applyFocusRequests(); setFeedback(text, role)
      dismissSettledFeedback()
      return
    }
    if (message.type === 'toast') {
      setFeedback(message.title ?? ''); return
    }
    if (!message.root || typeof message.root !== 'object') return
    const actionFocus = captureContentActionFocus()
    if (message.type === 'ready') {
      if (active?.sessionId !== message.sessionId) retireView()
      active = { extensionId: message.extensionId, sessionId: message.sessionId, revision: message.revision }
    }
    else if (!active || active.extensionId !== message.extensionId || active.sessionId !== message.sessionId || message.revision <= active.revision) return
    else active.revision = message.revision
    for (const [key, failure] of fieldFailures) if (failure.staleNotificationRevision !== undefined && active.revision > failure.staleNotificationRevision) clearFieldFailure(key)
    stopAccessoryClock()
    closeDatePicker?.()
    if (runtimeMode() === 'menu-bar') { rendered.replaceChildren(); setFeedback('Menu Bar Active'); return }
    if (runtimeMode() === 'no-view') { rendered.replaceChildren(); setFeedback('Running Command'); return }
    // Only replace this session's waiting message. Leave newer feedback and outside focus alone.
    const returningFromLinear = message.extensionId === 'linear' && linearSignInFeedback === feedbackRevision
    // Yield the initial Back button to search once. A later patch must respect
    // the user's choice to return to Back or another control.
    const focusCollectionSearch = (message.type === 'ready' && document.activeElement === close)
      || (returningFromLinear && (document.activeElement === close || rendered.contains(document.activeElement)))
    linearSignInFeedback = undefined
    if (returningFromLinear || message.type === 'ready' && feedback.textContent === 'Starting Command') setFeedback('', 'status')
    const root = message.root as Node
    actionRoot = root
    const nextKey = Number(root.props.navigationKey ?? 0), nextDepth = Number(root.props.navigationDepth ?? 0), nextRequest = Number(root.props.searchRequest ?? 0)
    const changedScreen = nextKey !== navigationKey, clearedSearch = nextRequest !== searchRequest
    const previousSelection = selectedItem, restoringScreen = changedScreen && nextDepth < navigationDepth && screenPositions[nextDepth] !== undefined
    let scroll = rendered.scrollTop
    if (changedScreen) {
      screenPositions[navigationDepth] = { scroll, page: collectionPage, item: selectedItem, ...(selectionSeed === undefined ? {} : { seed: selectionSeed }), ...(searchAccessory ? { accessory: { id: String(searchAccessory.node.props.fieldEventId), query: searchAccessory.search?.value ?? '', seeded: searchAccessory.seeded === true } } : {}) }
      if (nextDepth >= navigationDepth) screenPositions.length = nextDepth
      scroll = screenPositions[nextDepth]?.scroll ?? 0; collectionPage = screenPositions[nextDepth]?.page ?? 0
      selectedItem = screenPositions[nextDepth]?.item ?? null; selectionSeed = screenPositions[nextDepth]?.seed; reportedSelection = undefined; screenPositions.length = nextDepth + 1
    }
    if ((message.type === 'ready' || changedScreen || clearedSearch) && typeof root.props.searchText === 'string') searchText = root.props.searchText
    if (clearedSearch && root.props.searchScrollToTop !== false) scroll = 0
    const restoreCommandScroll = (): void => {
      rendered.scrollTop = scroll
      if (options.presentation || message.type !== 'ready' || rendered.hidden || rendered.inert) return
      // Open Command is replaced while starting. Reveal its result unless focus moved elsewhere.
      const focused = document.activeElement
      if (focused === document.body || focused === element || rendered.contains(focused)) {
        rendered.scrollIntoView?.({ block: 'center', inline: 'nearest' })
      }
    }
    navigationKey = nextKey; navigationDepth = nextDepth; searchRequest = nextRequest
    navigationEventId = typeof root.props.navigationEventId === 'string' ? root.props.navigationEventId : undefined
    selectionEventId = typeof root.props.selectionEventId === 'string' ? root.props.selectionEventId : undefined
    acknowledgedSearch = typeof root.props.collectionItemLimit === 'number' || selectionEventId !== undefined
    close.textContent = navigationEventId ? 'Back' : 'Back to Search'; close.disabled = navigationEventId ? actionPending : false
    if (navigationEventId) close.dataset.userRaycastAction = 'back'; else delete close.dataset.userRaycastAction
    const projectedForms: Node[] = []; collect(root, 'raycast-form', projectedForms)
    if (projectedForms.length) { if (searchAccessory) { retireField(searchAccessory); searchAccessory = undefined }; renderForms(projectedForms); restoreCommandScroll(); return }
    if (formMode) { for (const field of fields.values()) retireField(field); forms.clear(); formMode = false; lastFormFocus = undefined }
    const collections: Node[] = []; collect(root, 'raycast-list', collections); collect(root, 'raycast-grid', collections)
    const collection = collections[0], groups: Array<{ section?: Node; items: Node[] }> = []
    const dropdown = collection?.children.find((child): child is Node => typeof child !== 'string' && child.type === 'raycast-dropdown')
    const accessoryFocus = !changedScreen && searchAccessory?.row.contains(document.activeElement) ? document.activeElement as HTMLElement : undefined
    if (searchAccessory && (changedScreen || searchAccessory.node.props.fieldEventId !== dropdown?.props.fieldEventId)) { retireField(searchAccessory); searchAccessory = undefined }
    if (dropdown && typeof dropdown.props.fieldEventId === 'string') {
      if (!searchAccessory) {
        const field = createUserRaycastField(document, dropdown, active.sessionId, enqueueField, queryField)
        fields.set(dropdown.props.fieldEventId, field); searchAccessory = field
        field.accessory = createUserRaycastSearchAccessory(document, field, () => enqueueField(field, 'fieldChanged'), {
          failed: () => reportArtworkError(filterIconError),
          recovered: reconcileArtworkFeedback,
        })
        const stored = restoringScreen ? screenPositions[nextDepth]?.accessory : undefined
        if (stored?.id === dropdown.props.fieldEventId) { field.searchText = field.search!.value = stored.query; field.seeded = stored.seeded }
      }
      searchAccessory.node = dropdown; searchAccessory.input.disabled = actionPending || queuedFields >= maxQueuedFields; searchAccessory.search!.disabled = searchAccessory.input.disabled
      syncChoices(searchAccessory)
    }
    if (!collection) {
      const details: Node[] = []; collect(root, 'raycast-detail', details)
      if (details[0]) { rendered.replaceChildren(renderDetail(details[0], active!.sessionId)); reconcileArtworkFeedback(); restoreContentActionFocus(actionFocus); restoreCommandScroll(); syncActions(); return }
    }
    const isGrid = collection?.type === 'raycast-grid'
    const gridLayout = (section?: Node) => {
      const rawColumns = section?.props.columns ?? collection?.props.columns, rawRatio = section?.props.aspectRatio ?? collection?.props.aspectRatio
      const inset = section?.props.inset ?? collection?.props.inset
      return {
        columns: Number.isSafeInteger(rawColumns) ? Math.max(1, Math.min(8, Number(rawColumns))) : collection?.props.itemSize === 'small' ? 8 : collection?.props.itemSize === 'large' ? 3 : 5,
        aspectRatio: ['1', '3/2', '2/3', '4/3', '3/4', '16/9', '9/16'].includes(String(rawRatio)) ? String(rawRatio) : '1',
        padding: inset === 'sm' ? '5%' : inset === 'md' ? '10%' : inset === 'lg' ? '15%' : '0%',
        fit: (section?.props.fit ?? collection?.props.fit) === 'fill' ? 'cover' : 'contain',
      }
    }
    const rows = (node: Node, section?: Node): void => {
      if (node.type === 'raycast-list-item' || node.type === 'raycast-grid-item') {
        if (!groups.length || groups.at(-1)!.section !== section) groups.push({ ...(section ? { section } : {}), items: [] })
        groups.at(-1)!.items.push(node)
      } else if (!node.type.startsWith('raycast-action')) for (const child of node.children) if (typeof child !== 'string') rows(child, node.type === 'raycast-section' ? node : section)
    }
    rows(root)
    const itemIds = new Map(groups.flatMap(group => group.items).map((item, index) => [item, typeof item.props.id === 'string' ? item.props.id : `legacy-item-${index}`]))
    const previousItems = selectionItems
    selectionItems = new Set(itemIds.values())
    const seed = typeof collection?.props.selectedItemId === 'string' ? collection.props.selectedItemId : undefined
    if (seed !== selectionSeed || !changedScreen && seed && !previousItems.has(seed) && selectionItems.has(seed)) {
      selectionSeed = seed
      // An in-flight callback can echo its older value after a newer selection was reported.
      const olderEcho = !changedScreen && selectionInFlight?.sessionId === message.sessionId && selectionInFlight.screen === navigationKey
        && selectionInFlight.value === seed && reportedSelection !== undefined && reportedSelection !== seed
      if (seed && selectionItems.has(seed) && !olderEcho) selectedItem = seed
    }
    if (clearedSearch) collectionPage = 0
    const oldSearch = rendered.querySelector<HTMLInputElement>('input[aria-label="Search Extension"]')
    const searchFocused = document.activeElement === oldSearch
    // Keep the native editing session attached, but hand the next input to the new results.
    const draft = oldSearch && searchFocused && composing.has(oldSearch) && message.type === 'patch'
      && !changedScreen && !clearedSearch && !actionPending && root.props.searchable === true ? oldSearch : undefined
    if (oldSearch) searchHandlers.get(oldSearch)?.abort()
    const rowFocused = !changedScreen && Boolean(document.activeElement?.closest('[data-item-id]'))
    const selection = !changedScreen && !clearedSearch && oldSearch ? [oldSearch.selectionStart, oldSearch.selectionEnd] : undefined
    // Detaching an active filter cancels composition and can re-enter painting through blur.
    for (const child of Array.from(rendered.children)) if (child !== searchAccessory?.row && child !== draft) child.remove()
    const results = document.createElement('div'), loading = document.createElement('p')
    results.setAttribute('aria-label', 'Extension Results')
    results.className = 'min-w-0 flex-1'
    const detailPane = collection?.type === 'raycast-list' && collection.props.isShowingDetail === true ? document.createElement('aside') : undefined
    if (detailPane) { detailPane.setAttribute('aria-label', 'Selected Item Detail'); detailPane.className = 'min-w-0 flex-1' }
    const selectedRow = (): HTMLElement | undefined => [...results.querySelectorAll<HTMLElement>('[data-item-id]')].find(row => row.dataset.itemId === selectedItem)
    const focusSelection = (): void => { (selectedRow() ?? rendered.querySelector<HTMLInputElement>('[aria-label="Search Extension"]'))?.focus() }
    const scrollSelection = (): void => { selectedRow()?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }) }
    loading.dataset.slot = 'collection-loading'; loading.setAttribute('role', 'status'); loading.className = 'm-0 text-sm text-muted-foreground'
    loading.textContent = 'Loading…'; loading.hidden = collection?.props.isLoading !== true
    let matchedItems: Node[] = [], keyboardRows: Node[][] = []
    const selectItem = (id: string | null): void => {
      if (disposed || actionPending || queuedFields >= maxQueuedFields || !results.isConnected) return
      const previous = selectedItem; selectedItem = id
      const index = matchedItems.findIndex(item => itemIds.get(item) === id)
      if (index >= 0) collectionPage = Math.floor(index / 64)
      paintResults(previous)
    }
    const collectionKeys = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || inputMethodOwnsKey(event) || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || actionPending || queuedFields >= maxQueuedFields) return
      const index = matchedItems.findIndex(item => itemIds.get(item) === selectedItem)
      let next: number
      if (isGrid && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        const item = matchedItems[index], rowIndex = keyboardRows.findIndex(row => item !== undefined && row.includes(item))
        if (rowIndex < 0) return
        const row = keyboardRows[rowIndex]!, neighbor = keyboardRows[rowIndex + (event.key === 'ArrowDown' ? 1 : -1)]
        next = neighbor ? matchedItems.indexOf(neighbor[Math.min(row.indexOf(item!), neighbor.length - 1)]!) : index
      } else if (isGrid && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        if ((event.target as HTMLElement).closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return
        next = Math.max(0, Math.min(matchedItems.length - 1, index + (event.key === 'ArrowLeft' ? -1 : 1)))
      } else if (event.key === 'ArrowDown') next = Math.min(matchedItems.length - 1, index + 1)
      else if (event.key === 'ArrowUp') next = Math.max(0, index - 1)
      else if ((event.key === 'Home' || event.key === 'End') && !searchText) next = event.key === 'Home' ? 0 : matchedItems.length - 1
      else if (event.key === 'Enter' && !event.repeat) {
        if ((event.target as HTMLElement).closest('button')) return
        invokePrimaryAction(event)
        return
      } else return
      event.preventDefault(); if (matchedItems[next]) selectItem(itemIds.get(matchedItems[next]!)!)
    }
    results.addEventListener('keydown', collectionKeys)
    const paintResults = (previous = selectedItem, actionFocus = captureContentActionFocus()): void => {
      // New selected children declare the rule; an older/custom projection must not gain a second filter.
      const query = collection?.props.filtering === true ? searchText.trim() : ''
      const matches = groups.map(group => ({ ...group, items: group.items.flatMap(item => {
        if (!query) return [{ item, score: 0 }]
        let keywords: unknown
        try { keywords = JSON.parse(String(item.props.keywords ?? '[]')) } catch { keywords = [] }
        const text = [item.props.title, item.props.subtitle, ...(Array.isArray(keywords) ? keywords.filter(word => typeof word === 'string').slice(0, 128) : [])].join(' ')
        const match = fuzzysort.single(query, text)
        return match ? [{ item, score: match.score }] : []
      }) })).filter(group => group.items.length > 0)
      if (query) {
        for (const group of matches) group.items.sort((a, b) => b.score - a.score)
        if (collection?.props.keepSectionOrder !== true) matches.sort((a, b) => b.items[0]!.score - a.items[0]!.score)
      }
      matchedItems = matches.flatMap(group => group.items.map(match => match.item))
      const total = matchedItems.length, pages = Math.max(1, Math.ceil(total / 64))
      keyboardRows = []
      if (isGrid) for (let page = 0; page < pages; page++) {
        let offset = 0
        for (const group of matches) {
          const items = group.items.filter((_, index) => offset + index >= page * 64 && offset + index < (page + 1) * 64).map(match => match.item)
          offset += group.items.length
          const { columns } = gridLayout(group.section)
          for (let index = 0; index < items.length; index += columns) keyboardRows.push(items.slice(index, index + columns))
        }
      }
      if (!matchedItems.some(item => itemIds.get(item) === selectedItem)) selectedItem = matchedItems[0] ? itemIds.get(matchedItems[0])! : null
      const selectedIndex = matchedItems.findIndex(item => itemIds.get(item) === selectedItem)
      if (selectedIndex >= 0) collectionPage = Math.floor(selectedIndex / 64)
      collectionPage = Math.min(collectionPage, pages - 1)
      const focused = Boolean(document.activeElement?.closest('[data-item-id]'))
      let index = 0
      results.replaceChildren()
      for (const group of matches) {
        const selected = group.items.filter(() => { const position = index++; return position >= collectionPage * 64 && position < (collectionPage + 1) * 64 })
        if (!selected.length) continue
        if (group.section && group.section.props.title) {
          const heading = document.createElement('h3'); heading.dataset.slot = 'collection-section'
          heading.className = 'mb-1 mt-3 text-xs font-semibold text-muted-foreground first:mt-0'; heading.textContent = String(group.section.props.title); results.append(heading)
        }
        const list = document.createElement('ul'); list.className = isGrid ? 'm-0 grid list-none gap-2 p-0' : 'm-0 flex list-none flex-col gap-1 p-0'
        const layout = gridLayout(group.section)
        if (isGrid) list.style.gridTemplateColumns = `repeat(${layout.columns}, minmax(0, 1fr))`
        list.setAttribute('role', 'grid'); list.setAttribute('aria-label', String(group.section?.props.title ?? 'Extension Results'))
        for (const { item } of selected) {
          const row = document.createElement('li'), id = itemIds.get(item)!
          const recipe = isGrid ? 'flex min-w-0 flex-col items-stretch justify-center gap-2 rounded-md border border-border p-0 text-center' : 'flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg p-2'
          row.className = `${recipe} ${id === selectedItem ? 'bg-[var(--dsw-alias-bg-layer-3,color-mix(in_srgb,CanvasText_16%,Canvas))] text-accent-foreground' : ''}`
          if (!isGrid) row.dataset.slot = 'list-row'
          if (isGrid) { row.style.aspectRatio = layout.aspectRatio; row.style.padding = layout.padding }
          row.dataset.itemId = id; row.setAttribute('role', 'row'); row.setAttribute('aria-selected', String(id === selectedItem)); row.tabIndex = id === selectedItem ? 0 : -1
          row.addEventListener('click', event => { if (!(event.target as HTMLElement).closest('button')) selectItem(id) })
          const hasIcon = !isGrid && hasUserRaycastItemIcon(item.props)
          if (hasIcon) {
            const icon = document.createElement('div')
            icon.dataset.slot = 'item-icon'; icon.setAttribute('role', 'gridcell')
            icon.style.width = icon.style.height = '24px'; icon.className = 'flex shrink-0 items-center justify-center text-muted-foreground'
            const fail = (): void => {
              icon.dataset.itemIconError = 'true'
              reportArtworkError(itemIconError)
            }
            try {
              const sessionId = active!.sessionId, props = userRaycastItemIconContent(item.props)
              const image = createUserRaycastGridImage(document, { ...props, title: '' }, 'contain', () => !disposed && active?.sessionId === sessionId, {
                failed: fail,
                recovered: () => { delete icon.dataset.itemIconError; reconcileArtworkFeedback() },
              }, 'div', { decorative: !props.contentTooltip, unavailable: { label: 'Unsupported Icon' } })
              icon.append(image)
            } catch {
              const fallback = document.createElement('span'); fallback.setAttribute('role', 'img'); fallback.setAttribute('aria-label', 'Unsupported Icon'); fallback.textContent = '?'
              icon.replaceChildren(fallback); fail()
            }
            row.append(icon)
          }
          if (isGrid && USER_RAYCAST_GRID_COLOR_FIELDS.some(key => Object.hasOwn(item.props, key))) {
            const content = document.createElement('div')
            content.dataset.slot = 'grid-content'; content.setAttribute('role', 'gridcell'); content.className = 'box-border w-full shrink-0'
            content.style.aspectRatio = layout.aspectRatio; content.style.padding = layout.padding
            const fail = (): void => { content.dataset.gridColorError = 'true'; content.textContent = 'Unsupported Grid Color'; reportArtworkError(gridColorError) }
            try {
              const sessionId = active!.sessionId
              content.append(createUserRaycastGridColor(document, item.props, () => !disposed && active?.sessionId === sessionId, fail))
              row.style.aspectRatio = row.style.padding = ''
            } catch { fail() }
            row.append(content)
          }
          if (isGrid && !USER_RAYCAST_GRID_COLOR_FIELDS.some(key => Object.hasOwn(item.props, key))
            && USER_RAYCAST_GRID_IMAGE_FIELDS.some(key => Object.hasOwn(item.props, key))) {
            const content = document.createElement('div')
            content.dataset.slot = 'grid-content'; content.setAttribute('role', 'gridcell'); content.className = 'box-border w-full shrink-0'
            content.style.aspectRatio = layout.aspectRatio; content.style.padding = layout.padding
            const fail = (): void => {
              content.dataset.gridImageError = 'true'
              reportArtworkError(gridImageError)
            }
            try {
              const sessionId = active!.sessionId
              const image = createUserRaycastGridImage(document, item.props, layout.fit, () => !disposed && active?.sessionId === sessionId, {
                failed: fail,
                recovered: () => { delete content.dataset.gridImageError; reconcileArtworkFeedback() },
              }, 'div', { unavailable: { label: 'Unsupported Grid Image', text: 'Unsupported Grid Image' } })
              // Intrinsic bitmap height must not enlarge the aspect-ratio box. The absolute padded canvas owns sizing.
              const canvas = document.createElement('div')
              content.style.position = 'relative'; canvas.style.position = 'absolute'; canvas.style.inset = '0'
              canvas.style.boxSizing = 'border-box'; canvas.style.padding = layout.padding
              canvas.append(image); content.append(canvas); row.style.aspectRatio = row.style.padding = ''
            } catch { content.textContent = 'Unsupported Grid Image'; fail() }
            row.append(content)
          }
          const accessories = !isGrid ? item.children.filter((child): child is Node => typeof child !== 'string' && child.type === 'raycast-list-accessory') : []
          const gridAccessories = isGrid ? item.children.filter((child): child is Node => typeof child !== 'string' && child.type === 'raycast-grid-accessory') : []
          let labels: HTMLElement = row
          if (gridAccessories.length) {
            const footer = document.createElement('div')
            footer.dataset.slot = 'grid-item-metadata'; footer.setAttribute('role', 'gridcell'); footer.className = 'flex min-w-0 items-center gap-2 text-left'
            labels = document.createElement('div'); labels.className = 'min-w-0 flex-1'
            footer.append(labels); row.append(footer)
            const icon = document.createElement('span'), sessionId = active!.sessionId
            icon.dataset.slot = 'grid-accessory'; icon.className = 'inline-flex shrink-0 items-center justify-center'
            icon.style.width = icon.style.height = '16px'
            const fail = (): void => {
              icon.dataset.gridAccessoryError = 'true'
              reportArtworkError(gridAccessoryError)
            }
            try {
              const entry = gridAccessories[0]!
              if (gridAccessories.length !== 1 || entry.children.length !== 0 || !isUserRaycastGridAccessoryProjection(entry.props)) throw Error('Invalid Grid accessory')
              const tooltip = String(entry.props.tooltip ?? '')
              icon.title = tooltip
              if (tooltip) { icon.setAttribute('role', 'img'); icon.setAttribute('aria-label', tooltip) }
              else icon.setAttribute('aria-hidden', 'true')
              const image = createUserRaycastGridImage(document, { ...userRaycastItemIconContent(entry.props), contentTooltip: '', title: '' }, 'contain', () => !disposed && active?.sessionId === sessionId, {
                failed: fail,
                recovered: () => { delete icon.dataset.gridAccessoryError; reconcileArtworkFeedback() },
              }, 'span')
              image.setAttribute('aria-hidden', 'true'); icon.append(image)
            } catch { icon.textContent = '?'; fail() }
            footer.append(icon)
          }
          const name = document.createElement('span'); name.dataset.slot = 'item-title'; if (labels === row) name.setAttribute('role', 'gridcell'); name.className = `min-w-0 break-words text-sm${hasIcon || accessories.length ? ' flex-1' : ''}`; name.textContent = String(item.props.title ?? ''); labels.append(name)
          if (!isGrid) name.classList.add('basis-40', 'font-medium', 'flex-1')
          if (item.props.subtitle && !detailPane) {
            const subtitle = document.createElement('span')
            if (labels === row) subtitle.setAttribute('role', 'gridcell')
            subtitle.className = 'launcher-result-hint min-w-0 break-words text-xs text-muted-foreground'
            if (labels !== row) subtitle.classList.add('block')
            subtitle.textContent = String(item.props.subtitle)
            labels.append(subtitle)
          }
          if (accessories.length) {
            const group = document.createElement('div'), sessionId = active!.sessionId
            group.dataset.slot = 'item-accessories'; group.setAttribute('role', 'gridcell'); group.className = 'ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2'
            const fail = (entry: HTMLElement): void => {
              entry.dataset.listAccessoryError = 'true'
              reportArtworkError(listAccessoryError)
            }
            const unsupported = (): void => { const hint = document.createElement('span'); hint.textContent = 'Unsupported Accessory'; group.append(hint); fail(hint) }
            if (accessories.length > USER_RAYCAST_LIST_ACCESSORY_LIMIT) unsupported()
            else for (const entry of accessories) {
              try {
                if (entry.children.length !== 0) throw Error('Invalid List accessory children')
                group.append(createUserRaycastListAccessory(document, entry.props, () => !disposed && active?.sessionId === sessionId, fail, () => reconcileArtworkFeedback()))
              } catch { unsupported() }
            }
            row.append(group)
          }
          list.append(row)
        }
        results.append(list)
      }
      if (!total && collection?.props.isLoading !== true) {
        const empty = collection?.children.find((child): child is Node => typeof child !== 'string' && child.type === 'raycast-empty')
        const actions: Node[] = [], sessionId = active!.sessionId, revision = active!.revision
        if (empty) collect(empty, 'raycast-action', actions)
        results.append(createUserRaycastEmptyView(document, empty, {
          fallbackTitle: root.props.searchable === true && searchText.trim() ? 'No Matching Items' : 'No items yet.', actions,
          current: () => !disposed && active?.sessionId === sessionId && active.revision === revision,
          createAction: (action, visible) => {
            const control = button(String(action.props.title ?? 'Run Action'), String(action.props.actionEventId), () => activateAction(action, control, sessionId, undefined, visible))
            setActionPresentation(control, action.props); control.disabled = actionPending; return control
          },
          failed: () => reportArtworkError(emptyImageError),
          recovered: reconcileArtworkFeedback,
        }))
      }
      if (pages > 1) {
        const paging = document.createElement('nav'); paging.setAttribute('aria-label', 'Result Pages'); paging.className = 'mt-2 flex items-center gap-2 text-sm'
        for (const [label, delta] of [['Previous', -1], ['Next', 1]] as const) {
          const control = document.createElement('button'); control.type = 'button'; control.textContent = label; control.setAttribute('aria-label', `${label} Results`)
          control.className = 'rounded-md border border-border px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'; control.dataset.boundary = String(collectionPage + delta < 0 || collectionPage + delta >= pages)
          control.disabled = actionPending || queuedFields >= maxQueuedFields || control.dataset.boundary === 'true'
          control.addEventListener('click', () => {
            if (disposed || !results.isConnected || control.disabled || actionPending || queuedFields >= maxQueuedFields) return
            const focused = document.activeElement === control
            const previous = selectedItem; collectionPage += delta; selectedItem = itemIds.get(matchedItems[collectionPage * 64]!)!; paintResults(previous); rendered.scrollTop = 0
            if (!focused) return
            const destination = results.querySelector<HTMLButtonElement>(`[aria-label="${label} Results"]:not([disabled])`)
              ?? results.querySelector<HTMLButtonElement>('[aria-label="Result Pages"] button:not([disabled])')
            const bounds = destination?.getBoundingClientRect(), viewport = rendered.getBoundingClientRect()
            // Focusing a clipped pager would scroll the new selection out of view.
            if (destination && bounds && bounds.top >= viewport.top && bounds.bottom <= viewport.bottom) destination.focus()
            else focusSelection()
          }); paging.append(control)
        }
        const count = document.createElement('span'); count.setAttribute('role', 'status'); count.textContent = `Items ${collectionPage * 64 + 1}–${Math.min(total, (collectionPage + 1) * 64)} of ${total}`; paging.append(count); results.append(paging)
      }
      if (detailPane) {
        const item = matchedItems.find(item => itemIds.get(item) === selectedItem)
        const detail = item?.children.find((child): child is Node => typeof child !== 'string' && child.type === 'raycast-detail')
        detailPane.replaceChildren(...(detail ? [renderDetail(detail, active!.sessionId, true)] : [])); detailPane.hidden = !detail
      }
      if (focused) focusSelection()
      if (actionFocus?.selector !== collectionToolbar) restoreContentActionFocus(actionFocus)
      syncActions(matchedItems[selectedIndex])
      syncAccessoryClock()
      reconcileArtworkFeedback()
      if (selectedItem !== previous) scrollSelection()
      if (selectionEventId && selectedItem !== reportedSelection && queuedFields < maxQueuedFields) { reportedSelection = selectedItem; queueCollectionEvent({ kind: 'selectionChanged', value: selectedItem }) }
    }
    if (searchAccessory) {
      if (searchAccessory.row.parentNode !== rendered) rendered.insertBefore(searchAccessory.row, draft ?? null)
      if (accessoryFocus && document.activeElement === document.body && searchAccessory.row.contains(accessoryFocus)) accessoryFocus.focus()
      seedSearchAccessory()
    }
    if (root.props.searchable === true) {
      const search = draft ?? document.createElement('input')
      if (!draft) {
        search.type = 'search'; search.maxLength = 16384; search.setAttribute('aria-label', 'Search Extension'); search.className = 'mb-2 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring'
        search.value = searchText
      }
      search.placeholder = typeof collection?.props.searchBarPlaceholder === 'string' ? collection.props.searchBarPlaceholder : ''
      search.disabled = actionPending
      const sessionId = active!.sessionId
      const changed = (): void => {
        if (disposed || search.disabled || !search.isConnected || active?.sessionId !== sessionId || search.value === searchText) return
        searchText = search.value; collectionPage = 0
        if (acknowledgedSearch) queueCollectionEvent({ kind: 'searchChanged', value: searchText })
        else void bridge.userRaycastEvent({ sessionId, revision: active.revision, eventId: 'search', kind: 'searchChanged', value: searchText }).catch(error => { setFeedback(String(error).slice(0, 512)) })
        paintResults()
      }
      const handlers = new document.defaultView!.AbortController()
      searchHandlers.set(search, handlers)
      search.addEventListener('input', () => { if (!composing.has(search)) changed() }, { signal: handlers.signal })
      search.addEventListener('compositionend', changed, { signal: handlers.signal })
      search.addEventListener('keydown', collectionKeys, { signal: handlers.signal })
      if (!draft) {
        rendered.append(search)
        if (searchFocused) { search.focus(); if (selection?.[0] != null && selection[1] != null) search.setSelectionRange(selection[0], selection[1]) }
        else if (focusCollectionSearch && canFocus(search)) search.focus()
      }
    }
    if (detailPane) {
      const layout = document.createElement('div'); layout.className = 'flex min-w-0 flex-col gap-4 sm:flex-row'; layout.append(results, detailPane); rendered.append(loading, layout)
    } else rendered.append(loading, results)
    paintResults(selectedItem, actionFocus)
    // A late image may have repainted the row and restored its exact action.
    if (rowFocused && document.activeElement === document.body) focusSelection()
    const collectionActions: Node[] = []
    for (const child of collection?.children ?? []) if (typeof child !== 'string' && child.type === 'raycast-action-panel') collect(child, 'raycast-action', collectionActions)
    if (collectionActions.length) {
      const toolbar = document.createElement('div'), sessionId = active!.sessionId, screen = navigationKey
      toolbar.setAttribute('role', 'group'); toolbar.setAttribute('aria-label', 'Extension Actions'); toolbar.className = 'mt-2 flex flex-wrap gap-2'
      for (const action of collectionActions) if (typeof action.props.actionEventId === 'string') {
        const id = action.props.actionEventId
        const control = button(String(action.props.title ?? 'Run Action'), id, () => activateAction(action, control, sessionId, undefined, () => navigationKey === screen
          && [...rendered.querySelectorAll<HTMLButtonElement>('[aria-label="Extension Actions"] button[data-user-raycast-action]')].some(button => button.dataset.userRaycastAction === id && !button.closest('[hidden], [inert], [aria-hidden="true"]'))))
        setActionPresentation(control, action.props); control.disabled = actionPending; toolbar.append(control)
      }
      rendered.append(toolbar)
      if (actionFocus?.selector === collectionToolbar) restoreContentActionFocus(actionFocus)
    }
    if (root.props.collectionLimited === true) {
      const limit = root.props.collectionItemLimit, hint = document.createElement('p'); hint.className = 'mt-2 text-sm text-muted-foreground'; hint.setAttribute('role', 'status')
      hint.textContent = typeof limit === 'number' && Number.isSafeInteger(limit) && limit > 0 && limit <= 256 ? `This command exceeds the ${limit}-item compatibility limit.` : 'This command exceeds its collection compatibility limit.'
      rendered.append(hint)
    }
    restoreCommandScroll()
    reconcileArtworkFeedback()
    if (!restoringScreen && selectedItem !== previousSelection) scrollSelection()
  }
  const goBack = (): void => {
    if (disposed) return
    commandShortcuts.cancelRecording()
    if (preferences.opened) { if (!preferencesBusy && !busy) preferences.close(); return }
    if (navigationEventId && active) {
      if (busy || actionPending) return
      const sessionId = active.sessionId, screen = navigationKey
      // A search response can replace the Back handle while this screen stays mounted.
      void runAction(() => navigationKey === screen ? navigationEventId : undefined, sessionId).catch(error => {
        if (!disposed && active?.sessionId === sessionId && navigationKey === screen) setFeedback(String(error).slice(0, 512), 'alert')
      })
    } else void bridge.userRaycastClose().then(onClose).catch(error => { setFeedback(String(error).slice(0, 512), 'alert') })
  }
  const invokePrimaryAction = (event: KeyboardEvent): void => {
    const primary = actionsMenu?.primary ?? rendered.querySelector<HTMLButtonElement>(`
      [data-slot="detail-actions"] button[data-user-raycast-action],
      [aria-label="Empty View Actions"] button[data-user-raycast-action],
      [aria-label="Extension Actions"] button[data-user-raycast-action]`)
    if (!primary || primary.disabled || primary.closest('[hidden], [inert], [aria-hidden="true"]')) return
    event.preventDefault()
    event.stopPropagation()
    primary.click()
  }
  const keydown = (event: KeyboardEvent): void => {
    // A candidate key can lack isComposing. Leave the native edit alone and
    // keep Escape from reaching the launcher's outer close handler.
    if (inputMethodOwnsKey(event)) { event.stopPropagation(); return }
    if (recordingBusy) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); commandShortcuts.cancelRecording() }
      return
    }
    if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || disposed) return
    const target = event.target as HTMLElement | null
    if (event.key === 'Enter' && !busy && !actionPending && active && !formMode && !preferences.opened && !actionsMenu?.opened && !target?.closest('input, textarea, select, button, [contenteditable]:not([contenteditable="false"])')) {
      invokePrimaryAction(event)
      return
    }
    const editingField = target?.closest('input, textarea, select, [data-user-raycast-file-field], [contenteditable]:not([contenteditable="false"])')
      || formMode && target?.closest('[data-slot="field"]')
    if (event.key !== 'Escape' && !(event.key === 'Backspace' && !editingField)) return
    event.preventDefault(); event.stopPropagation()
    if (preferences.opened) goBack()
    else if (event.key === 'Escape' && searchText && rendered.querySelector('input[aria-label="Search Extension"]') && active && !actionPending) {
      const search = rendered.querySelector<HTMLInputElement>('input[aria-label="Search Extension"]')!
      search.value = ''; rendered.scrollTop = 0
      search.dispatchEvent(new document.defaultView!.Event('input', { bubbles: true }))
    } else goBack()
  }
  const shortcutKeydown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || inputMethodOwnsKey(event) || event.repeat || disposed || !element.isConnected || busy || recordingBusy || storageBusy || !active) return
    const target = event.target as HTMLElement | null
    if (preferences.opened || target?.closest('[data-user-raycast-arguments]')) return
    const windows = /^win/i.test(document.defaultView?.navigator.platform ?? ''), primary = windows ? event.ctrlKey && !event.metaKey : event.metaKey && !event.ctrlKey
    if (primary && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k' && (actionsMenu?.toggle() || formMode)) { event.preventDefault(); event.stopPropagation(); return }
    if (target?.closest('[data-slot="action-panel"]') && !event.metaKey && !event.ctrlKey && !event.altKey) return
    if (!actionPending && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'p' && searchAccessory?.row.isConnected) { event.preventDefault(); event.stopPropagation(); searchAccessory.accessory?.open(); return }
    const modifiers = Number(event.metaKey) | Number(event.ctrlKey) << 1 | Number(event.altKey) << 2 | Number(event.shiftKey) << 3
    if (!modifiers) return
    const key = event.key.toLowerCase(), editable = target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')
    const primaryModifier = windows ? 2 : 1
    // Native editing uses exact platform gestures; Cmd+Shift+C and Cmd+Ctrl+C are command actions, not Copy.
    const editsText = modifiers === primaryModifier && (windows ? ['a', 'c', 'v', 'x', 'y', 'z'] : ['a', 'c', 'v', 'x', 'z']).includes(key)
      || modifiers === (primaryModifier | 8) && ['v', 'z'].includes(key)
      || !windows && (modifiers === 2 || modifiers === 10) && ['a', 'b', 'd', 'e', 'f', 'h', 'k', 'n', 'o', 'p', 't', 'u', 'v', 'w', 'y'].includes(key)
    const collectionSearch = editable === rendered.querySelector('[aria-label="Search Extension"]')
    const navigatesControl = ['arrowleft', 'arrowright', 'home', 'end', 'backspace', 'delete', 'tab'].includes(key)
      || !collectionSearch && ['arrowup', 'arrowdown', 'pageup', 'pagedown'].includes(key)
    if ((event.metaKey || event.ctrlKey) && !event.altKey && ['+', '=', '-', '0'].includes(key)) return
    if (editable && (!(modifiers & 7) || navigatesControl || editsText)) return
    const physical = event.altKey && /^(Key[A-Z]|Digit[0-9])$/.test(event.code) ? event.code.replace(/^(Key|Digit)/, '').toLowerCase() : undefined
    const formSubmit = formMode && !actionsMenu?.opened && modifiers === primaryModifier && key === 'enter'
    const ownerForm = formSubmit ? target?.closest('form') : undefined
    const matches = (shortcut: ActionShortcut | undefined) =>
      shortcut?.modifiers === modifiers && (shortcut.key === key || shortcut.key === physical)
    const matchingButton = (scope: HTMLElement) => [...scope.querySelectorAll<HTMLButtonElement>('button[aria-keyshortcuts]')].find(control =>
      matches(actionShortcuts.get(control)) && canFocus(control) && (!ownerForm || !rendered.contains(control) || ownerForm.contains(control)))
    let control = matchingButton(toasts.element)
    // Row commands stay in the projection. A shortcut must never require a hidden button per result.
    const anchor = actionsMenu?.primary
    if (!control && !actionsMenu?.opened && anchor && canFocus(anchor)) {
      const action = itemActions.find(node => typeof node.props.actionEventId === 'string' && matches(actionShortcut(node.props.shortcut, windows)))
      if (action) {
        event.preventDefault(); event.stopPropagation()
        void execute(() => activateItemAction(action, anchor))
        return
      }
    }
    control ??= matchingButton(actionsMenu?.opened ? actionsMenu.panel : rendered)
    const ownerFormId = ownerForm ? [...forms].find(([, form]) => form.element === ownerForm)?.[0] : undefined
    if (!control && actionsMenu?.invokeSubmenuShortcut(event, raw => {
      const shortcut = actionShortcut(raw, windows)
      return shortcut?.modifiers === modifiers && (shortcut.key === key || shortcut.key === physical)
    }, ownerFormId)) { event.preventDefault(); event.stopPropagation(); return }
    // A fieldless form can leave focus on Back or the command region, outside its form key handler.
    if (!control && formSubmit && forms.size === 1 && !closeDatePicker && !actionPending
      && target === document.activeElement && (target === close || target === element)) {
      const [form] = forms.values()
      const submit = form?.actions.querySelector<HTMLButtonElement>('button')
      if (submit && canFocus(submit)) control = submit
    }
    if (!control) return
    event.preventDefault(); event.stopPropagation(); control.click()
  }
  const canFocus = (control: HTMLElement): boolean => control.isConnected && element.contains(control)
    && !control.matches(':disabled, input[type="hidden"]') && !control.closest('[hidden], [inert], [aria-hidden="true"]')
  const formFocusOwner = (control: Element | null): FormFocus | undefined => {
    if (disposed || !active || !formMode || rendered.hidden || rendered.inert
      || !(control instanceof document.defaultView!.HTMLElement) || !canFocus(control)
      || !control.matches('input,textarea,select,button')) return
    const sessionId = active.sessionId
    const shell = control.closest('form')
    for (const [formId, form] of forms) {
      if (form.element !== shell || form.element.parentElement !== rendered) continue
      const owned = form.actions.parentElement === form.element && form.actions.contains(control)
        || [...fields.values()].some(field => field.sessionId === sessionId && field.formId === formId
          && !field.input.disabled && field.row.parentElement === form.group && field.row.contains(control))
      if (owned) return { control, formId, sessionId }
    }
  }
  const rememberFormFocus = (event: FocusEvent): void => {
    const owner = formFocusOwner(event.target as Element | null)
    if (owner) lastFormFocus = owner
  }
  const focus = (): void => {
    if (disposed || !element.isConnected || element.closest('[hidden], [inert], [aria-hidden="true"]')) return
    if (formMode && active) {
      // Preferences and action pickers retain their own focus custody while open.
      if (preferences.opened || actionsMenu?.opened || closeDatePicker || rendered.hidden || rendered.inert
        || [...document.querySelectorAll('dialog[open]')].some(dialog => !element.contains(dialog))) return
      if (formFocusOwner(document.activeElement)) return
      const previous = lastFormFocus, remembered = previous && formFocusOwner(previous.control)
      if (remembered && previous && remembered.formId === previous.formId && remembered.sessionId === previous.sessionId) {
        remembered.control.focus(); return
      }
      lastFormFocus = undefined
      for (const shell of rendered.querySelectorAll<HTMLFormElement>(':scope > form')) {
        const entry = [...forms].find(([, form]) => form.element === shell)
        if (!entry) continue
        for (const field of orderedFormFields(entry[0], active.sessionId)) {
          const control = field.accessory?.control ?? field.input
          if (formFocusOwner(control)) { control.focus(); return }
        }
      }
    }
    if (canFocus(close)) close.focus()
  }
  element.addEventListener('focusin', rememberFormFocus)
  const unsubscribe = bridge.onUserRaycastView(update)
  const keyboard = new document.defaultView!.AbortController()
  const capture = { capture: true, signal: keyboard.signal }
  const beginComposition = (event: Event): void => { if (event.target) composing.add(event.target) }
  element.addEventListener('compositionstart', beginComposition, capture)
  element.addEventListener('input', event => { if ((event as InputEvent).isComposing) beginComposition(event) }, capture)
  const endComposition = (event: Event): void => { if (event.target) composing.delete(event.target) }
  element.addEventListener('compositionend', endComposition, capture)
  element.addEventListener('focusout', endComposition, capture)
  element.addEventListener('keydown', shortcutKeydown, capture)
  element.addEventListener('keydown', keydown, { signal: keyboard.signal })
  paint()
  if (!options.presentation) void bridge.userRaycastState().then(result => { if (!disposed) { state = result; paint() } }).catch(error => { if (!disposed) setFeedback(String(error).slice(0, 512), 'alert') })
  return { element, update, dismissWhenSettled, focus, dispose: () => { disposed = true; lastFormFocus = undefined; element.removeEventListener('focusin', rememberFormFocus); buildStorage.dispose(); savedTextActions.dispose(); launcherVisibility.dispose(); extensionVisibility.dispose(); commandVisibility.dispose(); commandAliases.dispose(); commandShortcuts.dispose(); extensionAppearance.dispose(); refreshSettings.dispose(); preferences.dispose(); stopAccessoryClock(); toasts.dispose(); argumentInputs.dispose(); closeDatePicker?.(); actionsMenu?.dispose(); themeObserver.disconnect(); screenPositions.length = 0; keyboard.abort(); for (const field of fields.values()) retireField(field); unsubscribe() } }
}
