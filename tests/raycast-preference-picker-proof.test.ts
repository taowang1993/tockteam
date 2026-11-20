import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import ts from 'typescript'
import { assertForegroundManualPreferencePickersLaunch } from '../scripts/launcher-packaged-smoke.mjs'
import { LAUNCHER_OWNED_PREFERENCE_PICKERS_FIXTURE, LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG } from '../src/launcher-proof-mode.ts'
// @ts-expect-error First-party proof preparation is JavaScript.
const { preparePreferencePickerProof, adoptPreparedPreferencePickerProof } = await import('../scripts/raycast-preference-picker-proof-scene.mjs')
// @ts-expect-error First-party fixture source is JavaScript.
const { PREFERENCE_PICKER_COMMAND_SOURCE } = await import('../scripts/raycast-preference-picker-fixture.mjs')
// @ts-expect-error First-party packaged proof helpers are JavaScript.
const { packagedProofScene, assertOwnedPreferencePickersMode } = await import('../scripts/raycast-packaged-desktop-proof.mjs')

for (const previewOnly of [false, true]) test(`preference picker ${previewOnly ? 'preview' : 'native'} preparation binds its exact inert candidate and private samples`, { skip: process.platform !== 'darwin' }, async t => {
  const root = mkdtempSync('/private/tmp/raycast-packaged-desktop.noindex-')
  t.after(() => rmSync(root, { recursive: true }))
  const userData = root + '/user-data', fixture = root + '/first-party-fixture'
  mkdirSync(userData, { mode: 0o700 }); mkdirSync(fixture, { mode: 0o700 })
  writeFileSync(userData + '/skins.json', '{}\n', { mode: 0o600, flag: 'wx' })
  const prepared = await preparePreferencePickerProof(fixture, userData, { previewOnly })
  assert.equal(prepared.identity.extensionId, LAUNCHER_OWNED_PREFERENCE_PICKERS_FIXTURE.extensionId)
  assert.equal(prepared.identity.command, LAUNCHER_OWNED_PREFERENCE_PICKERS_FIXTURE.command)
  assert.equal(prepared.identity.digest, LAUNCHER_OWNED_PREFERENCE_PICKERS_FIXTURE.digest)
  assert.equal(prepared.identity.mode, 'view')
  assert.deepEqual(prepared.startupArgs, previewOnly ? [] : [LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG])
  assert.deepEqual(prepared.initial.missingRequired, ['fixtureFile', 'fixtureFolder', 'fixtureApplication'])
  assert.deepEqual(prepared.initial.values, { fixtureFile: '', fixtureFolder: '', retainedDraft: 'Retained Draft' })
  assert.equal(prepared.initial.revision, null)
  assert.equal(prepared.install.status().enabled, true)
  assert.ok(prepared.samples.applicationPath.startsWith(userData + '/launcher/preference-picker-samples/'))
  if (!previewOnly) {
    const inputs = JSON.parse(JSON.stringify({ identity: prepared.identity, initial: prepared.initial }))
    const adopted = adoptPreparedPreferencePickerProof(userData, inputs)
    assert.deepEqual(adopted.identity, prepared.identity)
    assert.deepEqual(adopted.initial, prepared.initial)
    assert.deepEqual(adopted.startupArgs, prepared.startupArgs)
    assert.equal(adopted.samples.filePath, prepared.samples.filePath)
    assert.equal(adopted.samples.folderPath, prepared.samples.folderPath)
    assert.equal(adopted.samples.applicationPath, prepared.samples.applicationPath)
    assert.equal(adopted.catalog.selected().id, prepared.identity.id)
    assert.throws(() => adoptPreparedPreferencePickerProof(userData, {
      ...inputs, initial: { ...inputs.initial, values: { ...inputs.initial.values, retainedDraft: 'Changed Draft' } },
    }), /deep-equal/u)
  }
})

test('the fixed readback command renders resolved Application values and rejects a scalar application', () => {
  const application = { name: 'TockLauncher Preference Check', path: '/private/Owned.app', bundleId: 'dev.tockteam.preference-picker-fixture' }
  const run = (selected: unknown) => {
    const exports: { default?: () => { markdown: string } } = {}
    const prefix = `function require(name) {
      if (name === 'react') return { createElement: (_component, props) => props }
      if (name === '@raycast/api') return { Detail: {}, getPreferenceValues: () => JSON.parse(preferencesJson) }
      throw Error('Unexpected fixture import')
    }\n`
    runInNewContext(prefix + PREFERENCE_PICKER_COMMAND_SOURCE, { exports,
      preferencesJson: JSON.stringify({ fixtureFile: '/private/Visible.txt', fixtureFolder: '/private/Folder', fixtureApplication: selected, retainedDraft: 'Edited Draft' }),
    })
    assert.equal(typeof exports.default, 'function')
    return exports.default!()
  }
  const result = run(application)
  const json = JSON.parse(result.markdown.replace(/^```json\n|\n```$/gu, ''))
  assert.deepEqual(json, { file: '/private/Visible.txt', directory: '/private/Folder', application, draft: 'Edited Draft' })
  assert.throws(() => run(application.path), /Application object/u)
})

test('the native preference scene is exclusive and requires its own explicit single-install approval', () => {
  assert.equal(packagedProofScene({ preferencePickersOnly: true }), 'preference-pickers')
  assert.equal(packagedProofScene({ preferencePickersPreviewOnly: true }), 'preference-pickers-preview')
  assert.throws(() => packagedProofScene({ preferencePickersOnly: true, preferencePickersPreviewOnly: true }), /exclusive/iu)
  for (const other of ['ownedFilePickerOnly', 'preferencesEditorOnly', 'commandPreferencesOnly', 'ownedClipboardOnly']) {
    assert.throws(() => packagedProofScene({ preferencePickersOnly: true, [other]: true }), /exclusive/iu)
  }
  const admitted = { scene: 'preference-pickers', approved: true, mainDisplayAuthorized: true, disposableInstalled: true, singleInstall: true }
  assert.equal(assertOwnedPreferencePickersMode(admitted), true)
  for (const key of ['approved', 'mainDisplayAuthorized', 'disposableInstalled', 'singleInstall']) {
    assert.throws(() => assertOwnedPreferencePickersMode({ ...admitted, [key]: false }), /approval|require/iu)
  }
  assert.throws(() => assertOwnedPreferencePickersMode({ ...admitted, scene: 'preferences-editor' }), /exclusive/iu)
  assert.throws(() => assertOwnedPreferencePickersMode({ ...admitted, scene: 'preference-pickers-preview' }), /exclusive/iu)
  assert.equal(assertOwnedPreferencePickersMode({ scene: 'preferences-editor' }), false)
})

test('the composed native preference runner reaches the exact foreground spawn boundary without an inspector or inactive placement hook', async () => {
  const source = ts.createSourceFile('proof.mjs', readFileSync(resolve(import.meta.dirname, '../scripts/raycast-packaged-desktop-proof.mjs'), 'utf8'), ts.ScriptTarget.ES2024, true, ts.ScriptKind.JS)
  const entries: ts.VariableDeclaration[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'start') entries.push(node)
    ts.forEachChild(node, visit)
  }
  visit(source); assert.equal(entries.length,1)
  const initializer=entries[0]!.initializer; assert.ok(initializer)
  const code = ts.transpileModule('(' + initializer.getText(source) + ')', { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
  const userData = '/private/tmp/raycast-packaged-desktop.noindex-Launch/user-data'
  let reached = false, placementArmed = false
  const context = {
    assert: { ...assert, deepEqual: (a: unknown, b: unknown, message?: string) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), message) },
    scene: 'preference-pickers', foregroundPicker: true, preferencePickersOnly: true, ownedFilePickerOnly: false,
    ownedFilePickerNativeMode: false, coldCommandLinkOnly: false, storageOnly: false, imageOnly: false,
    savedMenuRestoreOnly: false, signedCommandScene: true, reviewedFixtures: undefined, reviewedInstalled: false,
    pkg: {}, phase: () => {}, freePort: async () => 43210, join, root: '/private/proof', process: { env: {} },
    executable: '/private/App.app/Contents/MacOS/Fixture', userData,
    armInstalledBeforeEntry: () => { placementArmed = true; throw Error('Unexpected placement hook') },
    LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG,
    launchPackaged: async (_executable: string, profile: string, port: number, args: string[], options: any) => {
      assertForegroundManualPreferencePickersLaunch({ userData: profile, port, extraArgs: Array.from(args),
        launchOptions: { ...options, env: { ...options.env } }, platform: 'darwin' })
      assert.deepEqual(Array.from(args), [LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG])
      reached = true
      throw Error('Stop before the owned spawn')
    },
  }
  const start = runInNewContext(code, context) as (...args: unknown[]) => Promise<unknown>
  await assert.rejects(start(new AbortController().signal, 1, [LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG]), /Stop before the owned spawn/u)
  assert.equal(reached, true); assert.equal(placementArmed, false)
})
