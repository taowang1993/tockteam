import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error First-party proof scene router.
import { mainDisplayProofScene } from '../scripts/user-raycast-main-display-proof.mjs'
// @ts-expect-error First-party proof-only helpers.
import { assertOwnedExternalEffectsApproval, assertOwnedExternalTarget, ownedExternalEffectsMain, ownedExternalEffectsScope, ownedExternalSelectionDiagnostic } from '../scripts/raycast-owned-external-effects-proof.mjs'
// @ts-expect-error Existing exact Main source extraction.
import { argumentMainBindings } from '../scripts/user-raycast-argument-proof.mjs'

const approval = { approved: true, kind: 'external-selection-paste', text: 'Run the External Test App Check', date: '2026-11-19' }
const receiver = { pid: 72, alive: true, connected: true, bundleId: 'com.tockteam.ownedexternal.fixture', path: '/private/tmp/raycast-packaged-desktop.noindex-fixture/owned-receiver/TockLauncher External Check.app' }
const target = { pid: receiver.pid, startedAt: 1720000000000001, bundleId: receiver.bundleId, path: receiver.path }

test('pre-focus selection diagnostics never include unexpected selected text in errors', () => {
  const unexpected = 'Unintended Private Test Phrase'
  assert.throws(() => ownedExternalSelectionDiagnostic(unexpected), (error: unknown) => {
    assert.match(String(error), /External diagnostic text did not match/)
    assert.equal(String(error).includes(unexpected), false)
    return true
  })
  assert.deepEqual(ownedExternalSelectionDiagnostic('Owned External Selected Text 李'), { matchesExpected: true })
  assert.deepEqual(ownedExternalSelectionDiagnostic({ unavailable: 'unavailable' }), { matchesExpected: false, unavailable: 'unavailable' })
})

test('the external scene has separate approval before any root or application is created', () => {
  const scene = mainDisplayProofScene('external-effects')
  assert.equal(scene.script, 'raycast-owned-external-effects-proof.mjs')
  assert.equal(typeof scene.prepare, 'function')
  assert.doesNotThrow(() => assertOwnedExternalEffectsApproval(approval))
  for (const value of [undefined, {}, { ...approval, approved: false }, { ...approval, kind: 'owned-workbench' }, { ...approval, text: '' }, { ...approval, date: '2026-99-99' }]) {
    assert.throws(() => assertOwnedExternalEffectsApproval(value), /fresh external selection\/Paste approval/i)
  }
  const result = spawnSync(process.execPath, ['scripts/user-raycast-main-display-proof.mjs', '--scene=external-effects', '--main-display-authorized', '--authorization-text=Use the Main Display', '--authorization-date=2026-11-19'], { encoding: 'utf8' })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Fresh external selection\/Paste approval/i)
  assert.doesNotMatch(result.stdout, /owned-root|preparing|capturing/)
})

test('external preparation requires separate reviewed receiver and existing native inputs', () => {
  const values: Record<string, unknown> = { 'external-effects-approved': true, 'native-authorization-text': approval.text, 'native-authorization-date': approval.date }
  for (const key of ['native', 'preparer', 'selection-helper', 'receiver']) {
    values['external-' + key + '-path'] = '/private/fixture/' + key
    values['external-' + key + '-sha256'] = 'a'.repeat(64)
  }
  const scope = ownedExternalEffectsScope(values)
  assert.deepEqual(scope.externalEffectsApproval, approval)
  assert.equal(Object.keys(scope.externalEffectInputs).length, 4)
  assert.deepEqual(scope.externalEffectCaseIndexes, [0, 1])
  assert.deepEqual(ownedExternalEffectsScope({ ...values, 'external-paste-only': true }).externalEffectCaseIndexes, [1])
  assert.throws(() => ownedExternalEffectsScope({ ...values, 'external-paste-only': 'yes' }), /case/i)
  for (const key of ['native', 'preparer', 'selection-helper', 'receiver']) {
    assert.throws(() => ownedExternalEffectsScope({ ...values, ['external-' + key + '-sha256']: 'bad' }), /reviewed external inputs/i)
  }
})

test('only the live original external receiver identity may reach AX or Paste', () => {
  const selected = assertOwnedExternalTarget(target, receiver)
  assert.deepEqual(selected, target)
  assert.equal(Object.isFrozen(selected), true)
  assert.deepEqual(assertOwnedExternalTarget({ ...target }, receiver, selected), target)
  for (const value of [null, { ...target, pid: 73 }, { ...target, path: '/Applications/TextEdit.app' }, { ...target, bundleId: 'com.apple.finder' }, { ...target, startedAt: 0 }, { ...target, extra: true }]) {
    assert.throws(() => assertOwnedExternalTarget(value, receiver), /original external receiver/i)
  }
  assert.throws(() => assertOwnedExternalTarget({ ...target, startedAt: target.startedAt + 1 }, receiver, selected), /original external receiver/i)
  assert.throws(() => assertOwnedExternalTarget(target, { ...receiver, alive: false }), /original external receiver/i)
  assert.throws(() => assertOwnedExternalTarget(target, { ...receiver, connected: false }), /original external receiver/i)
})

test('the exact Main factories use the external reader when no owned-window origin exists', async () => {
  const bindings = argumentMainBindings({ workbenchEffects: true })
  const calls: string[] = []
  const controller = new AbortController()
  const readTarget = async () => ({ target, signal: controller.signal, isCurrent: () => true })
  const window = { isDestroyed: () => false, hide: () => calls.push('hide'), isVisible: () => false, webContents: { id: 61, isDestroyed: () => false } }
  const context = {
    quitting: false, trustedRaycastDenyEffectsProofEnabled: false, trustedRaycastOrigin: { current: undefined }, command: { mode: 'view' },
    BrowserWindow: { getAllWindows: () => [window] }, launcherWindowRegistry: { roleOf: () => 'launcher' },
    trustedCandidateRoot: '/fixture', join: (...parts: string[]) => parts.join('/'), userRaycastClipboardPreparer: {},
    userRaycastSelections: {
      forSession: (mode: string, launchType: string) => { assert.equal(mode, 'view'); assert.equal(launchType, 'userInitiated'); return async (_request: unknown, current: () => boolean) => { assert.equal(current(), true); calls.push('external-selection'); return 'Owned External Selected Text 李' } },
      targetForSession: (mode: string, launchType: string) => { assert.equal(mode, 'view'); assert.equal(launchType, 'userInitiated'); return readTarget },
    },
    pasteUserRaycastMacClipboard: async (_path: string, _request: unknown, actual: unknown, current: () => boolean, hide: () => void) => {
      assert.equal(actual, readTarget)
      assert.equal(current(), true)
      calls.push('external-native-paste')
      hide()
    },
  }
  const evaluate = (source: string) => runInNewContext(ts.transpileModule(`(${source})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context)
  const owner = { role: 'launcher', webContentsId: 61 }
  const read = evaluate(bindings.workbenchSelectionRead)(owner, 'view', 'userInitiated')
  const paste = evaluate(bindings.workbenchPasteClipboard)(owner, 'view', 'userInitiated')
  assert.equal(await read(owner, { kind: 'text' }, () => true, controller.signal), 'Owned External Selected Text 李')
  await paste(owner, { kind: 'copy', concealed: false, content: { text: 'TockLauncher External Paste Check Complete' } }, () => true)
  assert.deepEqual(calls, ['external-selection', 'external-native-paste', 'hide'])
  calls.length = 0
  await assert.rejects(read({ ...owner, webContentsId: 62 }, { kind: 'text' }, () => true, controller.signal), /unavailable/)
  await assert.rejects(paste(owner, {}, () => false), /unavailable/)
  assert.deepEqual(calls, [])
})

test('the external Main entry bundles without build tooling or an own-window insertion route', async () => {
  const { build, stop } = await import('esbuild')
  try {
    const source = ownedExternalEffectsMain('/private/tmp/raycast-main-display.noindex-fixture', { files: [], commandPins: [], effectInputPins: [] })
    const result = await build({ stdin: { contents: source, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node', external: ['electron'], metafile: true, logLevel: 'silent' })
    assert.ok(result.outputFiles[0]!.contents.length > 0)
    assert.equal(Object.keys(result.metafile!.inputs).some(name => /node_modules\/(?:esbuild|typescript)\//u.test(name)), false)
    assert.doesNotMatch(source, /captureTrustedRaycastPriorApp|webContents\.paste\(|\.insertText\(/u)
  } finally { stop() }
})
