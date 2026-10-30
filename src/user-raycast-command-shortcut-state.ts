import type { UserRaycastStatus } from './user-raycast-contract.ts'
import type { LauncherCommandShortcutRegistration } from './launcher-command-shortcut-registrations.ts'
import { snapshotUserRaycastCommandShortcutSettings, type UserRaycastCommandShortcutSetting } from './user-raycast-command-shortcut-contract.ts'

/** Add current Host registration state after selection mutations have settled. */
export function projectUserRaycastCommandShortcutState(state: UserRaycastStatus, registrations: readonly LauncherCommandShortcutRegistration[]): UserRaycastStatus {
  if (!state.commandShortcuts) return state
  const byCommand = new Map(registrations.filter(row => row.installationId === state.selectedId).map(row => [row.command, row]))
  const commandShortcuts = snapshotUserRaycastCommandShortcutSettings(state.commandShortcuts.map(row => {
    const current = byCommand.get(row.command)
    const status: UserRaycastCommandShortcutSetting['status'] = !row.accelerator ? 'unassigned'
      : !state.enabled || !row.canAssign ? 'inactive'
      : current?.accelerator === row.accelerator ? current.status : 'unavailable'
    return { ...row, status }
  }))
  if (!commandShortcuts) throw Error('Command shortcut status is unavailable')
  return Object.freeze({ ...state, commandShortcuts })
}
