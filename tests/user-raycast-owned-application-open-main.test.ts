import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as proofModes from '../src/launcher-proof-mode.ts'
import { requestUserRaycastApplicationOpen } from '../src/user-raycast-application-open.ts'
import type { UserRaycastManager } from '../src/user-raycast-manager.ts'
// @ts-expect-error First-party JavaScript fixture preparer.
import { prepareOwnedApplicationOpenProof } from '../scripts/raycast-owned-application-open-proof-scene.mjs'

type Factory = NonNullable<ConstructorParameters<typeof UserRaycastManager>[0]['openApplicationForSession']>
type Provider = NonNullable<ReturnType<Factory>>
const main = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
function mainFactoryExpression() {
  let expression: ts.Expression | undefined
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && node.expression.getText(main) === 'UserRaycastManager') {
      const options = node.arguments?.[0]
      if (options && ts.isObjectLiteralExpression(options)) for (const property of options.properties) {
        if (ts.isPropertyAssignment(property) && property.name.getText(main) === 'openApplicationForSession') {
          assert.equal(expression, undefined); expression = property.initializer
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(main)
  assert.ok(expression, 'Main must bind the dedicated session application-open provider')
  return ts.transpileModule('exports.factory = (' + expression.getText(main) + ')', {
    compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS },
  }).outputText
}

function fixture(t: TestContext) {
  const root = realpathSync(mkdtempSync('/tmp/raycast-packaged-desktop.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const userData = join(root, 'user-data'), source = join(root, 'fixture'), snapshot = join(root, 'source')
  const viewer = join(root, 'owned-viewer', 'TockLauncher File Check.app')
  for (const path of [userData, source, viewer]) mkdirSync(path, { recursive: true, mode: 0o700 })
  writeFileSync(join(userData, 'skins.json'), '{"activeId":null,"fallbackTheme":"dark"}')
  const prepared = prepareOwnedApplicationOpenProof(source, userData, { viewerPath: viewer })
  const install = prepared.install, candidate: Parameters<Factory>[2] = install.snapshotTo(snapshot, 'show')
  assert.equal(candidate.mode, undefined, 'Authenticated view candidates use the existing omitted-mode encoding')
  const assets = join(snapshot, 'assets')
  const target = join(assets, 'owned-document.txt')
  const owner = { webContentsId: 61 }, frame = {}, catalog = { idOf: () => 'legacy' }
  const state = { closed: false, contentsClosed: false, current: true, frame, url: 'file:///owned/launcher.html', role: 'launcher' }
  const contents = { id: 61, get mainFrame() { return state.frame }, isDestroyed: () => state.contentsClosed, getURL: () => state.url }
  const window = { webContents: contents, isDestroyed: () => state.closed }
  const calls: Array<{ file: string; args: string[]; options: { shell: boolean; timeout: number; maxBuffer: number; signal: AbortSignal } }> = []
  const context = {
    launcherProofMode: { ownedApplicationOpen: proofModes.LAUNCHER_OWNED_APPLICATION_OPEN_FIXTURE },
    trustedRaycastDenyEffectsProofEnabled: true, command: { mode: 'view', launchType: 'userInitiated' },
    quitting: false, userRaycastSourceBusy: false, userRaycastSelection: { busy: false },
    credentialCatalog: catalog, userRaycastCatalog: catalog, install,
    app: { getPath: () => userData }, dirname, join,
    BrowserWindow: { getAllWindows: () => [window] }, launcherWindowRegistry: { roleOf: () => state.role },
    isOwnedApplicationOpenProofRequest: proofModes.isOwnedApplicationOpenProofRequest,
    requestUserRaycastApplicationOpen: (path: string, application: Parameters<Provider>[2], options: Parameters<typeof requestUserRaycastApplicationOpen>[2]) =>
      requestUserRaycastApplicationOpen(path, application, { ...options, platform: 'darwin' }),
    execFileAsync: async (file: string, args: string[], options: typeof calls[number]['options']) => { calls.push({ file, args, options }) },
  }
  const factory = () => {
    const exports: { factory?: Factory } = {}
    runInNewContext(mainFactoryExpression(), { ...context, exports })
    assert.equal(typeof exports.factory, 'function')
    return exports.factory!
  }
  const bind = (actualCandidate = candidate, actualMode: Parameters<Factory>[1] = 'view') => {
    const provider = factory()(owner, actualMode, actualCandidate, assets)
    assert.ok(provider)
    return async (...args: Parameters<Provider>) => provider(...args)
  }
  const application = { kind: 'path' as const, value: viewer }
  return { state, owner, candidate, application, target, calls, context, catalog, bind, lease: () => state.current }
}

test('Main routes the exact owned file and viewer through its existing bounded native adapter', async t => {
  const f = fixture(t), provider = f.bind()
  await provider(f.owner, f.target, f.application, f.lease)
  assert.equal(f.calls.length, 1)
  assert.equal(f.calls[0]!.file, '/usr/bin/open')
  assert.deepEqual([...f.calls[0]!.args], ['-a', f.application.value, '--', f.target])
  assert.equal(f.calls[0]!.options.shell, false); assert.equal(f.calls[0]!.options.timeout, 5000)
  assert.equal(f.calls[0]!.options.maxBuffer, 4096); assert.ok(f.calls[0]!.options.signal instanceof AbortSignal)
})

test('Main refuses unrelated owners, commands, modes, installations and targets before native dispatch', async t => {
  const f = fixture(t)
  for (const candidate of [{ ...f.candidate, extensionId: 'foreign' }, { ...f.candidate, command: 'foreign' },
    { ...f.candidate, digest: 'f'.repeat(64) }]) await assert.rejects(f.bind(candidate)(f.owner, f.target, f.application, f.lease), /unavailable/u)
  for (const mode of ['no-view', 'menu-bar'] as const) await assert.rejects(f.bind(undefined, mode)(f.owner, f.target, f.application, f.lease), /unavailable/u)
  const provider = f.bind()
  await assert.rejects(provider({ webContentsId: 62 }, f.target, f.application, f.lease), /unavailable/u)
  await assert.rejects(provider(f.owner, f.target + '-foreign', f.application, f.lease), /unavailable/u)
  await assert.rejects(provider(f.owner, f.target, { ...f.application, value: f.application.value + '-foreign.app' }, f.lease), /unavailable/u)
  f.catalog.idOf = () => 'foreign'
  await assert.rejects(provider(f.owner, f.target, f.application, f.lease), /unavailable/u)
  f.catalog.idOf = () => { throw Error('Installation removed') }
  await assert.rejects(provider(f.owner, f.target, f.application, f.lease), /unavailable/u)
  assert.deepEqual(f.calls, [])
})

test('Main retains original frame, owner and action checks around the narrow proof exception', async t => {
  const f = fixture(t), provider = f.bind()
  for (const patch of [
    { closed: true }, { contentsClosed: true }, { current: false }, { frame: {} },
    { url: 'file:///foreign.html' }, { role: 'workbench' },
  ]) {
    const before = { ...f.state }; Object.assign(f.state, patch)
    await assert.rejects(provider(f.owner, f.target, f.application, f.lease), /unavailable/u)
    Object.assign(f.state, before)
  }
  for (const key of ['quitting', 'userRaycastSourceBusy'] as const) {
    f.context[key] = true
    await assert.rejects(f.bind()(f.owner, f.target, f.application, f.lease), /unavailable/u)
    f.context[key] = false
  }
  f.context.userRaycastSelection.busy = true
  await assert.rejects(f.bind()(f.owner, f.target, f.application, f.lease), /unavailable/u)
  f.context.userRaycastSelection.busy = false; f.context.command.launchType = 'background'
  await assert.rejects(f.bind()(f.owner, f.target, f.application, f.lease), /unavailable/u)
  assert.deepEqual(f.calls, [])
})
