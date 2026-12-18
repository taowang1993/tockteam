import type { SavedMenuDirectoryWalk } from './user-raycast-owned-directory.ts'
import { createUserRaycastCommandState, readUserRaycastCommandState } from './user-raycast-command-state.ts'
import { snapshotUserRaycastCommandLaunch, type UserRaycastLaunchProps } from './user-raycast-launch.ts'
import { userRaycastMenuButton, type UserRaycastMenuButton } from './user-raycast-menu.ts'
import { USER_RAYCAST_ITEM_ICON_FIELDS } from './user-raycast-item-icon.ts'

export type UserRaycastMenuRefresh = Readonly<{ lastRun: number; failures: number; lastError?: string }>
export type UserRaycastSavedMenu = Readonly<{ command: string; digest: string; launch: UserRaycastLaunchProps; button?: UserRaycastMenuButton; refresh?: UserRaycastMenuRefresh }>
const invalid = (): never => { throw new Error('Saved menu state is invalid or exceeds its bound') }
function record(value: unknown, allowed: readonly string[], required: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return invalid()
  const keys = Reflect.ownKeys(value)
  if (keys.length > allowed.length || required.some(key => !Object.hasOwn(value, key))) return invalid()
  return Object.fromEntries(keys.map(key => {
    const property = Object.getOwnPropertyDescriptor(value, key)!
    if (typeof key !== 'string' || !allowed.includes(key) || !property.enumerable || !Object.hasOwn(property, 'value')) return invalid()
    return [key, property.value]
  }))
}
function snapshot(value: unknown): UserRaycastSavedMenu {
  const entry = record(value, ['command', 'digest', 'launch', 'button', 'refresh'], ['command', 'digest', 'launch'])
  if (typeof entry.digest !== 'string' || !/^[a-f0-9]{64}$/.test(entry.digest)) return invalid()
  const launch = record(entry.launch, ['launchType', 'arguments', 'launchContext', 'fallbackText'], ['launchType', 'arguments'])
  if (!launch.arguments || launch.launchContext === null || launch.fallbackText === null) return invalid()
  const request = snapshotUserRaycastCommandLaunch({ name: entry.command, type: launch.launchType, arguments: launch.arguments,
    ...(launch.launchContext === undefined ? {} : { context: launch.launchContext }), ...(launch.fallbackText === undefined ? {} : { fallbackText: launch.fallbackText }) })
  let button: UserRaycastMenuButton | undefined
  if (Object.hasOwn(entry, 'button')) {
    const props = record(entry.button, ['title', 'tooltip', 'icon', ...USER_RAYCAST_ITEM_ICON_FIELDS], ['title', 'tooltip', 'icon'])
    if (['title', 'tooltip', 'icon'].some(key => typeof props[key] !== 'string')) return invalid()
    button = userRaycastMenuButton({ type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props, children: [] }] }) ?? undefined
    if (!button) return invalid()
  }
  let refresh: UserRaycastMenuRefresh | undefined
  if (Object.hasOwn(entry, 'refresh')) {
    const props = record(entry.refresh, ['lastRun', 'failures', 'lastError'], ['lastRun', 'failures'])
    if (typeof props.lastRun !== 'number' || !Number.isSafeInteger(props.lastRun) || props.lastRun < 0 || props.lastRun > 8_640_000_000_000_000
      || typeof props.failures !== 'number' || !Number.isInteger(props.failures) || props.failures < 0 || props.failures > 16
      || Object.hasOwn(props, 'lastError') && (typeof props.lastError !== 'string' || !props.lastError || !props.lastError.isWellFormed() || Buffer.byteLength(props.lastError) > 512 || props.failures === 0)) return invalid()
    refresh = Object.freeze({ lastRun: props.lastRun, failures: props.failures, ...(props.lastError === undefined ? {} : { lastError: props.lastError as string }) })
  }
  return Object.freeze({ command: request.name, digest: entry.digest,
    launch: Object.freeze({ launchType: request.type, arguments: request.arguments!, ...(request.context === undefined ? {} : { launchContext: request.context }), ...(request.fallbackText === undefined ? {} : { fallbackText: request.fallbackText }) }),
    ...(button === undefined ? {} : { button }), ...(refresh === undefined ? {} : { refresh }) })
}

/** Host-owned derived command state; never SDK LocalStorage, Cache or an execution receipt. */
export function createUserRaycastMenuState(path: string, extensionId: string) {
  return createUserRaycastCommandState(path, extensionId, snapshot, 'menu')
}

export function readUserRaycastMenuState(path: string, extensionId: string, walk?: SavedMenuDirectoryWalk): readonly UserRaycastSavedMenu[] {
  return readUserRaycastCommandState(path, extensionId, snapshot, 'menu', walk)
}
