import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projectUserRaycastCommandShortcutState } from '../src/user-raycast-command-shortcut-state.ts'
import type { LauncherCommandShortcutRegistration } from '../src/launcher-command-shortcut-registrations.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'

test('shortcut display reports only the matching acquired binding and keeps metadata immutable', () => {
  const rows = [
    { command: 'ready', title: 'Ready', accelerator: 'Command+Alt+R', canAssign: true },
    { command: 'paused', title: 'Paused', accelerator: 'Command+Alt+P', canAssign: true },
    { command: 'unset', title: 'Unset', accelerator: '', canAssign: true },
    { command: 'orphan', title: 'Unavailable', accelerator: 'Command+Alt+O', canAssign: false },
    { command: 'changed', title: 'Changed', accelerator: 'Command+Alt+C', canAssign: true },
  ]
  const state: UserRaycastStatus = { installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false, selectedId: 'legacy', commandShortcuts: rows }
  const registrations: LauncherCommandShortcutRegistration[] = [
    { installationId: 'b'.repeat(64), command: 'ready', accelerator: 'Command+Alt+R', status: 'unavailable' },
    { installationId: 'legacy', command: 'ready', accelerator: 'Command+Alt+R', status: 'registered' },
    { installationId: 'legacy', command: 'paused', accelerator: 'Command+Alt+P', status: 'paused' },
    { installationId: 'legacy', command: 'orphan', accelerator: 'Command+Alt+O', status: 'registered' },
    { installationId: 'legacy', command: 'changed', accelerator: 'Command+Alt+X', status: 'registered' },
  ]
  const next = projectUserRaycastCommandShortcutState(state, registrations)
  assert.deepEqual(next.commandShortcuts?.map(row => row.status), ['registered', 'paused', 'unassigned', 'inactive', 'unavailable'])
  assert.ok(Object.isFrozen(next) && Object.isFrozen(next.commandShortcuts) && next.commandShortcuts?.every(Object.isFrozen))
  assert.ok(rows.every(row => !Object.hasOwn(row, 'status')))
  assert.deepEqual(projectUserRaycastCommandShortcutState({ ...state, enabled: false }, registrations).commandShortcuts?.map(row => row.status), ['inactive', 'inactive', 'unassigned', 'inactive', 'inactive'])
})
