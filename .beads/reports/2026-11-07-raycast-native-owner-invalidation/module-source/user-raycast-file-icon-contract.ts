import { isUserRaycastFilePath } from './user-raycast-files.ts'

export const USER_RAYCAST_FILE_ICON_PIXELS = 64
export const USER_RAYCAST_FILE_ICON_BYTES = 32768

/** Private native input; retain the exact admitted spelling without resolving user paths. */
export function isUserRaycastFileIconPath(value: unknown): value is string {
  return isUserRaycastFilePath(value) && (value === '/' || value.slice(1).split('/').every(part => part !== '' && part !== '.' && part !== '..'))
}
