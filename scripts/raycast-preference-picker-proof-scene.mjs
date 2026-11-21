import assert from 'node:assert/strict'
import { lstatSync, readdirSync, realpathSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import {
  LAUNCHER_OWNED_PREFERENCE_PICKERS_FIXTURE,
  LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG,
} from '../src/launcher-proof-mode.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle, snapshotMacBundle } from './raycast-private-bundle.mjs'
import {
  PREFERENCE_PICKER_EXPECTED_APPLICATION,
  PREFERENCE_PICKER_FIXTURE_MANIFEST,
  PREFERENCE_PICKER_PACKAGE_JSON,
  createPreferencePickerSamples,
} from './raycast-preference-picker-fixture.mjs'

const packageManifest = JSON.parse(PREFERENCE_PICKER_PACKAGE_JSON)
const editedDraft = 'Retained Draft Edited 李'
const nativeChoiceWaitMs = 20 * 60_000
const commandWaitMs = 15_000
const abortMarker = Symbol('preference picker proof aborted')
const validApplicationKeys = new Set(['name', 'path', 'localizedName', 'bundleId', 'windowsAppId'])
const requiredNames = ['fixtureFile', 'fixtureFolder', 'fixtureApplication']

function ownedPrivateDirectory(path) {
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid())
  assert.equal(stat.mode & 0o777, 0o700)
  assert.equal(realpathSync(path), path)
  return stat
}

function inside(parent, target) {
  const relativePath = relative(parent, target)
  return relativePath !== '' && relativePath !== '..' && !relativePath.startsWith(`..${sep}`) && !relativePath.startsWith(sep)
}

function assertSignal(signal) {
  assert.ok(signal && typeof signal.throwIfAborted === 'function', 'A bounded proof signal is required')
  signal.throwIfAborted()
}

async function observe(fetcher, predicate, signal, timeout, message) {
  const value = await waitFor(async () => signal.aborted ? abortMarker : fetcher(),
    result => result === abortMarker || predicate(result), timeout)
  signal.throwIfAborted()
  assert.notEqual(value, abortMarker, message)
  assert.ok(predicate(value), message)
  return value
}

export async function preparePreferencePickerProof(fixture, userData, { previewOnly = false } = {}) {
  assert.equal(typeof previewOnly, 'boolean')
  for (const path of [fixture, userData]) ownedPrivateDirectory(path)
  assert.deepEqual(readdirSync(fixture), [], 'The preference-picker fixture destination must start empty')
  assert.deepEqual(readdirSync(userData), ['skins.json'], 'The private profile must contain only the dark-skin seed')

  const samples = await createPreferencePickerSamples(userData)
  assert.equal(samples.manifest.extensionId, PREFERENCE_PICKER_FIXTURE_MANIFEST.extensionId)
  assert.equal(samples.extensionRoot, join(samples.sampleRoot, 'extension'))
  assert.equal(samples.filePath, join(samples.sampleRoot, PREFERENCE_PICKER_FIXTURE_MANIFEST.sampleRelativePaths.file))
  assert.equal(samples.folderPath, join(samples.sampleRoot, PREFERENCE_PICKER_FIXTURE_MANIFEST.sampleRelativePaths.directory))
  assert.equal(samples.applicationPath, join(samples.sampleRoot, PREFERENCE_PICKER_FIXTURE_MANIFEST.sampleRelativePaths.application))
  assert.ok(inside(join(userData, 'launcher'), samples.sampleRoot), 'All picker samples must stay inside the owned profile')
  assert.ok(samples.applicationPath.endsWith(PREFERENCE_PICKER_EXPECTED_APPLICATION.pathSuffix))

  const launcher = join(userData, 'launcher')
  ownedPrivateDirectory(launcher)
  const catalog = new UserRaycastInstallCatalog({
    root: join(launcher, 'user-raycast-catalog'),
    legacyRoot: join(launcher, 'user-raycast-install'),
  })
  const candidate = await catalog.prepare(samples.extensionRoot, PREFERENCE_PICKER_FIXTURE_MANIFEST.commandName)
  assert.deepEqual([candidate.extensionId, candidate.command, candidate.digest], [
    LAUNCHER_OWNED_PREFERENCE_PICKERS_FIXTURE.extensionId,
    LAUNCHER_OWNED_PREFERENCE_PICKERS_FIXTURE.command,
    LAUNCHER_OWNED_PREFERENCE_PICKERS_FIXTURE.digest,
  ], 'The Catalog candidate must match the separately pinned foreground capability')
  assert.equal(candidate.mode ?? 'view', PREFERENCE_PICKER_FIXTURE_MANIFEST.mode)
  assert.equal(candidate.command, PREFERENCE_PICKER_FIXTURE_MANIFEST.commandName)

  const { id, install } = await catalog.approve(candidate.digest)
  install.enable()
  await catalog.select(id, candidate.digest)
  assert.equal(catalog.selected().id, id)
  assert.equal(install.status().enabled, true)

  const initialView = install.preferences(candidate.command, candidate.digest)
  const initial = { missingRequired: initialView.missingRequired, values: initialView.values, revision: initialView.revision }
  assert.deepEqual(initial.missingRequired, requiredNames)
  assert.deepEqual(initial.values, { fixtureFile: '', fixtureFolder: '', retainedDraft: 'Retained Draft' })
  assert.equal(initial.revision, null)

  const identity = Object.freeze({
    id,
    extensionId: candidate.extensionId,
    command: candidate.command,
    digest: candidate.digest,
    mode: candidate.mode ?? 'view',
    title: PREFERENCE_PICKER_FIXTURE_MANIFEST.commandTitle,
    fixtureTitle: packageManifest.title,
    sourceDigest: samples.extensionSourceSha256,
    sampleDigests: samples.sampleSha256,
    application: Object.freeze({
      name: PREFERENCE_PICKER_EXPECTED_APPLICATION.name,
      path: samples.applicationPath,
      bundleId: PREFERENCE_PICKER_EXPECTED_APPLICATION.bundleId,
      pathSuffix: PREFERENCE_PICKER_EXPECTED_APPLICATION.pathSuffix,
    }),
    sourceSeal: fingerprintMacBundle(samples.extensionRoot),
    sampleSeal: fingerprintMacBundle(samples.sampleRoot),
  })
  return {
    catalog,
    install,
    samples,
    identity,
    initial,
    startupArgs: previewOnly ? [] : [LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG],
  }
}

/** Reconstruct only metadata handles after the stage reader has verified every prepared byte. */
export function adoptPreparedPreferencePickerProof(userData, { identity, initial }) {
  assert.match(userData, /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+\/user-data$/u)
  ownedPrivateDirectory(userData)
  const launcher = join(userData, 'launcher'), sampleRoot = join(launcher, 'preference-picker-samples')
  for(const path of [launcher,sampleRoot])ownedPrivateDirectory(path)
  const catalog = new UserRaycastInstallCatalog({ root: join(launcher, 'user-raycast-catalog'), legacyRoot: join(launcher, 'user-raycast-install') })
  assert.equal(catalog.selected().id, identity.id)
  const install = catalog.installation(identity.id), candidate = install.inventory()?.candidate
  assert.ok(candidate)
  assert.deepEqual([candidate.extensionId,candidate.command,candidate.digest], [
    LAUNCHER_OWNED_PREFERENCE_PICKERS_FIXTURE.extensionId,LAUNCHER_OWNED_PREFERENCE_PICKERS_FIXTURE.command,LAUNCHER_OWNED_PREFERENCE_PICKERS_FIXTURE.digest,
  ])
  assert.equal(install.status().enabled,true)
  const current = install.preferences(candidate.command,candidate.digest)
  assert.deepEqual(current.invalidSaved,[])
  assert.deepEqual({missingRequired:current.missingRequired,values:current.values,revision:current.revision},initial)
  const samples = {
    sampleRoot, extensionRoot:join(sampleRoot,'extension'), filePath:join(sampleRoot,'Visible.txt'),
    folderPath:join(sampleRoot,'Sample Folder'), applicationPath:join(sampleRoot,'TockLauncher Preference Check.app'),
  }
  assert.deepEqual(fingerprintMacBundle(samples.extensionRoot),identity.sourceSeal)
  assert.deepEqual(fingerprintMacBundle(sampleRoot),identity.sampleSeal)
  assert.equal(samples.applicationPath,identity.application.path)
  return {catalog,install,samples,identity,initial,startupArgs:[LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG]}
}

/** Preserve every prepared payload row and separately record bounded folder metadata. */
export function verifyPreferencePickerSamples(sampleRoot, before) {
  assert.equal(before.entries.has('.DS_Store'), false, 'The prepared sample baseline must not contain folder metadata')
  let metadataStat
  try { metadataStat = lstatSync(join(sampleRoot, '.DS_Store')) }
  catch (error) { if (error?.code !== 'ENOENT') throw error }
  if (metadataStat) {
    assert.ok(metadataStat.isFile() && !metadataStat.isSymbolicLink(), 'Sample metadata must be a regular file')
    assert.equal(metadataStat.uid, process.getuid(), 'Sample metadata must remain owned')
    assert.equal(metadataStat.nlink, 1, 'Sample metadata must not be hard linked')
    assert.ok(metadataStat.size <= 64 * 1024, 'Sample metadata exceeds its bound')
    assert.equal(metadataStat.mode & 0o133, 0, 'Sample metadata must not be executable or writable by other users')
  }
  const after = snapshotMacBundle(sampleRoot), payload = new Map(after.entries)
  const metadata = payload.get('.DS_Store')
  if (metadata) {
    assert.ok(metadataStat, 'Sample metadata appeared during verification')
    assert.equal(metadata.kind, 'file')
    assert.equal(metadata.ino, String(metadataStat.ino)); assert.equal(metadata.dev, String(metadataStat.dev))
    assert.equal(metadata.uid, String(metadataStat.uid)); assert.equal(metadata.nlink, '1')
    assert.equal(metadata.bytes, metadataStat.size); assert.equal(metadata.rawMode, metadataStat.mode)
    payload.delete('.DS_Store')
    const root = payload.get(''), expectedRoot = before.entries.get('')
    const linkDelta = BigInt(root.nlink) - BigInt(expectedRoot.nlink)
    assert.ok(linkDelta === 0n || linkDelta === 1n, 'Unexpected sample-root link-count change')
    payload.set('', { ...root, nlink: expectedRoot.nlink })
  } else assert.equal(metadataStat, undefined, 'Sample metadata disappeared during verification')
  assert.deepEqual(payload, before.entries, 'All original sample payload rows must remain unchanged')
  return {
    sampleSealPreserved: after.bundle.sha256 === before.bundle.sha256,
    samplePayloadSealPreserved: true,
    sampleSealObserved: after.bundle,
    sampleMetadataAdded: metadata ? [{ path: '.DS_Store', bytes: metadata.bytes, sha256: metadata.sha256,
      mode: metadata.mode, uid: metadata.uid, nlink: metadata.nlink }] : [],
  }
}

/**
 * Uses only the owned settings UI and command search. Every native panel is left
 * to the operator; the scene waits for the exact private sample path or cancel status.
 */
export async function runPreferencePickerProof(page, { fixtures, phase, shot, activeChildren, signal, previewOnly = false }) {
  assert.equal(typeof previewOnly, 'boolean')
  assert.ok(page && typeof page.locator === 'function')
  assert.equal(typeof phase, 'function')
  assert.equal(typeof shot, 'function')
  assert.equal(typeof activeChildren, 'function')
  assertSignal(signal)

  const { install, catalog, samples, identity } = fixtures
  const sampleBefore = snapshotMacBundle(samples.sampleRoot)
  assert.deepEqual(sampleBefore.bundle, identity.sampleSeal, 'The samples must match their prepared seal before interaction')
  const totalDeadline = Date.now() + 20 * 60_000
  const remaining = () => Math.max(0, totalDeadline - Date.now())
  const mark = async (name, instruction) => {
    assertSignal(signal)
    assert.ok(remaining() > 0, 'The 20-minute operator budget expired')
    await phase(name, instruction)
  }
  const wait = async (fetcher, predicate, label, timeout = commandWaitMs) => {
    await mark(label)
    const budget = Math.min(timeout, remaining())
    assert.ok(budget > 0, 'The 20-minute operator budget expired')
    return observe(fetcher, predicate, signal, budget, `Timed out waiting for ${label}`)
  }
  const waitForHumanPath = async (input, expected, stage) => {
    const budget = Math.min(nativeChoiceWaitMs, remaining())
    assert.ok(budget > 0, 'The 20-minute operator budget expired')
    const actual = await observe(() => input.inputValue(), value => value === expected,
      signal, budget, `Timed out waiting for ${stage}`)
    assert.equal(actual, expected)
    return actual
  }
  const search = page.locator('#launcher-search')
  const settings = page.getByRole('region', { name: 'Extension Preferences', exact: true })
  const field = name => settings.locator(`[data-preference-name="${name}"]`)
  const file = field('fixtureFile'), folder = field('fixtureFolder'), application = field('fixtureApplication'), draft = field('retainedDraft')
  const save = settings.getByRole('button', { name: 'Save Preferences', exact: true })
  const close = settings.getByRole('button', { name: 'Close Preferences', exact: true })
  const status = text => settings.getByRole('status').filter({ hasText: text })
  const readFormValues = async () => ({
    fixtureFile: await file.inputValue(),
    fixtureFolder: await folder.inputValue(),
    fixtureApplication: await application.inputValue(),
    retainedDraft: await draft.inputValue(),
  })

  assert.deepEqual(activeChildren(), [], 'The settings editor must begin with no command child')
  assert.equal(catalog.selected().id, identity.id)
  await mark('preference-picker-open-owned-settings')
  await page.locator('#launcher-local-extensions').click()
  await page.getByRole('button', { name: 'Edit Preferences', exact: true }).click()
  await settings.getByRole('form', { name: 'Edit Extension Preferences', exact: true }).waitFor()
  for (const name of requiredNames) await field(name).waitFor()
  await draft.waitFor()
  assert.deepEqual(await readFormValues(), {
    fixtureFile: '', fixtureFolder: '', fixtureApplication: '', retainedDraft: 'Retained Draft',
  })
  assert.deepEqual(activeChildren(), [], 'Opening settings must not execute the proof command')

  await draft.fill(editedDraft)
  assert.equal(await draft.inputValue(), editedDraft)
  await shot('packaged-preference-picker-ready-before-native-choice.png')
  if(previewOnly){
    assert.deepEqual(activeChildren(), [])
    assert.deepEqual(fingerprintMacBundle(samples.extensionRoot), identity.sourceSeal)
    assert.deepEqual(fingerprintMacBundle(samples.sampleRoot), identity.sampleSeal)
    await mark('preference-picker-preview-complete')
    return { children: [], previewOnly: true, commandDidNotRun: true, nativePickerOpened: false,
      sourceSealPreserved: true, sampleSealPreserved: true }
  }
  await mark('preference-picker-ready-before-native-choice',
    'The preferences form is ready. Use its Choose buttons for the provided file, folder and application, then reopen the file chooser and cancel it.')

  // The operator opens and completes each native chooser at their own pace.
  const instructions = [
    { phase: 'preference-picker-await-file-choice', instruction: 'Under Fixture File, click Choose File. Select the provided Visible.txt, then click Open.' },
    { phase: 'preference-picker-await-folder-choice', instruction: 'Under Fixture Folder, click Choose Folder. Select the provided Sample Folder, then click Open.' },
    { phase: 'preference-picker-await-application-choice', instruction: 'Under Fixture Application, click Choose Application. Select the provided TockLauncher Preference Check.app, then click Open.' },
    { phase: 'preference-picker-await-file-cancel', instruction: 'Under Fixture File, click Choose File again, then cancel the native panel.' },
  ]

  await mark(instructions[0].phase, instructions[0].instruction)
  await waitForHumanPath(file, samples.filePath, instructions[0].phase)
  assert.equal(await draft.inputValue(), editedDraft, 'The edited draft survives the file picker')
  await shot('packaged-preference-picker-file-selected.png')

  await mark(instructions[1].phase, instructions[1].instruction)
  await waitForHumanPath(folder, samples.folderPath, instructions[1].phase)
  assert.equal(await draft.inputValue(), editedDraft, 'The edited draft survives the folder picker')
  await shot('packaged-preference-picker-folder-selected.png')

  await mark(instructions[2].phase, instructions[2].instruction)
  await waitForHumanPath(application, samples.applicationPath, instructions[2].phase)
  assert.equal(await draft.inputValue(), editedDraft, 'The edited draft survives the application picker')
  const beforeCancelDrafts = await readFormValues()
  const beforeCancelSaved = install.preferences(identity.command, identity.digest)
  assert.deepEqual(beforeCancelDrafts, {
    fixtureFile: samples.filePath,
    fixtureFolder: samples.folderPath,
    fixtureApplication: samples.applicationPath,
    retainedDraft: editedDraft,
  })
  await shot('packaged-preference-picker-three-choices-ready-to-cancel.png')

  await mark(instructions[3].phase, instructions[3].instruction)
  await observe(() => status('Selection cancelled. Your changes are still here.').isVisible(), value => value === true,
    signal, Math.min(nativeChoiceWaitMs, remaining()), 'Timed out waiting for native file-picker cancellation')
  const afterCancelDrafts = await readFormValues()
  const afterCancelSaved = install.preferences(identity.command, identity.digest)
  assert.deepEqual(afterCancelDrafts, beforeCancelDrafts, 'Cancel must retain all four unsaved editor drafts')
  assert.equal(afterCancelSaved.revision, beforeCancelSaved.revision, 'Cancel must not advance the saved preference revision')
  assert.deepEqual(afterCancelSaved.values, beforeCancelSaved.values, 'Cancel must not persist any draft')
  await shot('packaged-preference-picker-cancel-preserved.png')

  const expectedSaved = {
    fixtureFile: samples.filePath,
    fixtureFolder: samples.folderPath,
    fixtureApplication: samples.applicationPath,
    retainedDraft: editedDraft,
  }
  await mark('preference-picker-save-through-settings-ui')
  await save.click()
  await status('Saved. Open the command again to use these settings.').waitFor()
  assert.deepEqual(await readFormValues(), expectedSaved)
  const persisted = install.preferences(identity.command, identity.digest)
  assert.deepEqual(persisted.values, expectedSaved, 'The Catalog must persist only the exact owned scalar sample paths and edited draft')
  assert.deepEqual(persisted.missingRequired, [])
  assert.deepEqual(persisted.invalidSaved, [])
  assert.notEqual(persisted.revision, beforeCancelSaved.revision, 'Save must advance the preference revision')
  await shot('packaged-preference-picker-saved.png')

  await close.click()
  await settings.waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await search.waitFor({ state: 'visible', timeout: commandWaitMs })
  assert.deepEqual(activeChildren(), [], 'The settings route must remain command-inert')

  await mark('preference-picker-launch-readback-command-through-search')
  await search.fill(identity.title)
  const selected = page.locator(`[data-result-id="user-raycast:${identity.id}:${identity.command}"][aria-selected="true"]`)
  await selected.waitFor({ state: 'visible', timeout: commandWaitMs })
  assert.equal(await selected.count(), 1, 'The exact pinned preference-picker command must be selected')
  await search.press('Enter')
  const [child] = await wait(activeChildren, rows => rows.length === 1, 'preference-picker-command-child-started')
  assert.ok(child, 'The readback must come from one real first-party command child')

  const detail = page.locator('[aria-label="Extension Detail"]')
  await wait(() => detail.isVisible(), value => value === true, 'preference-picker-detail-visible')
  const code = detail.locator('[data-slot="detail-text"] pre code')
  await code.waitFor({ state: 'visible', timeout: commandWaitMs })
  const readback = JSON.parse(await code.innerText())
  assert.deepEqual(Object.keys(readback).sort(), ['application', 'directory', 'draft', 'file'])
  assert.deepEqual(readback.file, samples.filePath)
  assert.deepEqual(readback.directory, samples.folderPath)
  assert.deepEqual(readback.draft, editedDraft)
  const app = readback.application
  assert.ok(app && typeof app === 'object' && !Array.isArray(app), 'SDK readback must be an Application object')
  assert.ok(Object.keys(app).every(key => validApplicationKeys.has(key)), 'Application readback must contain only SDK-valid fields')
  assert.deepEqual({ name: app.name, path: app.path, bundleId: app.bundleId }, {
    name: PREFERENCE_PICKER_EXPECTED_APPLICATION.name,
    path: samples.applicationPath,
    bundleId: PREFERENCE_PICKER_EXPECTED_APPLICATION.bundleId,
  })
  if (Object.hasOwn(app, 'localizedName')) assert.equal(app.localizedName, PREFERENCE_PICKER_EXPECTED_APPLICATION.name)
  assert.equal(Object.hasOwn(app, 'windowsAppId'), false, 'The macOS fixture must not invent a Windows application identifier')
  assert.deepEqual(activeChildren(), [child], 'The real command child must remain the sole owner during Detail readback')
  await shot('packaged-preference-picker-sdk-readback.png')

  await mark('preference-picker-back-closes-command-child')
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await wait(activeChildren, rows => rows.length === 0, 'preference-picker-command-child-retired')
  assert.deepEqual(fingerprintMacBundle(samples.extensionRoot), identity.sourceSeal, 'The fixed extension source must remain unchanged')
  const sampleIntegrity = verifyPreferencePickerSamples(samples.sampleRoot, sampleBefore)

  return {
    identity,
    operatorInstructions: instructions,
    preferences: expectedSaved,
    cancellation: {
      status: 'Selection cancelled. Your changes are still here.',
      allDraftsUnchanged: true,
      revisionUnchanged: true,
      persistedValuesUnchanged: true,
      nativeCancelEventObserved: false,
      humanConfirmationRequired: true,
    },
    sdkReadback: readback,
    applicationFieldsApiValid: true,
    applicationPathNameBundleIdMatched: true,
    children: [child],
    commandDidNotRunDuringSettings: true,
    runnerSelectedNativeChoice: false,
    runnerCancelledNativePanel: false,
    normalRetirement: activeChildren().length === 0,
    sourceSealPreserved: true,
    ...sampleIntegrity,
  }
}
