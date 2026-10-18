// This module is shared with the isolated preload. Keep it free of Host imports.
export const USER_RAYCAST_ALERT_CHOICE_CHANNEL = 'tocklauncher:user-raycast-alert-choice'
export type UserRaycastAlertChoice = Readonly<{ confirmed: boolean; remember: boolean }>

export function snapshotUserRaycastAlertChoice(value: unknown, rememberAllowed: boolean): UserRaycastAlertChoice {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw Error('Invalid confirmation answer')
  const keys = Reflect.ownKeys(value)
  if (keys.length !== 2 || !keys.includes('confirmed') || !keys.includes('remember')) throw Error('Invalid confirmation answer')
  const confirmed = Object.getOwnPropertyDescriptor(value, 'confirmed'), remember = Object.getOwnPropertyDescriptor(value, 'remember')
  if (!confirmed?.enumerable || !Object.hasOwn(confirmed, 'value') || typeof confirmed.value !== 'boolean'
    || !remember?.enumerable || !Object.hasOwn(remember, 'value') || typeof remember.value !== 'boolean' || remember.value && !rememberAllowed) throw Error('Invalid confirmation answer')
  return Object.freeze({ confirmed: confirmed.value, remember: remember.value })
}
