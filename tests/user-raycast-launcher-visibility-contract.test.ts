import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING } from '../src/launcher-installed-command-visibility.ts'
import {
  snapshotUserRaycastLauncherVisibilityUpdate,
  USER_RAYCAST_LAUNCHER_VISIBILITY_IPC,
} from '../src/user-raycast-launcher-visibility-contract.ts'

test('launcher visibility contract exposes the inert global setting and snapshots booleans', () => {
  assert.equal(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, 'searchEngine.showInstalledCommands')
  assert.equal(USER_RAYCAST_LAUNCHER_VISIBILITY_IPC, 'user-raycast:launcher-visibility')
  for (const visible of [true, false]) {
    const source = { visible, previousVisible: !visible }
    const snapshot = snapshotUserRaycastLauncherVisibilityUpdate(source)
    assert.deepEqual(snapshot, source)
    assert.ok(Object.isFrozen(snapshot))
    source.visible = !visible
    assert.equal(snapshot?.visible, visible, 'snapshot is detached from caller mutation')
  }
  const nullPrototype = Object.assign(Object.create(null) as Record<string, unknown>, { visible: true, previousVisible: false })
  assert.deepEqual(snapshotUserRaycastLauncherVisibilityUpdate(nullPrototype), { visible: true, previousVisible: false })
})

test('launcher visibility snapshot rejects missing, extra, and non-boolean fields', () => {
  for (const value of [
    {}, { visible: true }, { previousVisible: false }, { visible: true, previousVisible: false, id: 'legacy' },
    { visible: 1, previousVisible: false }, { visible: true, previousVisible: 0 },
    { visible: true, previousVisible: false, [Symbol('extra')]: true }, [], null, 'true',
  ]) assert.equal(snapshotUserRaycastLauncherVisibilityUpdate(value), undefined)

  const nonenumerable = { visible: true, previousVisible: false }
  Object.defineProperty(nonenumerable, 'visible', { value: true, enumerable: false })
  assert.equal(snapshotUserRaycastLauncherVisibilityUpdate(nonenumerable), undefined)
})

test('launcher visibility snapshot rejects accessors without executing them', () => {
  let getterCalls = 0
  const accessor = { visible: true, previousVisible: false }
  Object.defineProperty(accessor, 'visible', { enumerable: true, get() { getterCalls++; return true } })
  assert.equal(snapshotUserRaycastLauncherVisibilityUpdate(accessor), undefined)
  assert.equal(getterCalls, 0)
})

test('launcher visibility snapshot contains hostile proxy errors', () => {
  const hostileKeys = new Proxy({}, { ownKeys() { throw new Error('private trap detail') } })
  const hostilePrototype = new Proxy({}, { getPrototypeOf() { throw new Error('private trap detail') } })
  assert.equal(snapshotUserRaycastLauncherVisibilityUpdate(hostileKeys), undefined)
  assert.equal(snapshotUserRaycastLauncherVisibilityUpdate(hostilePrototype), undefined)
})
