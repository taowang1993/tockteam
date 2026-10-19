import React from 'react'
import type { PathLike } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterSucceededEffect } from './trusted-raycast-effect-callback.ts'
import { createUserRaycastToastApi, type ToastLifecycle } from './user-raycast-toast.ts'
import { isUserRaycastHudTitle, snapshotUserRaycastHudOptions, type UserRaycastHudInput, type UserRaycastHudOptions } from './user-raycast-hud-contract.ts'
import { snapshotUserRaycastAlertOptions, type UserRaycastAlertRequest, type AlertOptions } from './user-raycast-alert-contract.ts'
export { Alert, AlertActionStyle, type AlertOptions, type AlertActionOptions } from './user-raycast-alert-contract.ts'
export { PopToRootType } from './user-raycast-hud-contract.ts'
export { ToastStyle, type ToastOptions, type ToastActionOptions } from './user-raycast-toast.ts'
export { AI, BrowserExtension, WindowManagement } from './user-raycast-unavailable-services.ts'
import { isUserRaycastAppearance, isUserRaycastCreatorName } from './user-raycast-environment.ts'
import { userRaycastCommonShortcuts } from './user-raycast-common-shortcuts.ts'
import { snapshotUserRaycastCommandLaunch, snapshotUserRaycastLaunchContext, type UserRaycastCommandLaunch, type UserRaycastCommandLaunchOptions, type UserRaycastLaunchContext } from './user-raycast-launch.ts'
import { snapshotUserRaycastFilePickerOptions, userRaycastFileOptionKeys } from './user-raycast-files.ts'
import { snapshotUserRaycastClipboard, validateUserRaycastClipboardOptions, type UserRaycastClipboardRequest, type UserRaycastClipboardContent } from './user-raycast-clipboard.ts'
import { copyUserRaycastClipboardContent, type UserRaycastClipboardWrite } from './user-raycast-clipboard-write.ts'
import { projectUserRaycastGridColor, projectUserRaycastGridImage } from './user-raycast-grid-content.ts'
import { projectUserRaycastItemIcon } from './user-raycast-item-icon.ts'
import { projectUserRaycastEmptyView } from './user-raycast-empty-view.ts'
import { projectUserRaycastListAccessories } from './user-raycast-list-accessories.ts'
import { projectUserRaycastGridAccessory } from './user-raycast-grid-accessory.ts'
import { projectUserRaycastDetailLabel, projectUserRaycastDetailTag } from './user-raycast-detail-metadata.ts'
import { UserRaycastIcon as Icon, UserRaycastColor as Color } from './user-raycast-image-constants.ts'
export { Icon, Color }
import { authorizeUserRaycastPkce } from './user-raycast-oauth.ts'
import type { UserRaycastLocalStorageValue } from './user-raycast-storage.ts'
import { snapshotUserRaycastCommandMetadata, type UserRaycastCommandMetadata, isUserRaycastApplication, type UserRaycastApplication, type UserRaycastApplicationLookup, snapshotUserRaycastApplicationInfo, snapshotUserRaycastApplications, isUserRaycastTrashPaths, isUserRaycastFilePath, isUserRaycastWebUrl, isUserRaycastFieldValue, isUserRaycastSelectionId, isUserRaycastOAuthCleanupCounts, isUserRaycastOAuthCleanupReasons, type UserRaycastFieldKind, type UserRaycastFieldValue, type UserRaycastOAuthCleanupReason } from './user-raycast-contract.ts'

const element = (type: string, props: Record<string, unknown> | null, children: React.ReactNode[] = []) => React.createElement(type, props, ...children)
const component = (type: string) => (props: Record<string, unknown>) => element(type, props, React.Children.toArray(props.children as React.ReactNode))

// Search belongs to the view that rendered the List; navigation must not leak the previous handler.
let searchHandler: ((value: string) => void) | undefined
let searchable = false
let renderedCollectionItems = 0
// Every admitted Kaomoji item owns four finite actions; 64 items keep the whole
// projection within the independent 256-action protocol ceiling. Translate keeps
// its existing cap because its reviewed command has a different projection shape.
// ponytail: keep the 64-item ceiling until lazy/virtualized action registration makes larger browsing bounded.
export const MAX_COLLECTION_ITEMS = process.env.TRUSTED_RAYCAST_EXTENSION_ID === 'kaomoji-search' ? 64 : 256
const userCollectionKeywords = (value: unknown): string => {
  if (value === undefined) return '[]'
  if (!Array.isArray(value) || value.length > 128 || Object.keys(value).length !== value.length || !Array.from(value).every(word => typeof word === 'string') || !isUserRaycastFieldValue('text', JSON.stringify([...value]))) throw new Error('Invalid collection keywords')
  return JSON.stringify([...value])
}
const userCollectionIdentity = (value: unknown): { id?: string } => {
  if (value === undefined) return {}
  if (value === null || !isUserRaycastSelectionId(value)) throw new Error('Invalid collection item ID')
  return { id: value }
}
const searchableCollection = (type: 'raycast-grid' | 'raycast-list') => (props: Record<string, unknown>) => {
  if (process.env.TOCKTEAM_USER_RAYCAST_ID !== undefined && props.selectedItemId !== undefined) userCollectionIdentity(props.selectedItemId)
  renderedCollectionItems = 0
  if (typeof props.onSearchTextChange === 'function') {
    searchHandler = props.onSearchTextChange as (value: string) => void
    searchable = true
    ;(globalThis as { __trustedRaycastSearch?: ((value: string) => void) | undefined }).__trustedRaycastSearch = props.onSearchTextChange as (value: string) => void
  }
  const filtering = props.filtering ?? props.enableFiltering ?? typeof props.onSearchTextChange !== 'function'
  return element(type, process.env.TOCKTEAM_USER_RAYCAST_ID === undefined ? props : { ...props, filtering: filtering !== false,
    keepSectionOrder: typeof filtering === 'object' && filtering !== null && (filtering as { keepSectionOrder?: unknown }).keepSectionOrder === true },
    [...(props.searchBarAccessory ? [props.searchBarAccessory as React.ReactNode] : []), props.actions as React.ReactNode, ...React.Children.toArray(props.children as React.ReactNode)])
}
const section = component('raycast-section')
const list = searchableCollection('raycast-list')
export function viewSearchable(): boolean { return searchable }
const isDetailText = (value: unknown): value is string => typeof value === 'string' && Buffer.byteLength(value) <= 16384
const detailMetadata = Object.assign((props: Record<string, unknown>) => {
  const children = React.Children.toArray(props.children as React.ReactNode)
  if (children.length > 64) throw new Error('Detail metadata exceeds the 64-row limit')
  return element('raycast-detail-metadata', {}, children)
}, {
  Label: (props: Record<string, unknown>) => {
    if (process.env.TOCKTEAM_USER_RAYCAST_ID !== undefined) {
      try { return element('raycast-detail-label', { ...projectUserRaycastDetailLabel(props) }) }
      catch { throw new Error('Invalid Detail label') }
    }
    if (!isDetailText(props.title) || props.text !== undefined && !isDetailText(props.text) || props.icon != null) throw new Error('Invalid static Detail label')
    return element('raycast-detail-label', { title: props.title, text: props.text ?? '' })
  },
  Link: (props: Record<string, unknown>) => {
    if (process.env.TOCKTEAM_USER_RAYCAST_ID === undefined || !isDetailText(props.title) || !isDetailText(props.text) || !isUserRaycastWebUrl(props.target)) throw new Error('Invalid Detail Web link; only HTTP(S) targets are supported')
    const target = props.target
    return element('raycast-detail-link', { title: props.title, text: props.text, onAction: () => open(target) })
  },
  Separator: () => element('raycast-detail-separator', {}),
  TagList: Object.assign((props: Record<string, unknown>) => {
    const children = React.Children.toArray(props.children as React.ReactNode)
    if (!isDetailText(props.title) || children.length > 16) throw new Error('Invalid static Detail tag list or 16-tag limit')
    return element('raycast-detail-tag-list', { title: props.title }, children)
  }, { Item: (props: Record<string, unknown>) => {
    if (process.env.TOCKTEAM_USER_RAYCAST_ID !== undefined) {
      if (props.onAction !== undefined && typeof props.onAction !== 'function') throw new Error('Invalid Detail tag callback')
      try { return element('raycast-detail-tag', { ...projectUserRaycastDetailTag(props), ...(props.onAction === undefined ? {} : { onAction: props.onAction }) }) }
      catch { throw new Error('Invalid Detail tag') }
    }
    if (!isDetailText(props.text) || props.icon != null || props.color != null || props.onAction !== undefined && (typeof props.onAction !== 'function' || process.env.TOCKTEAM_USER_RAYCAST_ID === undefined)) throw new Error('Invalid static Detail tag; icons, colors or this callback are not supported')
    return element('raycast-detail-tag', { text: props.text, ...(props.onAction === undefined ? {} : { onAction: props.onAction }) })
  } }),
})
export const Detail = Object.assign((props: Record<string, unknown>) => {
  if (process.env.TOCKTEAM_USER_RAYCAST_ID === undefined) return component('raycast-detail')(props)
  if (props.markdown != null && !isDetailText(props.markdown)
    || props.isLoading !== undefined && typeof props.isLoading !== 'boolean') throw new Error('Invalid Detail text or loading state')
  return element('raycast-detail', { markdown: props.markdown ?? '', isLoading: props.isLoading === true },
    [props.metadata as React.ReactNode, props.actions as React.ReactNode, ...React.Children.toArray(props.children as React.ReactNode)])
}, { Metadata: detailMetadata })
const SearchDropdownContext = React.createContext<((key: string, value: string) => () => void) | null>(null)
function SearchDropdownOption(props: Record<string, unknown>): React.ReactElement {
  if (!isUserRaycastFieldValue('dropdown', props.value) || props.title !== undefined && !isUserRaycastFieldValue('text', props.title)) throw new Error('Invalid search dropdown item')
  const register = React.useContext(SearchDropdownContext), key = React.useId()
  React.useLayoutEffect(() => register?.(key, props.value as string), [register, key, props.value])
  return element('raycast-dropdown-item', { value: props.value, title: props.title, keywords: userCollectionKeywords(props.keywords), ...projectUserRaycastItemIcon(props.icon) })
}
function SearchDropdown(props: Record<string, unknown>): React.ReactElement {
  const key = React.useId(), id = props.id ?? key
  if (typeof id !== 'string' || id.length > 128 || !isUserRaycastFieldValue('text', props.tooltip)
    || ['value', 'defaultValue'].some(name => props[name] !== undefined && !isUserRaycastFieldValue('dropdown', props[name]))
    || ['onChange', 'onSearchTextChange'].some(name => props[name] !== undefined && typeof props[name] !== 'function')) throw new Error('Invalid search dropdown')
  const [owner] = React.useState(() => compatibilityOwner), [eventId] = React.useState(() => `dropdown-${++handleSequence}`)
  const cache = React.useMemo(() => props.storeValue === true ? (compatibility.cache ?? unsupported('List.Dropdown.storeValue'))(`accessory:${process.env.TOCKTEAM_USER_RAYCAST_COMMAND}`) : undefined, [props.storeValue])
  const [initial] = React.useState(() => { const stored = cache?.get(id); if (stored !== undefined && !isUserRaycastFieldValue('dropdown', stored)) throw new Error('Stored search dropdown value is invalid'); return { stored, defaultValue: props.defaultValue } })
  const [state, setState] = React.useState({ value: '', ready: false })
  const options = React.useRef(new Map<string, string>()), initialized = React.useRef(false), scheduled = React.useRef(false), alive = React.useRef(true), latest = React.useRef(props)
  latest.current = props
  const initialize = React.useCallback(() => {
    if (scheduled.current || initialized.current) return
    scheduled.current = true
    queueMicrotask(() => {
      scheduled.current = false
      if (!alive.current || initialized.current || latest.current.value !== undefined || owner !== compatibilityOwner || !options.current.size) return
      const values = [...options.current.values()]
      const value = [initial.stored, initial.defaultValue].find(candidate => typeof candidate === 'string' && values.includes(candidate)) as string | undefined
      initialized.current = true; setState({ value: value ?? values[0]!, ready: true })
    })
  }, [initial, owner])
  const register = React.useCallback((key: string, value: string) => { options.current.set(key, value); initialize(); return () => { options.current.delete(key) } }, [initialize])
  React.useLayoutEffect(() => { alive.current = true; initialize(); return () => { alive.current = false } }, [initialize])
  React.useLayoutEffect(initialize)
  const current = (): void => { if (owner !== compatibilityOwner) throw new Error('Search dropdown is no longer current') }
  const filtering = props.filtering ?? typeof props.onSearchTextChange !== 'function'
  return React.createElement(SearchDropdownContext.Provider, { value: register }, element('raycast-dropdown', {
    ...props, value: props.value ?? state.value, fieldKind: 'dropdown', fieldEventId: eventId, focusRequest: 0, seedSelection: props.value === undefined && state.ready,
    filtering: filtering !== false, keepSectionOrder: typeof filtering === 'object' && filtering !== null && (filtering as { keepSectionOrder?: unknown }).keepSectionOrder === true,
    searchable: typeof props.onSearchTextChange === 'function',
    onChange: async (value: string) => {
      current(); if (!isUserRaycastFieldValue('dropdown', value)) throw new Error('Invalid search dropdown value')
      if (props.value === undefined) { cache?.set(id, value); setState({ value, ready: true }) }
      if (typeof props.onChange === 'function') await props.onChange(value)
    },
    onSearchTextChange: async (value: string) => { current(); if (!isUserRaycastFieldValue('text', value)) throw new Error('Invalid search dropdown query'); if (typeof props.onSearchTextChange === 'function') await props.onSearchTextChange(value) },
  }, React.Children.toArray(props.children as React.ReactNode)))
}
const searchDropdown = Object.assign((props: Record<string, unknown>) => process.env.TOCKTEAM_USER_RAYCAST_ID !== undefined
  ? React.createElement(SearchDropdown, props)
  : element('raycast-dropdown', { value: String(props.value ?? ''), fieldEventId: `dropdown-${++handleSequence}`, ...(typeof props.onChange === 'function' ? { onChange: props.onChange as (value: string) => void } : {}) }, React.Children.toArray(props.children as React.ReactNode)), {
  Item: (props: Record<string, unknown>) => process.env.TOCKTEAM_USER_RAYCAST_ID !== undefined ? React.createElement(SearchDropdownOption, props) : component('raycast-dropdown-item')(props), Section: section,
})
const emptyView = (props: Record<string, unknown>) => {
  if (process.env.TOCKTEAM_USER_RAYCAST_ID === undefined) return component('raycast-empty')(props)
  if (React.Children.count(props.children as React.ReactNode) > 0) throw Error('Invalid empty view children')
  return element('raycast-empty', projectUserRaycastEmptyView({ ...props, icon: props.icon === undefined ? Icon.MagnifyingGlass : props.icon }), [props.actions as React.ReactNode])
}
export const List = Object.assign(list, {
  Item: Object.assign((props: Record<string, unknown>) => {
    const user = process.env.TOCKTEAM_USER_RAYCAST_ID !== undefined
    if (!user && renderedCollectionItems++ >= MAX_COLLECTION_ITEMS) return null
    const accessories = user ? projectUserRaycastListAccessories(props.accessories).map((value, index) => element('raycast-list-accessory', { ...value, key: index })) : []
    return element('raycast-list-item', { title: props.title, subtitle: String(props.subtitle ?? ''), selected: props.selected === true,
      ...(user ? { ...userCollectionIdentity(props.id), keywords: userCollectionKeywords(props.keywords), ...projectUserRaycastItemIcon(props.icon) } : { accessories: JSON.stringify(props.accessories ?? []) }),
      ...(!user && process.env.TRUSTED_RAYCAST_EXTENSION_ID === 'google-translate' ? { keywords: props.keywords } : {}),
      ...(process.env.TRUSTED_RAYCAST_EXTENSION_ID === 'can-i-use' && Array.isArray(props.keywords) ? { featureName: props.keywords[0] } : {}),
    }, [props.detail as React.ReactNode, ...accessories, props.actions as React.ReactNode])
  }, { Detail }),
  Section: section,
  EmptyView: emptyView,
  Dropdown: searchDropdown,
})
export const ListItem = List.Item, ListSection = List.Section
export const MenuBarExtra = Object.assign(component('raycast-menu-bar'), {
  Section: component('raycast-menu-section'),
  Submenu: component('raycast-menu-submenu'),
  Separator: component('raycast-menu-separator'),
  Item: (props: Record<string, unknown>) => element('raycast-menu-item', { ...props, shortcut: JSON.stringify(props.shortcut ?? null) }, React.Children.toArray(props.children as React.ReactNode)),
})
export const Grid = Object.assign(searchableCollection('raycast-grid'), {
  Fit: Object.freeze({ Contain: 'contain', Fill: 'fill' } as const),
  Inset: Object.freeze({ Zero: 'zero', Small: 'sm', Medium: 'md', Large: 'lg' } as const),
  ItemSize: Object.freeze({ Small: 'small', Medium: 'medium', Large: 'large' } as const),
  Item: (props: Record<string, unknown>) => {
    const user = process.env.TOCKTEAM_USER_RAYCAST_ID !== undefined
    if (!user && renderedCollectionItems++ >= MAX_COLLECTION_ITEMS) return null
    const accessory = user ? projectUserRaycastGridAccessory(props.accessory) : undefined
    const source = typeof props.content === 'object' && props.content !== null && typeof (props.content as { source?: unknown }).source === 'object' && (props.content as { source: object }).source !== null ? (props.content as { source: Record<string, unknown> }).source : {}
    return element('raycast-grid-item', { title: props.title, ...(user ? { ...userCollectionIdentity(props.id), subtitle: String(props.subtitle ?? ''), keywords: userCollectionKeywords(props.keywords), ...projectUserRaycastGridColor(props.content), ...projectUserRaycastGridImage(props.content) } : { contentDark: source.dark, contentLight: source.light }) }, [...(accessory ? [element('raycast-grid-accessory', { ...accessory })] : []), props.actions as React.ReactNode])
  },
  Section: section,
  EmptyView: emptyView,
  Dropdown: searchDropdown,
})
export const Image = Object.freeze({ Mask: Object.freeze({ Circle: 'circle', RoundedRectangle: 'roundedRectangle' } as const) })
export const ImageMask = Image.Mask
export const LaunchType = Object.freeze({ UserInitiated: 'userInitiated', Background: 'background' } as const)
type CommandEnvironment = Readonly<{ extensionName: string; entryPointName: string; entryPointMode: 'no-view' | 'view' | 'menu-bar'; launchType?: typeof LaunchType[keyof typeof LaunchType]; launchContext?: UserRaycastLaunchContext | undefined; appearance?: 'light' | 'dark' | undefined; textSize?: 'medium' | 'large' | undefined; assetsPath?: string; supportPath?: string; ownerOrAuthorName?: string | undefined }>
type NativeEffectRequest = { kind: 'copy' | 'clipboard' | 'openGoogleTranslate' | 'openWeb' | 'openFile' | 'openApplication' | 'showInFinder' | 'trash' | 'paste' | 'savePreferences'; clipboard?: UserRaycastClipboardWrite; preferences?: Readonly<Record<string, boolean | string>>; text?: string; url?: string; path?: string; paths?: readonly string[]; target?: string; application?: UserRaycastApplication }
type CompatibilityStorage = { removeItem: (key: string) => Promise<void>; clear: () => Promise<void> } & (
  { typed?: false; allItems?: () => Promise<Record<string, string>>; getItem: (key: string) => Promise<string | undefined>; setItem: (key: string, value: string) => Promise<void> }
  | { typed: true; allItems?: () => Promise<Record<string, UserRaycastLocalStorageValue>>; getItem: (key: string) => Promise<UserRaycastLocalStorageValue | undefined>; setItem: (key: string, value: UserRaycastLocalStorageValue) => Promise<void> }
)
type Compatibility = { closeMainWindow?: (options: UserRaycastHudOptions) => void | Promise<void>; confirmAlert?: (request: UserRaycastAlertRequest) => boolean | Promise<boolean>; launchCommand?: (request: UserRaycastCommandLaunch) => void | Promise<void>; environment?: CommandEnvironment; updateCommandMetadata?: (metadata: UserRaycastCommandMetadata) => void | Promise<void>; native: (request: NativeEffectRequest) => Promise<void>; authUrl?: (url: string) => void | Promise<void>; openPreferences?: () => void | Promise<void>; clearSearchBar?: (options: { forceScrollToTop: boolean }) => void | Promise<void>; selection: () => Promise<string>; clipboardRead?: (request: UserRaycastClipboardRequest) => unknown; applicationLookup?: (request: UserRaycastApplicationLookup) => Promise<unknown>; toast: (toast: { title: string; message: string; style: 'failure' | 'success' | 'animated' }) => void; toastLifecycle?: (toast: ToastLifecycle) => void | Promise<void>; hud?: (message: string, options: UserRaycastHudOptions) => void | Promise<void>; storage?: CompatibilityStorage; cache?: ((namespace?: string, options?: Readonly<{ capacity?: number; directory?: string }>) => { get: (key: string) => string | undefined; has?: (key: string) => boolean; readonly isEmpty?: boolean; readonly storageDirectory?: string; set: (key: string, value: string) => void; remove: (key: string) => boolean; clear: (options?: { notifySubscribers: boolean }) => void; subscribe: (listener: (key: string | undefined, data: string | undefined) => void) => () => void }) & { options?: true } }
let compatibility: Compatibility
let applicationLookup: Compatibility['applicationLookup']
let clipboardRead: Compatibility['clipboardRead']
let commandMetadata: Compatibility['updateCommandMetadata']
let commandLauncher: Compatibility['launchCommand']
let preferenceOpener: (() => void | Promise<void>) | undefined
let windowCloser: Compatibility['closeMainWindow']
let toastLifecycle: Compatibility['toastLifecycle']
let hud: ((title: string, options: UserRaycastHudOptions) => void | Promise<void>) | undefined
let alert: ((request: UserRaycastAlertRequest) => boolean | Promise<boolean>) | undefined
let compatibilityOwner = Symbol()
let commandEnvironment: CommandEnvironment | undefined
export let queryEpoch = 0
export let queryText = ''
export function advanceQuery(value: string): void { queryText = value; queryEpoch++ }
export function configureCompatibility(value: Compatibility): void {
  const applications = Object.getOwnPropertyDescriptor(value, 'applicationLookup')
  if (applications && (!Object.hasOwn(applications, 'value') || applications.value !== undefined && typeof applications.value !== 'function')
    || !applications && 'applicationLookup' in value) throw new Error('Invalid application lookup provider')
  const clipboard = Object.getOwnPropertyDescriptor(value, 'clipboardRead')
  if (clipboard && (!Object.hasOwn(clipboard, 'value') || clipboard.value !== undefined && typeof clipboard.value !== 'function')
    || !clipboard && 'clipboardRead' in value) throw new Error('Invalid Clipboard read provider')
  const metadata = Object.getOwnPropertyDescriptor(value, 'updateCommandMetadata')
  if (metadata && (!Object.hasOwn(metadata, 'value') || metadata.value !== undefined && typeof metadata.value !== 'function')
    || !metadata && 'updateCommandMetadata' in value) throw new Error('Invalid command metadata provider')
  const launcher = Object.getOwnPropertyDescriptor(value, 'launchCommand')
  if (launcher && (!Object.hasOwn(launcher, 'value') || launcher.value !== undefined && typeof launcher.value !== 'function')
    || !launcher && 'launchCommand' in value) throw new Error('Invalid command launch provider')
  const preferencesProvider = Object.getOwnPropertyDescriptor(value, 'openPreferences')
  if (preferencesProvider && (!Object.hasOwn(preferencesProvider, 'value') || preferencesProvider.value !== undefined && typeof preferencesProvider.value !== 'function')
    || !preferencesProvider && 'openPreferences' in value) throw Error('Invalid extension preferences provider')
  const closeProvider = Object.getOwnPropertyDescriptor(value, 'closeMainWindow')
  if (closeProvider && (!Object.hasOwn(closeProvider, 'value') || closeProvider.value !== undefined && typeof closeProvider.value !== 'function')
    || !closeProvider && 'closeMainWindow' in value) throw Error('Invalid window close provider')
  const toasts = Object.getOwnPropertyDescriptor(value, 'toastLifecycle')
  if (toasts && (!Object.hasOwn(toasts, 'value') || toasts.value !== undefined && typeof toasts.value !== 'function')
    || !toasts && 'toastLifecycle' in value) throw new Error('Invalid Toast lifecycle provider')
  const hudProvider = Object.getOwnPropertyDescriptor(value, 'hud')
  if (hudProvider && (!Object.hasOwn(hudProvider, 'value') || hudProvider.value !== undefined && typeof hudProvider.value !== 'function')
    || !hudProvider && 'hud' in value) throw new Error('Invalid HUD provider')
  const alertProvider = Object.getOwnPropertyDescriptor(value, 'confirmAlert')
  if (alertProvider && (!Object.hasOwn(alertProvider, 'value') || alertProvider.value !== undefined && typeof alertProvider.value !== 'function')
    || !alertProvider && 'confirmAlert' in value) throw new Error('Invalid alert provider')
  const creator = value.environment == null ? undefined : Object.getOwnPropertyDescriptor(value.environment, 'ownerOrAuthorName')
  // Validate this optional member before spreading any provider or replacing active delegates.
  if (creator && (!Object.hasOwn(creator, 'value') || creator.value !== undefined && !isUserRaycastCreatorName(creator.value))) throw new Error('Invalid command environment')
  const appearance = value.environment == null ? undefined : Object.getOwnPropertyDescriptor(value.environment, 'appearance')
  if (appearance && (!Object.hasOwn(appearance, 'value') || appearance.value !== undefined && !isUserRaycastAppearance(appearance.value))
    || value.environment != null && !appearance && 'appearance' in value.environment) throw new Error('Invalid command environment')
  const textSize = value.environment == null ? undefined : Object.getOwnPropertyDescriptor(value.environment, 'textSize')
  if (textSize && (!Object.hasOwn(textSize, 'value') || textSize.value !== undefined && textSize.value !== 'medium' && textSize.value !== 'large')
    || value.environment != null && !textSize && 'textSize' in value.environment) throw new Error('Invalid command environment')
  const context = value.environment == null ? undefined : Object.getOwnPropertyDescriptor(value.environment, 'launchContext')
  if (context && !Object.hasOwn(context, 'value') || value.environment != null && !context && 'launchContext' in value.environment) throw new Error('Invalid command environment')
  let launchContext: UserRaycastLaunchContext | undefined
  try { if (context?.value !== undefined) launchContext = snapshotUserRaycastLaunchContext(context.value) }
  catch { throw new Error('Invalid command environment') }
  const next = value.environment === undefined ? undefined : { ...value.environment, ownerOrAuthorName: creator?.value, appearance: appearance?.value, textSize: textSize?.value, launchContext }
  if (next && (typeof next.extensionName !== 'string' || !next.extensionName || next.extensionName.length > 128
    || typeof next.entryPointName !== 'string' || !next.entryPointName || next.entryPointName.length > 128
    || !['view', 'no-view', 'menu-bar'].includes(next.entryPointMode)
    || next.launchType !== undefined && !Object.values(LaunchType).includes(next.launchType)
    // The documented macOS contract uses absolute POSIX paths; preserve bundled external imports.
    || [next.assetsPath, next.supportPath].some(path => path !== undefined && (typeof path !== 'string' || Buffer.byteLength(path) > 4096 || path.includes('\0') || !path.startsWith('/'))))) throw new Error('Invalid command environment')
  const snapshot = next ? Object.freeze(next) : undefined
  compatibility = value
  applicationLookup = applications?.value
  clipboardRead = clipboard?.value
  commandMetadata = metadata?.value
  commandLauncher = launcher?.value
  preferenceOpener = preferencesProvider?.value
  windowCloser = closeProvider?.value
  toastLifecycle = toasts?.value
  hud = hudProvider?.value
  alert = alertProvider?.value
  compatibilityOwner = Symbol()
  commandEnvironment = snapshot
}

// The selected child keeps these screens mounted; only its active screen crosses the inert boundary.
const navigationStack: unknown[] = [], navigationKeys: number[] = []
const navigationReturnCallbacks = new Map<number, () => unknown>()
let navigationSequence = 0
let navigationRenderer: ((view: unknown, stack: readonly unknown[], keys: readonly number[]) => void) | undefined
let runNavigationReturnCallback: ((callback: () => unknown) => void) | undefined
const renderNavigationTop = (): void => {
  searchHandler = undefined
  searchable = false
  ;(globalThis as { __trustedRaycastSearch?: ((value: string) => void) | undefined }).__trustedRaycastSearch = undefined
  navigationRenderer?.(navigationStack.length > 0 ? navigationStack[navigationStack.length - 1] : undefined, Object.freeze([...navigationStack]), Object.freeze([...navigationKeys]))
}
const pushView = (view: unknown, onPop?: () => unknown): void => {
  if (onPop !== undefined && typeof onPop !== 'function') throw new Error('Invalid navigation return callback')
  if (navigationStack.length >= 32) throw new Error('Navigation stack limit exceeded')
  if (navigationSequence >= Number.MAX_SAFE_INTEGER) throw new Error('Navigation identity limit exceeded')
  const key = ++navigationSequence
  navigationStack.push(view); navigationKeys.push(key)
  if (onPop) navigationReturnCallbacks.set(key, onPop)
  renderNavigationTop()
}
export function registerNavigationRenderer(render: (view: unknown, stack: readonly unknown[], keys: readonly number[]) => void, onPop?: (callback: () => unknown) => void): void {
  navigationRenderer = render; runNavigationReturnCallback = onPop
}
const popNavigationView = (key: number): void => {
  const callback = navigationReturnCallbacks.get(key)
  // Retire before invoking: recursive pop must not invoke this callback twice or remove another screen.
  navigationReturnCallbacks.delete(key)
  try { if (callback) { if (runNavigationReturnCallback) runNavigationReturnCallback(callback); else callback() } }
  finally {
    const index = navigationKeys.indexOf(key)
    if (index !== -1) { navigationKeys.splice(index, 1); navigationStack.splice(index, 1) }
    renderNavigationTop()
  }
}
export function popView(): void { const key = navigationKeys.at(-1); if (key !== undefined) popNavigationView(key) }
export function navigationDepth(): number { return navigationStack.length }
export function useNavigation(): { push: (view: unknown, onPop?: () => void) => void; pop: () => void } {
  return { push: pushView, pop: () => { popView() } }
}

// Each mounted Form owns its values; no process-global registry outlives that form.
type StoredFormValue = readonly [UserRaycastFieldKind, UserRaycastFieldValue]
const FormContext = React.createContext<{ values: Map<string, UserRaycastFieldValue>; dates: Map<string, unknown>; stored: Map<string, UserRaycastFieldKind>; load(): Map<string, StoredFormValue>; save?: (value: string) => void } | null>(null)
const DropdownDefaultContext = React.createContext<((value: string) => void) | null>(null)
const copyFormValue = (value: UserRaycastFieldValue): UserRaycastFieldValue => Array.isArray(value) ? [...value] : value
// Picker intent belongs only to our fresh Date objects, never to an inferred clock or persisted bit.
const formDateMeaning = new WeakMap<Date, { time: number; fullDay: boolean }>()
const isFullDayFormDate = (date?: Date | null): boolean => {
  if (date === null || date === undefined) return false
  const known = formDateMeaning.get(date)
  if (!known || Date.prototype.getTime.call(date) !== known.time) return unsupported('Form.DatePicker.isFullDay for unknown or changed dates')
  return known.fullDay
}
const encodeFormDate = (value: unknown): string | null => {
  if (value === null) return null
  if (value instanceof Date) {
    try { return Date.prototype.toISOString.call(value) } catch { /* Invalid dates cannot enter the projection. */ }
  }
  throw new Error('Invalid date field value')
}
const decodeFormDate = (value: UserRaycastFieldValue, dateType: unknown): Date | null => {
  if (!isUserRaycastFieldValue('date', value)) throw new Error('Invalid date field value')
  if (dateType !== 'date' && dateType !== 'date_time') throw new Error('Invalid date field type')
  if (typeof value !== 'string') return null
  const date = new Date(value)
  formDateMeaning.set(date, { time: Date.prototype.getTime.call(date), fullDay: dateType === 'date' })
  return date
}
const formDateKey = (value: string, type: unknown): number => {
  const date = new Date(value)
  return type === 'date' ? date.getFullYear() * 10000 + date.getMonth() * 100 + date.getDate() : date.getTime()
}
const readStoredForm = (raw: string | undefined): Map<string, StoredFormValue> => {
  if (raw === undefined) return new Map()
  try {
    if (Buffer.byteLength(raw) > 4096) throw new Error()
    const entries: unknown = JSON.parse(raw)
    if (!Array.isArray(entries) || entries.length > 64 || !entries.every(entry => Array.isArray(entry) && entry.length === 3 && typeof entry[0] === 'string' && entry[0].length > 0 && entry[0].length <= 128 && isUserRaycastFieldValue(entry[1], entry[2])) || new Set(entries.map(entry => entry[0])).size !== entries.length) throw new Error()
    return new Map((entries as Array<[string, UserRaycastFieldKind, UserRaycastFieldValue]>).map(([id, kind, value]) => [id, [kind, value]]))
  } catch { throw new Error('Stored form values are invalid') }
}
let handleSequence = 0
const form = (props: Record<string, unknown>) => {
  // ponytail: useId scopes stable mounted form order; add persistent view identity for dynamic navigation.
  const formId = React.useId()
  const [state] = React.useState(() => {
    const cache = process.env.TOCKTEAM_USER_RAYCAST_ID === undefined ? undefined : compatibility.cache?.(`form:${process.env.TOCKTEAM_USER_RAYCAST_COMMAND}`)
    let previous: Map<string, StoredFormValue> | undefined
    return { values: new Map<string, UserRaycastFieldValue>(), dates: new Map<string, unknown>(), stored: new Map<string, UserRaycastFieldKind>(), load: () => previous ??= readStoredForm(cache?.get(formId)), ...(cache ? { save: (value: string) => { cache.set(formId, value); previous = readStoredForm(value) } } : {}) }
  })
  return React.createElement(FormContext.Provider, { value: state }, element('raycast-form', process.env.TOCKTEAM_USER_RAYCAST_ID === undefined ? {} : { formId }, [props.actions as React.ReactNode, ...React.Children.toArray(props.children as React.ReactNode)]))
}
const basicFormField = (fieldKind: UserRaycastFieldKind, fallback: UserRaycastFieldValue | ((props: Record<string, unknown>) => UserRaycastFieldValue)) => (props: Record<string, unknown>) => {
  const collected = React.useContext(FormContext)
  const initialRef = React.useRef<UserRaycastFieldValue | undefined>(undefined)
  if (initialRef.current === undefined) {
    const initial = props.defaultValue === undefined ? typeof fallback === 'function' ? fallback(props) : fallback : props.defaultValue
    if (!isUserRaycastFieldValue(fieldKind, initial)) throw new Error('Invalid form field ID or value')
    initialRef.current = copyFormValue(initial)
  }
  const initial = initialRef.current
  const defaultChosen = React.useRef(fieldKind !== 'dropdown' || props.defaultValue !== undefined)
  const restored = React.useRef(false)
  const [draft, setDraft] = React.useState(() => {
    const stored = props.storeValue === true && collected?.save ? collected.load().get(String(props.id)) : undefined
    restored.current = stored?.[0] === fieldKind
    return copyFormValue(restored.current ? stored![1] : initial)
  })
  const chooseFirstOption = React.useCallback((option: string) => {
    if (defaultChosen.current) return
    defaultChosen.current = true
    initialRef.current = option
    if (!restored.current) setDraft(option)
  }, [])
  const [focusRequest, setFocusRequest] = React.useState(0)
  const [resetRequest, setResetRequest] = React.useState(0)
  const [, refresh] = React.useState(0)
  const rawValue = props.value === undefined ? draft : props.value
  const id = props.id
  if (typeof id !== 'string' || id.length === 0 || id.length > 128 || !isUserRaycastFieldValue(fieldKind, rawValue)) throw new Error('Invalid form field ID or value')
  const value = copyFormValue(rawValue)
  const fieldEventId = React.useMemo(() => `field-${++handleSequence}`, [id])
  const change = async (next: UserRaycastFieldValue): Promise<void> => {
    if (!isUserRaycastFieldValue(fieldKind, next)) throw new Error('Invalid form field value')
    const snapshot = copyFormValue(next)
    setDraft(snapshot)
    try { if (typeof props.onChange === 'function') await props.onChange(copyFormValue(snapshot)) }
    finally { refresh(previous => previous + 1) }
  }
  React.useImperativeHandle(props.ref as React.Ref<{ focus(): void; reset(): void }>, () => ({
    focus: () => setFocusRequest(previous => previous + 1),
    reset: () => { if (fieldKind === 'date') setResetRequest(previous => previous + 1); void change(initialRef.current!) },
  }))
  React.useLayoutEffect(() => {
    if (!collected) return
    if (collected.values.has(id)) throw new Error('Form field IDs must be unique')
    collected.values.set(id, copyFormValue(value))
    if (fieldKind === 'date') collected.dates.set(id, props.dateType)
    if (props.storeValue === true) collected.stored.set(id, fieldKind)
    return () => { collected.values.delete(id); collected.dates.delete(id); collected.stored.delete(id) }
  }, [collected, id, value, props.storeValue, props.dateType])
  // The reviewed bundled projection remains unchanged; callbacks stay in the private child.
  const field = element('raycast-text-field', process.env.TOCKTEAM_USER_RAYCAST_ID === undefined ? props : {
    ...props, ref: undefined, fieldKind, value, fieldEventId, focusRequest, ...(fieldKind === 'date' ? { resetRequest } : {}),
    onChange: (next: UserRaycastFieldValue) => {
      if (fieldKind === 'date' && typeof next === 'string' && (typeof props.min === 'string' && formDateKey(next, props.dateType) < formDateKey(props.min, props.dateType)
        || typeof props.max === 'string' && formDateKey(next, props.dateType) > formDateKey(props.max, props.dateType))) throw new Error('The date is outside the allowed range.')
      return change(next)
    },
    ...(fieldKind === 'dropdown' ? {
      searchable: typeof props.onSearchTextChange === 'function',
      filtering: props.filtering === undefined ? typeof props.onSearchTextChange !== 'function' : props.filtering !== false,
      keepSectionOrder: typeof props.filtering === 'object' && props.filtering !== null && (props.filtering as { keepSectionOrder?: unknown }).keepSectionOrder === true,
    } : {}),
    onFocus: (next: UserRaycastFieldValue) => typeof props.onFocus === 'function' ? props.onFocus({ target: { id, value: copyFormValue(next) }, type: 'focus' }) : undefined,
    onBlur: (next: UserRaycastFieldValue) => typeof props.onBlur === 'function' ? props.onBlur({ target: { id, value: copyFormValue(next) }, type: 'blur' }) : undefined,
  }, React.Children.toArray(props.children as React.ReactNode))
  return fieldKind === 'dropdown' && process.env.TOCKTEAM_USER_RAYCAST_ID !== undefined ? React.createElement(DropdownDefaultContext.Provider, { value: chooseFirstOption }, field) : field
}
const formDropdown = (props: Record<string, unknown>) => {
  const collected = React.useContext(FormContext)?.values ?? null
  const fieldId = React.useRef(`field-${++handleSequence}`).current
  let value = typeof props.value === 'string' ? props.value : ''
  if (collected !== null) {
    if (!collected.has(String(props.id))) {
      // Raycast defaults an uncontrolled dropdown to its first item; the submitted values must match.
      const first = React.Children.toArray(props.children as React.ReactNode).find((item: unknown) => typeof item === 'object' && item !== null && (item as { props?: Record<string, unknown> }).props?.value !== '' && (item as { props?: Record<string, unknown> }).props?.value !== undefined)
      collected.set(String(props.id), value !== '' ? value : String((first as { props: Record<string, unknown> }).props.value))
    }
    value = String(collected.get(String(props.id))!)
  }
  return element('raycast-form-dropdown', { title: String(props.title ?? ''), value, fieldEventId: fieldId, onChange: (next: string) => { collected?.set(String(props.id), next); if (typeof props.onChange === 'function') props.onChange(next) } }, React.Children.toArray(props.children as React.ReactNode))
}
const dropdownItem = function DropdownItem(props: Record<string, unknown>) {
  const chooseFirstOption = React.useContext(DropdownDefaultContext)
  React.useLayoutEffect(() => {
    if (typeof props.value === 'string') chooseFirstOption?.(props.value)
  }, [chooseFirstOption, props.value])
  if (process.env.TOCKTEAM_USER_RAYCAST_ID === undefined) return element('raycast-form-dropdown-item', props, React.Children.toArray(props.children as React.ReactNode))
  if (!isUserRaycastFieldValue('dropdown', props.value) || props.title !== undefined && !isUserRaycastFieldValue('text', props.title) || React.Children.count(props.children as React.ReactNode) > 0) throw new Error('Invalid form choice item')
  return element('raycast-form-dropdown-item', { value: props.value, title: props.title, keywords: props.keywords, ...projectUserRaycastItemIcon(props.icon) })
}
const dateField = basicFormField('date', null)
const datePicker = (props: Record<string, unknown>) => {
  const dateType = props.type ?? 'date_time'
  if (dateType !== 'date' && dateType !== 'date_time') throw new Error('Invalid date field type')
  const bounds = Object.fromEntries(['min', 'max'].flatMap(key => {
    if (props[key] === undefined) return []
    const value = encodeFormDate(props[key])
    if (value === null) throw new Error('Invalid date field limit')
    return [[key, value]]
  }))
  if (bounds.min && bounds.max && formDateKey(bounds.min, dateType) > formDateKey(bounds.max, dateType)) throw new Error('Invalid date field limits')
  return React.createElement(dateField, {
    ...props, ...bounds, dateType,
    defaultValue: props.defaultValue === undefined ? undefined : encodeFormDate(props.defaultValue),
    value: props.value === undefined ? undefined : encodeFormDate(props.value),
    onChange: (value: UserRaycastFieldValue) => typeof props.onChange === 'function' ? props.onChange(decodeFormDate(value, dateType)) : undefined,
    onFocus: (event: { target: { id: string; value: UserRaycastFieldValue }; type: string }) => typeof props.onFocus === 'function' ? props.onFocus({ ...event, target: { id: event.target.id, value: decodeFormDate(event.target.value, dateType) } }) : undefined,
    onBlur: (event: { target: { id: string; value: UserRaycastFieldValue }; type: string }) => typeof props.onBlur === 'function' ? props.onBlur({ ...event, target: { id: event.target.id, value: decodeFormDate(event.target.value, dateType) } }) : undefined,
  })
}
const fileField = basicFormField('file', [])
const filePicker = (props: Record<string, unknown>) => {
  const options = snapshotUserRaycastFilePickerOptions(Object.fromEntries(userRaycastFileOptionKeys.filter(key => props[key] !== undefined).map(key => [key, props[key]])))
  if (!options) throw new Error('Invalid file picker options')
  return React.createElement(fileField, { ...props, ...options })
}
const formDescription = (props: Record<string, unknown>) => {
  if (!isUserRaycastFieldValue('text', props.text) || props.title !== undefined && !isUserRaycastFieldValue('text', props.title)) throw new Error('Invalid form description')
  return element('raycast-form-description', { text: props.text, ...(props.title === undefined ? {} : { title: props.title }) })
}
const formSeparator = () => element('raycast-form-separator', {})
export const Form = Object.assign(form, {
  Description: formDescription, Separator: formSeparator, FilePicker: filePicker,
  DatePicker: Object.assign(datePicker, { Type: Object.freeze({ Date: 'date', DateTime: 'date_time' }), isFullDay: isFullDayFormDate }),
  TextField: basicFormField('text', ''), PasswordField: basicFormField('password', ''),
  TextArea: basicFormField('textarea', ''), Checkbox: basicFormField('checkbox', false),
  Dropdown: Object.assign(process.env.TOCKTEAM_USER_RAYCAST_ID === undefined ? formDropdown : basicFormField('dropdown', ''), { Item: dropdownItem, Section: section }),
  TagPicker: Object.assign(basicFormField('tagpicker', []), { Item: dropdownItem }),
  DropdownItem: dropdownItem, DropdownSection: section, TagPickerItem: dropdownItem,
})
export const FormCheckbox = Form.Checkbox, FormTextArea = Form.TextArea, FormTextField = Form.TextField
export const FormDatePicker = Form.DatePicker, FormSeparator = Form.Separator
export const FormDropdown = Form.Dropdown, FormDropdownItem = dropdownItem, FormDropdownSection = section
export const FormTagPicker = Form.TagPicker, FormTagPickerItem = dropdownItem

type LinearAuthRequest = { endpoint: string; clientId: string; codeVerifier: string; redirectURI: string }
const linearPkceClients = new Set<LinearPkceClient>()
// Count settled first-party requests across this child's lifetime, never repeated cleanup callers.
const oauthCleanupCounts = { attempted: 0, confirmed: 0, failed: 0 }
export async function revokeUserRaycastOAuthTokens(): Promise<void> {
  const results = await Promise.allSettled([...linearPkceClients].map(async client => client.removeTokens()))
  const reasons = results.flatMap<UserRaycastOAuthCleanupReason>(result => result.status === 'fulfilled' ? []
    : result.reason instanceof Error && isUserRaycastOAuthCleanupReasons(result.reason.cause) ? result.reason.cause : ['unknown'])
  if (reasons.length) {
    const complete = results.every(result => result.status === 'fulfilled' || result.reason instanceof Error && isUserRaycastOAuthCleanupReasons(result.reason.cause)
      && 'cleanupCounts' in result.reason && isUserRaycastOAuthCleanupCounts(result.reason.cleanupCounts) && result.reason.cleanupCounts.failed >= result.reason.cause.length)
    // Omit incomplete or over-bound totals rather than clamp them or imply zero failures.
    const counts = complete && isUserRaycastOAuthCleanupCounts(oauthCleanupCounts) && oauthCleanupCounts.failed > 0 ? { ...oauthCleanupCounts } : undefined
    throw Object.assign(new Error('Linear OAuth token revocation could not be confirmed', { cause: [...new Set(reasons)].sort() }), counts ? { cleanupCounts: counts } : {})
  }
}
type LinearTokenResponse = { access_token: string; refresh_token?: string; expires_in?: number; id_token?: string }
class LinearPkceClient {
  readonly providerName = 'Linear'
  description = 'Connect your Linear account'
  private tokens: { accessToken: string; refreshToken?: string; idToken?: string; isExpired: () => boolean } | null = null
  private pending: AbortController | undefined
  private cleanup: Promise<void> | undefined
  constructor(options: { providerId?: string; redirectMethod?: string }) {
    if (process.env.TOCKTEAM_USER_RAYCAST_ID !== 'linear' || options.providerId !== 'linear' || options.redirectMethod !== 'web') unsupported('OAuth.PKCEClient')
    linearPkceClients.add(this)
  }
  async authorizationRequest(options: { endpoint: string; clientId: string; scope: string; extraParameters?: { actor?: string } }): Promise<LinearAuthRequest> {
    if (options.endpoint !== 'https://linear.app/oauth/authorize' || options.scope !== 'read' || options.extraParameters?.actor !== 'user') throw new Error('Only direct read-only Linear OAuth is supported')
    return { endpoint: options.endpoint, clientId: options.clientId, codeVerifier: '', redirectURI: '' }
  }
  async authorize(request: LinearAuthRequest): Promise<{ authorizationCode: string }> {
    const onAuthorizeUrl = compatibility.authUrl
    if (!onAuthorizeUrl) throw new Error('Raycast API OAuth.PKCEClient.authorize is unavailable')
    if (this.pending) throw new Error('Linear sign-in is already pending')
    this.pending = new AbortController()
    try {
      // The pinned Linear utility reads these fields only after authorize() resolves.
      const result = await authorizeUserRaycastPkce({ clientId: request.clientId, endpoint: request.endpoint, signal: this.pending.signal, onAuthorizeUrl })
      request.codeVerifier = result.codeVerifier
      request.redirectURI = result.redirectURI
      return { authorizationCode: result.code }
    } finally { this.pending = undefined }
  }
  async getTokens() { return this.tokens }
  async setTokens(raw: LinearTokenResponse): Promise<void> {
    if (!raw || typeof raw.access_token !== 'string' || !raw.access_token || raw.access_token.length > 8192 || raw.refresh_token !== undefined && (typeof raw.refresh_token !== 'string' || raw.refresh_token.length > 8192)) throw new Error('Invalid Linear OAuth tokens')
    if (this.cleanup) await this.cleanup
    this.cleanup = undefined
    const expiresAt = typeof raw.expires_in === 'number' && Number.isFinite(raw.expires_in) ? Date.now() + raw.expires_in * 1000 : Infinity
    this.tokens = { accessToken: raw.access_token, ...(raw.refresh_token ? { refreshToken: raw.refresh_token } : {}), ...(raw.id_token ? { idToken: raw.id_token } : {}), isExpired: () => Date.now() >= expiresAt }
  }
  async removeTokens(): Promise<void> {
    this.pending?.abort()
    // Keep only the cleanup outcome: repeated/concurrent callers must not turn a failed revoke into success.
    if (this.cleanup) return this.cleanup
    const tokens = this.tokens
    this.tokens = null
    if (!tokens) return
    const values = [...new Set([tokens.refreshToken, tokens.accessToken].filter((value): value is string => !!value))]
    this.cleanup = Promise.all(values.map(async (token): Promise<UserRaycastOAuthCleanupReason | undefined> => {
      const signal = AbortSignal.timeout(1500)
      try {
        const { status } = await fetch('https://api.linear.app/oauth/revoke', {
          method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token }), signal,
        })
        // Linear documents only HTTP 200 as confirmation; never read a failure body.
        if (status === 200) return
        return Number.isInteger(status) && status >= 100 && status <= 599 ? `http-${status}` : 'unknown'
      } catch { return signal.aborted ? 'timeout' : 'transport' }
    })).then(results => {
      const reasons = results.filter((reason): reason is UserRaycastOAuthCleanupReason => reason !== undefined)
      const cleanupCounts = { attempted: results.length, confirmed: results.length - reasons.length, failed: reasons.length }
      for (const key of ['attempted', 'confirmed', 'failed'] as const) oauthCleanupCounts[key] += cleanupCounts[key]
      if (reasons.length) throw Object.assign(new Error('Linear OAuth token revocation could not be confirmed', { cause: [...new Set(reasons)].sort() }), { cleanupCounts })
    })
    return this.cleanup
  }
}
export const OAuth = { RedirectMethod: { Web: 'web' }, PKCEClient: LinearPkceClient }

export const environment = Object.freeze({
  isDevelopment: false,
  get extensionName(): string { return commandEnvironment?.extensionName ?? unsupported('environment.extensionName') },
  get entryPointName(): string { return commandEnvironment?.entryPointName ?? unsupported('environment.entryPointName') },
  get entryPointType(): 'command' { return commandEnvironment ? 'command' : unsupported('environment.entryPointType') },
  get entryPointMode(): CommandEnvironment['entryPointMode'] { return commandEnvironment?.entryPointMode ?? unsupported('environment.entryPointMode') },
  get launchType(): NonNullable<CommandEnvironment['launchType']> { return commandEnvironment?.launchType ?? unsupported('environment.launchType') },
  get launchContext(): UserRaycastLaunchContext | undefined { return commandEnvironment?.launchContext },
  get assetsPath(): string { return commandEnvironment?.assetsPath ?? unsupported('environment.assetsPath') },
  get supportPath(): string { return commandEnvironment?.supportPath ?? unsupported('environment.supportPath') },
  get ownerOrAuthorName(): string { return commandEnvironment?.ownerOrAuthorName ?? unsupported('environment.ownerOrAuthorName') },
  get appearance(): 'light' | 'dark' { return commandEnvironment?.appearance ?? unsupported('environment.appearance') },
  get textSize(): 'medium' | 'large' { return commandEnvironment?.textSize ?? unsupported('environment.textSize') },
  get theme(): 'light' | 'dark' { return environment.appearance },
  get commandName(): string { return environment.entryPointName },
  get commandMode(): CommandEnvironment['entryPointMode'] { return environment.entryPointMode },
})
export const Keyboard = { Shortcut: { Common: process.env.TOCKTEAM_USER_RAYCAST_ID === undefined ? { Copy: { modifiers: ['cmd'], key: 'c' }, MoveUp: { modifiers: ['cmd', 'shift'], key: 'arrowup' }, MoveDown: { modifiers: ['cmd', 'shift'], key: 'arrowdown' }, New: { modifiers: ['cmd'], key: 'n' }, Pin: { modifiers: ['cmd', 'shift'], key: 'p' }, RemoveAll: { modifiers: ['cmd', 'shift'], key: 'backspace' } } : userRaycastCommonShortcuts } }
export const { Toast, showToast } = createUserRaycastToastApi(() => ({ owner: compatibilityOwner, legacy: compatibility.toast, lifecycle: toastLifecycle }))
export type Toast = InstanceType<typeof Toast>
type OpenWithChoice = { path: string; original: string; owner: symbol; onOpen: unknown }
function OpenWithChooser({ path, original, owner, onOpen }: OpenWithChoice): React.ReactElement {
  const [data, setData] = React.useState<{ apps: Application[]; loading: boolean; failed: boolean }>({ apps: [], loading: true, failed: false })
  const [attempt, retry] = React.useState(0), [query, setQuery] = React.useState(''), [page, setPage] = React.useState(0)
  const current = (): void => { if (owner !== compatibilityOwner) throw new Error('Application chooser is no longer current') }
  React.useEffect(() => {
    let active = true
    setData({ apps: [], loading: true, failed: false }); setPage(0)
    void Promise.resolve().then(() => { if (owner !== compatibilityOwner) throw new Error('Application chooser is no longer current'); return getApplications(path) }).then(apps => {
      if (active) setData({ apps, loading: false, failed: false })
    }, () => { if (active) setData({ apps: [], loading: false, failed: true }) })
    return () => { active = false }
  }, [path, owner, attempt])
  const needle = query.normalize('NFC').toLowerCase()
  const matching = data.apps.map((app, index) => ({ app, index })).filter(({ app }) => `${app.name} ${app.localizedName ?? ''}`.normalize('NFC').toLowerCase().includes(needle))
  const pages = Math.max(1, Math.ceil(matching.length / 64)), selectedPage = Math.min(page, pages - 1)
  const controls = React.createElement(ActionPanel, null,
    data.failed ? React.createElement(Action, { title: 'Try Again', onAction: () => retry(value => value + 1) }) : null,
    selectedPage > 0 ? React.createElement(Action, { title: 'Previous Applications', onAction: () => setPage(selectedPage - 1) }) : null,
    selectedPage + 1 < pages ? React.createElement(Action, { title: 'Next Applications', onAction: () => setPage(selectedPage + 1) }) : null)
  return React.createElement(List, { isLoading: data.loading, filtering: false, searchBarPlaceholder: 'Search Applications…',
    onSearchTextChange: (value: string) => { setQuery(value); setPage(0) }, actions: controls },
    React.createElement(List.EmptyView, { title: data.failed ? 'Applications Unavailable' : query ? 'No Matching Applications' : 'No Applications Found',
      description: data.failed ? 'Could not load applications. Try again or go back.' : query ? 'Try another application name.' : 'No compatible applications were found for this file.' }),
    ...matching.slice(selectedPage * 64, (selectedPage + 1) * 64).map(({ app, index }) => React.createElement(List.Item, { key: index, id: `application-${index}`, title: app.localizedName ?? app.name,
      actions: React.createElement(ActionPanel, null, React.createElement(Action, { title: `Open With ${app.localizedName ?? app.name}`, onAction: () => afterSucceededEffect(async () => {
        current(); await open(path, app); current()
      }, onOpen, original) })) })))
}
const actionElement = (props: Record<string, unknown>, iconProps: Record<string, unknown> = props) => {
  if (process.env.TOCKTEAM_USER_RAYCAST_ID === undefined) return element('raycast-action', props)
  const values = { ...props }; delete values.icon
  return element('raycast-action', { ...values, ...projectUserRaycastItemIcon(iconProps.icon) })
}
const action = (props: Record<string, unknown>) => actionElement({ ...props, shortcut: JSON.stringify(props.shortcut ?? null) })
export const Action = Object.assign(action, {
  Style: { Regular: 'regular', Destructive: 'destructive' },
  PickDate: Object.assign((props: Record<string, unknown>) => {
    const dateType = props.type ?? 'date_time', callback = props.onChange
    if (!isDetailText(props.title) || !props.title || typeof callback !== 'function' || dateType !== 'date' && dateType !== 'date_time') throw new Error('Invalid date action')
    const min = props.min === undefined ? undefined : encodeFormDate(props.min), max = props.max === undefined ? undefined : encodeFormDate(props.max)
    if (min === null || max === null || min !== undefined && max !== undefined && formDateKey(min, dateType) > formDateKey(max, dateType)) throw new Error('Invalid date action range')
    return actionElement({ title: props.title, icon: props.icon ?? Icon.Calendar, shortcut: JSON.stringify(props.shortcut ?? null), pickDateType: dateType, ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }), onAction: async (value: unknown) => {
      if (!isUserRaycastFieldValue('date', value)) throw new Error('Invalid date action selection')
      if (typeof value === 'string' && (min !== undefined && formDateKey(value, dateType) < formDateKey(min, dateType) || max !== undefined && formDateKey(value, dateType) > formDateKey(max, dateType))) throw new Error('Date action selection is outside the allowed range')
      await callback(decodeFormDate(value, dateType))
    } })
  }, { Type: Object.freeze({ Date: 'date', DateTime: 'date_time' } as const), isFullDay: isFullDayFormDate }),
  CopyToClipboard: (props: Record<string, unknown>) => actionElement({ icon: props.icon, title: props.title ?? 'Copy to Clipboard', shortcut: JSON.stringify(props.shortcut ?? null), onAction: () => {
    const original = props.content, callback = props.onCopy
    const options = props.concealed === undefined && props.transient === undefined ? undefined : { concealed: props.concealed, transient: props.transient }
    if (typeof original === 'string' && options === undefined) return afterSucceededEffect(() => Clipboard.copy(original), callback, original)
    const request = copyUserRaycastClipboardContent(original, options)
    let copied = original
    if (original && typeof original === 'object' && request.kind === 'copy') {
      const file = Object.getOwnPropertyDescriptor(original, 'file')?.value
      copied = Object.freeze({ ...request.content, ...(file === undefined ? {} : { file: file instanceof URL ? new URL(URL.prototype.toString.call(file)) : Buffer.isBuffer(file) ? Buffer.from(file) : file }) })
    }
    return afterSucceededEffect(() => writeClipboard(request), callback, copied)
  } }),
  Open: (props: Record<string, unknown>) => actionElement({ title: props.title, shortcut: JSON.stringify(props.shortcut ?? null), onAction: () => afterSucceededEffect(() => open(props.target as string, props.application), props.onOpen, props.target) }, props),
  OpenWith: (props: Record<string, unknown>) => actionElement({ title: props.title ?? 'Open With', icon: props.icon ?? Icon.Upload, shortcut: JSON.stringify(props.shortcut ?? null), onAction: () => {
    const original = props.path
    if (typeof original !== 'string' || !original || original.length > 4096 || Buffer.byteLength(original) > 4096 || !original.isWellFormed() || original.includes('\0')
      || /^\s*[a-z][a-z\d+.-]*:/i.test(original) && !/^file:/i.test(original)) throw new Error('Invalid Open With path')
    const path = applicationLookupPath(/^file:/i.test(original) ? new URL(original) : original)
    pushView(React.createElement(OpenWithChooser, { path, original, owner: compatibilityOwner, onOpen: props.onOpen }))
  } }),
  ShowInFinder: (props: Record<string, unknown>) => actionElement({ title: props.title ?? 'Show in Finder', icon: props.icon ?? Icon.Finder, shortcut: JSON.stringify(props.shortcut ?? null), onAction: () => {
    // Retain the requested value if a mutable URL/Buffer changes while the Host acknowledgement waits.
    const path = props.path instanceof URL ? new URL(props.path.href) : Buffer.isBuffer(props.path) ? Buffer.from(props.path) : props.path as PathLike
    return afterSucceededEffect(() => showInFinder(path), props.onShow, path)
  } }),
  Trash: (props: Record<string, unknown>) => actionElement({ title: props.title ?? 'Move to Trash', icon: props.icon ?? Icon.Trash, style: 'destructive', shortcut: JSON.stringify(props.shortcut ?? null), onAction: () => {
    const paths = snapshotTrashPaths(props.paths as PathLike | PathLike[])
    return afterSucceededEffect(() => trash(paths), props.onTrash, paths)
  } }),
  OpenInBrowser: (props: Record<string, unknown>) => actionElement({ title: props.title ?? 'Open in Browser', shortcut: JSON.stringify(props.shortcut ?? null), onAction: () => afterSucceededEffect(() => {
    if (process.env.TOCKTEAM_USER_RAYCAST_ID === undefined) return compatibility.native({ kind: 'openGoogleTranslate', url: props.url as string })
    // Expanding open() to files must not turn a browser action into a filesystem action.
    if (!isUserRaycastWebUrl(props.url)) throw new Error('Only bounded HTTP(S) browser targets are supported')
    return open(props.url as string)
  }, props.onOpen, props.url) }, props),
  Paste: (props: Record<string, unknown>) => actionElement({ icon: props.icon, title: props.title ?? 'Paste', shortcut: JSON.stringify(props.shortcut ?? null), onAction: () => afterSucceededEffect(() => compatibility.native({ kind: 'paste', text: props.content as string }), props.onPaste, props.content) }),
  Push: (props: Record<string, unknown>) => actionElement({ title: props.title, shortcut: JSON.stringify(props.shortcut ?? null), ...(process.env.TRUSTED_RAYCAST_EXTENSION_ID === 'can-i-use' ? { canIUsePush: true } : {}), onAction: async () => { pushView(props.target, props.onPop as (() => unknown) | undefined); if (typeof props.onPush === 'function') await props.onPush() } }, props),
  SubmitForm: (props: Record<string, unknown>) => {
    const collected = React.useContext(FormContext)
    return actionElement({ title: props.title ?? 'Submit', ...(process.env.TOCKTEAM_USER_RAYCAST_ID === undefined ? {} : { submitForm: true }), shortcut: JSON.stringify(props.shortcut ?? null), onAction: async () => {
      const values = Object.fromEntries(Array.from(collected?.values ?? [], ([id, value]) => [id, collected?.dates.has(id) ? decodeFormDate(value, collected.dates.get(id)) : copyFormValue(value)]))
      const stored = collected?.save && collected.stored.size ? new Map(collected.load()) : undefined
      if (stored) for (const [id, kind] of collected!.stored) stored.set(id, [kind, copyFormValue(collected!.values.get(id)!)])
      const snapshot = stored ? JSON.stringify(Array.from(stored, ([id, [kind, value]]) => [id, kind, value])) : undefined
      // ponytail: reuse the atomic 4 KiB cache entry; raise storage limits only for a measured command.
      if (snapshot !== undefined) {
        if (Buffer.byteLength(snapshot) > 4096) throw new Error('Stored form values exceed the 4 KiB limit')
        readStoredForm(snapshot)
      }
      if (typeof props.onSubmit === 'function' && await props.onSubmit(values) === false) throw new Error('Form submission was not accepted')
      if (snapshot !== undefined) collected!.save!(snapshot)
    } }, props)
  },
})
export const OpenAction = Action.Open, OpenWithAction = Action.OpenWith, ShowInFinderAction = Action.ShowInFinder, TrashAction = Action.Trash
export const CopyToClipboardAction = Action.CopyToClipboard, OpenInBrowserAction = Action.OpenInBrowser
export const PasteAction = Action.Paste, PushAction = Action.Push, SubmitFormAction = Action.SubmitForm
export const ActionPanel = Object.assign(component('raycast-action-panel'), {
  Item: Action, Section: component('raycast-action-section'),
  Submenu: (props: Record<string, unknown>) => {
    if (typeof props.title !== 'string' || Buffer.byteLength(props.title) > 16384) throw new Error('Invalid static action submenu title')
    // Tinycast flattens submenu children. Do not silently claim interactive submenu features.
    for (const key of Object.keys(props)) if (!['title', 'children', 'id'].includes(key) && props[key] !== undefined) throw new Error(`Static action submenu ${key} is unavailable`)
    return element('raycast-action-section', { title: props.title, children: props.children })
  },
})
export const ActionPanelItem = Action, ActionPanelSection = ActionPanel.Section, ActionPanelSubmenu = ActionPanel.Submenu

const unsupported = (name: string): never => { throw new Error(`Raycast API ${name} is not admitted by this capability`) }
const navigationFlag = (options: unknown, key: string): boolean => {
  if (options === undefined) return true
  if (!options || typeof options !== 'object' || Array.isArray(options) || Object.keys(options).some(name => name !== key)
    || (options as Record<string, unknown>)[key] !== undefined && typeof (options as Record<string, unknown>)[key] !== 'boolean') throw new Error('Invalid navigation options')
  return (options as Record<string, boolean>)[key] ?? true
}
export async function clearSearchBar(options?: { forceScrollToTop?: boolean }): Promise<void> {
  const forceScrollToTop = navigationFlag(options, 'forceScrollToTop')
  if (!compatibility?.clearSearchBar) return unsupported('clearSearchBar')
  await compatibility.clearSearchBar({ forceScrollToTop })
}
export async function showHUD(title: string, options?: UserRaycastHudInput): Promise<void> {
  if (!isUserRaycastHudTitle(title)) throw Error('Invalid HUD title')
  const snapshot = snapshotUserRaycastHudOptions(options), owner = compatibilityOwner, provider = hud
  if (!provider) return unsupported('showHUD')
  await provider(title, snapshot)
  if (owner !== compatibilityOwner) throw Error('HUD owner is no longer current')
}
export async function confirmAlert(options: AlertOptions): Promise<boolean> {
  const owner = compatibilityOwner, provider = alert, snapshot = snapshotUserRaycastAlertOptions(options)
  if (owner !== compatibilityOwner) throw Error('Alert owner is no longer current')
  if (!provider) return unsupported('confirmAlert')
  const selected = await provider(snapshot.request)
  if (owner !== compatibilityOwner) throw Error('Alert owner is no longer current')
  if (typeof selected !== 'boolean') throw Error('Invalid alert answer')
  await (selected ? snapshot.primary : snapshot.dismiss)?.()
  if (owner !== compatibilityOwner) throw Error('Alert owner is no longer current')
  return selected
}
export class Cache {
  // Distribution defaults; the public SDK does not specify these literal values.
  static get DEFAULT_CAPACITY(): number { return 10 * 1024 * 1024 }
  static get STORAGE_DIRECTORY_NAME(): string { return 'tockteam-cache-v1' }
  private readonly store: ReturnType<NonNullable<Compatibility['cache']>>
  constructor(options: { namespace?: string; capacity?: number; directory?: string } = {}) {
    if (!options || typeof options !== 'object' || Array.isArray(options)) throw new Error('Invalid Cache Options')
    const { namespace, capacity, directory } = options
    if (namespace !== undefined && (typeof namespace !== 'string' || namespace.length > 128)) throw new Error('Invalid Cache Namespace')
    if (capacity !== undefined && (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 10 * 1024 * 1024)) throw new Error('Invalid Cache Capacity')
    if (directory !== undefined && (typeof directory !== 'string' || !directory.startsWith('/') || directory.includes('\0') || Buffer.byteLength(directory) > 4096)) throw new Error('Invalid Cache Directory')
    const createCache = compatibility?.cache ?? unsupported('Cache'), supportsOptions = createCache.options === true
    if (!supportsOptions && (capacity !== undefined || directory !== undefined)) unsupported('Cache.Options')
    this.store = supportsOptions ? createCache(namespace, Object.freeze({ ...(capacity === undefined ? {} : { capacity }), ...(directory === undefined ? {} : { directory }) })) : createCache(namespace)
  }
  get = (key: string): string | undefined => this.store.get(key)
  has = (key: string): boolean => this.store.has ? this.store.has(key) : unsupported('Cache.has')
  get isEmpty(): boolean { const value = this.store.isEmpty; return typeof value === 'boolean' ? value : unsupported('Cache.isEmpty') }
  get storageDirectory(): string { const value = this.store.storageDirectory; return typeof value === 'string' ? value : unsupported('Cache.storageDirectory') }
  set = (key: string, value: string): void => this.store.set(key, value)
  remove = (key: string): boolean => this.store.remove(key)
  clear = (options?: { notifySubscribers: boolean }): void => this.store.clear(options)
  subscribe = (listener: (key: string | undefined, data: string | undefined) => void): (() => void) => this.store.subscribe(listener)
}
export const LocalStorage = {
  allItems: async <T extends Record<string, UserRaycastLocalStorageValue> = Record<string, UserRaycastLocalStorageValue>>(): Promise<T> => compatibility.storage?.allItems ? await compatibility.storage.allItems() as T : unsupported('LocalStorage.allItems'),
  getItem: async <T extends UserRaycastLocalStorageValue = UserRaycastLocalStorageValue>(key: string): Promise<T | undefined> => compatibility.storage ? await compatibility.storage.getItem(key) as T | undefined : unsupported('LocalStorage.getItem'),
  setItem: async (key: string, value: UserRaycastLocalStorageValue): Promise<void> => {
    const store = compatibility.storage ?? unsupported('LocalStorage.setItem')
    if (store.typed === true) return store.setItem(key, value)
    if (typeof value !== 'string') return unsupported('LocalStorage.setItem typed values')
    return store.setItem(key, value)
  },
  removeItem: async (key: string): Promise<void> => compatibility.storage ? compatibility.storage.removeItem(key) : unsupported('LocalStorage.removeItem'),
  clear: async (): Promise<void> => compatibility.storage ? compatibility.storage.clear() : unsupported('LocalStorage.clear'),
}
export const allLocalStorageItems = LocalStorage.allItems, getLocalStorageItem = LocalStorage.getItem, setLocalStorageItem = LocalStorage.setItem
export const removeLocalStorageItem = LocalStorage.removeItem, clearLocalStorage = LocalStorage.clear
async function readClipboard(request: UserRaycastClipboardRequest, options?: { offset?: number }): Promise<UserRaycastClipboardContent | string | null> {
  validateUserRaycastClipboardOptions(options)
  const provider = clipboardRead, owner = compatibilityOwner
  if (!provider) throw new Error('Clipboard read is unavailable')
  const current = (): void => { if (owner !== compatibilityOwner) throw new Error('Clipboard read is no longer current') }
  let value: unknown
  try { value = await provider(Object.freeze(request)) } catch (error) { current(); throw error }
  current()
  const result = snapshotUserRaycastClipboard(request, value)
  current()
  if (result === undefined) throw new Error('Clipboard read returned invalid or oversized results')
  return result
}
async function writeClipboard(clipboard: UserRaycastClipboardWrite): Promise<void> {
  const owner = compatibilityOwner, native = compatibility.native
  const current = (): void => { if (owner !== compatibilityOwner) throw Error('Clipboard write is no longer current') }
  try {
    const result = await native(Object.freeze({ kind: 'clipboard', clipboard }))
    current()
    if (result !== undefined) throw Error('Clipboard write was not accepted')
  } catch (error) { current(); throw error }
}
export const Clipboard = {
  copy: async (value: string | number | { text: string } | { html: string; text?: string } | { file: PathLike }, options?: { concealed?: boolean; transient?: boolean }) => {
    if (typeof value === 'string' && options === undefined) return compatibility.native({ kind: 'copy', text: value })
    await writeClipboard(copyUserRaycastClipboardContent(value, options))
  },
  clear: async function (): Promise<void> {
    if (arguments.length) throw Error('Clipboard.clear accepts no arguments')
    await writeClipboard(Object.freeze({ kind: 'clear' }))
  },
  paste: async (_value: string) => unsupported('Clipboard.paste'),
  read: async (options?: { offset?: number }): Promise<UserRaycastClipboardContent> => await readClipboard({ kind: 'content' }, options) as UserRaycastClipboardContent,
  readText: async (options?: { offset?: number }): Promise<string | undefined> => (await readClipboard({ kind: 'text' }, options) as string | null) ?? undefined,
}
export const copyTextToClipboard = Clipboard.copy, clearClipboard = Clipboard.clear
export async function openExtensionPreferences(): Promise<void> {
  if (arguments.length) throw Error('openExtensionPreferences accepts no arguments')
  const provider = preferenceOpener, owner = compatibilityOwner
  if (!provider) return unsupported('openExtensionPreferences')
  try { await provider() }
  catch (error) { if (owner !== compatibilityOwner) throw Error('Extension preferences are no longer current'); throw error }
  if (owner !== compatibilityOwner) throw Error('Extension preferences are no longer current')
}
let preferences: Record<string, unknown> | undefined
export function getPreferenceValues<T>(): T {
  preferences ??= (() => { try { const parsed: unknown = JSON.parse(process.env.TRUSTED_RAYCAST_PREFERENCES ?? '{}'); return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {} } catch { return {} } })()
  if (process.env.TOCKTEAM_USER_RAYCAST_ID !== undefined) return { ...preferences } as T
  const defaults = process.env.TRUSTED_RAYCAST_EXTENSION_ID === 'kaomoji-search'
    ? { displayMode: 'list', primaryAction: 'paste-to-active-app' }
    : { langFrom: 'auto', lang1: 'en', lang2: 'en', autoInput: true, defaultAction: 'copy', prioritizeCrossLanguage: false, proxy: '' }
  return { ...defaults, ...preferences } as T
}
export async function savePreferenceValues(next: Readonly<Record<string, boolean | string>>): Promise<void> {
  await compatibility.native({ kind: 'savePreferences', preferences: next })
  preferences = { ...next }
}
export async function getSelectedText(): Promise<string> {
  // The source handles optional auto-input failures and keeps manual input available.
  return compatibility.selection()
}
export async function launchCommand(options: UserRaycastCommandLaunchOptions): Promise<void> {
  const provider = commandLauncher, owner = compatibilityOwner, request = snapshotUserRaycastCommandLaunch(options, true)
  if (owner !== compatibilityOwner) throw new Error('Command launch is no longer current')
  if (!provider) return unsupported('launchCommand')
  try { await provider(request) }
  catch (error) { if (owner !== compatibilityOwner) throw new Error('Command launch is no longer current'); throw error }
  if (owner !== compatibilityOwner) throw new Error('Command launch is no longer current')
}
export async function updateCommandMetadata(metadata: { subtitle?: string | null }): Promise<void> {
  const provider = commandMetadata, owner = compatibilityOwner, request = snapshotUserRaycastCommandMetadata(metadata)
  if (!request) throw new Error('Invalid command metadata')
  if (owner !== compatibilityOwner) throw new Error('Command metadata is no longer current')
  if (!provider) return unsupported('updateCommandMetadata')
  if (!Object.hasOwn(request, 'subtitle')) return
  try { await provider(request) }
  catch (error) { if (owner !== compatibilityOwner) throw new Error('Command metadata is no longer current'); throw error }
  if (owner !== compatibilityOwner) throw new Error('Command metadata is no longer current')
}
export async function closeMainWindow(options?: UserRaycastHudInput): Promise<void> {
  if (arguments.length > 1) throw Error('closeMainWindow accepts at most one argument')
  const provider = windowCloser, owner = compatibilityOwner
  let request: UserRaycastHudOptions
  try { request = snapshotUserRaycastHudOptions(options) } catch { throw Error('Invalid closeMainWindow options') }
  if (owner !== compatibilityOwner) throw Error('Window close owner is no longer current')
  if (!provider) return unsupported('closeMainWindow')
  try { await provider(request) }
  catch (error) { if (owner !== compatibilityOwner) throw Error('Window close owner is no longer current'); throw error }
  if (owner !== compatibilityOwner) throw Error('Window close owner is no longer current')
}
export async function popToRoot(options?: { clearSearchBar?: boolean }): Promise<void> {
  const clear = navigationFlag(options, 'clearSearchBar')
  if (!navigationRenderer || clear && !compatibility?.clearSearchBar) return unsupported('popToRoot')
  const failures: unknown[] = [], keys = [...navigationKeys].reverse()
  for (const key of keys) try { popNavigationView(key) } catch (error) { failures.push(error) }
  if (!keys.length) renderNavigationTop()
  if (failures.length) throw failures[0]
  if (clear) await clearSearchBar()
}
export async function showInFinder(path: PathLike): Promise<void> {
  if (process.env.TOCKTEAM_USER_RAYCAST_ID === undefined) return unsupported('showInFinder')
  if (Buffer.isBuffer(path) && path.byteLength > 4096) throw new Error('Finder requires a bounded UTF-8 filesystem path')
  const value = path instanceof URL ? fileURLToPath(path) : Buffer.isBuffer(path) ? path.toString('utf8') : path
  if (typeof value !== 'string' || !value || !value.isWellFormed() || value.includes('\0') || Buffer.byteLength(value) > 4096
    || Buffer.isBuffer(path) && !Buffer.from(value).equals(path)) throw new Error('Finder requires a bounded UTF-8 filesystem path')
  const target = resolve(value)
  if (!isUserRaycastFilePath(target)) throw new Error('Finder requires a bounded absolute filesystem path')
  await compatibility.native({ kind: 'showInFinder', path: target })
}
function snapshotTrashPaths(path: PathLike | PathLike[]): PathLike | PathLike[] {
  const copy = (value: PathLike): PathLike => {
    if (Buffer.isBuffer(value) && value.byteLength > 4096) throw new Error('Trash requires bounded UTF-8 filesystem paths')
    return value instanceof URL ? new URL(value.href) : Buffer.isBuffer(value) ? Buffer.from(value) : value
  }
  if (!Array.isArray(path)) return copy(path)
  if (!path.length || path.length > 64 || Object.keys(path).length !== path.length || Object.hasOwn(path, 'toJSON')) throw new Error('Trash requires a bounded nonempty list of filesystem paths')
  return path.map(copy)
}
export async function trash(path: PathLike | PathLike[]): Promise<void> {
  if (process.env.TOCKTEAM_USER_RAYCAST_ID === undefined) return unsupported('trash')
  const inputs = Array.isArray(path) ? path : [path]
  if (!inputs.length || inputs.length > 64 || Object.keys(inputs).length !== inputs.length || Object.hasOwn(inputs, 'toJSON')) throw new Error('Trash requires a bounded nonempty list of filesystem paths')
  const targets = inputs.map(input => {
    if (Buffer.isBuffer(input) && input.byteLength > 4096) throw new Error('Trash requires bounded UTF-8 filesystem paths')
    const value = input instanceof URL ? fileURLToPath(input) : Buffer.isBuffer(input) ? input.toString('utf8') : input
    if (typeof value !== 'string' || !value || !value.isWellFormed() || value.includes('\0') || Buffer.byteLength(value) > 4096
      || Buffer.isBuffer(input) && !Buffer.from(value).equals(input)) throw new Error('Trash requires bounded UTF-8 filesystem paths')
    return resolve(value)
  })
  // One bounded request; canonical duplicates must not trash the same target twice.
  const paths = [...new Set(targets)]
  if (!isUserRaycastTrashPaths(paths)) throw new Error('Trash requires bounded absolute filesystem paths')
  await compatibility.native({ kind: 'trash', paths })
}
export interface Application { name: string; path: string; localizedName?: string; bundleId?: string; windowsAppId?: string }
function applicationLookupPath(path: PathLike): string {
  if (Buffer.isBuffer(path) && path.byteLength > 4096) throw new Error('Application lookup requires a bounded UTF-8 filesystem path')
  const href = path instanceof URL ? URL.prototype.toString.call(path) : undefined
  if (href !== undefined && href.length > 12306) throw new Error('Application lookup requires a bounded UTF-8 file URL')
  const value = href === undefined ? Buffer.isBuffer(path) ? Buffer.prototype.toString.call(path, 'utf8') : path : fileURLToPath(href)
  if (typeof value !== 'string' || !value || value.length > 4096 || !value.isWellFormed() || value.includes('\0') || Buffer.byteLength(value) > 4096
    || Buffer.isBuffer(path) && !Buffer.from(value).equals(path)) throw new Error('Application lookup requires a bounded UTF-8 filesystem path')
  const target = resolve(value)
  if (!isUserRaycastFilePath(target)) throw new Error('Application lookup requires a bounded absolute filesystem path')
  return target
}
async function readApplicationLookup<T>(request: UserRaycastApplicationLookup, project: (value: unknown) => T): Promise<T> {
  const provider = applicationLookup ?? unsupported('application lookup'), owner = compatibilityOwner
  const current = (): void => { if (owner !== compatibilityOwner) throw new Error('Application lookup is no longer current') }
  let value: unknown
  try { value = await provider(Object.freeze(request)) } catch (error) { current(); throw error }
  current()
  const result = project(value)
  current()
  return result
}
export async function getApplications(path?: PathLike): Promise<Application[]> {
  const request: UserRaycastApplicationLookup = path === undefined ? { kind: 'all' } : { kind: 'suitable', path: applicationLookupPath(path) }
  return readApplicationLookup(request, value => {
    const apps = snapshotUserRaycastApplications(value)
    if (!apps) throw new Error('Application lookup returned invalid or oversized results')
    return apps
  })
}
function applicationLookupResult(value: unknown, kind: 'default' | 'frontmost'): Application {
  if (value === undefined || value === null) throw new Error(`No ${kind} application was found`)
  const app = snapshotUserRaycastApplicationInfo(value)
  if (!app) throw new Error('Application lookup returned invalid or oversized metadata')
  return app
}
export async function getDefaultApplication(path: PathLike): Promise<Application> {
  return readApplicationLookup({ kind: 'default', path: applicationLookupPath(path) }, value => applicationLookupResult(value, 'default'))
}
export async function getFrontmostApplication(): Promise<Application> {
  return readApplicationLookup({ kind: 'frontmost' }, value => applicationLookupResult(value, 'frontmost'))
}
function applicationSelection(application: unknown): UserRaycastApplication {
  let value: unknown = application
  if (typeof application !== 'string') {
    if (!application || typeof application !== 'object' || Array.isArray(application)) throw new Error('Invalid explicit application')
    const app = application as Application
    if (typeof app.name !== 'string' || !isUserRaycastApplication({ kind: 'name', value: app.name }) || typeof app.path !== 'string' || !app.path.startsWith('/')) throw new Error('Invalid explicit application')
    value = app.path
  }
  if (typeof value !== 'string' || value.length > 4096 || !value.isWellFormed() || value.includes('\0') || Buffer.byteLength(value) > 4096) throw new Error('Invalid explicit application')
  const selection: UserRaycastApplication = value.startsWith('/') ? { kind: 'path', value: resolve(value) }
    : { kind: !/\.app$/i.test(value) && /^[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(value) ? 'bundleId' : 'name', value }
  if (!isUserRaycastApplication(selection)) throw new Error('Invalid explicit application')
  return Object.freeze(selection)
}
export async function open(target: string, application?: unknown): Promise<void> {
  if (process.env.TOCKTEAM_USER_RAYCAST_ID === undefined) return unsupported('open')
  const selected = application === undefined ? undefined : applicationSelection(application)
  if (typeof target !== 'string' || !target || target.length > 4096 || !target.isWellFormed() || target.includes('\0') || Buffer.byteLength(target) > 4096) throw new Error('Only bounded HTTP(S) browser or local filesystem targets are supported')
  if (isUserRaycastWebUrl(target)) return compatibility.native(selected ? { kind: 'openApplication', target: new URL(target).href, application: selected } : { kind: 'openWeb', url: new URL(target).href })
  // An invalid or unsupported URI never falls back to a relative filesystem path.
  if (/^\s*[a-z][a-z\d+.-]*:/i.test(target) && !/^file:/i.test(target)) throw new Error('Only bounded HTTP(S) browser or local filesystem targets are supported')
  let value: string = target
  if (/^file:/i.test(target)) {
    try { value = fileURLToPath(target) } catch { throw new Error('Invalid local file URL') }
  }
  const path = resolve(value)
  if (!isUserRaycastFilePath(path)) throw new Error('File opening requires a bounded absolute filesystem path')
  await compatibility.native(selected ? { kind: 'openApplication', target: path, application: selected } : { kind: 'openFile', path })
}
