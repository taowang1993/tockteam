import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
import { resolveLauncherProofMode, LAUNCHER_INSTALLED_FIRST_USE_FLAG } from '../src/launcher-proof-mode.ts'
// @ts-expect-error Existing exact production Main binding extractor; no Electron launch.
import { argumentMainBindings } from '../scripts/user-raycast-argument-proof.mjs'

function fixture(inactive = true) {
  const parsed = ts.createSourceFile('owner.ts', `const owner=${argumentMainBindings({ commandOwner: true }).owner}`, ts.ScriptTarget.ES2024, true)
  const declaration = (parsed.statements[0] as ts.VariableStatement).declarationList.declarations[0]!
  const options = (declaration.initializer as ts.NewExpression).arguments![0] as ts.ObjectLiteralExpression
  const mode = resolveLauncherProofMode({ isPackaged: true, argv: [LAUNCHER_INSTALLED_FIRST_USE_FLAG], packagedSmokeEnabled: true,
    inactiveRequested: true, denyEffectsRequested: true, ipcConnected: true, nonce: 'a'.repeat(64) })
  let shown = 0, preferencePublications = 0, modalCalls = 0, current = true
  const window = { isDestroyed: () => false, webContents: { id: 11, isDestroyed: () => false } }
  const context: Record<string, any> = {
    quitting: false, userRaycastSourceBusy: false, trustedRaycastDenyEffectsProofEnabled: true,
    launcherProofMode: mode, launcherInactiveVisualProofEnabled: inactive,
    userRaycastSelection: { busy: false, preferencesOpen: false, openPreferences: async () => { preferencePublications++ } },
    launcherWindowRegistry: { roleOf: () => 'launcher' }, BrowserWindow: { getAllWindows: () => [window] },
    launcherController: { show: async (live: () => boolean, options: unknown) => { assert.equal(live(), true); assert.deepEqual({ ...options as object }, { focusSearch: false }); shown++ } },
    dialog: { showMessageBox: () => { modalCalls++; throw Error('Native dialog prohibited') } },
  }
  const method = (name: string): any => {
    const property = options.properties.find(p => ts.isPropertyAssignment(p) && p.name.getText(parsed) === name) as ts.PropertyAssignment
    assert.ok(property, name)
    return runInNewContext(ts.transpileModule(`(${property.initializer.getText(parsed)})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context)
  }
  return { context, method, live: () => current, retire: () => { current = false }, shown: () => shown, preferences: () => preferencePublications, modals: () => modalCalls }
}

test('authenticated inactive package checks may show only their owned palette with native effects still denied', async () => {
  const f = fixture(), signal = new AbortController().signal
  const owner = await f.method('foregroundOwner')({ webContentsId: 11 }, f.live, signal)
  assert.equal(owner.webContentsId, 11); assert.equal(Object.isFrozen(owner), true); assert.equal(f.shown(), 1)
  assert.equal(f.context.trustedRaycastDenyEffectsProofEnabled, true)
  await assert.rejects(f.method('openPreferences')({ webContentsId: 11 }, {}, {}, f.live, signal), /unavailable|current/)
  assert.equal(await f.method('approveLaunch')({ webContentsId: 11 }, {}, f.live, signal), false)
  assert.equal(f.preferences(), 0); assert.equal(f.modals(), 0)
})

test('native-denied active or unauthenticated modes cannot show a palette through this provider', async () => {
  for (const [installedFirstUse, inactive] of [[false, false], [false, true], [true, false]]) {
    const f = fixture(inactive)
    f.context.launcherProofMode = Object.freeze({ installedFirstUse, inactive })
    await assert.rejects(f.method('foregroundOwner')({ webContentsId: 11 }, f.live, new AbortController().signal), /unavailable|current/)
    assert.equal(f.shown(), 0)
  }
})

test('inactive proof allowance keeps source cancellation and selection-busy checks before window presentation', async () => {
  for (const reason of ['retired', 'aborted', 'selection-busy', 'preferences-open', 'source-busy']) {
    const f = fixture(), controller = new AbortController()
    if (reason === 'retired') f.retire()
    if (reason === 'aborted') controller.abort()
    if (reason === 'selection-busy') f.context.userRaycastSelection.busy = true
    if (reason === 'preferences-open') f.context.userRaycastSelection.preferencesOpen = true
    if (reason === 'source-busy') f.context.userRaycastSourceBusy = true
    await assert.rejects(f.method('foregroundOwner')({ webContentsId: 11 }, f.live, controller.signal), /unavailable|current/)
    assert.equal(f.shown(), 0, reason)
  }
})
