import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const command = { name: 'show', title: 'Read Fixture Archive', mode: 'view' }
const commandDefault = 'Command Display Default'
const savedDisplay = 'Archive Élan 李'
const savedLabel = 'Archive Label'
const competingLabel = 'Updated Archive Label'
const literalHelp = 'The name is literal <em>fixture text</em>.'
const defaultPassword = 'Synthetic Manifest Password'
const savedPassword = 'Synthetic Saved Password'
const discardedPassword = 'Synthetic Discarded Draft'
const inertCommand = "throw Error('The Preferences Editor fixture must remain idle')\n"
const savedMessage = 'Saved. Open the command again to use these settings.'

export async function preparePreferencesEditorProof(fixture, userData) {
  const launcher = join(userData, 'launcher')
  mkdirSync(launcher, { mode: 0o700 })
  const catalog = new UserRaycastInstallCatalog({
    root: join(launcher, 'user-raycast-catalog'),
    legacyRoot: join(launcher, 'user-raycast-install'),
  })
  const prepare = async (name, preferences, commands) => {
    const path = join(fixture, name)
    mkdirSync(path, { mode: 0o700 })
    writeFileSync(join(path, 'package.json'), JSON.stringify({
      name, title: name === 'preferences-editor-proof' ? 'Archive Preferences Fixture' : 'Peer Preferences Fixture',
      author: 'Fixture Author', preferences, commands,
    }), { flag: 'wx', mode: 0o600 })
    writeFileSync(join(path, 'show.js'), inertCommand, { flag: 'wx', mode: 0o600 })
    const candidate = await catalog.prepare(path, command.name)
    const { id, install } = await catalog.approve(candidate.digest)
    assert.equal(install.status().enabled, false)
    return { request: { id, digest: candidate.digest, command: command.name }, install }
  }
  const peer = await prepare('preferences-editor-peer', [
    { name: 'display', type: 'textfield', title: 'Display Name', default: 'Peer Default' },
  ], [{ ...command, title: 'Peer Fixture Command' }])
  const peerView = peer.install.updatePreferences(command.name, peer.request.digest, null, { display: 'Peer Preference' })
  const target = await prepare('preferences-editor-proof', [
    { name: 'display', type: 'textfield', title: 'Display Name', default: 'Extension Display Default' },
    { name: 'secret', type: 'password', title: 'Test Password', default: defaultPassword },
    { name: 'flag', type: 'checkbox', title: 'Fixture Option', label: 'Use Fixture Option', default: true },
    { name: 'choice', type: 'dropdown', title: 'Fixture Choice', default: '',
      data: [{ title: 'Automatic', value: '' }, { title: 'Explicit', value: 'one' }] },
    { name: 'file', type: 'file', title: 'Fixture File' },
    { name: 'directory', type: 'directory', title: 'Fixture Folder' },
    { name: 'application', type: 'appPicker', title: 'Fixture Application' },
  ], [{ ...command, preferences: [
    { name: 'display', type: 'textfield', title: 'Display Name', default: commandDefault, description: literalHelp },
    { name: 'label', type: 'textfield', title: 'Archive Label', required: true },
  ] }])
  assert.equal(catalog.selected().id, target.request.id)
  const directory = join(fixture, 'Documents'), file = join(directory, 'Étude 李.md')
  mkdirSync(directory, { mode: 0o700 })
  writeFileSync(file, 'Synthetic preference file\n', { flag: 'wx', mode: 0o600 })
  const savedValues = { display: savedDisplay, label: savedLabel, flag: false, choice: 'one', file, directory }
  const identity = { target: target.request, peer: peer.request, sourceSeal: fingerprintMacBundle(fixture) }
  return { fixture, target, peer, peerView, savedValues, identity }
}

function confirmSaved(fixtures, expected) {
  const { target, peer, peerView, fixture, identity } = fixtures
  const view = target.install.preferences(command.name, target.request.digest)
  const { secret, ...values } = view.values
  assert.ok(secret === savedPassword, 'Private saved password did not match the fixture')
  assert.deepEqual(values, expected)
  assert.deepEqual([view.missingRequired, view.invalidSaved], [[], []])
  assert.match(view.revision, /^[a-f0-9]{64}$/u)
  assert.deepEqual(peer.install.preferences(command.name, peer.request.digest), peerView)
  assert.equal(target.install.status().enabled, false)
  assert.equal(peer.install.status().enabled, false)
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal)
  return view.revision
}

export function preparePreferencesEditorReopen(fixtures) {
  confirmSaved(fixtures, { ...fixtures.savedValues, label: competingLabel })
}

export async function runPreferencesEditorProof(page, { fixtures, phase, shot, activeChildren, reopened = false }) {
  const { target, peer, savedValues } = fixtures
  const settings = page.getByRole('region', { name: 'Extension Preferences', exact: true })
  const field = name => settings.locator('[data-preference-name="' + name + '"]')
  const edit = page.getByRole('button', { name: 'Edit Preferences', exact: true })
  const save = settings.getByRole('button', { name: 'Save Preferences', exact: true })
  const close = settings.getByRole('button', { name: 'Close Preferences', exact: true })
  const display = field('display'), password = field('secret'), file = field('file')
  const status = text => settings.getByRole('status').filter({ hasText: text })
  const alert = text => settings.getByRole('alert').filter({ hasText: text })
  const state = () => page.evaluate(() => window.tockteamLauncher.userRaycastState())
  const assertDisabled = async () => {
    const view = await state()
    assert.deepEqual([view.selectedId, view.digest, view.launch?.command, view.enabled],
      [target.request.id, target.request.digest, command.name, false])
    assert.equal(view.installations.find(row => row.id === peer.request.id)?.enabled, false)
    assert.deepEqual(activeChildren(), [])
  }
  const publicView = () => page.evaluate(async ({ request, secrets }) => {
    const view = await window.tockteamLauncher.userRaycastPreferencesGet(request)
    const passwordDefinition = view.definitions.find(row => row.name === 'secret')
    if (passwordDefinition?.kind !== 'password' || Object.hasOwn(passwordDefinition, 'defaultValue')
      || Object.hasOwn(view.values, 'secret') || !view.passwords.includes('secret')) throw Error('Password metadata was not redacted')
    const serialized = JSON.stringify(view)
    if (secrets.some(secret => serialized.includes(secret)) || serialized.includes('.json.preferences.v1.json')) throw Error('Private preference data reached the renderer')
    return { ...view, definitions: view.definitions.map(({ name, kind, required }) => ({ name, kind, required })) }
  }, { request: target.request, secrets: [defaultPassword, savedPassword, discardedPassword] })
  const checkRedactedField = async () => {
    assert.deepEqual([await password.getAttribute('type'), await password.inputValue(), await password.getAttribute('placeholder')],
      ['password', '', 'Saved Password'])
  }
  const checkValues = async expected => {
    assert.deepEqual((await publicView()).values, expected)
    for (const name of ['display', 'label', 'choice', 'file', 'directory']) assert.equal(await field(name).inputValue(), expected[name])
    assert.equal(await field('flag').isChecked(), expected.flag)
    await checkRedactedField()
  }
  const openEditor = async () => {
    await edit.click()
    await settings.getByRole('form', { name: 'Edit Extension Preferences', exact: true }).waitFor()
    assert.equal(await settings.locator('[data-preference-name]').count(), 8)
    await assertDisabled()
  }

  phase(reopened ? 'preferences-editor-cold-reopen' : 'preferences-editor-disabled-open')
  await page.locator('#launcher-local-extensions').click()
  await openEditor()
  const before = await publicView()
  assert.deepEqual([before.id, before.digest, before.command], [target.request.id, target.request.digest, command.name])
  assert.deepEqual([...new Set(before.definitions.map(row => row.kind))].sort(),
    ['appPicker', 'checkbox', 'directory', 'dropdown', 'file', 'password', 'textfield'])
  assert.equal(await field('application').getAttribute('readonly'), '')
  assert.equal(await field('application').inputValue(), '')

  if (reopened) {
    const expected = { ...savedValues, label: competingLabel }
    assert.equal(before.revision, confirmSaved(fixtures, expected))
    await checkValues(expected)
    await shot('packaged-preferences-cold-reopen.png')
    phase('preferences-editor-reset-display')
    await settings.getByRole('button', { name: 'Reset Display Name to Default', exact: true }).press('Enter')
    assert.equal(await display.inputValue(), commandDefault)
    assert.equal((await publicView()).revision, before.revision, 'Reset remains a draft before Save Preferences')
    await save.press('Enter')
    await status(savedMessage).waitFor()
    const afterReset = { ...expected, display: commandDefault }
    await checkValues(afterReset)
    assert.notEqual(confirmSaved(fixtures, afterReset), before.revision)
    await assertDisabled()
    await shot('packaged-preferences-reset.png')
    return { children: [], coldReopen: true, redacted: true, resetRestoredCommandDefault: true, peerPreserved: true }
  }

  assert.equal(before.revision, null)
  assert.deepEqual(before.missingRequired, ['label'])
  await status('Review the marked settings before opening this command.').waitFor()
  assert.equal(await field('label').getAttribute('aria-required'), 'true')
  assert.equal(await display.inputValue(), commandDefault)
  assert.equal(await field('flag').isChecked(), true)
  assert.equal(await field('choice').locator('option:checked').innerText(), 'Automatic')
  assert.equal(await settings.getByText(literalHelp, { exact: true }).evaluate(node => node.childElementCount), 0)
  await checkRedactedField()
  await display.press('Tab')
  assert.equal(await settings.getByRole('button', { name: 'Reset Display Name to Default', exact: true })
    .evaluate(node => node.ownerDocument.activeElement === node), true)

  phase('preferences-editor-validate-and-save')
  await display.fill(savedValues.display)
  await field('label').fill(savedValues.label)
  await password.fill(savedPassword)
  await field('flag').uncheck()
  await field('choice').selectOption(savedValues.choice)
  await field('directory').fill(savedValues.directory)
  await file.fill('relative-note.md')
  await file.press('Meta+Enter')
  await alert('Check the edited values. File and application settings need a full path.').waitFor()
  assert.equal((await publicView()).revision, null)
  assert.equal(await file.inputValue(), 'relative-note.md')
  assert.equal(await file.evaluate(node => node.ownerDocument.activeElement === node), true)
  assert.equal(await password.evaluate((node, expected) => node.value === expected, savedPassword), true)

  await file.fill(savedValues.file)
  await file.press('Meta+Enter')
  await status(savedMessage).waitFor()
  await checkValues(savedValues)
  const savedRevision = confirmSaved(fixtures, savedValues)
  await assertDisabled()
  await shot('packaged-preferences-saved.png')

  phase('preferences-editor-refuse-stale-save')
  await password.fill(discardedPassword)
  await display.fill('Unsaved Display Draft')
  const focusedField = await display.elementHandle()
  assert.ok(focusedField)
  try {
    // Publish a competing change through the same owned settings route.
    const competingRevision = await page.evaluate(async request => {
      const updated = await window.tockteamLauncher.userRaycastPreferencesUpdate(request)
      return updated.revision
    }, { ...target.request, revision: savedRevision, patch: { label: competingLabel } })
    assert.notEqual(competingRevision, savedRevision)
    await display.press('Meta+Enter')
    await alert('Preferences could not be saved. Your changes are still here.').waitFor()
    assert.equal(await display.evaluate((node, previous) => node === previous && node.ownerDocument.activeElement === node, focusedField), true)
    assert.equal(await display.inputValue(), 'Unsaved Display Draft')
    assert.equal(await password.evaluate((node, expected) => node.value === expected, discardedPassword), true)
    assert.equal(confirmSaved(fixtures, { ...savedValues, label: competingLabel }), competingRevision)
  } finally {
    await focusedField.dispose()
  }
  await close.press('Enter')
  await settings.waitFor({ state: 'hidden' })
  await openEditor()
  await checkValues({ ...savedValues, label: competingLabel })
  return { children: [], disabledSave: true, invalidPathRetainedFocus: true, staleSaveRetainedDrafts: true,
    redacted: true, literalHelp: true, tabReachedReset: true, peerPreserved: true }
}
