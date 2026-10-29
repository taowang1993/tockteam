export type UserRaycastPreferenceValue = string | boolean | number
export type UserRaycastPreferenceKind = 'textfield' | 'password' | 'checkbox' | 'dropdown' | 'appPicker' | 'file' | 'directory'
export type UserRaycastPreferenceDefinition = Readonly<{
  name: string; kind: UserRaycastPreferenceKind; required: boolean; title?: string; label?: string; description?: string; placeholder?: string
  options: readonly Readonly<{ title: string; value: string }>[]; defaultValue?: UserRaycastPreferenceValue
}>
const kinds = new Set<UserRaycastPreferenceKind>(['textfield', 'password', 'checkbox', 'dropdown', 'appPicker', 'file', 'directory'])
const encoder = new TextEncoder()
const invalid = (): never => { throw Error('Extension preferences are invalid or exceed their bound') }
const text = (value: unknown, max = 4096): value is string => typeof value === 'string' && value.isWellFormed() && encoder.encode(value).length <= max
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
  && [Object.prototype, null].includes(Object.getPrototypeOf(value)) && Reflect.ownKeys(value).every(key => typeof key === 'string' && (() => {
    const property = Object.getOwnPropertyDescriptor(value, key)
    return property?.enumerable && Object.hasOwn(property, 'value')
  })())
export const isUserRaycastPreferenceValue = (value: unknown): value is UserRaycastPreferenceValue => text(value) || typeof value === 'boolean' || typeof value === 'number' && Number.isFinite(value)
function defaultValue(value: unknown, depth = 0): UserRaycastPreferenceValue | undefined {
  if (value === undefined || value === null) return
  if (isUserRaycastPreferenceValue(value)) return value
  if (record(value) && depth < 8) return defaultValue(Object.hasOwn(value, 'macOS') ? value.macOS : undefined, depth + 1)
  return invalid()
}

/** Declarative metadata only. Command declarations replace extension declarations with the same literal name. */
export function userRaycastPreferenceDefinitions(manifest: unknown, command: string): readonly UserRaycastPreferenceDefinition[] {
  if (!record(manifest) || !Array.isArray(manifest.commands)) return invalid()
  const selected = manifest.commands.find(value => record(value) && value.name === command)
  if (!record(selected)) return invalid()
  const definitions = new Map<string, UserRaycastPreferenceDefinition>()
  for (const source of [manifest.preferences, selected.preferences]) {
    if (source === undefined) continue
    if (!Array.isArray(source) || source.length > 128) return invalid()
    for (const entry of source) {
      if (!record(entry) || !text(entry.name, 128) || !entry.name || /[\u0000-\u001f\u007f]/u.test(entry.name)) return invalid()
      const kind = kinds.has(entry.type as UserRaycastPreferenceKind) ? entry.type as UserRaycastPreferenceKind : 'textfield'
      const labels: { title?: string; label?: string; description?: string; placeholder?: string } = {}
      for (const key of ['title', 'label', 'description', 'placeholder'] as const) {
        if (entry[key] !== undefined) {
          if (!text(entry[key])) return invalid()
          labels[key] = entry[key]
        }
      }
      const options: Array<Readonly<{ title: string; value: string }>> = []
      if (entry.data !== undefined) {
        if (!Array.isArray(entry.data) || entry.data.length > 256) return invalid()
        for (const option of entry.data) {
          if (!record(option) || !text(option.value, 512) || option.title !== undefined && !text(option.title, 512)) return invalid()
          options.push(Object.freeze({ title: option.title === undefined ? option.value : option.title as string, value: option.value }))
        }
      }
      const initial = defaultValue(entry.default)
      definitions.set(entry.name, Object.freeze({ name: entry.name, kind, required: entry.required === true, ...labels, options: Object.freeze(options), ...(initial === undefined ? {} : { defaultValue: initial }) }))
      if (definitions.size > 128) return invalid()
    }
  }
  const result = Object.freeze([...definitions.values()])
  if (encoder.encode(JSON.stringify(result)).length > 65536) return invalid()
  return result
}

/** App pickers remain unset until an application is selected; a nonempty value needs Host application resolution. */
export function userRaycastPreferenceValues(definitions: readonly UserRaycastPreferenceDefinition[], overrides: Readonly<Record<string, UserRaycastPreferenceValue>> = {}): Readonly<Record<string, UserRaycastPreferenceValue>> {
  if (!record(overrides) || Reflect.ownKeys(overrides).length > 256) return invalid()
  const entries = definitions.flatMap(definition => {
    const stored = Object.hasOwn(overrides, definition.name) ? overrides[definition.name] : undefined
    const value = Object.hasOwn(overrides, definition.name) && isUserRaycastPreferenceValue(stored) && allowedValue(definition, stored)
      ? stored : definition.defaultValue ?? (definition.kind === 'checkbox' ? false : '')
    if (!isUserRaycastPreferenceValue(value)) return invalid()
    return definition.kind === 'appPicker' && value === '' ? [] : [[definition.name, value] as const]
  })
  const values = Object.freeze(Object.fromEntries(entries))
  if (encoder.encode(JSON.stringify(values)).length > 16384) return invalid()
  return values
}

export function userRaycastInvalidPreferences(definitions: readonly UserRaycastPreferenceDefinition[], overrides: Readonly<Record<string, UserRaycastPreferenceValue>>): readonly string[] {
  return Object.freeze(definitions.filter(definition => Object.hasOwn(overrides, definition.name) && !allowedValue(definition, overrides[definition.name]!)).map(definition => definition.name))
}

function allowedValue(definition: UserRaycastPreferenceDefinition, value: UserRaycastPreferenceValue): boolean {
  if (definition.kind === 'checkbox') return typeof value === 'boolean'
  if (definition.kind === 'textfield') return typeof value !== 'boolean' || typeof definition.defaultValue === 'boolean'
  if (typeof value !== 'string') return false
  if (definition.kind === 'dropdown') return value === '' || definition.options.some(option => option.value === value)
  if (['file', 'directory', 'appPicker'].includes(definition.kind)) return value === '' || value.startsWith('/') && !/[\u0000-\u001f\u007f]/u.test(value)
  return true
}

/** A null edit removes one saved override. Unknown names cannot alter another command's settings. */
export function userRaycastPreferencePatch(definitions: readonly UserRaycastPreferenceDefinition[], patch: unknown): Readonly<Record<string, UserRaycastPreferenceValue | null>> {
  if (!record(patch) || Reflect.ownKeys(patch).length > 128) return invalid()
  const byName = new Map(definitions.map(definition => [definition.name, definition]))
  const entries = Object.entries(patch).map(([name, value]) => {
    const definition = byName.get(name)
    if (!definition || value !== null && (!isUserRaycastPreferenceValue(value) || !allowedValue(definition, value))) return invalid()
    return [name, value] as const
  })
  const result = Object.freeze(Object.fromEntries(entries))
  if (encoder.encode(JSON.stringify(result)).length > 16384) return invalid()
  return result
}
