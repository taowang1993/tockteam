import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import ts from 'typescript'
import * as proofModes from '../src/launcher-proof-mode.ts'
import type { UserRaycastCandidate } from '../src/user-raycast-install.ts'
import type { UserRaycastHudPresenter } from '../src/user-raycast-hud-contract.ts'
import type { UserRaycastHudOwner } from '../src/user-raycast-desktop-hud.ts'

const flag = '--tockteam-launcher-owned-hud-proof'
const fixture = { extensionId: 'owned-hud-proof', command: 'show',
  digest: '5856676035a41b8d5e7b32cbe20527bf96e1f6ff392a84f0809419550e64dd7b', title: 'Owned HUD Fixture' }
const userDataDir = '/private/tmp/raycast-packaged-desktop.noindex-Hud1/user-data'
const base = { isPackaged: true, packagedSmokeEnabled: true, inactiveRequested: true,
  denyEffectsRequested: true, ipcConnected: true, nonce: 'a'.repeat(64), explicitUserDataDir: true, userDataDir,
  argv: ['electron', proofModes.LAUNCHER_INSTALLED_FIRST_USE_FLAG, '--user-data-dir=' + userDataDir, flag] }

test('the owned HUD mode requires its dedicated authenticated inactive profile', () => {
  const resolved = proofModes.resolveLauncherProofMode(base)
  assert.deepEqual(resolved.ownedHud, fixture)
  assert.ok(Object.isFrozen(resolved.ownedHud))
  assert.equal(resolved.installedFirstUse && resolved.inactive && !resolved.hidden, true)
  assert.equal(proofModes.resolveLauncherProofMode({ ...base, argv: base.argv.filter(value => value !== flag) }).ownedHud, undefined)
  for (const patch of [
    { argv: ['electron', flag] }, { explicitUserDataDir: false }, { userDataDir: '/private/tmp/ordinary-profile' },
    { isPackaged: false }, { packagedSmokeEnabled: false }, { inactiveRequested: false },
    { denyEffectsRequested: false }, { ipcConnected: false }, { nonce: undefined }, { nonce: 'invalid' }, { hiddenRequested: true },
  ]) assert.throws(() => proofModes.resolveLauncherProofMode({ ...base, ...patch }), /proof|Hidden/u)
  for (const extra of [flag, '--toggle', '/foreign-vault', '--user-data-dir', '--user-data-dir=' + userDataDir,
    '--user-data-dir=/private/tmp/ordinary-profile', proofModes.LAUNCHER_OWNED_PREFERENCES_PROOF_FLAG,
    proofModes.LAUNCHER_OWNED_FINDER_PRESENTATIONS_PROOF_FLAG, proofModes.LAUNCHER_OWNED_WINDOW_CLOSE_PROOF_FLAG,
    proofModes.LAUNCHER_COLD_COMMAND_LINK_PROOF_FLAG, proofModes.LAUNCHER_COLD_COMMAND_LINK_FIXTURE.url]) {
    assert.throws(() => proofModes.resolveLauncherProofMode({ ...base, argv: [...base.argv, extra] }), /proof|select one/u)
  }
})

const owner = Object.freeze({ webContentsId: 61 })
const candidate: UserRaycastCandidate = Object.freeze({ ...fixture, mode: 'no-view' })
const { mode: _candidateMode, ...viewCandidate } = candidate
const request: Parameters<UserRaycastHudPresenter>[1] = Object.freeze({ title: fixture.title,
  options: Object.freeze({ clearRootSearch: false, popToRootType: 'default' }),
  origin: Object.freeze({ extensionId: fixture.extensionId, sessionId: 'session-a', revision: 0, requestId: 'hud-1' }) })

const main = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
function evaluate<T>(expression: ts.Expression, context: Record<string, unknown>): T {
  const compiled = ts.transpileModule('exports.value = (' + expression.getText(main) + ')', {
    compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS },
  }).outputText
  const exports: { value?: T } = {}
  runInNewContext(compiled, Object.assign(context, { exports }))
  assert.ok(exports.value)
  return exports.value
}
function managerProperty(name: string): ts.Expression {
  let value: ts.Expression | undefined
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && node.expression.getText(main) === 'UserRaycastManager') {
      const options = node.arguments?.[0]
      if (options && ts.isObjectLiteralExpression(options)) for (const property of options.properties) {
        if (ts.isPropertyAssignment(property) && property.name.getText(main) === name) {
          assert.equal(value, undefined, 'Main must have one Manager provider binding')
          value = property.initializer
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(main)
  assert.ok(value, `Main must bind ${name} from its admitted command context`)
  return value
}
type HudFactory = (capturedOwner: typeof owner, mode: 'view' | 'no-view' | 'menu-bar', candidate: UserRaycastCandidate) => UserRaycastHudPresenter
function boundMain(patch: Record<string, unknown> = {}) {
  const calls: unknown[][] = []
  const context = { command: { mode: 'no-view', launchType: 'userInitiated' },
    launcherProofMode: { ownedHud: fixture }, trustedRaycastDenyEffectsProofEnabled: true,
    userRaycastSourceBusy: false, userRaycastSelection: { busy: false },
    isOwnedHudProofPresentation: proofModes.isOwnedHudProofPresentation,
    userRaycastHud: { present: async (...args: unknown[]) => { calls.push(args); return {} } }, ...patch }
  return { factory: evaluate<HudFactory>(managerProperty('presentHudForSession'), context), calls }
}

test('Main grants the inactive HUD route only to the exact admitted fixture and normalized request', async () => {
  for (const [actualCandidate, actualRequest, context, actualOwner, mode, allowed] of [
    [candidate, request, {}, owner, 'no-view', true],
    [{ ...candidate, digest: 'f'.repeat(64) }, request, {}, owner, 'no-view', false],
    [{ ...candidate, command: 'other' }, request, {}, owner, 'no-view', false],
    [{ ...candidate, extensionId: 'other' }, request, {}, owner, 'no-view', false],
    [viewCandidate, request, {}, owner, 'no-view', false],
    [candidate, { ...request, title: 'Other HUD' }, {}, owner, 'no-view', false],
    [candidate, { ...request, options: { ...request.options, clearRootSearch: true } }, {}, owner, 'no-view', false],
    [candidate, { ...request, options: { ...request.options, popToRootType: 'suspended' } }, {}, owner, 'no-view', false],
    [candidate, { ...request, origin: { ...request.origin, extensionId: 'other' } }, {}, owner, 'no-view', false],
    [candidate, request, { launcherProofMode: {} }, owner, 'no-view', false],
    [candidate, request, { command: { mode: 'no-view', launchType: 'background' } }, owner, 'no-view', false],
    [candidate, request, { command: { mode: 'view', launchType: 'userInitiated' } }, owner, 'no-view', false],
    [candidate, request, {}, { webContentsId: 62 }, 'no-view', false],
    [candidate, request, {}, owner, 'menu-bar', false],
  ] as const) {
    const f = boundMain(context)
    await f.factory(owner, mode, actualCandidate)(actualOwner, actualRequest, () => true, new AbortController().signal, async () => {})
    assert.equal(f.calls.length, 1)
    assert.equal(f.calls[0]![6], allowed)
  }
  const ordinary = boundMain({ trustedRaycastDenyEffectsProofEnabled: false })
  await ordinary.factory(owner, 'no-view', candidate)(owner, request, () => true, new AbortController().signal, async () => {})
  assert.equal(ordinary.calls[0]![6], false)
})

test('the captured owner and proof-source activity remain current through presentation', async () => {
  for (const [actualOwner, current, context] of [
    [{ webContentsId: 62 }, true, {}], [owner, false, {}],
    [owner, true, { userRaycastSourceBusy: true }], [owner, true, { userRaycastSelection: { busy: true } }],
  ] as const) {
    const f = boundMain(context)
    await f.factory(owner, 'no-view', candidate)(actualOwner, request, () => current, new AbortController().signal, async () => {})
    assert.equal((f.calls[0]![2] as () => boolean)(), false)
  }
})

test('Main owner capture keeps denial and captured frame checks around the owned HUD exception', () => {
  let initializer: ts.Expression | undefined
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && node.name.getText(main) === 'userRaycastHud') initializer = node.initializer
    ts.forEachChild(node, visit)
  }
  visit(main)
  assert.ok(initializer)
  const frame = {}, mode: { ownedHud?: typeof fixture } = { ownedHud: fixture }
  let role = 'launcher', visible = true, url = 'file:///owned/launcher.html'
  const contents = { id: owner.webContentsId, mainFrame: frame, isDestroyed: () => false, getURL: () => url }
  const window = { webContents: contents, isDestroyed: () => false, getBounds: () => ({ x: 10, y: 20, width: 800, height: 600 }), isVisible: () => visible }
  const area = { x: 0, y: 33, width: 1512, height: 949 }
  const context = { quitting: false, trustedRaycastDenyEffectsProofEnabled: true, launcherProofMode: mode,
    createUserRaycastDesktopHud: (value: unknown) => value, BrowserWindow: { getAllWindows: () => [window] },
    screen: { getDisplayMatching: () => ({ workArea: area }) }, launcherWindowRegistry: { roleOf: () => role },
    launcherController: { hide: () => { visible = false } } }
  const binding = evaluate<{ captureOwner(source: typeof owner, menu: boolean, inactive?: boolean): UserRaycastHudOwner }>(initializer, context)
  assert.throws(() => binding.captureOwner(owner, false), /HUD is unavailable/u)
  delete mode.ownedHud
  assert.throws(() => binding.captureOwner(owner, false, true), /HUD is unavailable/u)
  mode.ownedHud = fixture
  const captured = binding.captureOwner(owner, false, true)
  assert.equal(captured.current(), true)
  assert.equal(captured.workArea, area)
  captured.hide()
  assert.equal(visible, false)
  contents.mainFrame = {}
  assert.equal(captured.current(), false)
  contents.mainFrame = frame
  url = 'file:///replacement.html'
  assert.equal(captured.current(), false)
  url = 'file:///owned/launcher.html'
  role = 'settings'
  assert.equal(captured.current(), false)
  role = 'launcher'
  context.quitting = true
  assert.equal(captured.current(), false)
  context.quitting = false
  delete mode.ownedHud
  context.trustedRaycastDenyEffectsProofEnabled = false
  assert.equal(binding.captureOwner(owner, false).current(), true)
})
