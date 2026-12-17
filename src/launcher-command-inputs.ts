import { snapshotUserRaycastRootCommandInfo, snapshotUserRaycastRootInput, type UserRaycastRootCommandInfo, type UserRaycastRootInput } from './user-raycast-contract.ts'
import type { LauncherPublicResultItem } from './launcher-actions.ts'
import type { LauncherPreloadBridge } from './launcher-preload-bridge.ts'
import { createUserRaycastArguments } from './launcher-user-raycast-arguments.ts'

type SelectedCommand = Readonly<{ actionId: string; resultSetId: string; itemId: string; mode: 'command' | 'fallback' }>
type Options = Readonly<{
  document: Document
  search: HTMLInputElement
  bridge: Pick<LauncherPreloadBridge, 'commandInfo'>
  submit: () => void
  refreshResults?: (reason: 'automatic' | 'manual') => Promise<void>
  onReady?: (item: LauncherPublicResultItem, resultSetId: string, info: UserRaycastRootCommandInfo) => void
}>
const textBytes = (value: string): number => new TextEncoder().encode(value).byteLength

/** A transient pre-launch form for one selected, authorized launcher action. */
export function createLauncherCommandInputs(options: Options) {
  const { document, search, bridge } = options
  const element = document.createElement('section')
  element.dataset.launcherCommandInputs = 'true'
  element.className = 'flex min-w-0 flex-col gap-2'
  element.hidden = true
  const status = document.createElement('p')
  status.className = 'm-0 text-xs text-muted-foreground'
  status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite')
  const argumentsForm = createUserRaycastArguments(document, options.submit)
  element.append(status, argumentsForm.element)
  let selected: SelectedCommand | undefined, metadata: UserRaycastRootCommandInfo | undefined
  let epoch = 0, busy = false, loading = false, disposed = false, cacheBytes = 0
  const drafts = new Map<string, Readonly<{ values: Readonly<Record<string, string>>; bytes: number }>>()
  let targetKey: string | undefined

  const definitionKey = (info: UserRaycastRootCommandInfo): string => JSON.stringify([
    info.installationId, info.launch.digest, info.launch.command, info.launch.arguments,
  ])
  const saveDraft = (): void => {
    if (!targetKey || !metadata) return
    const values: Array<[string, string]> = []
    for (const field of argumentsForm.element.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input,select')) {
      if (field instanceof document.defaultView!.HTMLInputElement && field.type === 'password') continue
      values.push([field.name, field.value])
    }
    const snapshot = Object.freeze(Object.fromEntries(values))
    const bytes = textBytes(JSON.stringify([targetKey, snapshot]))
    if (bytes > 65536) return
    const previous = drafts.get(targetKey)
    if (previous) cacheBytes -= previous.bytes
    drafts.delete(targetKey)
    drafts.set(targetKey, Object.freeze({ values: snapshot, bytes })); cacheBytes += bytes
    while (drafts.size > 16 || cacheBytes > 65536) {
      const oldest = drafts.keys().next().value as string | undefined
      if (oldest === undefined) break
      cacheBytes -= drafts.get(oldest)!.bytes; drafts.delete(oldest)
    }
  }
  const restoreDraft = (key: string): void => {
    const draft = drafts.get(key)
    if (!draft) return
    drafts.delete(key); drafts.set(key, draft)
    for (const field of argumentsForm.element.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input,select')) {
      if (field instanceof document.defaultView!.HTMLInputElement && field.type === 'password') continue
      if (Object.hasOwn(draft.values, field.name)) field.value = draft.values[field.name]!
    }
  }
  const unavailable = document.createElement('div')
  unavailable.className = 'flex min-w-0 items-center justify-between gap-3'
  const showUnavailable = (text: string, allowRetry: boolean): void => {
    metadata = undefined; targetKey = undefined; loading = false
    status.textContent = ''
    argumentsForm.update(undefined, true)
    const message = document.createElement('p')
    message.className = 'm-0 text-sm text-destructive'
    message.setAttribute('role', 'alert')
    message.textContent = text
    unavailable.replaceChildren(message)
    const refresh = options.refreshResults
    if (allowRetry && refresh) {
      // A lone result can't be reselected. Request a fresh result set without
      // invoking an action, replaying a shortcut, or submitting the user's text.
      const token = epoch
      const retry = document.createElement('button')
      retry.type = 'button'
      retry.className = 'shrink-0 rounded-md border border-border bg-surface px-3 py-1.5 text-sm text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50'
      retry.textContent = 'Try Again'
      retry.addEventListener('click', async () => {
        if (disposed || token !== epoch || busy || loading || retry.disabled) return
        retry.disabled = true
        search.focus()
        try {
          if (!disposed && token === epoch) await refresh('manual')
        } catch { /* Keep the error and allow another explicit retry. */ }
        finally { if (!disposed && token === epoch) retry.disabled = false }
      })
      unavailable.append(retry)
    }
    element.append(unavailable)
    element.hidden = false
  }
  const select = (item: LauncherPublicResultItem | undefined, resultSetId: string, seedInfo?: UserRaycastRootCommandInfo): void => {
    if (disposed) return
    if (item && selected?.actionId === item.defaultAction?.actionId && selected.resultSetId === resultSetId
      && selected.itemId === item.id && selected.mode === item.commandInput) return
    const sameRow = Boolean(item && selected && selected.itemId === item.id && selected.mode === item.commandInput)
    saveDraft()
    const token = ++epoch
    unavailable.remove()
    const previous = sameRow ? metadata : undefined
    if (previous) status.textContent = 'Refreshing command inputs…'
    else {
      argumentsForm.update(undefined, true)
      metadata = undefined; targetKey = undefined
      status.textContent = ''
    }
    selected = undefined; loading = false
    if (!item || (item.commandInput !== 'command' && item.commandInput !== 'fallback')
      || typeof item.defaultAction?.actionId !== 'string' || !item.defaultAction.actionId) {
      metadata = undefined; targetKey = undefined
      argumentsForm.update(undefined, true); element.hidden = true
      return
    }
    const target: SelectedCommand = Object.freeze({ actionId: item.defaultAction.actionId, resultSetId, itemId: item.id, mode: item.commandInput })
    selected = target; loading = true
    if (!previous) {
      status.textContent = 'Loading command inputs…'
      element.hidden = false
    }
    void (async () => {
      try {
        const raw = seedInfo === undefined
          ? await bridge.commandInfo(target.actionId, target.resultSetId)
          : await Promise.resolve(seedInfo)
        if (disposed || token !== epoch || selected !== target) return
        const info = snapshotUserRaycastRootCommandInfo(raw)
        const seededTargetMatches = seedInfo === undefined || target.mode === 'command' && info !== undefined
          && target.itemId === `user-raycast:${info.installationId}:${info.launch.command}`
        if (!info || info.fallback !== (target.mode === 'fallback') || !seededTargetMatches) {
          showUnavailable('Command inputs are unavailable.', seedInfo === undefined)
          return
        }
        const nextKey = definitionKey(info), sameMetadata = previous !== undefined && targetKey === nextKey
        if (previous && !sameMetadata) saveDraft()
        metadata = info; targetKey = nextKey; loading = false
        argumentsForm.update(info.launch, busy)
        if (!sameMetadata) restoreDraft(nextKey)
        const savesInputs = (info as UserRaycastRootCommandInfo & { savesInputs?: true }).savesInputs === true
        status.textContent = savesInputs ? 'This menu saves these inputs, including passwords, on this Mac.' : ''
        element.hidden = !info.launch.arguments.length && !savesInputs
        try { options.onReady?.(item!, target.resultSetId, info) } catch { /* Readiness observers cannot invalidate a valid input form. */ }
      } catch {
        if (disposed || token !== epoch || selected !== target) return
        // A row may outlive its action while the user reads the results. Ask for
        // fresh results once. Only a new selection may supply the replacement form.
        if (loading && seedInfo === undefined && options.refreshResults) {
          try { await options.refreshResults('automatic') } catch { /* Keep the normal unavailable state. */ }
          if (disposed || token !== epoch || selected !== target) return
        }
        showUnavailable('Command inputs could not be loaded.', seedInfo === undefined)
      }
    })()
  }
  const collect = (actionId: string, fallbackText?: string): UserRaycastRootInput | false | undefined => {
    if (disposed || !selected || actionId !== selected.actionId) return undefined
    if (busy || loading || !metadata || !targetKey) return false
    if (selected.mode === 'fallback') {
      if (!metadata.fallback) return false
      if (typeof fallbackText !== 'string' || !fallbackText.trim() || !fallbackText.isWellFormed() || textBytes(fallbackText) > 16384) return false
      const request = argumentsForm.collect(metadata.launch.digest)
      if (request === false) {
        argumentsForm.element.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
        return false
      }
      return snapshotUserRaycastRootInput({ arguments: request.arguments, fallbackText }) ?? false
    }
    if (metadata.fallback) return false
    const request = argumentsForm.collect(metadata.launch.digest)
    if (request === false) {
      argumentsForm.element.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      return false
    }
    return snapshotUserRaycastRootInput({ arguments: request.arguments }) ?? false
  }
  const setBusy = (value: boolean): void => {
    if (disposed) return
    busy = value
    if (metadata) argumentsForm.update(metadata.launch, busy || loading)
  }
  const succeeded = (): void => {
    if (disposed) return
    busy = false; argumentsForm.clearPasswords(); status.textContent = 'Command started.'
    if (metadata) argumentsForm.update(metadata.launch, loading)
  }
  const failed = (): void => {
    if (disposed) return
    busy = false; status.textContent = 'Could not run this command. Your inputs are still here.'
    if (metadata) argumentsForm.update(metadata.launch, loading)
  }
  const clear = (): void => {
    if (disposed) return
    epoch++; selected = undefined; metadata = undefined; targetKey = undefined; loading = false; busy = false
    unavailable.remove()
    drafts.clear(); cacheBytes = 0; status.textContent = ''
    argumentsForm.update(undefined, true); element.hidden = true
  }
  const focusArgument = (edge: 'first' | 'last'): boolean => {
    if (disposed || busy || loading) return false
    const retry = unavailable.parentElement && unavailable.querySelector<HTMLButtonElement>('button:not(:disabled)')
    if (retry) { retry.focus(); return true }
    const fields = [...argumentsForm.element.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input,select')].filter(field => !field.disabled)
    const target = edge === 'first' ? fields[0] : fields.at(-1)
    if (!target) return false
    target.focus(); return true
  }
  const keydown = (event: KeyboardEvent): void => {
    if (disposed || event.defaultPrevented || event.isComposing || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
    if (element.closest('dialog[open]')) return
    const fields = [...argumentsForm.element.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input,select')].filter(field => !field.disabled)
    const index = fields.indexOf(document.activeElement as HTMLInputElement | HTMLSelectElement)
    if (index < 0 || !fields.length) return
    if (event.key === 'Tab' && (event.shiftKey ? index === 0 : index === fields.length - 1)) {
      event.preventDefault(); event.stopPropagation(); search.focus()
      if (event.shiftKey) search.select()
      return
    }
    if (event.shiftKey || event.key !== 'ArrowLeft' || index !== 0) return
    const field = fields[0]
    if (!(field instanceof document.defaultView!.HTMLInputElement) || field.selectionStart !== field.selectionEnd || field.selectionStart !== 0) return
    event.preventDefault(); event.stopPropagation(); search.focus(); search.select()
  }
  element.addEventListener('keydown', keydown)
  return Object.freeze({ element, select, collect, setBusy, succeeded, failed, clear, clearPasswords: () => { if (!disposed) argumentsForm.clearPasswords() }, dispose: () => {
    if (disposed) return
    disposed = true; epoch++; selected = undefined; metadata = undefined; drafts.clear(); cacheBytes = 0
    element.removeEventListener('keydown', keydown); argumentsForm.dispose(); element.replaceChildren()
  }, focusFirst: () => focusArgument('first'), focusLast: () => focusArgument('last') })
}
