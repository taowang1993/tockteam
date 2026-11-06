export type UserRaycastFilePickerOptions = Readonly<{ canChooseFiles: boolean; canChooseDirectories: boolean; showHiddenFiles: boolean; allowMultipleSelection: boolean }>
export const userRaycastFileOptionKeys = Object.freeze(['canChooseFiles', 'canChooseDirectories', 'showHiddenFiles', 'allowMultipleSelection'] as const)

export function isUserRaycastFilePath(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('/') && value.length <= 4096 && value.isWellFormed() && !value.includes('\0')
    && new TextEncoder().encode(value).byteLength <= 4096
}

/** Private SDK values; selected paths never become inert field values. */
export function snapshotUserRaycastFilePaths(value: unknown): readonly string[] | undefined {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > 64 || Reflect.ownKeys(value).length !== value.length + 1) return
  const paths: string[] = []
  for (let index = 0; index < value.length; index++) {
    const entry = Object.getOwnPropertyDescriptor(value, index)
    if (!entry?.enumerable || !Object.hasOwn(entry, 'value') || !isUserRaycastFilePath(entry.value)) return
    paths.push(entry.value)
  }
  return new Set(paths).size === paths.length && new TextEncoder().encode(JSON.stringify(paths)).byteLength <= 16384 ? Object.freeze(paths) : undefined
}

export function snapshotUserRaycastFilePickerOptions(value: unknown): UserRaycastFilePickerOptions | undefined {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return
  const keys = Reflect.ownKeys(value)
  if (keys.some(key => typeof key !== 'string' || !userRaycastFileOptionKeys.includes(key as typeof userRaycastFileOptionKeys[number]))) return
  const options = { canChooseFiles: true, canChooseDirectories: false, showHiddenFiles: false, allowMultipleSelection: true }
  for (const key of keys as Array<typeof userRaycastFileOptionKeys[number]>) {
    const entry = Object.getOwnPropertyDescriptor(value, key)
    if (!entry?.enumerable || !Object.hasOwn(entry, 'value') || typeof entry.value !== 'boolean') return
    options[key] = entry.value
  }
  return Object.freeze(options)
}

export function isUserRaycastFileNames(value: unknown): value is string {
  if (typeof value !== 'string' || new TextEncoder().encode(value).byteLength > 16384) return false
  try {
    const names: unknown = JSON.parse(value)
    return Array.isArray(names) && names.length <= 64 && names.every(name => typeof name === 'string' && name.length > 0 && name.isWellFormed() && !/[\0/]/.test(name))
  } catch { return false }
}
