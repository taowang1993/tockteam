import { isUserRaycastApplicationLookup, snapshotUserRaycastSelection } from './user-raycast-contract.ts'
import { isUserRaycastPreferenceValue, userRaycastPreferenceDefinitions, type UserRaycastPreferenceDefinition, type UserRaycastPreferenceValue } from './user-raycast-preferences.ts'
import type { UserRaycastInstall } from './user-raycast-install.ts'

export const USER_RAYCAST_PREFERENCE_IPC = Object.freeze({ get: 'user-raycast:preferences-get', update: 'user-raycast:preferences-update', pick: 'user-raycast:preferences-pick',
  view: 'user-raycast:preferences-view', applied: 'user-raycast:preferences-applied', dismiss: 'user-raycast:preferences-dismiss' })
export type UserRaycastPreferenceRequest = Readonly<{ id: string; digest: string; command: string }>
export type UserRaycastPreferenceUpdate = Readonly<UserRaycastPreferenceRequest & { revision: string | null; patch: Readonly<Record<string, UserRaycastPreferenceValue | null>> }>
export type UserRaycastPreferencePick = Readonly<UserRaycastPreferenceRequest & { revision: string | null; name: string }>
export type UserRaycastPreferencePicked = Readonly<UserRaycastPreferencePick & { path: string | null }>
export type UserRaycastPreferencePresentation = Readonly<UserRaycastPreferenceRequest & { type: 'open'; editorId: string; title: string }>
export type UserRaycastPreferencePresented = Readonly<{ editorId: string; applied: boolean }>
export type UserRaycastPreferenceDismiss = Readonly<{ editorId: string }>
export type UserRaycastPreferenceViewEvent = UserRaycastPreferencePresentation | Readonly<UserRaycastPreferenceDismiss & { type: 'close' }>
export type UserRaycastPreferenceView = Readonly<UserRaycastPreferenceRequest & {
  revision: string | null; definitions: readonly UserRaycastPreferenceDefinition[]; values: Readonly<Record<string, UserRaycastPreferenceValue>>
  passwords: readonly string[]; missingRequired: readonly string[]; invalidSaved: readonly string[]
}>
const invalid = (): never => { throw Error('Invalid extension preference request or result') }
const record = (value: unknown, allowed?: readonly string[]): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
  && [Object.prototype, null].includes(Object.getPrototypeOf(value)) && Reflect.ownKeys(value).every(key => {
    const field = Object.getOwnPropertyDescriptor(value, key)
    return typeof key === 'string' && (!allowed || allowed.includes(key)) && field?.enumerable && Object.hasOwn(field, 'value')
  })
const command = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(value)
const revision = (value: unknown): value is string | null => value === null || typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const array = (value: unknown): unknown[] => {
  if (!Array.isArray(value) || value.length > 128 || Reflect.ownKeys(value).length !== value.length + 1) return invalid()
  return Array.from({ length: value.length }, (_, index) => {
    const field = Object.getOwnPropertyDescriptor(value, String(index))
    if (!field?.enumerable || !Object.hasOwn(field, 'value')) return invalid()
    return field.value
  })
}
/** A child can request only its own preferences; the Host supplies every target identity. */
export function isUserRaycastPreferenceOpenRequest(value: unknown): value is Record<string, never> {
  return record(value) && Object.keys(value).length === 0
}
function identity(value: Record<string, unknown>): UserRaycastPreferenceRequest {
  const selection = snapshotUserRaycastSelection({ id: value.id, digest: value.digest })
  if (!selection || !command(value.command)) return invalid()
  return Object.freeze({ ...selection, command: value.command })
}
export function snapshotUserRaycastPreferenceRequest(value: unknown): UserRaycastPreferenceRequest {
  if (!record(value, ['id', 'digest', 'command']) || Object.keys(value).length !== 3) return invalid()
  return identity(value)
}
export function snapshotUserRaycastPreferencePresented(value: unknown): UserRaycastPreferencePresented {
  if (!record(value, ['editorId', 'applied']) || Object.keys(value).length !== 2 || typeof value.editorId !== 'string'
    || !/^[a-f0-9]{32}$/.test(value.editorId) || typeof value.applied !== 'boolean') return invalid()
  return Object.freeze({ editorId: value.editorId, applied: value.applied })
}
export function snapshotUserRaycastPreferencePresentation(value: unknown): UserRaycastPreferencePresentation {
  if (!record(value, ['type', 'editorId', 'title', 'id', 'digest', 'command']) || Object.keys(value).length !== 6 || value.type !== 'open'
    || typeof value.title !== 'string' || !value.title || !value.title.isWellFormed() || /[\u0000-\u001f\u007f]/u.test(value.title)
    || new TextEncoder().encode(value.title).length > 8192) return invalid()
  const { editorId } = snapshotUserRaycastPreferencePresented({ editorId: value.editorId, applied: true })
  return Object.freeze({ ...identity(value), type: 'open', editorId, title: value.title })
}
export function snapshotUserRaycastPreferenceDismiss(value: unknown): UserRaycastPreferenceDismiss {
  if (!record(value, ['editorId']) || Object.keys(value).length !== 1 || typeof value.editorId !== 'string' || !/^[a-f0-9]{32}$/.test(value.editorId)) return invalid()
  return Object.freeze({ editorId: value.editorId })
}
export function snapshotUserRaycastPreferenceViewEvent(value: unknown): UserRaycastPreferenceViewEvent {
  if (!record(value)) return invalid()
  if (value.type === 'open') return snapshotUserRaycastPreferencePresentation(value)
  if (value.type !== 'close' || !record(value, ['type', 'editorId']) || Object.keys(value).length !== 2) return invalid()
  return Object.freeze({ type: 'close', ...snapshotUserRaycastPreferenceDismiss({ editorId: value.editorId }) })
}
function pick(value: Record<string, unknown>): UserRaycastPreferencePick {
  if (!revision(value.revision) || typeof value.name !== 'string' || !value.name || !value.name.isWellFormed()
    || new TextEncoder().encode(value.name).length > 128 || /[\u0000-\u001f\u007f]/u.test(value.name)) return invalid()
  return Object.freeze({ ...identity(value), revision: value.revision, name: value.name })
}
export function snapshotUserRaycastPreferencePick(value: unknown): UserRaycastPreferencePick {
  if (!record(value, ['id', 'digest', 'command', 'revision', 'name']) || Object.keys(value).length !== 5) return invalid()
  return pick(value)
}
export function snapshotUserRaycastPreferencePicked(value: unknown): UserRaycastPreferencePicked {
  if (!record(value, ['id', 'digest', 'command', 'revision', 'name', 'path']) || Object.keys(value).length !== 6
    || value.path !== null && (typeof value.path !== 'string' || /[\u0000-\u001f\u007f]/u.test(value.path) || !isUserRaycastApplicationLookup({ kind: 'suitable', path: value.path }))) return invalid()
  return Object.freeze({ ...pick(value), path: value.path as string | null })
}
export function snapshotUserRaycastPreferenceUpdate(value: unknown): UserRaycastPreferenceUpdate {
  if (!record(value, ['id', 'digest', 'command', 'revision', 'patch']) || Object.keys(value).length !== 5 || !revision(value.revision)
    || !record(value.patch) || Object.keys(value.patch).length > 128) return invalid()
  const entries = Object.entries(value.patch)
  if (entries.some(([name, entry]) => !name || !name.isWellFormed() || new TextEncoder().encode(name).length > 128 || /[\u0000-\u001f\u007f]/u.test(name) || entry !== null && !isUserRaycastPreferenceValue(entry))) return invalid()
  const patch = Object.freeze(Object.fromEntries(entries)) as Readonly<Record<string, UserRaycastPreferenceValue | null>>
  if (new TextEncoder().encode(JSON.stringify(patch)).length > 16384) return invalid()
  return Object.freeze({ ...identity(value), revision: value.revision, patch })
}

/** Copy the redacted wire shape at both ends. Password values and password defaults are forbidden. */
export function snapshotUserRaycastPreferenceView(value: unknown): UserRaycastPreferenceView {
  const keys = ['id', 'digest', 'command', 'revision', 'definitions', 'values', 'passwords', 'missingRequired', 'invalidSaved']
  if (!record(value, keys) || Object.keys(value).length !== keys.length || !revision(value.revision)
    || !Array.isArray(value.definitions) || value.definitions.length > 128 || !record(value.values) || Object.keys(value.values).length > 128) return invalid()
  const target = identity(value)
  const raw = array(value.definitions).map(entry => {
    if (!record(entry, ['name', 'kind', 'required', 'options', 'defaultValue', 'title', 'label', 'description', 'placeholder'])
      || !['name', 'kind', 'required', 'options'].every(key => Object.hasOwn(entry, key)) || typeof entry.required !== 'boolean'
      || !['textfield', 'password', 'checkbox', 'dropdown', 'appPicker', 'file', 'directory'].includes(entry.kind as string)
      || entry.kind === 'password' && Object.hasOwn(entry, 'defaultValue') || Object.hasOwn(entry, 'defaultValue') && !isUserRaycastPreferenceValue(entry.defaultValue)) return invalid()
    const options = array(entry.options)
    for (const option of options) if (!record(option, ['title', 'value']) || Object.keys(option).length !== 2) return invalid()
    const { kind, options: _options, defaultValue, ...metadata } = entry
    return { ...metadata, type: kind, data: options, ...(Object.hasOwn(entry, 'defaultValue') ? { default: defaultValue } : {}) }
  })
  const definitions = userRaycastPreferenceDefinitions({ preferences: raw, commands: [{ name: target.command }] }, target.command)
  if (definitions.length !== raw.length) return invalid()
  const byName = new Map(definitions.map(definition => [definition.name, definition]))
  const values = Object.freeze(Object.fromEntries(Object.entries(value.values).map(([name, entry]) => {
    const definition = byName.get(name)
    if (!definition || definition.kind === 'password' || !isUserRaycastPreferenceValue(entry)) return invalid()
    return [name, entry]
  })))
  if (new TextEncoder().encode(JSON.stringify(values)).length > 16384) return invalid()
  const names = (input: unknown, passwordOnly = false): readonly string[] => {
    const values = array(input)
    if (values.some(name => typeof name !== 'string' || !byName.has(name) || passwordOnly && byName.get(name)!.kind !== 'password') || new Set(values).size !== values.length) return invalid()
    return Object.freeze(values) as readonly string[]
  }
  const result = Object.freeze({ ...target, revision: value.revision, definitions, values, passwords: names(value.passwords, true), missingRequired: names(value.missingRequired), invalidSaved: names(value.invalidSaved) })
  if (new TextEncoder().encode(JSON.stringify(result)).length > 192 * 1024) return invalid()
  return result
}

export function redactUserRaycastPreferences(id: string, source: ReturnType<UserRaycastInstall['preferences']>): UserRaycastPreferenceView {
  const passwords = new Set(source.definitions.filter(definition => definition.kind === 'password').map(definition => definition.name))
  const definitions = source.definitions.map(definition => {
    const { defaultValue, ...metadata } = definition
    return passwords.has(definition.name) ? metadata : definition
  })
  return snapshotUserRaycastPreferenceView({ id, digest: source.digest, command: source.command, revision: source.revision, definitions,
    values: Object.fromEntries(Object.entries(source.values).filter(([name]) => !passwords.has(name))),
    passwords: [...passwords].filter(name => Object.hasOwn(source.values, name) && source.values[name] !== ''), missingRequired: source.missingRequired, invalidSaved: source.invalidSaved })
}
