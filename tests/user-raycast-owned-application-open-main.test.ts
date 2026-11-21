import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as proofModes from '../src/launcher-proof-mode.ts'
import { requestUserRaycastApplicationOpen } from '../src/user-raycast-application-open.ts'
import { createUserRaycastApplicationReader } from '../src/user-raycast-applications.ts'
import type { UserRaycastManager } from '../src/user-raycast-manager.ts'
// @ts-expect-error First-party JavaScript fixture preparer.
import { prepareOwnedApplicationOpenProof } from '../scripts/raycast-owned-application-open-proof-scene.mjs'

type Factory = NonNullable<ConstructorParameters<typeof UserRaycastManager>[0]['openApplicationForSession']>
type Provider = NonNullable<ReturnType<Factory>>
const main = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
function mainFactoryExpression(name = 'openApplicationForSession') {
  let expression: ts.Expression | undefined
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && node.expression.getText(main) === 'UserRaycastManager') {
      const options = node.arguments?.[0]
      if (options && ts.isObjectLiteralExpression(options)) for (const property of options.properties) {
        if (ts.isPropertyAssignment(property) && property.name.getText(main) === name) {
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

function fixture(t: TestContext, variant?: 'open-with') {
  const root = realpathSync(mkdtempSync('/tmp/raycast-packaged-desktop.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const userData = join(root, 'user-data'), source = join(root, 'fixture'), snapshot = join(root, 'source')
  const stagedViewer = join(root, 'owned-viewer', 'TockLauncher File Check.app')
  const viewer = variant === 'open-with' ? join(root, 'Applications', 'TockLauncher File Check.app') : stagedViewer
  for (const path of [userData, source, viewer]) mkdirSync(path, { recursive: true, mode: 0o700 })
  writeFileSync(join(userData, 'skins.json'), '{"activeId":null,"fallbackTheme":"dark"}')
  const prepared = prepareOwnedApplicationOpenProof(source, userData, { viewerPath: viewer, variant, home: root })
  const install = prepared.install, candidate: Parameters<Factory>[2] = install.snapshotTo(snapshot, 'show')
  assert.equal(candidate.mode, undefined, 'Authenticated view candidates use the existing omitted-mode encoding')
  const assets = join(snapshot, 'assets')
  const target = join(assets, variant === 'open-with' ? 'owned-document.tockteam-open-proof' : 'owned-document.txt')
  const owner = { webContentsId: 61 }, frame = {}, catalog = { idOf: () => 'legacy' }
  const state = { closed: false, contentsClosed: false, current: true, frame, url: 'file:///owned/launcher.html', role: 'launcher' }
  const contents = { id: 61, get mainFrame() { return state.frame }, isDestroyed: () => state.contentsClosed, getURL: () => state.url }
  const window = { webContents: contents, isDestroyed: () => state.closed }
  const calls: Array<{ file: string; args: string[]; options: { shell: boolean; timeout: number; maxBuffer: number; signal: AbortSignal } }> = []
  const context = {
    launcherProofMode: { ownedApplicationOpen: proofModes.LAUNCHER_OWNED_APPLICATION_OPEN_FIXTURE,
      ownedOpenWith: variant === 'open-with' ? candidate : undefined },
    trustedRaycastDenyEffectsProofEnabled: true, command: { mode: 'view', launchType: 'userInitiated' },
    quitting: false, userRaycastSourceBusy: false, userRaycastSelection: { busy: false },
    credentialCatalog: catalog, userRaycastCatalog: catalog, install,
    app: { getPath: (name: 'userData' | 'home') => name === 'home' ? root : userData }, dirname, join,
    BrowserWindow: { getAllWindows: () => [window] }, launcherWindowRegistry: { roleOf: () => state.role },
    isOwnedApplicationOpenProofRequest: proofModes.isOwnedApplicationOpenProofRequest,
    isOwnedOpenWithProofRequest: proofModes.isOwnedOpenWithProofRequest,
    ownedOpenWithProofViewerPath: proofModes.ownedOpenWithProofViewerPath,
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
  return { state, owner, candidate, application, target, stagedViewer, calls, context, catalog, bind, lease: () => state.current }
}

function lookupFixture(t: TestContext, query?: () => Promise<void>) {
  const f = fixture(t, 'open-with'), queries: unknown[] = []
  const expected = { path: f.application.value, name: 'TockLauncher File Check',
    localizedName: 'TockLauncher File Check', bundleId: 'dev.tockteam.owned-open-with-viewer' }
  const reader = createUserRaycastApplicationReader({ helperPath: '/fixture/applications-helper', roots: () => [], platform: 'darwin',
    query: async request => {
      queries.push(request)
      await query?.()
      return [expected, { ...expected, path: f.stagedViewer }, { name: 'Unrelated Editor', path: '/Applications/Unrelated.app' }]
    } })
  t.after(() => reader.close())
  type LookupFactory = NonNullable<ConstructorParameters<typeof UserRaycastManager>[0]['applicationLookupForSession']>
  const exports: { factory?: LookupFactory } = {}
  const context = {
    ...f.context, exports, userRaycastApplications: reader,
    isOwnedOpenWithProofLookup: proofModes.isOwnedOpenWithProofLookup,
    selectOwnedOpenWithProofApplications: proofModes.selectOwnedOpenWithProofApplications,
  }
  runInNewContext(mainFactoryExpression('applicationLookupForSession'), context)
  assert.ok(exports.factory)
  const bind = (candidate = f.candidate, mode: Parameters<LookupFactory>[1] = 'view') => {
    const provider = exports.factory!(f.owner, mode, candidate, dirname(f.target))
    assert.ok(provider)
    return async (...args: Parameters<typeof provider>): Promise<unknown> => provider(...args)
  }
  const request = { kind: 'suitable' as const, path: f.target }, read = bind()
  const invoke = (input: Parameters<typeof read>[1] = request, owner = f.owner, signal = new AbortController().signal) => read(owner, input, f.lease, signal)
  return { ...f, context, bindLookup: bind, invoke, queries, request, expected }
}

test('Main permits the fixed Open With lookup and returns only the matching owned viewer', async t => {
  const f = lookupFixture(t)
  assert.deepEqual(await f.invoke(), [f.expected])
  assert.deepEqual(f.queries, [f.request])
})

test('Main denies foreign and retired chooser owners before native application discovery', async t => {
  const f = lookupFixture(t)
  for (const input of [{ kind: 'all' as const }, { kind: 'frontmost' as const },
    { kind: 'default' as const, path: f.target }, { ...f.request, path: f.target + '.foreign' },
    { kind: 'suitable' as const, url: 'https://example.invalid/' }]) await assert.rejects(f.invoke(input), /current/u)
  await assert.rejects(f.invoke(f.request, { webContentsId: 62 }), /current/u)
  const aborted = new AbortController(); aborted.abort()
  await assert.rejects(f.invoke(f.request, f.owner, aborted.signal), /current/u)
  for (const patch of [{ closed: true }, { contentsClosed: true }, { current: false }, { frame: {} },
    { url: 'file:///foreign.html' }, { role: 'workbench' }]) {
    const prior = { ...f.state }; Object.assign(f.state, patch)
    await assert.rejects(f.invoke(), /current/u); Object.assign(f.state, prior)
  }
  for (const key of ['quitting', 'userRaycastSourceBusy'] as const) {
    f.context[key] = true; await assert.rejects(f.invoke(), /current/u); f.context[key] = false
  }
  f.context.userRaycastSelection.busy = true; await assert.rejects(f.invoke(), /current/u); f.context.userRaycastSelection.busy = false
  f.catalog.idOf = () => 'foreign'; await assert.rejects(f.invoke(), /current/u)
  f.catalog.idOf = () => { throw Error('Installation removed') }; await assert.rejects(f.invoke(), /current/u)
  f.catalog.idOf = () => 'legacy'
  for (const patch of [{ extensionId: 'foreign' }, { command: 'foreign' }, { digest: 'f'.repeat(64) }]) {
    await assert.rejects(f.bindLookup({ ...f.candidate, ...patch })(f.owner, f.request, f.lease, new AbortController().signal), /current/u)
  }
  for (const mode of ['no-view', 'menu-bar'] as const) await assert.rejects(f.bindLookup(undefined, mode)(f.owner, f.request, f.lease, new AbortController().signal), /current/u)
  f.context.command.launchType = 'background'; await assert.rejects(f.invoke(), /current/u); f.context.command.launchType = 'userInitiated'
  f.context.command.mode = 'no-view'; await assert.rejects(f.invoke(), /current/u); f.context.command.mode = 'view'
  assert.deepEqual(f.queries, [])
  assert.deepEqual(await f.invoke(), [f.expected])
})

test('Main discards an in-flight chooser lookup after its owner frame, draft lease or installation retires', { timeout: 5000 }, async t => {
  for (const retire of ['frame', 'lease', 'installation', 'abort', 'asset'] as const) {
    let entered!: () => void, release!: () => void
    const started = new Promise<void>(resolve => { entered = resolve })
    const f = lookupFixture(t, () => new Promise<void>(resolve => { release = resolve; entered() }))
    const controller = new AbortController(), pending = f.invoke(f.request, f.owner, controller.signal)
    await started
    if (retire === 'frame') f.state.frame = {}
    else if (retire === 'lease') f.state.current = false
    else if (retire === 'installation') f.catalog.idOf = () => 'foreign'
    else if (retire === 'abort') controller.abort()
    else writeFileSync(f.target, 'Changed while discovery was pending')
    release()
    await assert.rejects(pending, /current/u)
    assert.equal(f.queries.length, 1)
  }
})

test('Main routes the exact owned file and viewer through its existing bounded native adapter', async t => {
  for (const variant of [undefined, 'open-with'] as const) {
    const f = fixture(t, variant), provider = f.bind()
    if (variant === 'open-with') {
      mkdirSync(f.stagedViewer, { recursive: true, mode: 0o700 })
      await assert.rejects(provider(f.owner, f.target, { ...f.application, value: f.stagedViewer }, f.lease), /unavailable/u)
    }
    await provider(f.owner, f.target, f.application, f.lease)
    assert.equal(f.calls.length, 1)
    assert.equal(f.calls[0]!.file, '/usr/bin/open')
    assert.deepEqual([...f.calls[0]!.args], ['-a', f.application.value, '--', f.target])
    assert.equal(f.calls[0]!.options.shell, false); assert.equal(f.calls[0]!.options.timeout, 5000)
    assert.equal(f.calls[0]!.options.maxBuffer, 4096); assert.ok(f.calls[0]!.options.signal instanceof AbortSignal)
  }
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
