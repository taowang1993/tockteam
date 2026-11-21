import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
// @ts-expect-error First-party JavaScript proof runner.
import * as runner from '../scripts/raycast-packaged-desktop-proof.mjs'

const preparedPath = '/private/tmp/owned-application-open-preparation.json'
const preparedSha256 = 'a'.repeat(64)
const valid = { scene: 'owned-application-open', disposableInstalled: true, singleInstall: true,
  approved: true, preparedPath, preparedSha256 }

test('the native application-opening runner requires its exclusive reviewed preparation and effect approval', () => {
  assert.equal(typeof runner.assertOwnedApplicationOpenMode, 'function')
  assert.equal(runner.assertOwnedApplicationOpenMode(valid), true)
  for (const patch of [{ disposableInstalled: false }, { singleInstall: false }, { approved: false },
    { preparedPath: undefined }, { preparedPath: 'relative.json' }, { preparedSha256: undefined }, { preparedSha256: 'invalid' }]) {
    assert.throws(() => runner.assertOwnedApplicationOpenMode({ ...valid, ...patch }), /application|prepar|installed|single/iu)
  }
  assert.equal(runner.assertOwnedApplicationOpenMode({ scene: 'ordinary' }), false)
  for (const extra of [{ approved: true }, { preparedPath }, { preparedSha256 }]) {
    assert.throws(() => runner.assertOwnedApplicationOpenMode({ scene: 'ordinary', ...extra }), /exclusive/iu)
  }
})

test('the CLI rejects an unapproved application-opening scene before reading a package or launching apps', () => {
  for (const flag of ['--owned-application-open-only', '--owned-open-with-only']) {
  const result = spawnSync(process.execPath, ['scripts/raycast-packaged-desktop-proof.mjs', flag,
    '--main-display-authorized', '--disposable-installed', '--single-install'], { encoding: 'utf8', timeout: 10000 })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Owned application opening requires explicit effect approval/u)
  assert.doesNotMatch(result.stderr, /ENOENT|Unknown option/u)
  }
})

test('fallback unregister uses its fresh cleanup bound after the proof is interrupted or expires', () => {
  const source = ts.createSourceFile('runner.mjs', readFileSync(new URL('../scripts/raycast-packaged-desktop-proof.mjs', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true, ts.ScriptKind.JS)
  const expressions: string[] = [], eligibility: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'inspect' && node.initializer
      && ts.isArrowFunction(node.initializer) && node.initializer.parameters[0]?.name.getText(source) === 'observerReleaseCleanup') expressions.push(node.initializer.getText(source))
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'ownerTreeCertain' && node.initializer) eligibility.push(node.initializer.getText(source))
    ts.forEachChild(node, visit)
  }
  visit(source); assert.equal(expressions.length, 1); assert.equal(eligibility.length, 1)
  for (const patch of [{ runtimeInterruption: Error('Proof was interrupted') }, { deadline: 0 }]) {
    const state = { report: { cleanupPassed: true }, securityAgentAppeared: false, runtimeInterruption: undefined, deadline: Date.now() + 60000, ...patch }
    assert.equal(runInNewContext(eligibility[0]!, state), true, 'Completed owned-process cleanup permits bounded unregister even after proof interruption or deadline')
    assert.equal(runInNewContext(eligibility[0]!, { ...state, securityAgentAppeared: true }), false)
    assert.equal(runInNewContext(eligibility[0]!, { ...state, report: { cleanupPassed: false } }), false)
  }
  let securityChecks = 0, viewerChecks = 0, securityFailure = false
  const context = {
    assert, deadline: Date.now() + 60000, census: () => [], imageOnly: false, signedCommandScene: true, reviewedInstalled: false, systemUrlPermissionOnly: false,
    observeCommandSceneChildren: () => {}, collectInstalledProcesses: () => {}, observed: new Map(),
    progress: { inspectSecurityAgent: () => { securityChecks++; if (securityFailure) throw Object.assign(Error('Security agent observed'), { proofInterruption: 'owned-interruption' }) } },
    securityAgentAppeared: false, report: {} as { interruption?: string }, runtimeInterruption: undefined as Error | undefined,
    ownedViewer: { inspect: (): void => { viewerChecks++; throw Error('Original proof signal was aborted') } },
    root: '/owned', join: (...values: string[]) => values.join('/'), existsSync: () => false,
  }
  const inspect = runInNewContext('(' + expressions[0] + ')', context) as (release?: boolean, options?: { registrationCleanupSignal: AbortSignal }) => void
  const fresh = new AbortController()
  inspect(false, { registrationCleanupSignal: fresh.signal })
  assert.equal(securityChecks, 1); assert.equal(viewerChecks, 0)
  assert.throws(() => inspect(), /Original proof signal/u)
  context.runtimeInterruption = Error('Held original interruption')
  inspect(false, { registrationCleanupSignal: fresh.signal })
  context.ownedViewer.inspect = () => { viewerChecks++ }
  assert.throws(() => inspect(), /Held original/u)
  context.runtimeInterruption = undefined
  context.deadline = Date.now() - 1
  inspect(false, { registrationCleanupSignal: fresh.signal })
  assert.throws(() => inspect(), /deadline exceeded/u)
  context.deadline = Date.now() + 60000
  fresh.abort()
  assert.throws(() => inspect(false, { registrationCleanupSignal: fresh.signal }))
  securityFailure = true
  assert.throws(() => inspect(false, { registrationCleanupSignal: new AbortController().signal }), /Security agent observed/u)
  assert.equal(context.securityAgentAppeared, true); assert.equal(context.report.interruption, 'owned-interruption')
})

test('the chooser check selects a separate scene and keeps the existing effect and preparation gate', () => {
  assert.equal(runner.packagedProofScene({ ownedOpenWithOnly: true }), 'owned-open-with')
  assert.throws(() => runner.packagedProofScene({ ownedOpenWithOnly: true, ownedApplicationOpenOnly: true }), /exclusive/u)
  assert.equal(runner.assertOwnedApplicationOpenMode({ ...valid, scene: 'owned-open-with' }), true)
  assert.throws(() => runner.assertOwnedApplicationOpenMode({ ...valid, scene: 'owned-open-with', approved: false }), /explicit effect approval/u)
})

test('Open With waits for the owned viewer before registration and native discovery', async () => {
  const text = readFileSync(new URL('../scripts/raycast-packaged-desktop-proof.mjs', import.meta.url), 'utf8')
  const source = ts.createSourceFile('runner.mjs', text, ts.ScriptTarget.ES2024, true, ts.ScriptKind.JS)
  let setup: string | undefined
  const visit = (node: ts.Node): void => {
    if (ts.isIfStatement(node) && node.expression.getText(source) === 'ownedApplicationOpenOnly'
      && node.thenStatement.getText(source).includes('commandReport.viewerReady=ownedViewer.snapshot()')) {
      assert.equal(setup, undefined)
      setup = node.thenStatement.getText(source)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  assert.ok(setup)
  const run = (scene: string, startupFailure?: Error) => {
    const order: string[] = []
    const signal = new AbortController().signal
    const commandReport = { viewerRegistration: {}, viewerStartupFailure: undefined }
    const target = '/runtime/assets/owned-document.tockteam-open-proof'
    const nativeHelper = '/app/owned-helper'
    const viewer = { snapshot: () => { order.push('ready'); return {} } }
    const capture = runInNewContext('(async () => ' + setup + ')', {
      assert, scene, signal, commandReport, values: {}, phase: () => {},
      ownedApplicationOpenPreparation: {}, ownedViewer: undefined, ownedViewerChild: undefined,
      ownedViewerRegistrationAttempted: false, ownedOpenWithLookupHelper: undefined,
      assertOwnedApplicationViewerCurrent: () => {}, observeAppSpawn: () => {}, summarizeOwnedOpenWithDiscovery: () => ({}),
      startOwnedApplicationViewer: async () => { order.push('start'); if (startupFailure) throw startupFailure; return viewer },
      runViewerRegistration: async () => { order.push('register'); return {} },
      fixtures: { installedDocumentPath: target, install: { runtimeDir: () => '/runtime' } },
      join: (...parts: string[]) => parts.join('/'), realpathSync: (path: string) => path, fileHash: () => 'digest',
      OWNED_OPEN_WITH_DOCUMENT_BASENAME: 'owned-document.tockteam-open-proof', OWNED_APPLICATION_OPEN_DOCUMENT_SHA256: 'digest',
      runtimeApp: '/app', applicationHelperRelative: 'owned-helper', sourceApplicationHelperSha256: 'digest',
      createUserRaycastApplicationHelper: (path: string) => {
        assert.equal(path, nativeHelper)
        return { query: async () => { order.push('discover'); return [] }, close: async () => { order.push('close-lookup') } }
      },
    }) as () => Promise<void>
    return { capture, order, commandReport }
  }
  const chooser = run('owned-open-with')
  await chooser.capture()
  assert.deepEqual(chooser.order, ['start', 'ready', 'register', 'discover', 'close-lookup'])
  const failed = run('owned-open-with', Error('Test startup stalled'))
  await assert.rejects(failed.capture(), /Test startup stalled/u)
  assert.deepEqual(failed.order, ['start'])
  assert.match(String(failed.commandReport.viewerStartupFailure), /Test startup stalled/u)
  const explicit = run('owned-application-open')
  await explicit.capture()
  assert.deepEqual(explicit.order, ['start', 'ready'])
})

test('the relocated viewer is unregistered in terminal cleanup even when registration did not start', () => {
  const text = readFileSync(new URL('../scripts/raycast-packaged-desktop-proof.mjs', import.meta.url), 'utf8')
  const source = ts.createSourceFile('runner.mjs', text, ts.ScriptTarget.ES2024, true, ts.ScriptKind.JS)
  let cleanup: ts.IfStatement | undefined
  const visit = (node: ts.Node): void => {
    if (ts.isIfStatement(node) && node.expression.getText(source).startsWith("scene==='owned-open-with'")
      && node.thenStatement.getText(source).includes("await runViewerRegistration('unregister',cleanupSignal")) {
      assert.equal(cleanup, undefined)
      cleanup = node
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  assert.ok(cleanup)
  const guard = cleanup.expression.getText(source)
  assert.equal(runInNewContext(guard, {
    scene: 'owned-open-with', ownedViewerRegistrationAttempted: false, ownedViewerUnregistrationConfirmed: false,
  }), true)
  const activation = text.indexOf("commandReport.viewerRegistration.register=await runViewerRegistration('register',signal)")
  assert.ok(activation >= 0)
  assert.equal(text.indexOf("runViewerRegistration('unregister',signal)", activation), -1,
    'Unregister after the app trees retire, immediately before viewer removal')
})
