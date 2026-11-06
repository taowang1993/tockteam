import { LAUNCHER_EXTENSION_TINTS, snapshotLauncherExtensionAppearance, type LauncherExtensionAppearance, type LauncherExtensionTintId } from './launcher-extension-appearances.ts'
import type { UserRaycastStatus } from './user-raycast-contract.ts'
import { snapshotUserRaycastExtensionAppearanceUpdate, type UserRaycastExtensionAppearanceUpdate } from './user-raycast-extension-appearance-contract.ts'
import { snapshotUserRaycastSymbolCatalogPage, snapshotUserRaycastSymbolCatalogRequest, snapshotUserRaycastSymbolPreview, type UserRaycastSymbolCatalogPage, type UserRaycastSymbolCatalogRequest, type UserRaycastSymbolPreview } from './user-raycast-symbol-picker-contract.ts'

export type UserRaycastExtensionAppearanceEditorOptions = Readonly<{
  catalog: (request: UserRaycastSymbolCatalogRequest) => Promise<UserRaycastSymbolCatalogPage>
  preview: (appearance: LauncherExtensionAppearance) => Promise<UserRaycastSymbolPreview>
  save: (request: UserRaycastExtensionAppearanceUpdate) => Promise<UserRaycastStatus>
  reload: () => Promise<UserRaycastStatus>
}>

type Identity = Readonly<{ id: string; digest: string; epoch: number }>
type Pending = Readonly<{ token: object; kind: 'save' | 'reload'; control: HTMLElement; focused: boolean; identity: Identity; draftVersion: number }>
const SEARCH_DELAY = 150
const PAGE_SIZE = 32
const SAVE_UNCERTAIN = 'The icon choice could not be confirmed. Reload details before trying again.'
const RELOAD_FAILED = 'The extension details could not be confirmed. Try reloading again.'
const CATALOG_FAILED = 'Symbol choices could not be loaded. Try again.'
const PREVIEW_FAILED = 'The icon preview could not be prepared. Choose another symbol or use the original icon.'
const validIdentity = (state: UserRaycastStatus): state is UserRaycastStatus & { selectedId: string; digest: string } =>
  state.installed && typeof state.selectedId === 'string' && /^(?:legacy|[a-f0-9]{64})$/u.test(state.selectedId)
  && typeof state.digest === 'string' && /^[a-f0-9]{64}$/u.test(state.digest)
const sameAppearance = (left: LauncherExtensionAppearance | null | undefined, right: LauncherExtensionAppearance | null | undefined) =>
  left === right || left != null && right != null && left.symbol === right.symbol && left.tint === right.tint
const appearanceKey = (value: LauncherExtensionAppearance | null | undefined) => value === undefined ? '' : value === null ? 'original' : `${value.symbol}:${value.tint}`

/** A retained plain-DOM editor for generated extension icons. */
export function createUserRaycastExtensionAppearance(document: Document, options: UserRaycastExtensionAppearanceEditorOptions): Readonly<{
  element: HTMLElement
  update: (state: UserRaycastStatus, blocked: boolean) => void
  dispose: () => void
  focus: () => void
}> {
  const element = document.createElement('section')
  element.className = 'flex min-w-0 flex-col gap-3 border-t border-border pt-4'
  element.setAttribute('aria-label', 'Extension Icon')
  element.hidden = true

  const heading = document.createElement('h3')
  heading.className = 'm-0 text-sm font-semibold'; heading.textContent = 'Extension Icon'; heading.tabIndex = -1
  const help = document.createElement('p')
  help.className = 'm-0 text-xs text-muted-foreground'; help.textContent = 'Choose a symbol and color for this extension in TockLauncher. Commands without their own icon use this choice.'

  const browse = document.createElement('div')
  browse.className = 'flex min-w-0 flex-col gap-2'
  const searchLabel = document.createElement('label')
  searchLabel.className = 'flex min-w-0 flex-col gap-1 text-xs font-medium'; searchLabel.textContent = 'Symbol'
  const search = document.createElement('input')
  search.type = 'search'; search.maxLength = 128; search.autocomplete = 'off'; search.setAttribute('aria-label', 'Symbol')
  search.className = 'min-w-0 rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground'
  searchLabel.append(search)
  const categoryLabel = document.createElement('label')
  categoryLabel.className = 'flex min-w-0 flex-col gap-1 text-xs font-medium'; categoryLabel.textContent = 'Category'
  const category = document.createElement('select')
  category.setAttribute('aria-label', 'Category'); category.className = 'min-w-0 rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground'
  categoryLabel.append(category)
  const symbols = document.createElement('ul')
  symbols.className = 'm-0 grid list-none grid-cols-4 gap-2 p-0'
  symbols.setAttribute('aria-label', 'Symbol Choices')
  const catalogError = document.createElement('p')
  catalogError.className = 'm-0 text-xs text-destructive'; catalogError.setAttribute('role', 'alert'); catalogError.hidden = true
  const pageControls = document.createElement('div')
  pageControls.className = 'flex items-center gap-2'
  const previousPage = document.createElement('button')
  previousPage.type = 'button'; previousPage.textContent = 'Previous Symbols'; previousPage.className = 'rounded-md border border-input px-2 py-1 text-xs'
  const nextPage = document.createElement('button')
  nextPage.type = 'button'; nextPage.textContent = 'Next Symbols'; nextPage.className = previousPage.className
  const pageLabel = document.createElement('span'); pageLabel.className = 'text-xs text-muted-foreground'
  pageControls.append(previousPage, pageLabel, nextPage)
  browse.append(searchLabel, categoryLabel, symbols, catalogError, pageControls)

  const previewBox = document.createElement('div')
  previewBox.className = 'flex min-h-20 items-center gap-3'
  const previewImage = document.createElement('img')
  previewImage.className = 'size-20 rounded-md'; previewImage.alt = ''; previewImage.hidden = true
  const previewText = document.createElement('p')
  previewText.className = 'm-0 text-xs text-muted-foreground'; previewText.textContent = 'Choose a symbol to preview the icon.'
  const previewError = document.createElement('p')
  previewError.className = 'm-0 text-xs text-destructive'; previewError.setAttribute('role', 'alert'); previewError.hidden = true
  previewBox.append(previewImage, previewText, previewError)

  const colorLabel = document.createElement('p')
  colorLabel.className = 'm-0 text-xs font-medium'; colorLabel.textContent = 'Color'
  const colors = document.createElement('div')
  colors.className = 'flex flex-wrap gap-2'; colors.setAttribute('role', 'group'); colors.setAttribute('aria-label', 'Color')
  const swatches = new Map<LauncherExtensionTintId, HTMLButtonElement>()
  for (const tint of LAUNCHER_EXTENSION_TINTS) {
    const button = document.createElement('button')
    button.type = 'button'; button.textContent = tint.label; button.dataset.tint = tint.id
    button.setAttribute('aria-label', `Color ${tint.label}`); button.setAttribute('aria-pressed', 'false')
    button.className = 'inline-flex items-center gap-2 rounded-full border border-input px-3 py-1 text-xs focus-visible:outline-2 focus-visible:outline-ring aria-pressed:ring-2 aria-pressed:ring-ring disabled:opacity-50'
    const swatch = document.createElement('span')
    swatch.className = 'size-3 shrink-0 rounded-full'; swatch.setAttribute('aria-hidden', 'true'); swatch.style.backgroundColor = tint.color
    button.prepend(swatch)
    colors.append(button); swatches.set(tint.id, button)
  }
  const metadataError = document.createElement('p')
  metadataError.className = 'm-0 text-sm text-destructive'; metadataError.setAttribute('role', 'alert'); metadataError.hidden = true
  const saveError = document.createElement('p')
  saveError.className = 'm-0 text-sm text-destructive'; saveError.setAttribute('role', 'alert'); saveError.hidden = true
  const actions = document.createElement('div'); actions.className = 'flex flex-wrap gap-2'
  const save = document.createElement('button')
  save.type = 'button'; save.textContent = 'Save Icon'; save.className = 'rounded-md bg-primary px-3 py-2 text-xs text-primary-foreground disabled:opacity-50'
  const original = document.createElement('button')
  original.type = 'button'; original.textContent = 'Use Original'; original.className = 'rounded-md border border-input px-3 py-2 text-xs disabled:opacity-50'
  const reload = document.createElement('button')
  reload.type = 'button'; reload.textContent = 'Reload Details'; reload.className = 'rounded-md border border-input px-3 py-2 text-xs'; reload.hidden = true
  actions.append(save, original, reload)
  element.append(heading, help, browse, previewBox, colorLabel, colors, metadataError, saveError, actions)

  let disposed = false, blocked = false, known = false, uncertain = false, loading = false, unsupported = false
  let identity: Identity | undefined
  let baseline: LauncherExtensionAppearance | null | undefined
  let draft: LauncherExtensionAppearance | null | undefined
  let draftVersion = 0, epoch = 0, catalogToken = 0, previewToken = 0
  let pending: Pending | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let catalogPage: UserRaycastSymbolCatalogPage | undefined
  let catalogMessage = '', previewMessage = '', mutationMessage = '', previewKey = '', pendingPreviewKey = '', failedPreviewKey = ''
  let query = '', selectedCategory = 'suggested', offset = 0

  const live = (target: Identity) => !disposed && identity?.epoch === target.epoch && identity.id === target.id && identity.digest === target.digest
  const dirty = () => baseline !== undefined && draft !== undefined && !sameAppearance(baseline, draft)
  const draftAppearance = (): LauncherExtensionAppearance | undefined => draft === null || draft === undefined ? undefined : draft
  const recoverable = () => !known || uncertain || mutationMessage !== '' || catalogMessage !== '' || previewMessage !== ''
  const updateSymbolSelection = () => {
    const value = draftAppearance()
    for (const button of Array.from(symbols.querySelectorAll<HTMLButtonElement>('button[data-symbol]'))) {
      const selected = value?.symbol === button.dataset.symbol
      button.setAttribute('aria-pressed', String(selected))
    }
    for (const [tint, button] of swatches) button.setAttribute('aria-pressed', String(value?.tint === tint))
  }
  const paintPage = () => {
    symbols.replaceChildren()
    for (const item of catalogPage?.symbols ?? []) {
      const listItem = document.createElement('li')
      const button = document.createElement('button')
      button.type = 'button'; button.dataset.symbol = item.name; button.textContent = item.label
      button.setAttribute('aria-label', item.label); button.setAttribute('aria-pressed', 'false')
      button.className = 'min-h-9 w-full rounded-md border border-input px-2 py-1 text-xs focus-visible:outline-2 focus-visible:outline-ring'
      button.addEventListener('click', () => {
        if (!readable()) return
        setDraft({ symbol: item.name, tint: currentTint() })
      })
      listItem.append(button); symbols.append(listItem)
    }
    pageLabel.textContent = !catalogPage ? '' : catalogPage.symbols.length === 0 ? 'No Symbols Found' : `${offset + 1}–${Math.min(offset + catalogPage.symbols.length, catalogPage.total)} of ${catalogPage.total}`
    previousPage.disabled = blocked || loading || offset === 0 || !currentIdentity()
    nextPage.disabled = blocked || loading || !catalogPage?.hasMore || !currentIdentity()
    catalogError.textContent = catalogMessage; catalogError.hidden = catalogMessage === ''
    updateSymbolSelection()
  }
  const paint = () => {
    element.hidden = !identity || unsupported
    browse.hidden = !identity
    previewBox.hidden = !identity
    colorLabel.hidden = !identity
    colors.hidden = !identity
    const busyMutation = pending !== undefined
    element.setAttribute('aria-busy', String(busyMutation || loading || timer !== undefined || pendingPreviewKey !== ''))
    const appearance = draftAppearance()
    const previewReady = appearance !== undefined && previewKey === appearanceKey(appearance) && !previewImage.hidden
    save.disabled = disposed || blocked || !known || uncertain || busyMutation || !dirty() || !previewReady
    original.disabled = disposed || blocked || !known || uncertain || busyMutation || !(baseline !== undefined && baseline !== null || dirty())
    reload.hidden = !identity || !recoverable()
    reload.disabled = disposed || blocked || busyMutation || !element.isConnected
    metadataError.textContent = !known ? metadataMessage : ''
    metadataError.hidden = metadataError.textContent === ''
    saveError.textContent = mutationMessage; saveError.hidden = mutationMessage === ''
    previewError.textContent = previewMessage; previewError.hidden = previewMessage === ''
    previewImage.hidden = previewKey === '' || appearance === undefined || previewKey !== appearanceKey(appearance)
    previewText.hidden = !previewImage.hidden && previewMessage === ''
    for (const button of swatches.values()) button.disabled = disposed || blocked || !known || !!metadataMessage || busyMutation || draft === null || draft === undefined
    search.disabled = disposed || blocked || !identity || !known || !!metadataMessage
    category.disabled = search.disabled || category.options.length === 0
    for (const button of symbols.querySelectorAll<HTMLButtonElement>('button[data-symbol]')) button.disabled = search.disabled
    previousPage.disabled = disposed || blocked || loading || timer !== undefined || offset === 0 || !currentIdentity()
    nextPage.disabled = disposed || blocked || loading || timer !== undefined || !catalogPage?.hasMore || !currentIdentity()
    updateSymbolSelection()
  }
  let metadataMessage = ''
  const currentIdentity = () => identity !== undefined && !disposed && !element.hidden && element.isConnected
    && !element.closest('[hidden]') && !metadataMessage
  const readable = () => currentIdentity() && !blocked && known && !unsupported
  const currentTint = (): LauncherExtensionTintId => draftAppearance()?.tint ?? (baseline && baseline !== null ? baseline.tint : 'blue')
  const focus = () => {
    if (disposed || blocked || pending || element.hidden || !element.isConnected) return
    if (!known || uncertain) { if (!reload.hidden && !reload.disabled) reload.focus(); else heading.focus(); return }
    if (draftAppearance() && !save.disabled) { save.focus(); return }
    if (!search.disabled) search.focus(); else heading.focus()
  }
  const maybeRestoreFocus = (operation: Pending) => {
    if (!operation.focused || blocked || disposed || !element.isConnected || element.hidden) return
    if (document.activeElement === document.body || document.activeElement === operation.control) {
      if (operation.control.isConnected && !operation.control.matches(':disabled') && !operation.control.closest('[hidden]')) operation.control.focus()
      else focus()
    }
  }
  const clearPreview = () => { previewKey = ''; pendingPreviewKey = ''; failedPreviewKey = ''; previewMessage = ''; previewImage.removeAttribute('src'); previewImage.hidden = true; previewText.hidden = false }

  const requestPreview = (appearance: LauncherExtensionAppearance) => {
    const target = identity
    if (!target || !readable()) return
    const expected = appearanceKey(appearance)
    if (previewKey === expected && !previewImage.hidden || pendingPreviewKey === expected || failedPreviewKey === expected) return
    const token = ++previewToken
    pendingPreviewKey = expected; previewKey = ''; previewMessage = ''; previewImage.hidden = true; previewText.hidden = true; paint()
    void Promise.resolve().then(() => {
      if (!live(target) || token !== previewToken || !readable()) throw Error('Canceled')
      return options.preview(appearance)
    }).then(raw => {
      if (!live(target) || token !== previewToken || !sameAppearance(draftAppearance(), appearance)) return
      const preview = snapshotUserRaycastSymbolPreview(raw)
      if (!preview || !sameAppearance(preview.appearance, appearance)) throw Error()
      pendingPreviewKey = ''; previewKey = expected; previewImage.src = preview.imageUrl; previewImage.hidden = false; previewText.hidden = true
      previewMessage = ''; paint()
    }).catch(() => {
      if (!live(target) || token !== previewToken || !sameAppearance(draftAppearance(), appearance)) return
      pendingPreviewKey = ''
      if (!readable()) { paint(); return }
      failedPreviewKey = expected; previewKey = ''; previewMessage = PREVIEW_FAILED; previewImage.removeAttribute('src'); previewImage.hidden = true; previewText.hidden = true; paint()
    })
  }
  function setDraft(value: LauncherExtensionAppearance | null) {
    if (!readable()) return
    draft = value === null ? null : snapshotLauncherExtensionAppearance(value)
    if (draft === undefined) return
    draftVersion++; failedPreviewKey = ''; if (!uncertain) mutationMessage = ''
    if (draft === null) { ++previewToken; clearPreview() }
    else requestPreview(draft)
    paint()
  }

  const setCategories = (page: UserRaycastSymbolCatalogPage) => {
    if (category.options.length !== page.categories.length || !page.categories.every((item, index) => category.options[index]?.value === item.id && category.options[index]?.textContent === item.title)) {
      category.replaceChildren()
      for (const item of page.categories) {
        const option = document.createElement('option'); option.value = item.id; option.textContent = item.title; category.append(option)
      }
    }
    selectedCategory = page.request.category
    category.value = selectedCategory
  }
  const requestCatalog = (requestOffset: number) => {
    if (!identity || !readable()) return
    offset = requestOffset
    const target = identity, token = ++catalogToken
    const request = snapshotUserRaycastSymbolCatalogRequest({ query, category: selectedCategory, offset })
    if (!request) return
    loading = true; catalogMessage = ''; paint()
    void Promise.resolve().then(() => {
      if (!live(target) || token !== catalogToken || !readable()) throw Error('Canceled')
      return options.catalog(request)
    }).then(raw => {
      if (!live(target) || token !== catalogToken) return
      const page = snapshotUserRaycastSymbolCatalogPage(raw)
      if (!page || JSON.stringify(page.request) !== JSON.stringify(request)) throw Error()
      catalogPage = page; setCategories(page); loading = false; catalogMessage = ''; paintPage(); paint()
    }).catch(() => {
      if (!live(target) || token !== catalogToken) return
      loading = false; if (readable()) catalogMessage = CATALOG_FAILED; paint()
    })
  }
  const prepareVisible = () => {
    if (!readable()) return
    const matchingPage = catalogPage?.request.query === query && catalogPage.request.category === selectedCategory && catalogPage.request.offset === offset
    if (!matchingPage && !loading && timer === undefined && !catalogMessage) requestCatalog(offset)
    const appearance = draftAppearance()
    if (appearance) requestPreview(appearance)
  }
  const queueCatalog = () => {
    catalogToken++; loading = false
    if (timer !== undefined) clearTimeout(timer)
    timer = setTimeout(() => { timer = undefined; requestCatalog(0) }, SEARCH_DELAY)
    paint()
  }

  const startMutation = (kind: 'save' | 'reload', control: HTMLElement, next?: LauncherExtensionAppearance | null, forceReset = false) => {
    const target = identity
    if (!target || blocked || pending || !element.isConnected || element.closest('[hidden]') || disposed) return
    if (kind === 'save' && (!known || metadataMessage)) return
    if (kind === 'save' && (uncertain || !forceReset && !dirty() && !sameAppearance(next, baseline))) return
    if (kind === 'save' && next !== null && (next === undefined || previewKey !== appearanceKey(next) || previewImage.hidden)) return
    const operation: Pending = Object.freeze({ token: {}, kind, control, focused: document.activeElement === control, identity: target, draftVersion })
    pending = operation; mutationMessage = ''; paint()
    let started = false
    void Promise.resolve().then(async () => {
      if (disposed || pending?.token !== operation.token || !live(target) || blocked || !element.isConnected || element.closest('[hidden]')) throw Error('Canceled')
      if (kind === 'reload') { started = true; return await options.reload() }
      if (!known || metadataMessage || uncertain || baseline === undefined || next === undefined) throw Error('Canceled')
      const request = snapshotUserRaycastExtensionAppearanceUpdate({ id: target.id, digest: target.digest, appearance: next, previousAppearance: baseline })
      if (!request) throw Error('Canceled')
      started = true
      return await options.save(request)
    }).then(result => {
      if (disposed || pending?.token !== operation.token || !live(target)) return
      if (kind === 'reload') {
        if (!confirms(result, target)) throw Error()
        const preserveDraft = dirty()
        baseline = result.extensionAppearance!
        known = true; unsupported = false; uncertain = false; metadataMessage = ''; mutationMessage = ''
        failedPreviewKey = ''; catalogMessage = ''
        if (!preserveDraft) { draft = baseline; draftVersion++ }
        if (draftAppearance()) requestPreview(draftAppearance()!)
        else { ++previewToken; clearPreview() }
        paint(); prepareVisible(); return
      }
      if (!confirmsAppearance(result, target, next ?? null)) throw Error()
      const keepNewerDraft = draftVersion !== operation.draftVersion
      baseline = next ?? null; known = true; unsupported = false; uncertain = false; metadataMessage = ''; mutationMessage = ''
      if (!keepNewerDraft) { draft = baseline; draftVersion++ }
      if (draftAppearance()) requestPreview(draftAppearance()!)
      else { ++previewToken; clearPreview() }
      paint()
    }).catch(() => {
      if (disposed || pending?.token !== operation.token || !live(target)) return
      if (started) { uncertain = true; mutationMessage = kind === 'save' ? SAVE_UNCERTAIN : RELOAD_FAILED }
      paint()
    }).finally(() => {
      if (pending?.token !== operation.token) return
      pending = undefined; paint(); maybeRestoreFocus(operation)
    })
  }
  function confirms(state: UserRaycastStatus, target: Identity): state is UserRaycastStatus & { extensionAppearance: LauncherExtensionAppearance | null } {
    return validIdentity(state) && state.selectedId === target.id && state.digest === target.digest
      && Object.hasOwn(state, 'extensionAppearance') && state.extensionAppearanceError === undefined
      && (state.extensionAppearance === null || snapshotLauncherExtensionAppearance(state.extensionAppearance) !== undefined)
  }
  function confirmsAppearance(state: UserRaycastStatus, target: Identity, expected: LauncherExtensionAppearance | null): boolean {
    return confirms(state, target) && sameAppearance(state.extensionAppearance, expected)
  }

  search.addEventListener('input', () => {
    if (!readable()) return
    query = search.value.slice(0, 128); offset = 0; queueCatalog()
  })
  category.addEventListener('change', () => {
    if (!readable()) return
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    selectedCategory = category.value; offset = 0; requestCatalog(0)
  })
  previousPage.addEventListener('click', () => { if (!previousPage.disabled) requestCatalog(Math.max(0, offset - PAGE_SIZE)) })
  nextPage.addEventListener('click', () => { if (!nextPage.disabled && catalogPage?.hasMore) requestCatalog(offset + PAGE_SIZE) })
  for (const tint of LAUNCHER_EXTENSION_TINTS) swatches.get(tint.id)!.addEventListener('click', () => {
    const current = draftAppearance()
    if (current && !swatches.get(tint.id)!.disabled) setDraft({ symbol: current.symbol, tint: tint.id })
  })
  save.addEventListener('click', () => { if (!save.disabled) startMutation('save', save, draftAppearance()) })
  original.addEventListener('click', () => {
    if (original.disabled) return
    if (baseline === null) setDraft(null)
    else startMutation('save', original, null, true)
  })
  reload.addEventListener('click', () => { if (!reload.disabled && !reload.hidden) startMutation('reload', reload) })

  return Object.freeze({
    element,
    focus,
    update(state: UserRaycastStatus, isBlocked: boolean) {
      if (disposed) return
      blocked = isBlocked
      if (!validIdentity(state)) {
        if (identity) { epoch++; catalogToken++; previewToken++; if (timer !== undefined) clearTimeout(timer); timer = undefined }
        identity = undefined; baseline = undefined; draft = undefined; known = false; unsupported = false; uncertain = false; pending = undefined; catalogPage = undefined
        metadataMessage = ''; mutationMessage = ''; clearPreview(); paint(); return
      }
      const identityChanged = !identity || identity.id !== state.selectedId || identity.digest !== state.digest
      if (identityChanged) {
        epoch++; catalogToken++; previewToken++; if (timer !== undefined) clearTimeout(timer); timer = undefined
        identity = Object.freeze({ id: state.selectedId, digest: state.digest, epoch })
        pending = undefined; uncertain = false; mutationMessage = ''; catalogPage = undefined; offset = 0; query = ''; selectedCategory = 'suggested'; search.value = ''
        unsupported = state.extensionAppearance === undefined && state.extensionAppearanceError === undefined
        const metadataKnown = state.extensionAppearance !== undefined && state.extensionAppearanceError === undefined
        known = metadataKnown; metadataMessage = state.extensionAppearanceError ?? (metadataKnown ? '' : 'Extension icon details could not be read. Reload details to try again.')
        if (unsupported) metadataMessage = ''
        baseline = metadataKnown ? state.extensionAppearance! : undefined
        draft = baseline; draftVersion++
        catalogMessage = ''; loading = false; clearPreview(); paintPage(); paint(); prepareVisible(); return
      }
      identity = Object.freeze({ id: state.selectedId, digest: state.digest, epoch })
      if (state.extensionAppearanceError || state.extensionAppearance === undefined) {
        if (unsupported && state.extensionAppearance === undefined && !state.extensionAppearanceError) { paint(); return }
        unsupported = false; known = false; metadataMessage = state.extensionAppearanceError ?? 'Extension icon details could not be read. Reload details to try again.'
        catalogToken++; previewToken++; loading = false; pendingPreviewKey = ''
      } else {
        unsupported = false; metadataMessage = ''
        if (!pending && !uncertain && dirty() && !sameAppearance(state.extensionAppearance, baseline)) {
          uncertain = true; mutationMessage = 'The saved icon changed. Reload details before saving your choice.'
        }
        if (!pending && !uncertain && !dirty()) {
          baseline = state.extensionAppearance; draft = state.extensionAppearance; known = true
          draftVersion++
          if (draftAppearance()) requestPreview(draftAppearance()!)
          else { ++previewToken; clearPreview() }
        } else known = true
      }
      paint(); prepareVisible()
    },
    dispose() {
      if (disposed) return
      disposed = true; epoch++; catalogToken++; previewToken++; pending = undefined
      if (timer !== undefined) clearTimeout(timer)
      timer = undefined; element.replaceChildren(); element.remove()
    },
  })
}
