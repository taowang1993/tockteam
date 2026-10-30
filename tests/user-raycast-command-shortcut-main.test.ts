import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error First-party Main binding helper.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { projectUserRaycastCommandShortcutState } from '../src/user-raycast-command-shortcut-state.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'

test('a settings response projects native shortcut state after its busy selection has settled', async () => {
  const state: UserRaycastStatus = { installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false, selectedId: 'legacy',
    commandShortcuts: [{ command: 'run', title: 'Run', accelerator: 'Command+Alt+R', canAssign: true }] }
  let settled = false
  const context = { launcherOwnerGeneration: 1,
    userRaycastSelection: { updateCommandAlias: async () => { settled = true; return state } },
    presentCommandShortcuts: (value: UserRaycastStatus) => { assert.equal(settled, true); return projectUserRaycastCommandShortcutState(value, [
      { installationId: 'legacy', command: 'run', accelerator: 'Command+Alt+R', status: 'registered' },
    ]) } }
  const callback = runInNewContext(ts.transpileModule(`(${rootSearchMainBindings('shortcut-alias-update')})`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText, context)
  assert.equal((await callback({}, {}, () => true)).commandShortcuts[0].status, 'registered')
})
